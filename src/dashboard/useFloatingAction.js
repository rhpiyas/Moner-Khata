import { useEffect, useRef } from 'react'

export function useFloatingAction(query, mode) {
  const link = useRef(null)
  useEffect(() => {
    const button = link.current
    if (!button) return
    const mobile = matchMedia('(max-width: 1023px)')
    let anchor = window.scrollY
    let frame

    function reset() {
      anchor = window.scrollY
      if (button.inert) button.inert = false
    }

    function update() {
      frame = null
      if (!mobile.matches) return
      const bottom = document.documentElement.scrollHeight - innerHeight
      const y = Math.max(0, window.scrollY)
      if (y <= 40 || y >= bottom - 2 || button.matches(':focus-visible')) {
        reset()
        return
      }
      // Track the low or high point so tiny reversals don't toggle the link.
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
      if (mobile.matches && !frame) frame = requestAnimationFrame(update)
    }

    reset()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', reset)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', reset)
      cancelAnimationFrame(frame)
    }
  }, [query, mode])
  return link
}
