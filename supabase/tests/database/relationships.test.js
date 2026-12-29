import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, bob, one, rows } from './fixture.js'

async function account(id) {
  return {
    user: await rows('SELECT id FROM auth.users WHERE id = $1', [id]),
    profile: await rows('SELECT * FROM profiles WHERE id = $1', [id]),
    notes: await rows('SELECT * FROM notes WHERE user_id = $1 ORDER BY id', [id]),
    settings: await rows('SELECT * FROM user_settings WHERE user_id = $1', [id]),
  }
}

test('deleting one fixture user cascades to only their profile, notes and settings', async () => {
  for (const id of [alice, bob]) {
    await rows("INSERT INTO profiles (id, full_name) VALUES ($1, 'Writer')", [id])
    await rows('INSERT INTO user_settings (user_id) VALUES ($1)', [id])
    await rows('INSERT INTO notes (user_id, deleted_at) VALUES ($1, NULL), ($1, now())', [id])
    const before = await account(id)
    assert.equal(before.profile.length, 1)
    assert.equal(before.settings.length, 1)
    assert.deepEqual(before.notes.map(note => note.user_id), [id, id])
  }
  const other = await account(bob)
  assert.deepEqual(await one('DELETE FROM auth.users WHERE id = $1 RETURNING id', [alice]), { id: alice })
  assert.deepEqual(await account(alice), { user: [], profile: [], notes: [], settings: [] })
  assert.deepEqual(await account(bob), other)
})
