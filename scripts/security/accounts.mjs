import { isDeepStrictEqual as equal } from 'node:util'
import { denied, exact, requireState } from './assertions.mjs'

const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const sorts = ['updatedAt', 'createdAt', 'title', 'reverseTitle']

function validSettings(row) {
  const prefs = row.sort_preferences
  return ['paper', 'dark', 'system'].includes(row.theme) &&
    ['grid', 'list'].includes(row.default_view) && typeof row.auto_save === 'boolean' &&
    prefs && typeof prefs === 'object' && !Array.isArray(prefs) &&
    ['notes', 'favorites', 'trash'].every(scope => {
      const allowed = scope === 'trash' ? [...sorts, 'deletedAt', 'oldest'] : sorts
      return !(scope in prefs) || allowed.includes(prefs[scope])
    })
}

export async function accounts(ctx, owner, other, anon, profile) {
  const table = profile ? 'profiles' : 'user_settings'
  const key = profile ? 'id' : 'user_id'
  const fields = profile ? 'id,full_name,avatar_path,created_at,updated_at'
    : 'user_id,theme,default_view,auto_save,sort_preferences,updated_at'
  const label = table + ' of ' + owner.label
  const select = actor => actor.client.from(table).select(actor === owner ? fields : key).eq(key, owner.id)
  const read = async () => exact(await select(owner), key, owner.id)
  let original
  await ctx.check(label + ' signup consistency', 'One matching, structurally valid row', async () => {
    original = await read()
    requireState(validTime(original.updated_at) && (profile
      ? typeof original.full_name === 'string' && validTime(original.created_at) &&
        (original.avatar_path === null || typeof original.avatar_path === 'string')
      : validSettings(original)), 'Invalid account row')
  })

  async function unchanged() {
    requireState(equal(await read(), original), 'Account state changed during check', 'high')
  }
  for (const actor of [other, anon]) {
    await ctx.check(actor.label + ' reads ' + label, 'No visibility', async () => {
      await unchanged()
      return denied(await select(actor))
    })
  }

  // No timestamp triggers in the reviewed schema. Do not put names or paths into URLs.
  const field = profile ? 'avatar_path' : 'auto_save'
  async function update(actor, column) {
    const value = original[column]
    const query = actor.client.from(table).update({ [column]: value })
      .eq(key, owner.id).eq('updated_at', original.updated_at)
    if (column !== key) {
      if (value === null) query.is(column, null)
      else query.eq(column, value)
    }
    return query.select(key)
  }
  if (profile && original.avatar_path !== null) {
    ctx.skip(label + ' same-value owner and cross updates', 'Nonempty path excluded from URL filters')
  } else {
    await ctx.check(label + ' same-value ' + field, 'One row, unchanged values', async () => {
      exact(await update(owner, field), key, owner.id)
      await unchanged()
    })
    await ctx.check(other.label + ' updates ' + label, 'No affected rows', async () => {
      await unchanged()
      const result = denied(await update(other, field))
      await unchanged()
      return result
    })
  }
  for (const column of [key, 'updated_at', ...(profile ? ['created_at'] : [])]) {
    await ctx.check(label + ' protected ' + column, 'Column write rejected', async () => {
      await unchanged()
      const result = denied(await update(owner, column), 'column')
      await unchanged()
      return result
    })
  }
}
