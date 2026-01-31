import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'
import { getGmailAuthUrl } from '@/lib/gmail'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    return NextResponse.redirect(new URL('/login', process.env.NEXT_PUBLIC_APP_URL))
  }

  // Generate OAuth URL with user ID in state
  const authUrl = getGmailAuthUrl(user.id)
  
  return NextResponse.redirect(authUrl)
}
