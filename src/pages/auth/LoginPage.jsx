import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RecoveryNotice } from '../../components/auth/AuthNotice'
import { Lock } from 'lucide-react'
import { Checkbox, PasswordInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import useAuthForm from '../../hooks/useAuthForm'
import useAuth from '../../hooks/useAuth'
import { demoEnabled } from '../../lib/demoMode'
import { loginWithEmail } from '../../services/authService'
import { email, loginPassword } from '../../utils/authValidation'

export default function LoginPage() {
  const { message } = useAuth()
  const [remember, setRemember] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const { field, submit, google, pending, error } = useAuthForm({
    email,
    password: loginPassword,
  })
  return (
    <>
      <AuthForm
        available
        google={google}
        title="Welcome back"
        description={demoEnabled ? 'Local demo only. Use the demo account.' : undefined}
        pending={pending}
        error={error || (unconfirmed ? 'Please verify your email address to continue.' : message)}
        action="Log in"
        loading="Logging in..."
        onSubmit={submit(
          (data, signal) => {
            setUnconfirmed(false)
            return loginWithEmail({ ...data, remember }, signal)
          },
          (_, result) => setUnconfirmed(result?.status === 'unconfirmed'),
        )}
      >
        <EmailField
          field={field}
          autoComplete="username"
          onInput={() => setUnconfirmed(false)}
        />
        <PasswordInput
          {...field('password')}
          onInput={() => setUnconfirmed(false)}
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
