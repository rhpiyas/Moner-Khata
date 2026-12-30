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

test('only an enabled row-level AFTER INSERT trigger calls the private definer', async () => {
  assert.deepEqual(await one(`
    SELECT t.tgname, t.tgtype, t.tgenabled, p.prosecdef, p.proconfig,
           p.prorettype = 'trigger'::regtype AS returns_trigger,
           has_table_privilege(p.proowner, 'public.profiles', 'INSERT') AND
           has_table_privilege(p.proowner, 'public.user_settings', 'INSERT') AS can_insert
    FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE t.tgrelid = 'auth.users'::regclass AND NOT t.tgisinternal
      AND p.oid = 'private.handle_new_user()'::regprocedure
  `), {
    tgname: 'on_auth_user_created', tgtype: 5, // ROW (1) + INSERT (4), no BEFORE flag
    tgenabled: 'O', prosecdef: true, proconfig: ['search_path=""'],
    returns_trigger: true, can_insert: true,
  })
})

test('PUBLIC and frontend roles have no direct function execution', async () => {
  assert.deepEqual(await rows(`
    SELECT acl.grantee FROM pg_proc p,
      LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
    WHERE p.oid = 'private.handle_new_user()'::regprocedure
      AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'
  `), [])
  for (const role of ['anon', 'authenticated']) {
    assert.deepEqual(await one(`
      SELECT has_function_privilege($1, 'private.handle_new_user()', 'EXECUTE') AS execute,
             has_schema_privilege($1, 'private', 'USAGE') AS usage
    `, [role]), { execute: false, usage: false })
  }
})

test('all application tables retain RLS without policies or frontend grants', async () => {
  const tables = await rows(`
    SELECT c.relname, c.relrowsecurity,
      EXISTS (SELECT FROM pg_policy WHERE polrelid = c.oid) AS policies,
      EXISTS (SELECT FROM aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
        WHERE a.grantee IN (0, 'anon'::regrole, 'authenticated'::regrole)) AS granted
    FROM pg_class c WHERE c.oid IN
      ('public.profiles'::regclass, 'public.notes'::regclass, 'public.user_settings'::regclass)
  `)
  assert.equal(tables.length, 3)
  for (const table of tables) {
    assert.equal(table.relrowsecurity, true, table.relname)
    assert.equal(table.policies, false, table.relname)
    assert.equal(table.granted, false, table.relname)
  }
})

test('an insert-only Auth writer initializes both tables without direct access', async () => {
  await rows('CREATE ROLE fixture_writer NOLOGIN NOBYPASSRLS')
  await rows('GRANT USAGE ON SCHEMA auth TO fixture_writer')
  await rows('GRANT INSERT ON auth.users TO fixture_writer')
  assert.deepEqual(await one(`
    SELECT has_table_privilege('fixture_writer', 'public.profiles', 'INSERT') AS profile,
           has_table_privilege('fixture_writer', 'public.user_settings', 'INSERT') AS settings,
           has_function_privilege('fixture_writer', 'private.handle_new_user()', 'EXECUTE') AS direct
  `), { profile: false, settings: false, direct: false })
  await rows('SET LOCAL ROLE fixture_writer')
  await rows('SET LOCAL search_path = pg_catalog')
  await rows(insert, [reader, JSON.stringify({ name: 'Writer' })])
  await rows('RESET ROLE')
  await rows('SET LOCAL search_path = public')
  await initialized(reader, 'Writer')
})
