import { createEmailRegistration } from './emailRegistration'
import { createMockAuth } from './mockAuthService'

import { demoEnabled } from '../lib/demoMode'

// Load the existing client on demand, independently of the development demo.
export const signUpWithEmail = createEmailRegistration(async () => {
  const { supabase } = await import('../lib/supabase')
  return supabase
})

export const authService = demoEnabled ? createMockAuth() : null
