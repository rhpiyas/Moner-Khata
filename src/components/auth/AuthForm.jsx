import { Mail } from 'lucide-react'
import { TextInput } from '../ui/Fields'
import { Button } from '../ui/Actions'
import { authService } from '../../services/authService'
import GoogleAuthButton from './GoogleAuthButton'
import './forms.css'

export function EmailField({ field }) {
  return (
    <TextInput
      {...field('email')}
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
  showGoogleAuth = false,
  className = '',
}) {
  return (
    <form
      className={'auth-form ' + className}
      noValidate
      onSubmit={available ? onSubmit : (e) => e.preventDefault()}
    >
      <header>
        <h1 id="auth-title">{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {children}
      {error && <p role="alert">{error}</p>}
      {!available && (
        <p>This action is only available in the local demo.</p>
      )}
      <div className="auth-actions">
        <Button type="submit" loading={pending} disabled={!available}>
          {pending ? loading : action}
        </Button>
        {showGoogleAuth && <GoogleAuthButton disabled={pending} />}
      </div>
      <span className="sr-only" role="status">
        {pending && loading}
      </span>
    </form>
  )
}
