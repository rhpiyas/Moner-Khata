import { otpCountdown } from './otpTime.js'
import { OTP_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../constants/auth.js'

export function fullName(value) {
  const name = value.trim()
  if (!name) return 'Please enter your full name.'
  // A joiner can shape a conjunct (e.g. র‍্য). Keep it in the submitted name.
  const visible = name.replace(
    /([\p{L}\p{M}])[\u200c\u200d](?=[\p{L}\p{M}])/gu,
    '$1',
  )
  if (/\p{Cc}/u.test(value) || !/^[\p{L}\p{M}\p{Zs} .’'-]+$/u.test(visible))
    return 'Please enter a valid name.'
  if ((name.match(/\p{L}/gu) ?? []).length < 2)
    return 'Your name must contain at least 2 letters.'
  if ([...name].length > 80) return 'Your name cannot exceed 80 characters.'
}

export function email(value) {
  const address = value.trim()
  if (!address) return 'Please enter your email address.'
  const [local, domain, extra] = address.split('@')
  const validLabel = /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}])?$/u
  if (
    /[\p{Cc}\p{Cf}\s]/u.test(address) ||
    extra !== undefined ||
    !domain?.includes('.') ||
    !domain
      .split('.')
      .every((part) => part.length <= 63 && validLabel.test(part)) ||
    !local ||
    /[<>(),:;"\\[\]]|^\.|\.$|\.\./.test(local)
  )
    return 'Please enter a valid email address.'
}

export function loginPassword(value) {
  if (!value) return 'Please enter a password.'
}

export function newPassword(value) {
  if (!value.trim()) return 'Please enter a password.'
  const length = [...value].length
  if (length < PASSWORD_MIN_LENGTH)
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`
  if (length > PASSWORD_MAX_LENGTH)
    return `Password cannot exceed ${PASSWORD_MAX_LENGTH} characters.`
}

export function confirmation(value, { password }) {
  if (!value) return 'Please confirm your password.'
  if (value !== password) return 'Passwords do not match.'
}

export function otp(token, record) {
  if (typeof token !== 'string' || token.length !== OTP_LENGTH || /\D/.test(token))
    return `Please enter all ${OTP_LENGTH} digits.`
  // Login continuation can have an unknown issue time. Auth checks that code.
  if (otpCountdown(record, Date.now()).expires === 0)
    return 'This code has expired. Please request a new one.'
}
