import assert from 'node:assert/strict'
import { env } from 'node:process'
import test from 'node:test'
import { browserPage, mockSignup } from './demo.mjs'

const email = 'reader@example.test'
const user = { id: 'reader', email, email_confirmed_at: '2026-12-01T00:00:00Z' }
const success = {
  data: { user, session: { user, access_token: 'private-fixture' } },
  error: null,
}
const accepted = { data: { user: null, session: null }, error: null }
const start = 1710000000000
const digits = (page) => page.locator('.otp-slots input')
const values = (page) =>
  digits(page).evaluateAll((inputs) =>
    inputs.map((input) => input.value).join(''),
  )
const pending = (page) =>
  page.evaluate(() =>
    JSON.parse(
      globalThis.sessionStorage.getItem('monerkhata.auth.pendingSignup'),
    ),
  )

async function open(t, { verify, resend, mobile = false } = {}) {
  const page = await browserPage(t, {
    signupOtp: true,
    viewport: mobile ? { width: 375, height: 812 } : undefined,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(6000)
  await page.clock.setFixedTime(start)
  await mockSignup(page, () => ({
    data: { user: { id: user.id }, session: null },
    error: null,
  }))
  if (verify) await page.exposeFunction('verify', verify)
  if (resend) await page.exposeFunction('resend', resend)
  await page.addInitScript(() => {
    const w = globalThis
    const listeners = new Set()
    w.authFixture = {
      onAuthStateChange(fn) {
        listeners.add(fn)
        return {
          data: { subscription: { unsubscribe: () => listeners.delete(fn) } },
        }
      },
      async verifyOtp(input) {
        const result = await w.verify(input)
        if (result.data?.session)
          for (const fn of listeners) fn('SIGNED_IN', result.data.session)
        return result
      },
      resend: (input) => w.resend(input),
    }
  })
  await page.goto('/signup')
  // Track the countdown callback across StrictMode setup/cleanup and unmount.
  await page.evaluate(() => {
    const w = globalThis
    const doc = w.document
    const listeners = new Set()
    const scheduled = new Map()
    const add = doc.addEventListener.bind(doc)
    const remove = doc.removeEventListener.bind(doc)
    const schedule = w.setTimeout.bind(w)
    const cancel = w.clearTimeout.bind(w)
    doc.addEventListener = (type, fn, ...args) => {
      if (type === 'visibilitychange') listeners.add(fn)
      return add(type, fn, ...args)
    }
    doc.removeEventListener = (type, fn, ...args) => {
      if (type === 'visibilitychange') listeners.delete(fn)
      return remove(type, fn, ...args)
    }
    w.setTimeout = (fn, delay, ...args) => {
      const id = schedule(fn, delay, ...args)
      if (delay === 1000) scheduled.set(id, fn)
      return id
    }
    w.clearTimeout = (id) => {
      scheduled.delete(id)
      cancel(id)
    }
    w.clockState = () => [listeners.size, scheduled.size]
  })
  for (const [name, value] of Object.entries({
    fullName: 'সারা চৌধুরী',
    email,
    password: 'fixture-pass',
    confirmation: 'fixture-pass',
  }))
    await page.locator('input[name=' + name + ']').fill(value)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/verify-email')
  await page.getByText('re***@example.test').waitFor()
  assert.deepEqual(await page.evaluate(() => globalThis.clockState()), [1, 1])
  assert.equal(await digits(page).count(), 6)
  assert.equal(await page.locator('details, [placeholder]').count(), 0)
  assert.ok(await page.locator('.resend').isDisabled())
  await page.getByText(/Code expires in 05:00/).waitFor()
  await page.getByText('Resend code in 01:00').waitFor()
  assert.ok(
    await digits(page).evaluateAll(
      (inputs) =>
        new Set(inputs.map((input) => input.offsetTop)).size === 1 &&
        inputs.every((input) => input.inputMode === 'numeric') &&
        globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
    ),
  )
  if (env.OTP_REVIEW_DIR)
    await page.screenshot({
      path: env.OTP_REVIEW_DIR + (mobile ? '/mobile.png' : '/desktop.png'),
      fullPage: true,
    })
  return page
}

async function paste(page, text) {
  await digits(page)
    .first()
    .evaluate((field, value) => {
      const clipboardData = new globalThis.DataTransfer()
      clipboardData.setData('text', value)
      field.dispatchEvent(
        new globalThis.ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      )
    }, text)
}

async function advance(page, seconds, event) {
  await page.clock.setFixedTime(start + seconds * 1000)
  await page.evaluate((type) => {
    const target = type === 'pageshow' ? globalThis : globalThis.document
    target.dispatchEvent(new globalThis.Event(type))
  }, event)
}

async function checkNotes(page) {
  await page.getByText('Your notebook is empty').waitFor()
  assert.ok(page.url().endsWith('/notes'))
  assert.equal(await pending(page), null)
  assert.equal(await digits(page).count(), 0)
  assert.doesNotMatch(
    await page.evaluate(() =>
      JSON.stringify([
        globalThis.history.state,
        globalThis.sessionStorage,
        globalThis.localStorage,
      ]),
    ),
    /private-fixture|fixture-pass|012345/,
  )
}

test('signup and verification remain labelled and usable with a long address at narrow widths', async (t) => {
  const page = await browserPage(t, { signupOtp: true })
  const domain = 'a'.repeat(63) + '.example.test'
  const sizes = [[1440, 900], [1280, 720], [768, 1024], [390, 844], [320, 568]]
  await mockSignup(page, () => ({ data: { user, session: null }, error: null }))
  await page.goto('/signup')
  const signup = page.getByRole('form', { name: 'Create account' })
  await signup.waitFor()
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    assert.ok(await signup.evaluate((form) =>
      form.scrollWidth <= form.clientWidth &&
      [...form.querySelectorAll('input')].every((input) => input.labels.length),
    ))
  }
  await signup.getByLabel('Full name').fill('Local Reader')
  await signup.getByLabel('Email address').fill('reader@' + domain)
  for (const name of ['Password', 'Confirm password'])
    await signup.getByLabel(name, { exact: true }).fill('fixture-pass')
  await page.keyboard.press('Enter')
  const form = page.getByRole('form', { name: 'Verify your email' })
  await form.waitFor()
  assert.ok(await form.getByText('re***@' + domain).isVisible())
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' })
    assert.ok(await form.evaluate((node) => {
      const slots = [...node.querySelectorAll('input')]
      const [verify, resend] = node.querySelectorAll('button')
      return globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth &&
        slots.length === 6 &&
        slots.every((el) => el.offsetTop === slots[0].offsetTop && el.offsetHeight >= 44) &&
        verify.getBoundingClientRect().bottom <= resend.getBoundingClientRect().top
    }), 'layout at ' + width)
  }
  await form.getByRole('button', { name: 'Verify code' }).press('Enter')
  await form.getByRole('alert').waitFor()
  const first = form.getByRole('textbox', { name: 'Digit 1 of 6' })
  assert.ok(await first.evaluate((el) => el.matches(':focus-visible')))
  assert.equal(await first.getAttribute('aria-describedby'), 'otp-error')
  assert.equal(await first.getAttribute('autocomplete'), 'one-time-code')
})

test('signup restores elapsed time, accepts keyboard correction and enters Notes only with a session', async (t) => {
  const calls = []
  const page = await open(t, {
    verify(input) {
      calls.push(input)
      return calls.length === 1
        ? { error: { code: 'otp_expired', message: 'private' } }
        : success
    },
  })
  await advance(page, 30, 'visibilitychange')
  await page.getByText('Resend code in 00:30').waitFor()
  await page.reload()
  await page.getByText(/Code expires in 04:30/).waitFor()
  await page.getByText('Resend code in 00:30').waitFor()
  const first = digits(page).first()
  await first.pressSequentially('01')
  await digits(page).nth(2).press('Backspace')
  assert.equal(await values(page), '0')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Delete')
  await page.keyboard.press('ArrowRight')
  assert.equal(await values(page), '')
  await page.keyboard.press('Enter')
  await page.getByText(/complete 6-digit/).waitFor()
  assert.ok(await first.evaluate((el) => el.matches(':focus')))
  for (const invalid of ['1234567', '01234x', '12345'])
    await paste(page, invalid)
  assert.equal(await values(page), '')
  await paste(page, '012345')
  assert.equal(await values(page), '012345')
  assert.equal(calls.length, 0)
  assert.doesNotMatch(
    await page.evaluate(() =>
      JSON.stringify([globalThis.sessionStorage, globalThis.history.state]),
    ),
    /012345|fixture-pass/,
  )
  await digits(page).last().press('Enter')
  await page.getByText(/invalid or has expired/).waitFor()
  assert.ok(await first.evaluate((el) => el.matches(':focus')))
  assert.equal((await pending(page)).issuedAt, start)
  await first.pressSequentially('000001')
  assert.equal(await values(page), '000001')
  await page.getByRole('button', { name: 'Verify code' }).click()
  await checkNotes(page)
  assert.deepEqual(
    calls,
    ['012345', '000001'].map((token) => ({ email, token, type: 'email' })),
  )
})

test('mobile sleep, expired-code resend failure, loading and successful replacement', async (t) => {
  const gate = Promise.withResolvers()
  const calls = []
  const page = await open(t, {
    mobile: true,
    verify: () => success,
    resend(input) {
      calls.push(input)
      return calls.length === 1 ? { error: { status: 429 } } : gate.promise
    },
  })
  const resend = page.locator('.resend')
  const submit = page.locator('button[type=submit]')
  await digits(page).first().fill('000001')
  assert.equal(await values(page), '000001')
  await advance(page, 60, 'pageshow')
  await page.getByRole('button', { name: 'Resend code', exact: true }).waitFor()
  await advance(page, 315, 'visibilitychange')
  await page.getByText(/Code expires in 00:00/).waitFor()
  await page.getByText(/This code has expired/).waitFor()
  assert.ok(await submit.isDisabled())
  await resend.click()
  await page.getByText(/Too many requests/).waitFor()
  assert.equal((await pending(page)).issuedAt, start)
  assert.equal(await values(page), '000001')
  const before = await resend.boundingBox()
  await resend.click()
  await resend.locator('.spinner').waitFor()
  assert.ok(await resend.isDisabled())
  assert.ok(await submit.isDisabled())
  assert.deepEqual(await resend.boundingBox(), before)
  gate.resolve(accepted)
  await page
    .getByText('Check your email for a new verification code.')
    .waitFor()
  assert.equal(await values(page), '')
  assert.ok(
    await digits(page)
      .first()
      .evaluate((el) => el.matches(':focus')),
  )
  assert.equal((await pending(page)).issuedAt, start + 315000)
  await page.getByText('Resend code in 01:00').waitFor()
  await page.getByText(/Code expires in 05:00/).waitFor()
  assert.deepEqual(calls, Array(2).fill({ type: 'signup', email }))
  await paste(page, '012345')
  await submit.click()
  await checkNotes(page)
})

test('changing email discards an in-flight resend and leaves a blank signup form', async (t) => {
  const gate = Promise.withResolvers()
  const page = await open(t, { resend: () => gate.promise })
  await advance(page, 60, 'visibilitychange')
  await page.locator('.resend').click()
  await page.locator('.resend .spinner').waitFor()
  await page.getByText('Change email').click()
  await page.waitForURL('**/signup')
  assert.deepEqual(await page.evaluate(() => globalThis.clockState()), [0, 0])
  for (const name of ['email', 'password', 'confirmation'])
    assert.equal(
      await page.locator('input[name=' + name + ']').inputValue(),
      '',
    )
  await page.locator('input[name=fullName]').fill('Other Reader')
  await page.locator('input[name=email]').fill('other@example.test')
  for (const name of ['password', 'confirmation'])
    await page.locator('input[name=' + name + ']').fill('other-fixture')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByText(/request is already in progress/).waitFor()
  gate.resolve(accepted)
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() => resolve()),
      ),
  )
  assert.equal(await pending(page), null)
  await page.goto('/verify-email')
  await page.waitForURL('**/signup')
  await page.goto('/notes')
  await page.waitForURL('**/login')
})
