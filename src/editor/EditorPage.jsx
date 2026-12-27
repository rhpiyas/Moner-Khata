import {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react'
import {
  Link,
  useNavigate,
  useLocation,
  useOutletContext,
  useParams,
} from 'react-router-dom'
import { EditorContent, useEditor } from '@tiptap/react'
import { ArrowLeft, CloudCheck, CloudOff } from 'lucide-react'
import { BookmarkRibbon } from '../components/layout/Paper'
import { Button } from '../components/ui/Actions'
import { DecorativeIllustration } from '../components/common/Artwork'
import sprig from '../assets/illustrations/decorative-leaf.svg'
import Formatting from './Formatting'
import { extensions } from './extensions'
import { blankNote } from './document'
import { createDraft } from './draft'
import './editor.css'

export default function EditorPage() {
  const { noteId } = useParams()
  const { notes, repository } = useOutletContext()
  const [blank] = useState(blankNote)
  const creating = noteId === 'new'
  const initial = creating
    ? blank
    : notes.find((n) => n.id === noteId && !n.deletedAt)
  if (!initial)
    return (
      <section className="stack">
        <h1>Note unavailable</h1>
        <p>
          This note may have moved to Trash or belongs to a different device.
        </p>
        <Link to="/notes">Back to All Notes</Link>
      </section>
    )
  return <Writing key={initial.id} {...{ initial, creating, repository }} />
}

function Writing({ initial, creating, repository }) {
  const [draft] = useState(() => createDraft(initial, repository, creating))
  const { note, status } = useSyncExternalStore(draft.subscribe, draft.read)
  const navigate = useNavigate()
  const { state } = useLocation()
  const title = useRef(null)
  const leaving = useRef(false)
  const editor = useEditor({
    extensions,
    content: initial.doc,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Note body',
        'aria-multiline': 'true',
      },
      scrollMargin: { top: 85, bottom: 100, left: 0, right: 0 },
    },
    onUpdate: ({ editor }) => draft.change({}, editor.state.doc),
  })
  useLayoutEffect(() => draft.bind(), [draft])
  useEffect(() => {
    if (creating && status === 'Saved' && !leaving.current)
      navigate('/notes/' + note.id, { replace: true, state })
  }, [creating, navigate, note.id, state, status])
  useLayoutEffect(() => {
    const field = title.current
    function fit() {
      field.style.height = 'auto'
      field.style.height = field.scrollHeight + 'px'
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [note.title])
  function done() {
    if (leaving.current || !draft.flush()) return
    leaving.current = true
    navigate(state?.from === '/favorites' ? '/favorites' : '/notes', {
      replace: true,
    })
  }
  const failed = status === 'Save failed'
  return (
    <section
      className="manuscript fade"
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === 's' &&
          !e.nativeEvent.isComposing &&
          !e.target.closest('dialog')
        ) {
          e.preventDefault()
          draft.flush()
        }
      }}
    >
      <button className="return" onClick={done}>
        <ArrowLeft />
        {state?.from === '/favorites' ? 'Favorites' : 'All Notes'}
      </button>
      <header className="byline">
        <BookmarkRibbon />
        <textarea
          rows={1}
          ref={title}
          placeholder="Untitled note"
          aria-label="Note title"
          value={note.title}
          onChange={(e) => draft.change({ title: e.target.value })}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.nativeEvent.isComposing &&
              e.keyCode !== 229
            ) {
              e.preventDefault()
              editor?.commands.focus('start')
            }
          }}
        />
        <em>
          {creating
            ? 'Draft'
            : 'Edited ' +
              new Date(note.updatedAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
        </em>
      </header>
      {editor && <Formatting editor={editor} />}
      <div className="sheet">
        <EditorContent editor={editor} className="writing" />
        <DecorativeIllustration className="sprig" src={sprig} />
      </div>
      <footer className="paper">
        <em
          role="status"
          title={status === 'Saved' ? 'Saved on this device' : undefined}
        >
          {failed ? <CloudOff /> : <CloudCheck />}
          {status}
        </em>
        {failed && (
          <Button variant="outline" onClick={draft.flush}>
            Retry
          </Button>
        )}
        <Button onClick={done}>Done</Button>
      </footer>
    </section>
  )
}
