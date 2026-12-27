import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PaperCard } from '../components/layout/Paper'

export default function Placeholder({ title }) {
  return (
    <div className="stack rise">
      <Link className="row" to="/notes">
        <ArrowLeft /> Back to All Notes
      </Link>
      <PaperCard ribbon>
        <h1>{title}</h1>
        <p className="muted">This page is planned for Phase 6.</p>
      </PaperCard>
    </div>
  )
}
