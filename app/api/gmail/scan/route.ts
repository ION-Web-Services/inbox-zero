import { NextResponse } from 'next/server'
import { createServerSupabaseClient, supabaseAdmin } from '@/lib/supabase'
import { getGmailClient, scanInboxForSenders } from '@/lib/gmail'

export async function POST() {
  const supabase = await createServerSupabaseClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const gmail = await getGmailClient(user.id)
    if (!gmail) {
      return NextResponse.json({ error: 'Gmail not connected' }, { status: 400 })
    }

    // Scan inbox for senders
    const senders = await scanInboxForSenders(gmail, user.id, 500)

    // Upsert senders into database
    for (const sender of senders) {
      await supabaseAdmin
        .from('senders')
        .upsert({
          user_id: user.id,
          email: sender.email,
          name: sender.name,
          email_count: sender.count,
          category: sender.category,
          sample_subjects: sender.subjects,
        }, {
          onConflict: 'user_id,email',
          ignoreDuplicates: false,
        })
    }

    // Update last sync time
    await supabaseAdmin
      .from('gmail_connections')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('user_id', user.id)

    // Log activity
    await supabaseAdmin
      .from('activity_log')
      .insert({
        user_id: user.id,
        action: 'scan',
        details: { senders_found: senders.length },
      })

    return NextResponse.json({ 
      success: true, 
      sendersFound: senders.length,
    })
  } catch (err) {
    console.error('Scan error:', err)
    return NextResponse.json({ error: 'Scan failed' }, { status: 500 })
  }
}
