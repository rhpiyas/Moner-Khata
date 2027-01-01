import { AuthFeedback } from '../utils/authErrors.js'
import {
  MOCK_DELAY_MS,
  OTP_LENGTH,
  OTP_EXPIRY_SECONDS,
  OTP_RESEND_SECONDS,
} from '../constants/auth.js'
import maskEmail from '../utils/maskEmail.js'

const verificationKey = 'monerkhata.mock.verification'
const recoveryKey = 'monerkhata.mock.recovery'

const emailKey = 'monerkhata.mock.email'
const nameKey = 'monerkhata.mock.displayName'
const sessionKey = 'monerkhata.mock.session'
export const demoEmail = 'demo@monerkhata.test'

export function createMockAuth({
  storage = globalThis,
  delay = MOCK_DELAY_MS,
  now = Date.now,
} = {}) {
  async function wait(signal) {
    await new Promise((resolve) => setTimeout(resolve, delay))
    signal?.throwIfAborted()
  }

  function getSession() {
    try {
      return (
        storage.sessionStorage.getItem(sessionKey) === 'active' ||
        storage.localStorage.getItem(sessionKey) === 'active'
      )
    } catch {
      return false
    }
  }

  function clearSession() {
    storage.sessionStorage.removeItem(emailKey)
    storage.sessionStorage.removeItem(nameKey)
    storage.sessionStorage.removeItem(verificationKey)
    storage.sessionStorage.removeItem(recoveryKey)
    storage.sessionStorage.removeItem(sessionKey)
    storage.localStorage.removeItem(sessionKey)
  }

  function startSession(remember = false) {
    clearSession()
    const target = remember ? storage.localStorage : storage.sessionStorage
    target.setItem(sessionKey, 'active')
  }

  async function login({ email, password, remember }, signal) {
    await wait(signal)
    if (
      email.trim().toLowerCase() !== demoEmail ||
      password !== 'Demo1234'
    )
      throw new AuthFeedback(
        'Incorrect email or password. Use the demo account.',
      )
    startSession(remember)
  }

  async function logout(signal) {
    await wait(signal)
    clearSession()
  }

  function getChallenge() {
    try {
      const data = JSON.parse(storage.sessionStorage.getItem(verificationKey))
      if (
        data?.purpose === 'recovery' &&
        Number.isFinite(data.issuedAt) &&
        Number.isFinite(data.expiresAt) &&
        typeof data.maskedEmail === 'string' &&
        typeof data.demoCode === 'string' &&
        data.demoCode.length === OTP_LENGTH &&
        /^\d+$/.test(data.demoCode)
      )
        return data
    } catch {
      // An unreadable demo challenge is equivalent to a missing one.
    }
    return null
  }

  function issue(maskedEmail) {
    const previous = getChallenge()?.demoCode
    const issuedAt = now()
    const size = 10 ** OTP_LENGTH
    const candidate = Math.floor(Math.random() * size)
    const format = (n) => String(n).padStart(OTP_LENGTH, '0')
    const demoCode =
      format(candidate) === previous
        ? format((candidate + 1) % size)
        : format(candidate)
    const challenge = {
      purpose: 'recovery',
      maskedEmail,
      demoCode,
      issuedAt,
      expiresAt: issuedAt + OTP_EXPIRY_SECONDS * 1000,
    }
    storage.sessionStorage.removeItem(recoveryKey)
    storage.sessionStorage.setItem(verificationKey, JSON.stringify(challenge))
    return challenge
  }

  async function requestPasswordReset({ email }, signal) {
    await wait(signal)
    return issue(maskEmail(email.trim()))
  }

  function requireChallenge() {
    const current = getChallenge()
    if (!current)
      throw new AuthFeedback(
        'This code was already used or is no longer available.',
      )
    return current
  }

  async function resendOtp(signal) {
    const requestedAt = now()
    await wait(signal)
    const current = requireChallenge()
    if (requestedAt < current.issuedAt + OTP_RESEND_SECONDS * 1000)
      throw new AuthFeedback('Please wait before requesting another code.')
    return issue(current.maskedEmail)
  }

  async function verifyOtp(code, signal) {
    await wait(signal)
    const current = requireChallenge()
    if (now() >= current.expiresAt)
      throw new AuthFeedback('This code has expired. Please request a new one.')
    if (current.demoCode !== code)
      throw new AuthFeedback('The verification code is incorrect.')
    storage.sessionStorage.setItem(
      recoveryKey,
      String(now() + OTP_EXPIRY_SECONDS * 1000),
    )
    storage.sessionStorage.removeItem(verificationKey)
    return current.purpose
  }

  function canReset() {
    try {
      return Number(storage.sessionStorage.getItem(recoveryKey)) > now()
    } catch {
      return false
    }
  }

  async function resetPassword(_values, signal) {
    await wait(signal)
    if (!canReset()) throw new AuthFeedback('Please verify your email again.')
    storage.sessionStorage.removeItem(recoveryKey)
  }

  return {
    login,
    logout,
    getSession,
    clearSession,
    getDisplayName: () =>
      storage.sessionStorage.getItem(nameKey)?.trim() || 'Rakib Hasan Piyas',
    getIdentity() {
      const email = storage.sessionStorage.getItem(emailKey)
      const name = storage.sessionStorage.getItem(nameKey)?.trim()
      return {
        id: email
          ? 'signup:' + email.toLowerCase()
          : name
            ? 'legacy:' + name
            : 'demo',
        name: name || 'Rakib Hasan Piyas',
        email: email || (name ? '' : demoEmail),
        verified: Boolean(email),
      }
    },
    getChallenge,
    verifyOtp,
    resendOtp,
    canReset,
    resetPassword,
    requestPasswordReset,
  }
}
