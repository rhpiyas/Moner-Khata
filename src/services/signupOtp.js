import { exclusive } from './exclusive.js'
import { otpCountdown } from '../utils/otpTime.js'
import { OTP_LENGTH } from '../constants/auth.js'
import { AuthFeedback, signupOtpError } from '../utils/authErrors.js'

export function createSignupOtp(auth, pending, sessions, storage) {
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
      const { remember } = record
      if (
        typeof token !== 'string' ||
        token.length !== OTP_LENGTH ||
        /\D/.test(token)
      )
        throw new AuthFeedback(`Please enter all ${OTP_LENGTH} digits.`)
      if (otpCountdown(record, Date.now()).expires === 0)
        throw new AuthFeedback(
          'This code has expired. Please request a new one.',
        )

      try {
        const isCurrent = () => !signal?.aborted && pending.read() === record
        const request = () => auth.verifyOtp({ email: record.email, token, type: 'email' })
        await sessions.completeSignIn(
          storage && typeof remember === 'boolean'
            ? () => storage.withPersistence(remember, isCurrent, request)
            : request,
          isCurrent,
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
      if (otpCountdown(record, Date.now()).cooldown)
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
      return pending.issue(record.email, record.remember)
    })
  }

  return { verifySignupOtp, resendSignupOtp }
}
