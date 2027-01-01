import { AuthFeedback } from '../utils/authErrors.js'

// The SDK can still be writing a PKCE verifier after switching form tabs.
let busy = false
export async function exclusive(request) {
  if (busy)
    throw new AuthFeedback('A request is already in progress. Please wait.')
  busy = true
  try {
    return await request()
  } finally {
    busy = false
  }
}
