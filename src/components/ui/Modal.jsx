import { useId, useLayoutEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './Actions'
import './modal.css'
export default function Modal({ open, onClose, title, description, children }) {
  const ref = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    if (open) {
      dialog.showModal()
      dialog.querySelector('[data-initial-focus]')?.focus()
    } else dialog.close()
    return () => dialog.close()
  }, [open])
  return (
    <dialog
      className="paper card panel"
      ref={ref}
      aria-modal="true"
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = [
          ...event.currentTarget.querySelectorAll(
            'button:enabled,input:enabled,textarea:enabled,select:enabled,a[href]',
          ),
        ].filter((el) => el.getClientRects().length)
        const first = controls[0],
          last = controls.at(-1)
        if (
          (event.shiftKey && event.target === first) ||
          (!event.shiftKey && event.target === last)
        ) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        }
      }}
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
