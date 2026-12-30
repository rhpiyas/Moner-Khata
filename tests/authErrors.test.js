import assert from 'node:assert/strict'
import test from 'node:test'
import { registrationError } from '../src/utils/authErrors.js'

test('registration feedback uses provider codes before status', () => {
  for (const [code, pattern] of [
    ['email_address_invalid', /valid email/],
    ['weak_password', /stronger password/],
    ['signup_disabled', /unavailable/],
    ['email_provider_disabled', /unavailable/],
    ['email_address_not_authorized', /verification instructions/],
    ['over_email_send_rate_limit', /email requests/],
    ['over_request_rate_limit', /Too many requests/],
    ['request_timeout', /timed out/],
  ]) {
    assert.match(registrationError({ code, status: 400 }), pattern)
  }
  assert.match(registrationError({ status: 429 }), /Too many requests/)
  assert.match(registrationError({ status: 0 }), /internet connection/)
})

test('unknown errors and account conflicts never echo provider details', () => {
  const message = 'Private database diagnostic'
  for (const code of ['email_exists', 'user_already_exists', 'unknown']) {
    assert.equal(registrationError({ code, message }), registrationError(null))
  }
  assert.match(
    registrationError({ status: 500, code: 'unexpected_failure', message }),
    /^Registration is temporarily unavailable\. Please try again later\.$/,
  )
})
