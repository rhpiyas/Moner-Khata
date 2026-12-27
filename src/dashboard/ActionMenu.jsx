import { useId, useRef } from 'react'
import { Ellipsis } from 'lucide-react'
import './menu.css'

export default function ActionMenu({ label, children, icon = <Ellipsis /> }) {
  const id = useId()
  const trigger = useRef(null)
  function toggle({ currentTarget: menu }) {
    if (!menu.matches(':popover-open')) return
    const box = trigger.current.getBoundingClientRect()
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
        box.bottom + menu.offsetHeight + 12 < innerHeight
          ? box.bottom + 4
          : box.top - menu.offsetHeight - 4,
      ) + 'px'
    menu.firstElementChild.focus({ preventScroll: true })
  }
  function keys(e) {
    const menu = e.currentTarget
    const items = Array.from(menu.children)
    const index = items.indexOf(document.activeElement)
    const moves = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: items.length - 1,
    }
    if (e.key === 'Tab') {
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
