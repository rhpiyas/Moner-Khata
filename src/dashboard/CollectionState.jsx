import { Plus, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Skeleton } from '../components/ui/Indicators'
import { Button } from '../components/ui/Actions'
import { PaperCard } from '../components/layout/Paper'
import { DecorativeIllustration } from '../components/common/Artwork'
import notebook from '../assets/empty-states/empty-notes.svg'
import star from '../assets/empty-states/empty-favorites.svg'
import bin from '../assets/empty-states/empty-trash.svg'
import search from '../assets/empty-states/empty-search.svg'
const states = {
  notes: [
    notebook,
    'Your notebook is empty',
    'Start writing your thoughts, ideas and memories.',
  ],
  favorites: [
    star,
    'No favorite notes yet',
    'Star a note to keep it here for easy access.',
  ],
  trash: [bin, 'Trash is empty', 'Notes you move to Trash will appear here.'],
  search: [search, 'No notes found', 'Try a different search term.'],
}
export default function CollectionState({ state, clear }) {
  if (state === 'loading')
    return (
      <div
        className="collections grid"
        role="status"
        aria-label="Loading notes"
      >
        <div className="note-set">
          {[1, 2, 3].map((i) => (
            <PaperCard key={i}>
              <div className="stack">
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            </PaperCard>
          ))}
        </div>
      </div>
    )
  const [src, title, text] = states[state]
  return (
    <div className="empty stack fade">
      <DecorativeIllustration src={src} />
      <h2>{title}</h2>
      <p>{text}</p>
      {state === 'search' && (
        <Button variant="outline" onClick={clear}>
          Clear Search
        </Button>
      )}
      {(state === 'favorites' || state === 'trash') && (
        <Link className="button outline" to="/notes">
          <BookOpen />
          {state === 'trash' ? 'Back to Notes' : 'Browse Notes'}
        </Link>
      )}
      {state === 'notes' && (
        <Link className="button primary" to="/notes/new">
          <Plus />
          New Note
        </Link>
      )}
    </div>
  )
}
