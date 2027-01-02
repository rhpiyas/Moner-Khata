import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPage } from './demo.mjs'

const address = 'Reader+' + 'a'.repeat(44) + '@' + 'b'.repeat(58) + '.example.test'
const digits = (page) => page.locator('.otp-slots input')
const password = (page) => page.locator('[name=password]')
const confirm = (page) => page.locator('[name=confirmation]')
const start = 1710000000000

async function open(t, signupOtp = false) {
  const page = await browserPage(t, { signupOtp })
  page.setDefaultTimeout(6000)
  const context = page.context()
  await context.route('**/src/lib/supabase.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text())
      .replaceAll('import.meta.env.VITE_SUPABASE_URL', '"https://fixture.example.test"')
      .replaceAll('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY', '"sb_publishable_fixture"')
    await route.fulfill({ response, body })
  })
  const calls = []
  await context.exposeFunction('recordOperation', (name) => calls.push(name))
  await context.addInitScript((address) => {
    const w = globalThis
    const user = { id: 'reader', email: address.toLowerCase() }
    let changed = false
    const signedIn = () => w.Response.json({
      user, access_token: 'synthetic-access', refresh_token: 'synthetic-refresh',
      expires_in: 3600, token_type: 'bearer',
    })
    w.fetch = async (input, options) => {
      const url = new w.URL(input.url ?? input)
      const path = url.pathname + url.search
      if (url.origin !== 'https://fixture.example.test') throw Error('Unexpected host')
      await w.recordOperation(path)
      if (w.hold) await new Promise((resolve) => { w.release = resolve })
      const body = JSON.parse(options.body || '{}')
      const reject = (error_code, status = 400) =>
        w.Response.json({ error_code, msg: 'private diagnostic' }, { status })
      if (path === '/auth/v1/recover' && body.email === address) {
        if (w.blockResend) return reject('over_email_send_rate_limit', 429)
        return w.Response.json({})
      }
      if (path === '/auth/v1/verify' && body.type === 'recovery' && body.email === address) {
        if (body.token !== '012345') return reject('otp_expired')
        return signedIn()
      }
      if (path === '/auth/v1/token?grant_type=password' && body.email === address) {
        return changed && body.password === '  Example  '
          ? signedIn()
          : reject('invalid_credentials')
      }
      if (path === '/auth/v1/user' && options.method === 'PUT' && !body.confirmation) {
        if (body.password === 'unchanged') return reject('same_password', 422)
        if (body.password === '  Example  ') {
          changed = true
          return w.Response.json(user)
        }
      }
      if (path === '/auth/v1/logout?scope=local') {
        w.logoutRequested = true
        return w.failLogout ? reject('unexpected_failure', 500) : new w.Response(null, { status: 204 })
      }
      return reject('unexpected_failure', 500)
    }
  }, address)
  await page.clock.setFixedTime(start)
  await page.goto('/login')
  await page.getByText('Forgot password?').click()
  await page.locator('.forgot-form').waitFor()
  return { page, calls }
}

async function layout(page) {
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
  for (const [width, height] of [[1440, 900], [1280, 720], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' })
    const fits = await page.evaluate(() => {
      const root = globalThis.document.documentElement
      const controls = [...root.querySelectorAll('.auth-form button, .auth-back, .otp-slots input, .auth-notice, [role=alert]')]
      const slots = [...root.querySelectorAll('.otp-slots input')]
      return root.scrollWidth <= root.clientWidth &&
        controls.every((el) => {
          const rect = el.getBoundingClientRect()
          return rect.left >= 0 && rect.right <= root.clientWidth + 1 &&
            el.scrollWidth <= el.clientWidth + 1
        }) && new Set(slots.map((el) => el.offsetTop)).size <= 1
    })
    assert.ok(fits, page.url() + ' at ' + width)
  }
}

async function request(page) {
  await page.locator('.forgot-form').waitFor()
  const email = page.getByLabel('Email address')
  await email.fill(address)
  await email.press('Enter')
  await digits(page).first().waitFor()
  await page.getByText(/Code expires in 05:00/).waitFor()
}

async function verify(page) {
  await digits(page).first().evaluate((input) => {
    const clipboardData = new globalThis.DataTransfer()
    clipboardData.setData('text/plain', '012345')
    input.dispatchEvent(new globalThis.ClipboardEvent('paste', { clipboardData, bubbles: true }))
  })
  await digits(page).last().press('Enter')
  await password(page).waitFor()
  assert.ok(page.url().endsWith('/reset-password'))
  const clean = await page.evaluate(() =>
    !/synthetic-|012345|Example|pendingRecovery/.test(JSON.stringify([
      globalThis.localStorage, globalThis.sessionStorage, globalThis.history.state,
    ])),
  )
  assert.ok(clean)
}

async function submit(page, value) {
  await password(page).fill(value)
  await confirm(page).fill(value)
  await confirm(page).press('Enter')
}

test('SDK numeric recovery, refresh, resend, paste and reset across five widths', async (t) => {
  const { page, calls } = await open(t)
  const routes = []
  page.on('framenavigated', (frame) => routes.push(frame.url()))
  await page.getByLabel('Email address').press('Enter')
  await page.getByText('Please enter your email address.').waitFor()
  await layout(page)
  await request(page)
  await page.clock.setFixedTime(start + 30000)
  await page.reload()
  await page.getByText(/Code expires in 04:30/).waitFor()
  await page.getByText('Resend code in 00:30').waitFor()
  await digits(page).first().fill('999999')
  await digits(page).last().press('Enter')
  await page.getByText(/invalid or has expired/).waitFor()
  await layout(page)
  await page.clock.setFixedTime(start + 60000)
  await page.evaluate(() => {
    globalThis.blockResend = true
    globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange'))
  })
  await page.locator('.resend').click()
  await page.getByText(/Too many requests/).waitFor()
  await page.getByText(/Code expires in 04:00/).waitFor()
  await page.evaluate(() => { globalThis.blockResend = false })
  await page.locator('.resend').click()
  await page.getByText(/Code expires in 05:00/).waitFor()
  assert.equal(await digits(page).first().inputValue(), '')
  await verify(page)
  await page.getByLabel('Show new password', { exact: true }).click()
  assert.equal(await password(page).getAttribute('type'), 'text')
  await submit(page, 'short')
  await page.getByText(/must be at least/).waitFor()
  await password(page).fill('  Example  ')
  await confirm(page).press('Enter')
  await page.getByText('Passwords do not match.').waitFor()
  await submit(page, 'unchanged')
  await page.getByText('Please choose a different password.').waitFor()
  await layout(page)
  await submit(page, '  Example  ')
  await page.getByText(/password has been reset successfully/).waitFor()
  await layout(page)
  assert.ok(page.url().endsWith('/login'))
  assert.ok(!routes.some((url) => url.includes('/notes')))
  await page.goBack()
  await page.locator('form').waitFor()
  assert.equal(await confirm(page).count(), 0)
  assert.deepEqual(calls, ['recover', 'verify', 'recover', 'recover', 'verify',
    'user', 'user', 'logout?scope=local'].map((path) => '/auth/v1/' + path))
})

test('forged reset state, protected routes, cancellation and reset reload fail closed', async (t) => {
  const { page, calls } = await open(t)
  const go = (url) => page.evaluate((path) => {
    globalThis.history.pushState({ usr: { verified: true } }, '', path)
    globalThis.dispatchEvent(new globalThis.PopStateEvent('popstate'))
  }, url)
  await go('/reset-password')
  await page.getByText(/reset session has expired/).waitFor()
  await page.getByLabel('Email address').press('Enter')
  await page.getByText('Please enter your email address.').waitFor()
  assert.equal(await page.getByRole('alert').count(), 1)
  await request(page)
  await go('/notes')
  await page.waitForURL('**/verify-email')
  await verify(page)
  await go('/notes')
  await page.waitForURL('**/reset-password')
  await page.getByText('Back to login').click()
  await page.waitForURL('**/login')
  assert.equal(calls.at(-1), '/auth/v1/logout?scope=local')
  await page.getByText('Forgot password?').click()
  await request(page)
  await verify(page)
  await page.reload()
  await page.getByText(/reset session has expired/).waitFor()
  assert.ok(page.url().endsWith('/forgot-password'))
  assert.ok(!calls.includes('/auth/v1/user'))
})

test('failed server revocation preserves password success and removes both fields', async (t) => {
  const { page, calls } = await open(t)
  await request(page)
  await verify(page)
  await page.evaluate(() => { globalThis.failLogout = true })
  await submit(page, '  Example  ')
  await page.getByText(/password has been changed.*locally/).waitFor()
  assert.equal(await password(page).count(), 0)
  const back = page.getByRole('link', { name: 'Back to login' })
  assert.ok(await back.evaluate((link) => link.matches(':focus')))
  await back.press('Enter')
  await page.waitForURL('**/login')
  assert.equal(calls.filter((path) => path === '/auth/v1/user').length, 1)
})

test('a peer login invalidates recovery and keeps the other account signed in', async (t) => {
  const { page, calls } = await open(t)
  await request(page)
  await verify(page)
  const peer = await page.context().newPage()
  await peer.goto('/login')
  await peer.locator('form').waitFor()
  await peer.evaluate(() => {
    globalThis.localStorage.setItem('sb-fixture-auth-token', JSON.stringify({
      user: { id: 'other', email: 'other@example.test' },
      access_token: 'other-synthetic', refresh_token: 'other-refresh',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: 'bearer',
    }))
  })
  await page.waitForURL('**/notes')
  assert.equal(await confirm(page).count(), 0)
  await peer.reload()
  await peer.waitForURL('**/notes')
  assert.equal(calls.filter((path) => path.includes('/logout')).length, 1)
  assert.ok(!calls.includes('/auth/v1/user'))
})

test('keyboard resubmission cannot repeat a pending recovery operation', async (t) => {
  const { page, calls } = await open(t)
  await page.locator('.forgot-form').waitFor()
  await page.evaluate(() => { globalThis.hold = true })
  async function send(count) {
    const submit = page.locator('button[type=submit]')
    const height = (await submit.boundingBox()).height
    await submit.click()
    await page.locator('button[type=submit][aria-busy=true]').waitFor()
    await page.locator('form').evaluate((form) => form.requestSubmit())
    assert.ok(await submit.isDisabled())
    assert.equal((await submit.boundingBox()).height, height)
    await layout(page)
    await page.waitForFunction(() => !!globalThis.release)
    assert.equal(calls.length, count)
    await page.evaluate(() => {
      globalThis.release()
      delete globalThis.release
    })
  }
  await page.getByLabel('Email address').fill(address)
  await send(1)
  await digits(page).first().fill('012345')
  await send(2)
  await password(page).fill('  Example  ')
  await confirm(page).fill('  Example  ')
  await send(3)
  await page.getByText('Ending reset session').waitFor()
  await page.waitForFunction(() => !!globalThis.release)
  await page.evaluate(() => globalThis.release())
  await page.waitForURL('**/login')
  assert.equal(calls.length, 4)
})

test('recovery replaces pending signup and completes before ordinary password login', async (t) => {
  const { page, calls } = await open(t, true)
  await page.evaluate(() => {
    const issuedAt = Date.now()
    globalThis.sessionStorage.setItem('monerkhata.auth.pendingSignup', JSON.stringify({
      purpose: 'signup', email: 'signup@example.test', issuedAt, expiresAt: issuedAt + 300000,
    }))
    globalThis.localStorage.setItem('sb-fixture-auth-token-code-verifier', 'google-fixture')
  })
  await page.reload()
  await request(page)
  await page.getByText(/code to reset the password/).waitFor()
  assert.ok(await page.evaluate(() =>
    !globalThis.sessionStorage.getItem('monerkhata.auth.pendingSignup') &&
    globalThis.localStorage.getItem('sb-fixture-auth-token-code-verifier') === 'google-fixture',
  ))
  await verify(page)
  await submit(page, '  Example  ')
  await page.getByText(/password has been reset successfully/).waitFor()
  await page.getByLabel('Email address').fill(address)
  await password(page).fill('previous-fixture')
  await password(page).press('Enter')
  await page.getByText('Incorrect email or password.').waitFor()
  await password(page).fill('  Example  ')
  await password(page).press('Enter')
  await page.waitForURL('**/notes')
  await page.goto('/reset-password')
  await page.waitForURL('**/notes')
  assert.deepEqual(calls, ['recover', 'verify', 'user', 'logout?scope=local',
    'token?grant_type=password', 'token?grant_type=password'].map((path) => '/auth/v1/' + path))
})

test('changing email during verification discards a late session and signs it out once', async (t) => {
  const { page, calls } = await open(t)
  await request(page)
  await page.evaluate(() => { globalThis.hold = true })
  await digits(page).first().fill('012345')
  await digits(page).last().press('Enter')
  await page.waitForFunction(() => !!globalThis.release)
  await page.getByRole('link', { name: 'Change email' }).click()
  await page.locator('.forgot-form').waitFor()
  await page.evaluate(() => {
    globalThis.hold = false
    globalThis.release()
  })
  await page.waitForFunction(() => globalThis.logoutRequested)
  assert.ok(await page.evaluate(() =>
    !globalThis.sessionStorage.getItem('monerkhata.auth.pendingRecovery'),
  ))
  await page.getByRole('link', { name: 'Back to login' }).click()
  await page.waitForURL('**/login')
  await page.locator('[name=password]').waitFor()
  assert.deepEqual(calls, ['/auth/v1/recover', '/auth/v1/verify', '/auth/v1/logout?scope=local'])
})
