import { useEffect, useState } from 'react'
import { Copy, CopyPlus, Pin, Star, Trash2 } from 'lucide-react'
import { IconButton } from '../components/ui/Actions'
import ActionMenu from '../dashboard/ActionMenu'
import { describe, duplicate } from './document'

export default function NoteActions({
  draft,
  note,
  repository,
  leave,
  pending,
}) {
  const [message, tell] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => tell(''), 3500)
    return () => clearTimeout(timer)
  }, [message])
  function toggle(field) {
    draft.change({ [field]: !note[field] })
    draft.flush()
  }
  async function act(action) {
    if (pending) return
    if (!draft.flush() && action === 'trash') return
    const { note: latest, status } = draft.read()
    if (status === 'Draft') return tell('Add a title, text or image first.')
    if (action === 'copy') {
      const text = [latest.title, describe(latest.doc).content]
        .filter(Boolean)
        .join('\n\n')
      try {
        await navigator.clipboard.writeText(text)
        tell('Copied as plain text')
      } catch {
        tell('Clipboard unavailable. Check clipboard permissions.')
      }
      return
    }
    if (action === 'duplicate') {
      const copy = duplicate(latest)
      repository.save(copy)
      leave('/notes/' + copy.id)
    } else {
      if (!repository.save({ ...latest, deletedAt: new Date().toISOString() }))
        return tell('Could not move to Trash. Try again.')
      leave(null, latest.id)
    }
  }
  return (
    <div className="editor-actions">
      <IconButton
        label={note.isPinned ? 'Unpin note' : 'Pin note'}
        aria-pressed={note.isPinned}
        onClick={() => toggle('isPinned')}
      >
        <Pin fill={note.isPinned ? 'currentColor' : 'none'} />
      </IconButton>
      <IconButton
        label={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        aria-pressed={note.isFavorite}
        onClick={() => toggle('isFavorite')}
      >
        <Star fill={note.isFavorite ? 'var(--star)' : 'none'} />
      </IconButton>
      <ActionMenu label="Note options">
        <button onClick={() => act('duplicate')} disabled={pending}>
          <CopyPlus />
          Duplicate note
        </button>
        <button onClick={() => act('copy')} disabled={pending}>
          <Copy />
          Copy as plain text
        </button>
        <button
          onClick={() => act('trash')}
          disabled={pending}
          className="destructive"
        >
          <Trash2 />
          Move to Trash
        </button>
      </ActionMenu>
      {message && (
        <div className="notice paper elevated" role="status">
          {message}
        </div>
      )}
    </div>
  )
}
