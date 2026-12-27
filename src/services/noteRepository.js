import { describe, migrate, safeLink } from '../editor/document.js'

const prefix = 'monerkhata.note.v1.'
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
  if (!types.has(node.type) || depth > 100) return false
  if (node.type === 'text' && typeof node.text !== 'string') return false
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

// One synchronous write per changed document also works during pagehide.
export function createRepository(samples, storage = () => localStorage) {
  const art = new Map(
    samples.filter((n) => n.image).map((n) => ['sample:' + n.id, n.image]),
  )
  const records = new Map(samples.map((n) => [n.id, project(migrate(n))]))
  const revisions = new Map(),
    failed = new Set(),
    listeners = new Set()
  let warning = ''
  function project(note) {
    const { content, checklist, images } = describe(note.doc)
    return {
      ...note,
      content,
      checklist,
      image: art.get(images[0]),
      imageKey: images[0],
    }
  }
  try {
    const db = storage()
    for (let i = 0; i < db.length; i++) {
      const key = db.key(i)
      if (!key?.startsWith(prefix)) continue
      try {
        const raw = db.getItem(key)
        const n = JSON.parse(raw)
        if (
          key !== prefix + n.id ||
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
        records.set(n.id, project(n))
        revisions.set(n.id, raw)
      } catch {
        records.delete(key.slice(prefix.length))
        warning =
          'Some saved notes could not be read. Their data has been left untouched.'
      }
    }
  } catch {
    warning =
      'Device storage is unavailable. Keep this page open until you can save.'
  }
  let snapshot = [...records.values()]
  return {
    warning,
    failed,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    read: () => snapshot,
    save(note) {
      const n = project(note)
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
        if (previous !== (revisions.get(id) ?? null))
          throw Error('Changed in another tab')
        if (raw !== previous) db.setItem(prefix + id, raw)
        revisions.set(id, raw)
        failed.delete(id)
      } catch {
        if (deletedAt && !records.get(id)?.deletedAt) return false
        failed.add(id)
      }
      records.set(id, n)
      snapshot = [...records.values()]
      listeners.forEach((fn) => fn())
      return !failed.has(id)
    },
  }
}
