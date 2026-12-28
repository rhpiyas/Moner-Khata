import { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { Camera } from 'lucide-react'
import { decodeImage } from '../services/imageStorage'
import Modal from '../components/ui/Modal'
import { Button } from '../components/ui/Actions'
const center = { x: 0.5, y: 0.5, zoom: 1 }
const clamp = (v) => Math.min(1, Math.max(0, v))

function Adjust({ bitmap, close, apply }) {
  const canvas = useRef(null),
    drag = useRef(null)
  const [crop, set] = useState(center)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const side = Math.max(1, Math.min(bitmap.width, bitmap.height) / crop.zoom)
  const dx = bitmap.width - side,
    dy = bitmap.height - side
  useLayoutEffect(() => {
    const target = canvas.current
    target.width = target.height = Math.min(512, Math.floor(side))
    const context = target.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      bitmap,
      crop.x * dx,
      crop.y * dy,
      side,
      side,
      0,
      0,
      target.width,
      target.height,
    )
  }, [bitmap, crop, side, dx, dy])
  function move(e) {
    const start = drag.current
    if (start?.id !== e.pointerId) return
    const scale = side / e.currentTarget.clientWidth
    set({
      ...crop,
      x: dx ? clamp(start.x - ((e.clientX - start.left) * scale) / dx) : 0.5,
      y: dy ? clamp(start.y - ((e.clientY - start.top) * scale) / dy) : 0.5,
    })
  }
  function encode() {
    wait(true)
    canvas.current.toBlob(
      (blob) => {
        if (!canvas.current) return
        if (blob) return apply(blob)
        wait(false)
        report('Unable to create photo. Try another image.')
      },
      'image/webp',
      0.9,
    )
  }
  return (
    <Modal
      open
      title="Adjust profile photo"
      onClose={close}
      description="Drag the photo or use the arrow keys to position it."
    >
      <canvas
        className="crop"
        aria-label="Photo position"
        tabIndex={0}
        ref={canvas}
        onKeyDown={(e) => {
          const delta = {
            ArrowLeft: [1, 0],
            ArrowRight: [-1, 0],
            ArrowUp: [0, 1],
            ArrowDown: [0, -1],
          }[e.key]
          if (!delta) return
          e.preventDefault()
          set({
            ...crop,
            x: clamp(crop.x + delta[0] * 0.025),
            y: clamp(crop.y + delta[1] * 0.025),
          })
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = {
            ...crop,
            id: e.pointerId,
            left: e.clientX,
            top: e.clientY,
          }
        }}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = null)}
      />
      <label className="row">
        Zoom{' '}
        <input
          data-initial-focus
          type="range"
          min="1"
          max="4"
          step=".01"
          value={crop.zoom}
          onChange={(e) => set({ ...crop, zoom: Number(e.target.value) })}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="row account-buttons">
        <Button variant="ghost" onClick={() => set(center)}>
          Reset
        </Button>
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button loading={busy} onClick={encode}>
          Apply photo
        </Button>
      </div>
    </Modal>
  )
}
export default function PhotoPicker({ hasPhoto, onChange, disabled }) {
  const [open, show] = useState(false),
    [bitmap, set] = useState(null),
    [error, report] = useState(''),
    [loading, wait] = useState(false)
  const input = useRef(null),
    request = useRef(0)
  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  useEffect(() => () => bitmap?.close(), [bitmap])
  function close() {
    request.current++
    set(null)
    show(false)
    report('')
    wait(false)
  }
  function apply(photo) {
    onChange(photo)
    close()
  }
  async function choose(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const id = ++request.current
    report('')
    wait(true)
    try {
      const image = await decodeImage(file)
      if (id !== request.current) return image.close()
      set(image)
    } catch (err) {
      if (id === request.current) report(err.message)
    } finally {
      if (id === request.current) wait(false)
    }
  }
  return (
    <>
      <Button variant="outline" disabled={disabled} onClick={() => show(true)}>
        <Camera />
        Change photo
      </Button>
      {bitmap ? (
        <Adjust {...{ bitmap, close, apply }} />
      ) : (
        open && (
          <Modal
            open
            title="Profile photo"
            description="JPEG, PNG or WebP up to 5 MB."
            onClose={close}
          >
            <input
              ref={input}
              aria-label="Photo file"
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
            />
            <Button
              data-initial-focus
              loading={loading}
              onClick={() => input.current.click()}
            >
              {hasPhoto ? 'Change photo' : 'Upload photo'}
            </Button>
            {hasPhoto && (
              <Button variant="danger" onClick={() => apply(null)}>
                Remove photo
              </Button>
            )}
            {error && <p role="alert">{error}</p>}
          </Modal>
        )
      )}
    </>
  )
}
