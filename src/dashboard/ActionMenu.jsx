import { useId, useRef, useEffect, useState } from 'react'
import { Ellipsis } from 'lucide-react'
import './menu.css'

export default function ActionMenu({ label, children, icon = <Ellipsis /> }) {
  const id = useId()
  const trigger = useRef(null)
  const [active, setActive] = useState(null)
  useEffect(() => {
    if (!active) return
    const dismiss = (event) => {
      if (event.target !== active && active.matches(':popover-open'))
        active.hidePopover()
    }
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [active])
  function toggle({ currentTarget: menu }) {
    if (!menu.matches(':popover-open')) return setActive(null)
    setActive(menu)
    const box = trigger.current.getBoundingClientRect()
    const below = box.bottom + menu.offsetHeight + 12 < innerHeight
    menu.style.transformOrigin = below ? 'top right' : 'bottom right'
    menu.style.left =
      Math.max(
        8,
        Math.min(
          innerWidth - menu.offsetWidth - 8,
          box.right - menu.offsetWidth,
        ),
      ) + 'px'
    menu.style.top =
      Math.max(
        8,
        Math.min(
          innerHeight - menu.offsetHeight - 8,
          below ? box.bottom + 4 : box.top - menu.offsetHeight - 4,
        ),
      ) + 'px'
    const selected = menu.querySelector('[aria-pressed="true"]:enabled')
    const first = menu.querySelector('a, button:enabled')
    ;(selected ?? first)?.focus({ preventScroll: true })
  }
  function keys(e) {
    const menu = e.currentTarget
    const items = Array.from(menu.children).filter((item) => !item.disabled)
    if (!items.length) return
    const index = items.indexOf(document.activeElement)
    const moves = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: items.length - 1,
    }
    if (e.key === 'Tab' || e.key === 'Escape') {
      menu.hidePopover()
      trigger.current.focus()
    }
    if (!Object.hasOwn(moves, e.key)) return
    e.preventDefault()
    items.at(moves[e.key] % items.length).focus()
  }
  return (
    <>
      <button
        type="button"
        className="menu-trigger"
        popoverTarget={id}
        aria-expanded={!!active}
        aria-controls={id}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            document.getElementById(id).showPopover()
          }
        }}
        title={label}
        ref={trigger}
        aria-label={label}
      >
        {icon}
      </button>
      <div
        id={id}
        popover="auto"
        role="group"
        aria-label={label}
        className="paper elevated action-menu"
        onToggle={toggle}
        onKeyDown={keys}
        onClick={(e) => {
          if (e.target.closest('a,button')) {
            e.currentTarget.hidePopover()
            trigger.current.focus({ preventScroll: true })
          }
        }}
      >
        {children}
      </div>
    </>
  )
}
