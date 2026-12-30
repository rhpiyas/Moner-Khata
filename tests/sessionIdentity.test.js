import test from 'node:test'
import assert from 'node:assert/strict'
import { sessionIdentity } from '../src/services/sessionIdentity.js'

test('session identity exposes display fields only and accepts trusted Google photos', () => {
  const picture = 'https://lh3.googleusercontent.com/a/example'
  const user = {
    id: 'user-1',
    email: 'reader@example.test',
    email_confirmed_at: '2026-01-01',
    user_metadata: {
      full_name: ' Reader One ',
      name: 'Other',
      role: 'admin',
      avatar_url: 'https://lh3.googleusercontent.com.example.test/untrusted',
      picture,
    },
  }
  const session = { access_token: 'fixture', user }
  assert.deepEqual(sessionIdentity(session), {
    id: 'user-1',
    scope: 'monerkhata.user.user-1.',
    email: user.email,
    name: 'Reader One',
    verified: true,
    photo: picture,
  })
  user.user_metadata = {
    full_name: ' ',
    name: 'Other',
    picture: 'http://lh3.googleusercontent.com/a',
  }
  assert.equal(sessionIdentity(session).name, 'Other')
  assert.equal(sessionIdentity(session).photo, undefined)
  user.user_metadata = { full_name: {}, name: 2 }
  assert.equal(sessionIdentity(session).name, 'User')
  assert.equal(sessionIdentity({ ...session, expires_at: 1 }), null)
  assert.equal(sessionIdentity({ user }), null)
  assert.equal(sessionIdentity({ access_token: 'fixture' }), null)
})
