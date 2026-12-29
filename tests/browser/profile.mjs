import { Buffer } from 'node:buffer'
import assert from 'node:assert/strict'
import test from 'node:test'
import { openDemo } from './demo.mjs'
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function start(t) {
  const p = await openDemo(t, '/login')
  p.setDefaultTimeout(5000)
  await p.fill('[name=email]', 'demo@monerkhata.test')
  await p.fill('[name=password]', 'Demo1234')
  await p.click('form .primary')
  await p.locator('aside .account-line>a').click()
  return p
}
test('profile validates, navigates safely and synchronizes bilingual names', async (t) => {
  const p = await start(t)
  const name = p.getByLabel('Full name'),
    bio = p.getByLabel('Bio')
  assert.equal(await p.getByLabel('Email address').isEditable(), false)
  for (const value of ['', '  ', 'a'.repeat(81)]) {
    await name.fill(value)
    assert.ok(await p.locator('.profile .primary').isDisabled())
  }
  await name.fill('  রাকিব Test  ')
  await bio.fill('x'.repeat(251))
  assert.equal((await bio.inputValue()).length, 250)
  await bio.fill('বাংলা\nHello')
  await click(p, 'Save changes')
  await p.locator('aside [title="রাকিব Test"]').waitFor()
  assert.equal(
    await p.locator('.mobile-bar>.menu-trigger .avatar').textContent(),
    'রাT',
  )
  await bio.fill('discard')
  await p.locator('aside nav>a[href="/settings"]').click()
  await click(p, 'Keep editing')
  await click(p, 'Cancel')
  assert.equal(await bio.inputValue(), 'বাংলা\nHello')
  await name.fill('Discard')
  await p.locator('aside nav>a[href="/settings"]').click()
  await click(p, 'Discard changes')
  await p.waitForURL('**/settings')
  await p.goto('/profile')
  assert.equal(await name.inputValue(), 'রাকিব Test')
  assert.equal(await bio.inputValue(), 'বাংলা\nHello')
})
async function synthetic(p, mimeType) {
  const data = await p.evaluate((type) => {
    const c = globalThis.document.createElement('canvas')
    c.width = type === 'image/png' ? 640 : 320
    c.height = type === 'image/png' ? 320 : 640
    const g = c.getContext('2d')
    g.fillStyle = 'orange'
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = 'green'
    g.fillRect(0, 0, 180, 250)
    return c.toDataURL(type).split(',')[1]
  }, mimeType)
  return {
    name: 'sample.' + mimeType.split('/')[1],
    mimeType,
    buffer: Buffer.from(data, 'base64'),
  }
}
test('cropping, cancellation and failed replacement preserve the original avatar', async (t) => {
  const p = await start(t)
  const file = p.locator('input[type=file]')
  const photo = p.locator('.profile .avatar img')
  const metadata = () =>
    p.evaluate(() =>
      JSON.parse(globalThis.localStorage.getItem('monerkhata.profile.v1.demo')),
    )
  await click(p, 'Change photo')
  await file.setInputFiles([])
  for (const [mimeType, buffer] of [
    ['text/plain', Buffer.from('abc')],
    ['image/png', Buffer.alloc(5242881)],
    ['image/jpeg', Buffer.from([255, 216, 255, 2])],
  ]) {
    await file.setInputFiles({ name: 'bad.jpg', mimeType, buffer })
    await p.locator('dialog [role=alert]').waitFor()
  }
  await file.setInputFiles(await synthetic(p, 'image/jpeg'))
  await p.locator('.crop').waitFor()
  await click(p.locator('dialog[open]'), 'Cancel')
  await click(p, 'Change photo')
  await file.setInputFiles(await synthetic(p, 'image/png'))
  const canvas = p.locator('.crop')
  await canvas.press('ArrowLeft')
  await p.getByLabel('Zoom').fill('2')
  await click(p, 'Reset')
  const box = await canvas.boundingBox()
  await p.mouse.move(box.x + 60, box.y + 60)
  await p.mouse.down()
  await p.mouse.move(box.x + 130, box.y + 60)
  await p.mouse.up()
  await click(p, 'Apply photo')
  await photo.waitFor()
  assert.equal(await metadata(), null)
  await click(p, 'Save changes')
  await p.locator('aside .avatar img').waitFor()
  const saved = await metadata()
  assert.match(saved.avatar, /^avatar:/)
  await p.reload()
  await photo.waitFor()
  await click(p, 'Change photo')
  await file.setInputFiles(await synthetic(p, 'image/webp'))
  await click(p, 'Apply photo')
  await p.evaluate(() => {
    const proto = globalThis.IDBObjectStore.prototype
    const add = proto.add
    proto.add = function () {
      throw Error('Write blocked')
    }
    globalThis.allowWrites = () => {
      proto.add = add
    }
  })
  await click(p, 'Save changes')
  await p.locator('.profile [role=alert]').waitFor()
  assert.deepEqual(await metadata(), saved)
  await p.evaluate(() => globalThis.allowWrites())
  await p.evaluate(() => {
    const proto = globalThis.Storage.prototype,
      write = proto.setItem
    proto.setItem = function (k, v) {
      if (k.startsWith('monerkhata.profile.')) throw Error('quota')
      return write.call(this, k, v)
    }
    globalThis.restore = () => {
      proto.setItem = write
    }
  })
  await click(p, 'Save changes')
  await p.locator('.profile [role=alert]').waitFor()
  assert.deepEqual(await metadata(), saved)
  await p.evaluate(() => globalThis.restore())
  await click(p, 'Cancel')
  await p.reload()
  await photo.waitFor()
  for (const action of ['Cancel', 'Save changes']) {
    await click(p, 'Change photo')
    await click(p, 'Remove photo')
    await photo.waitFor({ state: 'detached' })
    await click(p, action)
    if (action === 'Cancel') await photo.waitFor()
  }
  await p.reload()
  await p.locator('.profile .avatar').waitFor()
  assert.equal((await metadata()).avatar, null)
})
test('discarding a manual image removal and emptying Trash preserve independently owned photos', async (t) => {
  const p = await start(t)
  const image = await synthetic(p, 'image/png')
  await click(p, 'Change photo')
  await p.locator('[type=file]').setInputFiles(image)
  await click(p, 'Apply photo')
  await click(p, 'Save changes')
  await p.locator('aside .avatar img').waitFor()
  await p.locator('aside nav>a[href="/settings"]').click()
  await p.getByRole('switch').click()
  await p.locator('aside nav>a:not(.wordmark)[href="/notes"]').click()
  await p.locator('.create-note').click()
  await p.getByLabel('Note title').fill('Temporary')
  await p.locator('[type=file]').setInputFiles(image)
  const picture = p.locator('.picture img')
  await picture.waitFor()
  await click(p, 'Save')
  await p.waitForURL(/notes\/[\da-f-]{36}$/)
  await picture.click()
  await click(p, 'Remove image')
  await p.locator('.return').click()
  await click(p, 'Discard changes')
  await p.getByText('Temporary', { exact: true }).click()
  await picture.waitFor()
  await click(p, 'Note options')
  await click(p, 'Move to Trash')
  await p.waitForURL('**/notes')
  await p.locator('aside nav>a[href="/trash"]').click()
  await p.locator('.empty-trash').click()
  await p.locator('dialog[open] .danger').click()
  await p.locator('.trash .empty').waitFor()
  await p.goto('/profile')
  await p.locator('.profile .avatar img').waitFor()
})

test('Save and leave persists the profile before navigating', async (t) => {
  const p = await start(t)
  await p.getByLabel('Bio').fill('MK7QA — বাংলায় লেখা')
  await p.locator('aside nav>a[href="/settings"]').click()
  await click(p, 'Save and leave')
  await p.waitForURL('**/settings')
  await p.goto('/profile')
  assert.equal(await p.getByLabel('Bio').inputValue(), 'MK7QA — বাংলায় লেখা')
})
