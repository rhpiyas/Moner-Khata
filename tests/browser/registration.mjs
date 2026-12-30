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
