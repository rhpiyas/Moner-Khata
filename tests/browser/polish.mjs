import assert from 'node:assert/strict'
import test from 'node:test'
import { openDemo } from './demo.mjs'

async function session(t) {
  const page = await openDemo(t, '/login')
  page.setDefaultTimeout(6000)
  await page.evaluate(() =>
    globalThis.sessionStorage.setItem('monerkhata.mock.session', 'active'),
  )
  return page
}

test('direct invalid URLs respect session, theme and note privacy', async (t) => {
  const p = await openDemo(t, '/login')
  await p.evaluate(() =>
    globalThis.localStorage.setItem('monerkhata.theme', 'system'),
  )
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.goto('/missing/page')
  await p.getByRole('link', { name: 'Back to Login' }).waitFor()
  assert.equal(await p.title(), 'Page Not Found — MonerKhata')
  const theme = p.locator('meta[name=theme-color]')
  assert.equal(await theme.getAttribute('content'), '#101710')
  await p.emulateMedia({ colorScheme: 'light' })
  await p.waitForSelector('meta[content="#f8efdf"]', { state: 'attached' })
  await p.evaluate(() =>
    globalThis.sessionStorage.setItem('monerkhata.mock.session', 'active'),
  )
  await p.reload()
  await p.getByRole('link', { name: 'Back to All Notes' }).waitFor()
  await p.goto('/notes/no-such-id')
  await p.getByText('Note unavailable').waitFor()
  assert.equal(await p.locator('.tiptap').count(), 0)
  assert.equal(await p.title(), 'Note Editor — MonerKhata')
  assert.equal(
    await p.evaluate(
      () =>
        Object.keys(globalThis.localStorage).filter((k) =>
          k.startsWith('monerkhata.note.'),
        ).length,
    ),
    0,
  )
})

test('delayed route imports expose noneditable loading states and preserve the shell', async (t) => {
  const p = await session(t)
  await p.evaluate(() =>
    globalThis.localStorage.setItem('monerkhata.viewMode', 'list'),
  )
  for (const [module, path, placeholder, ready] of [
    ['Library', '/notes', '.placeholders.list', '.note'],
    ['Profile', '/profile', '.placeholder-photo', '.profile'],
    ['EditorPage', '/notes/diu360', '.placeholder-editor', '.tiptap'],
  ]) {
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    await p.route(
      '**/' + module + '.jsx*',
      async (route) => {
        await gate
        await route.continue()
      },
      { times: 1 },
    )
    try {
      await p.goto(path, { waitUntil: 'commit' })
      await p.locator(placeholder).waitFor()
      assert.equal(await p.locator(ready).count(), 0)
      assert.ok(await p.locator('aside').isVisible())
    } finally {
      release()
    }
    await p.locator(ready).first().waitFor()
  }
  assert.equal(await p.getByLabel('Note title').inputValue(), 'DIU360 ideas')
})

test('unreadable deletion inventory shows Retry without seeding an empty notebook', async (t) => {
  const p = await session(t)
  const key = 'monerkhata.removed.v1'
  await p.evaluate((key) => globalThis.localStorage.setItem(key, '{'), key)
  await p.goto('/notes')
  await p.getByRole('button', { name: 'Retry' }).waitFor()
  assert.equal(await p.locator('.note,.empty').count(), 0)
  assert.equal(
    await p.evaluate((key) => globalThis.localStorage.getItem(key), key),
    '{',
  )
  await p.evaluate((key) => globalThis.localStorage.setItem(key, '[]'), key)
  await p.getByRole('button', { name: 'Retry' }).click()
  await p.locator('.note').first().waitFor()
})

test('offline long bilingual text survives a reduced viewport and keyboard save', async (t) => {
  const p = await session(t)
  await p.setViewportSize({ width: 320, height: 568 })
  await p.goto('/notes/new')
  const body = p.locator('.tiptap')
  await body.waitFor()
  const title = 'MK7QA — ক্ষুদ্র স্মৃতি ✨ '.repeat(12)
  const text =
    'প্রতিদিনের ছোট ছোট স্মৃতি। ' + 'https://example.test/' + 'x'.repeat(900)
  // The frontend supports local writes once the editor and fonts are loaded.
  await p.evaluate(() =>
    globalThis.document.fonts.load('18px "Noto Serif Bengali"', 'বাংলা'),
  )
  await p.waitForLoadState('networkidle')
  await p.context().setOffline(true)
  await p.getByLabel('Note title').fill(title)
  await p.setViewportSize({ width: 320, height: 340 })
  await body.fill(text)
  await p.keyboard.press('Control+s')
  await p.waitForURL(/notes\/[\da-f-]{36}$/)
  await p.waitForFunction(() =>
    globalThis.document.title.startsWith('Note Editor'),
  )
  assert.equal(await p.title(), 'Note Editor — MonerKhata')
  assert.ok(
    await p.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.innerWidth,
    ),
  )
  await p.context().setOffline(false)
  await p.reload()
  assert.equal(await p.getByLabel('Note title').inputValue(), title)
  assert.equal(await body.innerText().then((value) => value.trim()), text)
})

test('missing image Retry recovers the same stored reference, scale and alt text', async (t) => {
  const p = await session(t)
  const { key, src, raw } = await p.evaluate(async () => {
    const { blankNote } = await import('/src/editor/document.js')
    const n = blankNote()
    const src = 'local:' + n.id
    n.doc.content = [
      {
        type: 'image',
        attrs: {
          src,
          width: 320,
          height: 160,
          widthPercent: 50,
          alignment: 'center',
          alt: 'MK7QA ছবি',
        },
      },
    ]
    const key = 'monerkhata.note.v1.' + n.id
    const raw = JSON.stringify(n)
    globalThis.localStorage.setItem(key, raw)
    return { key, src, raw }
  })
  await p.goto('/notes/' + src.slice(6))
  const retry = p.locator('.retry-picture')
  await retry.waitFor()
  await p.evaluate(async (src) => {
    const canvas = globalThis.document.createElement('canvas')
    canvas.width = 320
    canvas.height = 160
    const blob = await new Promise((resolve) => canvas.toBlob(resolve))
    await new Promise((resolve, reject) => {
      const request = globalThis.indexedDB.open('monerkhata.images', 1)
      request.onerror = reject
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('pictures', 'readwrite')
        tx.objectStore('pictures').put(blob, src)
        tx.oncomplete = resolve
        tx.onabort = reject
        db.close()
      }
    })
  }, src)
  await retry.click()
  await p
    .locator('.picture-frame[data-align=center] img[alt="MK7QA ছবি"]')
    .waitFor()
  assert.equal(
    await p.locator('.picture-frame').evaluate((node) => node.style.width),
    '50%',
  )
  assert.equal(
    await p.evaluate((key) => globalThis.localStorage.getItem(key), key),
    raw,
  )
})

test('motion follows actions, respects reduced motion and keeps the sidebar mounted', async (t) => {
  const p = await session(t)
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await p.goto('/notes')
  const star = p.locator('[data-note=weekly] .icon-button')
  await star.waitFor()
  const sidebar = await p.locator('aside').elementHandle()
  await p.evaluate(() => {
    const win = globalThis
    win.scales = []
    const animate = win.Element.prototype.animate
    win.Element.prototype.animate = function (frames, opts) {
      if (this.matches('.lucide-star')) win.scales.push(frames.scale)
      return animate.call(this, frames, opts)
    }
  })
  await star.click()
  await p.waitForFunction(() => globalThis.scales.length === 1)
  await p.locator('aside a[href="/favorites"]').click()
  await star.waitFor()
  assert.ok(await sidebar.evaluate((el) => el.isConnected))
  assert.deepEqual(await p.evaluate(() => globalThis.scales), [[1, 1.15, 1]])
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await star.click()
  await star.waitFor({ state: 'detached' })
  assert.equal(
    await p.evaluate(() => globalThis.document.getAnimations().length),
    0,
  )
})

test('mobile scroll returns to the previous shelf and Escape restores drawer focus', async (t) => {
  const p = await session(t)
  await p.setViewportSize({ width: 320, height: 568 })
  await p.goto('/notes')
  const open = p.getByLabel('Open navigation')
  await open.click()
  await p.keyboard.press('Escape')
  assert.ok(await open.evaluate((el) => el.matches(':focus')))
  const target = p.locator('[data-note=diu360] .note-open')
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const top = () => p.locator('.workspace').evaluate((el) => el.scrollTop)
  const before = await top()
  assert.ok(before > 0)
  await target.click()
  await p.getByRole('button', { name: 'Done', exact: true }).click()
  await target.waitFor()
  assert.ok(Math.abs((await top()) - before) < 2)
})
