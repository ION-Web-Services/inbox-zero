import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const searchParams = request.nextUrl.searchParams
  const decision = searchParams.get('decision') || 'pending'
  const limit = parseInt(searchParams.get('limit') || '50')

  let query = supabase
    .from('senders')
    .select('*')
    .eq('user_id', user.id)
    .order('email_count', { ascending: false })
    .limit(limit)

  if (decision) {
    query = query.eq('decision', decision)
  }

  const { data: senders, error: fetchError } = await query

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 })
  }

  return NextResponse.json({ senders })
}
