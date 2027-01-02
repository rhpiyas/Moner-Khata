// Only locally authored or mapped messages may cross the form boundary.
export class AuthFeedback extends Error {}

export function formFeedback(error) {
  if (error instanceof AuthFeedback) return error.message
  if (error?.name === 'SecurityError' || error?.name === 'QuotaExceededError')
    return 'Please check your browser storage settings and try again.'
  return 'Something went wrong. Please try again.'
}

const rateLimit = 'Too many requests. Please try again later.'
const emailLimit = 'Too many email requests. Please wait before trying again.'
const connection = 'Unable to connect. Check your internet connection.'
const timeout = 'The request timed out.'
const checkInbox = ' Check your inbox before trying again.'

function requestError(error) {
  if (error?.code === 'over_request_rate_limit' || error?.status === 429)
    return rateLimit
  if (
    error?.code === 'request_timeout' ||
    error?.status === 408 ||
    error?.name === 'TimeoutError'
  )
    return timeout
  if (
    error?.status === 0 ||
    (error?.name === 'AuthRetryableFetchError' && !error.status)
  )
    return connection
}

export function loginError(error) {
  const reason = requestError(error)
  if (reason === rateLimit)
    return 'Too many attempts. Please wait a moment and try again.'
  if (reason === connection || error?.name === 'TypeError')
    return 'Unable to connect. Please check your internet connection and try again.'
  if (reason === timeout) return timeout + ' Please try again.'
  if (['missing_configuration', 'email_provider_disabled'].includes(error?.code))
    return 'Email login is currently unavailable.'
  if (
    ['invalid_credentials', 'user_not_found', 'user_banned'].includes(error?.code) ||
    (!error?.code && [400, 401, 403].includes(error?.status))
  )
    return 'Incorrect email or password.'
  return 'Unable to log in right now. Please try again later.'
}

export function isExpiredSession(error) {
  return (
    [
      'session_not_found',
      'session_expired',
      'refresh_token_not_found',
      'refresh_token_already_used',
      'bad_jwt',
    ].includes(error?.code) ||
    error?.name === 'AuthSessionMissingError' ||
    error?.status === 401
  )
}

export function sessionFailure(error) {
  if (isExpiredSession(error))
    return {
      status: 'error',
      message: 'Your session has expired. Please sign in again.',
    }

  const reason = requestError(error)
  if (
    reason ||
    error?.status >= 500 ||
    error?.name === 'AuthRetryableFetchError'
  )
    return {
      status: 'unavailable',
      message:
        reason || 'Sign-in is temporarily unavailable. Please try again later.',
    }
  return {
    status: 'error',
    message: 'We couldn’t restore your session. Please sign in again.',
  }
}

// Never forward provider messages, database diagnostics or account details.
export function registrationError(error) {
  switch (error?.code) {
    case 'email_address_invalid':
      return 'Please enter a valid email address.'
    case 'weak_password':
      return 'Please choose a stronger password with at least 8 characters.'
    case 'signup_disabled':
    case 'email_provider_disabled':
    case 'missing_configuration':
      return 'Email registration is currently unavailable.'
    case 'email_address_not_authorized':
      return 'We can’t send verification instructions to this address.'
    case 'over_email_send_rate_limit':
      return emailLimit
    case 'unexpected_failure':
      return 'Registration is temporarily unavailable.' + checkInbox
  }
  const reason = requestError(error)
  if (reason === rateLimit) return reason
  if (reason) return reason + checkInbox
  if (error?.status >= 500)
    return 'Registration is temporarily unavailable.' + checkInbox
  return 'We couldn’t confirm your registration.' + checkInbox
}

export function oauthError(error) {
  switch (error?.code) {
    case 'access_denied':
      return 'Sign-in was cancelled. You can try again.'
    case 'missing_configuration':
    case 'provider_disabled':
    case 'oauth_provider_not_supported':
    case 'invalid_client':
    case 'redirect_uri_mismatch':
      return 'This sign-in option is currently unavailable.'
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
    case 'pkce_code_verifier_not_found':
    case 'invalid_grant':
      return 'Your sign-in request has expired. Please try again in the same browser.'
    case 'bad_oauth_state':
    case 'bad_oauth_callback':
    case 'invalid_response':
    case 'validation_failed':
      return 'This sign-in link is invalid. Please start again.'
    case 'server_error':
    case 'unexpected_failure':
    case 'temporarily_unavailable':
      return 'Sign-in is temporarily unavailable. Please try again later.'
  }
  const reason = requestError(error)
  if (reason) return reason
  if (error?.status >= 500)
    return 'Sign-in is temporarily unavailable. Please try again later.'
  return 'We couldn’t sign you in. Please try again.'
}

export function signupOtpError(error, resend = false) {
  switch (error?.code) {
    case 'missing_signup':
      return 'Please return to Sign Up and start again.'
    case 'signup_disabled':
    case 'email_provider_disabled':
    case 'otp_disabled':
    case 'missing_configuration':
      return 'Email verification is currently unavailable.'
    case 'email_address_invalid':
    case 'email_address_not_authorized':
      return 'We can’t send a code to this address. Please check your email address.'
    case 'over_email_send_rate_limit':
      return emailLimit
    case 'invalid_response':
      if (!resend)
        return 'We couldn’t confirm your session. Refresh this page to check your sign-in.'
  }
  const reason = requestError(error)
  if (reason === rateLimit) return reason
  if (reason) return reason + (resend ? checkInbox : '')
  if (error?.status >= 500 || error?.code === 'unexpected_failure')
    return resend
      ? 'Resending is temporarily unavailable.' + checkInbox
      : 'Email verification is temporarily unavailable. Please try again later.'
  if (resend)
    return 'We couldn’t confirm the resend. Please wait and check your inbox before trying again.'
  if (
    ['otp_expired', 'invalid_credentials', 'validation_failed'].includes(
      error?.code,
    ) ||
    [400, 401, 403, 422].includes(error?.status)
  )
    return 'The verification code is invalid or has expired.'
  return 'We couldn’t verify your email. Please try again.'
}

export const resetExpired =
  'Your password reset session has expired. Please request a new code.'

export function recoveryError(error, operation) {
  const reason = requestError(error)
  if (reason === rateLimit || error?.code === 'over_email_send_rate_limit')
    return 'Too many requests. Please wait a moment and try again.'
  const offline = reason === connection || error?.name === 'TypeError'
  if (operation === 'update' && (offline || reason === timeout)) {
    const problem = offline ? connection : timeout
    return problem + ' We couldn’t confirm the change. Try logging in with the new password before retrying.'
  }
  if (offline) return connection + (operation === 'send' ? checkInbox : '')
  if (reason === timeout)
    return timeout + (operation === 'send' ? checkInbox : ' Please try again.')
  switch (error?.code) {
    case 'missing_configuration':
    case 'email_provider_disabled':
    case 'otp_disabled':
      return 'Password recovery is currently unavailable.'
    case 'email_address_invalid':
      return 'Please enter a valid email address.'
    case 'same_password':
      return 'Please choose a different password.'
    case 'weak_password':
      return 'Please choose a stronger password with at least 8 characters.'
    case 'session_expired':
      return resetExpired
  }
  if (error?.status >= 500 || error?.code === 'unexpected_failure')
    return 'Password recovery is temporarily unavailable. Please try again later.'
  if (operation === 'verify') return signupOtpError(error)
  return 'Something went wrong. Please try again.'
}
