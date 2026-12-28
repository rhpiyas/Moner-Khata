import { useState } from 'react'
import './indicators.css'
import { initials } from '../../services/profile'
export function Avatar({ name, src, size = 44 }) {
  const [failed, setFailed] = useState(null)

  return (
    <span
      role="img"
      aria-label={name}
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {src && src !== failed ? (
        <img alt="" src={src} onError={() => setFailed(src)} />
      ) : (
        initials(name)
      )}
    </span>
  )
}
export function Badge({ children }) {
  return <span className="badge">{children}</span>
}
export function Skeleton() {
  return <span className="skeleton" aria-hidden="true" />
}
