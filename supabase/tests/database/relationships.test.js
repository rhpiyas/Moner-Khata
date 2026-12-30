import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, bob, missing, one, rejects, rows } from './fixture.js'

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

test('metadata updates, new identities and repeated initialization preserve edits', async () => {
  await rows("UPDATE profiles SET full_name = 'Edited', avatar_path = 'custom/photo' WHERE id = $1", [alice])
  await rows("UPDATE user_settings SET theme = 'dark', auto_save = false WHERE user_id = $1", [alice])
  const edited = await account(alice)
  await rows("UPDATE auth.users SET raw_user_meta_data = '{\"name\":\"Other\"}' WHERE id = $1", [alice])
  await rows('INSERT INTO auth.users (id) VALUES ($1)', [missing])
  assert.deepEqual(await account(alice), edited)

  // Exercise both conflict targets with the same UUID without altering auth.users.
  await rows('CREATE TEMP TABLE replay (LIKE auth.users)')
  await rows(`CREATE TRIGGER replay_insert AFTER INSERT ON replay
    FOR EACH ROW EXECUTE FUNCTION private.handle_new_user()`)
  await rows('INSERT INTO replay SELECT * FROM auth.users WHERE id = $1', [alice])
  assert.deepEqual(await account(alice), edited)
})

test('metadata updates do not backfill missing application rows', async () => {
  await rows('DELETE FROM profiles WHERE id = $1', [alice])
  await rows('DELETE FROM user_settings WHERE user_id = $1', [alice])
  await rows("UPDATE auth.users SET raw_user_meta_data = '{}' WHERE id = $1", [alice])
  assert.deepEqual(await account(alice), { user: [{ id: alice }], profile: [], notes: [], settings: [] })
})

test('a settings failure rolls back the Auth insert and profile together', async () => {
  const other = await account(bob)
  // Limit the fault to new settings in this test transaction.
  await rows("ALTER TABLE user_settings ADD CONSTRAINT test_settings_failure CHECK (theme <> 'paper') NOT VALID")
  await rejects('INSERT INTO auth.users (id) VALUES ($1)', [missing],
    { code: '23514', constraint: 'test_settings_failure' })
  assert.deepEqual(await account(missing), { user: [], profile: [], notes: [], settings: [] })
  assert.deepEqual(await account(bob), other)
})
