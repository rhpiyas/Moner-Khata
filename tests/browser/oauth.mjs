import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPage } from './demo.mjs'

const reader = {
  access_token: 'private-fixture',
  user: {
    id: 'reader-1',
    email: 'reader@example.test',
    user_metadata: { full_name: 'First Reader' },
  },
}

async function openAuth(t) {
  const page = await browserPage(t)
  page.setDefaultTimeout(6000)
  await page.addInitScript(() => {
    const w = globalThis
    w.sessionStorage.setItem('monerkhata.mock.session', 'active')
    const listeners = new Set()
    w.emit = (event, session) => listeners.forEach((fn) => fn(event, session))
    w.authFixture = {
      getSession: async () =>
        w.restoreResult
          ? w.restoreResult()
          : {
              data: { session: (await w.restore?.()) ?? null },
            },
      onAuthStateChange(fn) {
        listeners.add(fn)
        return {
          data: { subscription: { unsubscribe: () => listeners.delete(fn) } },
        }
      },
      signInWithOAuth: (request) => w.start(request),
      async exchangeCodeForSession(code) {
        const session = await w.exchange(code)
        if (session) w.emit('SIGNED_IN', session)
        return { data: { session } }
      },
      async signOut(options) {
        await w.logout(options)
        w.emit('SIGNED_OUT', null)
        return { error: null }
      },
    }
  })
  return page
}

for (const path of ['/login', '/signup']) {
  test(
    path +
      ' locks Google and email until redirect or retry, and recovers on Back',
    async (t) => {
      const page = await openAuth(t)
      const gate = Promise.withResolvers()
      const calls = []
      await page.exposeFunction('start', (request) => {
        calls.push(request)
        return calls.length === 1
          ? gate.promise
          : { error: { status: 0, message: 'private-fixture' } }
      })
      await page.route('**/auth/v1/authorize?*', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<p>Mock consent</p>',
        }),
      )
      await page.goto(path)
      const google = page.locator('.google-button')
      await google.waitFor()
      await page.evaluate(() =>
        globalThis.document.fonts.ready.then(() => true),
      )
      await page.getByLabel('Email address').fill('incomplete')
      await google.scrollIntoViewIfNeeded()
      const before = await google.boundingBox()
      await google.dblclick()
      await google.locator('.spinner').waitFor()
      await page.locator('form').evaluate((form) => form.requestSubmit())
      assert.ok(await google.isDisabled())
      assert.equal(await google.getAttribute('aria-busy'), 'true')
      assert.ok(await page.locator('form [type=submit]').isDisabled())
      assert.deepEqual(await google.boundingBox(), before)
      assert.equal(await page.locator('[aria-invalid=true]').count(), 0)
      const origin = new globalThis.URL(page.url()).origin
      const redirectTo = origin + '/auth/callback'
      assert.deepEqual(calls, [
        {
          provider: 'google',
          options: { redirectTo, skipBrowserRedirect: true },
        },
      ])
      const url =
        origin +
        '/auth/v1/authorize?provider=google&redirect_to=' +
        encodeURIComponent(redirectTo)
      gate.resolve({ data: { url } })
      await page.getByText('Mock consent').waitFor()
      await page.goBack()
      await google.click()
      await page.getByText(/internet connection/).waitFor()
      assert.ok(await google.isEnabled())
      assert.equal(calls.length, 2)
      assert.ok(page.url().endsWith(path))
      assert.doesNotMatch(
        await page.locator('body').innerText(),
        /private-fixture/,
      )
    },
  )
}

test('StrictMode callback survives session events, restores routes, isolates owners and logs out', async (t) => {
  const page = await openAuth(t)
  const gate = Promise.withResolvers()
  let session = null
  const codes = []
  let options
  await page.exposeFunction('restore', () => session)
  await page.exposeFunction('exchange', async (code) => {
    codes.push(code)
    await gate.promise
    session = reader
    return session
  })
  await page.exposeFunction('logout', (request) => {
    options = request
    session = null
  })
  await page.goto('/notes')
  await page.waitForURL('**/login')
  await page.goto(
    '/auth/callback?code=mock-code&next=https://outside.example.test',
  )
  await page.getByText('Signing you in…').waitFor()
  assert.ok(page.url().endsWith('/auth/callback'))
  assert.equal(await page.locator('.workspace, form').count(), 0)
  gate.resolve()
  await page.getByText('Your notebook is empty').waitFor()
  assert.deepEqual(codes, ['mock-code'])
  assert.ok(page.url().endsWith('/notes'))
  assert.doesNotMatch(
    await page.evaluate(() =>
      JSON.stringify([
        globalThis.localStorage,
        globalThis.sessionStorage,
        globalThis.history.state,
      ]),
    ),
    /mock-code|private-fixture/,
  )
  await page.reload()
  await page.getByText('Your notebook is empty').waitFor()
  for (const route of ['/login', '/signup']) {
    await page.goto(route)
    await page.waitForURL('**/notes')
  }
  await page.goto('/profile')
  assert.equal(await page.getByLabel('Full name').inputValue(), 'First Reader')
  assert.equal(
    await page.getByLabel(/Email address/).inputValue(),
    reader.user.email,
  )
  await page.goto('/notes/new')
  await page.getByLabel('Note title').fill('First account only')
  await page.locator('.tiptap').fill('Fixture note')
  await page.getByLabel('Note title').press('Control+s')
  await page.waitForURL(
    (url) =>
      url.pathname.startsWith('/notes/') && !url.pathname.endsWith('new'),
  )
  await page.goto('/notes')
  const note = page.getByText('First account only')
  await note.waitFor()
  await page.evaluate(() =>
    globalThis.emit('SIGNED_IN', {
      access_token: 'private-fixture',
      user: { id: 'reader-2' },
    }),
  )
  await page.getByText('Your notebook is empty').waitFor()
  assert.equal(await note.count(), 0)
  await page.evaluate(
    (session) => globalThis.emit('SIGNED_IN', session),
    reader,
  )
  await note.waitFor()
  for (const route of ['/favorites', '/trash', '/settings']) {
    await page.goto(route)
    await page.locator('.workspace').waitFor()
    assert.ok(page.url().endsWith(route))
  }
  assert.equal(await page.getByText('Change password').count(), 0)
  await page.locator('main').getByText('Log out').click()
  await page.getByRole('dialog').getByText('Log out', { exact: true }).click()
  await page.waitForURL('**/login')
  assert.deepEqual(options, { scope: 'local' })
  await page.goBack()
  await page.waitForURL('**/login')
  assert.equal(await page.locator('.workspace').count(), 0)
})

test('mobile dark callback handles denial, direct refresh and retry without any exchange', async (t) => {
  const page = await openAuth(t)
  let calls = 0
  await page.exposeFunction('exchange', () => {
    calls++
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() =>
    globalThis.localStorage.setItem('monerkhata.theme', 'dark'),
  )
  await page.goto(
    '/auth/callback?code=fixture#error=access_denied&error_description=private-fixture',
  )
  await page.getByText(/Sign-in was cancelled/).waitFor()
  assert.ok(page.url().endsWith('/auth/callback'))
  assert.doesNotMatch(await page.locator('body').innerText(), /private-fixture/)
  assert.ok(
    await page
      .locator('html[data-theme=dark]')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  )
  await page.reload()
  await page.getByText(/link is invalid/).waitFor()
  await page.getByRole('link', { name: 'Back to Login' }).click()
  await page.locator('.google-button').waitFor()
  assert.equal(calls, 0)
})

test('a cached page checks the SDK again before exposing a signed-out workspace', async (t) => {
  const page = await openAuth(t)
  const initial = Promise.withResolvers()
  let restored = false
  await page.exposeFunction('restore', () =>
    restored ? null : initial.promise,
  )
  await page.goto('/notes')
  await page.locator('.placeholders').first().waitFor()
  assert.ok(page.url().endsWith('/notes'))
  assert.equal(await page.locator('form, .workspace').count(), 0)
  initial.resolve(reader)
  await page.getByText('Your notebook is empty').waitFor()
  restored = true
  await page.evaluate(() =>
    globalThis.dispatchEvent(
      new globalThis.PageTransitionEvent('pageshow', { persisted: true }),
    ),
  )
  await page.waitForURL('**/login')
  assert.equal(await page.locator('.workspace').count(), 0)
})

test('all protected deep links reject a stale demo flag, including individual notes', async (t) => {
  const page = await openAuth(t)
  for (const path of [
    '/notes',
    '/favorites',
    '/trash',
    '/settings',
    '/profile',
    '/notes/fixture',
  ]) {
    await page.goto(path)
    await page.waitForURL('**/login')
    await page.locator('.login-options').waitFor()
    assert.equal(await page.locator('.workspace').count(), 0)
  }
})

test('temporary restore errors allow retry on the same route and revoked sessions return to login', async (t) => {
  const page = await openAuth(t)
  let reads = 0
  await page.exposeFunction('restoreResult', () => {
    reads++
    if (reads === 1) return { error: { status: 0, message: 'private-fixture' } }
    if (reads === 2) return { data: { session: reader } }
    return {
      error: { code: 'refresh_token_already_used', message: 'private-fixture' },
    }
  })
  await page.goto('/favorites')
  await page.getByText(/internet connection/).waitFor()
  assert.equal(await page.locator('.workspace').count(), 0)
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('No favorite notes yet').waitFor()
  assert.ok(page.url().endsWith('/favorites'))
  await page.reload()
  await page.waitForURL('**/login')
  await page.getByText(/session has expired/).waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(), /private-fixture/)
  assert.equal(reads, 3)
})

test('changing accounts resets preferences and cross-tab sign-out preserves saved values', async (t) => {
  const page = await openAuth(t)
  await page.exposeFunction('restore', () => reader)
  await page.goto('/settings')
  const autoSave = page.getByRole('switch')
  await autoSave.uncheck()
  await page.locator('.appearance label').filter({ hasText: 'Dark' }).click()
  await page.locator('html[data-theme=dark]').waitFor()
  await page.evaluate(() =>
    globalThis.emit('SIGNED_IN', {
      access_token: 'fixture',
      user: { id: 'reader-2' },
    }),
  )
  await page.locator('html[data-theme=paper]').waitFor()
  assert.ok(await autoSave.isChecked())
  await page.evaluate((data) => globalThis.emit('SIGNED_IN', data), reader)
  await page.locator('html[data-theme=dark]').waitFor()
  assert.equal(await autoSave.isChecked(), false)
  await page.evaluate(() => globalThis.emit('SIGNED_OUT', null))
  await page.waitForURL('**/login')
  assert.equal(await page.locator('.workspace').count(), 0)
  assert.equal(
    await page.evaluate(() =>
      globalThis.localStorage.getItem(
        'monerkhata.user.reader-1.monerkhata.autoSave',
      ),
    ),
    'false',
  )
})

test('an offline Google click stays local and a late start cannot redirect a different form', async (t) => {
  const page = await openAuth(t)
  const gate = Promise.withResolvers()
  let calls = 0
  await page.exposeFunction('start', () => {
    calls++
    return gate.promise
  })
  await page.goto('/signup')
  const google = page.locator('.google-button')
  await google.waitFor()
  await page.evaluate(() =>
    Object.defineProperty(globalThis.navigator, 'onLine', {
      configurable: true,
      value: false,
    }),
  )
  await google.click()
  await page.getByText(/internet connection/).waitFor()
  assert.equal(calls, 0)
  assert.ok(await google.isEnabled())
  await page.evaluate(() => delete globalThis.navigator.onLine)
  await google.click()
  await google.locator('.spinner').waitFor()
  await page.getByText('Login', { exact: true }).click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await google.click()
  await page.getByText(/already in progress/).waitFor()
  const origin = new globalThis.URL(page.url()).origin
  gate.resolve({
    data: {
      url:
        origin +
        '/auth/v1/authorize?provider=google&redirect_to=' +
        encodeURIComponent(origin + '/auth/callback'),
    },
  })
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve),
        ),
      ),
  )
  assert.ok(page.url().endsWith('/login'))
  assert.equal(calls, 1)
})

test('profile follows live account metadata until a local edit takes precedence', async (t) => {
  const page = await openAuth(t)
  await page.exposeFunction('restore', () => reader)
  await page.goto('/profile')
  const field = page.getByLabel('Full name')
  const save = page.getByRole('button', { name: 'Save changes' })
  const update = (name) =>
    page.evaluate(
      ({ session, name }) => {
        session.user.user_metadata.full_name = name
        globalThis.emit('USER_UPDATED', session)
      },
      { session: reader, name },
    )

  assert.equal(await field.inputValue(), 'First Reader')
  await update('New Reader')
  assert.equal(await field.inputValue(), 'New Reader')
  assert.ok(await save.isDisabled())
  await field.fill('My local name')
  await update('Latest Reader')
  assert.equal(await field.inputValue(), 'My local name')
  await save.click()
  await page.getByRole('heading', { name: 'My local name' }).waitFor()
  await update('Changed again')
  assert.equal(await field.inputValue(), 'My local name')
  await page.reload()
  assert.equal(await field.inputValue(), 'My local name')
})
