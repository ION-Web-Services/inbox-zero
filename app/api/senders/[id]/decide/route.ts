import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, supabaseAdmin } from '@/lib/supabase'
import { 
  getGmailClient, 
  archiveEmailsFromSender, 
  archiveEmailsFromDomain,
  createDomainFilter 
} from '@/lib/gmail'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient()
  const { id } = await params
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { decision } = await request.json()
  
  if (!['keep', 'archive', 'unsubscribe', 'ban_domain'].includes(decision)) {
    return NextResponse.json({ error: 'Invalid decision' }, { status: 400 })
  }

  // Get sender
  const { data: sender, error: senderError } = await supabase
    .from('senders')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (senderError || !sender) {
    return NextResponse.json({ error: 'Sender not found' }, { status: 404 })
  }

  try {
    // Update sender decision
    await supabaseAdmin
      .from('senders')
      .update({
        decision,
        decided_at: new Date().toISOString(),
      })
      .eq('id', id)

    let emailsArchived = 0
    let filterCreated = false

    // Process decision immediately (no background job - direct processing)
    if (decision !== 'keep') {
      const gmail = await getGmailClient(user.id)
      
      if (gmail) {
        if (decision === 'ban_domain') {
          const domain = sender.email.split('@')[1]
          
          // Archive all emails from domain
          emailsArchived = await archiveEmailsFromDomain(gmail, domain)
          
          // Create Gmail filter
          const filterId = await createDomainFilter(gmail, domain)
          filterCreated = !!filterId
          
          // Store domain filter
          if (filterId) {
            await supabaseAdmin
              .from('domain_filters')
              .upsert({
                user_id: user.id,
                domain,
                gmail_filter_id: filterId,
                emails_archived: emailsArchived,
              }, {
                onConflict: 'user_id,domain',
              })
          }

          // Mark all senders from this domain as banned
          await supabaseAdmin
            .from('senders')
            .update({
              decision: 'ban_domain',
              decided_at: new Date().toISOString(),
              processed_at: new Date().toISOString(),
            })
            .eq('user_id', user.id)
            .ilike('email', `%@${domain}`)
            
        } else {
          // Archive emails from specific sender
          emailsArchived = await archiveEmailsFromSender(gmail, sender.email)
        }

        // Mark as processed
        await supabaseAdmin
          .from('senders')
          .update({ 
            processed_at: new Date().toISOString(),
          })
          .eq('id', id)
      }
    } else {
      // Keep - just mark as processed
      await supabaseAdmin
        .from('senders')
        .update({ processed_at: new Date().toISOString() })
        .eq('id', id)
    }

    // Log activity
    await supabaseAdmin
      .from('activity_log')
      .insert({
        user_id: user.id,
        action: decision === 'ban_domain' ? 'ban_domain' : decision,
        sender_id: id,
        details: { 
          emails_archived: emailsArchived,
          filter_created: filterCreated,
          sender_email: sender.email,
        },
      })

    return NextResponse.json({ 
      success: true,
      emailsArchived,
      filterCreated,
    })
  } catch (err) {
    console.error('Decision processing error:', err)
    
    // Log error
    await supabaseAdmin
      .from('senders')
      .update({ process_error: String(err) })
      .eq('id', id)

    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
