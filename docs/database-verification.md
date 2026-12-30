# Database verification

## Phase 3.7C baseline

Verified 2026-12-30 from `backend/database-schema`, starting at `b40777f`. See the [applied migrations](database-setup.md#migration-progress), [ER diagram](database-setup.md#database-relationships) and column inventories for [profiles](database-setup.md#profiles-schema), [notes](database-setup.md#notes-schema) and [settings](database-setup.md#user-settings-schema).

## Production inspection

Supabase CLI 3.8.0 identified the linked production project as `moner-kotha` on PostgreSQL 17.12. The local and remote lists contained exactly 20261229175101, 20261229175110, 20261229175116 and 20261229181856 in that order. The dry run with `--skip-vault` returned up to date with empty migrations, seeds and roles. No deployment ran.

Read-only metadata checks used the information schema and PostgreSQL catalogs. No personal rows were requested. No production users, application records, schema objects, privileges or policies were changed by these checks.

- All 20 columns matched in order, type, nullability and defaults. The three UUID primary keys have unique B-tree indexes. The three validated foreign keys reference the UUID at `auth.users(id)` with cascading deletion. Shared keys restrict profiles and settings to one each per user. Notes have independent IDs.
- All seven CHECK constraints were validated. Theme and layout match their lowercase lists. The [five JSONB checks](database-setup.md#additional-jsonb-constraints) match the migration. NOT NULL covers SQL nulls. Required document keys and `IS TRUE` prevent unknown expressions from accepting missing fields. Sort keys may be omitted. Explicit JSON null fails on known keys. Unknown keys remain unrestricted.
- All seven indexes were valid and ready. The four non-unique indexes matched the [key order and partial predicates](database-setup.md#index-inventory-and-query-patterns). No duplicate definitions appeared.
- Read-only `EXPLAIN` used a synthetic owner UUID and selected only note IDs. The owner lookup planned a bitmap scan of `idx_notes_user_id`. Active and favorite queries planned index-only scans of their respective partial indexes. Trash planned a bitmap scan of its partial index followed by a sort. Collection queries used the documented order and a limit of 20. No query was executed with ANALYZE.

## Production access

All three tables belong to `postgres` with RLS enabled, FORCE RLS off, zero policies and zero custom triggers. The owner holds all table privileges. No public views or executable public security-definer routines for the API roles appeared in the inspection.

| Roles | Effective privileges on each table | RLS bypass |
| --- | --- | --- |
| `anon`, `authenticated` | TRUNCATE, REFERENCES, TRIGGER, MAINTAIN | Neither role has BYPASSRLS, superuser status or membership in elevated roles |
| `service_role` | TRUNCATE, REFERENCES, TRIGGER, MAINTAIN | BYPASSRLS enabled |

All three API roles have schema usage, no schema creation, no direct login and no CRUD grants. The four privileges match the project's defaults. The [Supabase Data API](https://supabase.com/docs/guides/api/securing-your-api) does not use these four privileges. SQL running under those roles can use them. [PostgreSQL RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) does not govern TRUNCATE or REFERENCES. Review least privilege for existing tables and defaults before adding callable functions or API access. No grants were adjusted in production.

## Repeat the isolated tests

Use Node.js 24 and run these commands in a fresh checkout from the repository root.

```sh
npm ci
npm run test:db
```

Docker, a local Supabase stack, native PostgreSQL and pgTAP were unavailable. The Node test runner uses the dev dependency PGlite 0.3.16 (PostgreSQL 17.5 in WebAssembly). Each test file opens a separate in-memory database without credentials, URLs, network connections or the CLI. The [fixture](../supabase/tests/database/fixture.js) creates a synthetic Auth table with a UUID and nullable JSONB metadata and two non-login roles. It verifies the ordered filenames and loads all five migrations. Review the fixture when adding migrations.

Each test inserts synthetic identities in a transaction. Negative assertions require the expected SQLSTATE and constraint, column or permission diagnostic. Savepoints allow recovery from expected errors. After each test, rollback and empty-table assertions cover all four fixture tables. Each database closes after its file finishes. No persistent test resources or seed files are needed.

## Phase 3.7C results

Counts represent Node test cases. A case can check several related operations. The production review above is separate from these counts.

| Category | Tests | Passed | Failed | Blocked | Environment | Coverage |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Profiles | 7 | 7 | 0 | 0 | PGlite | Unicode, defaults, names, updates, ownership |
| Notes | 26 | 26 | 0 | 0 | PGlite | CRUD, UUIDs, JSONB, flags, Trash, restore, purge |
| Settings | 54 | 54 | 0 | 0 | PGlite | Defaults, layout, theme, auto-save, sorting and invalid values |
| Relationships | 1 | 1 | 0 | 0 | PGlite | Two users, active and trashed notes, cascade isolation |
| Access | 12 | 12 | 0 | 0 | PGlite | Two roles × three tables × two grant configurations |
| **Database total** | **100** | **100** | **0** | **0** | **Local** | **Rollback verified** |
| Application unit tests | 35 | 35 | 0 | 0 | Node.js | Existing application behavior |
| Browser regressions | 55 | 55 | 0 | 0 | Chromium, Vite dev | Mock auth and browser-local data |

`npm test` passed all 135 database and application unit tests. Lint and the production build passed. The initial preview run stopped after login-dependent timeouts because production disables mock auth. The full browser suite passed against the development server with isolated Playwright contexts. This covers demo behavior only.

Without CRUD grants, each operation failed with table permission denied. With temporary local CRUD grants, both non-owner roles had active RLS. SELECT, UPDATE and DELETE returned no rows, INSERT failed with the RLS diagnostic and the fixture row stayed unchanged. These checks exercise database roles with no ownership policies. No real Auth sessions were used.

## Remaining work

- JSONB round trips verify structure and preservation. The editor must validate nested Tiptap semantics. Trash and restore use explicit changes to `deleted_at`. No automatic purge runs.
- Hosted initialization, real authentication, edit-time triggers, frontend database CRUD and storage integration remain future work. Phase 8 must test grants and ownership policies with distinct real sessions.
- Use representative data in a separate benchmark environment for EXPLAIN ANALYZE, write costs and pagination. Plans alone do not establish speedups.

## Phase 4.2 isolated results

The fifth migration ran in memory only. The 100 existing database tests passed with the trigger enabled. Direct insert tests clear the relevant synthetic rows inside their transactions. Cascade tests use the automatically created records.

| Additional tests | Passed | Evidence |
| --- | ---: | --- |
| Email and Google metadata, defaults | 4 | Batch identities, Unicode, ignored provider fields, changed test-only theme default |
| Name fallbacks | 16 | SQL and JSON nulls, wrong types, whitespace, literal text |
| Lifecycle and rollback | 3 | Replay preserves edits, updates skip backfill, a settings constraint failure rolls back Auth and profile without affecting another account |
| Trigger and privileges | 4 | Row event, owner privileges, empty search path, restricted execution, RLS and an insert-only fixture writer |

`npm run test:db` passed 127/127. The application suite passed 35/35 and `npm test` passed 162/162 combined. Lint and the production build passed. The fixture uses synthetic roles and no external Auth provider. Its grants differ from the [hosted baseline](#production-access). Hosted permissions and signup behavior remain unverified.

## Phase 4.2 hosted checklist

- [ ] Confirm the intended project and four deployed versions. Review a dry run for only the fifth migration under separate deployment approval.
- [ ] Inspect existing triggers on `auth.users` and check for `on_auth_user_created`, `private.handle_new_user()` and equivalent initialization logic. Stop on conflicts. Review private schema ownership, grants and API exposure.
- [ ] Confirm the migration role can attach the trigger and that the trusted function owner can insert under RLS and read the conflict keys. Review default privileges. Apply creation and revocation in one transaction.
- [ ] After an approved deployment, inspect migration history, trigger event, function owner, search path, effective execution privileges and unchanged table policies.
- [ ] In an authorized test environment verify email and Google signup, confirmation, existing identities and rollback. Monitor signup failures. Review any need for a separate backfill before onboarding older accounts.
