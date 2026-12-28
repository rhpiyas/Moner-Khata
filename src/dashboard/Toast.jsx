import { useEffect, useState } from 'react'
import { CircleCheck, CircleAlert, X } from 'lucide-react'
import { IconButton, Button } from '../components/ui/Actions'
import './feedback.css'

export default function Toast({ item, dismiss, onUndo, showTitle, editing }) {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const { message, undo, error } = item
  useEffect(() => {
    if (hover || focus) return
    const timer = setTimeout(
      () => dismiss(item),
      error ? 9000 : undo ? 6500 : 3500,
    )
    return () => clearTimeout(timer)
  }, [hover, focus, item, dismiss, error, undo])
  return (
    <div
      className="notice fade"
      role={error ? 'alert' : 'status'}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
    >
      {error ? <CircleAlert /> : <CircleCheck />}
      <span>
        {message}
        {showTitle && <bdi>{item.title}</bdi>}
      </span>
      {undo && (
        <Button
          variant="ghost"
          onClick={() => onUndo(item)}
          aria-label={editing ? 'Undo note action' : undefined}
          title={'Undo ' + message}
        >
          Undo
        </Button>
      )}
      <IconButton label="Dismiss notification" onClick={() => dismiss(item)}>
        <X />
      </IconButton>
    </div>
  )
}
