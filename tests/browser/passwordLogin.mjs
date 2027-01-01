import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPage } from './demo.mjs'

const email = 'reader@example.test'
const password = '  Äb C '
const invalid = { error: { code: 'invalid_credentials', message: 'private-detail' } }
const unconfirmed = { error: { code: 'email_not_confirmed' } }
const user = { id: 'reader', email }
const session = { user, access_token: 'synthetic-only' }
const success = { data: { user, session }, error: null }
const login = (page) => page.locator('form [type=submit]')
const address = (page) => page.getByLabel('Email address')
const secret = (page) => page.getByLabel('Password', { exact: true })
const verify = (page) => page.getByRole('button', { name: 'Verify email' })

async function open(t, respond, options = {}) {
  const page = await browserPage(t, { signupOtp: true, ...options })
  page.setDefaultTimeout(6000)
  await page.exposeFunction('reply', respond)
  await page.addInitScript(() => {
    const w = globalThis
    w.authFixture = {
      signInWithPassword: (data) => w.reply('login', data),
      signUp: (data) => w.reply('signup', data),
      resend: (data) => w.reply('resend', data),
      verifyOtp: (data) => w.reply('verify', data),
    }
  })
  await page.clock.setFixedTime(1710000000000)
  await page.goto('/login')
  await login(page).waitFor()
  return page
}

async function fill(page) {
  await address(page).fill(email)
  await secret(page).fill(password)
}

async function checkPrivacy(page) {
  const safe = await page.evaluate((value) => {
    const w = globalThis
    const saved = JSON.stringify([w.location.href, w.history.state, w.localStorage, w.sessionStorage])
    return !saved.includes(value) && !/synthetic-only|012345|private-detail/.test(saved)
  }, password)
  assert.ok(safe)
}

test('validation, silent autofill, duplicate submission, generic feedback and successful retry', async (t) => {
  const calls = []
  const gate = Promise.withResolvers()
  const page = await open(t, (operation, data) => {
    calls.push({ operation, data })
    return calls.length === 1 ? gate.promise : success
  })
  await login(page).click()
  assert.ok(await address(page).evaluate((el) => el.matches(':focus')))
  await address(page).fill('incomplete')
  await login(page).click()
  await page.getByText('Please enter a valid email address.').waitFor()
  await address(page).fill(email)
  await login(page).click()
  assert.ok(await secret(page).evaluate((el) => el.matches(':focus')))
  assert.equal(calls.length, 0)
  await page.locator('form').evaluate((form, value) => {
    form.elements.password.value = value
    form.requestSubmit()
    form.requestSubmit()
  }, password)
  await login(page).locator('.spinner').waitFor()
  await secret(page).press('Enter')
  assert.ok(await login(page).isDisabled())
  assert.ok(await page.locator('.google-button').isDisabled())
  assert.ok(await page.getByLabel('Remember me').isDisabled())
  assert.deepEqual(calls, [{ operation: 'login', data: { email, password } }])
  gate.resolve(invalid)
  await page.getByText('Incorrect email or password.').waitFor()
  assert.ok(await login(page).isEnabled())
  assert.equal(await address(page).inputValue(), email)
  assert.equal(await verify(page).count(), 0)
  await checkPrivacy(page)
  await secret(page).fill('corrected')
  assert.equal(await page.getByRole('alert').count(), 0)
  await secret(page).press('Enter')
  await page.waitForURL('**/notes')
  await page.getByText('Your notebook is empty').waitFor()
  assert.equal(calls.length, 2)
  await checkPrivacy(page)
})

test('unconfirmed login continues without a fabricated timer or automatic email', async (t) => {
  const calls = []
  const page = await open(t, (operation, data) => {
    calls.push({ operation, data })
    if (operation === 'login') return unconfirmed
    if (operation === 'verify') return success
    return { data: { user: null, session: null }, error: null }
  }, { viewport: { width: 390, height: 844 }, hasTouch: true })
  await fill(page)
  await login(page).tap()
  await page.getByText('Please verify your email address to continue.').waitFor()
  await verify(page).tap()
  await page.waitForURL('**/verify-email')
  await page.getByText('re***@example.test').waitFor()
  await page.reload()
  const resend = page.getByRole('button', { name: 'Resend code', exact: true })
  await resend.waitFor()
  assert.equal(await page.locator('.otp-expiry').count(), 0)
  assert.equal(calls.length, 1)
  await checkPrivacy(page)
  await resend.tap()
  await page.getByText(/Code expires in 05:00/).waitFor()
  await page.getByText(/Resend code in 01:00/).waitFor()
  await page.locator('.otp-slots input').first().fill('012345')
  await login(page).tap()
  await page.waitForURL('**/notes')
  await checkPrivacy(page)
  assert.deepEqual(calls.slice(1), [
    { operation: 'resend', data: { email, type: 'signup' } },
    { operation: 'verify', data: { email, token: '012345', type: 'email' } },
  ])
})

test('confirmation link mode and corrected inputs never offer the OTP route', async (t) => {
  const page = await open(t, () => unconfirmed, { signupOtp: false })
  await fill(page)
  await login(page).click()
  await page.getByText(/confirmation link/).waitFor()
  assert.equal(await verify(page).count(), 0)
  await address(page).fill('other@example.test')
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.goto('/notes')
  await page.waitForURL('**/login')
})

test('a delayed password response cannot overwrite Signup or trigger another action', async (t) => {
  const gate = Promise.withResolvers()
  const calls = []
  const page = await open(t, (operation) => {
    calls.push(operation)
    return gate.promise
  })
  await fill(page)
  await login(page).dblclick()
  await page.getByText('Sign Up', { exact: true }).click()
  await page.waitForURL('**/signup')
  await page.locator('.google-button').click()
  await page.getByText(/already in progress/).waitFor()
  gate.resolve(success)
  await page.getByLabel('Full name').fill('Test Reader')
  await page.locator('.google-button').click()
  await page.getByText(/option is currently unavailable/).waitFor()
  assert.ok(page.url().endsWith('/signup'))
  assert.deepEqual(calls, ['login'])
})

test('login errors and verification action fit desktop, mobile and dark themes', async (t) => {
  const page = await open(t, () => unconfirmed)
  await fill(page)
  await secret(page).press('Enter')
  await verify(page).waitFor()
  for (const [width, height] of [[1440, 900], [1280, 720], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' })
    assert.ok(await page.locator('form').evaluate((form) => {
      const doc = globalThis.document
      const controls = [...form.querySelectorAll('button:not(.icon-button)')]
      return doc.documentElement.scrollWidth <= globalThis.innerWidth &&
        form.getAttribute('aria-describedby') === form.querySelector('[role=alert]').id &&
        controls.every((button, i) => button.offsetHeight >= 44 &&
          (!i || controls[i - 1].getBoundingClientRect().bottom <= button.getBoundingClientRect().top))
    }), 'width ' + width)
  }
  await verify(page).press('Enter')
  await page.waitForURL('**/verify-email')
  await page.getByText('Change email').click()
  await page.waitForURL('**/login')
  assert.equal(await secret(page).inputValue(), '')
})
