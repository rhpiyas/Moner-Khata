import assert from 'node:assert/strict'
import test from 'node:test'
import { Buffer } from 'node:buffer'
import { openDemo } from './demo.mjs'

async function start(t, touch = false) {
  const p = await openDemo(t, '/login', undefined, touch)
  p.setDefaultTimeout(5000)
  await p.fill('[name=email]', 'demo@monerkhata.test')
  await p.fill('[name=password]', 'Demo1234')
  await p.click('form .primary')
  await p.locator('.note').first().waitFor()
  const button = (name) => p.getByRole('button', { name, exact: true }).click()
  const body = p.locator('.tiptap')
  const title = p.getByLabel('Note title')
  return { p, button, body, title, key: (k) => p.keyboard.press(k) }
}

test('blank drafts, stable URLs, formatting, immediate saves and search', async (t) => {
  const { p, body, button, title, key } = await start(t)
  await p.locator('.create-note').click()
  await button('Done')
  await p.locator('.note').first().waitFor()
  assert.equal(await p.locator('.note').count(), 10)
  await p.locator('.create-note').click()
  await title.fill('মনের কথা ২')
  await key('Enter')
  await button('Bold')
  await p.keyboard.insertText('আজ বিকেলে বৃষ্টি হলো।')
  await button('Bold')
  await key('Enter')
  await button('Italic')
  await button('Underline')
  await p.keyboard.insertText('জানালার পাশে বসে অনেকক্ষণ বৃষ্টি দেখলাম।')
  await p.waitForURL(/notes\/[\da-f-]{36}$/)
  await button('Pin note')
  await button('Add to favorites')
  await body.click()
  await key('End')
  await p.keyboard.insertText(' searchable')
  await button('Done')
  await p.getByLabel('Search notes').fill('searchable')
  await p.locator('.pinned .note-open').click()
  await body.locator('strong').waitFor()
  await body.locator('em u, u em').first().waitFor()
  assert.match(await body.innerText(), /searchable/)
  await button('Unpin note')
  await button('Remove from favorites')
  await key('Control+s')
  await button('Done')
  assert.equal(await p.getByLabel('Search notes').inputValue(), 'searchable')
  await p.getByLabel('Clear search').click()
  assert.equal(await p.locator('.note').count(), 11)
})
test('editing the demo, keyboard links, task state and browser history', async (t) => {
  const { p, body, button, title, key } = await start(t)
  await p.getByText('DIU360 ideas', { exact: true }).click()
  await title.fill('Revised')
  await body.locator('input').first().uncheck()
  await body.locator('p').last().click()
  await key('End')
  await key('Enter')
  await button('Checklist')
  await p.keyboard.insertText('কিছু স্মৃতি কখনো পুরোনো হয় না। '.repeat(5))
  await key('Enter')
  await p.keyboard.insertText('Another task')
  await key('Enter')
  await key('Enter')
  await key('Control+k')
  await p.getByLabel('Display text').fill('Website')
  await p.getByLabel('URL').fill('javascript:alert(1)')
  await button('Apply')
  await p.getByRole('alert').waitFor()
  await p.getByLabel('URL').fill('https://example.org')
  await button('Apply')
  await body.locator('a').waitFor()
  await button('Done')
  await p.getByText('Revised', { exact: true }).click()
  await body.waitFor()
  await p.reload()
  await body.waitFor()
  assert.equal(await body.locator('input').count(), 5)
  assert.equal(await body.locator('input').first().isChecked(), false)
  assert.equal(
    await body.locator('a').getAttribute('href'),
    'https://example.org',
  )
  await body.locator('a').click()
  await button('Insert link')
  await p.getByLabel('URL').fill('https://example.org/edited')
  await button('Apply')
  await body.locator('a[href="https://example.org/edited"]').waitFor()
  await body.locator('a').click()
  await button('Insert link')
  await button('Remove link')
  assert.equal(await body.locator('a').count(), 0)
  await title.fill('Immediate edit')
  await p.goBack()
  await p.getByText('Immediate edit', { exact: true }).waitFor()
  await p.goForward()
  assert.equal(await title.inputValue(), 'Immediate edit')
})
test('image validation, undo, reload, duplicate and reversible Trash', async (t) => {
  const { p, button, body, title, key } = await start(t)
  await p.locator('.create-note').click()
  await body.waitFor()
  const picker = p.locator('[type=file]')
  const image = {
    name: 'note.png',
    mimeType: 'image/png',
    buffer: await p.locator('.return').screenshot(),
  }
  for (const buffer of [Buffer.from('invalid'), Buffer.alloc(5242881)]) {
    await picker.setInputFiles({ ...image, buffer })
    await p.getByRole('alert').click()
  }
  await picker.setInputFiles([image, image])
  const pictures = body.locator('.picture img')
  await pictures.nth(1).waitFor()
  await body.focus()
  await key('ControlOrMeta+a')
  await button('Clear formatting')
  assert.equal(await pictures.count(), 2)
  await pictures.first().click()
  await body.getByLabel('Remove image').first().click()
  assert.equal(await pictures.count(), 1)
  await body.focus()
  await key('ControlOrMeta+z')
  await pictures.nth(1).waitFor()
  await pictures.first().click()
  await body.getByLabel('Remove image').first().click()
  await p.waitForURL(/notes\/[\da-f-]{36}$/)
  await button('Note options')
  await button('Duplicate note')
  await p.waitForFunction(() =>
    globalThis.document.querySelector('textarea')?.value.includes('(copy)'),
  )
  await p.reload()
  await pictures.first().waitFor()
  assert.equal(await pictures.count(), 1)
  assert.ok(await pictures.first().evaluate((image) => image.naturalWidth > 0))
  assert.match(await title.inputValue(), /copy/)
  await button('Note options')
  await button('Move to Trash')
  await button('Undo')
  await p.getByText('Untitled note (copy)').waitFor()
})
test('failed Done retains body until retry succeeds', async (t) => {
  const { p, button, body } = await start(t)
  await p.locator('.create-note').click()
  await body.waitFor()
  await p.evaluate(() => {
    const prototype = globalThis.Storage.prototype
    const write = prototype.setItem
    prototype.setItem = function (key, value) {
      if (key.startsWith('monerkhata.note.')) throw Error('Quota')
      return write.call(this, key, value)
    }
    globalThis.recover = () => {
      prototype.setItem = write
    }
  })
  await body.fill('Keep this')
  await button('Done')
  await p.getByText('Save failed').waitFor()
  assert.equal(await body.innerText(), 'Keep this')
  await p.evaluate(() => globalThis.recover())
  await button('Retry')
  await button('Done')
  await p.getByText('Keep this').waitFor()
})

test('touch focus and first checklist tap work on notes ending in non-text blocks', async (t) => {
  const { p, body, title, key } = await start(t, true)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('.note-open[href="/notes/journal"]').tap()
  await title.tap()
  await key('Enter')
  await p.keyboard.insertText('বৃষ্টি ')
  await body
    .locator('p')
    .first()
    .getByText(/বৃষ্টি আজ/)
    .waitFor()
  await p.locator('.return').tap()
  await p.locator('.note-open[href="/notes/weekly"]').tap()
  await body.locator('input').first().tap()
  await p.locator('footer .primary').tap()
  await p.locator('.note-open[href="/notes/weekly"] .check-mark svg').waitFor()
})

test('mobile timestamps leave each action hit target clear', async (t) => {
  const { p, title } = await start(t, true)
  await p.locator('.create-note').tap()
  const buttons = p.locator('.editor-actions > button')
  await buttons.first().waitFor()
  const menu = p.locator('.editor-actions :popover-open')
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    for (const text of ['', 'MK45QA', 'আমার মনের খাতার কিছু কথা '.repeat(3)]) {
      if (text) await title.fill(text)
      await p.evaluate(() => globalThis.scrollTo(0, 0))
      const hits = await buttons.evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return (
            width >= 40 &&
            node.contains(
              node.ownerDocument.elementFromPoint(
                x + width / 2,
                y + height / 2,
              ),
            )
          )
        }),
      )
      assert.deepEqual(hits, [true, true, true])
      for (const i of [1, 0]) {
        const action = buttons.nth(i)
        for (const value of ['true', 'false']) {
          await action.tap()
          assert.equal(await action.getAttribute('aria-pressed'), value)
        }
      }
      await buttons.last().tap()
      await menu.waitFor()
      const box = await menu.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width)
      await p.touchscreen.tap(4, 4)
      await menu.waitFor({ state: 'hidden' })
      await buttons.last().tap()
      await menu.waitFor()
      await p.keyboard.press('Escape')
      assert.ok(await buttons.last().evaluate((n) => n.matches(':focus')))
      if (text) await p.waitForURL(/notes\/[\da-f-]{36}$/)
    }
  }
})

test('image presets, drag history, alignment and alt text survive duplication and restore', async (t) => {
  const { p, body, title, button, key } = await start(t)
  await p.locator('.create-note').click()
  await title.fill('MK45QA — Images')
  const file = {
    name: 'paper.png',
    mimeType: 'image/png',
    buffer: await p.screenshot(),
  }
  await p.locator('[type=file]').setInputFiles([file, file])
  const images = body.locator('.picture img')
  const frames = body.locator('.picture-frame')
  await images.nth(1).waitFor()
  await images.first().click()
  const preset = p.getByLabel('Image size')
  const column = (await body.boundingBox()).width
  for (const percent of [25, 50, 75, 100, '', 50]) {
    await preset.selectOption(String(percent))
    const box = await images.first().boundingBox()
    assert.ok(Math.abs(box.width - (column * (percent || 100)) / 100) < 1)
  }
  const handle = await body.locator('.resize-corner').boundingBox()
  await p.mouse.move(handle.x + 12, handle.y + 12)
  await p.mouse.down()
  await p.mouse.move(handle.x + 95, handle.y + 12, { steps: 12 })
  await p.mouse.up()
  const custom = await preset.inputValue()
  assert.ok(Number(custom) > 50)
  await button('Undo')
  assert.equal(await preset.inputValue(), '50')
  await button('Redo')
  assert.equal(await preset.inputValue(), custom)
  for (const side of ['left', 'center', 'right']) await button('Align ' + side)
  await button('Edit alternative text')
  await key('Escape')
  await p.locator('[aria-label="Edit alternative text"]:focus').waitFor()
  await button('Edit alternative text')
  await p.getByLabel('Alternative text', { exact: true }).fill('আমার মনের খাতা')
  await button('Save')
  await button('Undo')
  assert.equal(await images.first().getAttribute('alt'), '')
  await button('Redo')
  await key('Escape')
  await body.locator('.picture-tools').waitFor({ state: 'hidden' })
  await images.nth(1).click()
  await button('Align left')
  await button('Note options')
  await button('Duplicate note')
  await p.waitForFunction(() =>
    globalThis.document.querySelector('textarea')?.value.includes('(copy)'),
  )
  await p.reload()
  await images.nth(1).waitFor()
  assert.equal(await images.first().getAttribute('alt'), 'আমার মনের খাতা')
  assert.equal(await frames.first().getAttribute('data-align'), 'right')
  assert.equal(await frames.last().getAttribute('data-align'), 'left')
  await images.nth(1).click()
  await button('Remove image')
  await button('Note options')
  await button('Move to Trash')
  await p.locator('aside a[href="/trash"]').click()
  await p
    .getByRole('article', { name: 'MK45QA — Images (copy)' })
    .getByText('Restore')
    .click()
  await p.getByRole('link', { name: 'All Notes', exact: true }).click()
  for (const suffix of [' (copy)', '']) {
    await p.getByText('MK45QA — Images' + suffix, { exact: true }).click()
    await images.first().waitFor()
    assert.equal(await images.count(), suffix ? 1 : 2)
    await images.first().click()
    assert.equal(await preset.inputValue(), custom)
    assert.equal(await frames.first().getAttribute('data-align'), 'right')
    await button('Done')
  }
})

test('image write quota failure offers retry without claiming success', async (t) => {
  const { p, body, button } = await start(t)
  await p.locator('.create-note').click()
  await body.fill('Retain this text')
  await p.evaluate(() => {
    const prototype = globalThis.IDBObjectStore.prototype
    const add = prototype.add
    prototype.add = function () {
      prototype.add = add
      throw new globalThis.DOMException('Full', 'QuotaExceededError')
    }
  })
  await p.locator('[type=file]').setInputFiles({
    name: 'test.png',
    mimeType: 'image/png',
    buffer: await p.locator('.return').screenshot(),
  })
  await p.getByText('Image not added').waitFor()
  assert.equal(await body.locator('img').count(), 0)
  await button('Retry image')
  await body.locator('.picture img').waitFor()
  await button('Done')
  await p.getByText('Retain this text', { exact: true }).waitFor()
})

test('toolbar stays centered above the only divider without changing notebook type', async (t) => {
  const { p, body, button, key, title } = await start(t)
  await p.locator('.create-note').click()
  await title.fill('MK45QA — Editor Layout')
  await key('Enter')
  await p.keyboard.insertText('আমার মনের খাতার কিছু কথা')
  for (const [width, height, size, line] of [
    [320, 568, 18, 34],
    [360, 740, 18, 34],
    [390, 844, 18, 34],
    [430, 932, 18, 34],
    [768, 1024, 18.72, 35],
    [1024, 900, 20.8, 41],
    [1280, 900, 20.8, 41],
    [1470, 735, 20.8, 36],
    [1440, 900, 20.8, 41],
  ]) {
    await p.setViewportSize({ width, height })
    const toolbar = p.locator('.format')
    await p.waitForFunction(() => {
      const doc = globalThis.document
      return (
        parseInt(doc.documentElement.style.getPropertyValue('--editor-top')) ===
        doc.querySelector('.format-strip').offsetHeight + 10
      )
    })
    const rect = await toolbar.boundingBox()
    const page = await body.boundingBox()
    assert.ok(Math.abs(rect.x + rect.width / 2 - page.x - page.width / 2) < 1)
    assert.deepEqual(
      await body.evaluate((node) => {
        const css = globalThis.getComputedStyle
        const style = css(node)
        const border = (selector) =>
          css(node.ownerDocument.querySelector(selector)).borderBottomWidth
        return [
          style.fontSize,
          style.lineHeight,
          style.fontWeight,
          style.getPropertyValue('--spacing'),
          border('.byline'),
          border('.format-strip'),
        ]
      }),
      [size + 'px', line + 'px', '400', line + 'px', '0px', '1px'],
    )
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width)
    assert.ok(rect.height <= (width < 768 ? 100 : 48))
    const controls = await toolbar
      .locator('.format-group > button')
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return {
            name: node.getAttribute('aria-label'),
            x,
            y,
            width,
            height,
            hit: node.contains(
              node.ownerDocument.elementFromPoint(
                x + width / 2,
                y + height / 2,
              ),
            ),
          }
        }),
      )
    assert.deepEqual(
      controls.map(({ name }) => name),
      [
        'Paragraph style: Normal paragraph',
        'Bold',
        'Italic',
        'Underline',
        'Checklist',
        'Bullet list',
        'Numbered list',
        'Insert link',
        'Insert image',
        'Undo',
        'Redo',
        'Clear formatting',
      ],
    )
    assert.equal(new Set(controls.map(({ y }) => y)).size, width < 768 ? 2 : 1)
    for (const [i, control] of controls.entries()) {
      assert.ok(control.hit && control.width >= 32 && control.height >= 36)
      const prev = controls[i - 1]
      if (prev && prev.y === control.y)
        assert.ok(control.x >= prev.x + prev.width + 4)
    }
    await button('Paragraph style: Normal paragraph')
    const menu = toolbar.locator(':popover-open')
    await menu.locator('button:focus').waitFor()
    const box = await menu.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= width)
    assert.ok(box.y >= 0 && box.y + box.height <= height)
    await key('Escape')
    assert.equal((await toolbar.boundingBox()).x, rect.x)
  }
})

test('desktop toolbar and keyboard share checklist history', async (t) => {
  const { p, button, body, key } = await start(t)
  await p.locator('.create-note').click()
  await body.waitFor()
  const undo = p.getByRole('button', { name: 'Undo', exact: true })
  assert.ok(await undo.isDisabled())
  await body.click()
  await button('Bold')
  await p.keyboard.insertText('নতুন ডিজাইন তৈরি করা')
  await button('Checklist')
  const check = body.locator('input')
  await check.check()
  await button('Undo')
  assert.equal(await check.isChecked(), false)
  await button('Redo')
  assert.equal(await check.isChecked(), true)
  await body.focus()
  await key('ControlOrMeta+z')
  assert.equal(await check.isChecked(), false)
  await key('ControlOrMeta+Shift+z')
  assert.equal(await check.isChecked(), true)
  assert.ok(
    await p.getByRole('button', { name: 'Redo', exact: true }).isDisabled(),
  )
})

test('paragraph style follows keyboard, cursor, clear, history and reload', async (t) => {
  const { p, body, button, key } = await start(t)
  await p.locator('.create-note').click()
  await body.click()
  await p.keyboard.insertText('Alpha বাংলা')
  await key('ControlOrMeta+a')
  const trigger = p.locator('.format .menu-trigger')
  const style = async (name) => {
    await trigger.click()
    await button(name)
    await p.locator('.tiptap:focus').waitFor()
    assert.equal(await trigger.innerText(), name)
  }
  await trigger.press('ArrowDown')
  await p.locator('.format :popover-open button:focus').waitFor()
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  await key('ArrowDown')
  await key('Enter')
  await body.locator('h2').waitFor()
  await style('Heading 2')
  await style('Heading 3')
  await button('Undo')
  assert.equal(await trigger.innerText(), 'Heading 2')
  await button('Redo')
  assert.equal(await trigger.innerText(), 'Heading 3')
  assert.equal(
    await p.evaluate(() => globalThis.getSelection().toString()),
    'Alpha বাংলা',
  )
  await style('Normal paragraph')
  await key('ControlOrMeta+Alt+2')
  await body.locator('h2').waitFor()
  assert.equal(await trigger.innerText(), 'Heading 2')
  await key('ArrowRight')
  await key('Enter')
  await p.keyboard.insertText('Second')
  await style('Heading 3')
  await body.locator('h2').click()
  assert.equal(await trigger.innerText(), 'Heading 2')
  await body.locator('h3').click()
  await button('Clear formatting')
  assert.equal(await trigger.innerText(), 'Normal paragraph')
  await button('Undo')
  assert.equal(await trigger.innerText(), 'Heading 3')
  await button('Redo')
  assert.equal(await trigger.innerText(), 'Normal paragraph')
  await p.waitForURL(/notes\/[\da-f-]{36}$/)
  await p.getByText('Saved', { exact: true }).waitFor()
  await p.reload()
  await body.locator('h2').waitFor()
  assert.equal(await trigger.innerText(), 'Heading 2')
})

test('direct list conversions preserve selected lines and clear restores on undo', async (t) => {
  const { p, body, button, key } = await start(t)
  await p.locator('.create-note').click()
  await body.click()
  await p.keyboard.insertText('First')
  await key('Enter')
  await p.keyboard.insertText('Second')
  await key('ControlOrMeta+a')
  for (const name of [
    'Checklist',
    'Bullet list',
    'Numbered list',
    'Checklist',
    'Numbered list',
    'Bullet list',
    'Checklist',
  ]) {
    await button(name)
    assert.equal(
      await p
        .getByRole('button', { name, exact: true })
        .getAttribute('aria-pressed'),
      'true',
    )
    assert.equal(await body.locator('ul, ol').count(), 1)
    assert.deepEqual(await body.locator('li p').allTextContents(), [
      'First',
      'Second',
    ])
    assert.equal(
      await body.locator('input').count(),
      name === 'Checklist' ? 2 : 0,
    )
  }
  await button('Undo')
  assert.equal(await body.locator('ul:not([data-type]) > li').count(), 2)
  await button('Redo')
  assert.equal(await body.locator('input').count(), 2)
  await button('Clear formatting')
  assert.equal(await body.locator('li').count(), 0)
  await button('Undo')
  assert.equal(await body.locator('input').count(), 2)
  await button('Checklist')
  for (const name of ['Bullet list', 'Numbered list']) {
    await button(name)
    assert.equal(await body.locator('li').count(), 2)
    await button(name)
    assert.equal(await body.locator('li').count(), 0)
  }
})

test('simultaneous marks stay separated and clear together', async (t) => {
  const { p, body, button, key } = await start(t)
  await p.locator('.create-note').click()
  await body.click()
  await p.keyboard.insertText('Keep this')
  await key('ControlOrMeta+a')
  for (const name of ['Bold', 'Italic', 'Underline']) await button(name)
  for (const theme of ['paper', 'dark']) {
    await p.evaluate(
      (value) => (globalThis.document.documentElement.dataset.theme = value),
      theme,
    )
    const active = await p
      .locator('.format-group > [aria-pressed=true]')
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const css = globalThis.getComputedStyle(node)
          const { left, right } = node.getBoundingClientRect()
          return {
            left,
            right,
            color: css.backgroundColor,
            radius: parseFloat(css.borderRadius),
          }
        }),
      )
    assert.equal(active.length, 3)
    for (const [index, item] of active.entries()) {
      assert.notEqual(item.color, 'rgba(0, 0, 0, 0)')
      assert.ok(item.radius >= 6)
      if (index) assert.ok(item.left - active[index - 1].right >= 4)
    }
  }
  await button('Clear formatting')
  assert.equal(await body.locator('strong, em, u').count(), 0)
  assert.equal(await body.innerText(), 'Keep this')
  await button('Undo')
  assert.equal(await body.locator('strong, em, u').count(), 3)
})

test('formatted paste and touch editing keep the caret below the sticky toolbar', async (t) => {
  const { p, body, key } = await start(t, true)
  await p.setViewportSize({ width: 320, height: 568 })
  await p.locator('.create-note').tap()
  await body.tap()
  await body.evaluate((node) => {
    const clipboardData = new globalThis.DataTransfer()
    clipboardData.setData('text/html', '<h3>বাংলা</h3><h2>English</h2>')
    node.dispatchEvent(
      new globalThis.ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await body.locator('h2').waitFor()
  const trigger = p.locator('.format .menu-trigger')
  assert.equal(await trigger.innerText(), 'Heading 2')
  await trigger.tap()
  await p.locator('.format :popover-open button:focus').waitFor()
  await p.touchscreen.tap(4, 4)
  await p.locator('.format :popover-open').waitFor({ state: 'hidden' })
  await body.locator('h2').tap()
  await key('ArrowDown')
  await p.setViewportSize({ width: 320, height: 340 })
  await p.keyboard.insertText('লেখা English '.repeat(60))
  await key('Enter')
  await p.keyboard.insertText('End')
  await p.waitForFunction(() => {
    const doc = globalThis.document
    const bar = doc.querySelector('.format-strip').getBoundingClientRect()
    const caret = globalThis
      .getSelection()
      .getRangeAt(0)
      .getBoundingClientRect()
    return (
      bar.top === 0 &&
      caret.top > bar.bottom &&
      caret.bottom <= globalThis.innerHeight
    )
  })
})
