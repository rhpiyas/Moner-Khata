import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthNotice from '../../components/auth/AuthNotice'
import { Lock } from 'lucide-react'
import { Checkbox, PasswordInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import useAuthForm from '../../hooks/useAuthForm'
import { authService } from '../../services/authService'
import { email, loginPassword } from '../../utils/authValidation'

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [remember, setRemember] = useState(false)
  const { field, submit, pending, error } = useAuthForm({
    email,
    password: loginPassword,
  })
  return (
    <>
      <AuthForm
        title="Welcome back"
        pending={pending}
        error={error}
        action="Log in"
        loading="Logging in..."
        onSubmit={submit(
          (data, signal) => authService.login({ ...data, remember }, signal),
          () => navigate('/notes', { replace: true }),
        )}
      >
        <EmailField field={field} />
        <PasswordInput
          {...field('password')}
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          leading={<Lock />}
        />
        <div className="login-options">
          <Checkbox
            label="Remember me"
            checked={remember}
            disabled={pending}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
      </AuthForm>
      {state?.reset && (
        <AuthNotice>
          Demo reset successful. Use the original demo login.
        </AuthNotice>
      )}
    </>
  )
}
