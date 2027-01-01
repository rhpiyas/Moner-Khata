import { sessionFailure } from '../utils/authErrors.js'
import { sessionIdentity } from './sessionIdentity.js'

export function createSessionStore(auth, demo, clearPendingSignup, storage) {
  const listeners = new Set()
  let snapshot = { status: 'initializing' }
  let revision = 0
  let subscription
  let stopStorage
  let signedOut = 0
  let generation = 0
  let expiryTimer
  let refreshOwner
  let allowDemoRestore = true

  function publish(status, identity, message) {
    clearTimeout(expiryTimer)
    // Keep only the last confirmed owner across a temporary outage.
    if (status === 'authenticated') refreshOwner = identity.id
    else if (status !== 'initializing' && status !== 'unavailable')
      refreshOwner = undefined
    revision++
    snapshot = { status, identity, message }
    for (const listener of listeners) listener()
  }

  function fail(error) {
    const { status, message } = sessionFailure(error)
    publish(status, undefined, message)
  }

  function accept(session) {
    const identity = sessionIdentity(session)
    if (!identity) return fail({ code: 'session_expired' })
    allowDemoRestore = false
    try {
      if (demo?.getSession()) demo.clearSession()
    } catch {
      // Unavailable demo storage must never override a real session.
    }
    publish('authenticated', identity)
    clearPendingSignup?.()
    // Normal SDK refresh events replace this deadline. If no event arrives
    // before expiry, ask the SDK to recheck before exposing the notebook.
    if (session.expires_at && listeners.size) {
      const remaining = session.expires_at * 1000 - Date.now()
      expiryTimer = setTimeout(restore, Math.min(remaining, 2147483647))
    }
  }

  function signOutLocally() {
    signedOut++
    publish('guest')
    clearPendingSignup?.()
  }

  function restoreDemo() {
    if (allowDemoRestore && demo?.getSession())
      publish('demo', demo.getIdentity())
    else publish('guest')
  }

  async function restore(background = false) {
    if (!background && snapshot.status !== 'initializing') publish('initializing')
    // Overlapping peer notifications must not apply reads out of order.
    if (background) revision++
    const start = revision
    try {
      if (!auth) return restoreDemo()
      const { data, error } = await auth.getSession()
      if (start !== revision) return
      if (error || data?.session === undefined) return fail(error)
      if (data.session === null) restoreDemo()
      else accept(data.session)
    } catch (error) {
      if (start === revision) fail(error)
    }
  }

  function onShow(event) {
    if (event.persisted && snapshot.status !== 'initializing') void restore()
  }

  function subscribe(listener) {
    listeners.add(listener)
    if (listeners.size === 1) {
      globalThis.window?.addEventListener('pageshow', onShow)
      const start = revision
      const active = ++generation
      try {
        stopStorage = storage?.subscribe((present) => {
          if (active !== generation) return
          if (!present) signOutLocally()
          else void restore(true)
        })
        subscription = auth?.onAuthStateChange((event, session) => {
          if (active !== generation) return
          if (event === 'INITIAL_SESSION' && (start !== revision || !session))
            return
          if (event === 'SIGNED_OUT') return signOutLocally()
          if (session) {
            // Refresh and profile events update an established account. Only
            // restoration or a sign-in may establish a different account.
            if (
              ['USER_UPDATED', 'TOKEN_REFRESHED'].includes(event) &&
              (snapshot.status === 'initializing' ||
                !refreshOwner ||
                refreshOwner !== session.user?.id)
            )
              return
            accept(session)
          }
        }).data.subscription
        // StrictMode can clean up and resubscribe in the same turn. Start
        // the read only for the surviving subscription, outside the listener.
        queueMicrotask(() => {
          if (generation === active && start === revision) void restore()
        })
      } catch (error) {
        fail(error)
      }
    }
    return () => {
      listeners.delete(listener)
      if (listeners.size) return
      generation++
      refreshOwner = undefined
      clearTimeout(expiryTimer)
      subscription?.unsubscribe()
      stopStorage?.()
      globalThis.window?.removeEventListener('pageshow', onShow)
      revision++
      snapshot = { status: 'initializing' }
    }
  }

  async function completeSignIn(request, isCurrent = () => true) {
    if (!auth) throw { code: 'missing_configuration' }
    const start = signedOut
    const { data, error } = await request()
    if (error) throw error
    const identity = sessionIdentity(data?.session)
    if (
      !identity ||
      (data.user != null && data.user.id !== identity.id) ||
      start !== signedOut
    )
      throw { code: 'invalid_response' }
    // SIGNED_IN can win the race, even unmounting the initiating form.
    // Only apply a response directly while that attempt is still current.
    if (snapshot.status !== 'authenticated' && isCurrent()) accept(data.session)
    if (
      snapshot.status !== 'authenticated' ||
      snapshot.identity.scope !== identity.scope
    )
      throw { code: 'invalid_response' }
  }

  function exchange(code) {
    return completeSignIn(() => auth.exchangeCodeForSession(code))
  }

  async function logout(signal) {
    const current = snapshot
    if (current.status === 'demo') {
      await demo.logout(signal)
      if (current === snapshot) signOutLocally()
      return
    }
    if (current.status !== 'authenticated') return
    const start = signedOut
    try {
      const result = await auth.signOut({ scope: 'local' })
      if (!result || result.error) throw new Error()
    } catch {
      // The SDK can clear local storage and emit SIGNED_OUT before the
      // server responds to the refresh-token revocation request.
      if (snapshot.status === 'guest' && start !== signedOut) {
        publish(
          'guest',
          undefined,
          'Signed out on this device. We couldn’t confirm sign-out with the server.',
        )
        return
      }
      throw new Error('Could not sign out.')
    }
    if (
      start === signedOut &&
      snapshot.identity?.scope === current.identity.scope
    )
      signOutLocally()
  }

  async function loginDemo(values, signal) {
    const start = revision
    await demo.login(values, signal)
    if (start !== revision || snapshot.status === 'authenticated') {
      demo.clearSession()
      return
    }
    allowDemoRestore = true
    restoreDemo()
  }

  return {
    subscribe,
    getSnapshot: () => snapshot,
    exchange,
    completeSignIn,
    logout,
    loginDemo,
    retry() {
      if (snapshot.status === 'unavailable') return restore()
    },
  }
}
