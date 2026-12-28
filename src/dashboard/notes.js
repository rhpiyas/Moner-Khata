const normalize = (value) =>
  value.trim().normalize().toLowerCase().replace(/\s+/gu, ' ')

const activeSorts = {
  updatedAt: 'Last edited',
  createdAt: 'Date created',
  title: 'Title A–Z',
  reverseTitle: 'Title Z–A',
}
const trashSorts = {
  deletedAt: 'Recently deleted',
  oldest: 'Oldest deleted',
  ...activeSorts,
}
export function sortOptions(scope) {
  return scope === 'trash' ? trashSorts : activeSorts
}
export function validSort(scope, value) {
  const options = sortOptions(scope)
  return Object.hasOwn(options, value) ? value : Object.keys(options)[0]
}

const titles = new Intl.Collator(['bn', 'en'], {
  numeric: true,
  sensitivity: 'base',
})
function compare(a, b, order) {
  if (order === 'title' || order === 'reverseTitle') {
    const left = a.title.trim(),
      right = b.title.trim()
    if (!left || !right) return Number(!left) - Number(!right)
    return titles.compare(left, right) * (order === 'title' ? 1 : -1)
  }
  if (order === 'oldest')
    return Date.parse(a.deletedAt) - Date.parse(b.deletedAt)
  return Date.parse(b[order]) - Date.parse(a[order])
}

export function inScope(note, scope) {
  if (scope === 'trash') return Boolean(note.deletedAt)
  return !note.deletedAt && (scope !== 'favorites' || note.isFavorite)
}

export function checklistText(item) {
  return typeof item === 'string' ? item : item.text
}

export function selectNotes(notes, scope, query = '', sort) {
  const term = normalize(query)
  const order = validSort(scope, sort)
  return notes
    .filter((note) => {
      if (!inScope(note, scope)) return false
      return (
        !term ||
        [
          note.title || 'Untitled note',
          note.content,
          ...note.checklist.map(checklistText),
        ].some((value) => normalize(value).includes(term))
      )
    })
    .sort((a, b) => {
      if (scope === 'favorites' && a.isPinned !== b.isPinned)
        return a.isPinned ? -1 : 1
      return compare(a, b, order) || a.id.localeCompare(b.id)
    })
}

export function changeNote(notes, id, action, time) {
  return notes.map((note) => {
    if (note.id !== id) return note
    switch (action) {
      case 'favorite':
        return { ...note, isFavorite: !note.isFavorite }
      case 'pin':
        return { ...note, isPinned: !note.isPinned }
      case 'trash':
        return { ...note, deletedAt: time }
      case 'restore':
        return { ...note, deletedAt: null }
      default:
        return note
    }
  })
}

export function groupNotes(scope, notes) {
  const pinned = [],
    others = []
  for (const note of notes) {
    if (scope === 'notes' && note.isPinned) pinned.push(note)
    else others.push(note)
  }
  return { pinned, others }
}
