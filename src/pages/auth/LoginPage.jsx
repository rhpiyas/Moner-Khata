import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { RecoveryNotice } from '../../components/auth/AuthNotice'
import { Lock } from 'lucide-react'
import { Checkbox, PasswordInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import useAuthForm from '../../hooks/useAuthForm'
import useAuth from '../../hooks/useAuth'
import { sessions } from '../../services/authService'
import { email, loginPassword } from '../../utils/authValidation'

export default function LoginPage() {
  const { status } = useAuth()
  const navigate = useNavigate()
  const [remember, setRemember] = useState(false)
  const { field, submit, google, pending, error } = useAuthForm({
    email,
    password: loginPassword,
  })
  return (
    <>
      <AuthForm
        google={google}
        title="Welcome back"
        pending={pending}
        error={
          error ||
          (status === 'error' &&
            'We couldn’t restore your session. Please sign in again.')
        }
        action="Log in"
        loading="Logging in..."
        onSubmit={submit(
          (data, signal) => sessions.loginDemo({ ...data, remember }, signal),
          () => navigate('/notes', { replace: true }),
        )}
      >
        <EmailField field={field} />
        <PasswordInput
          {...field('password')}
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
        Demo reset successful. Use the original demo login.
      </RecoveryNotice>
    </>
  )
}
