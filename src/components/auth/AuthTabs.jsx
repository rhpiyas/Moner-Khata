import { useMatch, useNavigate } from 'react-router-dom'
import { SegmentedControl } from '../ui/Fields'

export default function AuthTabs() {
  const login = useMatch('/login')
  const signup = useMatch('/signup')
  const navigate = useNavigate()
  if (!login && !signup) return null
  return (
    <SegmentedControl
      label="Account access"
      value={login ? '/login' : '/signup'}
      onChange={(path) => navigate(path)}
      options={[
        { value: '/login', label: 'Login' },
        { value: '/signup', label: 'Sign Up' },
      ]}
    />
  )
}
