import { prunePictures } from './imageCleanup.js'
import { changeNote } from '../dashboard/notes.js'
import { describe, migrate, safeLink, duplicate } from '../editor/document.js'

// Serialize restorations with permanent deletion. Soft deletion stays synchronous for pagehide.
async function withTrashLock(removedKey, commit, onFailure) {
  try {
    const locks = globalThis.window?.navigator.locks
    return locks ? await locks.request(removedKey, commit) : commit()
  } catch {
    return onFailure
  }
}
function removedIds(db, removedKey) {
  const ids = JSON.parse(db.getItem(removedKey) ?? '[]')
  if (
    !Array.isArray(ids) ||
    ids.some((id) => typeof id !== 'string' || !/^[\w-]+$/.test(id))
  )
    throw Error('Invalid deletion record')
  return new Set(ids)
}
const types = new Set([
  'doc',
  'paragraph',
  'text',
  'heading',
  'hardBreak',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'image',
])
function valid(node, depth = 0) {
  if (!types.has(node?.type) || depth > 100) return false
  if (node.content !== undefined && !Array.isArray(node.content)) return false
  if (node.marks !== undefined && !Array.isArray(node.marks)) return false
  if (
    node.attrs != null &&
    (typeof node.attrs !== 'object' || Array.isArray(node.attrs))
  )
    return false
  if (node.type === 'text' && (typeof node.text !== 'string' || !node.text))
    return false
  if (node.type !== 'text' && node.text !== undefined) return false
  if (node.type === 'heading' && ![2, 3].includes(node.attrs?.level))
    return false
  if (
    node.type === 'image' &&
    (typeof node.attrs?.src !== 'string' ||
      (node.attrs.alt != null && typeof node.attrs.alt !== 'string'))
  )
    return false
  if (node.type === 'doc' && (!node.content?.length || depth !== 0))
    return false
  if (node.type === 'taskItem' && node.content?.[0]?.type !== 'paragraph')
    return false
  if (
    node.attrs &&
    Object.values(node.attrs).some(
      (value) => value !== null && typeof value === 'object',
    )
  )
    return false
  if (
    node.type === 'image' &&
    !/^(sample:[\w-]+|local:[a-f0-9-]{36})$/.test(node.attrs?.src)
  )
    return false
  if (node.content && !node.content.every((child) => valid(child, depth + 1)))
    return false
  return (
    !node.marks ||
    node.marks.every((mark) =>
      mark.type === 'link'
        ? safeLink(mark.attrs?.href)
        : ['bold', 'italic', 'underline'].includes(mark.type),
    )
  )
}

function load(samples, storage, prefix, removedKey) {
  const records = new Map(),
    revisions = new Map()
  let warning = ''
  try {
    const db = storage()
    const removed = removedIds(db, removedKey)
    for (const sample of samples)
      if (!removed.has(sample.id)) records.set(sample.id, migrate(sample))
    for (let i = 0; i < db.length; i++) {
      const key = db.key(i)
      if (!key?.startsWith(prefix) || removed.has(key.slice(prefix.length)))
        continue
      const raw = db.getItem(key)
      try {
        const n = JSON.parse(raw, (key, value) => {
          if (
            value?.type === 'image' &&
            value.attrs &&
            typeof value.attrs === 'object'
          ) {
            const attrs = value.attrs
            if (
              !Number.isFinite(attrs.widthPercent) ||
              attrs.widthPercent < 1 ||
              attrs.widthPercent > 100
            )
              attrs.widthPercent = null
            if (!['left', 'center', 'right'].includes(attrs.alignment))
              attrs.alignment = 'left'
          }
          if (key === 'marks' && Array.isArray(value))
            return value.map((mark) =>
              mark.type === 'link'
                ? {
                    type: 'link',
                    attrs: {
                      href: mark.attrs?.href,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    },
                  }
                : mark,
            )
          return value
        })
        if (
          typeof n.id !== 'string' ||
          key !== prefix + n.id ||
          typeof n.isPinned !== 'boolean' ||
          typeof n.isFavorite !== 'boolean' ||
          (n.lang != null && typeof n.lang !== 'string') ||
          !/^[\w-]+$/.test(n.id) ||
          n.id === 'new' ||
          typeof n.title !== 'string' ||
          n.doc.type !== 'doc' ||
          !valid(n.doc) ||
          ![n.createdAt, n.updatedAt, n.deletedAt ?? n.createdAt].every(
            (d) => typeof d === 'string' && Number.isFinite(Date.parse(d)),
          )
        )
          throw Error()
        records.set(n.id, n)
        revisions.set(n.id, raw)
      } catch {
        records.delete(key.slice(prefix.length))
        warning =
          'Some saved notes could not be read. Their data has been left untouched.'
      }
    }
  } catch {
    return {
      records: new Map(),
      revisions: new Map(),
      unavailable: true,
      warning: 'Unable to read device storage. Keep this page open and retry.',
    }
  }
  return { records, revisions, warning }
}

// One synchronous write per changed document also works during pagehide.
export function createRepository(
  samples,
  storage = () => localStorage,
  scope = '',
) {
  const prefix = scope + 'monerkhata.note.v1.'
  const removedKey = scope + 'monerkhata.removed.v1'
  const referenced = new Set()
  const art = new Map(
    samples.filter((n) => n.image).map((n) => ['sample:' + n.id, n.image]),
  )
  const failed = new Map(),
    listeners = new Set()
  const initial = load(samples, storage, prefix, removedKey)
  const { records, revisions } = initial
  let warning = initial.warning
  const actions = new Map()
  function invalidate(id, next) {
    const previous = records.get(id)
    const tokens = actions.get(id)
    if (!tokens) return
    if (!next || previous.deletedAt !== next.deletedAt) actions.delete(id)
    else
      for (const field of tokens.keys())
        if (previous[field] !== next[field]) tokens.delete(field)
  }
  function canUndo(token) {
    if (!token) return false
    const { id, field } = token
    return (
      actions.get(id)?.get(field) === token &&
      !failed.has(id) &&
      records.get(id)?.[field] === token.expected
    )
  }
  function project(note) {
    const { content, checklist, images } = describe(note.doc)
    for (const key of images) referenced.add(key)
    return {
      ...note,
      content,
      checklist,
      image: art.get(images[0]),
      imageKey: images[0],
    }
  }
  for (const [id, n] of records) records.set(id, project(n))
  function publish() {
    snapshot = [...records.values()]
    listeners.forEach((fn) => fn())
  }
  function refresh() {
    const latest = load(samples, storage, prefix, removedKey)
    let changed = warning !== latest.warning
    warning = latest.warning
    // A failed read is not a deletion. Preserve the last good revisions.
    if (latest.unavailable) {
      if (changed) publish()
      return
    }
    for (const id of new Set([...records.keys(), ...latest.records.keys()])) {
      const raw = latest.revisions.get(id)
      if (
        raw === revisions.get(id) &&
        records.has(id) === latest.records.has(id)
      )
        continue
      changed = true
      invalidate(id)
      if (latest.records.has(id))
        records.set(id, project(latest.records.get(id)))
      else records.delete(id)
      if (raw === undefined) revisions.delete(id)
      else revisions.set(id, raw)
    }
    if (changed) publish()
  }
  function purge(confirmed, all) {
    const latest = load(samples, storage, prefix, removedKey)
    if (latest.warning) return 'failed'
    const ids = new Set(confirmed.map((n) => n?.id))
    const stale =
      !ids.size ||
      ids.size !== confirmed.length ||
      (!all && ids.size !== 1) ||
      confirmed.some(
        (note) =>
          !note?.deletedAt ||
          records.get(note.id) !== note ||
          failed.has(note.id) ||
          !latest.records.get(note.id)?.deletedAt ||
          latest.revisions.get(note.id) !== revisions.get(note.id),
      ) ||
      (all &&
        [...latest.records.values()].some((n) => n.deletedAt && !ids.has(n.id)))
    if (stale) {
      refresh()
      return 'changed'
    }
    const db = storage()
    const removed = removedIds(db, removedKey)
    for (const id of ids) removed.add(id)
    // One commit point for the entire set. This also masks the original sample
    // and blocks stale autosaves even after its last record has been removed.
    db.setItem(removedKey, JSON.stringify([...removed]))
    for (const id of ids) {
      invalidate(id)
      records.delete(id)
      revisions.delete(id)
      try {
        db.removeItem(prefix + id)
      } catch {
        // The committed deletion marker remains authoritative.
      }
    }
    publish()
    void prunePictures(
      confirmed,
      () => {
        const fresh = load(samples, storage, prefix, removedKey)
        return fresh.warning || failed.size ? null : fresh.records.values()
      },
      scope,
    )
    return 'deleted'
  }
  let snapshot = [...records.values()]
  return {
    scope,
    get warning() {
      return warning
    },
    watch() {
      function sync(event) {
        if (
          !event.key ||
          event.key === removedKey ||
          event.key.startsWith(prefix)
        )
          refresh()
      }
      window.addEventListener('storage', sync)
      window.addEventListener('pageshow', refresh)
      refresh()
      return () => {
        window.removeEventListener('storage', sync)
        window.removeEventListener('pageshow', refresh)
      }
    },
    refresh,
    wasReferenced: (key) => referenced.has(key),
    failed,
    discardFailed(id) {
      if (failed.delete(id)) publish()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    read: () => snapshot,
    duplicate(note, { recover = false } = {}) {
      const copy = duplicate(note)
      if (!this.save(copy, { retainDraft: false })) return null
      if (recover && failed.delete(note.id)) {
        refresh()
        publish()
      }
      return copy
    },
    async change(id, action) {
      const current = records.get(id)
      if (
        !current ||
        failed.has(id) ||
        Boolean(current.deletedAt) !== (action === 'restore')
      )
        return null
      const field = {
        favorite: 'isFavorite',
        pin: 'isPinned',
        trash: 'deletedAt',
        restore: 'deletedAt',
      }[action]
      if (!field) return null
      const apply = () => {
        if (records.get(id) !== current || failed.has(id)) return null
        const [next] = changeNote(
          [current],
          id,
          action,
          new Date().toISOString(),
        )
        if (!this.save(next, { retainDraft: false })) return null
        const token = {
          id,
          field,
          previous: current[field],
          expected: next[field],
        }
        if (!actions.has(id)) actions.set(id, new Map())
        actions.get(id).set(field, token)
        return token
      }
      return action === 'restore'
        ? withTrashLock(removedKey, apply, null)
        : apply()
    },
    canUndo,
    async undo(token) {
      const apply = () => {
        if (!canUndo(token)) return false
        const { id, field, previous } = token
        return this.save(
          { ...records.get(id), [field]: previous },
          { retainDraft: false },
        )
      }
      return token?.field === 'deletedAt' && !token.previous
        ? withTrashLock(removedKey, apply, false)
        : apply()
    },
    deleteForever(confirmed, { all = false } = {}) {
      return withTrashLock(removedKey, () => purge(confirmed, all), 'failed')
    },
    save(note, { retainDraft = true } = {}) {
      if (!note?.id || !/^[\w-]+$/.test(note.id) || note.id === 'new')
        return false
      let n
      try {
        n = project(note)
      } catch {
        return false
      }
      const {
        id,
        title,
        doc,
        createdAt,
        updatedAt,
        deletedAt,
        isPinned,
        isFavorite,
        lang,
      } = n
      try {
        const db = storage()
        if (removedIds(db, removedKey).has(id)) throw Error('Note removed')
        const raw = JSON.stringify({
          id,
          title,
          doc,
          createdAt,
          updatedAt,
          deletedAt,
          isPinned,
          isFavorite,
          lang,
        })
        const previous = db.getItem(prefix + id)
        const base = failed.has(id)
          ? failed.get(id).revision
          : revisions.get(id)
        if (previous !== (base ?? null)) throw Error('Changed in another tab')
        if (raw !== previous) db.setItem(prefix + id, raw)
        revisions.set(id, raw)
        failed.delete(id)
      } catch {
        if (!retainDraft || (deletedAt && !records.get(id)?.deletedAt))
          return false
        // A failed draft is recoverable, never a replacement for a deleted
        // or externally edited record. Retries retain their original revision.
        const revision = failed.has(id)
          ? failed.get(id).revision
          : revisions.get(id)
        failed.set(id, { note: n, revision })
        publish()
        return false
      }
      invalidate(id, n)
      records.set(id, n)
      publish()
      return true
    },
  }
}
