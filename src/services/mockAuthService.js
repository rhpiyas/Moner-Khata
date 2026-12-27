import { MOCK_DELAY_MS } from '../constants/auth.js'

const sessionKey = 'monerkhata.mock.session'

export function createMockAuth({
  storage = globalThis,
  delay = MOCK_DELAY_MS,
} = {}) {
  async function wait(signal) {
    await new Promise((resolve) => setTimeout(resolve, delay))
    signal?.throwIfAborted()
  }

  function getSession() {
    try {
      return (
        storage.sessionStorage.getItem(sessionKey) === 'active' ||
        storage.localStorage.getItem(sessionKey) === 'active'
      )
    } catch {
      return false
    }
  }

  function clearSession() {
    storage.sessionStorage.removeItem(sessionKey)
    storage.localStorage.removeItem(sessionKey)
  }

  function startSession(remember = false) {
    clearSession()
    const target = remember ? storage.localStorage : storage.sessionStorage
    target.setItem(sessionKey, 'active')
  }

  async function login({ email, password, remember }, signal) {
    await wait(signal)
    if (
      email.trim().toLowerCase() !== 'demo@monerkhata.test' ||
      password !== 'Demo1234'
    )
      throw new Error('Incorrect email or password. Use the demo account.')
    startSession(remember)
  }

  async function logout(signal) {
    await wait(signal)
    clearSession()
  }

  return { getSession, login, logout }
}
