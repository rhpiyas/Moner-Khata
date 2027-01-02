import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { URL } from 'node:url'
import { origin } from './clients.mjs'
import { denied } from './assertions.mjs'
import { run } from './suite.mjs'
import { writeReport } from './report.mjs'

const stamp = '2026-12-01T00:00:00Z'
const key = 'sb_publishable_' + 'offline'
const password = '  dummy! $  '
const json = (data, status = 200) => globalThis.Response.json(data, { status })
const forbid = () => json({ code: '42501', message: 'permission denied for table notes' }, 403)

// The actual SDK handles auth, headers, query construction and response decoding.
// Only the network is replaced. There is no fallback to global fetch.
async function simulate(mode = '') {
  const controller = new globalThis.AbortController()
  const users = ['a', 'b'].map(name => ({ id: randomUUID(), email: name + '@example.invalid',
    email_confirmed_at: stamp }))
  if (mode === 'same') users[1].id = users[0].id
  const notes = []
  let logins = 0
  let logouts = 0
  let writes = 0
  let injected = false
  const tables = {
    profiles: users.map(({ id }) => ({ id, full_name: 'Hidden Name', avatar_path: null,
      created_at: stamp, updated_at: stamp })),
    user_settings: users.map(({ id }) => ({ user_id: id, theme: 'paper', default_view: 'grid',
      sort_preferences: {}, auto_save: true, updated_at: stamp })),
    notes,
  }
  const transport = async (input, options) => {
    const url = new URL(input)
    assert.equal(url.origin, origin)
    assert.equal(options.redirect, 'error')
    const path = url.pathname.split('/').at(-1)
    const payload = options.body && JSON.parse(options.body)
    const bearer = new globalThis.Headers(options.headers).get('authorization')
    const actor = users.find(u => bearer === 'Bearer mock-' + u.id)
    if (path === 'token') {
      logins++
      assert.equal(payload.password, password)
      if (mode === 'invalid' && logins === 2) return json({ message: password }, 400)
      const user = users.find(u => u.email === payload.email)
      return json({ user, access_token: 'mock-' + user.id, refresh_token: 'private-refresh',
        token_type: 'bearer', expires_in: mode === 'near' ? 20 : 3600 })
    }
    if (path === 'user') return mode === 'expired' ? json({ message: 'JWT expired' }, 401) : json(actor)
    if (path === 'logout') {
      assert.equal(url.searchParams.get('scope'), 'local')
      logouts++
      return new globalThis.Response(null, { status: 204 })
    }
    const method = options.method
    if (method !== 'GET') writes++
    const owner = path === 'profiles' ? 'id' : 'user_id'
    const isNote = path === 'notes'
    if (method === 'POST') {
      if (payload.user_id !== actor.id && mode !== 'foreign') {
        return json({ code: '42501', message: 'new row violates row-level security policy for table "notes"' }, 403)
      }
      const row = { ...payload, id: randomUUID(), created_at: stamp, updated_at: stamp,
        doc: { type: 'doc', content: [{ type: 'paragraph', content: [] }] },
        is_pinned: false, is_favorite: false, deleted_at: null }
      notes.push(row)
      if (mode === 'lost') throw new Error(password)
      if (mode === 'interrupt') controller.abort()
      return json([row], 201)
    }
    if (!actor) return forbid()
    if (mode === 'network') throw new Error(password)
    if (method === 'PATCH' && ['id', 'user_id', 'created_at', 'updated_at'].some(k => k in payload)) {
      return forbid()
    }
    const params = url.searchParams
    assert.ok(params.has(owner))
    if (isNote && method !== 'GET') assert.ok(params.has('id') && params.has('title'))
    const matched = tables[path].filter(row => [...params].every(([field, value]) => {
      if (['select', 'limit'].includes(field)) return true
      if (value === 'is.null') return row[field] === null
      if (value === 'not.is.null') return row[field] !== null
      return value === 'eq.' + row[field]
    }))
    if (isNote && mode === 'mismatch' && !injected) {
      injected = true
      notes[0].title = 'unregistered'
    }
    const visible = matched.filter(row => row[owner] === actor.id ||
      (mode === 'leak' && method === 'GET') ||
      (mode === 'mutation' && isNote && method === 'PATCH'))
    if (method === 'PATCH') visible.forEach(row => Object.assign(row, payload))
    if (method === 'DELETE') {
      const deleted = visible.filter(row => row.deleted_at !== null)
      deleted.forEach(row => notes.splice(notes.indexOf(row), 1))
      return json(deleted)
    }
    return json(visible)
  }
  const report = await run({ transport, signal: controller.signal, git: 'offline',
    env: { VITE_SUPABASE_URL: mode === 'target' ? origin + '/other' : origin,
      VITE_SUPABASE_PUBLISHABLE_KEY: key },
    prompt: async () => users.map(({ email }) => ({ email, password })),
  })
  const serialized = JSON.stringify(report)
  for (const secret of [password, key, 'Hidden Name', 'private-refresh', ...users.flatMap(u => [u.email, u.id])]) {
    assert.equal(serialized.includes(secret), false)
  }
  return { report, notes, logins, logouts, writes }
}

test('full SDK flow, isolated anonymous client, owner lifecycle and sanitized reports', async t => {
  const { report, notes, logouts } = await simulate()
  assert.deepEqual(report.results.filter(r => !['PASS', 'SKIPPED'].includes(r.result)), [])
  assert.equal(report.exit, 0)
  assert.equal(logouts, 2)
  assert.equal(notes.length, 0)
  assert.ok(report.results.some(r => r.actual === 'Zero rows'))
  const dir = await mkdtemp(tmpdir() + '/offline-rls-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeReport(report, dir)
  assert.deepEqual(JSON.parse(await readFile(dir + '/live-rls-report.json')), report)
  assert.match(await readFile(dir + '/live-rls-report.md', 'utf8'), /সফল/)
})

for (const [mode, code] of Object.entries({
  near: 2, target: 2, invalid: 2, same: 1, expired: 2, leak: 1, mutation: 1, foreign: 1,
  network: 2, lost: 2, mismatch: 3, interrupt: 2,
})) {
  test('fail closed and clean up / ' + mode, async () => {
    const { report, notes, writes, logins, logouts } = await simulate(mode)
    assert.equal(report.exit, code, JSON.stringify(report.results.filter(r => r.result !== 'PASS')))
    assert.equal(notes.length, mode === 'mismatch' ? 1 : 0)
    assert.equal(report.cleanup, mode !== 'mismatch')
    if (mode === 'invalid') assert.deepEqual([logins, logouts], [2, 1])
    if (mode === 'target') assert.equal(logins, 0)
    if (['near', 'invalid', 'same', 'expired', 'target', 'leak'].includes(mode)) assert.equal(writes, 0)
    if (['leak', 'mutation', 'foreign'].includes(mode)) {
      assert.ok(report.results.some(r => r.severity === 'critical'))
    }
  })
}

test('invalid JWT, timeout, malformed and unrelated errors never count as denials', () => {
  for (const status of [0, 400, 401, 403, 404, 429, 500]) {
    assert.throws(() => denied({ status, error: { code: 'PGRST301' } }))
  }
  assert.throws(() => denied({ status: 200, data: [] }, 'column'))
})
