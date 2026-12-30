import assert from 'node:assert/strict'
import test from 'node:test'
import { captureCallback } from '../src/services/oauthCallback.js'
import { createSessionStore } from '../src/services/sessionStore.js'

function capture(parameters) {
  const url = new globalThis.URL('https://app.example.test/auth/callback' + parameters)
  const finish = captureCallback(url, {
    replaceState: (_, title, path) => {
      url.href = new globalThis.URL(path, url).href
    },
  })
  assert.equal(url.href, 'https://app.example.test/auth/callback')
  return finish
}

test('callback strips parameters immediately and shares a single exchange across mounts', async () => {
  const finish = capture('?code=fixture&next=https://outside.example.test')
  const calls = []
  const store = createSessionStore({
    async exchangeCodeForSession(code) {
      calls.push(code)
      return {
        data: { session: { user: { id: 'reader' }, access_token: 'fixture' } },
      }
    },
  })
  const first = finish(store.exchange)
  assert.equal(first, finish(store.exchange))
  assert.equal(await first, null)
  assert.equal(await finish(store.exchange), null)
  assert.deepEqual(calls, ['fixture'])
  assert.equal(store.getSnapshot().identity.id, 'reader')
})

test('errors in either URL component and ambiguous or missing codes never exchange', async () => {
  let calls = 0
  for (const [parameters, expected] of [
    ['', /invalid/],
    ['?code=one&code=two', /invalid/],
    ['?type=recovery&code=fixture', /invalid/],
    ['?code=fixture#access_token=private', /invalid/],
    ['?error=access_denied&code=fixture', /cancelled/],
    [
      '?code=fixture#error=server_error&error_description=private',
      /temporarily/,
    ],
  ]) {
    const message = await capture(parameters)(() => calls++)
    assert.match(message, expected)
    assert.doesNotMatch(message, /private|fixture/)
  }
  assert.equal(calls, 0)
})

test('missing verifier, invalid result and exchange errors show safe messages without retries', async () => {
  for (const [error, expected] of [
    [null, /invalid/],
    [{ code: 'flow_state_expired' }, /expired/],
    [{ code: 'flow_state_not_found' }, /expired/],
    [{ code: 'pkce_code_verifier_not_found' }, /expired/],
    [{ status: 0 }, /connection/],
    [{ message: 'private' }, /couldn’t/],
  ]) {
    const finish = capture('?code=fixture')
    const store = createSessionStore({
      exchangeCodeForSession: async () => ({ error }),
    })
    const message = await finish(store.exchange)
    assert.match(message, expected)
    assert.equal(await finish(() => null), message)
    assert.doesNotMatch(message, /private|fixture/)
  }
  assert.match(
    await capture('?code=fixture')(createSessionStore(null).exchange),
    /unavailable/,
  )
})
