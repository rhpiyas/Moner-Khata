import test from 'node:test'
import assert from 'node:assert/strict'
import { openDemo } from './demo.mjs'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const dialog = (p) => p.locator('dialog.panel[open]')
const click = (p, name) => btn(p, name).click()
const nav = (p, name) =>
  p.locator('aside a:visible:not(.wordmark)[href="/' + name + '"]').click()
const read = (p, key) =>
  p.evaluate((key) => globalThis.localStorage.getItem('monerkhata.' + key), key)
async function start(t, path = 'settings') {
  const p = await openDemo(t, '/login')
  p.setDefaultTimeout(5500)
  await p.fill('[name=email]', 'demo@monerkhata.test')
  await p.fill('[name=password]', 'Demo1234')
  await p.click('form .primary')
  await nav(p, path)
  return p
}
test('manual Save, shortcuts, back, discard and guarded logout preserve the right version', async (t) => {
  const p = await start(t)
  await p.getByRole('switch').click()
  await nav(p, 'notes')
  await p.locator('.create-note').click()
  const title = p.getByLabel('Note title')
  const body = p.locator('.tiptap')
  await title.fill('First')
  await body.fill('জার্নাল test')
  await p.clock.install()
  await p.clock.fastForward(6500)
  await p.getByText('Unsaved changes').waitFor()
  assert.ok(p.url().endsWith('/new'))
  await click(p, 'Save')
  await p.waitForURL((url) => !url.href.endsWith('/new'))
  assert.ok(await btn(p, 'Save').isDisabled())
  const path = p.url(),
    key = 'note.v1.' + path.split('/').pop()
  await p.reload()
  await body.waitFor()
  assert.equal(await body.innerText(), 'জার্নাল test')
  for (const combo of ['Meta+s', 'Control+s']) {
    await title.fill(combo)
    await title.press(combo)
    assert.equal(JSON.parse(await read(p, key)).title, combo)
  }
  await title.fill('discard me')
  await p.evaluate(() => globalThis.history.back())
  await click(p, 'Keep editing')
  assert.equal(await title.inputValue(), 'discard me')
  await nav(p, 'settings')
  await click(p, 'Discard changes')
  await p.waitForURL('**/settings')
  await p.goto(path)
  assert.equal(await title.inputValue(), 'Control+s')
  await title.fill('last saved')
  await p.locator('aside .menu-trigger').click()
  await click(p, 'Log out')
  await click(dialog(p), 'Log out')
  await click(p, 'Save and leave')
  await p.waitForURL('**/login')
  assert.equal(JSON.parse(await read(p, key)).title, 'last saved')
  assert.equal(await read(p, 'autoSave'), 'false')
  await p.goto('/settings')
  await p.waitForURL('**/login')
})
test('Paper fallback, live System resolution, explicit overrides and shared layout', async (t) => {
  const p = await start(t)
  const theme = (value) => p.locator('html[data-theme=' + value + ']').waitFor()
  const select = (label) =>
    p.locator('.appearance label').filter({ hasText: label }).click()
  await p.evaluate(() =>
    globalThis.localStorage.setItem('monerkhata.theme', 'invalid'),
  )
  await p.reload()
  await theme('paper')
  await select('System')
  for (const colorScheme of ['dark', 'light']) {
    await p.emulateMedia({ colorScheme })
    await theme(colorScheme === 'dark' ? 'dark' : 'paper')
    assert.ok(await p.getByRole('radio', { name: 'System' }).isChecked())
  }
  await select('Dark')
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.emulateMedia({ colorScheme: 'light' })
  await theme('dark')
  await p.locator('.segments label').last().click()
  for (const scope of ['notes', 'favorites', 'trash', 'notes']) {
    await nav(p, scope)
    await p.waitForURL('**/' + scope)
    assert.ok(await p.locator('input[value=list]').isChecked())
  }
  await p.locator('.segments label').first().click()
  await nav(p, 'settings')
  await p.reload()
  await theme('dark')
  assert.ok(await p.locator('input[value=grid]').isChecked())
  await select('Paper')
  await theme('paper')
})
test('account simulations leave local storage and login intact', async (t) => {
  const p = await start(t)
  const snapshot = () =>
    p.evaluate(() => JSON.stringify(globalThis.localStorage))
  const before = await snapshot()
  await click(p, 'Change password')
  await click(p, 'Update password')
  await dialog(p).getByRole('alert').first().waitFor()
  await click(p, 'Show current password')
  await click(p, 'Hide current password')
  await click(p, 'Cancel')
  await click(p, 'Change password')
  for (const [name, value] of [
    ['current', 'DummyTest1'],
    ['password', 'DummyTest2'],
    ['confirm', 'DummyTest3'],
  ])
    await p.fill('[name=' + name + ']', value)
  await click(p, 'Update password')
  await p.getByText('Passwords do not match.').waitFor()
  await p.fill('[name=confirm]', 'DummyTest2')
  await click(p, 'Update password')
  await click(p, 'Delete account')
  assert.ok(await btn(dialog(p), 'Delete account').isDisabled())
  await dialog(p).locator('input').fill('DELETE')
  await click(dialog(p), 'Delete account')
  await click(p, 'Log out')
  await click(p, 'Cancel')
  assert.equal(await snapshot(), before)
  await p.reload()
  await p.locator('.appearance').waitFor()
})
