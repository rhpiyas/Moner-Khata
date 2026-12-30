import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { env } from 'node:process'

// Optional tooling stays separate from the app and its dependency lockfile.
const { chromium } = createRequire(import.meta.url)('playwright')
const baseURL = env.MONERKHATA_URL ?? 'http://localhost:5173'
export const laptop = { width: 1470, height: 679 }

export async function openDemo(t, path, viewport = laptop, hasTouch = false) {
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
  const origin = new globalThis.URL(baseURL).origin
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

// The client module is loaded lazily on the first valid registration.
export async function mockSignup(page, signUp) {
  if (signUp) await page.exposeFunction('testSignUp', signUp)
  await page.route('**/src/lib/supabase.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: signUp
        ? 'export const supabase = { auth: { signUp: globalThis.testSignUp } }'
        : 'export const supabase = null',
    }),
  )
}
