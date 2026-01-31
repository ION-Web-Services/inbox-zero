import { google, gmail_v1 } from 'googleapis'
import { supabaseAdmin } from './supabase'

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
)

// Gmail API scopes needed
export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.settings.basic',
]

// Get OAuth URL for Gmail connection
export function getGmailAuthUrl(state: string): string {
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: GMAIL_SCOPES,
    state,
    prompt: 'consent', // Force consent to get refresh token
  })
}

// Exchange code for tokens
export async function exchangeCodeForTokens(code: string) {
  const { tokens } = await oauth2Client.getToken(code)
  return tokens
}

// Get Gmail client for a user
export async function getGmailClient(userId: string): Promise<gmail_v1.Gmail | null> {
  const { data: connection } = await supabaseAdmin
    .from('gmail_connections')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (!connection) return null

  oauth2Client.setCredentials({
    access_token: connection.access_token,
    refresh_token: connection.refresh_token,
  })

  // Check if token needs refresh
  if (connection.token_expires_at && new Date(connection.token_expires_at) < new Date()) {
    const { credentials } = await oauth2Client.refreshAccessToken()
    
    await supabaseAdmin
      .from('gmail_connections')
      .update({
        access_token: credentials.access_token,
        token_expires_at: credentials.expiry_date 
          ? new Date(credentials.expiry_date).toISOString()
          : null,
      })
      .eq('id', connection.id)

    oauth2Client.setCredentials(credentials)
  }

  return google.gmail({ version: 'v1', auth: oauth2Client })
}

// Extract sender info from email headers
export function extractSender(headers: gmail_v1.Schema$MessagePartHeader[]): { email: string; name: string } {
  const fromHeader = headers.find(h => h.name?.toLowerCase() === 'from')
  const from = fromHeader?.value || ''
  
  // Parse "Name <email@example.com>" or just "email@example.com"
  const match = from.match(/(?:"?([^"]*)"?\s)?<?([^>]+@[^>]+)>?/)
  
  return {
    name: match?.[1]?.trim() || match?.[2]?.split('@')[0] || 'Unknown',
    email: match?.[2]?.toLowerCase().trim() || from.toLowerCase().trim(),
  }
}

// Get email category from labels
export function getEmailCategory(labelIds: string[]): string {
  if (labelIds.includes('CATEGORY_PROMOTIONS')) return 'promo'
  if (labelIds.includes('CATEGORY_SOCIAL')) return 'social'
  if (labelIds.includes('CATEGORY_UPDATES')) return 'updates'
  if (labelIds.includes('CATEGORY_FORUMS')) return 'forums'
  return 'primary'
}

// Scan inbox for senders
export async function scanInboxForSenders(
  gmail: gmail_v1.Gmail,
  userId: string,
  maxResults = 500
) {
  const sendersMap = new Map<string, {
    email: string
    name: string
    count: number
    category: string
    subjects: string[]
  }>()

  let pageToken: string | undefined
  let totalFetched = 0

  while (totalFetched < maxResults) {
    const response = await gmail.users.messages.list({
      userId: 'me',
      maxResults: Math.min(100, maxResults - totalFetched),
      pageToken,
      q: 'in:inbox',
    })

    const messages = response.data.messages || []
    
    for (const msg of messages) {
      const fullMsg = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id!,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject'],
      })

      const headers = fullMsg.data.payload?.headers || []
      const sender = extractSender(headers)
      const category = getEmailCategory(fullMsg.data.labelIds || [])
      const subject = headers.find(h => h.name?.toLowerCase() === 'subject')?.value || ''

      const existing = sendersMap.get(sender.email)
      if (existing) {
        existing.count++
        if (existing.subjects.length < 3) {
          existing.subjects.push(subject)
        }
      } else {
        sendersMap.set(sender.email, {
          email: sender.email,
          name: sender.name,
          count: 1,
          category,
          subjects: [subject],
        })
      }
    }

    totalFetched += messages.length
    pageToken = response.data.nextPageToken || undefined
    
    if (!pageToken) break
  }

  return Array.from(sendersMap.values())
}

// Archive emails from sender
export async function archiveEmailsFromSender(
  gmail: gmail_v1.Gmail,
  senderEmail: string,
  maxEmails = 500
): Promise<number> {
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults: maxEmails,
    q: `from:${senderEmail} in:inbox`,
  })

  const messages = response.data.messages || []
  if (messages.length === 0) return 0

  // Batch modify - remove INBOX label (archives the emails)
  await gmail.users.messages.batchModify({
    userId: 'me',
    requestBody: {
      ids: messages.map(m => m.id!),
      removeLabelIds: ['INBOX'],
    },
  })

  return messages.length
}

// Archive emails from domain
export async function archiveEmailsFromDomain(
  gmail: gmail_v1.Gmail,
  domain: string,
  maxEmails = 500
): Promise<number> {
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults: maxEmails,
    q: `from:*@${domain} in:inbox`,
  })

  const messages = response.data.messages || []
  if (messages.length === 0) return 0

  await gmail.users.messages.batchModify({
    userId: 'me',
    requestBody: {
      ids: messages.map(m => m.id!),
      removeLabelIds: ['INBOX'],
    },
  })

  return messages.length
}

// Create Gmail filter for domain
export async function createDomainFilter(
  gmail: gmail_v1.Gmail,
  domain: string
): Promise<string | null> {
  try {
    const response = await gmail.users.settings.filters.create({
      userId: 'me',
      requestBody: {
        criteria: {
          from: `*@${domain}`,
        },
        action: {
          removeLabelIds: ['INBOX'],
          addLabelIds: [],
        },
      },
    })
    return response.data.id || null
  } catch (error) {
    console.error('Failed to create filter:', error)
    return null
  }
}

// Delete Gmail filter
export async function deleteFilter(
  gmail: gmail_v1.Gmail,
  filterId: string
): Promise<boolean> {
  try {
    await gmail.users.settings.filters.delete({
      userId: 'me',
      id: filterId,
    })
    return true
  } catch {
    return false
  }
}
