import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  migrate,
  describe,
  meaningful,
  blankNote,
  duplicate,
  safeLink,
} from '../src/editor/document.js'
import { createRepository } from '../src/services/noteRepository.js'
import { createDraft } from '../src/editor/draft.js'

function database() {
  const data = new Map()
  return {
    get length() {
      return data.size
    },
    key: (i) => [...data.keys()][i],
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }
}
test('migration preserves sample IDs, task states and readable list prefixes', () => {
  const note = migrate({
    ...blankNote(),
    doc: null,
    checklist: ['১০ মিনিট', { checked: true, text: 'Call' }],
    image: 'example',
  })
  assert.equal(migrate(note), note)
  assert.deepEqual(describe(note.doc), {
    content: '[ ] ১০ মিনিট\n[x] Call',
    checklist: [
      { text: '১০ মিনিট', checked: false },
      { text: 'Call', checked: true },
    ],
    images: ['sample:' + note.id],
  })
  const list = migrate({ content: '•  One\n•  Two', checklist: [] })
  assert.equal(describe(list.doc).content, '•  One\n•  Two')
})
test('whitespace and empty lists stay drafts but titles, tasks and pictures count', () => {
  const empty = migrate({ content: '', checklist: ['  '] })
  assert.equal(meaningful('', empty.doc), false)
  assert.equal(meaningful('Title', empty.doc), true)
  assert.ok(meaningful('', migrate({ content: '', checklist: ['Task'] }).doc))
  assert.ok(meaningful('', { type: 'doc', content: [{ type: 'image' }] }))
})
test('independent copies share stable image keys and survive reload', () => {
  const db = database(),
    repo = createRepository([], () => db)
  const original = blankNote()
  const src = 'local:' + original.id
  original.doc.content.push({ type: 'image', attrs: { src } })
  const copy = duplicate(original)
  copy.title = 'Changed'
  assert.notEqual(original.id, copy.id)
  assert.notEqual(original.title, copy.title)
  assert.notEqual(original.doc, copy.doc)
  for (const n of [original, copy]) assert.ok(repo.save(n))
  assert.deepEqual(
    createRepository([], () => db)
      .read()
      .map((n) => n.imageKey),
    [src, src],
  )
})
test('autosave coalesces changes and no late timer replaces an explicit flush', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const db = database(),
    repo = createRepository([], () => db)
  const draft = createDraft(blankNote(), repo, true)
  draft.change({ title: ' ' })
  draft.flush()
  assert.equal(db.length, 0)
  draft.change({ title: 'A' })
  t.mock.timers.tick(600)
  draft.change({ title: 'B' })
  t.mock.timers.tick(600)
  assert.equal(db.length, 0)
  t.mock.timers.tick(300)
  assert.equal(repo.read()[0].title, 'B')
  draft.change({ title: 'C' })
  draft.flush()
  t.mock.timers.tick(6000)
  assert.equal(repo.read()[0].title, 'C')
  assert.equal(db.length, 1)
})
test('failed writes retain edits for retry and stale tabs cannot overwrite a newer save', () => {
  const db = database(),
    write = db.setItem
  const original = blankNote()
  const repo = createRepository([original], () => db)
  const other = createRepository([original], () => db)
  db.setItem = () => {
    throw Error('Quota')
  }
  const draft = createDraft(original, repo, false)
  draft.change({ title: 'Recover me' })
  assert.equal(draft.flush(), false)
  assert.equal(draft.read().status, 'Save failed')
  db.setItem = write
  assert.ok(draft.flush())
  assert.equal(other.save(original), false)
  assert.equal(
    createRepository([original], () => db).read()[0].title,
    'Recover me',
  )
})
test('invalid links and unreadable stored data are rejected without destructive reseeding', () => {
  for (const value of [
    'javascript:alert(1)',
    'data:text/html,x',
    '/relative',
    'https://',
  ])
    assert.equal(safeLink(value), false)
  assert.ok(safeLink('https://example.org/'))
  const db = database()
  const key = 'monerkhata.note.v1.weekly'
  db.setItem(key, 'bad')
  const repo = createRepository([{ ...blankNote(), id: 'weekly' }], () => db)
  assert.ok(repo.warning)
  assert.equal(repo.read().length, 0)
  assert.equal(db.getItem(key), 'bad')
})

test('refresh reconciles tabs and failed card actions leave the stored state intact', () => {
  const db = database()
  const original = blankNote(),
    first = createRepository([original], () => db),
    second = createRepository([original], () => db)
  const updated = { ...original, isFavorite: true, deletedAt: '2026-05-01' }
  assert.ok(first.save(updated))
  assert.equal(
    second.save({ ...original, title: 'old' }, { retainDraft: false }),
    false,
  )
  second.refresh()
  const current = second.read()[0]
  assert.equal(current.isFavorite, true)
  assert.equal(current.deletedAt, updated.deletedAt)
  db.setItem = () => {
    throw Error('quota')
  }
  assert.equal(
    second.save({ ...current, deletedAt: null }, { retainDraft: false }),
    false,
  )
  assert.equal(second.read()[0], current)
  assert.equal(second.failed.size, 0)
  assert.equal(second.save({ ...current, id: '' }), false)
})

test('picture cleanup considers nested, repeated, malformed and shared references', async () => {
  const { orphanedPictures } = await import('../src/services/imageCleanup.js')
  const image = (src) => ({ type: 'image', attrs: { src } })
  const note = (...content) => ({ doc: { content } })
  const removed = note({
    type: 'listItem',
    content: [
      image('local:a'),
      image('local:b'),
      image('local:a'),
      image('local:c'),
      image('sample:d'),
      null,
      { type: 'image' },
    ],
  })
  const active = note(image('local:b'))
  const trashed = { ...note(image('local:c')), deletedAt: '2026-01-01' }
  assert.deepEqual(
    orphanedPictures([removed, {}, removed], [active, trashed]),
    ['local:a'],
  )
  assert.deepEqual(orphanedPictures([removed, trashed], [active]), [
    'local:a',
    'local:c',
  ])
})

test('confirmed deletion validates identities, rejects restored notes and blocks stale writers', async () => {
  const db = database(),
    active = blankNote(),
    trash = { ...blankNote(), deletedAt: '2026-01-02' }
  const open = () => createRepository([active, trash], () => db)
  const repo = open(),
    other = open()
  const [a, b] = repo.read()
  for (const input of [[a], [b, b], [], [{}], [{ ...b }]])
    assert.equal(await repo.deleteForever(input), 'changed')
  assert.ok(other.save({ ...trash, deletedAt: null }))
  assert.equal(await repo.deleteForever([b]), 'changed')
  assert.equal(repo.read()[1].deletedAt, null)
  assert.ok(repo.save(trash))
  assert.equal(await repo.deleteForever([repo.read()[1]]), 'deleted')
  assert.equal(
    other.save({ ...trash, title: 'Stale' }, { retainDraft: false }),
    false,
  )
  assert.deepEqual(
    open()
      .read()
      .map((n) => n.id),
    [active.id],
  )
  assert.equal(db.getItem('monerkhata.note.v1.' + trash.id), null)
})

test('bulk deletion revalidates hidden items, fails atomically and persists a fully empty collection', async () => {
  const db = database(),
    seeds = [blankNote(), blankNote()].map((n) => ({
      ...n,
      deletedAt: '2026-02-02',
    }))
  const open = () => createRepository(seeds, () => db)
  const repo = open(),
    confirmed = repo.read(),
    bulk = { all: true }
  assert.ok(open().save({ ...blankNote(), deletedAt: '2026-02-03' }))
  assert.equal(await repo.deleteForever(confirmed, bulk), 'changed')
  const all = repo.read(),
    set = db.setItem
  assert.equal(all.length, 3)
  db.setItem = () => {
    throw Error('quota')
  }
  assert.equal(await repo.deleteForever(all, bulk), 'failed')
  assert.equal(open().read().length, 3)
  db.setItem = set
  assert.equal(await repo.deleteForever(all, bulk), 'deleted')
  assert.deepEqual(open().read(), [])
  assert.equal(open().save(seeds[0], { retainDraft: false }), false)
  db.setItem('monerkhata.removed.v1', 'bad')
  assert.ok(open().warning)
  assert.deepEqual(open().read(), [])
})

test('property undo preserves later content, detects repeated flag cycles and expires at deletion', async () => {
  const db = database(),
    n = blankNote(),
    repo = createRepository([n], () => db)
  const pin = await repo.change(n.id, 'pin')
  const first = await repo.change(n.id, 'favorite')
  await repo.change(n.id, 'favorite')
  const latest = await repo.change(n.id, 'favorite')
  assert.ok(repo.save({ ...repo.read()[0], title: 'New title' }))
  assert.equal(await repo.undo(first), false)
  assert.ok(await repo.undo(latest))
  assert.equal(await repo.undo(latest), false)
  assert.ok(await repo.undo(pin))
  assert.equal(repo.read()[0].title, 'New title')
  const move = await repo.change(n.id, 'trash')
  const restore = await repo.change(n.id, 'restore')
  assert.equal(await repo.undo(move), false)
  assert.ok(await repo.undo(restore))
  assert.equal(repo.read()[0].deletedAt, move.expected)
  assert.ok(await repo.change(n.id, 'restore'))
  const removed = await repo.change(n.id, 'trash')
  assert.equal(await repo.deleteForever(repo.read()), 'deleted')
  assert.equal(await repo.undo(removed), false)
  assert.deepEqual(repo.read(), [])
})

test('a stale autosave stays recoverable without reviving a deleted note or overriding a newer revision', async () => {
  const db = database(),
    original = blankNote()
  const open = () => createRepository([original], () => db)
  const editor = open(),
    other = open()
  const draft = createDraft(original, editor, false)
  draft.change({ title: 'Pending' })
  await other.change(original.id, 'trash')
  assert.equal(await other.deleteForever(other.read()), 'deleted')
  assert.equal(draft.flush(), false)
  editor.refresh()
  assert.deepEqual(editor.read(), [])
  assert.deepEqual(open().read(), [])
  const { note } = editor.failed.get(original.id)
  assert.equal(note.title, 'Pending')
  assert.equal(editor.save(note), false)
  const copy = editor.duplicate(note, { recover: true })
  assert.notEqual(copy.id, original.id)
  assert.equal(editor.failed.size, 0)
  assert.deepEqual(
    open()
      .read()
      .map((n) => n.title),
    ['Pending (copy)'],
  )
  const stale = open()
  assert.ok(editor.save({ ...copy, title: 'Newer' }))
  assert.equal(stale.save({ ...copy, title: 'Old' }), false)
  stale.refresh()
  assert.equal(stale.save(stale.failed.get(copy.id).note), false)
  assert.equal(open().read()[0].title, 'Newer')
})

test('a failed storage refresh preserves the last readable revision until retry', () => {
  const db = database()
  let blocked = false
  const repo = createRepository([], () => {
    if (blocked) throw Error('denied')
    return db
  })
  const note = blankNote()
  note.title = 'MK7QA — বাংলা পরীক্ষার নোট'
  assert.ok(repo.save(note))
  const [saved] = repo.read()
  blocked = true
  repo.refresh()
  assert.ok(repo.warning)
  assert.equal(repo.read()[0], saved)
  blocked = false
  repo.refresh()
  assert.equal(repo.warning, '')
  assert.equal(repo.read()[0], saved)
})

test('malformed descendants never replace a record with its sample', () => {
  const db = database()
  const sample = blankNote()
  const key = 'monerkhata.note.v1.' + sample.id
  for (const content of [false, 0, '', {}, [null]]) {
    const raw = JSON.stringify({
      ...sample,
      doc: { type: 'doc', content: [{ type: 'paragraph', content }] },
    })
    db.setItem(key, raw)
    const repo = createRepository([sample], () => db)
    assert.ok(repo.warning)
    assert.deepEqual(repo.read(), [])
    assert.equal(db.getItem(key), raw)
  }
})

test('two accounts and the old demo can save and purge the same note ID independently', async () => {
  const db = database()
  const open = (scope) => createRepository([], () => db, scope)
  const note = blankNote()
  for (const owner of ['', 'first.', 'second.'])
    assert.ok(open(owner).save({ ...note, title: owner || 'legacy' }))
  const first = open('first.')
  assert.equal(first.read()[0].title, 'first.')
  await first.change(note.id, 'trash')
  assert.equal(await first.deleteForever(first.read()), 'deleted')
  assert.deepEqual(open('first.').read(), [])
  assert.deepEqual(
    open('second.')
      .read()
      .map((n) => n.title),
    ['second.'],
  )
  assert.deepEqual(
    open('')
      .read()
      .map((n) => n.title),
    ['legacy'],
  )
})

test('favorite and trash changes stay with their owner across refresh and demo use', async () => {
  const databaseFixture = database()
  const open = (scope) => createRepository([], () => databaseFixture, scope)
  const note = blankNote()
  const first = open('monerkhata.user.first.')
  const second = open('monerkhata.user.second.')
  const demo = open('')
  for (const owner of [first, second, demo])
    assert.ok(owner.save({ ...note, title: owner.scope || 'demo' }))
  await first.change(note.id, 'favorite')
  await second.change(note.id, 'trash')
  for (const owner of [first, second, demo]) {
    owner.refresh()
    const [saved] = open(owner.scope).read()
    assert.equal(saved.title, owner.scope || 'demo')
    assert.equal(saved.isFavorite, owner === first)
    assert.equal(Boolean(saved.deletedAt), owner === second)
  }
})
