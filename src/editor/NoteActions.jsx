import { useOutletContext } from 'react-router-dom'
import { Copy, CopyPlus, Pin, Trash2 } from 'lucide-react'
import { IconButton } from '../components/ui/Actions'
import NoteStar from '../components/ui/NoteStar'
import ActionMenu from '../dashboard/ActionMenu'
import { describe } from './document'

export default function NoteActions({ draft, note, leave, pending }) {
  const { autoSave, notify, change, duplicate } = useOutletContext()
  function tell(message, error = false) {
    notify({ message, error })
  }
  function toggle(field) {
    if (!autoSave) {
      if (draft.isNew()) draft.change({ [field]: !note[field] })
      else change(note.id, field === 'isPinned' ? 'pin' : 'favorite')
      return
    }
    if (!draft.flush()) return tell('Unable to save changes', true)
    if (draft.read().status === 'Draft') {
      draft.change({ [field]: !note[field] })
      draft.flush()
      return
    }
    change(note.id, field === 'isPinned' ? 'pin' : 'favorite')
  }
  async function act(action) {
    if (pending) return
    if (
      !autoSave &&
      draft.isDirty() &&
      action !== 'copy' &&
      !(action === 'duplicate' && draft.read().status === 'Save failed')
    )
      return tell('Save your changes first.', true)
    if (autoSave && !draft.flush() && action === 'trash') return
    const { status } = draft.read()
    const latest = draft.latest()
    if (status === 'Draft') return tell('Add a title, text or image first.')
    if (action === 'copy') {
      const text = [latest.title, describe(latest.doc).content]
        .filter(Boolean)
        .join('\n\n')
      try {
        await navigator.clipboard.writeText(text)
        tell('Copied as plain text')
      } catch {
        tell('Clipboard unavailable. Check clipboard permissions.', true)
      }
      return
    }
    if (action === 'duplicate') {
      const copy = duplicate(latest, { recover: status === 'Save failed' })
      if (copy) {
        // A recovery copy now owns the draft. Do not retry the stale ID on exit.
        if (status === 'Save failed') draft.discard()
        leave('/notes/' + copy.id)
      }
    } else if (await change(latest.id, 'trash')) leave()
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
        <NoteStar selected={note.isFavorite} />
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
    </div>
  )
}
