import { exclusive } from './exclusive.js'
import { OTP_LENGTH, OTP_RESEND_SECONDS } from '../constants/auth.js'
import { AuthFeedback, signupOtpError } from '../utils/authErrors.js'

export function createSignupOtp(auth, pending, sessions) {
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

  function resendSignupOtp(signal) {
    return exclusive(async () => {
      const record = current(signal)
      if (Date.now() < record.issuedAt + OTP_RESEND_SECONDS * 1000)
        throw new AuthFeedback('Please wait before requesting another code.')

      try {
        const { data, error } = await auth.resend({
          type: 'signup',
          email: record.email,
        })
        if (error) throw error
        // The email resend response has no user, session or delivery receipt.
        if (error !== null || data?.user !== null || data.session !== null)
          throw { code: 'invalid_response' }
      } catch (error) {
        throw new AuthFeedback(signupOtpError(error, true))
      }
      if (current(signal) !== record)
        throw new AuthFeedback('This verification request is no longer active.')
      return pending.issue(record.email)
    })
  }

  return { verifySignupOtp, resendSignupOtp }
}
