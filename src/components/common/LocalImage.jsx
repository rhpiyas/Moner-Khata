import { useAccount } from '../../account/useAccount'
import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { loadImage } from '../../services/imageStorage'

export default function LocalImage(props) {
  const [attempt, retry] = useState(0)
  return (
    <ImageAttempt key={attempt} {...props} retry={() => retry((n) => n + 1)} />
  )
}

function ImageAttempt({ id, alt = '', retry, reportMissing, ...props }) {
  const scope = useAccount()?.identity.scope
  const [src, setSrc] = useState()
  useEffect(() => {
    let active = true,
      url
    loadImage(id, scope)
      .then(async (value) => {
        if (!active) return URL.revokeObjectURL(value)
        url = value
        const preview = new Image()
        preview.src = value
        await preview.decode()
        if (active) setSrc(value)
      })
      .catch(() => {
        if (active) setSrc(null)
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, scope])
  useEffect(() => {
    if (!reportMissing || src !== null) return
    reportMissing((count) => count + 1)
    return () => reportMissing((count) => count - 1)
  }, [src, reportMissing])
  if (src === undefined)
    return (
      <span
        role="status"
        aria-label="Loading image"
        className={'image-placeholder ' + (props.className ?? '')}
        style={
          props.width && props.height
            ? {
                width: props.width,
                aspectRatio: props.width + ' / ' + props.height,
              }
            : undefined
        }
      />
    )
  if (src === null)
    return !reportMissing ? (
      <span className="muted art photo image-placeholder">
        <ImageOff />
        Image unavailable
      </span>
    ) : (
      <button
        type="button"
        className="button outline retry-picture"
        onClick={retry}
      >
        <ImageOff />
        Image unavailable · Retry
      </button>
    )
  return (
    <img
      data-local-image=""
      {...props}
      src={src}
      alt={alt}
      onError={() => setSrc(null)}
    />
  )
}
