import '../../dashboard/grid.css'
import { Skeleton } from './Indicators'
import { PaperCard } from '../layout/Paper'
import './placeholders.css'

function Lines({ count }) {
  return Array.from({ length: count }, (_, i) => <Skeleton key={i} />)
}

export function CollectionSkeleton({ mode }) {
  return (
    <div
      className={'collections placeholders ' + mode}
      role="status"
      aria-label="Loading notes"
    >
      <div className="note-set">
        {[1, 2, 3].map((i) => (
          <PaperCard key={i}>
            <Lines count={mode === 'list' ? 3 : 5} />
          </PaperCard>
        ))}
      </div>
    </div>
  )
}

export function PageSkeleton({ page }) {
  return (
    <div
      role="status"
      aria-label={'Loading ' + page}
      className={'stack placeholders placeholder-' + page}
    >
      <Skeleton />
      {page === 'editor' ? (
        <>
          <div className="placeholder-tools">
            <Skeleton />
          </div>
          <Lines count={6} />
        </>
      ) : (
        <PaperCard className="stack">
          {page === 'profile' && (
            <div className="placeholder-photo">
              <Skeleton />
            </div>
          )}
          <Lines count={4} />
        </PaperCard>
      )}
    </div>
  )
}
