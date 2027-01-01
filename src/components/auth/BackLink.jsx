import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function BackLink({
  to = '/login',
  state,
  onClick,
  children = 'Back to login',
}) {
  return (
    <Link className="auth-back" to={to} state={state} onClick={onClick} replace>
      <ArrowLeft /> {children}
    </Link>
  )
}
