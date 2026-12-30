import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { captureCallback } from '../../services/oauthCallback'
import { LoadingSpinner } from '../../components/ui/Actions'
import '../../components/auth/forms.css'

// OAuth returns via a full document navigation. Capture before router creation.
const finish = captureCallback(window.location, window.history)

export default function AuthCallbackPage({ exchange }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    finish(exchange).then((failure) => {
      if (!active) return
      if (failure) setError(failure)
      else navigate('/notes', { replace: true })
    })
    return () => {
      active = false
    }
  }, [exchange, navigate])

  return (
    <div className="auth-form">
      <h1 id="auth-title">
        {error ? 'Sign-in incomplete' : 'Signing you in…'}
      </h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Link to="/login" replace className="button primary">
            Back to Login
          </Link>
        </>
      ) : (
        <p role="status" className="row">
          <LoadingSpinner /> Please wait while we connect your account.
        </p>
      )}
    </div>
  )
}
