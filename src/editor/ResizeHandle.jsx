import { useRef } from 'react'

// Pointer movement previews a CSS width. Only release writes a history step.
export default function ResizeHandle({ alignment, commit }) {
  const drag = useRef(null)
  function start(event) {
    if (event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    event.stopPropagation()
    const box = event.currentTarget.parentElement
    const available = box.parentElement.getBoundingClientRect().width
    const original = box.getBoundingClientRect().width
    const natural = box.querySelector('img')?.naturalWidth
    const limit = box.querySelector('.art') ? 480 : natural
    if (!limit) return
    drag.current = {
      x: event.clientX,
      original,
      available,
      previous: box.style.width,
      limit: Math.min(limit, available),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event) {
    const state = drag.current
    if (!state) return
    const factor = alignment === 'center' ? 2 : alignment === 'right' ? -1 : 1
    const next = state.original + (event.clientX - state.x) * factor
    const width = Math.min(state.limit, Math.max(64, next))
    state.value = Math.max(1, Math.round((width / state.available) * 1000) / 10)
    event.currentTarget.parentElement.style.width = state.value + '%'
  }
  function finish(event) {
    const state = drag.current
    if (!state) return
    drag.current = null
    event.currentTarget.parentElement.style.width = state.previous
    if (event.type === 'pointerup' && state.value)
      commit('widthPercent', state.value)
  }
  return (
    <span
      className="resize-corner"
      aria-hidden="true"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onLostPointerCapture={finish}
      onPointerCancel={finish}
    />
  )
}
