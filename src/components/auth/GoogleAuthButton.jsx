import { useEffect, useState } from 'react'
import googleIcon from '../../assets/branding/google/google.svg'
import { Button } from '../ui/Actions'
import './google-auth.css'

const unavailable = 'Google sign-in is coming soon.'

export default function GoogleAuthButton({ onClick, disabled, loading = false }) {
  const [showNotice, setShowNotice] = useState(false)
  const preview = !onClick && import.meta.env.DEV

  useEffect(() => {
    if (!showNotice) return
    const timer = setTimeout(() => setShowNotice(false), 4000)
    return () => clearTimeout(timer)
  }, [showNotice])

  return (
    <div className="google-auth">
      <div className="auth-divider">
        {!showNotice && 'or'}
        <span role="status">{showNotice && unavailable}</span>
      </div>
      <Button
        variant="google-button"
        type="button"
        disabled={disabled || (!preview && !onClick)}
        title={!onClick && !preview ? unavailable : undefined}
        loading={loading}
        aria-label={loading ? 'Connecting to Google…' : undefined}
        // Keep a pointer click from blurring and validating an unfinished field.
        onMouseDown={(event) => {
          if (event.button === 0) event.preventDefault()
        }}
        onClick={onClick ?? (() => setShowNotice(true))}
      >
        <img src={googleIcon} alt="" width="20" height="20" />
        Continue with Google
      </Button>
    </div>
  )
}
