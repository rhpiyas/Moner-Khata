import { useNavigate, useOutletContext } from 'react-router-dom'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import BackLink from '../../components/auth/BackLink'
import useAuthForm from '../../hooks/useAuthForm'
import { authService } from '../../services/authService'
import { email } from '../../utils/authValidation'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const drafts = useOutletContext()
  const { field, submit, pending, error } = useAuthForm({ email })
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
        onSubmit={submit(authService?.requestPasswordReset, ({ email }) => {
          drafts.set('/forgot-password', { email })
          navigate('/verify-email', { state: { purpose: 'recovery' } })
        })}
      >
        <EmailField field={field} />
      </AuthForm>
    </>
  )
}
