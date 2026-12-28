import {
  MOCK_DELAY_MS,
  OTP_LENGTH,
  OTP_EXPIRY_SECONDS,
  OTP_RESEND_SECONDS,
} from '../constants/auth.js'

const verificationKey = 'monerkhata.mock.verification'
const recoveryKey = 'monerkhata.mock.recovery'

const emailKey = 'monerkhata.mock.email'
const nameKey = 'monerkhata.mock.displayName'
const sessionKey = 'monerkhata.mock.session'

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
      email.trim().toLowerCase() !== 'demo@monerkhata.test' ||
      password !== 'Demo1234'
    )
      throw new Error('Incorrect email or password. Use the demo account.')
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
        ['signup', 'recovery'].includes(data?.purpose) &&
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

  function issue(purpose, maskedEmail, fullName = null, email) {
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
      purpose,
      maskedEmail,
      email,
      demoCode,
      fullName,
      issuedAt,
      expiresAt: issuedAt + OTP_EXPIRY_SECONDS * 1000,
    }
    storage.sessionStorage.removeItem(recoveryKey)
    storage.sessionStorage.setItem(verificationKey, JSON.stringify(challenge))
    return challenge
  }

  async function begin(purpose, { email, fullName }, signal) {
    await wait(signal)
    const [local, domain] = email.trim().split('@')
    const prefix = [...local].slice(
      0,
      Math.min(2, Math.max(0, [...local].length - 1)),
    )
    return issue(
      purpose,
      prefix.join('') + '***@' + domain,
      fullName,
      purpose === 'signup' ? email.trim() : undefined,
    )
  }

  function requireChallenge() {
    const current = getChallenge()
    if (!current)
      throw new Error('This code was already used or is no longer available.')
    return current
  }

  async function resendOtp(signal) {
    const requestedAt = now()
    await wait(signal)
    const current = requireChallenge()
    if (requestedAt < current.issuedAt + OTP_RESEND_SECONDS * 1000)
      throw new Error('Please wait before requesting another code.')
    return issue(
      current.purpose,
      current.maskedEmail,
      current.fullName,
      current.email,
    )
  }

  async function verifyOtp(code, signal) {
    await wait(signal)
    const current = requireChallenge()
    if (now() >= current.expiresAt)
      throw new Error('This code has expired. Please request a new one.')
    if (current.demoCode !== code)
      throw new Error('The verification code is incorrect.')
    if (current.purpose === 'signup') {
      startSession()
      if (current.email) storage.sessionStorage.setItem(emailKey, current.email)
      if (current.fullName)
        storage.sessionStorage.setItem(nameKey, current.fullName)
    } else {
      storage.sessionStorage.setItem(
        recoveryKey,
        String(now() + OTP_EXPIRY_SECONDS * 1000),
      )
      storage.sessionStorage.removeItem(verificationKey)
    }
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
    if (!canReset()) throw new Error('Please verify your email again.')
    storage.sessionStorage.removeItem(recoveryKey)
  }

  return {
    login,
    logout,
    getSession,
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
        email: email || (name ? '' : 'demo@monerkhata.test'),
        verified: Boolean(email),
      }
    },
    getChallenge,
    verifyOtp,
    resendOtp,
    canReset,
    resetPassword,
    signup: (values, signal) => begin('signup', values, signal),
    requestPasswordReset: (values, signal) => begin('recovery', values, signal),
  }
}
