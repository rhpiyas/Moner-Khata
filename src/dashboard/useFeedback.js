import { toastClock } from './toastClock'
import { useState, useCallback, useRef } from 'react'

export function useFeedback(repository, pathname) {
  const [queue, setQueue] = useState([])
  const sequence = useRef(0)
  const pending = useRef(new Set())
  const dismiss = useCallback(
    (item) => setQueue((list) => list.filter((n) => n.key !== item.key)),
    [],
  )
  function valid(item) {
    return !item.undo || repository.canUndo(item.undo)
  }
  function notify(details) {
    const item = {
      ...details,
      key: ++sequence.current,
      clock: toastClock(details.error ? 9000 : details.undo ? 6500 : 3500),
    }
    setQueue((list) =>
      [
        item,
        ...list
          .filter((n) => n.undo && valid(n))
          .map((n) => ({ ...n, queued: true })),
      ].slice(0, 5),
    )
  }
  async function change(id, action) {
    const undo = await repository.change(id, action)
    if (!undo) {
      notify({
        message:
          action === 'restore'
            ? 'Unable to restore note'
            : 'Unable to save changes',
        error: true,
      })
      return false
    }
    const messages = {
      pin: undo.expected ? 'Note pinned' : 'Note unpinned',
      favorite: undo.expected ? 'Added to Favorites' : 'Removed from Favorites',
      trash: 'Note moved to Trash',
      restore: 'Note restored',
    }
    const title =
      repository
        .read()
        .find((n) => n.id === id)
        ?.title.trim() || 'Untitled note'
    notify({ message: messages[action], undo, title })
    return true
  }
  function duplicate(note, options) {
    const copy = repository.duplicate(note, options)
    notify({
      message: copy ? 'Note duplicated' : 'Unable to save changes',
      error: !copy,
    })
    return copy
  }
  async function onUndo(item) {
    if (!item.clock.fraction() || pending.current.has(item.key) || !valid(item))
      return
    pending.current.add(item.key)
    item.clock.pause()
    setQueue((list) =>
      list.map((n) => (n.key === item.key ? { ...n, busy: true } : n)),
    )
    let saved = false
    try {
      saved = await repository.undo(item.undo)
    } catch {
      // Treat a rejected write like a failed local save.
    } finally {
      pending.current.delete(item.key)
    }
    dismiss(item)
    if (!saved) {
      notify({
        message: 'Unable to save changes',
        error: true,
        title: item.title,
        undo: valid(item) ? item.undo : null,
      })
    }
  }
  // Undoing a restore must never close a live document with unsaved edits.
  const item = queue.find(
    (n) =>
      valid(n) &&
      !(
        n.undo?.previous &&
        n.undo.field === 'deletedAt' &&
        pathname === '/notes/' + n.undo.id
      ),
  )
  const showTitle = item?.undo && (queue.length > 1 || item.queued)
  return {
    notify,
    change,
    duplicate,
    toast: {
      item,
      onUndo,
      dismiss,
      showTitle,
      editing: pathname.startsWith('/notes/'),
    },
  }
}
