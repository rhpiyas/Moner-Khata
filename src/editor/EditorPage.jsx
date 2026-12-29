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
  useBlocker,
} from 'react-router-dom'
import { closeHistory } from '@tiptap/pm/history'
import { EditorContent, useEditor } from '@tiptap/react'
import { ArrowLeft, CloudCheck, CloudOff } from 'lucide-react'
import { BookmarkRibbon } from '../components/layout/Paper'
import { Button } from '../components/ui/Actions'
import sprig from '../assets/illustrations/editor-sprig.svg'
import { ImageFailures, usePictures } from './usePictures'
import Modal from '../components/ui/Modal'
import NoteActions from './NoteActions'
import Formatting from './Formatting'
import { extensions, checkDocument, cleanPaste } from './extensions'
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
    : (repository.failed.get(noteId)?.note ??
      notes.find((n) => n.id === noteId && !n.deletedAt))
  if (!initial || !checkDocument(initial.doc))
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
  const { autoSave } = useOutletContext()
  const [draft] = useState(() =>
    createDraft(initial, repository, creating, autoSave),
  )
  useLayoutEffect(() => draft.setAutoSave(autoSave), [draft, autoSave])
  const { note, status } = useSyncExternalStore(draft.subscribe, draft.read)
  const navigate = useNavigate()
  const { state } = useLocation()
  const title = useRef(null)
  const leaving = useRef(false)
  const [link, setLink] = useState(false)
  // Tiptap otherwise appends this during first focus, invalidating touch transactions.
  const [content] = useState(() =>
    initial.doc.content.at(-1)?.type === 'paragraph'
      ? initial.doc
      : {
          ...initial.doc,
          content: [...initial.doc.content, { type: 'paragraph' }],
        },
  )
  const editor = useEditor({
    extensions,
    content,
    shouldRerenderOnTransaction: false,
    editorProps: {
      transformPasted: cleanPaste,
      handleKeyDown(view, event) {
        if (
          !event.isComposing &&
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === 'k'
        ) {
          setLink(true)
          return true
        }
        return false
      },
      attributes: {
        role: 'textbox',
        'aria-label': 'Note body',
        'aria-multiline': 'true',
      },
      scrollThreshold: { top: 88, bottom: 88, left: 0, right: 0 },
      scrollMargin: { top: 96, bottom: 104, left: 0, right: 0 },
    },
    onUpdate: ({ editor }) => draft.change({}, editor.state.doc),
  })
  useLayoutEffect(() => {
    if (editor) draft.initializeBody(editor.state.doc)
  }, [draft, editor])
  // Wrapped save errors and safe-area padding change the actual sticky edges.
  useLayoutEffect(() => {
    if (!editor) return
    const page = title.current.closest('.manuscript')
    const strip = page.querySelector('.format-strip')
    const footer = page.querySelector('footer')
    const root = document.documentElement.style
    function measure() {
      const top = strip.offsetHeight + 10
      const bottom = getComputedStyle(footer).position === 'sticky'
        ? footer.offsetHeight + 12
        : 12
      root.setProperty('--editor-top', top + 'px')
      root.setProperty('--editor-bottom', bottom + 'px')
      const edges = { top, bottom, left: 0, right: 0 }
      if (editor.isDestroyed || !editor.isInitialized) return
      editor.view.setProps({ scrollMargin: edges, scrollThreshold: edges })
    }
    const observer = new ResizeObserver(measure)
    editor.on('create', measure)
    observer.observe(strip)
    observer.observe(footer)
    window.addEventListener('resize', measure)
    return () => {
      editor.off('create', measure)
      observer.disconnect()
      window.removeEventListener('resize', measure)
      root.removeProperty('--editor-top')
      root.removeProperty('--editor-bottom')
    }
  }, [editor])
  const pictures = usePictures(editor, repository)
  useLayoutEffect(() => draft.bind(), [draft])
  const blocker = useBlocker(({ nextLocation }) => {
    if (
      creating &&
      nextLocation.pathname === '/notes/' + note.id &&
      !draft.isDirty()
    )
      return false
    if (pictures.pending) return true
    if (!draft.isDirty()) return false
    if (!autoSave || !draft.flush()) return true
    leaving.current = true
    return false
  })
  function proceed(discard) {
    if (pictures.pending) return
    if (discard) draft.discard()
    else if (!draft.flush()) return
    leaving.current = true
    blocker.proceed()
  }
  useEffect(() => {
    if (
      blocker.state === 'unblocked' &&
      creating &&
      status === 'Saved' &&
      !leaving.current
    )
      navigate('/notes/' + note.id, { replace: true, state })
  }, [blocker.state, creating, navigate, note.id, state, status])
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
  function leave(path) {
    if (leaving.current) return
    leaving.current = true
    const from = state?.from === '/favorites' ? '/favorites' : '/notes'
    navigate(path || from, { replace: true, state: path ? { from } : null })
  }
  function done() {
    if (!pictures.pending && draft.flush()) leave()
  }
  const failed = status === 'Save failed'
  const imageStatus = pictures.pending
    ? 'Storing image…'
    : pictures.error
      ? 'Image not added'
      : pictures.missing
        ? 'Image unavailable'
        : null
  return (
    <section
      className="manuscript page-entry"
      onPasteCapture={pictures.paste}
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === 's' &&
          !e.nativeEvent.isComposing &&
          !e.target.closest('dialog')
        ) {
          e.preventDefault()
          if (!pictures.pending) draft.flush()
        }
      }}
    >
      {blocker.state === 'blocked' && (
        <Modal
          open
          title="Save your changes?"
          onClose={blocker.reset}
          description={
            pictures.pending
              ? 'Wait for the image to finish storing.'
              : 'You have unsaved changes in this note.'
          }
        >
          {failed && (
            <p role="alert">
              Save failed. Check storage or changes in another tab before
              retrying.
            </p>
          )}
          <div className="stack">
            <Button
              data-initial-focus
              variant="outline"
              onClick={blocker.reset}
            >
              Keep editing
            </Button>
            <Button
              variant="ghost"
              disabled={pictures.pending}
              onClick={() => proceed(true)}
            >
              Discard changes
            </Button>
            <Button disabled={pictures.pending} onClick={() => proceed(false)}>
              Save and leave
            </Button>
          </div>
        </Modal>
      )}
      <button
        className="return"
        onClick={() =>
          navigate(state?.from === '/favorites' ? '/favorites' : '/notes', {
            replace: true,
          })
        }
      >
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
        <NoteActions {...{ draft, note, leave }} pending={pictures.pending} />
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
      {editor && <Formatting {...{ editor, pictures, link, setLink }} />}
      <div
        className="sheet"
        onClickCapture={(event) => {
          // Separate a quick check from the preceding list insertion.
          if (event.target.matches('input[type=checkbox]'))
            editor.view.dispatch(closeHistory(editor.state.tr))
        }}
      >
        <ImageFailures.Provider value={pictures.setMissing}>
          <EditorContent editor={editor} className="writing" />
        </ImageFailures.Provider>
        <img className="art sprig" aria-hidden="true" alt="" src={sprig} />
      </div>
      <footer className="paper">
        {pictures.error && (
          <button className="image-error" role="alert" onClick={pictures.clear}>
            {pictures.error} ×
          </button>
        )}
        <em
          role="status"
          title={
            !imageStatus && status === 'Saved'
              ? 'Saved on this device'
              : undefined
          }
        >
          {failed || pictures.error || pictures.missing ? (
            <CloudOff />
          ) : (
            <CloudCheck />
          )}
          {failed ? status : (imageStatus ?? status)}
        </em>
        {pictures.retry && (
          <Button variant="outline" onClick={pictures.retry}>
            Retry image
          </Button>
        )}
        {!autoSave && (
          <Button
            variant="outline"
            disabled={pictures.pending || !draft.isDirty()}
            onClick={draft.flush}
          >
            Save
          </Button>
        )}
        {failed && autoSave && (
          <Button variant="outline" onClick={draft.flush}>
            Retry
          </Button>
        )}
        <Button disabled={pictures.pending} onClick={done}>
          Done
        </Button>
      </footer>
    </section>
  )
}
