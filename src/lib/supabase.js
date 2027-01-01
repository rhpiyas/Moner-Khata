import { createAuthFetch } from './authFetch'
import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function configuredClient() {
  if (!supabaseUrl || !supabaseKey) return null
  try {
    return createClient(supabaseUrl, supabaseKey, {
      global: { fetch: createAuthFetch() },
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        // Only the dedicated callback route exchanges authorization codes.
        detectSessionInUrl: false,
      },
    })
  } catch {
    // An invalid project URL should leave the public forms usable.
    return null
  }
}

export const supabase = configuredClient()

if (import.meta.env.DEV && !supabase) {
  console.warn(
    'Supabase Auth unavailable. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart Vite.',
  )
}
