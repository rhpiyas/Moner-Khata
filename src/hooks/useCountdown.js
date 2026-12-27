import { useEffect, useState } from 'react'
import { OTP_RESEND_SECONDS } from '../constants/auth'

export default function useCountdown({ issuedAt, expiresAt }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    // Align ticks with the original issue time, even after a mid-second reload.
    let timer
    function schedule(time) {
      const remaining = expiresAt - time
      if (remaining > 0) timer = setTimeout(update, remaining % 1000 || 1000)
    }
    function update() {
      clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      schedule(time)
    }
    schedule(Date.now())
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [expiresAt])

  const remaining = (end) =>
    Math.max(0, Math.ceil((end - Math.max(issuedAt, now)) / 1000))
  return {
    expires: remaining(expiresAt),
    cooldown: remaining(issuedAt + OTP_RESEND_SECONDS * 1000),
  }
}
