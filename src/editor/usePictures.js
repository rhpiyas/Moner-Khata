import { createContext, useRef, useEffect, useState } from 'react'
import { discardImage, storeImage } from '../services/imageStorage'

export const ImageFailures = createContext(null)

export function usePictures(editor, repository) {
  const [missing, setMissing] = useState(0)
  const mounted = useRef(false)
  const [uploads] = useState(() => new Set())
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // Undo history ends with this editor. Never prune a key used by a saved or recoverable note.
      for (const id of uploads)
        if (!repository.wasReferenced(id)) discardImage(id, repository.scope)
    }
  }, [uploads, repository])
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
  const [retryFiles, setRetryFiles] = useState(null)
  const cursor = useRef(null)
  useEffect(() => {
    if (!editor) return
    function map({ transaction }) {
      if (cursor.current != null)
        cursor.current = transaction.mapping.map(cursor.current)
    }
    editor.on('transaction', map)
    return () => editor.off('transaction', map)
  }, [editor])
  function clear() {
    setError('')
    setRetryFiles(null)
  }
  async function insert(files, retry = false) {
    if (!editor || pending || !files.length) return
    clear()
    setPending(true)
    if (!retry) cursor.current = editor.state.selection.from
    let index = 0
    try {
      for (; index < files.length; index++) {
        const attrs = await storeImage(files[index], repository.scope)
        if (!mounted.current || editor.isDestroyed)
          return discardImage(attrs.src, repository.scope)
        uploads.add(attrs.src)
        editor
          .chain()
          .focus()
          .insertContentAt(cursor.current, { type: 'image', attrs })
          .run()
      }
    } catch (e) {
      if (e.retryable) setRetryFiles(files.slice(index))
      setError(e.message)
    } finally {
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
  return {
    missing,
    setMissing,
    insert,
    paste,
    pending,
    error,
    clear,
    retry: retryFiles ? () => insert(retryFiles, true) : null,
  }
}
