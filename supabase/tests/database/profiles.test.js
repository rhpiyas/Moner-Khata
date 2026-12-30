import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { alice, bob, missing, one, rejects, rows } from './fixture.js'

// Exercise direct inserts with the Auth identities but without initialized rows.
beforeEach(async () => {
  await rows('DELETE FROM profiles')
})

const insert = 'INSERT INTO profiles (id, full_name) VALUES ($1, $2)'

for (const name of ['পরীক্ষা নাম', 'Sample Writer']) {
  test(`profile stores ${name} with optional avatar and initial timestamps`, async () => {
    await rows(insert, [alice, name])
    assert.deepEqual(await one(`
      SELECT id, full_name, avatar_path, created_at = now() AND updated_at = now() AS initialized
      FROM profiles
    `), { id: alice, full_name: name, avatar_path: null, initialized: true })
  })
}

test('different users can share a name', async () => {
  for (const id of [alice, bob]) await rows(insert, [id, 'Shared'])
  assert.deepEqual(await rows("SELECT id FROM profiles WHERE full_name = 'Shared' ORDER BY id"),
    [{ id: alice }, { id: bob }])
})

test('renaming a profile preserves its identity, avatar and creation time', async () => {
  const original = await one(`
    INSERT INTO profiles (id, full_name, avatar_path) VALUES ($1, 'Before', 'test/avatar')
    RETURNING id, avatar_path, created_at
  `, [alice])
  await rows("UPDATE profiles SET full_name = 'After' WHERE id = $1", [alice])
  assert.deepEqual(await one('SELECT id, full_name, avatar_path, created_at FROM profiles'),
    { ...original, full_name: 'After' })
})

test('profile name is required', () =>
  rejects(insert, [alice, null], { code: '23502', column: 'full_name' }))

test('profile requires an existing owner', () =>
  rejects(insert, [missing, 'Missing'], { code: '23503', constraint: 'profiles_id_fkey' }))

test('a user can have only one profile', async () => {
  await rows(insert, [alice, 'First'])
  await rejects(insert, [alice, 'Second'], { code: '23505', constraint: 'profiles_pkey' })
})
