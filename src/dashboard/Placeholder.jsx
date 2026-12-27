import { Link, useParams, useOutletContext } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { checklistText } from './notes'
import { PaperCard } from '../components/layout/Paper'
export default function Placeholder({ title }) {
  const { noteId } = useParams()
  const { notes } = useOutletContext()
  const note = notes.find((item) => item.id === noteId && !item.deletedAt)
  return (
    <div className="stack rise">
      <Link className="row" to="/notes">
        <ArrowLeft /> Back to All Notes
      </Link>
      <PaperCard ribbon>
        <div className="stack">
          <h1 lang={note?.lang}>
            {title ??
              (note ? note.title || 'Untitled note' : 'Note unavailable')}
          </h1>
          {note && (
            <p lang={note.lang}>
              {note.content || note.checklist.map(checklistText).join(' · ')}
            </p>
          )}
          <p className="muted">
            {noteId || title === 'New Note'
              ? 'The note editor is planned for Phase 4.'
              : 'This page is planned for Phase 6.'}
          </p>
        </div>
      </PaperCard>
    </div>
  )
}
