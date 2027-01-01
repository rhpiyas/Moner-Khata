import { sessionIdentity } from './sessionIdentity.js'
import { AuthFeedback, registrationError } from '../utils/authErrors.js'
import maskEmail from '../utils/maskEmail.js'

export function createEmailRegistration(getClient, pendingSignup) {
  // The SDK request can outlive a form when the user switches tabs.
  let inFlight = false

  return async function signUpWithEmail({ fullName, email, password }, signal) {
    if (inFlight) throw new AuthFeedback('Registration is already in progress.')
    let failure
    inFlight = true
    try {
      signal?.throwIfAborted()
      const issue = pendingSignup?.begin()
      const supabase = await getClient()
      signal?.throwIfAborted()
      if (!supabase) throw { code: 'missing_configuration' }

      const address = email.trim()
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { data: { full_name: fullName.trim() } },
      })
      signal?.throwIfAborted()
      if (error) throw error

      // The SDK owns any session. Never pass tokens or the user to the router.
      const userId = data?.user?.id
      if (typeof userId !== 'string' || !userId.trim())
        throw { code: 'invalid_response' }
      if (data.session === null) {
        issue?.(address)
        return { status: 'pending', maskedEmail: maskEmail(address) }
      }
      if (sessionIdentity(data.session)?.id !== userId)
        throw { code: 'invalid_response' }
      return { status: 'session' }
    } catch (error) {
      // Discard the original error, which can contain private provider details.
      failure = registrationError(error)
    } finally {
      inFlight = false
    }
    throw new AuthFeedback(failure)
  }
}
