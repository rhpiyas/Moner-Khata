import assert from 'node:assert/strict'
import test from 'node:test'
import { laptop, mockSignup, openDemo } from './demo.mjs'

async function emptyFields(page, autocomplete) {
  const inputs = page.locator('form input:not([type=checkbox])')
  await inputs.first().waitFor()
  assert.deepEqual(
    await inputs.evaluateAll((fields) =>
      fields.map((field) => [
        field.value,
        field.hasAttribute('placeholder'),
        field.autocomplete,
        !!(field.labels.length || field.getAttribute('aria-label')),
      ]),
    ),
    autocomplete.map((token) => ['', false, token, true]),
  )
}

test('login starts empty and visibility preserves the password', async (t) => {
  const page = await openDemo(t, '/login')
  await emptyFields(page, ['username', 'current-password'])
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('example')
  await page.getByRole('button', { name: 'Show password' }).click()
  assert.equal(await password.getAttribute('type'), 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  assert.equal(await password.getAttribute('type'), 'password')
  assert.equal(await password.inputValue(), 'example')
})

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
  await emptyFields(page, ['name', 'email', 'new-password', 'new-password'])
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
  await page.getByLabel('Password', { exact: true }).fill('abcdefgh')
  await page.getByLabel('Confirm password', { exact: true }).fill('abcdefgh')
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
  assert.equal(await name.inputValue(), 'রাকিব হাসান')
  assert.equal(await email.inputValue(), 'reader@example.test')
  assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), '')
})

test('mobile verification keeps all digits on one row and consumes recovery once', async (t) => {
  const page = await openDemo(t, '/forgot-password', {
    width: 320,
    height: 568,
  })
  await emptyFields(page, ['email'])
  await noGoogleOption(page)
  await page.getByLabel('Email address').fill('reader@example.test')
  await page.getByRole('button', { name: 'Send code' }).click()
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(globalThis.history.state)), /reader@example/)
  await page.locator('summary').click()
  const code = await page.locator('details strong').innerText()
  const digits = page
    .getByRole('group', { name: 'Verification code' })
    .locator('input')
  await emptyFields(page, ['one-time-code', ...Array(5).fill('off')])
  await noGoogleOption(page)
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
  await page.getByLabel('New password', { exact: true }).waitFor()
  await emptyFields(page, ['new-password', 'new-password'])
  await noGoogleOption(page)
  await page.getByLabel('New password', { exact: true }).fill('abcdefgh')
  await page.getByLabel('Confirm new password', { exact: true }).fill('abcdefgh')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await page.getByText('Demo reset successful.', { exact: false }).waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  assert.equal(await page.locator('.auth-notice').count(), 0)
  await page.goto('/reset-password')
  await page.waitForURL('**/forgot-password')
})

async function noGoogleOption(page) {
  assert.equal(await page.locator('.auth-divider, .google-button').count(), 0)
}

for (const route of ['/login', '/signup']) {
  test(route + ' keeps Google sign-in separate from form submission', async (t) => {
    const page = await openDemo(t, route)
    page.setDefaultTimeout(5000)
    const signup = route === '/signup'
    const reply = Promise.withResolvers()
    if (signup) await mockSignup(page, () => reply.promise)
    const google = page.getByRole('button', {
      name: 'Continue with Google',
      exact: true,
    })
    const primary = page.locator('form [type=submit]')
    const notice = page.getByText('This sign-in option is currently unavailable.', { exact: true })
    const email = page.getByLabel('Email address')
    const password = page.getByLabel('Password', { exact: true })
    const remember = page.getByLabel('Remember me')
    const start = page.url()
    assert.equal(await google.count(), 1)
    assert.equal(await google.getAttribute('type'), 'button')
    assert.equal(await page.locator('.auth-divider').innerText(), 'or')
    await page.clock.install()
    await page.locator('form').evaluate((form) => {
      form.addEventListener('submit', () => { form.dataset.submitted = 'yes' })
    })
    await email.fill('incomplete')
    await google.click()
    await notice.waitFor()
    await google.click()
    await notice.waitFor()
    assert.equal(await notice.count(), 1)
    assert.equal(await email.inputValue(), 'incomplete')
    assert.equal(await page.locator('[aria-invalid=true]').count(), 0)
    assert.equal(await page.getByRole('alert').count(), 1)

    if (signup) {
      await page.getByLabel('Full name').fill('Demo Reader')
      await page.getByLabel('Confirm password', { exact: true }).fill('abcdefgh')
    } else {
      await remember.check()
    }
    await email.fill('demo@monerkhata.test')
    await password.fill(signup ? 'abcdefgh' : 'Demo1234')
    await google.click()
    assert.equal(await email.inputValue(), 'demo@monerkhata.test')
    assert.equal(await password.inputValue(), signup ? 'abcdefgh' : 'Demo1234')
    if (!signup) assert.ok(await remember.isChecked())

    await primary.focus()
    await page.keyboard.press('Tab')
    assert.ok(await google.evaluate((button) =>
      button.matches(':focus-visible') &&
      globalThis.getComputedStyle(button).outlineStyle !== 'none',
    ))
    for (const key of ['Enter', 'Space']) {
      await email.fill('')
      await email.fill('demo@monerkhata.test')
      await notice.waitFor({ state: 'hidden' })
      await google.focus()
      await page.keyboard.press(key)
      await notice.waitFor()
      assert.equal(page.url(), start)
      assert.equal(await page.locator('form').getAttribute('data-submitted'), null)
    }

    await (signup ? password : email).press('Enter')
    await primary.locator('.spinner').waitFor()
    assert.ok(await google.isDisabled())
    if (signup) reply.resolve({ data: { user: { id: 'reader' }, session: null } })
    await page.waitForURL(signup ? '**/verify-email' : '**/notes')
    if (signup) {
      await page.getByRole('heading', { name: 'Check your email' }).waitFor()
      assert.equal(await page.locator('[autocomplete=one-time-code]').count(), 0)
    } else {
      await page.locator('.workspace').waitFor()
    }
    await noGoogleOption(page)
  })
}

test('Google option stays aligned and reachable across viewport sizes', async (t) => {
  const page = await openDemo(t, '/login')
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    for (const tab of ['Login', 'Sign Up']) {
      await page.getByText(tab, { exact: true }).click()
      await page
        .locator(tab === 'Login' ? '.login-options' : '.signup-form')
        .waitFor()
      const button = page.locator('.google-button')
      await button.scrollIntoViewIfNeeded()
      const bounds = await button.boundingBox()
      const submit = await page.locator('form [type=submit]').boundingBox()
      const logo = button.locator('img')
      assert.equal(bounds.width, submit.width)
      assert.equal(bounds.x, submit.x)
      assert.equal(bounds.height, submit.height)
      assert.ok(bounds.y > submit.y + submit.height)
      assert.ok(bounds.y + bounds.height <= height + 1)
      assert.ok(
        await logo.evaluate(
          (img) =>
            img.naturalWidth > 0 &&
            img.width === 20 &&
            img.height === 20 &&
            !img.alt,
        ),
      )
      assert.ok(
        await button.evaluate((element) => {
          const root = element.ownerDocument.documentElement
          const text = element.ownerDocument.createRange()
          text.selectNodeContents(element.lastChild)
          return (
            root.scrollWidth <= root.clientWidth &&
            text.getClientRects().length === 1
          )
        }),
      )
      if (width >= 1024)
        assert.equal(
          await page.evaluate(
            () => globalThis.document.documentElement.scrollHeight,
          ),
          height,
        )
    }
  }
})

test('system theme changes Google colors without moving or filtering the G', async (t) => {
  const page = await openDemo(t, '/login')
  await page.evaluate(() =>
    globalThis.localStorage.setItem('monerkhata.theme', 'system'),
  )
  await page.reload()
  const button = page.locator('.google-button')
  await button.waitFor()
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
  const start = await button.boundingBox()
  const src = await button.locator('img').getAttribute('src')
  for (const [colorScheme, theme, background, color] of [
    ['dark', 'dark', 'rgb(19, 19, 20)', 'rgb(227, 227, 227)'],
    ['light', 'paper', 'rgb(255, 255, 255)', 'rgb(31, 31, 31)'],
  ]) {
    await page.emulateMedia({ colorScheme })
    await page.locator('html[data-theme=' + theme + ']').waitFor()
    assert.deepEqual(await button.boundingBox(), start)
    assert.equal(await button.locator('img').getAttribute('src'), src)
    assert.deepEqual(
      await button.evaluate((element) => {
        const style = globalThis.getComputedStyle(element)
        const logo = globalThis.getComputedStyle(element.querySelector('img'))
        return [style.backgroundColor, style.color, logo.filter]
      }),
      [background, color, 'none'],
    )
  }
})
