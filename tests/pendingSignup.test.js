import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmailRegistration } from '../src/services/emailRegistration.js'
import { createPendingSignup } from '../src/services/pendingSignup.js'
import { otpCountdown } from '../src/utils/otpTime.js'

const key = 'monerkhata.auth.pendingSignup'
const email = 'Reader+notes@example.test'
const form = {
  fullName: 'সারা হাসান',
  email: '  ' + email + ' ',
  password: 'private-fixture',
}
const response = {
  data: { user: { id: 'new-user', identities: [] }, session: null },
  error: null,
}
const issuedAt = 1710000000123
const expected = {
  purpose: 'signup',
  email,
  issuedAt,
  expiresAt: issuedAt + 300000,
}

function tab() {
  const values = new Map()
  const sessionStorage = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
    removeItem: (name) => values.delete(name),
  }
  return { sessionStorage, values }
}

test('only the trimmed pending address and deadlines survive a tab reload', async () => {
  let time = issuedAt
  const storage = tab()
  const pending = createPendingSignup(storage, () => time)
  const register = createEmailRegistration(
    () => ({ auth: { signUp: () => response } }),
    pending,
  )
  assert.deepEqual(await register(form), {
    status: 'pending',
    maskedEmail: 'Re***@example.test',
  })
  assert.deepEqual([...storage.values.keys()], [key])
  assert.deepEqual(JSON.parse(storage.sessionStorage.getItem(key)), expected)
  time += 30000
  const restored = createPendingSignup(storage, () => time)
  assert.deepEqual(restored.getSnapshot(), {
    maskedEmail: 'Re***@example.test',
    issuedAt,
    expiresAt: expected.expiresAt,
  })
  assert.deepEqual(otpCountdown(restored.getSnapshot(), time), {
    expires: 270,
    cooldown: 30,
  })
  time = expected.expiresAt
  assert.deepEqual(restored.read(), expected)
  time = issuedAt + 30 * 60 * 1000
  assert.equal(restored.read(), null)
  assert.equal(storage.values.size, 0)
})

test('invalid, future, extended, unrelated and over-retained records are discarded', () => {
  for (const input of [
    '{',
    'null',
    '[]',
    ...[
      { purpose: 'recovery' },
      { email: 'invalid' },
      { email: 4 },
      { email: ' ' + email },
      { issuedAt: issuedAt + 1, expiresAt: expected.expiresAt + 1 },
      { issuedAt: String(issuedAt) },
      { expiresAt: expected.expiresAt + 1 },
      { issuedAt: 1, expiresAt: 300001 },
      { password: 'private-fixture' },
    ].map((changes) => JSON.stringify({ ...expected, ...changes })),
  ]) {
    const storage = tab()
    storage.sessionStorage.setItem(key, input)
    const pending = createPendingSignup(storage, () => issuedAt)
    assert.equal(pending.getSnapshot(), null)
    assert.equal(storage.values.size, 0)
  }
})

test('blocked storage still allows a masked challenge in memory and cleanup', () => {
  const storage = {
    get sessionStorage() {
      throw new Error('blocked')
    },
  }
  const pending = createPendingSignup(storage)
  assert.equal(pending.issue(email).maskedEmail, 'Re***@example.test')
  assert.equal(pending.read().email, email)
  assert.equal(createPendingSignup(storage).read(), null)
  pending.clear()
  assert.equal(pending.read(), null)
})

test('an abandoned signup cannot overwrite a later challenge and session results never issue one', async () => {
  const pending = createPendingSignup(tab())
  const gate = Promise.withResolvers()
  const controller = new globalThis.AbortController()
  const register = createEmailRegistration(
    () => ({ auth: { signUp: () => gate.promise } }),
    pending,
  )
  pending.issue(email)
  const first = register(form, controller.signal)
  await Promise.resolve()
  assert.equal(pending.read(), null)
  controller.abort()
  pending.issue('other@example.test')
  gate.resolve(response)
  await assert.rejects(first)
  assert.equal(pending.read().email, 'other@example.test')

  const user = { id: 'reader' }
  const signUp = () => ({
    data: { user, session: { user, access_token: 'fixture' } },
  })
  const next = createEmailRegistration(() => ({ auth: { signUp } }), pending)
  assert.deepEqual(await next(form), { status: 'session' })
  assert.equal(pending.read(), null)
})

test('a sign-in or newer registration invalidates an outstanding null-session reply even before unmount', async () => {
  for (const replace of [false, true]) {
    const pending = createPendingSignup(tab())
    const gate = Promise.withResolvers()
    const register = createEmailRegistration(
      () => ({ auth: { signUp: () => gate.promise } }),
      pending,
    )
    const first = register(form)
    await Promise.resolve()
    if (replace) pending.begin()('newer@example.test')
    else pending.clear()
    gate.resolve(response)
    await assert.rejects(first, /couldn’t confirm/)
    assert.equal(
      pending.read()?.email,
      replace ? 'newer@example.test' : undefined,
    )
  }
})

test('login continuation reuses known deadlines and never manufactures a code lifetime', () => {
  let time = issuedAt
  const storage = tab()
  const pending = createPendingSignup(storage, () => time)
  const original = pending.issue(email)
  time += 15000
  assert.equal(pending.resume(email.toLowerCase()), original)
  assert.equal(otpCountdown(original, time).cooldown, 45)
  const other = 'other@example.test'
  const resumed = pending.resume(other)
  assert.deepEqual(otpCountdown(resumed, time), { expires: null, cooldown: 0 })
  assert.deepEqual(JSON.parse(storage.sessionStorage.getItem(key)), {
    purpose: 'signup', email: other, resumedAt: time,
  })
  const restored = createPendingSignup(storage, () => time)
  assert.deepEqual(restored.getSnapshot(), resumed)
  time += 30 * 60 * 1000
  assert.equal(restored.read(), null)
})

test('login preference follows the challenge across reload without extending cooldown', () => {
  const storage = tab()
  const flow = createPendingSignup(storage, () => issuedAt)
  flow.issue(email)
  flow.resume(email, false)
  assert.deepEqual(flow.read(), { ...expected, remember: false })
  const restored = createPendingSignup(storage, () => issuedAt + 10000)
  assert.equal(restored.read().remember, false)
  restored.resume(email, true)
  assert.deepEqual(restored.read(), { ...expected, remember: true })
  restored.issue(email)
  assert.equal(restored.read().remember, undefined)
})
