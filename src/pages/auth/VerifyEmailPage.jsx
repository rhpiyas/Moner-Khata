import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { Button } from '../../components/ui/Actions'
import BackLink from '../../components/auth/BackLink'
import AuthNotice from '../../components/auth/AuthNotice'
import OTPInput from '../../components/auth/OTPInput'
import { OTP_LENGTH } from '../../constants/auth'
import { authService } from '../../services/authService'
import useCountdown from '../../hooks/useCountdown'
import useAuthRequest from '../../hooks/useAuthRequest'

function format(seconds) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

const emptyCode = Array(OTP_LENGTH).fill('')

export default function VerifyEmailPage() {
  const registration = useLocation().state?.registration
  if (registration?.status === 'pending' || registration?.status === 'session')
    return <RegistrationResult registration={registration} />

  const challenge = authService?.getChallenge()
  if (challenge?.purpose !== 'recovery') return <Navigate to="/login" replace />
  return <DemoRecovery initial={challenge} />
}

function RegistrationResult({ registration }) {
  const pending = registration.status === 'pending'
  return (
    <>
      <BackLink to="/signup">Back to Sign Up</BackLink>
      <div className="auth-form verification">
        <header>
          <h1 id="auth-title">
            {pending ? 'Check your email' : 'Registration complete'}
          </h1>
          {pending ? (
            <p>
              Check your email for verification instructions.
              <br />
              <strong>{registration.maskedEmail}</strong>
            </p>
          ) : (
            <p>Your account is ready. Workspace access is not available yet.</p>
          )}
        </header>
      </div>
    </>
  )
}

function DemoRecovery({ initial }) {
  const [challenge, setChallenge] = useState(initial)
  const [digits, setDigits] = useState(emptyCode)
  const group = useRef(null)
  const { state } = useLocation()
  const navigate = useNavigate()
  const { run, pending, error, setError } = useAuthRequest()
  const { expires, cooldown } = useCountdown(challenge)
  const verifying = pending === 'verify'
  const resending = pending === 'resend'

  function verify(event) {
    event.preventDefault()
    if (!expires || pending) return
    const missing = digits.indexOf('')
    if (missing !== -1) {
      setError(`Please enter the complete ${OTP_LENGTH}-digit code.`)
      group.current.children[missing].focus()
      return
    }
    run(
      'verify',
      (signal) => authService.verifyOtp(digits.join(''), signal),
      () => {
        navigate('/reset-password', {
          replace: true,
          state: { verified: true },
        })
      },
    )
  }

  function resend() {
    if (cooldown || pending) return
    run('resend', authService.resendOtp, (next) => {
      setChallenge(next)
      setDigits(emptyCode)
      group.current.firstElementChild.focus()
    })
  }

  return (
    <>
      <BackLink to="/forgot-password" state={state}>
        Change email
      </BackLink>
      <form className="auth-form verification" onSubmit={verify}>
        <header>
          <h1 id="auth-title">Verify your email</h1>
          <p>
            Enter the {OTP_LENGTH}-digit demo code for
            <br />
            <strong>{challenge.maskedEmail}</strong>
          </p>
        </header>
        <OTPInput
          digits={digits}
          onChange={(next) => {
            setDigits(next)
            setError('')
          }}
          groupRef={group}
          readOnly={!!pending}
          error={
            expires ? error : 'This code has expired. Please request a new one.'
          }
        />
        <p className="otp-expiry">
          <Clock aria-hidden="true" /> Code expires in {format(expires)}
        </p>
        <Button
          type="submit"
          loading={verifying}
          disabled={!expires || resending}
        >
          {verifying ? 'Verifying...' : 'Verify code'}
        </Button>
        <Button
          className="resend"
          variant="ghost"
          onClick={resend}
          disabled={!!cooldown || verifying}
          loading={resending}
        >
          {resending
            ? 'Resending...'
            : cooldown
              ? 'Resend code in ' + format(cooldown)
              : 'Resend code'}
        </Button>
        <span role="status" className="sr-only">
          {verifying
            ? 'Verifying...'
            : resending
              ? 'Resending...'
              : !cooldown && 'Resend code is available.'}
        </span>
      </form>
      {challenge.issuedAt !== initial.issuedAt && (
        <AuthNotice key={challenge.issuedAt}>
          New demo code ready. No email was sent.
        </AuthNotice>
      )}
      {import.meta.env.DEV && challenge.demoCode && (
        <details className="demo-code">
          <summary>Demo verification code</summary>
          <strong>{challenge.demoCode}</strong> · Local demo only. No email
          sent.
        </details>
      )}
    </>
  )
}
