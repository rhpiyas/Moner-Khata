import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmailRegistration } from '../src/services/emailRegistration.js'

const form = {
  fullName: '  রাকিব  হাসান  ',
  email: '  Reader+notes@example.test  ',
  password: '  abcdef  ',
  confirmation: '  abcdef  ',
}
const pending = { status: 'pending', maskedEmail: 'Re***@example.test' }
const response = {
  data: { user: { id: 'synthetic' }, session: null },
  error: null,
}
const service = (signUp) =>
  createEmailRegistration(() => ({ auth: { signUp } }))

test('signup forwards only normalized identity and the original password', async () => {
  let payload
  const register = service((input) => {
    payload = input
    return response
  })
  assert.deepEqual(await register(form), pending)
  assert.deepEqual(payload, {
    email: 'Reader+notes@example.test',
    password: form.password,
    options: { data: { full_name: 'রাকিব  হাসান' } },
  })
})

test('obfuscated responses and explicit account conflicts do not reveal status', async () => {
  for (const identities of [[], [{ provider: 'email' }]]) {
    const register = service(() => ({
      data: { user: { id: 'synthetic', identities }, session: null },
    }))
    assert.deepEqual(await register(form), pending)
    assert.equal(
      (await register({ ...form, email: 'x@example.test' })).maskedEmail,
      '***@example.test',
    )
  }
  for (const code of ['email_exists', 'user_already_exists']) {
    await assert.rejects(
      service(() => ({ error: { code } }))(form),
      /couldn’t confirm/,
    )
  }
})

test('session result carries no user or credentials into navigation', async () => {
  const register = service(() => ({
    data: {
      user: { id: 'synthetic' },
      session: { access_token: 'private-marker', user: { id: 'synthetic' } },
    },
  }))
  assert.deepEqual(await register(form), { status: 'session' })
})

test('missing client, empty responses and exceptions cannot simulate success', async () => {
  await assert.rejects(createEmailRegistration(() => null)(form), /unavailable/)
  await assert.rejects(
    service(() => ({ data: { user: null, session: null } }))(form),
    /couldn’t confirm/,
  )
  const register = service(() => {
    throw new TypeError('private-marker')
  })
  await assert.rejects(register(form), (error) => {
    assert.match(error.message, /couldn’t confirm/)
    assert.equal(error.cause, undefined)
    assert.ok(!error.message.includes('private-marker'))
    return true
  })
})

test('in-flight signup rejects duplicates, never retries and releases after failure', async () => {
  const gate = Promise.withResolvers()
  let calls = 0
  const register = service(() => (++calls === 1 ? gate.promise : response))
  const first = register(form)
  await assert.rejects(register(form), /in progress/)
  gate.resolve({ error: { code: 'over_email_send_rate_limit', status: 429 } })
  await assert.rejects(first, /email requests/)
  assert.equal(calls, 1)
  assert.deepEqual(await register(form), pending)
  assert.equal(calls, 2)
})

test('leaving while loading the client prevents the request', async () => {
  const controller = new globalThis.AbortController()
  let calls = 0
  const register = service(() => {
    calls++
    return response
  })
  const request = register(form, controller.signal)
  controller.abort()
  await assert.rejects(request)
  assert.equal(calls, 0)
})

test('malformed signup responses cannot report registration success', async () => {
  for (const data of [
    { user: {} },
    { user: true },
    { session: {} },
    { session: { access_token: 'private-marker' } },
  ]) {
    await assert.rejects(service(() => ({ data }))(form), /couldn’t confirm/)
  }
})

test('a pending registration requires an explicit null session and a returned session must match the user', async () => {
  const user = { id: 'reader' }
  const session = { access_token: 'private-marker', user }
  for (const data of [
    { user },
    { session },
    { user: { id: 'other' }, session },
  ]) {
    await assert.rejects(service(() => ({ data }))(form), /couldn’t confirm/)
  }
})
