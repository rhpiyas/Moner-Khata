import googleIcon from '../../assets/branding/google/google.svg'
import { Button } from '../ui/Actions'
import './google-auth.css'

export default function GoogleAuthButton({ onClick, disabled, loading }) {
  return (
    <div className="google-auth">
      <div className="auth-divider">or</div>
      <Button
        variant="google-button"
        type="button"
        disabled={disabled}
        loading={loading}
        aria-label={loading ? 'Connecting to Google…' : undefined}
        // Keep a pointer click from blurring and validating an unfinished field.
        onMouseDown={(event) => {
          if (event.button === 0) event.preventDefault()
        }}
        onClick={onClick}
      >
        <img src={googleIcon} alt="" width="20" height="20" />
        Continue with Google
      </Button>
    </div>
  )
}
