import { useState } from 'react'
import './indicators.css'
export function Avatar({ name, src, size = 44 }) {
  const [failed, setFailed] = useState(null)
  const words = name.trim().split(/\s+/)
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
        (words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase()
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
