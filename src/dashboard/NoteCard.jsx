import { useState } from 'react'
import NoteStar from '../components/ui/NoteStar'
import LocalImage from '../components/common/LocalImage'
import { Link, useLocation } from 'react-router-dom'
import { checklistText } from './notes'
import {
  Check,
  Star,
  Pin,
  PinOff,
  Trash2,
  BookOpen,
  CopyPlus,
  RotateCcw,
} from 'lucide-react'
import { PaperCard } from '../components/layout/Paper'
import { DecorativeIllustration } from '../components/common/Artwork'
import { IconButton, Button } from '../components/ui/Actions'
import ActionMenu from './ActionMenu'
import './cards.css'

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const previewLimit = 3

function ChecklistPreview({ items }) {
  const remaining = items.length - previewLimit
  return (
    <>
      <ul className="checklist" role="list">
        {items.slice(0, previewLimit).map((item, index) => (
          <li key={item.id ?? index}>
            <span className="check-mark" aria-hidden="true">
              {item.checked && <Check strokeWidth={3} />}
            </span>
            <span>
              <span className="sr-only">
                {item.checked ? 'Completed' : 'Pending'}{' '}
              </span>
              {checklistText(item)}
            </span>
          </li>
        ))}
      </ul>
      {remaining > 0 && (
        <span className="muted">
          +{remaining} more {remaining === 1 ? 'item' : 'items'}
        </span>
      )}
    </>
  )
}

function Actions({ note, act }) {
  const { pathname } = useLocation()
  const label = note.isFavorite ? 'Remove from favorites' : 'Add to favorites'
  return (
    <div className="note-actions">
      <IconButton
        label={label}
        aria-pressed={note.isFavorite}
        onClick={() => act(note, 'favorite')}
      >
        <NoteStar selected={note.isFavorite} />
      </IconButton>
      <ActionMenu label="Open note actions">
        <Link state={{ from: pathname }} to={'/notes/' + note.id}>
          <BookOpen />
          Open note
        </Link>
        <button onClick={() => act(note, 'pin')}>
          {note.isPinned ? (
            <>
              <PinOff />
              Unpin note
            </>
          ) : (
            <>
              <Pin />
              Pin note
            </>
          )}
        </button>
        <button onClick={() => act(note, 'favorite')}>
          <Star />
          {label}
        </button>
        <button onClick={() => act(note, 'duplicate')}>
          <CopyPlus />
          Duplicate note
        </button>
        <button className="destructive" onClick={() => act(note, 'trash')}>
          <Trash2 />
          Move to trash
        </button>
      </ActionMenu>
    </div>
  )
}

export default function NoteCard({ note, act }) {
  const { pathname } = useLocation()
  const [restoring, setRestoring] = useState(false)
  async function restore() {
    if (restoring) return
    setRestoring(true)
    try {
      await act(note, 'restore')
    } finally {
      setRestoring(false)
    }
  }
  const date = note.deletedAt || note.updatedAt
  const title = note.title.trim() || 'Untitled note'
  const pinned = !note.deletedAt && note.isPinned
  const intro =
    note.doc?.content?.[0]?.type === 'paragraph' && note.content.split('\n')[0]
  const preview = (
    <>
      <h3 lang={note.lang}>{title}</h3>
      <div className="note-body" lang={note.lang}>
        {note.checklist.length && !intro ? (
          <ChecklistPreview items={note.checklist} />
        ) : (
          <p>{note.checklist.length ? intro : note.content}</p>
        )}
      </div>
      {note.image && <DecorativeIllustration src={note.image} />}
      {note.imageKey?.startsWith('local:') && (
        <LocalImage
          key={note.imageKey}
          className="art photo"
          id={note.imageKey}
        />
      )}
      <time dateTime={date}>
        {note.deletedAt && 'Deleted '}
        {dateFormat.format(new Date(date))}
      </time>
    </>
  )
  return (
    <article
      data-note={note.id}
      aria-label={title}
      aria-description={pinned ? 'Pinned' : undefined}
      className="note"
    >
      <PaperCard
        padding={
          pinned
            ? 'var(--header-pad, 28px) var(--pad) var(--pad)'
            : 'var(--header-pad, var(--pad)) var(--pad) var(--pad)'
        }
        ribbon={pinned}
      >
        {note.deletedAt ? (
          preview
        ) : (
          <>
            <Link
              className="note-open"
              state={{ from: pathname }}
              to={'/notes/' + note.id}
              draggable={false}
              onClick={(event) => {
                if (!window.getSelection()?.isCollapsed) event.preventDefault()
              }}
            >
              {preview}
            </Link>
            <Actions note={note} act={act} />
          </>
        )}
        {note.deletedAt && (
          <div className="trash-actions">
            <Button variant="ghost" loading={restoring} onClick={restore}>
              <RotateCcw />
              Restore
            </Button>
            <Button
              variant="ghost"
              disabled={restoring}
              onClick={() => act(note, 'delete')}
            >
              Delete Forever
            </Button>
          </div>
        )}
      </PaperCard>
    </article>
  )
}
