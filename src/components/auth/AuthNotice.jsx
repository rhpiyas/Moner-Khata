import { useEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

export function RecoveryNotice({ event, children }) {
  const { state } = useLocation()
  const navigation = useNavigationType()
  // History entries survive reloads, but their success messages are transient.
  if (navigation === 'POP' || !state?.[event]) return null
  return <AuthNotice>{children}</AuthNotice>
}

export default function AuthNotice({ children }) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 5000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div role="status">
      {visible && <p className="auth-notice rise">{children}</p>}
    </div>
  )
}
