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
  function dismiss() {
    const dialog = ref.current
    if (dialog.hasAttribute('data-closing')) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
      return onClose()
    dialog.setAttribute('data-closing', '')
    // Only wait for the panel itself. Busy operations may veto dismissal.
    const finish = () => {
      if (!dialog.open) return
      dialog.removeAttribute('data-closing')
      onClose()
    }
    const exit = dialog.animate(
      [{ opacity: 1 }, { opacity: 0, transform: 'translateY(5px)' }],
      { duration: 130, easing: 'ease-out' },
    )
    exit.onfinish = exit.oncancel = finish
  }
  return (
    <dialog
      className="paper card panel"
      ref={ref}
      aria-modal="true"
      onClick={(event) => {
        if (event.target.closest('[data-dismiss]')) dismiss()
      }}
      onKeyDownCapture={(event) => {
        if (!event.currentTarget.hasAttribute('data-closing')) return
        event.stopPropagation()
        event.preventDefault()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = [
          ...event.currentTarget.querySelectorAll(
            'button:enabled,input:enabled,textarea:enabled,select:enabled,a[href],[tabindex="0"]',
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
        dismiss()
      }}
    >
      <div className="stack">
        <div className="row">
          <h2 id={id}>{title}</h2>
          <IconButton label="Close dialog" data-dismiss>
            <X />
          </IconButton>
        </div>
        {description && <p id={id + '-info'}>{description}</p>}
        {children}
      </div>
    </dialog>
  )
}
