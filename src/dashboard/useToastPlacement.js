import { useLocation } from 'react-router-dom'
import { useLayoutEffect, useRef } from 'react'

// Keep the preferred bottom anchor unless it would intercept a card action.
// Measure only visible action groups, and only while a toast is present.
export function useToastPlacement() {
  const ref = useRef(null)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const toast = ref.current
    const mobile = matchMedia('(max-width:1023px)')
    const viewport = window.visualViewport
    const visible = new Set()
    let frame
    function position() {
      frame = null
      const keyboard = viewport
        ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop)
        : 0
      let lift = keyboard
      if (visible.size) {
        const box = toast.getBoundingClientRect()
        const base = innerHeight - parseFloat(getComputedStyle(toast).bottom)
        const controls = [...visible]
          .map((el) => el.getBoundingClientRect())
          .filter((b) => b.width && b.right > box.left && b.left < box.right)
          .sort((a, b) => b.top - a.top)
        for (const b of controls) {
          if (
            b.top < base - lift + 4 &&
            b.bottom > base - lift - box.height - 4
          )
            lift = base - b.top + 5
        }
        if (base - lift - box.height < 8) lift = keyboard
      }
      toast.style.marginBottom = lift + 'px'
    }
    function schedule() {
      if (toast.isConnected && !frame) frame = requestAnimationFrame(position)
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      schedule()
    })
    const main = document.querySelector('.workspace main')
    function track() {
      observer.disconnect()
      visible.clear()
      const controls = mobile.matches
        ? '.note-actions,.trash-actions,.empty .button,.profile .account-buttons,.setting'
        : '.profile .account-buttons,.setting'
      main.querySelectorAll(controls).forEach((el) => observer.observe(el))
      schedule()
    }
    const changes = new MutationObserver(track)
    if (!main.querySelector('.manuscript'))
      changes.observe(main, {
        childList: true,
        subtree: true,
        attributeFilter: ['inert', 'class'],
      })
    track()
    mobile.addEventListener('change', track)
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    viewport?.addEventListener('resize', schedule)
    return () => {
      changes.disconnect()
      observer.disconnect()
      mobile.removeEventListener('change', track)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      viewport?.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [pathname])
  return ref
}
