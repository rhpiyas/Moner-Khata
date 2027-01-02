import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, asUser, bob, missing, one, rejects, rows } from './fixture.js'

const select = 'SELECT * FROM notes ORDER BY user_id, title'
const denied = { code: '42501', message: 'permission denied for table notes' }
const violation = { code: '42501', message: 'new row violates row-level security policy for table "notes"' }
const insert = 'INSERT INTO notes (user_id) VALUES ($1)'
const doc = { type: 'doc', content: [] }

test('authenticated creation uses generated fields and validates ownership and content', async () => {
  const created = await asUser(alice, async () => {
    for (const id of [bob, missing, null]) await rejects(insert, [id], violation)
    for (const field of ['id', 'created_at', 'updated_at', 'deleted_at']) {
      await rejects(`INSERT INTO notes (user_id, ${field}) VALUES ($1, $2)`,
        [alice, field === 'id' ? missing : '2000-01-01'], denied)
    }
    await rejects("INSERT INTO notes (user_id, doc) VALUES ($1, '{}')", [alice],
      { code: '23514', constraint: 'notes_doc_structure_check' })
    const note = await one(`
      INSERT INTO notes (user_id, title, doc, is_pinned, is_favorite)
      VALUES ($1, 'Draft', $2, true, true) RETURNING *
    `, [alice, JSON.stringify(doc)])
    assert.ok(note.id && note.created_at && note.updated_at)
    assert.deepEqual(note, { ...note, user_id: alice, title: 'Draft', doc,
      is_pinned: true, is_favorite: true, deleted_at: null })
    return note
  })
  assert.deepEqual(await rows(select), [created])
})

test('owner edits content, toggles flags, trashes, restores and finally purges', async () => {
  const original = await asUser(alice, () => one(insert + ' RETURNING *', [alice]))
  const expected = { ...original, title: 'Edited', doc }
  await asUser(alice, async () => {
    await rows("UPDATE notes SET title = 'Edited', doc = $1", [JSON.stringify(doc)])
    await rejects("UPDATE notes SET doc = '{}'", [], { code: '23514' })
    for (const field of ['is_pinned', 'is_favorite']) {
      for (const value of [true, false]) {
        await rows(`UPDATE notes SET ${field} = $1`, [value])
        assert.deepEqual(await one(select), { ...expected, [field]: value })
      }
    }
    await rows('UPDATE notes SET deleted_at = now()')
    assert.ok((await one(select)).deleted_at)
    await rows('UPDATE notes SET deleted_at = NULL')
    assert.deepEqual(await one(select), expected)
    assert.deepEqual(await rows('DELETE FROM notes RETURNING *'), [])
  })
  assert.deepEqual(await rows(select), [expected])
  await asUser(alice, async () => {
    await rows('UPDATE notes SET deleted_at = now()')
    assert.deepEqual(await one('DELETE FROM notes RETURNING id'), { id: original.id })
  })
  assert.deepEqual(await rows(select), [])
})

async function seedNotes() {
  await rows(`
    INSERT INTO notes (user_id, title, deleted_at) VALUES
    ($1, 'Active', NULL), ($1, 'Trash', now()), ($2, 'Active', NULL), ($2, 'Trash', now())
  `, [alice, bob])
  return rows(select)
}

test('unfiltered reads, bulk edits and bulk purge stay within owner and Trash boundaries', async () => {
  const [active, trash, ...others] = await seedNotes()
  await asUser(bob, async () => assert.deepEqual(await rows(select), others))
  await asUser(alice, async () => {
    assert.deepEqual(await rows(select), [active, trash])
    for (const edit of ["title = 'Other'", 'deleted_at = now()', 'deleted_at = NULL']) {
      assert.deepEqual(await rows(`UPDATE notes SET ${edit} WHERE user_id = $1 RETURNING *`, [bob]), [])
    }
    assert.deepEqual(await rows('DELETE FROM notes WHERE user_id = $1 RETURNING *', [bob]), [])
    await rows('UPDATE notes SET is_pinned = true')
    assert.deepEqual(await rows(select), [active, trash].map(note => ({ ...note, is_pinned: true })))
    assert.deepEqual(await one('DELETE FROM notes RETURNING id'), { id: trash.id })
  })
  assert.deepEqual(await rows(select), [{ ...active, is_pinned: true }, ...others])
})

test('protected fields and TRUNCATE are denied even to the note owner', async () => {
  const before = await seedNotes()
  await asUser(alice, async () => {
    for (const [field, value] of Object.entries({
      user_id: bob, id: missing, created_at: '2000-01-01', updated_at: '2000-01-01',
    })) await rejects(`UPDATE notes SET ${field} = $1`, [value], denied)
    await rejects('UPDATE notes SET id = $1 WHERE user_id = $2', [missing, bob], denied)
    await rejects('TRUNCATE notes', [], denied)
  })
  assert.deepEqual(await rows(select), before)
})

test('WITH CHECK prevents reassignment even with a simulated accidental column grant', async () => {
  const before = await seedNotes()
  await rows('GRANT UPDATE (user_id) ON notes TO authenticated')
  await asUser(alice, () => rejects('UPDATE notes SET user_id = $1', [bob], violation))
  assert.deepEqual(await rows(select), before)
})

test('anon cannot read, create, edit, purge or truncate notes', async () => {
  const before = await seedNotes()
  await asUser(null, async () => {
    await rejects(insert, [alice], denied)
    for (const sql of [select, "UPDATE notes SET title = 'Other'", 'DELETE FROM notes', 'TRUNCATE notes']) {
      await rejects(sql, [], denied)
    }
  })
  assert.deepEqual(await rows(select), before)
})
