import { AuthFeedback } from '../utils/authErrors.js'
import { signupOtpEnabled } from '../lib/signupOtpMode'
import { createPendingSignup } from './pendingSignup'
import { createSignupOtp } from './signupOtp'
import { exclusive } from './exclusive'
import { demoEnabled } from '../lib/demoMode'
import { supabase, supabaseUrl, authStorage } from '../lib/supabase'
import { createPasswordLogin } from './passwordLogin'
import { createEmailRegistration } from './emailRegistration'
import { startGoogle } from './googleAuth'
import { createMockAuth, demoEmail } from './mockAuthService'
import { createSessionStore } from './sessionStore'

export const authService = demoEnabled ? createMockAuth() : null
const pending = createPendingSignup()
if (!signupOtpEnabled) pending.clear()
const activeSignup = signupOtpEnabled ? pending : null
export const sessions = createSessionStore(
  supabase?.auth,
  authService,
  pending.clear,
  authStorage,
)
const login = createPasswordLogin(supabase?.auth, sessions, authStorage)
const register = createEmailRegistration(() => supabase, activeSignup)

export const signupChallenge = {
  subscribe: pending.subscribe,
  getSnapshot: pending.getSnapshot,
  clear: pending.clear,
  resume: activeSignup?.resume,
}
export const { verifySignupOtp, resendSignupOtp } = createSignupOtp(
  supabase?.auth,
  activeSignup,
  sessions,
  authStorage,
)

function loginWithDemo(values, signal) {
  if (values.email.trim().toLowerCase() !== demoEmail)
    throw new AuthFeedback('Use the demo account for local demo login.')
  return exclusive(() => sessions.loginDemo(values, signal))
}

export const loginWithEmail = demoEnabled ? loginWithDemo : login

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
