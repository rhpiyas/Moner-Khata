import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPage } from './demo.mjs'

// Run the installed SDK against in-memory responses. The browser fixture also
// blocks all off-origin requests, including the synthetic project below.
async function open(t, unconfirmed = false) {
  const page = await browserPage(t, { signupOtp: true })
  const context = page.context()
  context.setDefaultTimeout(7000)
  await context.route('**/src/lib/supabase.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text())
      .replaceAll('import.meta.env.VITE_SUPABASE_URL', '"https://fixture.example.test"')
      .replaceAll('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY', '"sb_publishable_fixture"')
    await route.fulfill({ response, body })
  })
  const calls = []
  await context.exposeFunction('recordOperation', (operation) => calls.push(operation))
  await context.addInitScript((requiresCode) => {
    const w = globalThis
    const user = { id: 'reader', email: 'reader@example.test' }
    w.fetch = async (input, options) => {
      const url = new w.URL(input.url ?? input)
      if (url.origin !== 'https://fixture.example.test') throw Error('Unexpected host')
      const path = url.pathname + url.search
      await w.recordOperation(path)
      if (path === '/auth/v1/logout?scope=local')
        return new w.Response(null, { status: 204 })
      const body = JSON.parse(options.body)
      if (path === '/auth/v1/token?grant_type=password' && requiresCode)
        return w.Response.json({ error_code: 'email_not_confirmed', msg: 'fixture' }, { status: 400 })
      if (
        (path === '/auth/v1/token?grant_type=password' && body.password === '  Example  ') ||
        (path === '/auth/v1/verify' && body.type === 'email' && body.token === '012345') ||
        path === '/auth/v1/token?grant_type=refresh_token'
      ) {
        return w.Response.json({
          user, access_token: 'synthetic-access', refresh_token: 'synthetic-refresh',
          expires_in: 3600, token_type: 'bearer',
        })
      }
      throw Error('Unexpected operation')
    }
  }, unconfirmed)
  await page.goto('/login')
  await page.getByLabel('Email address').fill('reader@example.test')
  await page.getByLabel('Password', { exact: true }).fill('  Example  ')
  return { page, context, calls }
}

async function checkStorage(page, expected) {
  const stores = await page.evaluate(() => {
    const w = globalThis
    const key = 'sb-fixture-auth-token'
    return [w.sessionStorage, w.localStorage].map((storage) => ({
      session: !!storage.getItem(key),
      sensitive: /Example|012345/.test(JSON.stringify(storage)),
    }))
  })
  assert.deepEqual(stores, ['tab', 'shared'].map((name) => ({
    session: name === expected, sensitive: false,
  })))
}

for (const remember of [false, true]) {
  test('SDK password login restores, refreshes and logs out with Remember me ' + remember, async (t) => {
    const { page, context, calls } = await open(t)
    const peer = await context.newPage()
    await peer.goto('/login')
    await peer.locator('form').waitFor()
    if (remember) await page.getByLabel('Remember me').check()
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL('**/notes')
    await checkStorage(page, remember ? 'shared' : 'tab')
    await page.reload()
    await page.getByText('Your notebook is empty').waitFor()
    if (remember) await peer.waitForURL('**/notes')
    else assert.ok(peer.url().endsWith('/login'))
    await peer.goto('/notes')
    await peer.waitForURL(remember ? '**/notes' : '**/login')
    await peer.locator(remember ? '.workspace' : 'form').waitFor()
    const ok = await page.evaluate(async () => {
      const { supabase } = await import('/src/lib/supabase.js')
      const result = await supabase.auth.refreshSession()
      return !!result.data.session && !result.error
    })
    assert.ok(ok)
    await checkStorage(page, remember ? 'shared' : 'tab')
    await page.goto('/settings')
    await page.locator('main').getByText('Log out').click()
    await page.getByRole('dialog').getByText('Log out', { exact: true }).click()
    await page.waitForURL('**/login')
    await peer.waitForURL('**/login')
    await page.reload()
    await page.locator('form').waitFor()
    await checkStorage(page, null)
    assert.deepEqual(calls, [
      '/auth/v1/token?grant_type=password',
      '/auth/v1/token?grant_type=refresh_token',
      '/auth/v1/logout?scope=local',
    ])
  })
}

test('SDK unconfirmed account can use its previous code without a resend or signup', async (t) => {
  const { page, calls } = await open(t, true)
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.getByRole('button', { name: 'Verify email' }).click()
  await page.waitForURL('**/verify-email')
  await page.goto('/login')
  await page.goto('/verify-email')
  await page.locator('.otp-slots input').first().fill('012345')
  await page.getByRole('button', { name: 'Verify code' }).click()
  await page.waitForURL('**/notes')
  await checkStorage(page, 'tab')
  assert.deepEqual(calls, ['/auth/v1/token?grant_type=password', '/auth/v1/verify'])
})

test('after shared logout a new unchecked login stays in its own tab', async (t) => {
  const { page, context } = await open(t)
  await page.getByLabel('Remember me').check()
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.waitForURL('**/notes')
  const peer = await context.newPage()
  await peer.goto('/settings')
  await peer.locator('main').getByText('Log out').click()
  await peer.getByRole('dialog').getByText('Log out', { exact: true }).click()
  await peer.waitForURL('**/login')
  await page.waitForURL('**/login')
  await page.getByLabel('Email address').fill('reader@example.test')
  await page.getByLabel('Password', { exact: true }).fill('  Example  ')
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.waitForURL('**/notes')
  await checkStorage(page, 'tab')
  await peer.reload()
  await peer.locator('form').waitFor()
  await checkStorage(peer, null)
})
