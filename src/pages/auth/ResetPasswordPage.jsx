import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthForm } from '../../components/auth/AuthForm'
import BackLink from '../../components/auth/BackLink'
import AuthNotice from '../../components/auth/AuthNotice'
import NewPasswordFields from '../../components/auth/NewPasswordFields'
import useAuthForm from '../../hooks/useAuthForm'
import { authService } from '../../services/authService'
import { newPassword, confirmation } from '../../utils/authValidation'

export default function ResetPasswordPage() {
  if (authService?.canReset()) return <ResetForm />
  const recovery = authService?.getChallenge()?.purpose === 'recovery'
  return (
    <Navigate to={recovery ? '/verify-email' : '/forgot-password'} replace />
  )
}

function ResetForm() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { field, submit, pending, error } = useAuthForm({
    password: newPassword,
    confirmation,
  })
  return (
    <>
      <BackLink />
      <AuthForm
        title="Reset password"
        description="Choose a new password for your account."
        pending={pending}
        error={error}
        action="Reset password"
        loading="Resetting password..."
        onSubmit={submit(authService.resetPassword, () =>
          navigate('/login', { replace: true, state: { reset: true } }),
        )}
      >
        <NewPasswordFields field={field} reset />
      </AuthForm>
      {state?.verified && (
        <AuthNotice>Email verified for this demo.</AuthNotice>
      )}
    </>
  )
}
