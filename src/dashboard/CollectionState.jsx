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
    'Create your first note and start capturing your thoughts.',
  ],
  favorites: [star, 'No favorite notes yet', 'Star a note to keep it here.'],
  trash: [bin, 'Trash is empty', 'Notes you move to trash will appear here.'],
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
          Clear search
        </Button>
      )}
      {state === 'favorites' && <Link to="/notes">Browse all notes</Link>}
      {state === 'notes' && <Link to="/notes/new">New Note</Link>}
    </div>
  )
}
