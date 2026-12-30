import { sessionIdentity } from './sessionIdentity.js'

export function createSessionStore(auth, demo) {
  const listeners = new Set()
  let snapshot = { status: 'initializing' }
  let revision = 0
  let subscription
  let signedOut = 0
  let generation = 0

  function publish(status, identity) {
    revision++
    snapshot = { status, identity }
    for (const listener of listeners) listener()
  }

  function accept(session) {
    const identity = sessionIdentity(session)
    if (!identity) return publish('error')
    try {
      if (demo?.getSession()) demo.clearSession()
    } catch {
      // Unavailable demo storage must never override a real session.
    }
    publish('authenticated', identity)
  }

  function restoreDemo() {
    if (demo?.getSession()) publish('demo', demo.getIdentity())
    else publish('guest')
  }

  async function restore() {
    publish('initializing')
    const start = revision
    try {
      if (!auth) return restoreDemo()
      const { data, error } = await auth.getSession()
      if (start !== revision) return
      if (error || !data) return publish('error')
      if (data.session) accept(data.session)
      else restoreDemo()
    } catch {
      if (start === revision) publish('error')
    }
  }

  function onShow(event) {
    if (event.persisted) void restore()
  }

  function subscribe(listener) {
    listeners.add(listener)
    if (listeners.size === 1) {
      globalThis.window?.addEventListener('pageshow', onShow)
      void restore()
      const start = revision
      const active = ++generation
      try {
        subscription = auth?.onAuthStateChange((event, session) => {
          if (active !== generation) return
          if (event === 'INITIAL_SESSION' && (start !== revision || !session))
            return
          if (event === 'SIGNED_OUT') {
            signedOut++
            publish('guest')
          } else if (session) accept(session)
        }).data.subscription
      } catch {
        publish('error')
      }
    }
    return () => {
      listeners.delete(listener)
      if (listeners.size) return
      generation++
      subscription?.unsubscribe()
      globalThis.window?.removeEventListener('pageshow', onShow)
      revision++
      snapshot = { status: 'initializing' }
    }
  }

  async function exchange(code) {
    if (!auth) throw { code: 'missing_configuration' }
    const start = signedOut
    const { data, error } = await auth.exchangeCodeForSession(code)
    if (error) throw error
    const identity = sessionIdentity(data?.session)
    if (!identity || start !== signedOut) throw { code: 'invalid_response' }
    // SIGNED_IN normally arrives before the exchange promise resolves.
    if (snapshot.status !== 'authenticated') accept(data.session)
    if (snapshot.identity?.scope !== identity.scope)
      throw { code: 'invalid_response' }
  }

  async function logout(signal) {
    const current = snapshot
    if (current.status === 'demo') await demo.logout(signal)
    else if (current.status === 'authenticated') {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error && snapshot.identity) throw new Error('Could not sign out.')
    }
    if (current === snapshot) publish('guest')
  }

  async function loginDemo(values, signal) {
    await demo.login(values, signal)
    if (snapshot.status === 'authenticated') demo.clearSession()
    else restoreDemo()
  }

  return { subscribe, getSnapshot: () => snapshot, exchange, logout, loginDemo }
}
