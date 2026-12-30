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
    // OAuth setup can succeed entirely locally. Avoid leaving the form for
    // a browser error page when the browser already reports being offline.
    if (navigator.onLine === false)
      throw new AuthFeedback(
        'Unable to connect. Check your internet connection.',
      )
    await startGoogle({ auth: supabase?.auth, supabaseUrl }, signal)
    if (signal.aborted) return
    // Keep both actions locked during navigation. Recover after Back, or
    // when a browser cancels the outgoing navigation without a page event.
    const timedOut = await new Promise((resolve) => {
      function release(expired = false) {
        window.clearTimeout(timer)
        window.removeEventListener('pageshow', onShow)
        signal.removeEventListener('abort', release)
        resolve(expired === true)
      }
      function onShow(event) {
        if (event.persisted) release()
      }
      const timer = window.setTimeout(() => release(true), 15000)
      window.addEventListener('pageshow', onShow)
      signal.addEventListener('abort', release)
    })
    if (timedOut)
      throw new AuthFeedback('Google sign-in did not open. Please try again.')
  })
}
