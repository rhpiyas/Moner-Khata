import assert from 'node:assert/strict'
import test from 'node:test'
import { mockSignup, openDemo } from './demo.mjs'

async function registration(t, signUp) {
  const page = await openDemo(t, '/signup')
  page.setDefaultTimeout(5000)
  await mockSignup(page, signUp)
  return page
}

const input = (page, name) => page.locator('form input[name=' + name + ']')
const submit = (page) => page.getByRole('button', { name: 'Create account' })

test('invalid signup focuses the first error and stays off the network', async (t) => {
  let calls = 0
  const page = await registration(t, () => {
    calls++
  })
  for (const [name, invalid, valid] of [
    ['fullName', '   ', 'রাকিব হাসান'],
    ['email', 'broken@', 'reader@example.test'],
    ['password', 'abcdefg', 'abcdefgh'],
    ['confirmation', 'abcdefgh ', 'abcdefgh'],
  ]) {
    const field = input(page, name)
    await field.fill(invalid)
    await submit(page).click()
    assert.ok(
      await field.evaluate((element) => {
        const doc = element.ownerDocument
        const hint = doc.getElementById(
          element.getAttribute('aria-describedby'),
        )
        return (
          doc.activeElement === element &&
          hint?.getAttribute('role') === 'alert'
        )
      }),
    )
    await field.fill(valid)
  }
  assert.equal(calls, 0)
  assert.equal(await page.getByRole('alert').count(), 0)
})

async function fill(page) {
  await input(page, 'fullName').fill('  সারা  চৌধুরী  ')
  await input(page, 'email').fill('reader@example.test')
  await input(page, 'password').fill(' abcdef ')
  await input(page, 'confirmation').fill(' abcdef ')
}

const pending = {
  data: { user: { id: 'synthetic', identities: [] }, session: null },
}

test('slow signup locks the form and passes only a masked address to verification', async (t) => {
  const gate = Promise.withResolvers()
  const calls = []
  const page = await registration(t, (payload) => {
    calls.push(payload)
    return gate.promise
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await fill(page)
  const button = page.locator('form [type=submit]')
  await button.scrollIntoViewIfNeeded()
  const before = await button.boundingBox()
  await button.dblclick()
  await input(page, 'confirmation').press('Enter')
  await page.locator('form').evaluate((form) => form.requestSubmit())
  await button.locator('.spinner').waitFor()
  assert.ok(await button.isDisabled())
  assert.equal(await button.getAttribute('aria-busy'), 'true')
  assert.match(
    await page.locator('form > [role=status]').textContent(),
    /Creating account/,
  )
  assert.equal(
    await button
      .locator('.busy-label')
      .evaluate((label) => globalThis.getComputedStyle(label).opacity),
    '1',
  )
  assert.deepEqual(await button.boundingBox(), before)
  assert.equal(await input(page, 'email').isEditable(), false)
  gate.resolve(pending)
  await page.getByRole('heading', { name: 'Check your email' }).waitFor()
  assert.deepEqual(calls, [
    {
      email: 'reader@example.test',
      password: ' abcdef ',
      options: { data: { full_name: 'সারা  চৌধুরী' } },
    },
  ])
  assert.ok(page.url().endsWith('/verify-email'))
  assert.equal(
    await page.locator('.verification strong').innerText(),
    're***@example.test',
  )
  assert.equal(await page.locator('form, input, button, details').count(), 0)
  assert.deepEqual(await page.evaluate(() => globalThis.history.state.usr), {
    registration: { status: 'pending', maskedEmail: 're***@example.test' },
  })
  const storage = await page.evaluate(() =>
    JSON.stringify([globalThis.localStorage, globalThis.sessionStorage]),
  )
  assert.doesNotMatch(
    storage,
    /abcdef|reader@example|সারা|mock\.session|mock\.verification/,
  )
  await page.reload()
  await page.getByRole('heading', { name: 'Check your email' }).waitFor()
  assert.equal(calls.length, 1)
  await page.getByText('Back to Sign Up').click()
  for (const name of ['fullName', 'email', 'password', 'confirmation'])
    assert.equal(await input(page, name).inputValue(), '')
  await page.goto('/notes')
  await page.waitForURL('**/login')
})

test('failure stays on signup and retry needs a fresh submission', async (t) => {
  let calls = 0
  const page = await registration(t, () => {
    calls++
    if (calls === 1)
      return { error: { status: 500, message: 'private diagnostic' } }
    if (calls === 2)
      return { error: { status: 0, message: 'private diagnostic' } }
    return pending
  })
  await fill(page)
  await submit(page).click()
  await page.getByText(/temporarily unavailable/).waitFor()
  assert.ok(page.url().endsWith('/signup'))
  assert.equal(calls, 1)
  assert.ok(await submit(page).isEnabled())
  assert.equal(await input(page, 'password').inputValue(), ' abcdef ')
  await submit(page).click()
  await page.getByText(/internet connection/).waitFor()
  assert.equal(calls, 2)
  assert.doesNotMatch(
    await page.locator('body').innerText(),
    /private diagnostic/,
  )
  await input(page, 'password').press('Enter')
  await page.waitForURL('**/verify-email')
  assert.equal(calls, 3)
})

test(
  'changing tabs ignores late signup completion',
  { timeout: 15000 },
  async (t) => {
    const gate = Promise.withResolvers()
    const started = Promise.withResolvers()
    const page = await registration(t, () => {
      started.resolve()
      return gate.promise
    })
    await fill(page)
    await submit(page).click()
    await started.promise
    await page.getByText('Login', { exact: true }).click()
    await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
    gate.resolve(pending)
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(resolve),
          ),
        ),
    )
    assert.ok(page.url().endsWith('/login'))
    assert.equal(await input(page, 'password').inputValue(), '')
  },
)

test('missing configuration cannot start a demo signup', async (t) => {
  const page = await registration(t, null)
  await fill(page)
  await submit(page).click()
  await page.getByText('Email registration is currently unavailable.').waitFor()
  assert.ok(page.url().endsWith('/signup'))
  assert.ok(await submit(page).isEnabled())
  await page.goto('/verify-email')
  await page.waitForURL('**/login')
})

test('a returned session never becomes a demo login or enters history', async (t) => {
  const page = await registration(t, () => ({
    data: {
      session: { access_token: 'synthetic-marker', user: { id: 'reader' } },
      user: { id: 'reader' },
    },
  }))
  await fill(page)
  await submit(page).click()
  await page.getByRole('heading', { name: 'Registration complete' }).waitFor()
  assert.deepEqual(await page.evaluate(() => globalThis.history.state.usr), {
    registration: { status: 'session' },
  })
  await page.goto('/notes')
  await page.waitForURL('**/login')
})

test('pending signup takes precedence over an unrelated demo recovery challenge', async (t) => {
  const page = await registration(t, () => pending)
  await page.evaluate(() => {
    const issuedAt = Date.now()
    globalThis.sessionStorage.setItem(
      'monerkhata.mock.verification',
      JSON.stringify({
        purpose: 'recovery',
        maskedEmail: 'ol***@example.test',
        demoCode: '123456',
        issuedAt,
        expiresAt: issuedAt + 300000,
      }),
    )
  })
  await fill(page)
  await submit(page).click()
  await page.getByText('re***@example.test').waitFor()
  await page.reload()
  await page.getByText('re***@example.test').waitFor()
  assert.equal(await page.locator('input, button, details').count(), 0)
  assert.doesNotMatch(
    await page.locator('body').innerText(),
    /123456|resend|digit/i,
  )
})

test('mobile keyboard validation follows the edited password and preserves unrelated hints', async (t) => {
  let calls = 0
  const page = await registration(t, () => {
    calls++
    return { error: { code: 'weak_password', message: 'private-fixture' } }
  })
  await page.setViewportSize({ width: 320, height: 568 })
  const password = input(page, 'password')
  const confirm = input(page, 'confirmation')
  const email = input(page, 'email')
  await fill(page)
  await email.fill('broken@')
  await confirm.press('Tab')
  await password.fill(' Abcdef ')
  await page.getByText('Passwords do not match.').waitFor()
  await confirm.press('Enter')
  assert.ok(await email.evaluate((el) => el.ownerDocument.activeElement === el))
  assert.equal(calls, 0)
  await confirm.fill(' Abcdef ')
  assert.equal(await confirm.getAttribute('aria-invalid'), 'false')
  assert.equal(await email.getAttribute('aria-invalid'), 'true')
  await email.fill('reader+notes@example.test')
  await confirm.press('Enter')
  const form = page.getByRole('form', { name: 'Create account' })
  await form.locator('#auth-feedback').waitFor()
  assert.equal(calls, 1)
  assert.equal(await form.getAttribute('aria-describedby'), 'auth-feedback')
  assert.doesNotMatch(await form.innerText(), /private-fixture/)
  assert.ok(
    await form.evaluate((el) => {
      const root = el.ownerDocument.documentElement
      return (
        root.scrollWidth <= root.clientWidth &&
        el.querySelector('#auth-feedback').getBoundingClientRect().bottom <=
          el.querySelector('button[type=submit]').getBoundingClientRect().top
      )
    }),
  )
  await password.fill('new value')
  assert.equal(await form.locator('#auth-feedback').count(), 0)
  assert.equal(await confirm.getAttribute('aria-invalid'), 'true')
})

test('submission validates silent autofill and omits confirmation', async (t) => {
  const calls = []
  const page = await registration(t, (request) => {
    calls.push(request)
    return pending
  })
  await fill(page)
  await page.locator('form').evaluate((form) => {
    form.elements.namedItem('password').value = ' password '
    form.requestSubmit()
  })
  await page.getByText('Passwords do not match.').waitFor()
  assert.equal(calls.length, 0)
  await input(page, 'confirmation').fill(' password ')
  await submit(page).click()
  await page.waitForURL('**/verify-email')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].password, ' password ')
  assert.equal('confirmation' in calls[0], false)
})
