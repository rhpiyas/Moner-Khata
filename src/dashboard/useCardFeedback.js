import { useLayoutEffect } from 'react'

function motion() {
  return matchMedia('(prefers-reduced-motion: no-preference)').matches
}

function card(id) {
  return document.querySelector('[data-note="' + CSS.escape(id) + '"]')
}

// Share the last observed inventory across routes. Search and layout changes
// leave the inventory unchanged, so they never replay individual entrances.
export function useCardFeedback(notes, collections) {
  useLayoutEffect(() => {
    const before = collections.get('inventory')
    collections.set('inventory', new Map(notes.map((n) => [n.id, n])))
    if (!before || !motion()) return
    const changed = notes.find((n) => {
      const old = before.get(n.id)
      return (
        !old || old.isPinned !== n.isPinned || old.deletedAt !== n.deletedAt
      )
    })
    if (!changed) return
    const target = card(changed.id)
    if (!target) return
    const pin = before.get(changed.id)?.isPinned !== changed.isPinned
    target.animate(
      { opacity: [0.55, 1], translate: ['0 6px', '0 0'] },
      { duration: 200, easing: 'ease-out' },
    )
    if (pin)
      target
        .querySelector('.ribbon')
        ?.animate(
          { translate: ['0 -12px', '0 0'], opacity: [0, 1] },
          { duration: 210, easing: 'ease-out' },
        )
  }, [collections, notes])
}

// Capture only the outgoing card. The repository can publish synchronously,
// so play the inert snapshot only after the write confirms success.
export function captureExit(id, ribbonOnly) {
  if (!motion()) return
  const source = card(id)
  const node = ribbonOnly ? source?.querySelector('.ribbon') : source
  if (!node) return
  const { top, left, width, height } = node.getBoundingClientRect()
  const parent = node.closest('.library')
  const layer = document.createElement('div')
  layer.className = source.closest('.list') ? 'list' : 'grid'
  const ghost = node.cloneNode(true)
  layer.append(ghost)
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  ghost.removeAttribute('data-note')
  ghost.querySelectorAll('[popover]').forEach((menu) => menu.remove())
  Object.assign(ghost.style, {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: 1,
    top: top + 'px',
    left: left + 'px',
    width: width + 'px',
    height: height + 'px',
  })
  return () => {
    if (!parent.isConnected || !motion()) return
    parent.append(layer)
    const exit = ghost.animate(
      {
        opacity: [1, 0],
        translate: ['0 0', ribbonOnly ? '0 -16px' : '0 -6px'],
      },
      { duration: 145, easing: 'ease-in' },
    )
    exit.onfinish = exit.oncancel = () => layer.remove()
  }
}
