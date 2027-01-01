import assert from 'node:assert/strict'
import test from 'node:test'
import { createSignupOtp } from '../src/services/signupOtp.js'
import { createPendingSignup } from '../src/services/pendingSignup.js'
import { createSessionStore } from '../src/services/sessionStore.js'
import { AuthFeedback } from '../src/utils/authErrors.js'

const email = 'Reader+notes@example.test'
const user = { id: 'reader', email, email_confirmed_at: '2026-12-01T00:00:00Z' }
const session = {
  user,
  access_token: 'private-access',
  refresh_token: 'private-refresh',
}
const success = { data: { session, user }, error: null }

function setup(t, methods = {}) {
  t.mock.timers.enable({ apis: ['Date'], now: 1710000000000 })
  const pending = createPendingSignup({})
  pending.issue(email)
  let emit
  const auth = {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange(listener) {
      emit = listener
      return { data: { subscription: { unsubscribe() {} } } }
    },
    ...methods,
  }
  const sessions = createSessionStore(auth, null, pending.clear)
  const stop = sessions.subscribe(() => {})
  t.after(stop)
  return {
    ...createSignupOtp(auth, pending, sessions),
    sessions,
    pending,
    emit,
  }
}

test('verify sends the original email with a string token and consumes pending state once', async (t) => {
  const calls = []
  const flow = setup(t, {
    verifyOtp(input) {
      calls.push(input)
      flow.emit('SIGNED_IN', session)
      return success
    },
  })
  assert.deepEqual(await flow.verifySignupOtp('012345'), { status: 'session' })
  assert.deepEqual(calls, [{ email, token: '012345', type: 'email' }])
  assert.equal(flow.pending.read(), null)
  assert.equal(flow.sessions.getSnapshot().identity.id, user.id)
  assert.doesNotMatch(
    JSON.stringify(flow.sessions.getSnapshot()),
    /private-|012345/,
  )
  await assert.rejects(flow.verifySignupOtp('012345'), /Sign Up/)
  assert.equal(calls.length, 1)
})

test('local validation, missing client and expiration prevent SDK calls', async (t) => {
  let calls = 0
  const flow = setup(t, { verifyOtp: () => calls++ })
  for (const token of [
    '',
    '12345',
    '1234567',
    '123a56',
    '12345 ',
    '১২৩৪৫৬',
    123456,
    null,
  ])
    await assert.rejects(flow.verifySignupOtp(token), /6 digits/)
  const offline = createSignupOtp(null, flow.pending, flow.sessions)
  await assert.rejects(offline.verifySignupOtp('000001'), /unavailable/)
  t.mock.timers.tick(300000)
  await assert.rejects(flow.verifySignupOtp('000001'), /expired/)
  assert.equal(calls, 0)
  assert.ok(flow.pending.read())
})

test('ambiguous, consumed, throttled and transport errors stay private and allow correction', async (t) => {
  let result
  const flow = setup(t, { verifyOtp: () => result })
  const initial = flow.pending.read()
  for (const [error, hint] of [
    [{ code: 'otp_expired' }, /invalid or has expired/],
    [{ code: 'invalid_credentials' }, /invalid or has expired/],
    [{ status: 403 }, /invalid or has expired/],
    [{ status: 429 }, /Too many/],
    [{ code: 'over_request_rate_limit' }, /Too many/],
    [{ name: 'AuthRetryableFetchError', status: 0 }, /internet/],
    [{ status: 503 }, /couldn’t verify/],
    [{ code: 'request_timeout' }, /timed out/],
  ]) {
    result = {
      data: { session: null, user: null },
      error: { ...error, message: 'private-detail 482951' },
    }
    await assert.rejects(flow.verifySignupOtp('482951'), (failure) => {
      assert.ok(failure instanceof AuthFeedback)
      assert.match(failure.message, hint)
      assert.doesNotMatch(failure.message, /private|482951|@/)
      assert.equal(failure.cause, undefined)
      return true
    })
    assert.equal(flow.pending.read(), initial)
    assert.equal(flow.sessions.getSnapshot().status, 'guest')
  }
  result = success
  await flow.verifySignupOtp('999999')
  assert.equal(flow.sessions.getSnapshot().status, 'authenticated')
  assert.equal(flow.pending.read(), null)
})

test('missing, expired, malformed or inconsistent sessions never grant access', async (t) => {
  let result
  const flow = setup(t, { verifyOtp: () => result })
  for (const data of [
    undefined,
    {},
    { session: null, user },
    { session: { user } },
    { session: { ...session, expires_at: 1 } },
    { session, user: { id: 'other' } },
  ]) {
    result = { data, error: null }
    await assert.rejects(flow.verifySignupOtp('000001'), /Refresh/)
    assert.equal(flow.sessions.getSnapshot().status, 'guest')
    assert.ok(flow.pending.read())
  }
  result = undefined
  await assert.rejects(flow.verifySignupOtp('000001'), /couldn’t verify/)
})

test('one in-flight verification blocks resend and duplicates, and can succeed across local expiry', async (t) => {
  const gate = Promise.withResolvers()
  let calls = 0
  const flow = setup(t, {
    verifyOtp() {
      calls++
      return gate.promise
    },
  })
  t.mock.timers.tick(299999)
  const first = flow.verifySignupOtp('000001')
  await assert.rejects(flow.verifySignupOtp('000001'), /progress/)
  await assert.rejects(flow.resendSignupOtp(), /progress/)
  assert.equal(calls, 1)
  t.mock.timers.tick(5000)
  gate.resolve(success)
  await first
  assert.equal(flow.sessions.getSnapshot().status, 'authenticated')
})

test('a late result alone cannot revive an abandoned verification', async (t) => {
  const gate = Promise.withResolvers()
  const flow = setup(t, { verifyOtp: () => gate.promise })
  const request = flow.verifySignupOtp('000001')
  flow.pending.issue('other@example.test')
  gate.resolve(success)
  await assert.rejects(request)
  assert.equal(flow.sessions.getSnapshot().status, 'guest')
  assert.equal(flow.pending.read().email, 'other@example.test')
  flow.emit('SIGNED_IN', session)
  assert.equal(flow.pending.read(), null)
})
