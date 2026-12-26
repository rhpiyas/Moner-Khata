import { useId, useLayoutEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './Actions'
import './modal.css'
export default function Modal({ open, onClose, title, description, children }) {
  const ref = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    if (open) dialog.showModal()
    else dialog.close()
    return () => dialog.close()
  }, [open])
  return (
    <dialog
      className="paper card panel"
      ref={ref}
      aria-labelledby={id}
      aria-describedby={description ? id + '-info' : undefined}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="stack">
        <div className="row">
          <h2 id={id}>{title}</h2>
          <IconButton label="Close dialog" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        {description && <p id={id + '-info'}>{description}</p>}
        {children}
      </div>
    </dialog>
  )
}
