import { useSyncExternalStore } from 'react'
import { signupOtpEnabled } from '../../lib/signupOtpMode'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import BackLink from '../../components/auth/BackLink'
import VerificationForm from '../../components/auth/VerificationForm'
import { OTP_LENGTH } from '../../constants/auth'
import {
  authService,
  signupChallenge,
  verifySignupOtp,
  resendSignupOtp,
} from '../../services/authService'

export default function VerifyEmailPage() {
  const { state } = useLocation()
  const registration = state?.registration
  const fromLogin = state?.purpose === 'login'
  const signup = useSyncExternalStore(
    signupChallenge.subscribe,
    signupChallenge.getSnapshot,
  )
  const recovery = authService?.getChallenge()
  if (state?.purpose === 'recovery' && recovery)
    return <DemoRecovery challenge={recovery} />

  if (signupOtpEnabled && signup)
    return (
      <VerificationForm
        initial={signup}
        backTo={fromLogin ? '/login' : '/signup'}
        onBack={signupChallenge.clear}
        instruction={`Enter the ${OTP_LENGTH}-digit email code for`}
        verifyCode={(token, signal) =>
          verifySignupOtp(token, signal, fromLogin ? state.remember : undefined)
        }
        resendCode={resendSignupOtp}
        resendNotice="Check your email for a new verification code."
      />
    )

  if (fromLogin) return <Navigate to="/login" replace />
  if (signupOtpEnabled && registration?.status === 'pending')
    return <Navigate to="/signup" replace />
  if (registration?.status === 'pending' || registration?.status === 'session')
    return <RegistrationResult registration={registration} />
  if (recovery) return <DemoRecovery challenge={recovery} />
  return <Navigate to={signupOtpEnabled ? '/signup' : '/login'} replace />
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
            <p>Return to Login to continue.</p>
          )}
        </header>
      </div>
    </>
  )
}

function DemoRecovery({ challenge }) {
  const navigate = useNavigate()
  return (
    <VerificationForm
      initial={challenge}
      backTo="/forgot-password"
      instruction={`Enter the ${OTP_LENGTH}-digit demo code for`}
      verifyCode={authService.verifyOtp}
      resendCode={authService.resendOtp}
      onVerified={() =>
        navigate('/reset-password', {
          replace: true,
          state: { verified: true },
        })
      }
      resendNotice="New demo code ready. No email was sent."
    >
      {import.meta.env.DEV && challenge.demoCode && (
        <details className="demo-code">
          <summary>Demo verification code</summary>
          <strong>{challenge.demoCode}</strong> · Local demo only. No email
          sent.
        </details>
      )}
    </VerificationForm>
  )
}
