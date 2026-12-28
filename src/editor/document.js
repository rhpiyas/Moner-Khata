const paragraph = (text = '') => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text }] : [],
})

export function safeLink(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false
  try {
    return Boolean(new URL(value).hostname)
  } catch {
    return false
  }
}

function tasks(items) {
  return {
    type: 'taskList',
    content: items.map((item) => ({
      type: 'taskItem',
      attrs: { checked: item.checked === true },
      content: [paragraph(typeof item === 'string' ? item : item.text)],
    })),
  }
}

// Convert the original sample format once. Existing documents always win.
export function migrate(note) {
  if (note.doc) return note
  const lines = note.content.split('\n')
  const content = note.checklist.length
    ? [tasks(note.checklist)]
    : lines.every((line) => line.startsWith('•'))
      ? [
          {
            type: 'bulletList',
            content: lines.map((line) => ({
              type: 'listItem',
              content: [paragraph(line.slice(1).trim())],
            })),
          },
        ]
      : lines.map(paragraph)
  if (note.id === 'diu360') {
    content.push(
      paragraph(),
      {
        ...paragraph('BookLoop checklist'),
        type: 'heading',
        attrs: { level: 2 },
      },
      tasks([
        { text: 'Sketch the listing card', checked: true },
        'Add search by course',
        'Test the request flow',
      ]),
      paragraph(),
      paragraph('Next step: Review with the team.'),
    )
  }
  if (note.image)
    content.push({ type: 'image', attrs: { src: 'sample:' + note.id } })
  return { ...note, doc: { type: 'doc', content } }
}

export function blankNote() {
  const now = new Date().toISOString()
  return migrate({
    id: crypto.randomUUID(),
    title: '',
    content: '',
    checklist: [],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    isPinned: false,
    isFavorite: false,
  })
}

export function duplicate(note) {
  const { id, createdAt, updatedAt } = blankNote()
  return {
    ...structuredClone(note),
    id,
    createdAt,
    updatedAt,
    title: (note.title.trim() || 'Untitled note') + ' (copy)',
    deletedAt: null,
  }
}

function inline(node) {
  if (node.type === 'hardBreak') return '\n'
  return node.text ?? (node.content ?? []).map(inline).join('')
}

// Traverse all descendants, including pictures inside lists and legacy wrappers.
export function imageKeys(doc, keys = new Set()) {
  if (nodeIsPicture(doc)) keys.add(doc.attrs.src)
  if (Array.isArray(doc?.content))
    for (const child of doc.content) imageKeys(child, keys)
  return keys
}
function nodeIsPicture(node) {
  return (
    node?.type === 'image' &&
    typeof node.attrs?.src === 'string' &&
    node.attrs.src.length > 0
  )
}

export function describe(doc) {
  const checklist = [],
    lines = []
  function visit(node, prefix = '') {
    const children = node.content ?? []
    switch (node.type) {
      case 'paragraph':
      case 'heading':
        lines.push(prefix + inline(node))
        break
      case 'taskItem': {
        const checked = node.attrs?.checked === true
        checklist.push({ checked, text: inline(children[0]) })
        children.forEach((child, i) =>
          visit(child, i ? '' : checked ? '[x] ' : '[ ] '),
        )
        break
      }
      case 'bulletList':
      case 'orderedList':
        children.forEach((child, i) =>
          visit(
            child,
            node.type === 'bulletList'
              ? '•  '
              : i + (node.attrs?.start ?? 1) + '. ',
          ),
        )
        break
      default:
        children.forEach((child, i) => visit(child, i ? '' : prefix))
    }
  }
  visit(doc)
  return { content: lines.join('\n'), checklist, images: [...imageKeys(doc)] }
}

export function meaningful(title, doc) {
  if (title.trim()) return true
  function hasValue(node) {
    return (
      node.type === 'image' ||
      Boolean(node.text?.trim()) ||
      node.content?.some(hasValue)
    )
  }
  return Boolean(hasValue(doc))
}
