import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { env } from 'node:process'
import test from 'node:test'

// Optional tooling stays separate from the app and its dependency lockfile.
const { chromium } = createRequire(import.meta.url)('playwright')
const baseURL = env.MONERKHATA_URL ?? 'http://localhost:5173'
const laptop = { width: 1470, height: 679 }

async function openDemo(t, path, viewport = laptop) {
  const browser = await chromium.launch()
  const page = await browser.newPage({
    baseURL,
    viewport,
    reducedMotion: 'reduce',
  })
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

async function positions(page) {
  return page.evaluate(() => {
    const rect = (selector) =>
      globalThis.document.querySelector(selector).getBoundingClientRect()
    return {
      tabs: rect('.segments').top,
      journal: rect('.auth-journal').top,
      heading: rect('h1').top,
      button: rect('form [type=submit]').bottom + globalThis.scrollY,
    }
  })
}

test('short laptop keeps signup visible and stationary as errors change', async (t) => {
  const page = await openDemo(t, '/signup')
  const start = await positions(page)
  const invalid = page.locator('input[aria-invalid=true]')
  const email = page.getByLabel('Email address')
  const name = page.getByLabel('Full name')
  assert.equal(await invalid.count(), 0)
  await name.focus()
  await email.focus()
  assert.equal(await invalid.count(), 1)
  await email.blur()
  assert.equal(await invalid.count(), 2)
  await page.getByRole('button', { name: 'Create account' }).click()
  assert.equal(await invalid.count(), 4)
  assert.ok(
    await name.evaluate((input) => input === input.ownerDocument.activeElement),
  )
  assert.deepEqual(await positions(page), start)
  assert.ok(start.button <= laptop.height)
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1470, 735],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    assert.ok((await positions(page)).button <= height)
  }
  await page.setViewportSize(laptop)
  await name.fill('রাকিব হাসান')
  assert.equal(await invalid.count(), 3)
  await email.fill('reader@example.test')
  await page.getByPlaceholder('Create a password').fill('abcdefgh')
  await page.getByPlaceholder('Confirm your password').fill('abcdefgh')
  assert.equal(await invalid.count(), 0)
  assert.deepEqual(await positions(page), start)
  await page.getByText('Login', { exact: true }).click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  const login = await positions(page)
  for (const key of ['tabs', 'journal', 'heading'])
    assert.equal(login[key], start[key])
  await page.goBack()
  await page.getByRole('heading', { name: 'Create account' }).waitFor()
  assert.deepEqual(await positions(page), start)
})

test('mobile verification keeps all digits on one row and consumes recovery once', async (t) => {
  const page = await openDemo(t, '/forgot-password', {
    width: 320,
    height: 568,
  })
  await page.getByLabel('Email address').fill('reader@example.test')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.locator('summary').click()
  const code = await page.locator('details strong').innerText()
  const digits = page
    .getByRole('group', { name: 'Verification code' })
    .locator('input')
  const tops = await digits.evaluateAll((inputs) =>
    inputs.map((input) => input.offsetTop),
  )
  assert.equal(tops.length, 6)
  assert.equal(new Set(tops).size, 1)
  assert.ok(
    await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.innerWidth,
    ),
  )
  await digits.first().pressSequentially(code)
  await digits.last().press('Enter')
  await page.getByPlaceholder('Enter a new password').fill('abcdefgh')
  await page.getByPlaceholder('Confirm your new password').fill('abcdefgh')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await page.getByText('Demo reset successful.', { exact: false }).waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  assert.equal(await page.locator('.auth-notice').count(), 0)
  await page.goto('/reset-password')
  await page.waitForURL('**/forgot-password')
})
