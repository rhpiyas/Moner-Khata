import { useLocation, useNavigate } from 'react-router-dom'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import BackLink from '../../components/auth/BackLink'
import useAuthForm from '../../hooks/useAuthForm'
import { authService } from '../../services/authService'
import { email } from '../../utils/authValidation'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { field, submit, pending, error } = useAuthForm(
    { email },
    { email: state?.email ?? '' },
  )
  return (
    <>
      <BackLink />
      <AuthForm
        title="Forgot password?"
        className="forgot-form"
        description="Enter your email to receive a verification code."
        action="Send code"
        loading="Sending code..."
        pending={pending}
        error={error}
        onSubmit={submit(authService?.requestPasswordReset, ({ email }) =>
          navigate('/verify-email', { state: { email } }),
        )}
      >
        <EmailField field={field} />
      </AuthForm>
    </>
  )
}
