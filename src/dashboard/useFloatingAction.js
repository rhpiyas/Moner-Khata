import { useLayoutEffect, useRef } from 'react'

// Populated mobile libraries have a single scroll area above the action shelf.
export function collectionScroller() {
  const workspace = document.querySelector('.workspace')
  return workspace && getComputedStyle(workspace).getPropertyValue('--shelf')
    ? workspace
    : document.scrollingElement
}

export function useFloatingAction(populated, mode) {
  const link = useRef(null)
  useLayoutEffect(() => {
    const button = link.current
    if (!button || !populated) return
    const area = button.closest('.workspace')
    let anchor = area.scrollTop
    let frame
    function reset() {
      anchor = area.scrollTop
      button.inert = false
    }
    function update() {
      frame = null
      const bottom = area.scrollHeight - area.clientHeight
      const y = Math.max(0, area.scrollTop)
      if (y <= 40 || y >= bottom - 2 || button.matches(':focus-visible')) {
        reset()
        return
      }
      if (button.inert) {
        anchor = Math.max(anchor, y)
        if (anchor - y >= 14) reset()
      } else {
        anchor = Math.min(anchor, y)
        if (y - anchor >= 28) {
          button.inert = true
          anchor = y
        }
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    reset()
    area.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', reset)
    return () => {
      area.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', reset)
      cancelAnimationFrame(frame)
      button.inert = false
    }
  }, [populated, mode])
  return link
}
