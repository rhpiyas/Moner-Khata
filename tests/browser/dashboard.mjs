import assert from 'node:assert/strict'
import test from 'node:test'
import { openDemo } from './demo.mjs'

async function signIn(t) {
  const page = await openDemo(t, '/notes')
  page.setDefaultTimeout(5000)
  await page.waitForURL('**/login')
  await page.fill('[name=email]', 'demo@monerkhata.test')
  await page.fill('[name=password]', 'Demo1234')
  await page.click('form .primary')
  await page.waitForURL('**/notes')
  await page.locator('.note').first().waitFor()
  return page
}

test('search, star, trash, restore and reset a note across collections', async (t) => {
  const page = await signIn(t)
  const click = (name) =>
    page.getByText(name, { exact: true }).filter({ visible: true }).click()
  const search = page.getByRole('search').getByRole('textbox')
  const weekly = page.getByRole('article', { name: 'Weekly priorities' })
  await page.keyboard.press('Meta+k')
  assert.ok(
    await search.evaluate((el) => el.ownerDocument.activeElement === el),
  )
  await search.fill('বৃষ্টি')
  assert.equal(await page.locator('.note').count(), 1)
  await search.fill(' SPRINT ')
  await weekly.getByRole('button', { name: 'Add to favorites' }).click()
  await click('Favorites')
  await weekly.getByRole('button', { name: 'Open note actions' }).click()
  await click('Move to trash')
  await weekly.waitFor({ state: 'detached' })
  await click('Trash')
  await weekly.getByText('Restore').click()
  await click('Favorites')
  await weekly.waitFor()
  await page.reload()
  await page.locator('.note').first().waitFor()
  assert.equal(await weekly.count(), 0)
  await page.locator('aside .menu-trigger').click()
  await click('My Profile')
  await page.waitForURL('**/profile')
  await click('Settings')
  await page.waitForURL('**/settings')
  await click('Back to All Notes')
  await page.waitForURL('**/notes')
  await page.goto('/notes?skeleton')
  await page.getByLabel('Loading notes').waitFor()
})

test('compact note controls clear the preview and drawer closes on navigation', async (t) => {
  const page = await signIn(t)
  for (const width of [320, 360, 390, 412, 768, 1024, 1470]) {
    await page.setViewportSize({ width, height: 720 })
    assert.equal(
      await page.locator('.library-heading .segments svg:visible').count(),
      2,
    )
    const fits = await page.locator('.note').evaluateAll((cards) =>
      cards.every((card) => {
        const bounds = (selector) =>
          card.querySelector(selector).getBoundingClientRect()
        const preview = bounds('.note-body')
        return (
          bounds('h3').bottom <= preview.top &&
          bounds('.note-actions').bottom <= preview.top &&
          card.getBoundingClientRect().right <=
            card.ownerDocument.documentElement.clientWidth
        )
      }),
    )
    assert.ok(fits, 'card overlap at ' + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Open navigation').click()
  await page.getByRole('dialog').getByText('Favorites').click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.waitForURL('**/favorites')
  await page.getByLabel('Create new note').click()
  await page.waitForURL('**/notes/new')
})
