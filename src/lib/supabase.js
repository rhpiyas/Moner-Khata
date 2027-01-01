import { createAuthFetch } from './authFetch'
import { createAuthStorage } from './authStorage'
import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function configuredClient() {
  if (!supabaseUrl || !supabaseKey) return null
  try {
    const persistence = createAuthStorage(supabaseUrl)
    const client = createClient(supabaseUrl, supabaseKey, {
      global: { fetch: createAuthFetch() },
      auth: {
        flowType: 'pkce',
        ...(persistence && {
          storage: persistence.storage,
          storageKey: persistence.storageKey,
        }),
        persistSession: !!persistence,
        autoRefreshToken: true,
        // Only the dedicated callback route exchanges authorization codes.
        detectSessionInUrl: false,
      },
    })
    return { client, persistence }
  } catch {
    // An invalid project URL should leave the public forms usable.
    return null
  }
}

const configured = configuredClient()
export const supabase = configured?.client ?? null
export const authStorage = configured?.persistence

if (import.meta.env.DEV && !supabase) {
  console.warn(
    'Supabase Auth unavailable. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart Vite.',
  )
}
