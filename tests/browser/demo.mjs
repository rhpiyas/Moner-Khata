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
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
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
