import { sessionIdentity } from './sessionIdentity.js'
import { AuthFeedback, recoveryError } from '../utils/authErrors.js'

function matches(session, attempt) {
  const identity = sessionIdentity(session)
  return identity && identity.id === attempt.id &&
    identity.email.toLowerCase() === attempt.email
}

export function createRecoverySession(openAuth) {
  let active
  let snapshot = null
  const listeners = new Set()

  function publish(status) {
    snapshot = status
    for (const listener of listeners) listener()
  }

  async function discard(attempt) {
    if (active !== attempt) return
    active = undefined
    clearTimeout(attempt.timer)
    attempt.subscription?.unsubscribe()
    if (snapshot) publish(null)
    try {
      await attempt.auth.signOut({ scope: 'local' })
    } catch {
      // Only this short-lived, non-persistent SDK instance owns the session.
    } finally {
      await attempt.auth.dispose()
    }
  }

  function invalidate() {
    if (!active) return
    active.invalid = true
    // Never call back into Auth synchronously from an SDK event.
    const attempt = active
    if (snapshot === 'ready') queueMicrotask(() => discard(attempt))
  }

  async function verify(email, token, current) {
    if (active) throw new AuthFeedback('A reset is already in progress.')
    const auth = openAuth()
    if (!auth) throw new AuthFeedback(recoveryError({ code: 'missing_configuration' }))
    const attempt = { auth, email: email.toLowerCase() }
    active = attempt
    try {
      // Events can arrive before or after verifyOtp. They can invalidate
      // this attempt but cannot promote an arbitrary sign-in to recovery.
      attempt.subscription = auth.onAuthStateChange((event, session) => {
        if (active !== attempt || (event === 'INITIAL_SESSION' && !session)) return
        if (event === 'SIGNED_OUT') return invalidate()
        if (!session) return
        attempt.id ??= session.user?.id
        if (!matches(session, attempt)) invalidate()
      }).data.subscription
      const { data, error } = await auth.verifyOtp({ email, token, type: 'recovery' })
      if (error) throw error
      attempt.id ??= data?.user?.id
      if (!matches(data?.session, attempt) || data.user?.id !== attempt.id ||
          data.user.email?.toLowerCase() !== attempt.email)
        throw { code: 'session_expired' }

      const result = await auth.getSession()
      if (result.error) throw result.error
      const session = result.data?.session
      if (attempt.invalid || !matches(session, attempt) || !current())
        throw { code: 'session_expired' }
      // A consumed OTP deadline has no bearing on the SDK session lifetime.
      if (session.expires_at) {
        attempt.timer = setTimeout(invalidate, session.expires_at * 1000 - Date.now())
        attempt.timer.unref?.()
      }
      publish('ready')
    } catch (error) {
      await discard(attempt)
      throw new AuthFeedback(recoveryError(error, 'verify'))
    }
  }

  return {
    verify,
    invalidate,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
