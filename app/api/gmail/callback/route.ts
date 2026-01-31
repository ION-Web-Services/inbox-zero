import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { exchangeCodeForTokens, GMAIL_SCOPES } from '@/lib/gmail'
import { google } from 'googleapis'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state') // user_id
  const error = searchParams.get('error')

  if (error) {
    console.error('Gmail OAuth error:', error)
    return NextResponse.redirect(new URL('/?error=gmail_auth_failed', process.env.NEXT_PUBLIC_APP_URL))
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL('/?error=missing_params', process.env.NEXT_PUBLIC_APP_URL))
  }

  try {
    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code)
    
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error('Missing tokens')
    }

    // Get Gmail address
    const oauth2Client = new google.auth.OAuth2()
    oauth2Client.setCredentials(tokens)
    const gmail = google.gmail({ version: 'v1', auth: oauth2Client })
    const profile = await gmail.users.getProfile({ userId: 'me' })
    const gmailEmail = profile.data.emailAddress

    // Store connection in database
    await supabaseAdmin
      .from('gmail_connections')
      .upsert({
        user_id: state,
        gmail_email: gmailEmail,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expires_at: tokens.expiry_date 
          ? new Date(tokens.expiry_date).toISOString() 
          : null,
        scopes: GMAIL_SCOPES,
        connected_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,gmail_email',
      })

    return NextResponse.redirect(new URL('/?connected=true', process.env.NEXT_PUBLIC_APP_URL))
  } catch (err) {
    console.error('Gmail callback error:', err)
    return NextResponse.redirect(new URL('/?error=callback_failed', process.env.NEXT_PUBLIC_APP_URL))
  }
}
