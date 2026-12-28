import { meaningful } from './document.js'

// Keep ProseMirror's immutable document until flush, without serializing every keystroke.
export function createDraft(initial, repository, creating, autoSave = true) {
  let note = initial,
    savedTitle = initial.title,
    savedBody,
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
  function schedule() {
    if (!autoSave || !dirty) return
    clearTimeout(delay)
    delay = setTimeout(flush, 850)
    deadline ??= setTimeout(flush, 5000)
  }
  function automatic() {
    if (autoSave) return flush()
    return !dirty
  }
  function flush() {
    cancel()
    if (!dirty) return true
    if (body) {
      note = { ...note, doc: body.toJSON() }
    }
    if (creating && !meaningful(note.title, note.doc)) {
      dirty = false
      body = null
      repository.discardFailed?.(note.id)
      publish('Draft')
      return true
    }
    publish('Saving…')
    const now = new Date().toISOString()
    const candidate = {
      ...note,
      updatedAt: now,
      createdAt: creating ? now : note.createdAt,
    }
    dirty = !repository.save(candidate)
    if (!dirty) {
      note = candidate
      savedTitle = note.title
      if (body) savedBody = body
      body = null
      creating = false
    }
    publish(dirty ? 'Save failed' : 'Saved')
    return !dirty
  }
  function change(patch, doc) {
    if (patch.title !== undefined && patch.title === note.title) return
    if (!doc) note = { ...note, ...patch }
    if (doc) body = doc
    // ProseMirror shares unchanged subtrees, so undo can compare the
    // immutable document directly without exporting JSON on each input.
    const flagsChanged =
      creating &&
      (note.isPinned !== initial.isPinned ||
        note.isFavorite !== initial.isFavorite)
    dirty =
      repository.failed.has(note.id) ||
      flagsChanged ||
      note.title !== savedTitle ||
      Boolean(body && (!savedBody || !body.eq(savedBody)))
    if (!dirty) {
      body = null
      cancel()
      publish(creating ? 'Draft' : 'Saved')
      return
    }
    schedule()
    if (!doc || snapshot.status !== 'Unsaved changes')
      publish('Unsaved changes')
  }
  return {
    initializeBody(doc) {
      savedBody ??= doc
    },
    read: () => snapshot,
    isDirty: () => dirty,
    isNew: () => creating,
    latest: () => (body ? { ...note, doc: body.toJSON() } : note),
    setAutoSave(enabled) {
      if (autoSave === enabled) return
      cancel()
      autoSave = enabled
      schedule()
    },
    discard() {
      cancel()
      dirty = false
      repository.discardFailed(note.id)
    },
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
        if (document.hidden) automatic()
      }
      const warn = (event) => {
        if (!automatic()) {
          event.preventDefault()
          event.returnValue = true
        }
      }
      document.addEventListener('visibilitychange', hide)
      window.addEventListener('pagehide', automatic)
      window.addEventListener('beforeunload', warn)
      return () => {
        unsubscribe()
        document.removeEventListener('visibilitychange', hide)
        window.removeEventListener('pagehide', automatic)
        window.removeEventListener('beforeunload', warn)
        if (delay && dirty) automatic()
        cancel()
      }
    },
  }
}
