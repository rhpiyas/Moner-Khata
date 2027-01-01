import { OTP_EXPIRY_SECONDS } from '../constants/auth.js'
import { email as validateEmail } from '../utils/authValidation.js'
import maskEmail from '../utils/maskEmail.js'

const key = 'monerkhata.auth.pendingSignup'
const retention = 30 * 60 * 1000
const lifetime = OTP_EXPIRY_SECONDS * 1000

function valid(record, now) {
  const start = record?.resumedAt ?? record?.issuedAt
  const fields = record && Object.keys(record).filter((key) => key !== 'remember')
  return (
    record?.purpose === 'signup' &&
    (record.remember === undefined || typeof record.remember === 'boolean') &&
    typeof record.email === 'string' &&
    record.email === record.email.trim() &&
    !validateEmail(record.email) &&
    Number.isSafeInteger(start) &&
    start > 0 &&
    start <= now &&
    now < start + retention &&
    (fields.includes('resumedAt')
      ? fields.length === 3
      : fields.length === 4 && record.expiresAt === start + lifetime)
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
      const start = record.resumedAt ?? record.issuedAt
      timer = setTimeout(clear, start + retention - now())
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

  function issue(email, remember) {
    const issuedAt = now()
    return save({
      purpose: 'signup',
      email,
      issuedAt,
      expiresAt: issuedAt + lifetime,
      ...(remember !== undefined && { remember }),
    })
  }

  // Resuming verification does not issue a code. Keep known deadlines or let Auth judge
  // an existing code until the user explicitly requests a replacement.
  function resume(email, remember) {
    const previous = read()
    if (previous?.email.toLowerCase() === email.toLowerCase()) {
      if (remember === undefined || previous.remember === remember) return presentation
      return save({ ...previous, remember })
    }
    return save({ purpose: 'signup', email, resumedAt: now(), remember })
  }

  function save(record) {
    if (!valid(record, now())) throw new Error('Invalid signup context')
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
    resume,
    read,
    getSnapshot: () => presentation,
    clear,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
