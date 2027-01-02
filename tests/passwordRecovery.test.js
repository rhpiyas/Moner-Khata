import test from 'node:test'
import assert from 'node:assert/strict'
import { createPendingRecovery, createPendingSignup } from '../src/services/pendingOtp.js'
import { createPasswordRecovery } from '../src/services/passwordRecovery.js'
import { otpCountdown } from '../src/utils/otpTime.js'

const email = 'Reader+notes@example.test'
const accepted = { data: {}, error: null }
const start = 1710000000000
const key = 'monerkhata.auth.pendingRecovery'

function setup(t, send = () => accepted) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: start })
  const values = new Map()
  const tab = {
    sessionStorage: {
      getItem: (k) => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, v),
      removeItem: (k) => values.delete(k),
    },
  }
  const pending = createPendingRecovery(tab)
  const signup = createPendingSignup(tab)
  const calls = []
  const flow = createPasswordRecovery({
    auth: { resetPasswordForEmail(...args) { calls.push(args); return send() } },
    pending,
    clearSignup: signup.clear,
  })
  return { ...flow, pending, calls, signup, values, tab }
}

test('request trims the address, clears signup and stores only tab-scoped deadlines and email', async (t) => {
  const { requestPasswordRecovery, calls, signup, values, tab } = setup(t)
  signup.issue(email)
  const challenge = await requestPasswordRecovery({ email: '  ' + email + '  ' })
  assert.deepEqual(calls, [[email]])
  assert.equal(signup.read(), null)
  assert.equal(challenge.maskedEmail, 'Re***@example.test')
  assert.equal(values.size, 1)
  assert.deepEqual(JSON.parse(values.get(key)), {
    purpose: 'recovery', email, issuedAt: start, expiresAt: start + 300000,
  })
  t.mock.timers.tick(30000)
  const restored = createPendingRecovery(tab)
  assert.deepEqual(otpCountdown(restored.read(), Date.now()), { expires: 270, cooldown: 30 })
  assert.equal(calls.length, 1)
  t.mock.timers.tick(1770000)
  assert.equal(restored.read(), null)
  assert.equal(values.size, 0)
})

test('recovery rejects signup, forged authorization, stale and malformed records', (t) => {
  const { tab, values, pending } = setup(t)
  pending.issue(email)
  const valid = pending.read()
  for (const change of [
    { purpose: 'signup' }, { verified: true }, { remember: false },
    { resumedAt: start }, { expiresAt: start + 300001 }, { email: 'invalid' },
    { issuedAt: start + 1, expiresAt: start + 300001 },
  ]) {
    values.set(key, JSON.stringify({ ...valid, ...change }))
    assert.equal(createPendingRecovery(tab).read(), null)
    assert.equal(values.size, 0)
  }
  values.set(key, '{')
  assert.equal(createPendingRecovery(tab).read(), null)
  const blocked = createPendingRecovery({})
  blocked.issue(email)
  assert.equal(blocked.read().email, email)
  assert.equal(createPendingRecovery({}).read(), null)
})

test('invalid input and missing configuration never issue a challenge', async (t) => {
  const { requestPasswordRecovery, calls, pending } = setup(t)
  for (const email of ['', '   ', 'user@', 'a..b@example.test'])
    await assert.rejects(requestPasswordRecovery({ email }), /email address/)
  const offline = createPasswordRecovery({ pending, clearSignup() {} })
  await assert.rejects(offline.requestPasswordRecovery({ email }), /unavailable/)
  assert.equal(calls.length, 0)
  assert.equal(pending.read(), null)
})

test('account-specific replies share conditional feedback without hiding network or rate failures', async (t) => {
  let response
  const { requestPasswordRecovery, pending } = setup(t, () => {
    if (response instanceof Error) throw response
    return response
  })
  response = accepted
  const expected = await requestPasswordRecovery({ email })
  for (const code of ['user_not_found', 'user_banned', 'email_not_confirmed']) {
    pending.clear()
    response = { data: null, error: { code, message: 'private' } }
    assert.deepEqual(await requestPasswordRecovery({ email }), expected)
  }
  pending.clear()
  for (const [error, hint] of [
    [{ status: 0 }, /internet/], [{ status: 429 }, /Too many/],
    [{ code: 'over_email_send_rate_limit' }, /Too many/],
    [{ name: 'TimeoutError' }, /timed out/], [{ status: 503 }, /temporarily/],
    [{ code: 'user_not_found', status: 500 }, /temporarily/],
    [{ code: 'email_address_invalid' }, /valid email/],
  ]) {
    response = { error: { ...error, message: 'private' } }
    await assert.rejects(requestPasswordRecovery({ email }), hint)
    assert.equal(pending.read(), null)
  }
  response = new TypeError('private')
  await assert.rejects(requestPasswordRecovery({ email }), /internet/)
  response = { error: null }
  await assert.rejects(requestPasswordRecovery({ email }), /Something went wrong/)
})

test('request lock survives unmount and a superseded reply cannot restore the address', async (t) => {
  const gate = Promise.withResolvers()
  const flow = setup(t, () => gate.promise)
  const first = flow.requestPasswordRecovery({ email })
  await assert.rejects(flow.requestPasswordRecovery({ email }), /progress/)
  flow.pending.clear()
  gate.resolve(accepted)
  await assert.rejects(first)
  assert.equal(flow.calls.length, 1)
  assert.equal(flow.pending.read(), null)
})

test('resend uses recover after 60 seconds, retains deadlines on failure and excludes verification', async (t) => {
  const gate = Promise.withResolvers()
  let response = { error: { status: 429 } }
  const flow = setup(t, () => response)
  const original = flow.pending.issue(email)
  t.mock.timers.tick(59999)
  await assert.rejects(flow.resendRecoveryOtp(), /wait/)
  assert.equal(flow.calls.length, 0)
  t.mock.timers.tick(1)
  await assert.rejects(flow.resendRecoveryOtp(), /Too many/)
  assert.equal(flow.pending.getSnapshot(), original)
  t.mock.timers.tick(240000)
  await assert.rejects(flow.verifyRecoveryOtp('012345'), /expired/)
  response = gate.promise
  const resend = flow.resendRecoveryOtp()
  await assert.rejects(flow.resendRecoveryOtp(), /progress/)
  await assert.rejects(flow.verifyRecoveryOtp('012345'), /progress/)
  gate.resolve(accepted)
  assert.deepEqual(otpCountdown(await resend, Date.now()), { cooldown: 60, expires: 300 })
  assert.deepEqual(flow.calls, [[email], [email]])
})

test('wrong purpose and non-six-digit inputs cannot reach Auth', async (t) => {
  const { pending, verifyRecoveryOtp, signup } = setup(t)
  signup.issue(email)
  const wrong = createPasswordRecovery({ pending: signup })
  await assert.rejects(wrong.verifyRecoveryOtp('012345'), /request a new/)
  pending.issue(email)
  for (const token of [null, 123456, '', '12345', '1234567', '12a345', '১২৩৪৫৬'])
    await assert.rejects(verifyRecoveryOtp(token), /6 digits/)
})

test('returning to the same address during cooldown resumes without another email', async (t) => {
  const flow = setup(t)
  const original = await flow.requestPasswordRecovery({ email })
  t.mock.timers.tick(59000)
  assert.equal(await flow.requestPasswordRecovery({ email: email.toLowerCase() }), original)
  assert.equal(flow.calls.length, 1)
  t.mock.timers.tick(1000)
  await flow.requestPasswordRecovery({ email })
  assert.deepEqual(flow.calls, [[email], [email]])
})

test('an already cancelled request preserves pending signup and recovery state', async (t) => {
  const flow = setup(t)
  const signup = flow.signup.issue(email)
  const recovery = flow.pending.issue(email)
  const signal = globalThis.AbortSignal.abort()
  await assert.rejects(
    flow.requestPasswordRecovery({ email: 'next@example.test' }, signal),
    { name: 'AbortError' },
  )
  assert.equal(flow.signup.getSnapshot(), signup)
  assert.equal(flow.pending.getSnapshot(), recovery)
  assert.deepEqual(flow.calls, [])
})
