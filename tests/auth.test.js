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

function setup() {
  const storage = { sessionStorage: memory(), localStorage: memory() }
  return { ...storage, service: createMockAuth({ storage, delay: 0 }) }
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
