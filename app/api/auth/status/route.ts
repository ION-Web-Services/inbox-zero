import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.json({ user: null, gmailConnected: false })
  }

  // Check if Gmail is connected
  const { data: connection } = await supabase
    .from('gmail_connections')
    .select('gmail_email')
    .eq('user_id', user.id)
    .single()

  return NextResponse.json({
    user: { id: user.id, email: user.email },
    gmailConnected: !!connection,
    gmailEmail: connection?.gmail_email,
  })
}
