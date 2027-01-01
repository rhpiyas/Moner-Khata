import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AuthFeedback,
  formFeedback,
  loginError,
  registrationError,
  oauthError,
  sessionFailure,
} from '../src/utils/authErrors.js'

test('login feedback conceals account and provider details and permits retry', () => {
  for (const code of ['invalid_credentials', 'user_not_found', 'user_banned'])
    assert.equal(loginError({ code, message: 'private' }), 'Incorrect email or password.')
  for (const [error, expected] of [
    [{ status: 400 }, /Incorrect/],
    [{ status: 429 }, /Too many attempts/],
    [{ code: 'over_request_rate_limit' }, /Too many attempts/],
    [{ status: 503 }, /try again later/],
    [{ name: 'TimeoutError' }, /timed out/],
    [{ name: 'AuthRetryableFetchError', status: 0 }, /internet connection/],
    [{ code: 'email_provider_disabled' }, /unavailable/],
    [{ code: 'missing_configuration' }, /unavailable/],
    [{ code: 'invalid_response' }, /try again later/],
    [{}, /try again later/],
  ]) {
    const message = loginError({ ...error, message: 'private' })
    assert.match(message, expected)
    assert.doesNotMatch(message, /private/)
  }
})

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
    /^Registration is temporarily unavailable\. Check your inbox before trying again\.$/,
  )
})

test('only structured transport failures trigger network guidance', () => {
  for (const map of [registrationError, oauthError]) {
    assert.doesNotMatch(map(new TypeError('private')), /connection|private/)
    assert.match(
      map({ name: 'AuthRetryableFetchError', status: 0 }),
      /connection/,
    )
    assert.match(map({ status: 503 }), /temporarily/)
    assert.match(map({ status: 429 }), /Too many/)
    assert.match(map({ status: 408 }), /timed out/)
    assert.match(map({ code: 'request_timeout' }), /timed out/)
  }
  assert.match(registrationError({ status: 0 }), /inbox/)
  assert.match(oauthError({ code: 'bad_oauth_callback' }), /invalid/)
  assert.match(oauthError({ code: 'bad_code_verifier' }), /expired/)
  assert.match(oauthError({ code: 'redirect_uri_mismatch' }), /unavailable/)
})

test('session feedback distinguishes revoked sessions from temporary failures', () => {
  for (const code of [
    'session_expired',
    'session_not_found',
    'refresh_token_not_found',
    'refresh_token_already_used',
    'bad_jwt',
  ]) {
    const result = sessionFailure({ code, message: 'private' })
    assert.equal(result.status, 'error')
    assert.match(result.message, /expired/)
  }
  for (const status of [0, 408, 429, 503]) {
    const result = sessionFailure({ status, message: 'private' })
    assert.equal(result.status, 'unavailable')
    assert.doesNotMatch(result.message, /expired|private/)
  }
})

test('the form renders only app-authored errors, including after unexpected throws', () => {
  assert.equal(formFeedback(new AuthFeedback('Please retry.')), 'Please retry.')
  for (const error of [
    null,
    'private',
    Error('private'),
    { message: 'private', name: 'SecurityError' },
  ])
    assert.doesNotMatch(formFeedback(error), /private/)
})
