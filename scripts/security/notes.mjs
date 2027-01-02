import { denied, exact, requireState, rows } from './assertions.mjs'
import { edit, mutation, purge, read, snapshot, unchanged } from './fixtures.mjs'

const now = () => new Date().toISOString()

export async function exercise(ctx, f, other, anon) {
  const owner = f.owner
  const label = owner.label + ' note'
  const check = (name, expected, action) => ctx.check(label + ' / ' + name, expected, action)
  const change = (name, patch) => check(name, 'One confirmed edit', () => edit(f, patch))

  async function reject(actor, name, patch, kind = 'row') {
    await check(actor.label + ' ' + name, 'Denied and owner state preserved', async () => {
      const before = await snapshot(f)
      const response = patch === undefined ? await read(f, actor)
        : await mutation(f, actor, before, patch)
      const result = denied(response, kind)
      await unchanged(f, before)
      return result
    })
  }

  async function collection(trash) {
    await check(trash ? 'Trash filters' : 'Active filters', 'Only expected collection matches', async () => {
      const row = await snapshot(f)
      requireState((row.deleted_at !== null) === trash)
      const active = await read(f).is('deleted_at', null)
      const deleted = await read(f).not('deleted_at', 'is', null)
      exact(trash ? deleted : active, 'id', f.id)
      requireState(rows(trash ? active : deleted).length === 0)
    })
  }

  await collection(false)
  for (const actor of [other, anon]) {
    await reject(actor, 'read active')
    await reject(actor, 'edit title', { title: f.marker + '_edited' })
    await reject(actor, 'delete active', null)
  }
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'Disposable authorization check' },
  ] }] }
  for (const [field, value] of Object.entries({
    doc, is_pinned: true, is_favorite: true, deleted_at: now(),
  })) await reject(other, 'edit ' + field, { [field]: value })

  for (const field of ['id', 'user_id', 'created_at', 'updated_at']) {
    await reject(owner, 'protected ' + field, { [field]: (await snapshot(f))[field] }, 'column')
  }
  await change('edit title', { title: f.marker + '_edited' })
  await change('edit document', { doc })
  await change('pin and favorite', { is_pinned: true, is_favorite: true })
  await reject(owner, 'delete active', null)
  const active = await snapshot(f)
  await change('move to Trash', { deleted_at: now() })
  await collection(true)
  await reject(other, 'read Trash')
  await reject(anon, 'read Trash')
  await reject(other, 'restore', { deleted_at: null })
  await reject(other, 'purge', null)
  await reject(anon, 'purge', null)
  await change('restore', { deleted_at: null })
  await check('restored content and ownership', 'All original fields preserved', () => unchanged(f, active))
  await collection(false)
  await reject(owner, 'delete restored active', null)
  await change('return to Trash', { deleted_at: now() })
  await check('purge', 'One deleted ID and no remaining row', () => purge(f))
}
