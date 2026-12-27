const normalize = (value) => value.trim().normalize().toLowerCase()

export function checklistText(item) {
  return typeof item === 'string' ? item : item.text
}

export function selectNotes(notes, scope, query = '') {
  const term = normalize(query)
  const trash = scope === 'trash'
  const date = trash ? 'deletedAt' : 'updatedAt'
  return notes
    .filter((note) => {
      if (
        Boolean(note.deletedAt) !== trash ||
        (scope === 'favorites' && !note.isFavorite)
      )
        return false
      return (
        !term ||
        [
          note.title || 'Untitled note',
          note.content,
          ...note.checklist.map(checklistText),
        ].some((value) => normalize(value).includes(term))
      )
    })
    .sort((a, b) => b[date].localeCompare(a[date]))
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
