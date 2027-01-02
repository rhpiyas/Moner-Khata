import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Actions'
import { RecoveryNotice } from '../../components/auth/AuthNotice'
import { Lock } from 'lucide-react'
import { Checkbox, PasswordInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import useAuthForm from '../../hooks/useAuthForm'
import useAuth from '../../hooks/useAuth'
import { demoEnabled } from '../../lib/demoMode'
import { loginWithEmail, signupChallenge } from '../../services/authService'
import { email, loginPassword } from '../../utils/authValidation'

export default function LoginPage() {
  const { message } = useAuth()
  const navigate = useNavigate()
  const [remember, setRemember] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState('')
  const { field, submit, google, pending, error } = useAuthForm({
    email,
    password: loginPassword,
  })
  const verificationRequired = unconfirmed && !error && !pending && !google.loading
  const instructions = signupChallenge.resume
    ? 'Please verify your email address to continue.'
    : 'Please verify your email address to continue. Check your inbox for the confirmation link.'

  function continueVerification() {
    signupChallenge.resume(unconfirmed, remember)
    navigate('/verify-email', { replace: true, state: { purpose: 'login' } })
  }

  return (
    <>
      <AuthForm
        available
        google={google}
        title="Welcome back"
        description={demoEnabled ? 'Local demo only. Use the demo account.' : undefined}
        pending={pending}
        error={verificationRequired ? instructions : error || message}
        feedbackAction={verificationRequired && signupChallenge.resume && (
          <Button variant="outline" onClick={continueVerification}>
            Verify email
          </Button>
        )}
        action="Log in"
        loading="Logging in..."
        onSubmit={submit(
          (data, signal) => {
            setUnconfirmed('')
            return loginWithEmail({ ...data, remember }, signal)
          },
          (data, result) => {
            if (result?.status === 'unconfirmed') setUnconfirmed(data.email)
          },
        )}
      >
        <EmailField
          field={field}
          autoComplete="username"
          onInput={() => setUnconfirmed('')}
        />
        <PasswordInput
          {...field('password')}
          onInput={() => setUnconfirmed('')}
          label="Password"
          autoComplete="current-password"
          leading={<Lock />}
        />
        <div className="login-options">
          <Checkbox
            label="Remember me"
            checked={remember}
            disabled={pending || google.loading}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
      </AuthForm>
      <RecoveryNotice event="reset">
        {demoEnabled
          ? 'Demo reset successful. Use the original demo login.'
          : 'Your password has been reset successfully. Please log in with your new password.'}
      </RecoveryNotice>
    </>
  )
}
