import { OTP_LENGTH } from '../constants/auth.js'
import { AuthFeedback, signupOtpError } from '../utils/authErrors.js'

export function createSignupOtp(auth, pending, sessions, exclusive) {
  function current(signal) {
    signal?.throwIfAborted()
    const record = pending?.read()
    if (!record)
      throw new AuthFeedback(signupOtpError({ code: 'missing_signup' }))
    if (!auth)
      throw new AuthFeedback(signupOtpError({ code: 'missing_configuration' }))
    return record
  }

  function verifySignupOtp(token, signal) {
    return exclusive(async () => {
      const record = current(signal)
      if (
        typeof token !== 'string' ||
        token.length !== OTP_LENGTH ||
        /\D/.test(token)
      )
        throw new AuthFeedback(`Please enter all ${OTP_LENGTH} digits.`)
      if (Date.now() >= record.expiresAt)
        throw new AuthFeedback(
          'This code has expired. Please request a new one.',
        )

      try {
        await sessions.completeSignIn(
          () => auth.verifyOtp({ email: record.email, token, type: 'email' }),
          () => !signal?.aborted && pending.read() === record,
        )
        return { status: 'session' }
      } catch (error) {
        throw new AuthFeedback(signupOtpError(error))
      }
    })
  }

  return { verifySignupOtp }
}
