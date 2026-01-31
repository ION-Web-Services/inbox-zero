import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Get counts by decision
  const { data: senders } = await supabase
    .from('senders')
    .select('decision')
    .eq('user_id', user.id)

  const stats = {
    total_senders: senders?.length || 0,
    pending: 0,
    kept: 0,
    archived: 0,
    unsubscribed: 0,
    banned: 0,
    emails_archived: 0,
  }

  senders?.forEach(s => {
    switch (s.decision) {
      case 'pending': stats.pending++; break
      case 'keep': stats.kept++; break
      case 'archive': stats.archived++; break
      case 'unsubscribe': stats.unsubscribed++; break
      case 'ban_domain': stats.banned++; break
    }
  })

  // Get total emails archived from activity log
  const { data: activity } = await supabase
    .from('activity_log')
    .select('details')
    .eq('user_id', user.id)
    .in('action', ['archive', 'unsubscribe', 'ban_domain'])

  activity?.forEach(a => {
    const details = a.details as { emails_archived?: number }
    stats.emails_archived += details?.emails_archived || 0
  })

  return NextResponse.json(stats)
}
