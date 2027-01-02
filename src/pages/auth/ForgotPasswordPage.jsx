import { useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import BackLink from '../../components/auth/BackLink'
import useAuthForm from '../../hooks/useAuthForm'
import { resetExpired } from '../../utils/authErrors'
import { authService, recovery, recoveryChallenge } from '../../services/authService'
import { email } from '../../utils/authValidation'

export default function ForgotPasswordPage() {
  const { state } = useLocation()
  const send = authService?.requestPasswordReset ?? recovery.requestPasswordRecovery
  const navigate = useNavigate()
  const drafts = useOutletContext()
  const { field, submit, pending, error } = useAuthForm({ email })
  const address = field('email')
  const expired = state?.expired && !pending && !address.value && !address.error
  return (
    <>
      <BackLink disabled={pending} onClick={recoveryChallenge.clear} />
      <AuthForm
        title="Forgot password?"
        className="forgot-form"
        description={authService
          ? 'Enter your email to receive a verification code.'
          : 'If an account exists for this email, we’ll send a reset code.'}
        action="Send code"
        loading="Sending code..."
        pending={pending}
        error={error || (expired && resetExpired)}
        onSubmit={submit(send, ({ email }) => {
          if (authService) drafts.set('/forgot-password', { email })
          navigate('/verify-email', { state: { purpose: 'recovery' } })
        })}
      >
        <EmailField field={field} />
      </AuthForm>
    </>
  )
}
