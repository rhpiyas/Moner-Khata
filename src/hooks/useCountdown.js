import { useEffect, useState } from 'react'
import { OTP_RESEND_SECONDS } from '../constants/auth'

export default function useCountdown({ issuedAt, expiresAt }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [issuedAt])

  const remaining = (end) =>
    Math.max(0, Math.ceil((end - Math.max(issuedAt, now)) / 1000))
  return {
    expires: remaining(expiresAt),
    cooldown: remaining(issuedAt + OTP_RESEND_SECONDS * 1000),
  }
}
