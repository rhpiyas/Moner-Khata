import { useEffect, useState } from 'react'
import { loadImage } from '../../services/imageStorage'

export default function LocalImage({ id, alt = '', ...props }) {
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
  if (src === null) return <span className="muted art">Image unavailable</span>
  return <img {...props} src={src} alt={alt} onError={() => setSrc(null)} />
}
