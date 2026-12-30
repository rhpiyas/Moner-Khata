import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { alice, missing, one, rejects, rows } from './fixture.js'

// Exercise direct inserts with the Auth identities but without initialized rows.
beforeEach(async () => {
  await rows('DELETE FROM user_settings')
})

const insert = 'INSERT INTO user_settings (user_id) VALUES ($1)'

test('omitted preferences use paper, grid, auto-save and empty sorts', async () => {
  await rows(insert, [alice])
  assert.deepEqual(await one(`
    SELECT user_id, theme, default_view, auto_save, sort_preferences, updated_at = now() AS initialized
    FROM user_settings
  `), {
    user_id: alice, theme: 'paper', default_view: 'grid', auto_save: true,
    sort_preferences: {}, initialized: true,
  })
})

test('only one settings row per user', async () => {
  await rows(insert, [alice])
  await rejects(insert, [alice], { code: '23505', constraint: 'user_settings_pkey' })
})

test('settings require an existing user', () =>
  rejects(insert, [missing], { code: '23503', constraint: 'user_settings_user_id_fkey' }))

for (const [column, valid, invalid] of [
  ['theme', ['paper', 'dark', 'system'], ['light', 'blue', 'automatic', 'PAPER', '']],
  ['default_view', ['grid', 'list'], ['table', 'compact', 'GRID', '']],
  ['auto_save', [true, false], []],
  ['sort_preferences', [], []],
]) {
  const sql = `INSERT INTO user_settings (user_id, ${column}) VALUES ($1, $2)`
  test(`${column} rejects SQL NULL`, () =>
    rejects(sql, [alice, null], { code: '23502', column }))
  for (const value of valid) {
    test(`${column} stores ${value}`, async () => {
      await rows(sql, [alice, value])
      assert.equal((await one('SELECT * FROM user_settings'))[column], value)
    })
  }
  for (const value of invalid) {
    test(`${column} rejects "${value}"`, () =>
      rejects(sql, [alice, value], { code: '23514', constraint: `user_settings_${column}_check` }))
  }
}

const sortInsert = 'INSERT INTO user_settings (user_id, sort_preferences) VALUES ($1, $2)'
const common = ['updatedAt', 'createdAt', 'title', 'reverseTitle']
const validSorts = [
  {},
  { notes: 'createdAt', favorites: 'reverseTitle', trash: 'oldest' },
  { future: { version: 1 }, notes: 'title' },
  ...common.map(notes => ({ notes })),
  ...common.map(favorites => ({ favorites })),
  ...[...common, 'deletedAt', 'oldest'].map(trash => ({ trash })),
]

for (const value of validSorts) {
  test(`sort preferences preserve ${JSON.stringify(value)}`, async () => {
    await rows(sortInsert, [alice, JSON.stringify(value)])
    assert.deepEqual((await one('SELECT sort_preferences FROM user_settings')).sort_preferences, value)
  })
}

for (const [scope, invalid] of [
  ['sort_object', [[], null, 1, 'title']],
  ['notes_sort', [{ notes: 'deletedAt' }, { notes: null }, { notes: [] }]],
  ['favorites_sort', [{ favorites: 'oldest' }, { favorites: true }, { favorites: {} }, { favorites: null }]],
  ['trash_sort', [{ trash: 'invalid' }, { trash: 123 }, { trash: null }]],
]) {
  for (const value of invalid) {
    const json = JSON.stringify(value)
    test(`sort preferences reject ${json}`, () =>
      rejects(sortInsert, [alice, json], { code: '23514', constraint: `user_settings_${scope}_check` }))
  }
}
