import test from 'node:test'
import assert from 'node:assert/strict'
import { createDraft } from '../src/editor/draft.js'
import { blankNote } from '../src/editor/document.js'
test('disabling autosave cancels the scheduled write and re-enabling flushes the latest edit', async () => {
  const writes = []
  const draft = createDraft(
    blankNote(),
    { failed: new Map(), save: (n) => writes.push(n) },
    true,
  )
  draft.change({ title: 'pending' })
  draft.setAutoSave(false)
  draft.change({ title: 'manual' })
  await new Promise((resolve) => globalThis.setTimeout(resolve, 950))
  assert.equal(writes.length, 0)
  assert.ok(draft.isDirty())
  draft.setAutoSave(true)
  await new Promise((resolve) => globalThis.setTimeout(resolve, 950))
  assert.equal(writes.length, 1)
  assert.equal(writes[0].title, 'manual')
  assert.ok(draft.flush())
  assert.equal(writes.length, 1)
})
