import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createAuthFetch } from '../src/lib/authFetch.js'

const origin = 'https://project.example.test'

test('auth requests abort at the transport once and respect an earlier caller abort', async () => {
  const calls = []
  const send = createAuthFetch(async (url, { signal }) => {
    calls.push(url)
    await delay(1000, null, { signal })
  }, 20)
  await assert.rejects(send(origin + '/auth/v1/signup'), { name: 'AbortError' })
  const controller = new globalThis.AbortController()
  const exchange = send(origin + '/auth/v1/token?grant_type=pkce', {
    signal: controller.signal,
  })
  controller.abort()
  await assert.rejects(
    exchange,
    (error) => error.cause === controller.signal.reason,
  )
  assert.equal(calls.length, 2)
})

test('other requests pass through without a new deadline', async () => {
  const options = { method: 'GET' }
  const send = createAuthFetch((_, init) => init)
  assert.equal(send(origin + '/rest/v1/example', options), options)
})
