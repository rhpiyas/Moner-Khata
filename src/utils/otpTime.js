import { OTP_RESEND_SECONDS } from '../constants/auth.js'

export function formatCountdown(seconds) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

export function otpCountdown({ issuedAt, expiresAt }, now) {
  if (issuedAt == null) return { expires: null, cooldown: 0 }
  const remaining = (end) =>
    Math.max(0, Math.ceil((end - Math.max(issuedAt, now)) / 1000))
  return {
    expires: remaining(expiresAt),
    cooldown: remaining(issuedAt + OTP_RESEND_SECONDS * 1000),
  }
}
