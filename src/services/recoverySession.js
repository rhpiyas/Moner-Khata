import { sessionIdentity } from './sessionIdentity.js'
import { exclusive } from './exclusive.js'
import { newPassword } from '../utils/authValidation.js'
import { AuthFeedback, recoveryError, resetExpired } from '../utils/authErrors.js'

function sessionEnded(error) {
  return error?.name === 'AuthSessionMissingError' || error?.status === 401 ||
    ['session_not_found', 'session_expired', 'bad_jwt', 'refresh_token_not_found',
      'refresh_token_already_used', 'reauthentication_needed',
      'reauthentication_not_valid'].includes(error?.code)
}

function matches(session, attempt) {
  const identity = sessionIdentity(session)
  return identity && Number.isFinite(session.expires_at) &&
    identity.id === attempt.id &&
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

  // Only a matching SDK session sets this deadline. The consumed code's
  // countdown is independent. getSession can refresh even with auto-refresh off.
  function trackExpiry(attempt, session) {
    clearTimeout(attempt.timer)
    attempt.expiresAt = session.expires_at * 1000
    attempt.timer = setTimeout(() => {
      if (active === attempt) invalidate()
    }, attempt.expiresAt - Date.now())
    attempt.timer.unref?.()
  }

  // A successful update just confirmed the owner. Cancellation and a later
  // retry can follow an identity change or an already completed local logout.
  async function signOut(attempt, outcome) {
    const { auth, retry, id } = attempt
    try {
      if (outcome !== 'completed' || retry || attempt.invalid) {
        const { data, error } = await auth.getSession()
        if (error) return 'retry'
        if (!data?.session || (id && data.session.user?.id !== id))
          return retry ? 'warning' : 'done'
      }
      const result = await auth.signOut({ scope: 'local' })
      if (result?.error === null) return 'done'
    } catch {
      // Local removal can precede a failed server revocation.
    }
    try {
      const { data, error } = await auth.getSession()
      if (!error && data?.session === null) return 'warning'
    } catch {
      // Keep retry available when local removal is uncertain.
    }
    return 'retry'
  }

  async function finish(attempt, outcome) {
    if (active !== attempt || attempt.closing) return
    attempt.closing = true
    clearTimeout(attempt.timer)
    globalThis.window?.removeEventListener('pagehide', invalidate)
    attempt.subscription?.unsubscribe()
    attempt.subscription = undefined
    if (outcome) publish('closing')
    const cleanup = await signOut(attempt, outcome)
    if (cleanup !== 'done' && (outcome === 'completed' || outcome === 'cancelled')) {
      const status = outcome === 'completed' ? 'updated' : 'cancel'
      if (cleanup === 'retry') {
        attempt.closing = false
        attempt.retry = outcome
        publish(status + '-retry')
        return
      }
      outcome = status + '-warning'
    }
    active = undefined
    try {
      await attempt.auth.dispose()
    } catch {
      // No storage, broadcasts or automatic refresh survive this instance.
      // A disposal failure cannot undo a confirmed password change.
    }
    if (outcome) publish(outcome)
  }

  function invalidate() {
    if (!active) return
    const attempt = active
    attempt.invalid = true
    // Never call back into Auth synchronously from an SDK event.
    if (snapshot === 'ready' && !attempt.updating)
      queueMicrotask(() => finish(attempt, 'expired'))
  }

  function cancelPasswordRecovery() {
    return exclusive(async () => {
      if (!active || active.updating || !snapshot) return
      await finish(active, active.retry ?? 'cancelled')
    })
  }

  function updateRecoveredPassword({ password = '' }, signal) {
    return exclusive(async () => {
      signal?.throwIfAborted()
      const attempt = active
      if (snapshot !== 'ready' || !attempt || attempt.invalid)
        throw new AuthFeedback(resetExpired)
      const invalid = newPassword(password)
      if (invalid) throw new AuthFeedback(invalid)

      attempt.updating = true
      try {
        // A suspended browser may not have run the expiry callback yet.
        if (Date.now() >= attempt.expiresAt) throw { code: 'session_expired' }
        const result = await attempt.auth.getSession()
        if (result.error) throw result.error
        if (attempt.invalid || !matches(result.data?.session, attempt))
          throw { code: 'session_expired' }
        signal?.throwIfAborted()
        const { data, error } = await attempt.auth.updateUser({ password })
        if (error) throw error
        if (data?.user?.id !== attempt.id) throw { code: 'session_expired' }
      } catch (error) {
        attempt.updating = false
        if (attempt.invalid || sessionEnded(error)) {
          await finish(attempt, 'expired')
          return
        }
        throw new AuthFeedback(recoveryError(error, 'update'))
      }
      attempt.updating = false
      await finish(attempt, 'completed')
    })
  }

  async function verify(email, token, current) {
    if (active) throw new AuthFeedback('A reset is already in progress.')
    const auth = openAuth()
    if (!auth) throw new AuthFeedback(recoveryError({ code: 'missing_configuration' }))
    const attempt = { auth, email: email.toLowerCase() }
    active = attempt
    globalThis.window?.addEventListener('pagehide', invalidate)
    try {
      // Events can arrive before or after verifyOtp. They can invalidate
      // this attempt but cannot promote an arbitrary sign-in to recovery.
      attempt.subscription = auth.onAuthStateChange((event, session) => {
        if (active !== attempt || attempt.invalid || attempt.closing) return
        if (event === 'SIGNED_OUT') return invalidate()
        if (!session) return
        attempt.id ??= session.user?.id
        if (!matches(session, attempt)) return invalidate()
        if (event === 'TOKEN_REFRESHED' && snapshot === 'ready')
          trackExpiry(attempt, session)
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
      trackExpiry(attempt, session)
      publish('ready')
    } catch (error) {
      await finish(attempt)
      throw new AuthFeedback(recoveryError(error, 'verify'))
    }
  }

  return {
    updateRecoveredPassword,
    cancelPasswordRecovery,
    acknowledgeWarning() {
      if (!active && snapshot?.endsWith('-warning')) publish('cancelled')
    },
    clearOutcome() {
      if (!active && snapshot) publish(null)
    },
    verify,
    invalidate,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
