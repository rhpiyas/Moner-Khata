import { useEffect, useState } from 'react'
import { discardImage, storeImage } from '../services/imageStorage'

export function usePictures(editor, repository) {
  const [uploads] = useState(() => new Set())
  useEffect(
    () => () => {
      // Undo history ends with this editor. Never prune a key used by a saved or recoverable note.
      for (const id of uploads)
        if (!repository.wasReferenced(id)) discardImage(id)
    },
    [uploads, repository],
  )
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!pending) return
    function warn(event) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending])
  async function insert(files) {
    if (!editor || pending || !files.length) return
    setError('')
    setPending(true)
    // Follow the insertion point if typing continues while IndexedDB is writing.
    let position = editor.state.selection.from
    function map({ transaction }) {
      position = transaction.mapping.map(position)
    }
    editor.on('transaction', map)
    try {
      for (const file of files) {
        const attrs = await storeImage(file)
        if (editor.isDestroyed) return discardImage(attrs.src)
        uploads.add(attrs.src)
        editor
          .chain()
          .focus()
          .insertContentAt(position, { type: 'image', attrs })
          .run()
      }
    } catch (e) {
      setError(e.message)
    } finally {
      editor.off('transaction', map)
      setPending(false)
    }
  }
  function paste(event) {
    if (!event.target.closest('.tiptap') || !event.clipboardData.files.length)
      return
    event.preventDefault()
    event.stopPropagation()
    insert(Array.from(event.clipboardData.files))
  }
  return { insert, paste, pending, error, clear: () => setError('') }
}
