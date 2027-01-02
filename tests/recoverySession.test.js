import test from 'node:test'
import assert from 'node:assert/strict'
import { createPasswordRecovery } from '../src/services/passwordRecovery.js'
import { createPendingRecovery } from '../src/services/pendingOtp.js'
import { createRecoverySession } from '../src/services/recoverySession.js'

const email = 'Reader@example.test'
const user = { id: 'reader', email: email.toLowerCase() }
const session = { user, access_token: 'synthetic-access', expires_at: 1710003600 }
const verified = { data: { session, user }, error: null }
const input = { password: '  Synthetic  ', confirmation: '  Synthetic  ' }

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1710000000000 })
  const pending = createPendingRecovery({})
  pending.issue(email)
  const calls = { verify: [], update: [], logout: [], listeners: 0, disposed: 0 }
  const auth = {
    onAuthStateChange(listener) {
      calls.listeners++
      this.emit = listener
      const subscription = { unsubscribe: () => calls.listeners-- }
      return { data: { subscription } }
    },
    verifyOtp(body) {
      calls.verify.push(body)
      return verified
    },
    getSession: () => verified,
    updateUser(body) {
      calls.update.push(body)
      return { data: { user }, error: null }
    },
    signOut(options) {
      calls.logout.push(options)
      return { error: null }
    },
    dispose() { calls.disposed++ },
  }
  const recovery = createRecoverySession(() => auth)
  const flow = createPasswordRecovery({ pending, session: recovery })
  return { pending, auth, calls, ...flow, ...recovery }
}

for (const event of ['PASSWORD_RECOVERY', 'SIGNED_IN']) {
  test(event + ' before or after verification never grants access on its own', async (t) => {
    const flow = setup(t)
    const gate = Promise.withResolvers()
    const verify = flow.auth.verifyOtp
    flow.auth.verifyOtp = (body) => {
      verify(body)
      return gate.promise
    }
    const request = flow.verifyRecoveryOtp('012345')
    flow.auth.emit(event, session)
    assert.equal(flow.getSnapshot(), null)
    await assert.rejects(flow.verifyRecoveryOtp('012345'), /progress/)
    await assert.rejects(flow.resendRecoveryOtp(), /progress/)
    gate.resolve(verified)
    await request
    flow.auth.emit(event, session)
    flow.auth.emit('TOKEN_REFRESHED', session)
    assert.equal(flow.getSnapshot(), 'ready')
    assert.deepEqual(flow.calls.verify, [{ email, token: '012345', type: 'recovery' }])
    assert.equal(flow.pending.read(), null)
    await flow.cancelPasswordRecovery()
    flow.auth.emit(event, session)
    assert.equal(flow.getSnapshot(), 'cancelled')
    assert.equal(flow.calls.listeners, 0)
    assert.equal(flow.calls.disposed, 1)
    assert.deepEqual(flow.calls.logout, [{ scope: 'local' }])
    await assert.rejects(flow.updateRecoveredPassword(input), /expired/)
  })
}

test('invalid codes and inconsistent sessions leave the challenge available without a grant', async (t) => {
  const flow = setup(t)
  const pending = flow.pending.read()
  for (const response of [
    { error: { code: 'otp_expired', message: 'private' } },
    { error: { status: 403 } },
    { data: { session: null, user } },
    { data: { user, session: { user } } },
    { data: { user, session: { ...session, expires_at: 1 } } },
    { data: { user: { ...user, id: 'other' }, session } },
    { data: { user, session: { ...session, user: { ...user, email: 'other@example.test' } } } },
  ]) {
    flow.auth.verifyOtp = () => response
    await assert.rejects(flow.verifyRecoveryOtp('012345'), /expired/)
    assert.equal(flow.getSnapshot(), null)
    assert.equal(flow.pending.read(), pending)
    assert.equal(flow.calls.listeners, 0)
  }
})

test('an abandoned verification cannot recreate recovery even after a successful SDK response', async (t) => {
  const flow = setup(t)
  const attempt = flow.verifyRecoveryOtp('012345')
  flow.pending.clear()
  await assert.rejects(attempt, /expired/)
  assert.equal(flow.getSnapshot(), null)
  assert.equal(flow.calls.disposed, 1)
})

test('only the matching session can update and consumed OTP expiry does not end that session', async (t) => {
  const flow = setup(t)
  await assert.rejects(flow.updateRecoveredPassword(input), /expired/)
  await flow.verifyRecoveryOtp('012345')
  t.mock.timers.tick(301000)
  for (const password of ['', 'short'])
    await assert.rejects(flow.updateRecoveredPassword({ password }), /password/i)
  const attempt = flow.updateRecoveredPassword(input)
  await assert.rejects(flow.updateRecoveredPassword(input), /progress/)
  await attempt
  assert.deepEqual(flow.calls.update, [{ password: input.password }])
  assert.deepEqual(flow.calls.logout, [{ scope: 'local' }])
  assert.equal(flow.getSnapshot(), 'completed')
  flow.clearOutcome()
  assert.equal(flow.getSnapshot(), null)
  await assert.rejects(flow.updateRecoveredPassword(input), /expired/)
})

test('same, weak, rate and network errors permit retry without leaking responses', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  for (const [error, hint] of [
    [{ code: 'same_password' }, /different/], [{ code: 'weak_password' }, /stronger/],
    [{ status: 429 }, /Too many/], [{ status: 0 }, /internet/],
    [{ status: 503 }, /temporarily/], [{ name: 'TimeoutError' }, /timed out/],
  ]) {
    flow.auth.updateUser = () => ({ error: { ...error, message: 'private' } })
    await assert.rejects(flow.updateRecoveredPassword(input), (failure) => {
      assert.match(failure.message, hint)
      assert.doesNotMatch(failure.message, /private|Synthetic/)
      return true
    })
    assert.equal(flow.getSnapshot(), 'ready')
  }
  flow.auth.updateUser = () => ({ error: { code: 'reauthentication_needed' } })
  await flow.updateRecoveredPassword(input)
  assert.equal(flow.getSnapshot(), 'expired')
})

for (const [name, result] of [
  ['missing', { data: { session: null } }],
  ['expired', { error: { code: 'session_expired' } }],
  ['another user', { data: { session: { ...session, user: { ...user, id: 'other' } } } }],
]) {
  test(name + ' session during update closes the form without changing any password', async (t) => {
    const flow = setup(t)
    await flow.verifyRecoveryOtp('012345')
    flow.auth.getSession = () => result
    await flow.updateRecoveredPassword(input)
    assert.equal(flow.calls.update.length, 0)
    if (name === 'another user') assert.equal(flow.calls.logout.length, 0)
    assert.equal(flow.calls.disposed, 1)
    assert.equal(flow.getSnapshot(), 'expired')
  })
}

test('sign-out during the session check stops an in-flight update', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  const update = flow.updateRecoveredPassword(input)
  flow.auth.emit('SIGNED_OUT', null)
  await update
  assert.equal(flow.calls.update.length, 0)
  assert.equal(flow.getSnapshot(), 'expired')
})

test('retry after successful update only signs out and releases the temporary client', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  const logout = flow.auth.signOut
  flow.auth.signOut = () => { throw new TypeError('offline') }
  await flow.updateRecoveredPassword(input)
  assert.equal(flow.getSnapshot(), 'updated-retry')
  await assert.rejects(flow.updateRecoveredPassword(input), /expired/)
  flow.auth.signOut = logout
  await flow.cancelPasswordRecovery()
  assert.equal(flow.getSnapshot(), 'completed')
  assert.equal(flow.calls.update.length, 1)
  assert.equal(flow.calls.logout.length, 1)
  assert.equal(flow.calls.listeners, 0)
  assert.equal(flow.calls.disposed, 1)
})

test('a recovery session without an SDK expiry cannot leave the reset form open indefinitely', async (t) => {
  const flow = setup(t)
  flow.auth.getSession = () => ({
    data: { session: { ...session, expires_at: undefined } }, error: null,
  })
  await assert.rejects(flow.verifyRecoveryOtp('012345'), /expired/)
  assert.equal(flow.getSnapshot(), null)
  assert.equal(flow.calls.listeners, 0)
})

test('a matching token refresh replaces the expiry timer and releases the session once', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  const finished = Promise.withResolvers()
  const stop = flow.subscribe(() => {
    if (flow.getSnapshot() === 'expired') finished.resolve()
  })
  t.after(stop)
  flow.auth.emit('TOKEN_REFRESHED', { ...session, expires_at: session.expires_at + 60 })
  t.mock.timers.tick(3600000)
  await Promise.resolve()
  assert.equal(flow.getSnapshot(), 'ready')
  t.mock.timers.tick(60000)
  await finished.promise
  assert.equal(flow.calls.listeners, 0)
  assert.equal(flow.calls.disposed, 1)
  assert.equal(flow.calls.logout.length, 1)
})

test('a suspended tab cannot revive an expired reset by reading a refreshed session', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  t.mock.timers.setTime(session.expires_at * 1000 + 1)
  flow.auth.getSession = () => ({
    data: { session: { ...session, expires_at: session.expires_at + 3600 } }, error: null,
  })
  await flow.updateRecoveredPassword(input)
  assert.equal(flow.calls.update.length, 0)
  assert.equal(flow.getSnapshot(), 'expired')
})

test('an identity change before cancellation cannot sign out the other account', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  flow.auth.getSession = () => ({
    data: { session: { ...session, user: { ...user, id: 'other' } } },
    error: null,
  })
  await flow.cancelPasswordRecovery()
  assert.equal(flow.calls.logout.length, 0)
  assert.equal(flow.calls.disposed, 1)
  assert.equal(flow.getSnapshot(), 'cancelled')
})

test('cleanup retry observes local removal without repeating sign-out or update', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  flow.auth.signOut = (options) => {
    flow.calls.logout.push(options)
    return { error: { status: 503 } }
  }
  await flow.updateRecoveredPassword(input)
  assert.equal(flow.getSnapshot(), 'updated-retry')
  flow.auth.getSession = () => ({ data: { session: null }, error: null })
  await flow.cancelPasswordRecovery()
  assert.equal(flow.calls.logout.length, 1)
  assert.equal(flow.calls.update.length, 1)
  assert.equal(flow.getSnapshot(), 'updated-warning')
  assert.equal(flow.calls.disposed, 1)
})

test('a lost update response suggests checking login, a failed preflight does not', async (t) => {
  const flow = setup(t)
  await flow.verifyRecoveryOtp('012345')
  const timeout = { error: { name: 'TimeoutError' } }
  flow.auth.getSession = () => timeout
  await assert.rejects(flow.updateRecoveredPassword(input), /timed out\. Please try again/)
  assert.equal(flow.calls.update.length, 0)
  flow.auth.getSession = () => verified
  flow.auth.updateUser = () => timeout
  await assert.rejects(flow.updateRecoveredPassword(input), /timed out.*logging in/)
  assert.equal(flow.getSnapshot(), 'ready')
  await flow.cancelPasswordRecovery()
})
