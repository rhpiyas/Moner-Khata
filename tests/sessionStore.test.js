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
