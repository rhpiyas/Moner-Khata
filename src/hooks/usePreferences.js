import { useState, useLayoutEffect } from 'react'
function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    /* Continue in memory for this visit. */
  }
}
const view = (value) => (value === 'list' ? 'list' : 'grid')
export function usePreferences(scope = '') {
  const viewKey = scope + 'monerkhata.viewMode'
  const autoKey = scope + 'monerkhata.autoSave'
  const [mode, select] = useState(() => view(read(viewKey)))
  const [autoSave, toggle] = useState(() => read(autoKey) !== 'false')
  useLayoutEffect(() => {
    function sync({ key }) {
      if (!key || key === viewKey) select(view(read(viewKey)))
      if (!key || key === autoKey) toggle(read(autoKey) !== 'false')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [autoKey, viewKey])
  return {
    mode,
    autoSave,
    setMode(value) {
      select(view(value))
      write(viewKey, view(value))
    },
    setAutoSave(value) {
      toggle(value)
      write(autoKey, value)
    },
  }
}
