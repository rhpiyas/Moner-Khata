import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  Trash2,
  X,
  Plus,
  ArrowDownWideNarrow,
  Check,
  LayoutGrid,
  List,
} from 'lucide-react'
import { IconButton } from '../components/ui/Actions'
import { SegmentedControl } from '../components/ui/Fields'
import { useFloatingAction } from './useFloatingAction'
import ActionMenu from './ActionMenu'
import { sortOptions } from './notes'
import './toolbar.css'

export default function Toolbar({
  title,
  scope,
  query,
  setQuery,
  mode,
  setMode,
  sort,
  setSort,
  emptyTrash,
  results,
}) {
  const create = useFloatingAction(results.length > 0, mode)
  const input = useRef(null)
  useEffect(() => {
    function shortcut(event) {
      if (
        event.key.toLowerCase() !== 'k' ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey
      )
        return
      if (
        document.querySelector('dialog[open]') ||
        event.target.isContentEditable ||
        (event.target.matches('textarea,input') &&
          event.target !== input.current)
      )
        return
      event.preventDefault()
      input.current.select()
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])
  const label = 'Search ' + scope
  return (
    <header className="collection-head">
      <div className="notes-tools">
        <div className="entry" role="search">
          <Search />
          <input
            type="text"
            inputMode="search"
            ref={input}
            placeholder={label + '...'}
            aria-label={label}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Escape') setQuery('')
              // Release the search keyboard before moving to the floating link.
              if (
                e.key === 'Tab' &&
                !e.shiftKey &&
                !query &&
                create.current?.getClientRects().length &&
                !create.current.inert &&
                matchMedia('(max-width: 1023px)').matches
              ) {
                e.preventDefault()
                e.currentTarget.blur()
                create.current.focus()
              }
            }}
          />
          {query && (
            <IconButton
              label="Clear search"
              onClick={() => {
                setQuery('')
                input.current.focus()
              }}
            >
              <X />
            </IconButton>
          )}
        </div>
        {emptyTrash && (
          <button
            className="button outline empty-trash"
            onClick={emptyTrash}
            aria-haspopup="dialog"
          >
            <Trash2 />
            Empty Trash
          </button>
        )}
        {scope !== 'trash' && (
          <Link
            ref={create}
            state={{ from: '/' + scope }}
            to="/notes/new"
            className="button primary create-note"
            aria-label="Create new note"
          >
            <Plus />
            <span>New Note</span>
          </Link>
        )}
      </div>
      <div className="library-heading">
        <h1 tabIndex={-1}>{title}</h1>
        <div className="view-tools">
          <div className="sort">
            <ActionMenu
              label={'Sort by ' + sortOptions(scope)[sort]}
              icon={
                <>
                  <ArrowDownWideNarrow />
                  <span>{sortOptions(scope)[sort]}</span>
                </>
              }
            >
              {Object.entries(sortOptions(scope)).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={key === sort}
                  onClick={() => setSort(key)}
                >
                  {label}
                  {key === sort && <Check />}
                </button>
              ))}
            </ActionMenu>
          </div>
          <SegmentedControl
            label="Note layout"
            value={mode}
            onChange={setMode}
            options={[
              {
                value: 'grid',
                icon: <LayoutGrid />,
                label: <span className="sr-only">Grid view</span>,
              },
              {
                value: 'list',
                icon: <List />,
                label: <span className="sr-only">List view</span>,
              },
            ]}
          />
        </div>
      </div>
      {scope === 'trash' && emptyTrash && (
        <p className="trash-caption divider">
          Restore notes or delete them permanently.
        </p>
      )}
    </header>
  )
}
