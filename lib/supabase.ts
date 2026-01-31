import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

// Client-side Supabase client (lazy init)
let _supabase: SupabaseClient | null = null
export const supabase = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    if (!_supabase && supabaseUrl && supabaseAnonKey) {
      _supabase = createClient(supabaseUrl, supabaseAnonKey)
    }
    if (!_supabase) {
      throw new Error('Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY')
    }
    return (_supabase as any)[prop]
  }
})

// Server-side Supabase client (for API routes)
export async function createServerSupabaseClient() {
  const cookieStore = await cookies()

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Server component - ignore
        }
      },
    },
  })
}

// Admin client (for background jobs with full access)
let _supabaseAdmin: SupabaseClient | null = null
export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    if (!_supabaseAdmin && supabaseUrl && supabaseServiceKey) {
      _supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
    }
    if (!_supabaseAdmin) {
      throw new Error('Supabase admin not configured. Set SUPABASE_SERVICE_ROLE_KEY')
    }
    return (_supabaseAdmin as any)[prop]
  }
})
