import { createClient, SupabaseClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.QMS_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = process.env.QMS_SUPABASE_ANON_KEY || ''

let supabaseClient: SupabaseClient | null = null

export function getQmsClient(): SupabaseClient {
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: true
      }
    })
  }
  return supabaseClient
}

export function isQmsConnected(): boolean {
  return supabaseClient !== null && currentSession !== null
}

let currentSession: { access_token: string; refresh_token: string } | null = null

export function setQmsSession(session: { access_token: string; refresh_token: string } | null): void {
  currentSession = session
}

export function getQmsSession(): { access_token: string; refresh_token: string } | null {
  return currentSession
}

export function resetQmsClient(): void {
  supabaseClient = null
  currentSession = null
}
