import { oauthError } from '../utils/authErrors.js'
import { callbackPath } from './googleAuth.js'

function readCallback(location, history) {
  if (location.pathname.toLowerCase().replace(/\/+$/, '') !== callbackPath)
    return { error: 'invalid_response' }

  const query = new URLSearchParams(location.search)
  const fragment = new URLSearchParams(location.hash.slice(1))
  history.replaceState(history.state, '', callbackPath)

  for (const params of [query, fragment]) {
    if (
      params.has('error') ||
      params.has('error_code') ||
      params.has('error_description')
    )
      return {
        error:
          params.get('error_code') || params.get('error') || 'invalid_response',
      }
  }
  // Email confirmation and recovery must use separate routes.
  const codes = query.getAll('code')
  if (
    fragment.size ||
    codes.length !== 1 ||
    !codes[0] ||
    /[\s\p{Cc}\p{Cf}]/u.test(codes[0]) ||
    [
      'type',
      'token',
      'token_hash',
      'access_token',
      'refresh_token',
      'provider_token',
      'provider_refresh_token',
      'id_token',
      'code_verifier',
    ].some((key) => query.has(key))
  )
    return { error: 'invalid_response' }
  return { code: codes[0] }
}

// Capture once before the router starts. Remounts share the same result,
// including a failed exchange. A full reload sees only the cleaned URL.
export function captureCallback(location, history) {
  let { code, error } = readCallback(location, history)
  let attempt
  async function finish(exchange) {
    try {
      if (error) throw { code: error }
      await exchange(code)
      return null
    } catch (failure) {
      return oauthError(failure)
    } finally {
      code = undefined
    }
  }
  return (exchange) =>
    (attempt ??= Promise.resolve().then(() => finish(exchange)))
}
