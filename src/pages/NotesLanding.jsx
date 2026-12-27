import { Navigate, useNavigate } from 'react-router-dom'
import BrandLogo from '../components/common/BrandLogo'
import { Button } from '../components/ui/Actions'
import useAuthRequest from '../hooks/useAuthRequest'
import { authService } from '../services/authService'

export default function NotesLanding() {
  return authService?.getSession() ? (
    <Session />
  ) : (
    <Navigate to="/login" replace />
  )
}

function Session() {
  const navigate = useNavigate()
  const { run, pending, error } = useAuthRequest()
  return (
    <main className="session stack rise">
      <BrandLogo />
      <h1>Signed in to the demo</h1>
      <p>The dashboard is coming in Phase 3.</p>
      {error && <p role="alert">{error}</p>}
      <Button
        loading={!!pending}
        onClick={() =>
          run('logout', authService.logout, () =>
            navigate('/login', { replace: true }),
          )
        }
      >
        Logout
      </Button>
    </main>
  )
}
