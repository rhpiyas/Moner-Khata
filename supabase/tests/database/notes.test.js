import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, bob, missing, one, rejects, rows } from './fixture.js'

const paragraph = { type: 'paragraph', content: [] }
const blank = { type: 'doc', content: [paragraph] }
const noteId = '00000000-0000-4000-8000-000000000010'
const insert = 'INSERT INTO notes (user_id, doc) VALUES ($1, $2)'

test('note defaults and independent UUIDs for multiple notes and owners', async () => {
  const ids = new Set()
  for (const owner of [alice, alice, bob]) {
    const { id } = await one('INSERT INTO notes (user_id) VALUES ($1) RETURNING id', [owner])
    assert.ok(id && id !== owner && !ids.has(id))
    ids.add(id)
    assert.deepEqual(await one(`
      SELECT user_id, title, doc, is_pinned, is_favorite, deleted_at,
             created_at = now() AND updated_at = now() AS initialized
      FROM notes WHERE id = $1
    `, [id]), {
      user_id: owner, title: '', doc: blank, is_pinned: false, is_favorite: false,
      deleted_at: null, initialized: true,
    })
  }
})

test('explicit ID, duplicate titles, bilingual edits and permanent deletion', async () => {
  await rows("INSERT INTO notes (id, user_id, title) VALUES ($1, $2, 'Draft')", [noteId, alice])
  await rows("INSERT INTO notes (user_id, title) VALUES ($1, 'Draft')", [alice])
  assert.deepEqual(await rows('SELECT user_id, title FROM notes'),
    Array(2).fill({ user_id: alice, title: 'Draft' }))
  await rows("UPDATE notes SET title = 'খসড়া' WHERE id = $1", [noteId])
  assert.deepEqual(await one('SELECT title, user_id FROM notes WHERE id = $1', [noteId]),
    { title: 'খসড়া', user_id: alice })
  await rows('DELETE FROM notes WHERE id = $1', [noteId])
  assert.deepEqual(await one('SELECT title, user_id FROM notes'), { title: 'Draft', user_id: alice })
  assert.deepEqual(await one('SELECT id FROM auth.users WHERE id = $1', [alice]), { id: alice })
})

test('duplicate note ID fails even with a different owner', async () => {
  const sql = 'INSERT INTO notes (id, user_id) VALUES ($1, $2)'
  await rows(sql, [noteId, alice])
  await rejects(sql, [noteId, bob], { code: '23505', constraint: 'notes_pkey' })
})

test('note owner must exist', () =>
  rejects('INSERT INTO notes (user_id) VALUES ($1)', [missing],
    { code: '23503', constraint: 'notes_user_id_fkey' }))

test('note owner is required', () =>
  rejects('INSERT INTO notes DEFAULT VALUES', [], { code: '23502', column: 'user_id' }))

for (const column of ['title', 'doc', 'is_pinned', 'is_favorite']) {
  test(`note rejects SQL NULL in ${column}`, () =>
    rejects(`INSERT INTO notes (user_id, ${column}) VALUES ($1, NULL)`, [alice],
      { code: '23502', column }))
}

const text = (text) => ({ type: 'text', text })
const rich = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [text('Journal')] },
    { type: 'heading', attrs: { level: 3 }, content: [text('দিনলিপি')] },
    { type: 'paragraph', content: [
      { ...text('বাংলা'), marks: ['bold', 'italic', 'underline'].map(type => ({ type })) },
      { ...text('link'), marks: [{ type: 'link', attrs: { href: 'https://example.org/' } }] },
    ] },
    { type: 'taskList', content: [false, true].map(checked => ({
      type: 'taskItem', attrs: { checked }, content: [paragraph],
    })) },
    ...['bulletList', 'orderedList'].map(type => ({
      type, content: [{ type: 'listItem', content: [paragraph] }],
    })),
    { type: 'image', attrs: { src: 'local:fixture', width: 320, align: 'center' } },
  ],
}

for (const [name, doc] of Object.entries({ empty: { type: 'doc', content: [] }, blank, rich })) {
  test(`JSONB round trip for ${name} document`, async () => {
    await rows(insert, [alice, JSON.stringify(doc)])
    assert.deepEqual(await one('SELECT user_id, doc FROM notes'), { user_id: alice, doc })
  })
}

for (const doc of [
  {}, [], null, 7, 'text', { content: [] }, { type: 'doc' },
  { type: 'paragraph', content: [] }, { type: null, content: [] },
  { type: 'doc', content: 'text' }, { type: 'doc', content: {} }, { type: 'doc', content: null },
]) {
  const json = JSON.stringify(doc)
  test(`document check rejects ${json}`, () =>
    rejects(insert, [alice, json], { code: '23514', constraint: 'notes_doc_structure_check' }))
}

test('pin and favorite change independently across all four states', async () => {
  await rows('INSERT INTO notes (user_id) VALUES ($1)', [alice])
  for (const [edit, pinned, favorite] of [
    ['is_pinned = true', true, false],
    ['is_favorite = true', true, true],
    ['is_pinned = false', false, true],
    ['is_favorite = false', false, false],
  ]) {
    const note = await one(`UPDATE notes SET ${edit} RETURNING user_id, is_pinned, is_favorite`)
    assert.deepEqual(note, { user_id: alice, is_pinned: pinned, is_favorite: favorite })
  }
})

test('Trash, restore and purge preserve other notes and filter collections by owner', async () => {
  const note = await one(`
    INSERT INTO notes (user_id, title, doc, is_pinned, is_favorite)
    VALUES ($1, 'Keep', $2, true, true) RETURNING *
  `, [alice, JSON.stringify(rich)])
  assert.equal(note.user_id, alice)
  assert.equal(note.deleted_at, null)
  const others = await rows(`
    INSERT INTO notes (user_id, is_favorite) VALUES ($1, false), ($2, true) RETURNING *
  `, [alice, bob])
  assert.deepEqual(others.map(n => n.user_id), [alice, bob])

  async function collections(active, favorites, trash) {
    const list = condition => rows(`
      SELECT title FROM notes WHERE user_id = $1 AND ${condition} ORDER BY title
    `, [alice])
    const titles = names => names.map(title => ({ title }))
    assert.deepEqual(await list('deleted_at IS NULL'), titles(active))
    assert.deepEqual(await list('deleted_at IS NULL AND is_favorite'), titles(favorites))
    assert.deepEqual(await list('deleted_at IS NOT NULL'), titles(trash))
  }
  const move = value => one(`UPDATE notes SET deleted_at = ${value} WHERE id = $1 RETURNING *`, [note.id])
  await collections(['', 'Keep'], ['Keep'], [])
  const trashed = await move('now()')
  assert.ok(trashed.deleted_at)
  assert.deepEqual({ ...trashed, deleted_at: null }, note)
  await collections([''], [], ['Keep'])
  assert.deepEqual(await move('NULL'), note)
  await collections(['', 'Keep'], ['Keep'], [])
  await move('now()')
  await rows('DELETE FROM notes WHERE id = $1 AND deleted_at IS NOT NULL', [note.id])
  assert.deepEqual(await rows('SELECT * FROM notes ORDER BY user_id'), others)
})
