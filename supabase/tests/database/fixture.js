import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { after, afterEach, before, beforeEach } from 'node:test'
import { URL } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

export const alice = '00000000-0000-4000-8000-000000000001'
export const bob = '00000000-0000-4000-8000-000000000002'
export const missing = '00000000-0000-4000-8000-000000000099'

// Each test file owns a private in-memory database. No connection string or CLI.
const db = new PGlite()
// Preserve the original default-deny regression suite at the pre-policy boundary.
let baselineOnly = false
export function usePreAuthorizationSchema() {
  baselineOnly = true
}

let simulateBroadGrants = false
export function useBroadInitialGrants() {
  simulateBroadGrants = true
}

before(async () => {
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
    CREATE ROLE anon NOLOGIN NOBYPASSRLS;
    CREATE ROLE authenticated NOLOGIN NOBYPASSRLS;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
  `)
  const dir = new URL('../../migrations/', import.meta.url)
  const files = (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()
  const baseline = [
    '20261229175101_create_profiles.sql',
    '20261229175110_create_notes.sql',
    '20261229175116_create_user_settings.sql',
    '20261229181856_optimize_schema.sql',
    '20261230174858_initialize_new_users.sql',
  ]
  assert.deepEqual(files.slice(0, baseline.length), baseline)
  const versions = files.map(file => file.match(/^([0-9]{14})_/)[1])
  assert.equal(new Set(versions).size, files.length)
  for (const file of baselineOnly ? baseline : files) {
    if (simulateBroadGrants && file === '20270102155205_configure_api_permissions.sql') {
      // Stress the revokes independently of the clean-install suites.
      await db.exec(`
        GRANT ALL ON profiles, notes, user_settings TO PUBLIC, anon, authenticated;
        GRANT UPDATE (id) ON profiles TO PUBLIC;
        GRANT INSERT (deleted_at), UPDATE (user_id) ON notes TO authenticated;
        GRANT UPDATE (theme) ON user_settings TO anon;
      `)
    }
    await db.exec(await readFile(new URL(file, dir), 'utf8'))
  }
})

beforeEach(async () => {
  await db.exec('BEGIN')
  await db.query('INSERT INTO auth.users (id) VALUES ($1), ($2)', [alice, bob])
})

afterEach(async () => {
  await db.exec('ROLLBACK')
  const { empty } = await one(`
    SELECT NOT EXISTS (SELECT FROM auth.users)
       AND NOT EXISTS (SELECT FROM profiles)
       AND NOT EXISTS (SELECT FROM notes)
       AND NOT EXISTS (SELECT FROM user_settings) AS empty
  `)
  assert.equal(empty, true, 'Fixtures must roll back')
})
after(() => db.close())

export async function rows(sql, params = []) {
  return (await db.query(sql, params)).rows
}

export async function one(sql, params) {
  const result = await rows(sql, params)
  assert.equal(result.length, 1)
  return result[0]
}

// Match PostgreSQL diagnostics, then recover even if the statement aborted.
export async function rejects(sql, params, expected) {
  await db.exec('SAVEPOINT negative_case')
  try {
    await assert.rejects(db.query(sql, params), expected)
  } finally {
    await db.exec('ROLLBACK TO negative_case; RELEASE negative_case')
  }
}

// The outer test transaction rolls back both identity and data on unexpected errors.
export async function asUser(id, run) {
  const role = id === null ? 'anon' : 'authenticated'
  await rows(`SET LOCAL ROLE ${role}`)
  await rows("SELECT set_config('request.jwt.claim.sub', $1, true)", [id ?? ''])
  assert.deepEqual(await one(`
    SELECT current_user AS role, auth.uid() AS uid, count(*)::int AS tables,
           bool_and(NOT rolsuper AND NOT rolbypassrls AND relowner <> r.oid
                    AND row_security_active(c.oid)) AS restricted
    FROM pg_roles r CROSS JOIN pg_class c
    WHERE rolname = current_user AND c.oid IN
      ('public.profiles'::regclass, 'public.notes'::regclass, 'public.user_settings'::regclass)
  `), { role, uid: id, tables: 3, restricted: true })
  const result = await run()
  await rows('RESET ROLE')
  await rows("SET LOCAL request.jwt.claim.sub = ''")
  assert.deepEqual(await one('SELECT auth.uid() AS uid, current_user = session_user AS reset'),
    { uid: null, reset: true })
  return result
}
