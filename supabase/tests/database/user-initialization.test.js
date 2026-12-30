import assert from 'node:assert/strict'
import test from 'node:test'
import { one, rows } from './fixture.js'

const insert = 'INSERT INTO auth.users (id, raw_user_meta_data) VALUES ($1, $2)'
const reader = '00000000-0000-4000-8000-000000000003'
const writer = '00000000-0000-4000-8000-000000000004'

async function initialized(id, full_name) {
  const { now } = await one('SELECT now() AS now')
  assert.deepEqual(await one('SELECT * FROM profiles WHERE id = $1', [id]), {
    id, full_name, avatar_path: null, created_at: now, updated_at: now,
  })
  assert.deepEqual(await one('SELECT * FROM user_settings WHERE user_id = $1', [id]), {
    user_id: id, theme: 'paper', default_view: 'grid', auto_save: true,
    sort_preferences: {}, updated_at: now,
  })
  assert.deepEqual(await rows('SELECT * FROM notes WHERE user_id = $1', [id]), [])
}

test('one email signup batch initializes each identity with its own name and defaults', async () => {
  await rows(insert + ', ($3, $4)', [
    reader, JSON.stringify({ full_name: "  Jean O'Neil  " }),
    writer, JSON.stringify({ full_name: '\tসারা  চৌধুরী\n' }),
  ])
  await initialized(reader, "Jean O'Neil")
  await initialized(writer, 'সারা  চৌধুরী')
})

test('Google metadata supplies only the preferred display name', async () => {
  await rows(insert, [reader, JSON.stringify({
    full_name: '  Zoë D’Angelo  ', name: 'Other',
    picture: 'https://example.test/photo', avatar_url: 'https://example.test/avatar',
    provider_id: 'synthetic', access_token: 'unused-marker', role: 'ignored',
  })])
  await initialized(reader, 'Zoë D’Angelo')
})

test('Google name alone is enough without a photo or provider identifiers', async () => {
  await rows(insert, [reader, JSON.stringify({ name: ' \n李 明\t' })])
  await initialized(reader, '李 明')
})

test('schema defaults determine initial preferences', async () => {
  await rows("ALTER TABLE user_settings ALTER COLUMN theme SET DEFAULT 'system'")
  await rows(insert, [reader, null])
  assert.deepEqual(await one('SELECT theme FROM user_settings WHERE user_id = $1', [reader]),
    { theme: 'system' })
})

for (const [label, metadata, expected = 'User'] of [
  ['SQL NULL', undefined],
  ['JSON null', null],
  ['empty object', {}],
  ['scalar', 'display'],
  ['array', [{ full_name: 'Nested' }]],
  ['unrelated fields', { email: 'unused@example.test', role: 'ignored' }],
  ['empty names', { full_name: '', name: '' }],
  ['whitespace', { full_name: '\t\r\n ', name: '\u00a0\u3000' }],
  ['invalid secondary name', { name: { nested: 'Other' } }],
  ['trimmed fallback', { full_name: '\u2003', name: '\u00a0Ana-María\u3000' }, 'Ana-María'],
  ['SQL-like text', { full_name: "O'Neil'); SELECT 1; --" }, "O'Neil'); SELECT 1; --"],
]) {
  test('display name handles ' + label, async () => {
    await rows(insert, [reader, JSON.stringify(metadata) ?? null])
    await initialized(reader, expected)
  })
}

for (const value of [null, 123, false, ['Alice'], { name: 'Nested' }]) {
  test('reject non-string name candidates ' + JSON.stringify(value), async () => {
    await rows(insert, [reader, JSON.stringify({ full_name: value, name: 'Backup' })])
    await rows(insert, [writer, JSON.stringify({ name: value })])
    await initialized(reader, 'Backup')
    await initialized(writer, 'User')
  })
}
