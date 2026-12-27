import { useEffect, useState } from 'react'
import { loadImage } from '../../services/imageStorage'

export default function LocalImage(props) {
  const [attempt, retry] = useState(0)
  return (
    <ImageAttempt key={attempt} {...props} retry={() => retry((n) => n + 1)} />
  )
}

function ImageAttempt({ id, alt = '', retry, reportMissing, ...props }) {
  const [src, setSrc] = useState()
  useEffect(() => {
    let active = true,
      url
    loadImage(id)
      .then((value) => {
        if (!active) return URL.revokeObjectURL(value)
        url = value
        setSrc(value)
      })
      .catch(() => {
        if (active) setSrc(null)
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  useEffect(() => {
    if (!reportMissing || src !== null) return
    reportMissing((count) => count + 1)
    return () => reportMissing((count) => count - 1)
  }, [src, reportMissing])
  if (src === null)
    return !reportMissing ? (
      <span className="muted art">Image unavailable</span>
    ) : (
      <button
        type="button"
        className="button outline retry-picture"
        onClick={retry}
      >
        Image unavailable · Retry
      </button>
    )
  return <img {...props} src={src} alt={alt} onError={() => setSrc(null)} />
}
