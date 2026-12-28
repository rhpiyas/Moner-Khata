import test from 'node:test'
import assert from 'node:assert/strict'
import { openDemo } from './demo.mjs'

const article = (p, name) => p.getByRole('article', { name, exact: true })
const button = (root, name) => root.getByRole('button', { name, exact: true })
const nav = (p, scope) => p.locator('aside a[href="/' + scope + '"]').click()
const dialog = (p) => p.locator('dialog.panel[open]')
const confirm = async (p) => {
  await dialog(p).locator('.danger').click()
  await dialog(p).waitFor({ state: 'hidden' })
}
async function menu(p, title, action) {
  await article(p, title).locator('.menu-trigger').click()
  await button(p.locator(':popover-open'), action).click()
}

async function start(t, fixtures = []) {
  const p = await openDemo(t, '/login')
  p.setDefaultTimeout(5000)
  await p.fill('[name=email]', 'demo@monerkhata.test')
  await p.fill('[name=password]', 'Demo1234')
  // openDemo creates a disposable browser and storage partition per test.
  await p.evaluate(async (fixtures) => {
    const { sampleNotes } = await import('/src/dashboard/sampleNotes.js')
    const { blankNote } = await import('/src/editor/document.js')
    const db = globalThis.localStorage
    db.setItem(
      'monerkhata.removed.v1',
      JSON.stringify(sampleNotes.map((n) => n.id)),
    )
    for (const fixture of fixtures) {
      const n = { ...blankNote(), ...fixture }
      db.setItem('monerkhata.note.v1.' + n.id, JSON.stringify(n))
    }
  }, fixtures)
  await p.click('form .primary')
  await p.waitForURL('**/notes')
  return p
}

test('favorites retain search, sort, draft edits and independent undo after Done', async (t) => {
  const p = await start(t)
  await p.locator('.empty a').click()
  const title = p.getByLabel('Note title')
  await title.fill('MK5QA — Favorite Test')
  await p.locator('.tiptap').fill('বাংলা Book 2')
  await button(p, 'Add to favorites').click()
  await button(p, 'Done').click()
  await nav(p, 'favorites')
  const search = p.getByLabel('Search favorites')
  await search.fill(' বাংলা BOOK ')
  await p.locator('.sort .menu-trigger').click()
  await button(p, 'Title Z–A').click()
  await p.locator('.note-open').click()
  await button(p, 'Pin note').click()
  await title.fill('MK5QA — edited')
  await button(p.locator('.notice'), 'Undo').click()
  await button(p, 'Done').click()
  assert.equal(await search.inputValue(), ' বাংলা BOOK ')
  const card = article(p, 'MK5QA — edited')
  await card.waitFor()
  assert.equal(await card.getAttribute('aria-description'), null)
  await button(card, 'Remove from favorites').click()
  await p.getByText('No favorite notes yet').waitFor()
  await p.getByText('Browse Notes').click()
  await card.waitFor()
  await button(p.locator('.notice'), 'Undo').click()
  await nav(p, 'favorites')
  await p.reload()
  await card.waitFor()
  await button(p, 'Sort by Title Z–A').waitFor()
  await menu(p, 'MK5QA — edited', 'Pin note')
  await menu(p, 'MK5QA — edited', 'Unpin note')
  await menu(p, 'MK5QA — edited', 'Move to trash')
  await button(p.locator('.notice'), 'Undo').click()
  await card.waitFor()
  assert.equal(await p.locator('.notice').count(), 0)
})

const trashed = [
  { title: 'Apple', deletedAt: '2026-01-01' },
  { title: 'Banana', deletedAt: '2026-02-02' },
]
test('single confirmation contains focus, cancels safely and retries quota failure', async (t) => {
  const p = await start(t, trashed)
  await nav(p, 'trash')
  const target = button(article(p, 'Apple'), 'Delete Forever')
  const modal = dialog(p)
  await target.click()
  await modal.getByText(/Apple/).waitFor()
  assert.ok(await button(modal, 'Cancel').evaluate((n) => n.matches(':focus')))
  await p.keyboard.press('Enter')
  await modal.waitFor({ state: 'hidden' })
  assert.ok(await target.evaluate((n) => n.matches(':focus')))
  await target.click()
  await p.keyboard.press('Tab')
  await p.keyboard.press('Tab')
  assert.ok(
    await button(modal, 'Close dialog').evaluate((n) => n.matches(':focus')),
  )
  await p.keyboard.press('Escape')
  await target.click()
  await p.evaluate(() => {
    const proto = globalThis.Storage.prototype,
      set = proto.setItem
    proto.setItem = function (k, v) {
      if (k === 'monerkhata.removed.v1') {
        proto.setItem = set
        throw new globalThis.DOMException('Full', 'QuotaExceededError')
      }
      return set.call(this, k, v)
    }
  })
  await button(modal, 'Delete Forever').click()
  await modal.getByRole('alert').waitFor()
  assert.equal(await p.locator('.note').count(), 2)
  await confirm(p)
  await p.getByText('Note permanently deleted').waitFor()
  assert.equal(await button(p, 'Undo').count(), 0)
  await p.reload()
  await article(p, 'Banana').waitFor()
  assert.equal(await p.locator('.note').count(), 1)
})

test('filtered Empty Trash rejects changed sets and includes hidden notes after reconfirming', async (t) => {
  const p = await start(t, [...trashed, { title: 'Keep' }, { title: 'New' }])
  const other = await p.context().newPage()
  await other.goto('/login')
  await other.locator('form').waitFor({ timeout: 5000 })
  await other.fill('[name=email]', 'demo@monerkhata.test')
  await other.fill('[name=password]', 'Demo1234')
  await other.click('form .primary')
  await other.waitForURL('**/notes', { timeout: 5000 })
  await nav(p, 'trash')
  await p.getByLabel('Search trash').fill('apple')
  assert.equal(await p.locator('.note').count(), 1)
  const open = p.locator('.empty-trash')
  await open.click()
  assert.match(await dialog(p).innerText(), /2 notes.*hidden/)
  await button(dialog(p), 'Cancel').click()
  await open.click()
  await menu(other, 'New', 'Move to trash')
  await confirm(p)
  await p.getByText(/Trash changed/).waitFor()
  await open.click()
  assert.match(await dialog(p).innerText(), /3 notes.*hidden/)
  await confirm(p)
  await p.getByText('Trash is empty').waitFor()
  assert.equal(await p.getByLabel('Search trash').inputValue(), '')
  await p.reload()
  await p.getByText('Trash is empty').waitFor()
  await p.getByText('Back to Notes').click()
  await article(p, 'Keep').waitFor()
  assert.equal(await p.locator('.note').count(), 1)
})
