import { Mail } from 'lucide-react'
import { TextInput } from '../ui/Fields'
import { Button } from '../ui/Actions'
import { authService } from '../../services/authService'
import GoogleAuthButton from './GoogleAuthButton'
import './forms.css'

export function EmailField({ field, onInput }) {
  return (
    <TextInput
      {...field('email')}
      onInput={onInput}
      label="Email address"
      leading={<Mail />}
      type="email"
      autoComplete="email"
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
  available = Boolean(authService),
  google,
  className = '',
}) {
  return (
    <form
      className={'auth-form ' + className}
      aria-labelledby="auth-title"
      aria-describedby={error ? 'auth-feedback' : undefined}
      noValidate
      onSubmit={available ? onSubmit : (e) => e.preventDefault()}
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
      {!available && (
        <p>
          {google
            ? 'Email login is available in the local demo only.'
            : 'This action is only available in the local demo.'}
        </p>
      )}
      <div className="auth-actions">
        <Button
          type="submit"
          loading={pending}
          disabled={!available || google?.loading}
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
