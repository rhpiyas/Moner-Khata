import { meaningful } from './document.js'

// Keep ProseMirror's immutable document until flush, without serializing every keystroke.
export function createDraft(initial, repository, creating) {
  let note = initial,
    body,
    delay,
    deadline,
    dirty = repository.failed.has(initial.id)
  const listeners = new Set()
  let snapshot = {
    note,
    status: dirty ? 'Save failed' : creating ? 'Draft' : 'Saved',
  }
  function publish(status) {
    snapshot = { note, status }
    listeners.forEach((fn) => fn())
  }
  function cancel() {
    clearTimeout(delay)
    clearTimeout(deadline)
    delay = null
    deadline = null
  }
  function flush() {
    cancel()
    if (!dirty) return true
    if (body) {
      note = { ...note, doc: body.toJSON() }
      body = null
    }
    if (creating && !meaningful(note.title, note.doc)) {
      dirty = false
      publish('Draft')
      return true
    }
    publish('Saving…')
    const now = new Date().toISOString()
    note = {
      ...note,
      updatedAt: now,
      createdAt: creating ? now : note.createdAt,
    }
    dirty = !repository.save(note)
    if (!dirty) creating = false
    publish(dirty ? 'Save failed' : 'Saved')
    return !dirty
  }
  function change(patch, doc) {
    if (patch.title !== undefined && patch.title === note.title) return
    if (!doc) note = { ...note, ...patch }
    if (doc) body = doc
    dirty = true
    clearTimeout(delay)
    delay = setTimeout(flush, 850)
    deadline ??= setTimeout(flush, 5000)
    if (!doc || snapshot.status !== 'Unsaved changes')
      publish('Unsaved changes')
  }
  return {
    read: () => snapshot,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    change,
    flush,
    bind() {
      // Metadata actions and their undo can run while the title or body is dirty.
      const unsubscribe = repository.subscribe(() => {
        const saved = repository.read().find((n) => n.id === note.id)
        if (
          !saved ||
          repository.failed.has(note.id) ||
          (saved.isPinned === note.isPinned &&
            saved.isFavorite === note.isFavorite)
        )
          return
        note = {
          ...note,
          isPinned: saved.isPinned,
          isFavorite: saved.isFavorite,
        }
        publish(snapshot.status)
      })
      const hide = () => {
        if (document.hidden) flush()
      }
      const warn = (event) => {
        if (!flush()) {
          event.preventDefault()
          event.returnValue = true
        }
      }
      document.addEventListener('visibilitychange', hide)
      window.addEventListener('pagehide', flush)
      window.addEventListener('beforeunload', warn)
      return () => {
        unsubscribe()
        document.removeEventListener('visibilitychange', hide)
        window.removeEventListener('pagehide', flush)
        window.removeEventListener('beforeunload', warn)
        if (delay && dirty) flush()
        cancel()
      }
    },
  }
}
