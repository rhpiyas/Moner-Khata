import assert from 'node:assert/strict'
import test from 'node:test'
import { alice, asUser, one, rows, useBroadInitialGrants } from './fixture.js'

useBroadInitialGrants()

const editable = {
  profiles: ['full_name', 'avatar_path'],
  notes: ['title', 'doc', 'is_pinned', 'is_favorite', 'deleted_at'],
  user_settings: ['theme', 'default_view', 'auto_save', 'sort_preferences'],
}
const inputs = ['user_id', 'title', 'doc', 'is_pinned', 'is_favorite']

for (const [table, fields] of Object.entries(editable)) {
  const notes = table === 'notes'
  for (const id of [null, alice]) {
    const authenticated = id !== null
    test(`${authenticated ? 'authenticated' : 'anon'} effective grants on ${table}`, () =>
      asUser(id, async () => {
        const name = 'public.' + table
        assert.deepEqual(await one(`
          SELECT relrowsecurity AS rls, has_schema_privilege('public', 'USAGE') AS usage,
                 has_table_privilege(oid, 'SELECT') AS readable,
                 has_table_privilege(oid, 'DELETE') AS removable,
                 has_table_privilege(oid, 'INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN') AS broad
          FROM pg_class WHERE oid = $1::regclass
        `, [name]), { rls: true, usage: true, readable: authenticated,
          removable: authenticated && notes, broad: false })
        const columns = await rows(`
          SELECT attname AS field, has_column_privilege(attrelid, attnum, 'SELECT') AS readable,
                 has_column_privilege(attrelid, attnum, 'INSERT') AS writable,
                 has_column_privilege(attrelid, attnum, 'UPDATE') AS editable,
                 has_column_privilege(attrelid, attnum, 'REFERENCES') AS referenceable
          FROM pg_attribute WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped
        `, [name])
        assert.ok(columns.length)
        for (const { field, ...permissions } of columns) {
          assert.deepEqual(permissions, {
            readable: authenticated, writable: authenticated && notes && inputs.includes(field),
            editable: authenticated && fields.includes(field), referenceable: false,
          }, field)
        }
      }))
  }

  test(`${table} has exactly the intended authenticated policies`, () => asUser(alice, async () => {
    const policies = await rows(`
      SELECT cmd, roles, qual, with_check FROM pg_policies
      WHERE schemaname = 'public' AND tablename = $1 ORDER BY cmd
    `, [table])
    assert.deepEqual(policies.map(p => p.cmd), notes
      ? ['DELETE', 'INSERT', 'SELECT', 'UPDATE'] : ['SELECT', 'UPDATE'])
    const owner = 'SELECT auth.uid AS uid = ' + (table === 'profiles' ? 'id' : 'user_id')
    const normalize = sql => sql?.replace(/[()]/g, '').replace(/\s+/g, ' ').trim() ?? null
    for (const policy of policies) {
      assert.deepEqual(policy.roles, ['authenticated'])
      const using = policy.cmd === 'DELETE' ? owner + ' AND deleted_at IS NOT NULL' : owner
      assert.equal(normalize(policy.qual), policy.cmd === 'INSERT' ? null : using)
      assert.equal(normalize(policy.with_check), ['INSERT', 'UPDATE'].includes(policy.cmd) ? owner : null)
    }
  }))
}
