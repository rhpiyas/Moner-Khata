import { useMemo, useState, useLayoutEffect } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { collectionScroller } from './useFloatingAction'
import { captureExit, useCardFeedback } from './useCardFeedback'
import TrashDialog from './TrashDialog'
import Toolbar from './Toolbar'
import Sections from './Sections'
import CollectionState from './CollectionState'
import { selectNotes, validSort, inScope } from './notes'
import { Button } from '../components/ui/Actions'
import './feedback.css'

const titles = { notes: 'All Notes', favorites: 'Favorites', trash: 'Trash' }
export default function Library({ scope }) {
  const {
    mode,
    setMode,
    notes,
    repository,
    collections,
    notify,
    change,
    duplicate,
  } = useOutletContext()
  // Keep the editor's own revision until its pending draft has flushed.
  useLayoutEffect(() => repository.watch(), [repository])
  const path = '/' + scope
  const [query, setQuery] = useState(() => collections.get(path)?.query ?? '')
  useLayoutEffect(() => {
    const scroller = collectionScroller()
    return () => {
      collections.set(path, { query, scroll: scroller.scrollTop })
    }
  }, [collections, path, query])
  const [params] = useSearchParams()
  const preview = import.meta.env.DEV && params.has('skeleton')
  const sortKey = repository.scope + 'monerkhata.sort.' + scope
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
  const [confirmation, confirm] = useState(null)
  useCardFeedback(notes, collections)
  async function act(note, action) {
    if (action === 'delete') return confirm({ targets: [note] })
    if (action === 'duplicate') return duplicate(note)
    const leaving =
      action === 'trash' ||
      action === 'restore' ||
      (action === 'favorite' && scope === 'favorites')
    const exit =
      leaving || (action === 'pin' && note.isPinned)
        ? captureExit(note.id, !leaving)
        : null
    if (await change(note.id, action)) exit?.()
  }
  return (
    <div className={'fade library ' + scope}>
      {params.has('logoutFailed') && (
        <p role="alert">
          Could not log out. Check your connection and browser storage, then try again.
        </p>
      )}
      {[...repository.failed.values()].map(({ note: n }) => (
        <p role="alert" key={n.id}>
          Could not save {n.title || 'Untitled note'} on this device.{' '}
          <Button onClick={() => repository.save(n)}>Retry</Button>
          <Button
            variant="outline"
            onClick={() => duplicate(n, { recover: true })}
          >
            Save as copy
          </Button>
        </p>
      ))}
      <Toolbar
        {...{ scope, query, setQuery, mode, setMode, sort, setSort, results }}
        title={titles[scope]}
        emptyTrash={
          trash.length ? () => confirm({ targets: trash, all: true }) : null
        }
      />
      {!preview && !repository.warning && (
        <span className="sr-only" role="status">
          {results.length} notes
        </span>
      )}
      {repository.warning && !results.length ? (
        <p>Some notes may be unavailable until storage can be read.</p>
      ) : preview || !results.length ? (
        <CollectionState
          mode={mode}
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
    </div>
  )
}
