import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Preview from '../pages/DesignSystem/Preview'
import { EmptyState } from '../components/common/Artwork'
import torn from '../assets/empty-states/not-found.svg'
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/design-system" replace />} />
      <Route path="/design-system" element={<Preview />} />
      <Route
        path="*"
        element={
          <main style={{ padding: '10vh var(--page)' }}>
            <EmptyState
              illustration={torn}
              heading="Page not found"
              description="This page is missing from the journal."
              action={<Link to="/design-system">Back to Design System</Link>}
            />
          </main>
        }
      />
    </Routes>
  )
}
