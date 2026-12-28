import { useMemo, useState, useEffect, useLayoutEffect } from 'react'
import {
  useLocation,
  useOutletContext,
  useSearchParams,
} from 'react-router-dom'
import { duplicate } from '../editor/document'
import TrashDialog from './TrashDialog'
import Toolbar from './Toolbar'
import Sections from './Sections'
import CollectionState from './CollectionState'
import { changeNote, selectNotes, validSort, inScope } from './notes'
import { Button } from '../components/ui/Actions'
import './feedback.css'

const titles = { notes: 'All Notes', favorites: 'Favorites', trash: 'Trash' }
const preference = 'monerkhata.viewMode'
function initialMode() {
  try {
    return localStorage.getItem(preference) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}
export default function Library({ scope }) {
  const { notes, repository, collections } = useOutletContext()
  // Keep the editor's own revision until its pending draft has flushed.
  useLayoutEffect(() => repository.watch(), [repository])
  const path = '/' + scope
  const [query, setQuery] = useState(() => collections.get(path)?.query ?? '')
  useLayoutEffect(
    () => () => {
      collections.set(path, { query, scroll: window.scrollY })
    },
    [collections, path, query],
  )
  const [mode, select] = useState(initialMode)
  const { state } = useLocation()
  const [notice, notify] = useState(() => {
    const undo = notes.find((n) => n.id === state?.undo && n.deletedAt)
    return undo ? { message: 'Note moved to trash', undo } : null
  })
  const [params] = useSearchParams()
  const preview = import.meta.env.DEV && params.has('skeleton')
  const sortKey = 'monerkhata.sort.' + scope
  const [sort, choose] = useState(() => {
    try {
      return validSort(scope, localStorage.getItem(sortKey))
    } catch {
      return validSort(scope)
    }
  })
  function setSort(value) {
    choose(value)
    try {
      localStorage.setItem(sortKey, value)
    } catch {
      /* The current view still works without storage. */
    }
  }
  const results = useMemo(
    () => selectNotes(notes, scope, query, sort),
    [notes, scope, query, sort],
  )
  const trash = scope === 'trash' ? notes.filter((n) => n.deletedAt) : []
  const empty =
    query.trim() && notes.some((n) => inScope(n, scope)) ? 'search' : scope
  function setMode(value) {
    select(value)
    try {
      localStorage.setItem(preference, value)
    } catch {
      /* Keep the preference in memory. */
    }
  }
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(null), notice.undo ? 6500 : 2800)
    return () => clearTimeout(timer)
  }, [notice])
  const [confirmation, confirm] = useState(null)
  function act(note, action) {
    if (action === 'delete') return confirm({ targets: [note] })
    if (action === 'duplicate') {
      const saved = repository.save(duplicate(note), { retainDraft: false })
      return notify({
        message: saved ? 'Note duplicated' : 'Unable to save changes',
      })
    }
    const messages = {
      pin: note.isPinned ? 'Note unpinned' : 'Note pinned',
      favorite: note.isFavorite
        ? 'Removed from favorites'
        : 'Added to favorites',
      trash: 'Note moved to trash',
      restore: 'Note restored',
    }
    const time = new Date().toISOString()
    const current = repository.read().find((n) => n.id === note.id)
    if (
      !current ||
      repository.failed.has(note.id) ||
      Boolean(current.deletedAt) !== (action === 'restore')
    )
      return
    if (
      !repository.save(changeNote([current], note.id, action, time)[0], {
        retainDraft: false,
      })
    )
      return notify({ message: 'Could not save on this device' })
    notify({
      message: messages[action],
      undo: action === 'trash' ? note : null,
    })
  }
  return (
    <div className={'fade library ' + scope}>
      {notes
        .filter((n) => repository.failed.has(n.id))
        .map((n) => (
          <p role="alert" key={n.id}>
            Could not save {n.title || 'Untitled note'} on this device.{' '}
            <Button onClick={() => repository.save(n)}>Retry</Button>
          </p>
        ))}
      <Toolbar
        {...{ scope, query, setQuery, mode, setMode, sort, setSort }}
        title={titles[scope]}
        emptyTrash={
          trash.length ? () => confirm({ targets: trash, all: true }) : null
        }
      />
      <span className="sr-only" role="status">
        {results.length} notes
      </span>
      {preview || !results.length ? (
        <CollectionState
          state={preview ? 'loading' : empty}
          clear={() => setQuery('')}
        />
      ) : (
        <Sections scope={scope} notes={results} mode={mode} act={act} />
      )}
      {confirmation && (
        <TrashDialog
          {...confirmation}
          filtered={Boolean(query.trim())}
          clear={() => setQuery('')}
          close={() => confirm(null)}
          notify={notify}
        />
      )}
      <div role="status">
        {notice && (
          <div className="notice paper elevated rise">
            {notice.message}
            {notice.undo && (
              <Button
                variant="ghost"
                onClick={() => act(notice.undo, 'restore')}
              >
                Undo
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
