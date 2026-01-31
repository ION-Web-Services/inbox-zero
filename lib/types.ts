export interface User {
  id: string
  email: string
  name: string | null
  created_at: string
  updated_at: string
}

export interface GmailConnection {
  id: string
  user_id: string
  gmail_email: string
  access_token: string
  refresh_token: string
  token_expires_at: string | null
  scopes: string[]
  connected_at: string
  last_sync_at: string | null
}

export interface Sender {
  id: string
  user_id: string
  email: string
  name: string | null
  email_count: number
  category: 'promo' | 'social' | 'updates' | 'forums' | 'primary' | null
  sample_subjects: string[]
  decision: 'pending' | 'keep' | 'archive' | 'unsubscribe' | 'ban_domain'
  decided_at: string | null
  processed_at: string | null
  process_error: string | null
  created_at: string
}

export interface DomainFilter {
  id: string
  user_id: string
  domain: string
  gmail_filter_id: string | null
  emails_archived: number
  created_at: string
}

export interface ActivityLog {
  id: string
  user_id: string
  action: 'scan' | 'archive' | 'unsubscribe' | 'ban_domain' | 'filter_created'
  sender_id: string | null
  details: Record<string, unknown>
  created_at: string
}

export interface Stats {
  total_senders: number
  pending: number
  kept: number
  archived: number
  unsubscribed: number
  banned: number
  emails_archived: number
}
