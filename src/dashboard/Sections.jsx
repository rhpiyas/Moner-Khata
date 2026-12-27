import { Pin } from 'lucide-react'
import { Divider } from '../components/layout/Paper'
import NoteCard from './NoteCard'
import './sections.css'

function Section({ notes, heading, act }) {
  if (!notes.length) return null
  return (
    <section className="note-section">
      {heading && (
        <Divider>
          <h2>
            {heading === 'Pinned' && <Pin fill="currentColor" />}
            {heading}
          </h2>
        </Divider>
      )}
      <div className="note-set">
        {notes.map((note) => (
          <NoteCard key={note.id} note={note} act={act} />
        ))}
      </div>
    </section>
  )
}

export default function Sections({ scope, notes, act, mode }) {
  const pinned = scope === 'notes' ? notes.filter((note) => note.isPinned) : []
  const others = pinned.length ? notes.filter((note) => !note.isPinned) : notes
  return (
    <div key={mode} className={'collections fade ' + mode}>
      <Section notes={pinned} heading="Pinned" act={act} />
      <Section
        notes={others}
        heading={pinned.length ? 'Other notes' : null}
        act={act}
      />
    </div>
  )
}
