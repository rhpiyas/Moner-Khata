import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, asUser, bob, missing, one, rejects, rows } from './fixture.js'

for (const { table, key, defaults, edits, insert, protectedFields } of [
  {
    table: 'profiles', key: 'id',
    defaults: { full_name: 'User', avatar_path: null },
    edits: { full_name: 'Alice', avatar_path: 'alice/photo' },
    insert: "INSERT INTO profiles (id, full_name) VALUES ($1, 'Other')",
    protectedFields: ['id', 'created_at', 'updated_at'],
  },
  {
    table: 'user_settings', key: 'user_id',
    defaults: { theme: 'paper', default_view: 'grid', auto_save: true, sort_preferences: {} },
    edits: { theme: 'dark', default_view: 'list', auto_save: false, sort_preferences: { notes: 'title' } },
    insert: 'INSERT INTO user_settings (user_id) VALUES ($1)',
    protectedFields: ['user_id', 'updated_at'],
  },
]) {
  const select = `SELECT * FROM ${table} ORDER BY ${key}`
  const fields = Object.keys(edits).map((field, i) => `${field} = $${i + 1}`)
  const update = `UPDATE ${table} SET ${fields.join(', ')}`
  const values = Object.values(edits).map(v => typeof v === 'object' ? JSON.stringify(v) : v)
  const denied = { code: '42501', message: `permission denied for table ${table}` }

  test(`${table} signup defaults are private and only the owner can edit them`, async () => {
    const [first, second] = await rows(select)
    assert.deepEqual(first, { ...first, [key]: alice, ...defaults })
    assert.deepEqual(second, { ...second, [key]: bob, ...defaults })
    await asUser(bob, async () => assert.deepEqual(await rows(select), [second]))
    await asUser(alice, async () => {
      assert.deepEqual(await rows(select), [first])
      assert.deepEqual(await rows(`${update} WHERE ${key} = $${values.length + 1} RETURNING *`,
        [...values, bob]), [])
      assert.deepEqual(await one(update + ' RETURNING *', values), { ...first, ...edits })
    })
    assert.deepEqual(await rows(select), [{ ...first, ...edits }, second])
  })

  test(`${table} rejects owner and timestamp edits, direct creation and deletion`, async () => {
    const before = await rows(select)
    await asUser(alice, async () => {
      for (const field of protectedFields) {
        await rejects(`UPDATE ${table} SET ${field} = $1`,
          [field === key ? missing : '2000-01-01'], denied)
      }
      await rejects(insert, [bob], denied)
      await rejects(`DELETE FROM ${table}`, [], denied)
    })
    assert.deepEqual(await rows(select), before)
  })

  test(`anon cannot read or change ${table}`, async () => {
    const before = await rows(select)
    await asUser(null, async () => {
      await rejects(select, [], denied)
      await rejects(insert, [bob], denied)
      await rejects(update, values, denied)
      await rejects(`DELETE FROM ${table}`, [], denied)
    })
    assert.deepEqual(await rows(select), before)
  })
}

test('owner settings edits still enforce theme, layout and sort checks', async () => {
  const select = 'SELECT * FROM user_settings ORDER BY user_id'
  const before = await rows(select)
  await asUser(alice, async () => {
    for (const edit of ["theme = 'blue'", "default_view = 'table'", "sort_preferences = '[]'",
      `sort_preferences = '{"trash":"invalid"}'`]) {
      await rejects('UPDATE user_settings SET ' + edit, [], { code: '23514' })
    }
  })
  assert.deepEqual(await rows(select), before)
})
