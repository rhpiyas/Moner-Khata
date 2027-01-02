import { isDeepStrictEqual as equal } from 'node:util'
import { available, denied, exact, requireState, rows, uuid } from './assertions.mjs'

const fields = 'id,user_id,title,doc,is_pinned,is_favorite,deleted_at,created_at,updated_at'
const blank = { type: 'doc', content: [{ type: 'paragraph', content: [] }] }

function identity(f, row) {
  requireState(f.registry.has(f) && uuid(row?.id) && (!f.id || row.id === f.id) &&
    row.user_id === f.owner.id && [f.marker, f.marker + '_edited'].includes(row.title),
  'Fixture identity or marker mismatch', 'high')
}

export function scoped(f, query) {
  available(f.registry.has(f) && uuid(f.id))
  return query.eq('id', f.id).eq('user_id', f.owner.id)
}

export function read(f, actor = f.owner) {
  return scoped(f, actor.client.from('notes').select(actor === f.owner ? fields : 'id'))
}

export async function snapshot(f) {
  const row = exact(await read(f), 'id', f.id)
  identity(f, row)
  return row
}

export async function unchanged(f, expected) {
  requireState(equal(await snapshot(f), expected), 'Fixture unexpectedly changed', 'critical')
}

async function reconcile(f) {
  // Only an unresolved INSERT may be looked up without a generated primary key.
  const found = rows(await f.owner.client.from('notes').select(fields)
    .eq('user_id', f.owner.id).eq('title', f.marker).limit(2))
  if (!found.length) return false
  requireState(found.length === 1, 'Ambiguous fixture match', 'high')
  identity(f, found[0])
  f.id = found[0].id
  return true
}

export async function create(ctx, owner, actor, suffix) {
  const cross = actor !== owner
  const f = { owner, marker: '__MONERKHATA_RLS_TEST__' + ctx.run + '__' + suffix,
    registry: ctx.registry, state: 'pending' }
  ctx.registry.add(f)
  const query = actor.client.from('notes').insert({ user_id: owner.id, title: f.marker })
  if (cross) {
    // No RETURNING here. A SELECT policy must not mask a successful foreign insert.
    const response = await query
    const exists = await reconcile(f)
    requireState(!exists && !(response.status >= 200 && response.status < 300),
      'Cross-owner insert accepted', 'critical')
    const result = denied(response, 'insert')
    ctx.registry.delete(f)
    return result
  }
  const response = await query.select(fields)
  // A definitive SQL rejection is different from an uncertain transport failure.
  if (response.error?.code === '42501' && response.status === 403) ctx.registry.delete(f)
  const data = rows(response)
  requireState(data.length === 1, 'Missing inserted fixture')
  const row = data[0]
  identity(f, row)
  f.id = row.id
  f.state = 'active'
  requireState(row.title === f.marker && row.deleted_at === null && row.is_pinned === false &&
    row.is_favorite === false && equal(row.doc, blank) && Number.isFinite(Date.parse(row.created_at)) &&
    Number.isFinite(Date.parse(row.updated_at)), 'Invalid fixture defaults')
  await unchanged(f, row)
  return f
}

export function mutation(f, actor, before, patch) {
  identity(f, before)
  const table = actor.client.from('notes')
  const query = scoped(f, patch ? table.update(patch) : table.delete()).eq('title', before.title)
  if (before.deleted_at === null) query.is('deleted_at', null)
  else query.eq('deleted_at', before.deleted_at)
  return query.select('id')
}

export async function edit(f, patch) {
  const before = await snapshot(f)
  exact(await mutation(f, f.owner, before, patch), 'id', f.id)
  const after = await snapshot(f)
  const expected = { ...before, ...patch }
  if (patch.deleted_at) {
    requireState(Date.parse(after.deleted_at) === Date.parse(patch.deleted_at))
    expected.deleted_at = after.deleted_at
  }
  requireState(equal(after, expected), 'Edit did not preserve expected fixture fields')
  f.state = after.deleted_at ? 'trash' : 'active'
}

export async function purge(f) {
  const before = await snapshot(f)
  available(before.deleted_at !== null)
  exact(await mutation(f, f.owner, before, null), 'id', f.id)
  requireState(rows(await read(f)).length === 0, 'Fixture still visible after deletion')
  f.state = 'removed'
  f.registry.delete(f)
}

export async function cleanup(f) {
  if (!f.registry.has(f)) return
  if (!f.id && !await reconcile(f)) {
    // A timed-out request may still commit later. Never report definite removal.
    available(false, 'Unresolved insert. Check the run marker before recovery')
  }
  const found = rows(await read(f))
  available(found.length === 1, 'Cannot confirm missing fixture identity')
  identity(f, found[0])
  if (found[0].deleted_at === null) await edit(f, { deleted_at: new Date().toISOString() })
  await purge(f)
}
