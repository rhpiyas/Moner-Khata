import test from 'node:test'
import assert from 'node:assert/strict'
import { createMockAuth } from '../src/services/mockAuthService.js'

function memory() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    contents: () => [...values.values()],
  }
}

function setup(now) {
  const storage = { sessionStorage: memory(), localStorage: memory() }
  return { ...storage, service: createMockAuth({ storage, delay: 0, now }) }
}

const credentials = { email: 'demo@monerkhata.test', password: 'Demo1234' }

test('login stores just a flag in the selected scope and logout clears it', async () => {
  const { service, localStorage, sessionStorage } = setup()
  await assert.rejects(
    service.login({ ...credentials, password: 'Demo1234 ' }),
    /Incorrect/,
  )
  assert.equal(service.getSession(), false)
  await service.login(credentials)
  assert.deepEqual(sessionStorage.contents(), ['active'])
  assert.deepEqual(localStorage.contents(), [])
  await service.login({ ...credentials, remember: true })
  assert.deepEqual(localStorage.contents(), ['active'])
  assert.deepEqual(sessionStorage.contents(), [])
  assert.equal(service.getSession(), true)
  await service.logout()
  assert.equal(service.getSession(), false)
})

test('leaving a pending login does not create a session', async () => {
  const { service } = setup()
  const controller = new globalThis.AbortController()
  const pending = service.login(credentials, controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(service.getSession(), false)
})

test('demo recovery enforces cooldown, replacement, expiry and one-time use across reload', async () => {
  let time = 10000
  const { service, sessionStorage, localStorage } = setup(() => time)
  const first = await service.requestPasswordReset(credentials)
  assert.match(first.demoCode, /^\d{6}$/)
  assert.equal(first.maskedEmail, 'de***@monerkhata.test')
  assert.equal(first.expiresAt - first.issuedAt, 300000)
  assert.equal(service.getSession(), false)
  assert.ok(!sessionStorage.contents().join('').includes(credentials.password))
  const restored = createMockAuth({
    storage: { sessionStorage, localStorage },
    now: () => time,
    delay: 0,
  })
  assert.deepEqual(restored.getChallenge(), first)
  time += 59999
  await assert.rejects(service.resendOtp(), /wait/)
  time++
  const next = await service.resendOtp()
  assert.notEqual(next.demoCode, first.demoCode)
  await assert.rejects(service.verifyOtp(first.demoCode), /incorrect/)
  time = next.expiresAt
  await assert.rejects(service.verifyOtp(next.demoCode), /expired/)
  const final = await service.resendOtp()
  assert.equal(await service.verifyOtp(final.demoCode), 'recovery')
  assert.equal(service.getSession(), false)
  assert.equal(service.canReset(), true)
  await assert.rejects(service.verifyOtp(final.demoCode), /already used/)
})

test('recovery grants one temporary reset without signing in or retaining passwords', async () => {
  let time = 10000
  const { service, sessionStorage } = setup(() => time)
  await assert.rejects(service.resetPassword(credentials), /verify/)
  const { demoCode } = await service.requestPasswordReset(credentials)
  assert.equal(await service.verifyOtp(demoCode), 'recovery')
  assert.equal(service.getSession(), false)
  assert.equal(service.canReset(), true)
  await service.resetPassword(credentials)
  assert.deepEqual(sessionStorage.contents(), [])
  assert.equal(service.canReset(), false)
  const next = await service.requestPasswordReset(credentials)
  await service.verifyOtp(next.demoCode)
  time += 300000
  assert.equal(service.canReset(), false)
})

test('stale signup codes cannot be resent or exchanged for a demo session', async () => {
  const { service, sessionStorage } = setup(() => 100000)
  const stale = {
    purpose: 'signup',
    issuedAt: 0,
    expiresAt: 300000,
    maskedEmail: 'de***@monerkhata.test',
    demoCode: '123456',
    fullName: 'রাকিব হাসান',
    email: credentials.email,
  }
  sessionStorage.setItem('monerkhata.mock.verification', JSON.stringify(stale))
  assert.equal(service.signup, undefined)
  assert.equal(service.getChallenge(), null)
  await assert.rejects(service.resendOtp(), /no longer available/)
  await assert.rejects(service.verifyOtp(stale.demoCode), /no longer available/)
  assert.equal(service.getSession(), false)
  assert.equal(service.canReset(), false)
  assert.equal(service.getIdentity().verified, false)
})

test('legacy demo identities remain isolated and clear on logout', async () => {
  const { service, sessionStorage } = setup()
  sessionStorage.setItem('monerkhata.mock.displayName', 'রাকিব হাসান')
  sessionStorage.setItem('monerkhata.mock.email', credentials.email)
  assert.equal(service.getDisplayName(), 'রাকিব হাসান')
  assert.equal(service.getIdentity().email, credentials.email)
  assert.equal(service.getIdentity().verified, true)
  await service.logout()
  assert.deepEqual(sessionStorage.contents(), [])
  await service.login(credentials)
  assert.equal(service.getDisplayName(), 'Rakib Hasan Piyas')
  assert.equal(service.getIdentity().verified, false)
})
