import test from 'node:test'
import assert from 'node:assert/strict'
import { startGoogle } from '../src/services/googleAuth.js'

const origin = 'https://app.example.test'
const supabaseUrl = 'https://project.example.test'
const url =
  supabaseUrl +
  '/auth/v1/authorize?provider=google&redirect_to=' +
  encodeURIComponent(origin + '/auth/callback')

test('Google start uses only the current origin and does not navigate after unmount', async () => {
  const destinations = []
  const location = { origin, assign: (to) => destinations.push(to) }
  const auth = {
    async signInWithOAuth(request) {
      assert.deepEqual(request, {
        provider: 'google',
        options: {
          redirectTo: origin + '/auth/callback',
          skipBrowserRedirect: true,
        },
      })
      return { data: { url } }
    },
  }
  await startGoogle({ auth, supabaseUrl }, { aborted: false }, location)
  await startGoogle({ auth, supabaseUrl }, { aborted: true }, location)
  assert.deepEqual(destinations, [url])
})

test('invalid destinations, missing configuration and private failures stay on the form', async () => {
  for (const [result, expected] of [
    [null, /unavailable/],
    [{ data: {} }, /invalid/],
    [
      { data: { url: url + '&redirect_to=https://untrusted.example.test' } },
      /invalid/,
    ],
    [{ data: { url: url + '&provider=other' } }, /invalid/],
    [{ data: { url: url + '#access_token=private' } }, /invalid/],
    [{ data: { url: 'https://invalid.example.test' } }, /invalid/],
    [
      { error: { code: 'provider_disabled', message: 'private' } },
      /unavailable/,
    ],
    [{ error: new TypeError('private') }, /couldn’t sign/],
  ]) {
    const client = result && {
      supabaseUrl,
      auth: { signInWithOAuth: async () => result },
    }
    await assert.rejects(startGoogle(client ?? {}, {}, { origin }), expected)
  }
})
