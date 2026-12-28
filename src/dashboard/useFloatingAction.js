import { useLayoutEffect, useRef } from 'react'

export function useFloatingAction(results, mode) {
  const link = useRef(null)
  useLayoutEffect(() => {
    const button = link.current
    if (!button) return
    const mobile = matchMedia('(max-width: 1023px)')
    let anchor = window.scrollY
    let frame

    // Only track controls in the bottom strip. Move the plus into the
    // preview column when its normal footprint crosses an action group.
    const conflicts = new Set()
    let observer
    function observe() {
      observer?.disconnect()
      conflicts.clear()
      button.removeAttribute('data-inset')
      if (!mobile.matches || !results.length) return
      const style = getComputedStyle(button)
      const edge = parseFloat(style.right) + button.offsetWidth + 6
      const bottom = parseFloat(style.bottom)
      const top = innerHeight - bottom - button.offsetHeight
      const margin = [6 - top, 0, 10 - bottom, edge - innerWidth]
        .map((n) => n + 'px')
        .join(' ')
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) conflicts.add(entry.target)
            else conflicts.delete(entry.target)
          }
          button.toggleAttribute('data-inset', conflicts.size > 0)
        },
        { rootMargin: margin },
      )
      button
        .closest('.library')
        .querySelectorAll('.note-actions')
        .forEach((n) => observer.observe(n))
    }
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

    function resize() {
      reset()
      observe()
    }
    resize()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', resize)
      observer?.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [results, mode])
  return link
}
