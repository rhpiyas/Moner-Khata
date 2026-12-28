// A notification owns its remaining time even while another one is visible.
export function toastClock(duration) {
  let remaining = duration
  let started = null
  let timer
  function left() {
    return started === null
      ? remaining
      : Math.max(0, remaining - (performance.now() - started))
  }
  function pause() {
    clearTimeout(timer)
    remaining = left()
    started = null
  }
  return {
    pause,
    fraction: () => left() / duration,
    start(expire, paint, step = 50) {
      if (started !== null) return
      started = performance.now()
      function tick() {
        const ms = left()
        paint?.(ms / duration)
        if (ms <= 0) {
          pause()
          expire()
        } else timer = setTimeout(tick, paint ? Math.min(ms, step) : ms)
      }
      tick()
    },
  }
}
