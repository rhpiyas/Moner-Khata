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
      return 'Too many email requests. Please wait before trying again.'
    case 'over_request_rate_limit':
      return 'Too many requests. Please try again later.'
    case 'request_timeout':
      return 'The request timed out. Please try again later.'
  }

  if (error?.status === 429) return 'Too many requests. Please try again later.'
  if (error?.status >= 500)
    return 'Registration is temporarily unavailable. Please try again later.'
  if (error?.status === 0 || error instanceof TypeError)
    return 'Unable to connect. Check your internet connection.'
  return 'We couldn’t complete your registration. Please try again.'
}

export function oauthError(error) {
  switch (error?.code) {
    case 'access_denied':
    case 'user_cancelled':
      return 'Sign-in was cancelled. You can try again.'
    case 'missing_configuration':
    case 'provider_disabled':
    case 'oauth_provider_not_supported':
    case 'invalid_client':
    case 'redirect_uri_mismatch':
    case 'invalid_redirect_uri':
    case 'unsupported_provider':
      return 'This sign-in option is currently unavailable.'
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
    case 'pkce_code_verifier_not_found':
    case 'invalid_grant':
    case 'otp_expired':
      return 'Your sign-in request has expired. Please try again in the same browser.'
    case 'invalid_response':
    case 'validation_failed':
      return 'This sign-in link is invalid. Please start again.'
    case 'server_error':
    case 'unexpected_failure':
    case 'temporarily_unavailable':
      return 'Sign-in is temporarily unavailable. Please try again later.'
  }
  if (error?.status >= 500 || error?.status === 429)
    return 'Sign-in is temporarily unavailable. Please try again later.'
  if (error?.status === 0 || error instanceof TypeError)
    return 'Unable to connect. Check your internet connection.'
  return 'We couldn’t sign you in. Please try again.'
}
