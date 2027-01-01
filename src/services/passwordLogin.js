import { AuthFeedback, loginError } from '../utils/authErrors.js'
import { email as validateEmail, loginPassword } from '../utils/authValidation.js'
import { exclusive } from './exclusive.js'

export function createPasswordLogin(auth, sessions, storage) {
  return function login({ email = '', password = '', remember = false }, signal) {
    return exclusive(async () => {
      signal?.throwIfAborted()
      const invalid = validateEmail(email) || loginPassword(password)
      if (invalid) throw new AuthFeedback(invalid)

      const before = sessions.getSnapshot()
      const current = () => !signal?.aborted && sessions.getSnapshot() === before
      try {
        if (!auth) throw { code: 'missing_configuration' }
        await sessions.completeSignIn(async () => {
          const request = () => auth.signInWithPassword({
            email: email.trim(),
            password,
          })
          const result = storage
            ? await storage.withPersistence(remember, current, request)
            : await request()
          if (!result?.error && !result?.data?.user?.id)
            throw { code: 'invalid_response' }
          return result
        }, current)
        return { status: 'session' }
      } catch (error) {
        if (error?.code === 'email_not_confirmed' && current())
          return { status: 'unconfirmed' }
        throw new AuthFeedback(loginError(error))
      }
    })
  }
}
