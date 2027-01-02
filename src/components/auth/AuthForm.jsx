import { Mail } from 'lucide-react'
import { TextInput } from '../ui/Fields'
import { Button } from '../ui/Actions'
import GoogleAuthButton from './GoogleAuthButton'
import './forms.css'

export function EmailField({ field, onInput, autoComplete = 'email' }) {
  return (
    <TextInput
      {...field('email')}
      onInput={onInput}
      label="Email address"
      leading={<Mail />}
      type="email"
      autoComplete={autoComplete}
    />
  )
}

export function AuthForm({
  title,
  description,
  children,
  onSubmit,
  action,
  loading,
  pending,
  error,
  feedbackAction,
  google,
  className = '',
}) {
  return (
    <form
      className={'auth-form ' + className}
      aria-labelledby="auth-title"
      aria-describedby={error ? 'auth-feedback' : undefined}
      noValidate
      onSubmit={onSubmit}
    >
      <header>
        <h1 id="auth-title">{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {children}
      {error && (
        <p id="auth-feedback" role="alert">
          {error}
        </p>
      )}
      {feedbackAction}
      <div className="auth-actions">
        <Button
          type="submit"
          loading={pending}
          disabled={google?.loading}
        >
          {pending ? loading : action}
        </Button>
        {google && <GoogleAuthButton {...google} disabled={pending} />}
      </div>
      <span className="sr-only" role="status">
        {google?.loading ? 'Connecting to Google…' : pending && loading}
      </span>
    </form>
  )
}
