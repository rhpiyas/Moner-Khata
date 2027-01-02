import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function BackLink({
  to = '/login',
  state,
  onClick,
  ref,
  disabled,
  children = 'Back to login',
}) {
  if (disabled) return (
    <span className="auth-back" aria-disabled="true">
      <ArrowLeft /> {children}
    </span>
  )
  return (
    <Link ref={ref} className="auth-back" to={to} state={state} onClick={onClick} replace>
      <ArrowLeft /> {children}
    </Link>
  )
}
