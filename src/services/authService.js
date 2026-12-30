import { demoEnabled } from '../lib/demoMode'
import { supabase } from '../lib/supabase'
import { createEmailRegistration } from './emailRegistration'
import { createMockAuth } from './mockAuthService'
import { createSessionStore } from './sessionStore'

export const authService = demoEnabled ? createMockAuth() : null
export const sessions = createSessionStore(supabase?.auth, authService)
export const signUpWithEmail = createEmailRegistration(() => supabase)
