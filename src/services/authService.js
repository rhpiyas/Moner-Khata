import { createEmailRegistration } from './emailRegistration'
import { createMockAuth } from './mockAuthService'

const enableLocalDemo =
  import.meta.env.DEV && import.meta.env.VITE_MOCK_AUTH !== 'false'

// Load the existing client on demand, independently of the development demo.
export const signUpWithEmail = createEmailRegistration(async () => {
  const { supabase } = await import('../lib/supabase')
  return supabase
})

export const authService = enableLocalDemo ? createMockAuth() : null
