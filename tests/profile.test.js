import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initials,
  validateProfile,
  createProfile,
} from '../src/services/profile.js'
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

test('unreadable profiles cannot be overwritten with fallback identity fields', async () => {
  const identity = { id: 'qa', name: 'Reader' }
  for (const raw of [
    '{',
    'null',
    '{"name":"Reader","bio":"","avatar":"bad"}',
  ]) {
    const profile = createProfile(identity, () => ({
      getItem: () => raw,
      setItem: () => assert.fail('unexpected overwrite'),
    }))
    const previous = profile.read()
    assert.equal(previous.unreadable, true)
    await assert.rejects(
      profile.save({ ...previous, name: 'New' }, previous),
      /unavailable/,
    )
  }
})

test('saved profile edits override only the matching account and survive switching', async () => {
  const records = new Map()
  const storage = () => ({
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  })
  const open = (id) => createProfile({ id, name: 'Default' }, storage)
  for (const id of ['first', 'second', 'demo']) {
    const store = open(id)
    const initial = store.read()
    assert.deepEqual(initial, { name: 'Default', bio: '', avatar: null })
    await store.save({ ...initial, name: id, bio: id + ' only' }, initial)
  }
  for (const id of ['first', 'second', 'demo'])
    assert.equal(open(id).read().bio, id + ' only')
})
