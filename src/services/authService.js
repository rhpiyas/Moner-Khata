import { AuthFeedback } from '../utils/authErrors.js'
import { demoEnabled } from '../lib/demoMode'
import { supabase, supabaseUrl } from '../lib/supabase'
import { createEmailRegistration } from './emailRegistration'
import { startGoogle } from './googleAuth'
import { createMockAuth } from './mockAuthService'
import { createSessionStore } from './sessionStore'

export const authService = demoEnabled ? createMockAuth() : null
export const sessions = createSessionStore(supabase?.auth, authService)
const register = createEmailRegistration(() => supabase)

// The SDK can still be writing a PKCE verifier after switching form tabs.
let busy = false
async function exclusive(request) {
  if (busy)
    throw new AuthFeedback('A request is already in progress. Please wait.')
  busy = true
  try {
    return await request()
  } finally {
    busy = false
  }
}

export function loginWithDemo(values, signal) {
  return exclusive(() => sessions.loginDemo(values, signal))
}

export function signUpWithEmail(values, signal) {
  return exclusive(() => register(values, signal))
}

export function signInWithGoogle(signal) {
  return exclusive(async () => {
    await startGoogle({ auth: supabase?.auth, supabaseUrl }, signal)
    if (signal.aborted) return
    // Keep both actions locked during navigation. Recover after Back, or
    // when a browser cancels the outgoing navigation without a page event.
    await new Promise((resolve) => {
      function release() {
        window.clearTimeout(timer)
        window.removeEventListener('pageshow', release)
        signal.removeEventListener('abort', release)
        resolve()
      }
      const timer = window.setTimeout(release, 15000)
      window.addEventListener('pageshow', release)
      signal.addEventListener('abort', release)
    })
  })
}
