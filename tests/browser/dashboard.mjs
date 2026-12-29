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

test('search, star, trash, restore and persist a note across collections', async (t) => {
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
  assert.equal(await weekly.count(), 1)
  await page.locator('aside .menu-trigger').click()
  await click('My Profile')
  await page.waitForURL('**/profile')
  await click('Settings')
  await page.waitForURL('**/settings')
  await page.locator('aside a[href="/notes"]').last().click()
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

const phone = { width: 390, height: 844 }

test('only the odd visible pin fills the second track', async (t) => {
  const page = await signIn(t)
  await page.setViewportSize(phone)
  const pins = page.locator('.pinned .note')
  async function verify(count) {
    assert.equal(await pins.count(), count)
    const links = await page
      .locator('.note-open')
      .evaluateAll((nodes) => nodes.map((node) => node.href))
    assert.equal(new Set(links).size, links.length)
    if (!count) return
    const wide = await pins.evaluateAll((cards) =>
      cards.map((card) => card.offsetWidth === card.parentElement.offsetWidth),
    )
    assert.deepEqual(
      wide,
      wide.map((_, i) => i === count - 1 && count % 2 === 1),
    )
  }
  const search = page.getByRole('textbox')
  await search.fill('sprint')
  await verify(1)
  await search.fill('i')
  await verify(3)
  await page.getByLabel('Clear search').click()
  for (const count of [2, 1, 0, 1, 2, 3, 4, 5, 6, 7]) {
    const removing = count < (await pins.count())
    const card = removing
      ? pins.last()
      : page.locator('.note-set:not(.pinned) .note').first()
    await card.locator('.menu-trigger').click()
    await page
      .getByText(removing ? 'Unpin note' : 'Pin note', { exact: true })
      .filter({ visible: true })
      .click()
    await verify(count)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  assert.equal(
    (await pins.first().boundingBox()).width,
    (await pins.last().boundingBox()).width,
  )
  await page.setViewportSize(phone)
  await verify(7)
})

test('floating creation follows direction, focus and collection boundaries', async (t) => {
  const page = await signIn(t)
  await page.setViewportSize(phone)
  const link = page.locator('.create-note')
  async function scroll(y, hidden) {
    await page.evaluate(
      (y) =>
        new Promise((resolve) => {
          globalThis.document.querySelector('.workspace').scrollTo(0, y)
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(() => resolve()),
          )
        }),
      y,
    )
    assert.equal(
      await link.evaluate((node) => node.inert),
      hidden,
      'scroll to ' + y,
    )
  }
  await scroll(18, false)
  await scroll(180, true)
  await scroll(174, true)
  await scroll(164, false)
  await scroll(200, true)
  await scroll(10000, false)
  const last = await page.locator('.note').last().boundingBox()
  assert.ok(last.y + last.height < (await link.boundingBox()).y)
  await scroll(0, false)
  const trigger = page.locator('.note .menu-trigger').first()
  await trigger.click()
  await page.locator('.action-menu:popover-open').waitFor()
  assert.equal(await link.isVisible(), false)
  await page.keyboard.press('Escape')
  assert.ok(await trigger.evaluate((el) => el.matches(':focus')))
  await page.getByLabel('Open navigation').click()
  assert.equal(await link.isVisible(), false)
  await page.getByLabel('Close navigation').click()
  await page.getByRole('textbox').focus()
  assert.equal(await link.isVisible(), false)
  await page.keyboard.press('Tab')
  assert.ok(await link.evaluate((node) => node.matches(':focus-visible')))
  await scroll(160, false)
  await page.keyboard.press('Enter')
  await page.waitForURL('**/notes/new')
})

test('long bilingual checklists stay vertical, bounded and searchable', async (t) => {
  const page = await signIn(t)
  await page.route('**/dashboard/sampleNotes.js*', async (route) => {
    const response = await route.fetch()
    const body =
      (await response.text()) +
      `
      sampleNotes[0].checklist = [
        { text: 'আজ বিকেলে বৃষ্টি হলো। জানালার পাশে বসে চা খেলাম।', checked: true },
        'Plan sprint', 'Call team', 'Hidden fourth', 'Hidden fifth'
      ]
      sampleNotes[1].title = 'মনের কথা ' + 'long'.repeat(40)
      sampleNotes[1].content = ''
    `
    await route.fulfill({ response, body })
  })
  await page.reload()
  await page.getByRole('textbox').fill('Hidden fifth')
  assert.equal(await page.locator('.note').count(), 1)
  await page.getByLabel('Clear search').click()
  await page.locator('.segments label').last().click()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const card = page.locator('.note').first()
    await card.getByText('+2 more items').waitFor()
    assert.equal(await card.locator('.check-mark svg').count(), 1)
    const actions = await card.locator('.note-actions').boundingBox()
    const preview = await card.locator('.note-body').boundingBox()
    assert.ok(actions.y + actions.height <= preview.y)
    const rows = await card
      .locator('li')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().toJSON()),
      )
    assert.equal(rows.length, 3)
    assert.ok(rows[1].top >= rows[0].bottom && rows[2].top >= rows[1].bottom)
    assert.ok(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
      ),
    )
  }
})

test('mobile card centers stay clickable around the floating action', async (t) => {
  const p = await signIn(t)
  async function verify(y) {
    const bad = await p.evaluate(async (y) => {
      const w = globalThis
      const area = w.document.querySelector('.workspace')
      area.scrollTo(0, y)
      for (let i = 0; i < 3; i++)
        await new Promise((resolve) => w.requestAnimationFrame(resolve))
      const doc = w.document
      const edge = area.getBoundingClientRect().top + area.clientHeight
      const create = doc.querySelector('.create-note:not([inert])')
      if (create && create.getBoundingClientRect().top < edge)
        return ['New Note overlaps the scrollable preview area']
      return [
        ...doc.querySelectorAll(
          '.note-actions > button, .create-note:not([inert])',
        ),
      ].flatMap((n) => {
        const b = n.getBoundingClientRect(),
          x = b.x + b.width / 2,
          cy = b.y + b.height / 2
        if (cy < 0 || cy >= w.innerHeight || (n !== create && cy >= edge))
          return []
        const hit = doc.elementFromPoint(x, cy)
        return n.contains(hit)
          ? []
          : [[x, cy, n.ariaLabel, hit?.closest('button,a')?.ariaLabel]]
      })
    }, y)
    assert.deepEqual(bad, [])
  }
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height })
    for (const scope of ['favorites', 'notes']) {
      await p.goto('/' + scope)
      await p.locator('.note').first().waitFor()
      await p.evaluate(() => globalThis.document.fonts.ready)
      for (const index of [0, 1]) {
        await p.locator('.segments label').nth(index).click()
        await verify(0)
        if (width === 320) {
          const second = p.locator('.note').nth(1)
          await second.locator('.menu-trigger').click()
          await second.locator(':popover-open').waitFor()
          await p.keyboard.press('Escape')
          await second.locator('.icon-button').click()
          await p.locator('.notice .button:not(.icon-button)').click()
          await p.locator('.sort .menu-trigger').click()
          await p.locator('.sort :popover-open button').last().click()
          await verify(0)
        }
        for (const y of [20, 200, 175, 5000, 320, 270, 0]) await verify(y)
      }
    }
  }
})

test('desktop favorites use the dashboard image row dimensions', async (t) => {
  const p = await signIn(t)
  for (const width of [1280, 1440, 1470, 1536]) {
    await p.setViewportSize({ width, height: 735 })
    const size = async (scope) => {
      await p.goto('/' + scope)
      const note = p.locator('[href="/notes/weekend"].note-open')
      await note.waitFor()
      await p.evaluate(() => globalThis.document.fonts.ready)
      const { width, height } = await note.locator('..').boundingBox()
      return [Math.round(width), Math.round(height)]
    }
    assert.deepEqual(await size('favorites'), await size('notes'))
  }
})
