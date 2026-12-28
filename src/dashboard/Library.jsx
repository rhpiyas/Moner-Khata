import { useMemo, useState, useLayoutEffect } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import TrashDialog from './TrashDialog'
import Toolbar from './Toolbar'
import Sections from './Sections'
import CollectionState from './CollectionState'
import { selectNotes, validSort, inScope } from './notes'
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
  const { notes, repository, collections, notify, change, duplicate } =
    useOutletContext()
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
  const [confirmation, confirm] = useState(null)
  function act(note, action) {
    if (action === 'delete') return confirm({ targets: [note] })
    if (action === 'duplicate') return duplicate(note)
    change(note.id, action)
  }
  return (
    <div className={'fade library ' + scope}>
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
    </div>
  )
}
