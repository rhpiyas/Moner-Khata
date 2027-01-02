import { useLayoutEffect, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthForm } from '../../components/auth/AuthForm'
import BackLink from '../../components/auth/BackLink'
import { RecoveryNotice } from '../../components/auth/AuthNotice'
import NewPasswordFields from '../../components/auth/NewPasswordFields'
import useAuthForm from '../../hooks/useAuthForm'
import { Button } from '../../components/ui/Actions'
import useRecovery from '../../hooks/useRecovery'
import useAuthRequest from '../../hooks/useAuthRequest'
import { authService, recoverySession } from '../../services/authService'
import { newPassword, confirmation } from '../../utils/authValidation'

export default function ResetPasswordPage() {
  const status = useRecovery()
  if (status === 'ready') return <ResetForm />
  if (status) return <Cleanup status={status} />
  if (authService?.canReset()) return <ResetForm />
  const recovery = authService?.getChallenge()?.purpose === 'recovery'
  return (
    <Navigate
      to={recovery ? '/verify-email' : '/forgot-password'}
      replace
      state={{ expired: !authService }}
    />
  )
}

function Cleanup({ status }) {
  const retry = status.endsWith('-retry')
  const updated = status.startsWith('updated-')
  const { run, error, pending } = useAuthRequest()
  const action = useRef(null)
  // Cleanup replaces the focused form without changing the route.
  useLayoutEffect(() => {
    action.current?.focus()
  }, [status])
  return (
    <div className="auth-form">
      <h1 id="auth-title">{updated ? 'Password reset' : 'Ending reset session'}</h1>
      {status === 'closing' ? <p role="status">Signing out…</p> : (
        <>
          <p role="alert">
            {updated && 'Your password has been changed. '}
            {retry
              ? 'We couldn’t finish signing out. Please try again.'
              : 'Signed out locally. We couldn’t confirm sign-out with the server.'}
          </p>
          {retry ? (
            <Button
              ref={action}
              loading={!!pending}
              onClick={() => run('retry', recoverySession.cancelPasswordRecovery, () => {})}
            >
              Retry sign-out
            </Button>
          ) : (
            <BackLink
              ref={action}
              onClick={(event) => {
                event.preventDefault()
                recoverySession.acknowledgeWarning()
              }}
            />
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  )
}

function ResetForm() {
  const navigate = useNavigate()
  const cancel = useAuthRequest()
  function onBack(event) {
    if (authService) return
    event.preventDefault()
    cancel.run('cancel', recoverySession.cancelPasswordRecovery, () => {})
  }
  const { field, submit, pending, error } = useAuthForm({
    password: newPassword,
    confirmation,
  })
  return (
    <>
      <BackLink disabled={pending || !!cancel.pending} onClick={onBack} />
      <AuthForm
        title="Reset password"
        description="Choose a new password for your account."
        pending={pending}
        error={error || cancel.error}
        action="Reset password"
        loading="Resetting password..."
        onSubmit={submit(
          authService?.resetPassword ?? recoverySession.updateRecoveredPassword,
          () => {
            if (authService) navigate('/login', { replace: true, state: { reset: true } })
          },
        )}
      >
        <NewPasswordFields field={field} reset />
      </AuthForm>
      {authService && (
        <RecoveryNotice event="verified">Email verified for this demo.</RecoveryNotice>
      )}
    </>
  )
}
