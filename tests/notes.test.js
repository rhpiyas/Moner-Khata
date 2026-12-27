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
