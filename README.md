# Inbox Zero 📧

Triage your inbox. Swipe through senders. Reach inbox zero.

## How It Works

1. **Sign up** — Create an account with email or Google
2. **Connect Gmail** — One-click OAuth authorization
3. **Swipe** — Triage senders: Keep, Archive, Unsubscribe, or Ban Domain
4. **Done** — Emails are archived instantly, Gmail filters created automatically

## Features

- ✅ **Instant Processing** — Archive emails the moment you decide
- 🔒 **Gmail Filters** — Ban a domain, auto-archive future emails forever
- ⌨️ **Keyboard Shortcuts** — K (keep), A (archive), U (unsub), B (ban)
- 📱 **Mobile-First** — Designed for swiping on your phone
- 🎯 **Smart Categories** — Auto-detects promos, social, updates

## Tech Stack

- **Next.js 14** — App Router, Server Components
- **Supabase** — Auth + PostgreSQL
- **Gmail API** — OAuth 2.0, read/modify access
- **Tailwind CSS** — Dark mode UI

## Deployment

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/inbox-zero.git
cd inbox-zero
npm install
```

### 2. Supabase Setup

1. Create a project at [supabase.com](https://supabase.com)
2. Go to SQL Editor, run `supabase/schema.sql`
3. Enable Google OAuth in Auth → Providers
4. Copy your project URL and keys

### 3. Google Cloud Setup

1. Create a project at [console.cloud.google.com](https://console.cloud.google.com)
2. Enable **Gmail API**
3. Create OAuth 2.0 credentials (Web application)
4. Add redirect URI: `https://yourdomain.com/api/gmail/callback`
5. Copy client ID and secret

### 4. Environment Variables

Create `.env.local`:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://yourproject.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=https://yourdomain.com/api/gmail/callback

# App
NEXTAUTH_SECRET=generate-with-openssl-rand-base64-32
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

### 5. Deploy to Vercel

```bash
vercel --prod
```

Set the same environment variables in Vercel dashboard.

## Development

```bash
npm run dev
```

Open http://localhost:3000

## Database Schema

See `supabase/schema.sql` for full schema. Key tables:

- `profiles` — User accounts
- `gmail_connections` — OAuth tokens (encrypted)
- `senders` — Discovered email senders per user
- `domain_filters` — Banned domains with Gmail filter IDs
- `activity_log` — Audit trail

## Security

- Row-level security on all tables
- OAuth tokens stored encrypted
- Minimal Gmail scopes (read, modify, filters)
- No email content stored — only sender metadata

## License

MIT
