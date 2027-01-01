import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionStore } from '../src/services/sessionStore.js'

const session = (id) => ({ access_token: 'fixture', user: { id } })
function setup(demo) {
  const pending = Promise.withResolvers()
  const listeners = new Set()
  const auth = {
    getSession: () => pending.promise,
    onAuthStateChange(listener) {
      listeners.add(listener)
      return {
        data: {
          subscription: { unsubscribe: () => listeners.delete(listener) },
        },
      }
    },
  }
  const store = createSessionStore(auth, demo)
  const stop = store.subscribe(() => {})
  return {
    ...store,
    stop,
    auth,
    pending,
    listeners,
    emit: (...args) => listeners.forEach((fn) => fn(...args)),
  }
}

test('one subscription, no stale restore or late initial event after a sign-in', async () => {
  const store = setup()
  const stop = store.subscribe(() => {})
  assert.equal(store.listeners.size, 1)
  assert.equal(store.getSnapshot().status, 'initializing')
  store.emit('SIGNED_IN', session('new'))
  store.pending.resolve({ data: { session: session('old') } })
  await store.pending.promise
  await Promise.resolve()
  store.emit('INITIAL_SESSION', session('old'))
  assert.equal(store.getSnapshot().identity.id, 'new')
  for (const event of ['TOKEN_REFRESHED', 'USER_UPDATED']) {
    const next = session('new')
    next.user.user_metadata = { name: event }
    store.emit(event, next)
    assert.equal(store.getSnapshot().identity.name, event)
  }
  stop()
  assert.equal(store.listeners.size, 1)
  const [late] = store.listeners
  store.stop()
  late('SIGNED_IN', session('old'))
  assert.equal(store.listeners.size, 0)
  assert.equal(store.getSnapshot().status, 'initializing')
})

test('restoration prefers real sessions, local logout never falls through to demo', async () => {
  let cleared = false
  const store = setup({
    getSession: () => true,
    clearSession: () => {
      cleared = true
    },
  })
  store.pending.resolve({ data: { session: session('reader') } })
  await store.pending.promise
  await Promise.resolve()
  assert.ok(cleared)
  assert.equal(store.getSnapshot().status, 'authenticated')
  store.auth.signOut = async () => ({ error: { message: 'private' } })
  await assert.rejects(store.logout(), /Could not sign out/)
  assert.equal(store.getSnapshot().identity.id, 'reader')
  store.auth.signOut = async (options) => {
    assert.deepEqual(options, { scope: 'local' })
    store.emit('SIGNED_OUT')
    return {}
  }
  await store.logout()
  assert.equal(store.getSnapshot().status, 'guest')
  store.stop()
})

test('a failed restore fails closed and an old exchange cannot undo logout', async () => {
  const store = setup({ getSession: () => true })
  store.pending.reject(Error('private'))
  await store.pending.promise.catch(() => {})
  assert.deepEqual(store.getSnapshot(), {
    status: 'error',
    identity: undefined,
    message: 'We couldn’t restore your session. Please sign in again.',
  })
  store.auth.exchangeCodeForSession = async () => ({
    data: { session: session('reader') },
  })
  const completing = store.exchange('fixture')
  store.emit('SIGNED_OUT')
  await assert.rejects(completing)
  assert.equal(store.getSnapshot().status, 'guest')
  store.stop()
})

test('StrictMode remount reads once and a temporary failure permits one explicit retry', async () => {
  const store = setup()
  store.stop()
  let reads = 0
  const gate = Promise.withResolvers()
  store.auth.getSession = async () =>
    ++reads === 1
      ? { error: { name: 'AuthRetryableFetchError', status: 0 } }
      : gate.promise
  const stop = store.subscribe(() => {})
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(reads, 1)
  assert.equal(store.getSnapshot().status, 'unavailable')
  assert.equal(store.getSnapshot().identity, undefined)
  const retry = store.retry()
  store.retry()
  assert.equal(reads, 2)
  gate.resolve({ data: { session: session('reader') } })
  await retry
  assert.equal(store.getSnapshot().identity.id, 'reader')
  stop()
})

test('expired and malformed sessions never grant demo or workspace access', async () => {
  for (const result of [
    { error: { code: 'refresh_token_not_found' } },
    { data: {} },
    { data: { session: { ...session('reader'), expires_at: 1 } } },
    { data: { session: { ...session('reader'), expires_at: 'invalid' } } },
  ]) {
    const store = setup({
      getSession: () => true,
      getIdentity: () => ({ id: 'demo' }),
    })
    store.pending.resolve(result)
    await store.pending.promise
    await Promise.resolve()
    assert.equal(store.getSnapshot().status, 'error')
    assert.equal(store.getSnapshot().identity, undefined)
    store.stop()
  }
})

test('a sign-out from another tab wins over stale token, profile and initialization results', async () => {
  const store = setup()
  await Promise.resolve()
  store.emit('SIGNED_IN', session('reader'))
  store.emit('SIGNED_OUT', null)
  store.emit('TOKEN_REFRESHED', session('reader'))
  store.emit('USER_UPDATED', session('reader'))
  store.pending.resolve({ data: { session: session('reader') } })
  await store.pending.promise
  assert.equal(store.getSnapshot().status, 'guest')
  store.stop()
})

test('a missing refresh event rechecks with the SDK and never signs out on a transport error', async () => {
  const store = setup()
  await Promise.resolve()
  let reads = 0
  store.auth.getSession = async () => {
    reads++
    return { error: { name: 'AuthRetryableFetchError', status: 503 } }
  }
  store.emit('SIGNED_IN', {
    ...session('reader'),
    expires_at: (Date.now() + 40) / 1000,
  })
  assert.equal(store.getSnapshot().status, 'authenticated')
  await new Promise((resolve) => globalThis.setTimeout(resolve, 80))
  assert.equal(reads, 1)
  assert.equal(store.getSnapshot().status, 'unavailable')
  store.emit('TOKEN_REFRESHED', session('other'))
  assert.equal(store.getSnapshot().identity, undefined)
  store.emit('TOKEN_REFRESHED', session('reader'))
  assert.equal(store.getSnapshot().identity.id, 'reader')
  store.stop()
})

test('logout reports a failed server revocation after local removal and keeps a later session', async () => {
  const store = setup()
  store.emit('SIGNED_IN', session('first'))
  store.auth.signOut = async () => {
    store.emit('SIGNED_OUT')
    return { error: { status: 0, message: 'private' } }
  }
  await store.logout()
  assert.equal(store.getSnapshot().status, 'guest')
  assert.match(store.getSnapshot().message, /on this device/)
  assert.doesNotMatch(store.getSnapshot().message, /private/)
  store.emit('SIGNED_IN', session('first'))
  store.auth.signOut = async () => {
    store.emit('SIGNED_OUT')
    store.emit('SIGNED_IN', session('second'))
    return { error: null }
  }
  await store.logout()
  assert.equal(store.getSnapshot().identity.id, 'second')
  store.stop()
})

test('a late demo login cannot replace a real account or revive after sign-out', async () => {
  const gate = Promise.withResolvers()
  let stale = false
  const store = setup({
    getSession: () => stale,
    getIdentity: () => ({ id: 'demo' }),
    login: () => gate.promise,
    clearSession: () => {
      stale = false
    },
  })
  store.pending.resolve({ data: { session: null } })
  await store.pending.promise
  await Promise.resolve()
  const login = store.loginDemo({})
  store.emit('SIGNED_IN', session('reader'))
  stale = true
  gate.resolve()
  await login
  assert.equal(store.getSnapshot().identity.id, 'reader')
  assert.equal(stale, false)
  store.emit('SIGNED_OUT')
  store.stop()
  stale = true
  const stop = store.subscribe(() => {})
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(store.getSnapshot().status, 'guest')
  stop()
})

test('a refresh for another account cannot open a workspace during a restore or retry', async () => {
  const store = setup()
  await Promise.resolve()
  store.emit('USER_UPDATED', session('previous'))
  assert.equal(store.getSnapshot().status, 'initializing')
  store.pending.resolve({ error: { status: 503 } })
  await store.pending.promise
  assert.equal(store.getSnapshot().status, 'unavailable')
  store.emit('TOKEN_REFRESHED', session('previous'))
  assert.equal(store.getSnapshot().identity, undefined)

  const retry = Promise.withResolvers()
  store.auth.getSession = () => retry.promise
  const checking = store.retry()
  store.emit('TOKEN_REFRESHED', session('previous'))
  assert.equal(store.getSnapshot().status, 'initializing')
  retry.resolve({ data: { session: session('current') } })
  await checking
  assert.equal(store.getSnapshot().identity.id, 'current')
  store.stop()
})

test('a sign-in response respects earlier SDK events, abandonment and sign-out', async () => {
  const store = setup()
  store.emit('SIGNED_OUT')
  const data = { session: session('reader'), user: { id: 'reader' } }
  await assert.rejects(
    store.completeSignIn(
      () => ({ data }),
      () => false,
    ),
  )
  assert.equal(store.getSnapshot().status, 'guest')

  const gate = Promise.withResolvers()
  const signingIn = store.completeSignIn(
    () => gate.promise,
    () => false,
  )
  store.emit('SIGNED_IN', data.session)
  const confirmed = store.getSnapshot()
  gate.resolve({ data })
  await signingIn
  assert.equal(store.getSnapshot(), confirmed)
  await assert.rejects(
    store.completeSignIn(() => ({ data: { session: session('other') } })),
  )
  assert.equal(store.getSnapshot(), confirmed)

  const late = store.completeSignIn(() => ({ data }))
  store.emit('SIGNED_OUT')
  await assert.rejects(late)
  assert.equal(store.getSnapshot().status, 'guest')
  store.stop()
})

test('shared storage notifications recheck SDK sessions and ignore late peer reads after logout', async () => {
  let notify
  let subscriptions = 0
  const storage = {
    subscribe(listener) {
      notify = listener
      subscriptions++
      return () => subscriptions--
    },
  }
  const latest = Promise.withResolvers()
  const auth = {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  }
  const store = createSessionStore(auth, null, null, storage)
  const ready = Promise.withResolvers()
  const stop = store.subscribe(ready.resolve)
  await ready.promise
  const second = store.subscribe(() => {})
  assert.equal(subscriptions, 1)
  auth.getSession = () => latest.promise
  notify(true)
  auth.getSession = async () => ({ data: { session: session('new') } })
  notify(true)
  await Promise.resolve()
  assert.equal(store.getSnapshot().identity.id, 'new')
  notify(false)
  latest.resolve({ data: { session: session('stale') } })
  await latest.promise
  assert.equal(store.getSnapshot().status, 'guest')
  second()
  stop()
  assert.equal(subscriptions, 0)
})
