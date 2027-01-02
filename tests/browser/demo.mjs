import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { env } from 'node:process'
import { URL } from 'node:url'

// Optional tooling stays separate from the app and its dependency lockfile.
const { chromium } = createRequire(import.meta.url)('playwright')
const baseURL = env.MONERKHATA_URL ?? 'http://localhost:5173'
const otpMode = readFileSync(
  new URL('../../src/lib/signupOtpMode.js', import.meta.url),
  'utf8',
)
export const laptop = { width: 1470, height: 679 }

export async function browserPage(
  t,
  { viewport = laptop, hasTouch = false, demo = false, signupOtp = false } = {},
) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    baseURL,
    viewport,
    hasTouch,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  const errors = []
  context.on('weberror', (event) => errors.push(event.error().message))
  // Fail closed even if a test forgets to stub the real registration client.
  const origin = new URL(baseURL).origin
  await context.route(
    (url) => url.protocol.startsWith('http') && url.origin !== origin,
    (route) => {
      errors.push('Unexpected external request')
      return route.abort()
    },
  )
  context.on('response', (response) => {
    if (response.status() >= 400)
      errors.push('Unexpected response ' + response.status())
  })
  context.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      errors.push(message.text())
  })
  t.after(async () => {
    await browser.close()
    assert.deepEqual(errors, [])
  })
  // Install the fixture modules before the first import, including session restoration.
  await context.route('**/src/lib/demoMode.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export const demoEnabled = ' + demo,
    }),
  )
  await context.route('**/src/lib/signupOtpMode.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      // Supply Vite-style strings to the actual flag check, including "false".
      body: `import.meta.env = { VITE_SIGNUP_OTP_ENABLED: "${signupOtp}" }\n${otpMode}`,
    }),
  )
  await context.route('**/src/lib/supabase.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export const supabaseUrl = globalThis.location.origin
      export const createRecoveryAuth = () => undefined; export const authStorage = undefined
      const auth = {
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signUp: request => globalThis.testSignUp(request),
        signInWithOAuth: async () => ({ error: { code: 'provider_disabled' } }),
        ...globalThis.authFixture,
      }
      export const supabase = { auth }`,
    }),
  )
  return page
}

export async function openDemo(t, path, viewport = laptop, hasTouch = false) {
  const page = await browserPage(t, { viewport, hasTouch, demo: true })
  await page.goto(path)
  await page.locator('form').waitFor()
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
  await page
    .locator('main')
    .evaluate((main) =>
      Promise.all(main.getAnimations().map((animation) => animation.finished)),
    )
  return page
}

export async function mockSignup(page, signUp) {
  if (signUp) return page.exposeFunction('testSignUp', signUp)
  await page.route('**/src/lib/supabase.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export const supabaseUrl = ""; export const supabase = null; export const createRecoveryAuth = () => undefined; export const authStorage = undefined',
    }),
  )
  await page.reload()
  await page.locator('form').waitFor()
}
