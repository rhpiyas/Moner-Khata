import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { alice, bob, one, rejects, rows } from './fixture.js'

// Exercise direct inserts with the Auth identities but without initialized rows.
beforeEach(async () => {
  await rows('DELETE FROM profiles')
  await rows('DELETE FROM user_settings')
})

const tables = {
  profiles: {
    insert: "INSERT INTO profiles (id, full_name) VALUES ($1, 'Fixture')",
    edit: "full_name = 'Edited'",
  },
  notes: {
    insert: 'INSERT INTO notes (user_id) VALUES ($1)',
    edit: "title = 'Edited'",
  },
  user_settings: {
    insert: 'INSERT INTO user_settings (user_id) VALUES ($1)',
    edit: 'auto_save = false',
  },
}

for (const role of ['anon', 'authenticated']) {
  for (const [table, { insert, edit }] of Object.entries(tables)) {
    const select = `SELECT * FROM ${table}`
    const update = `UPDATE ${table} SET ${edit} RETURNING *`
    const remove = `DELETE FROM ${table} RETURNING *`

    async function assumeRole() {
      await rows(`SET LOCAL ROLE ${role}`)
      const result = await one(`
        SELECT current_user AS name, NOT rolsuper AND NOT rolbypassrls
          AND relowner <> r.oid AND row_security_active(c.oid) AS restricted
        FROM pg_roles r, pg_class c
        WHERE r.rolname = current_user AND c.oid = $1::regclass
      `, [table])
      assert.deepEqual(result, { name: role, restricted: true })
    }

    test(`${role} lacks CRUD privileges on ${table}`, async () => {
      await rows(insert, [alice])
      await assumeRole()
      const denied = { code: '42501', message: `permission denied for table ${table}` }
      for (const sql of [select, update, remove]) await rejects(sql, [], denied)
      await rejects(insert, [bob], denied)
    })

    test(`${role} with local CRUD grants still encounters default-deny RLS on ${table}`, async () => {
      const original = await one(insert + ' RETURNING *', [alice])
      // Only inside this in-memory transaction, isolate RLS from privilege checks.
      await rows(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${table} TO ${role}`)
      await assumeRole()
      for (const sql of [select, update, remove]) assert.deepEqual(await rows(sql), [])
      await rejects(insert, [bob], {
        code: '42501',
        message: `new row violates row-level security policy for table "${table}"`,
      })
      await rows('RESET ROLE')
      assert.deepEqual(await one(select), original)
    })
  }
}
