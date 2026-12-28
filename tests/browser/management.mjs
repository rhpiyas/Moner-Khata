import test from 'node:test'
import assert from 'node:assert/strict'
import { openDemo } from './demo.mjs'

const article = (p, name) => p.getByRole('article', { name, exact: true })
const button = (root, name) => root.getByRole('button', { name, exact: true })
async function nav(p, scope) {
  await p.locator('aside a:not(.wordmark)[href="/' + scope + '"]').click()
  await p.locator('.library.' + scope).waitFor()
}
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
  await button(p.locator('.notice'), 'Undo note action').click()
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

test('restoration preserves rich documents and both deletion paths retain the last shared image', async (t) => {
  const p = await start(t)
  const title = 'MK5QA — বাংলা পরীক্ষার নোট'
  await p.locator('.create-note').click()
  await p.getByLabel('Note title').fill(title)
  await p.keyboard.press('Enter')
  await button(p, 'Bold').click()
  await p.keyboard.insertText('বাংলা Text')
  await button(p, 'Bold').click()
  await p.keyboard.press('Enter')
  await button(p, 'Checklist').click()
  await p.keyboard.insertText('Task One')
  await p.keyboard.press('Enter')
  await p.keyboard.press('Enter')
  await p.locator('.tiptap input').check()
  await p.locator('.tiptap p').last().click()
  await p.locator('[type=file]').setInputFiles({
    name: 'note.png',
    mimeType: 'image/png',
    buffer: await p.screenshot(),
  })
  const img = p.locator('.picture img')
  await img.click()
  await p.getByLabel('Image size').selectOption('50')
  await button(p, 'Align right').click()
  await button(p, 'Edit alternative text').click()
  await p.getByLabel('Alternative text', { exact: true }).fill('ছবি')
  await button(p, 'Save').click()
  await button(p, 'Pin note').click()
  await button(p, 'Add to favorites').click()
  await button(p, 'Done').click()
  const read = () =>
    p.evaluate(() =>
      Object.entries(globalThis.localStorage)
        .filter(([key]) => key.startsWith('monerkhata.note.v1.'))
        .map(([, raw]) => JSON.parse(raw)),
    )
  const [original] = await read()
  await menu(p, title, 'Move to trash')
  await p.reload()
  await p.getByText('Your notebook is empty').waitFor()
  await nav(p, 'trash')
  await button(article(p, title), 'Restore').click()
  await p.getByText('Note restored', { exact: true }).waitFor()
  assert.deepEqual(await read(), [original])
  await nav(p, 'favorites')
  for (const all of [false, true]) {
    const [source] = await read()
    await menu(p, source.title, 'Duplicate note')
    const copy = (await read()).find((note) => note.id !== source.id)
    assert.deepEqual(copy.doc, source.doc)
    await menu(p, source.title, 'Move to trash')
    await nav(p, 'trash')
    if (all) await p.locator('.empty-trash').click()
    else await button(article(p, source.title), 'Delete Forever').click()
    await confirm(p)
    await p.getByText('Trash is empty').waitFor()
    await nav(p, 'favorites')
    await article(p, copy.title).locator('a.note-open').click()
    await p.reload()
    await img.waitFor()
    assert.ok(await img.evaluate((n) => n.naturalWidth > 0))
    assert.equal(await img.getAttribute('alt'), 'ছবি')
    assert.equal(
      await p.locator('.picture-frame').getAttribute('data-align'),
      'right',
    )
    await img.click()
    assert.equal(await p.getByLabel('Image size').inputValue(), '50')
    assert.ok(await p.locator('.tiptap input').isChecked())
    await p.locator('.tiptap strong').waitFor()
    await button(p, 'Done').click()
  }
})

test('natural bilingual sort and search stay scoped and persist without editing timestamps', async (t) => {
  const titles = [
    'Apple',
    'Banana',
    'Note 2',
    'Note 10',
    'Note 20',
    'আমার খাতা',
    'মনের কথা',
    'DIU360 ideas',
  ]
  const p = await start(t, [
    ...titles.map((title, i) => ({
      title,
      isPinned: i === 1 || i === 7,
      isFavorite: true,
      createdAt: '2025-01-0' + (8 - i),
      updatedAt: '2026-01-0' + (i + 1),
    })),
    ...trashed,
  ])
  const order = () => p.locator('.note h3').allTextContents()
  const sort = async (label) => {
    await p.locator('.sort .menu-trigger').click()
    await button(p.locator(':popover-open'), label).click()
  }
  const stored = () =>
    p.evaluate(() =>
      Object.entries(globalThis.localStorage)
        .filter(([k]) => k.startsWith('monerkhata.note.v1.'))
        .sort(),
    )
  const before = await stored()
  await sort('Date created')
  assert.deepEqual(
    await order(),
    [1, 7, 0, 2, 3, 4, 5, 6].map((i) => titles[i]),
  )
  await nav(p, 'favorites')
  assert.deepEqual(
    await order(),
    [7, 1, 6, 5, 4, 3, 2, 0].map((i) => titles[i]),
  )
  await sort('Title A–Z')
  assert.deepEqual(
    await order(),
    [1, 7, 5, 6, 0, 2, 3, 4].map((i) => titles[i]),
  )
  await p.getByLabel('Search favorites').fill('খাতা')
  assert.deepEqual(await order(), ['আমার খাতা'])
  await p.getByLabel('Search favorites').fill('missing')
  await p.locator('.empty button').click()
  await sort('Title Z–A')
  assert.deepEqual(
    await order(),
    [7, 1, 4, 3, 2, 0, 6, 5].map((i) => titles[i]),
  )
  await nav(p, 'trash')
  assert.deepEqual(await order(), ['Banana', 'Apple'])
  await sort('Oldest deleted')
  await p.reload()
  await button(p, 'Sort by Oldest deleted').waitFor()
  assert.deepEqual(await order(), ['Apple', 'Banana'])
  await nav(p, 'notes')
  await button(p, 'Sort by Date created').waitFor()
  await sort('Last edited')
  assert.equal((await order())[0], titles[7])
  assert.deepEqual(await stored(), before)
})

test('responsive favorites and trash controls fit, accept input and restore focus', async (t) => {
  const p = await start(t, [
    { title: 'আমার খাতা', isPinned: true, isFavorite: true },
    { title: 'Apple', isFavorite: true },
    ...trashed,
  ])
  const fits = async (locator) => {
    await locator.waitFor()
    assert.ok(
      await locator.evaluate((n) => {
        const b = n.getBoundingClientRect()
        return (
          b.left >= 0 &&
          b.right <= globalThis.innerWidth + 0.5 &&
          b.width > 0 &&
          b.height > 0 &&
          n.ownerDocument.documentElement.scrollWidth <= globalThis.innerWidth
        )
      }),
      String(locator),
    )
  }
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1470, 735],
    [1536, 1024],
  ]) {
    await p.setViewportSize({ width, height })
    for (const scope of ['favorites', 'trash']) {
      await p.goto('/' + scope)
      await p.locator('.library.' + scope).waitFor()
      await p.evaluate(() => globalThis.document.fonts.ready)
      if (width < 1024) {
        await button(p, 'Open navigation').click()
        await p
          .locator('.drawer a[aria-current=page][href="/' + scope + '"]')
          .waitFor()
        await p.keyboard.press('Escape')
      } else
        await p
          .locator('aside a[aria-current=page][href="/' + scope + '"]')
          .waitFor()
      const input = p.locator('.entry input'),
        sort = p.locator('.sort .menu-trigger')
      await fits(p.locator('.library h1'))
      await fits(input)
      await sort.click()
      const popup = p.locator(':popover-open')
      await fits(popup)
      const box = await popup.boundingBox()
      assert.ok(box.y >= 0 && box.y + box.height <= height)
      await p.keyboard.press('ArrowDown')
      await p.keyboard.press('Escape')
      assert.ok(await sort.evaluate((n) => n.matches(':focus')))
      for (const index of [1, 0]) {
        await p.locator('.segments label').nth(index).click()
        const card = p.locator('.note').first()
        await fits(card)
        if (scope === 'favorites') {
          await card.locator('.menu-trigger').click()
          await fits(popup)
          await p.keyboard.press('Escape')
          await card.locator('.icon-button').click()
        } else {
          await p.locator('.empty-trash').click()
          await fits(dialog(p))
          await button(dialog(p), 'Cancel').click()
          await button(card, 'Delete Forever').click()
          await fits(dialog(p))
          await p.keyboard.press('Escape')
          await button(card, 'Restore').click()
        }
        await fits(p.locator('.notice'))
        await button(p.locator('.notice'), 'Undo').click()
        assert.equal(await p.locator('.note').count(), 2)
      }
      await input.fill('unmatched')
      await fits(p.locator('.empty img'))
      await p.locator('.empty button').click()
      assert.equal(await p.locator('.note').count(), 2)
    }
  }
})

test('a stale editor cannot resurrect a deleted note and can save new work under a fresh ID', async (t) => {
  const p = await start(t, [{ title: 'Old' }])
  const other = await p.context().newPage()
  await other.goto('/login')
  await other.fill('[name=email]', 'demo@monerkhata.test')
  await other.fill('[name=password]', 'Demo1234')
  await other.click('form .primary')
  await other.waitForURL('**/notes')
  await p.locator('.note-open').click()
  await p.getByLabel('Note title').waitFor()
  const old = p.url()
  await menu(other, 'Old', 'Move to trash')
  await nav(other, 'trash')
  await other.locator('.empty-trash').click()
  await confirm(other)
  await p.getByLabel('Note title').fill('Recovered')
  await button(p, 'Done').click()
  await p.getByText('Save failed').waitFor()
  assert.equal(p.url(), old)
  await nav(other, 'notes')
  await other.getByText('Your notebook is empty').waitFor()
  await button(p, 'Note options').click()
  await button(p, 'Duplicate note').click()
  await p.waitForURL((url) => url.href !== old)
  await button(p, 'Done').click()
  await article(p, 'Recovered (copy)').waitFor()
  await article(other, 'Recovered (copy)').waitFor()
  assert.equal(await other.locator('.note').count(), 1)
  assert.deepEqual(await p.getByRole('alert').allInnerTexts(), [])
})

test('rapid actions queue separate notes and pause for pointer and keyboard users', async (t) => {
  const p = await start(t, [{ title: 'Apple' }, { title: 'Banana' }])
  await p.clock.install()
  const toast = p.locator('.notice')
  await menu(p, 'Apple', 'Move to trash')
  await menu(p, 'Banana', 'Move to trash')
  await toast.getByText('Banana').waitFor()
  await toast.hover()
  await p.clock.fastForward(8000)
  await button(toast, 'Undo').click()
  await article(p, 'Banana').waitFor()
  await toast.getByText('Apple').waitFor()
  assert.equal(await article(p, 'Apple').count(), 0)
  await button(toast, 'Undo').focus()
  await p.mouse.move(2, 2)
  await p.clock.fastForward(8000)
  await p.keyboard.press('Enter')
  await article(p, 'Apple').waitFor()
  await button(article(p, 'Apple'), 'Add to favorites').click()
  await button(article(p, 'Apple'), 'Remove from favorites').click()
  await button(toast, 'Undo').click()
  await button(article(p, 'Apple'), 'Remove from favorites').waitFor()
  assert.equal(await toast.count(), 0)
  await menu(p, 'Apple', 'Pin note')
  await p.clock.fastForward(8000)
  await toast.waitFor({ state: 'hidden' })
})

test('empty illustrations load and the last deletion stays empty across reload', async (t) => {
  const p = await start(t, [trashed[0]])
  const show = async (text) => {
    await p.getByText(text, { exact: true }).waitFor()
    await p.locator('.empty img').evaluate((img) => img.decode())
  }
  await show('Your notebook is empty')
  await p.locator('.empty a').click()
  await button(p, 'Done').click()
  await show('Your notebook is empty')
  await nav(p, 'favorites')
  await show('No favorite notes yet')
  await nav(p, 'trash')
  await p.getByLabel('Search trash').fill('missing')
  await show('No notes found')
  await p.locator('.empty button').click()
  await p.locator('.empty-trash').click()
  assert.match(await dialog(p).innerText(), /1 note in Trash/)
  await confirm(p)
  await show('Trash is empty')
  await p.reload()
  await show('Trash is empty')
  await nav(p, 'notes')
  await show('Your notebook is empty')
})

test('mobile creation follows first and last results and blank drafts', async (t) => {
  const p = await start(t)
  await p.setViewportSize({ width: 320, height: 568 })
  const fab = p.locator('.create-note')
  const empty = async () => {
    await p.locator('.empty').waitFor()
    assert.equal(await fab.isVisible(), false)
  }
  await empty()
  await p.locator('.empty a').click()
  await button(p, 'Done').click()
  await empty()
  await p.reload()
  await empty()
  await p.locator('.empty a').click()
  await p.getByLabel('Note title').fill('MK55QA')
  await button(p, 'Done').click()
  await fab.waitFor()
  await menu(p, 'MK55QA', 'Move to trash')
  await empty()
  await button(p.locator('.notice'), 'Undo').click()
  await fab.waitFor()
  await button(p, 'Add to favorites').click()
  await p.goto('/favorites')
  await fab.waitFor()
  await p.getByLabel('Search favorites').fill('no match')
  await empty()
  await p.locator('.empty button').click()
  await fab.waitFor()
  await button(p, 'Remove from favorites').click()
  await empty()
  await button(p.locator('.notice'), 'Undo').click()
  await fab.waitFor()
  await p.locator('.note-open').click()
  await button(p, 'Remove from favorites').click()
  await button(p, 'Done').click()
  await empty()
  await p.reload()
  await empty()
  await p.getByText('Browse Notes').click()
  await fab.waitFor()
})

test('failed Undo keeps the stored flag and offers a retry', async (t) => {
  const p = await start(t, [{ title: 'MK55QA' }])
  await button(p, 'Add to favorites').click()
  await p.evaluate(() => {
    const proto = globalThis.Storage.prototype,
      save = proto.setItem
    proto.setItem = function (key, value) {
      if (key.startsWith('monerkhata.note.v1.')) {
        proto.setItem = save
        throw new globalThis.DOMException('Full', 'QuotaExceededError')
      }
      return save.call(this, key, value)
    }
  })
  await button(p, 'Undo').click()
  await p.getByRole('alert').waitFor()
  await button(p, 'Remove from favorites').waitFor()
  await button(p, 'Undo').click()
  await p.reload()
  await button(p, 'Add to favorites').waitFor()
})

test('Undo countdown pauses and resumes from the same remaining time', async (t) => {
  const p = await start(t, [{ title: 'MK55QA' }])
  await p.clock.install()
  await p.clock.pauseAt(new Date(Date.now() + 2000))
  await button(p, 'Add to favorites').click()
  const toast = p.locator('.notice')
  const ratio = () =>
    toast
      .locator('.undo-line')
      .evaluate((n) => n.getBoundingClientRect().width / n.offsetWidth)
  assert.ok((await ratio()) > 0.99)
  await p.clock.runFor(2000)
  const before = await ratio()
  assert.ok(before > 0.68 && before < 0.71)
  await toast.hover()
  await p.clock.fastForward(9000)
  assert.equal(await ratio(), before)
  await button(toast, 'Undo').focus()
  await p.mouse.move(1, 1)
  await p.clock.fastForward(9000)
  assert.equal(await ratio(), before)
  await p.locator('.entry input').focus()
  await p.clock.runFor(4000)
  assert.ok((await ratio()) < 0.09)
  await p.clock.runFor(550)
  assert.equal(await toast.count(), 0)
  await button(p, 'Remove from favorites').click()
  await button(p, 'Dismiss notification').click()
  assert.equal(await toast.count(), 0)
})

test('long bilingual titles leave both toast controls inside narrow screens', async (t) => {
  const titles = [
    'This is a very long note title created to verify that notification controls remain visible and accessible',
    'আমার মনের খাতায় লেখা কিছু অজানা গল্প এবং ভবিষ্যতের স্বপ্ন',
    'MonerKhata Phase 5.5 — বাংলা ও English Mixed Content',
    '<> & ' + 'X'.repeat(150),
    '',
  ]
  const p = await start(
    t,
    titles.map((title) => ({ title })),
  )
  await p.setViewportSize({ width: 320, height: 568 })
  await menu(p, titles[0], 'Pin note')
  for (const title of titles) {
    await button(
      article(p, title || 'Untitled note'),
      'Add to favorites',
    ).click()
    const toast = p.locator('.notice')
    await toast.locator('bdi').waitFor()
    assert.ok(
      await toast.evaluate((el) => {
        const doc = el.ownerDocument
        return (
          doc.documentElement.scrollWidth === 320 &&
          [...el.querySelectorAll('button')].every((n) => {
            const r = n.getBoundingClientRect()
            return (
              r.left >= 0 &&
              r.right <= 320 &&
              n.contains(
                doc.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
              )
            )
          })
        )
      }),
    )
    await button(toast, 'Dismiss notification').click()
  }
})

test('mobile Trash footers preserve long tasks, portrait and landscape documents', async (t) => {
  const p = await start(t)
  await p.evaluate(async () => {
    const { storeImage } = await import('/src/services/imageStorage.js')
    const { blankNote, migrate } = await import('/src/editor/document.js')
    const { createRepository } = await import('/src/services/noteRepository.js')
    const repo = createRepository([])
    const images = []
    for (const [width, height] of [
      [60, 200],
      [220, 60],
      [12, 12],
    ]) {
      const canvas = globalThis.document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d').fillRect(0, 0, width, height)
      const file = await new Promise((resolve) => canvas.toBlob(resolve))
      images.push({
        type: 'image',
        attrs: { ...(await storeImage(file)), widthPercent: 50 },
      })
    }
    for (const i of [0, 1, 2]) {
      const title = [
        'আমার মনের খাতায় লেখা কিছু অজানা গল্প এবং ভবিষ্যতের স্বপ্ন',
        'An unusually long English title for a landscape picture',
        'Small',
      ][i]
      const n = migrate({
        ...blankNote(),
        id: 'fixture' + i,
        title,
        doc: null,
        deletedAt: '2026-05-01',
        content: 'short',
        checklist: i
          ? []
          : [
              { text: 'বাংলা পরীক্ষার নোট', checked: true },
              'Read this longer task on a narrow screen',
            ],
      })
      n.doc.content.push(images[i])
      if (!i) n.doc.content.push(images[1])
      repo.save(n)
    }
  })
  await p.goto('/trash')
  await p.locator('.photo').nth(2).waitFor()
  const read = () =>
    p.evaluate(() =>
      JSON.parse(
        globalThis.localStorage.getItem('monerkhata.note.v1.fixture0'),
      ),
    )
  const saved = await read()
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height })
    assert.ok(
      await p.locator('.note').evaluateAll((cards) =>
        cards.every((n) => {
          const rect = (s) => n.querySelector(s).getBoundingClientRect()
          const a = rect('.trash-actions button'),
            b = rect('.trash-actions button:last-child')
          return (
            rect('time').bottom <= a.top &&
            a.height >= 40 &&
            b.height >= 40 &&
            (a.right <= b.left || a.bottom <= b.top) &&
            b.right <= n.getBoundingClientRect().right &&
            rect('.photo').bottom <= rect('time').top
          )
        }),
      ),
    )
    const card = article(p, saved.title)
    await button(card, 'Delete Forever').click()
    await button(dialog(p), 'Cancel').click()
    await card.waitFor()
  }
  await button(article(p, saved.title), 'Restore').click()
  await p.getByText('Note restored', { exact: true }).waitFor()
  assert.deepEqual(await read(), { ...saved, deletedAt: null })
})
