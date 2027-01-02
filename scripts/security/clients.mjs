import { createClient } from '@supabase/supabase-js'
import { URL } from 'node:url'
import { available, requireState, uuid } from './assertions.mjs'

export const origin = 'https://qrybyuannlpvezqlwiiv.supabase.co'

export function clients(env, transport = globalThis.fetch) {
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  available(env.VITE_SUPABASE_URL === origin && /^sb_publishable_[\w-]+$/.test(key),
    'Unexpected origin or key type')

  return ['Account A', 'Account B', 'Anonymous'].map((label, index) => {
    const actor = { label, anonymous: index === 2 }
    async function guardedFetch(input, options = {}) {
      const url = new URL(input.url ?? input)
      available(url.origin === origin && !url.username && !url.password)
      if (url.pathname.startsWith('/rest/v1/')) {
        const bearer = new globalThis.Headers(options.headers).get('authorization')
        if (actor.anonymous) available(!bearer || bearer === 'Bearer ' + key)
        else available(actor.token && bearer === 'Bearer ' + actor.token &&
          actor.expires > Date.now() + 5000)
      } else {
        available(['/auth/v1/token', '/auth/v1/user', '/auth/v1/logout'].includes(url.pathname))
        if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') !== 'password') {
          // A thrown network error would cause the SDK to retry token refresh.
          return globalThis.Response.json({ message: 'Refresh disabled' }, { status: 400 })
        }
        if (url.pathname.endsWith('/logout')) available(url.searchParams.get('scope') === 'local')
      }
      const timeout = globalThis.AbortSignal.timeout(15000)
      const signal = options.signal ? globalThis.AbortSignal.any([timeout, options.signal]) : timeout
      return transport(input, { ...options, redirect: 'error', credentials: 'omit', signal })
    }
    actor.client = createClient(origin, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
        storageKey: 'monerkhata-live-' + index },
      db: { retry: false },
      global: { fetch: guardedFetch },
    })
    return actor
  })
}

export async function verify(actor) {
  const { data, error } = await actor.client.auth.getSession()
  available(!error)
  if (actor.anonymous) {
    requireState(data.session === null, 'Unexpected anonymous session', 'critical')
    return
  }
  available(data.session?.access_token === actor.token && actor.expires > Date.now() + 30000,
    'Missing or expiring session')
  const result = await actor.client.auth.getUser()
  available(!result.error && result.data.user?.email_confirmed_at, 'Identity unverified')
  requireState(result.data.user.id === actor.id && uuid(actor.id), 'Identity mismatch', 'critical')
  return result.data.user
}

export async function login(actor, credentials) {
  const { data, error } = await actor.client.auth.signInWithPassword(credentials)
  available(!error && data.session?.access_token && data.user, 'Sign-in failed')
  actor.id = data.user.id
  actor.token = data.session.access_token
  actor.expires = data.session.expires_at * 1000
  const user = await verify(actor)
  requireState(user.email?.toLowerCase() === credentials.email.toLowerCase(),
    'Account mismatch', 'critical')
}

export async function logout(actor) {
  try {
    const auth = actor.client.auth
    const current = await auth.getSession()
    available(!current.error)
    if (current.data.session) {
      const result = await auth.signOut({ scope: 'local' })
      available(!result.error, 'Session termination failed')
    } else available(!actor.token, 'Session already unavailable')
    const check = await auth.getSession()
    available(!check.error && check.data.session === null, 'Session still present')
  } finally {
    actor.token = null
    actor.client = null
  }
}
