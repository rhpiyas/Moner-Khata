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
