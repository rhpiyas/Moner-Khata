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
before(async () => {
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE ROLE anon NOLOGIN NOBYPASSRLS;
    CREATE ROLE authenticated NOLOGIN NOBYPASSRLS;
  `)
  const dir = new URL('../../migrations/', import.meta.url)
  const files = (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()
  assert.equal(files.length, 4, 'Review the fixture when adding migrations')
  for (const file of files) {
    await db.exec(await readFile(new URL(file, dir), 'utf8'))
  }
})

beforeEach(async () => {
  await db.exec('BEGIN')
  await db.query('INSERT INTO auth.users VALUES ($1), ($2)', [alice, bob])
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
