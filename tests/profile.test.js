import test from 'node:test'
import assert from 'node:assert/strict'
import { initials, validateProfile } from '../src/services/profile.js'
test('initials preserve graphemes and use first and last words', () => {
  assert.equal(initials(' Rakib Hasan Piyas '), 'RP')
  assert.equal(initials('রাকিব হাসান'), 'রাহা')
  assert.equal(initials('maya'), 'M')
  assert.equal(initials('  '), '?')
})
test('profile accepts single names and limits the bio', () => {
  assert.ok(validateProfile({ name: '  ', bio: '' }))
  assert.ok(validateProfile({ name: 'a'.repeat(81), bio: '' }))
  assert.ok(validateProfile({ name: 'নাম', bio: 'a'.repeat(251) }))
  assert.equal(
    validateProfile({ name: 'নাম', bio: 'a'.repeat(250) }),
    undefined,
  )
})
