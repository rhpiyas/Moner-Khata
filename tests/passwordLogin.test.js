import assert from 'node:assert/strict'
import test from 'node:test'
import { createPasswordLogin } from '../src/services/passwordLogin.js'
import { createSessionStore } from '../src/services/sessionStore.js'
import { exclusive } from '../src/services/exclusive.js'

const email = 'Reader+notes@example.test'
const form = { email: ' ' + email + ' ', password: '  Äb C ', remember: true }
const user = { id: 'reader', email }
const session = { user, access_token: 'synthetic-fixture' }
const success = { data: { user, session }, error: null }

async function setup(t, signInWithPassword) {
  let emit
  const auth = signInWithPassword && {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange(listener) {
      emit = listener
      return { data: { subscription: { unsubscribe() {} } } }
    },
    signInWithPassword,
  }
  const sessions = createSessionStore(auth)
  const ready = Promise.withResolvers()
  t.after(sessions.subscribe(ready.resolve))
  await ready.promise
  return { sessions, emit, login: createPasswordLogin(auth, sessions) }
}

test('password login sends only the trimmed email and exact password and accepts an early event', async (t) => {
  const calls = []
  const flow = await setup(t, (credentials) => {
    calls.push(credentials)
    flow.emit('SIGNED_IN', session)
    return success
  })
  assert.deepEqual(await flow.login(form), { status: 'session' })
  assert.deepEqual(calls, [{ email, password: form.password }])
  assert.equal(flow.sessions.getSnapshot().identity.id, user.id)
})

test('invalid input and missing configuration fail before any credential request', async (t) => {
  let calls = 0
  const { login } = await setup(t, () => calls++)
  for (const input of [{ email: '' }, { email: ' bad ' }, { password: '' }])
    await assert.rejects(login({ ...form, ...input }), /enter/)
  assert.equal(calls, 0)
  const offline = await setup(t, null)
  await assert.rejects(offline.login(form), /unavailable/)
})

test('only structured unconfirmed errors permit continuation and no failure creates a session', async (t) => {
  let reply
  const { sessions, login } = await setup(t, () => {
    if (reply instanceof Error) throw reply
    return reply
  })
  reply = { error: { code: 'email_not_confirmed', message: 'private' } }
  assert.deepEqual(await login(form), { status: 'unconfirmed' })
  for (reply of [
    null, {}, { data: { user, session: null } }, { data: { session } },
    { data: { user: { id: 'different' }, session } },
    { data: { user, session: { user } } },
    { error: { code: 'invalid_credentials', message: 'email_not_confirmed' } },
    new TypeError('private'),
  ]) {
    await assert.rejects(login(form), (error) => {
      assert.doesNotMatch(error.message, /private|email_not_confirmed|fixture/)
      return true
    })
    assert.equal(sessions.getSnapshot().status, 'guest')
  }
  reply = success
  await login(form)
  assert.equal(sessions.getSnapshot().status, 'authenticated')
})

test('login excludes competing requests until settlement and rejects abandoned replies', async (t) => {
  for (const reason of ['unmount', 'logout', 'another user']) {
    const gate = Promise.withResolvers()
    const { login, sessions, emit } = await setup(t, () => gate.promise)
    const controller = new globalThis.AbortController()
    const attempt = login(form, controller.signal)
    if (reason === 'unmount') controller.abort()
    if (reason === 'logout') emit('SIGNED_OUT')
    if (reason === 'another user') emit('SIGNED_IN', { ...session, user: { id: 'other' } })
    await assert.rejects(login(form), /in progress/)
    await assert.rejects(exclusive(() => assert.fail()), /in progress/)
    gate.resolve(success)
    await assert.rejects(attempt)
    assert.equal(sessions.getSnapshot().identity?.id, reason === 'another user' ? 'other' : undefined)
  }
})
