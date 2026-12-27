import { createMockAuth } from './mockAuthService'

const enableLocalDemo =
  import.meta.env.DEV && import.meta.env.VITE_MOCK_AUTH !== 'false'

// Production has no authentication provider yet. Never honor a demo session there.
export const authService = enableLocalDemo ? createMockAuth() : null
