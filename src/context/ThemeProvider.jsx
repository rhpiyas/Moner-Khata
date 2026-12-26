import { useState, useLayoutEffect } from 'react'
import { ThemeContext } from '../hooks/useTheme'
const key = 'monerkhata.theme'
const media = matchMedia('(prefers-color-scheme: dark)')
function initial() {
  try {
    const saved = localStorage.getItem(key)
    if (['dark', 'system'].includes(saved)) return saved
  } catch {
    /* Storage is optional */
  }
  return 'paper'
}
export default function ThemeProvider({ children }) {
  const [theme, select] = useState(initial)
  const [dark, setDark] = useState(media.matches)
  const resolved = theme === 'system' ? (dark ? 'dark' : 'paper') : theme
  useLayoutEffect(() => {
    const sync = (e) => setDark(e.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved
  }, [resolved])
  function setTheme(value) {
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
