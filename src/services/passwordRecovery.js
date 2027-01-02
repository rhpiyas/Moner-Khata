import { AuthFeedback, recoveryError } from '../utils/authErrors.js'
import { email as validateEmail } from '../utils/authValidation.js'
import { otpCountdown } from '../utils/otpTime.js'
import { OTP_LENGTH } from '../constants/auth.js'
import { exclusive } from './exclusive.js'

export function createPasswordRecovery({
  auth, storage, pending, clearSignup, session,
}) {
  async function send(email, signal) {
    signal?.throwIfAborted()
    try {
      if (!auth) throw { code: 'missing_configuration' }
      const request = () => auth.resetPasswordForEmail(email)
      const { data, error } = storage
        ? await storage.withRecoveryRequest(request)
        : await request()
      if (error) throw error
      if (error !== null || !data || typeof data !== 'object' ||
          Array.isArray(data) || data.session || data.user)
        throw { code: 'invalid_response' }
    } catch (error) {
      // An account-specific refusal gets the same conditional UI as acceptance.
      // Never conceal a transport failure or a throttled request.
      const privateReply = ['user_not_found', 'user_banned', 'email_not_confirmed']
        .includes(error?.code)
      if (!privateReply || error.status === 0 || error.status === 408 ||
          error.status === 429 || error.status >= 500)
        throw new AuthFeedback(recoveryError(error, 'send'))
    }
    signal?.throwIfAborted()
  }

  function requestPasswordRecovery({ email = '' }, signal) {
    return exclusive(async () => {
      const invalid = validateEmail(email)
      if (invalid) throw new AuthFeedback(invalid)
      const address = email.trim()
      clearSignup()
      // Browser Back can reopen the form while the first code is still valid.
      const previous = pending.read()
      if (previous?.email.toLowerCase() === address.toLowerCase()) {
        if (otpCountdown(previous, Date.now()).cooldown) return pending.getSnapshot()
        return resend(previous, signal)
      }
      const issue = pending.begin()
      await send(address, signal)
      return issue(address)
    })
  }

  function current() {
    const record = pending.read()
    if (record?.purpose !== 'recovery')
      throw new AuthFeedback('Please request a new password reset code.')
    return record
  }

  async function resend(record, signal) {
    await send(record.email, signal)
    if (current() !== record)
      throw new AuthFeedback('This verification request is no longer active.')
    return pending.issue(record.email)
  }

  function resendRecoveryOtp(signal) {
    return exclusive(async () => {
      const record = current()
      if (otpCountdown(record, Date.now()).cooldown)
        throw new AuthFeedback('Please wait before requesting another code.')
      return resend(record, signal)
    })
  }

  function verifyRecoveryOtp(token, signal) {
    return exclusive(async () => {
      signal?.throwIfAborted()
      const record = current()
      if (typeof token !== 'string' || token.length !== OTP_LENGTH || /\D/.test(token))
        throw new AuthFeedback(`Please enter all ${OTP_LENGTH} digits.`)
      if (!otpCountdown(record, Date.now()).expires)
        throw new AuthFeedback('This code has expired. Please request a new one.')

      await session.verify(record.email, token, () =>
        !signal?.aborted && pending.read() === record,
      )
      pending.clear()
    })
  }

  return { requestPasswordRecovery, resendRecoveryOtp, verifyRecoveryOtp }
}
