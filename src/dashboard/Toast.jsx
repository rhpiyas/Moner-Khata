import { useLayoutEffect, useRef, useState } from 'react'
import { CircleCheck, CircleAlert, X } from 'lucide-react'
import { IconButton, Button } from '../components/ui/Actions'
import { useToastPlacement } from './useToastPlacement'
import './feedback.css'

export default function Toast({ item, dismiss, onUndo, showTitle, editing }) {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const { message, undo, error } = item
  const line = useRef(null)
  const placement = useToastPlacement()
  useLayoutEffect(() => {
    const { clock } = item
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function paint(fraction) {
      if (line.current)
        line.current.style.transform = 'scaleX(' + fraction + ')'
    }
    function sync() {
      if (document.hidden || hover || focus || item.busy) {
        clock.pause()
        paint(clock.fraction())
      } else
        clock.start(
          () => dismiss(item),
          undo ? paint : null,
          reduced ? 500 : 40,
        )
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clock.pause()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [hover, focus, item, dismiss, undo])
  return (
    <div
      ref={placement}
      className="notice fade"
      role={error ? 'alert' : 'status'}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
    >
      {undo && <i aria-hidden="true" className="undo-line" ref={line} />}
      {error ? <CircleAlert /> : <CircleCheck />}
      <span>
        {message}
        {showTitle && <bdi>{item.title}</bdi>}
      </span>
      {undo && (
        <Button
          variant="ghost"
          disabled={item.busy}
          onClick={() => onUndo(item)}
          aria-label={editing ? 'Undo note action' : undefined}
          title={'Undo ' + message}
        >
          Undo
        </Button>
      )}
      <IconButton
        disabled={item.busy}
        label="Dismiss notification"
        onClick={() => dismiss(item)}
      >
        <X />
      </IconButton>
    </div>
  )
}
