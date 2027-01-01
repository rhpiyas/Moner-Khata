import { OTP_EXPIRY_SECONDS } from '../constants/auth.js'
import { email as validateEmail } from '../utils/authValidation.js'
import maskEmail from '../utils/maskEmail.js'

const key = 'monerkhata.auth.pendingSignup'
const retention = 30 * 60 * 1000
const lifetime = OTP_EXPIRY_SECONDS * 1000

function valid(record, now) {
  return (
    record?.purpose === 'signup' &&
    Object.keys(record).length === 4 &&
    typeof record.email === 'string' &&
    record.email === record.email.trim() &&
    !validateEmail(record.email) &&
    Number.isSafeInteger(record.issuedAt) &&
    record.issuedAt > 0 &&
    record.issuedAt <= now &&
    now < record.issuedAt + retention &&
    record.expiresAt === record.issuedAt + lifetime
  )
}

export function createPendingSignup(storage = globalThis, now = Date.now) {
  let revision = 0
  let current = null
  let presentation = null
  let timer
  const listeners = new Set()

  function update(record) {
    clearTimeout(timer)
    revision++
    current = record
    presentation = record && {
      maskedEmail: maskEmail(record.email),
      issuedAt: record.issuedAt,
      expiresAt: record.expiresAt,
    }
    if (record) {
      timer = setTimeout(clear, record.issuedAt + retention - now())
      timer.unref?.()
    }
    for (const listener of listeners) listener()
  }

  function clear() {
    try {
      storage.sessionStorage.removeItem(key)
    } catch {
      // The in-memory challenge still expires when storage is blocked.
    }
    update(null)
  }

  // An SDK sign-in or a newer attempt can invalidate even an empty record
  // before the original signUp promise settles and React unmounts the form.
  function begin() {
    clear()
    const start = revision
    return (email) => {
      if (revision !== start) throw new Error('Signup is no longer active')
      return issue(email)
    }
  }

  function issue(email) {
    const issuedAt = now()
    const record = {
      purpose: 'signup',
      email,
      issuedAt,
      expiresAt: issuedAt + lifetime,
    }
    if (!valid(record, issuedAt)) throw new Error('Invalid signup context')
    try {
      // A failed write must not restore the previous address on refresh.
      storage.sessionStorage.removeItem(key)
      storage.sessionStorage.setItem(key, JSON.stringify(record))
    } catch {
      // Keep this page usable without persistence.
    }
    update(record)
    return presentation
  }

  function read() {
    if (current && !valid(current, now())) clear()
    return current
  }

  try {
    const raw = storage.sessionStorage.getItem(key)
    if (raw !== null) {
      const record = JSON.parse(raw)
      if (valid(record, now())) update(record)
      else clear()
    }
  } catch {
    clear()
  }

  return {
    begin,
    issue,
    read,
    getSnapshot: () => presentation,
    clear,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
