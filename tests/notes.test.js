import { test } from 'node:test'
import assert from 'node:assert/strict'
import { selectNotes, changeNote, groupNotes } from '../src/dashboard/notes.js'

const entry = {
  id: 'a',
  title: 'বৃষ্টি',
  content: 'Café',
  checklist: ['Review designs'],
  isFavorite: true,
  isPinned: false,
  updatedAt: '2025-04-08',
  deletedAt: null,
}
const notes = [
  entry,
  { ...entry, id: 'b', isFavorite: false },
  { ...entry, id: 'c', updatedAt: '2025-04-09' },
  { ...entry, id: 'd', deletedAt: '2025-05-04' },
]
const ids = (scope, query) =>
  selectNotes(notes, scope, query).map((note) => note.id)

test('stable newest-first selection keeps trash separate and never sorts the source', () => {
  assert.deepEqual(ids('notes', ' '), ['c', 'a', 'b'])
  assert.deepEqual(ids('favorites'), ['c', 'a'])
  assert.deepEqual(ids('trash'), ['d'])
  assert.equal(notes[0], entry)
})
test('search normalizes mixed scripts, decomposed accents and checklist text', () => {
  for (const query of ['বৃষ্টি', 'CAFE\u0301', '  ReVIEW  '])
    assert.deepEqual(ids('favorites', query), ['c', 'a'])
  assert.deepEqual(ids('trash', 'missing'), [])
})
test('trash and restore preserve pin and favorite independently', () => {
  const pinned = changeNote(notes, 'a', 'pin')
  const removed = changeNote(pinned, 'a', 'trash', '2025-05-05')
  assert.equal(selectNotes(removed, 'trash')[0].id, 'a')
  assert.equal(selectNotes(removed, 'favorites').length, 1)
  const restored = changeNote(removed, 'a', 'restore')
  assert.deepEqual(restored, pinned)
  const unstarred = changeNote(restored, 'a', 'favorite')
  assert.equal(unstarred[0].isPinned, true)
  assert.equal(unstarred[0].isFavorite, false)
  assert.equal(entry.isPinned, false)
})

test('only All Notes splits pins and the last unpin leaves a single collection', () => {
  const active = selectNotes(notes, 'notes')
  const pinned = changeNote(active, 'a', 'pin')
  const groups = groupNotes('notes', pinned)
  assert.deepEqual(
    groups.pinned.map((note) => note.id),
    ['a'],
  )
  assert.deepEqual(
    groups.others.map((note) => note.id),
    ['c', 'b'],
  )
  assert.deepEqual(groupNotes('favorites', pinned).others, pinned)
  assert.deepEqual(groupNotes('notes', changeNote(pinned, 'a', 'pin')), {
    pinned: [],
    others: active,
  })
})

test('natural title ordering keeps pins first in Favorites, blanks last and ties stable', () => {
  const list = [
    'Note 10',
    'note 2',
    'Note 20',
    '',
    'Banana',
    'Apple',
    'মনের কথা',
    'আমার খাতা',
  ].map((title, i) => ({ ...entry, id: String(i), title, isPinned: i === 4 }))
  const order = (scope, key) =>
    selectNotes(list, scope, '', key).map((n) => n.title)
  assert.deepEqual(order('favorites', 'title'), [
    'Banana',
    'আমার খাতা',
    'মনের কথা',
    'Apple',
    'note 2',
    'Note 10',
    'Note 20',
    '',
  ])
  assert.deepEqual(order('notes', 'reverseTitle'), [
    'Note 20',
    'Note 10',
    'note 2',
    'Banana',
    'Apple',
    'মনের কথা',
    'আমার খাতা',
    '',
  ])
  assert.deepEqual(
    groupNotes('notes', selectNotes(list, 'notes', '', 'title')).pinned,
    [list[4]],
  )
  assert.deepEqual(
    order('notes', 'oldest'),
    list.map((n) => n.title),
  )
})
test('dates use instants, independent of pin, timezone or source order in Trash', () => {
  const list = [
    {
      ...entry,
      createdAt: '2024-01-01',
      deletedAt: '2025-04-10T00:00:00+06:00',
      isPinned: true,
    },
    {
      ...entry,
      id: 'b',
      createdAt: '2025-01-01',
      deletedAt: '2025-04-09T22:00:00Z',
    },
  ]
  for (const [key, id] of [
    ['deletedAt', 'b'],
    ['oldest', 'a'],
    ['createdAt', 'b'],
    ['updatedAt', 'a'],
    ['unknown', 'b'],
  ])
    assert.equal(selectNotes(list, 'trash', '', key)[0].id, id)
})
test('mixed language and punctuation are literal across whitespace', () => {
  const list = [{ ...entry, content: 'আমার\nBook   (2026) [.*]' }]
  assert.deepEqual(
    selectNotes(list, 'favorites', ' আমার book (2026) [.*] '),
    list,
  )
  assert.deepEqual(selectNotes(list, 'trash', 'book'), [])
})

test('natural numeric ordering reverses numbers and keeps ties deterministic', () => {
  const list = [100, 20, 3, 1, 10, 2].map((i) => ({
    ...entry,
    id: String(i),
    title: 'Note ' + i,
  }))
  for (const scope of ['notes', 'favorites', 'trash']) {
    const source = list.map((n) => ({
      ...n,
      deletedAt: scope === 'trash' ? '2026-01-01' : null,
    }))
    const sorted = (key) =>
      selectNotes(source, scope, '', key).map((n) => Number(n.id))
    assert.deepEqual(sorted('title'), [1, 2, 3, 10, 20, 100])
    assert.deepEqual(sorted('reverseTitle'), [100, 20, 10, 3, 2, 1])
  }
  const tied = ['b', 'a'].map((id) => ({ ...entry, id, title: 'বাংলা Note 2' }))
  assert.deepEqual(
    selectNotes(tied, 'notes', '', 'title').map((n) => n.id),
    ['a', 'b'],
  )
})
