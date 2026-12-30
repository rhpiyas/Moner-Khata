import { useState, useRef, useLayoutEffect } from 'react'
import './indicators.css'
import { initials } from '../../services/profile'
export function Avatar({ name, src, size = 44 }) {
  const [failed, setFailed] = useState(null)
  const avatar = useRef(null)
  const last = useRef(src)
  useLayoutEffect(() => {
    if (src === last.current) return
    last.current = src
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches)
      avatar.current.animate({ opacity: [0.6, 1] }, { duration: 180 })
  }, [src])

  return (
    <span
      ref={avatar}
      role="img"
      aria-label={name}
      className="avatar"
      style={{ '--avatar-size': size + 'px' }}
    >
      {src && src !== failed ? (
        <img
          alt=""
          referrerPolicy="no-referrer"
          src={src}
          onError={() => setFailed(src)}
        />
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
