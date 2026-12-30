import { AuthFeedback, oauthError } from '../utils/authErrors.js'

export const callbackPath = '/auth/callback'

export async function startGoogle(
  { auth, supabaseUrl },
  signal,
  location = window.location,
) {
  let failure
  try {
    if (!auth) throw { code: 'missing_configuration' }
    const redirectTo = location.origin + callbackPath
    const { data, error } = await auth.signInWithOAuth({
      provider: 'google',
      // Let the SDK generate and store the verifier. Navigate only if the
      // initiating form is still mounted when the challenge is ready.
      options: { redirectTo, skipBrowserRedirect: true },
    })
    if (error) throw error
    let url
    try {
      url = new URL(data?.url)
    } catch {
      throw { code: 'invalid_response' }
    }
    if (
      url.hash ||
      url.username ||
      url.password ||
      url.origin !== new URL(supabaseUrl).origin ||
      url.pathname !== '/auth/v1/authorize' ||
      url.searchParams.getAll('redirect_to').length !== 1 ||
      url.searchParams.getAll('provider').length !== 1 ||
      url.searchParams.get('provider') !== 'google' ||
      url.searchParams.get('redirect_to') !== redirectTo
    )
      throw { code: 'invalid_response' }
    if (!signal.aborted) location.assign(url.href)
    return
  } catch (error) {
    failure = oauthError(error)
  }
  throw new AuthFeedback(failure)
}
