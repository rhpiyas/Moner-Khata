import { useState, useSyncExternalStore, useLayoutEffect } from 'react'
import { ThemeContext } from '../hooks/useTheme'
const media = matchMedia('(prefers-color-scheme: dark)')
function subscribe(fn) {
  media.addEventListener('change', fn)
  return () => media.removeEventListener('change', fn)
}
function skip() {
  return () => {}
}
function initial(key) {
  try {
    const saved = localStorage.getItem(key)
    if (['dark', 'system'].includes(saved)) return saved
  } catch {
    /* Storage is optional */
  }
  return 'paper'
}
export default function ThemeProvider({ children, scope = '' }) {
  const key = scope + 'monerkhata.theme'
  const [theme, select] = useState(() => initial(key))
  const dark = useSyncExternalStore(
    theme === 'system' ? subscribe : skip,
    () => media.matches,
  )
  const resolved = theme === 'system' ? (dark ? 'dark' : 'paper') : theme
  useLayoutEffect(() => {
    const storage = (event) => {
      if (!event.key || event.key === key) select(initial(key))
    }
    window.addEventListener('storage', storage)
    return () => window.removeEventListener('storage', storage)
  }, [key])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(root).getPropertyValue('--background').trim()
  }, [resolved])
  function setTheme(value) {
    if (!['paper', 'system', 'dark'].includes(value)) return
    select(value)
    try {
      localStorage.setItem(key, value)
    } catch {
      /* Keep the in-memory selection */
    }
  }
  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
