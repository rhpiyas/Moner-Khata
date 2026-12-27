import { useEffect, useState } from 'react'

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
