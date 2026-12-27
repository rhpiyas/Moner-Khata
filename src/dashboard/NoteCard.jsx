import { Link } from 'react-router-dom'
import { Star, Pin, PinOff, Trash2, BookOpen, RotateCcw } from 'lucide-react'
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

function Actions({ note, act }) {
  const label = note.isFavorite ? 'Remove from favorites' : 'Add to favorites'
  return (
    <div className="note-actions">
      <IconButton
        label={label}
        aria-pressed={note.isFavorite}
        onClick={() => act(note, 'favorite')}
      >
        <Star fill={note.isFavorite ? 'var(--star)' : 'none'} />
      </IconButton>
      <ActionMenu label="Open note actions">
        <Link to={'/notes/' + note.id}>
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
        <button className="destructive" onClick={() => act(note, 'trash')}>
          <Trash2 />
          Move to trash
        </button>
      </ActionMenu>
    </div>
  )
}

export default function NoteCard({ note, act }) {
  const date = note.deletedAt || note.updatedAt
  const title = note.title.trim() || 'Untitled note'
  const pinned = !note.deletedAt && note.isPinned
  const preview = (
    <>
      <h3 lang={note.lang}>{title}</h3>
      <div className="note-body" lang={note.lang}>
        {note.checklist.length ? (
          <ul>
            {note.checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>{note.content}</p>
        )}
      </div>
      {note.image && <DecorativeIllustration src={note.image} />}
      <time dateTime={date}>
        {note.deletedAt && 'Deleted '}
        {dateFormat.format(new Date(date))}
      </time>
    </>
  )
  return (
    <article aria-label={title} className="note">
      <PaperCard
        padding={pinned ? '28px var(--pad) var(--pad)' : 'var(--pad)'}
        ribbon={pinned}
      >
        {note.deletedAt ? (
          preview
        ) : (
          <>
            <Link
              className="note-open"
              aria-label={title}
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
          <Button variant="ghost" onClick={() => act(note, 'restore')}>
            <RotateCcw />
            Restore
          </Button>
        )}
      </PaperCard>
    </article>
  )
}
