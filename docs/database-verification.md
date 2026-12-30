# Database verification

## Phase 3.7C baseline

Verified 2026-12-30 from `backend/database-schema`, starting at `b40777f`. See the [applied migrations](database-setup.md#migration-progress), [ER diagram](database-setup.md#database-relationships) and column inventories for [profiles](database-setup.md#profiles-schema), [notes](database-setup.md#notes-schema) and [settings](database-setup.md#user-settings-schema).

## Production inspection

This section records the Phase 3.7C snapshot. See [Phase 4.2B](#phase-42b-production-verification) for the current five-migration history.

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
- Hosted email testing, edit-time triggers, frontend database CRUD and storage integration remain future work. Phase 8 must test grants and ownership policies with distinct real sessions.
- Use representative data in a separate benchmark environment for EXPLAIN ANALYZE, write costs and pagination. Plans alone do not establish speedups.

## Phase 4.2 isolated results

Phase 4.2A exercised the fifth migration in memory. The 100 existing database tests passed with the trigger enabled. Direct insert tests clear the relevant synthetic rows inside their transactions. Cascade tests use the automatically created records.

| Additional tests | Passed | Evidence |
| --- | ---: | --- |
| Email and Google metadata, defaults | 4 | Batch identities, Unicode, ignored provider fields, changed test-only theme default |
| Name fallbacks | 16 | SQL and JSON nulls, wrong types, whitespace, literal text |
| Lifecycle and rollback | 3 | Replay preserves edits, updates skip backfill, a settings constraint failure rolls back Auth and profile without affecting another account |
| Trigger and privileges | 4 | Row event, owner privileges, empty search path, restricted execution, RLS and an insert-only fixture writer |

`npm run test:db` passed 127/127. The application suite passed 35/35 and `npm test` passed 162/162 combined. Lint and the production build passed. The fixture uses synthetic roles and no external Auth provider. Its grants differ from the [hosted baseline](#production-access). Phase 4.2B checked the hosted permissions separately.

## Phase 4.2B production verification

On 2026-12-30 UTC, the authenticated project-local Supabase CLI 3.8.0 confirmed the linked production project `moner-kotha`. The clean `backend/authentication` checkout matched GitHub at `62215e2`. The first four files matched main. All 127 database and 35 application tests passed again, along with lint and the production build.

### Before deployment

- The four remote versions matched the first four local versions. The dry run listed only `20261230174858_initialize_new_users.sql` and no seeds or roles.
- Read-only inspection found no private schema, conflicting function or custom trigger on `auth.users`. The UUID and JSONB metadata columns matched the function inputs. The Auth count was zero with no active RLS filtering for the inspection role. No user details were read and no backfill ran.
- The expected owner, `postgres`, had schema creation, PL/pgSQL usage, required schema access and trigger privileges on `auth.users`. It owned the application tables with FORCE RLS off and had INSERT and SELECT privileges. No global function or schema default ACL overrides appeared for that owner.

### Deployment and catalog results

The CLI applied only `20261230174858` with `--skip-vault`. The final migration list matched all [five local versions](database-setup.md#migration-progress). The second dry run returned up to date with empty migration, seed and role lists.

| Read-only check | Production result |
| --- | --- |
| Function | `private.handle_new_user()` returns `trigger` in PL/pgSQL. Its stored body checksum matched the migration. |
| Owner and execution | `postgres` owns the schema, function and both target tables. SECURITY DEFINER is enabled with an explicitly empty search path. The owner has public schema usage, target INSERT privileges and SELECT on both conflict keys. |
| Direct invocation | PUBLIC has no EXECUTE grant. Neither anon nor authenticated has effective EXECUTE or private schema USAGE. |
| Trigger | `on_auth_user_created` is the sole custom trigger on `auth.users`. It is enabled for normal writes and calls `private.handle_new_user()` AFTER INSERT FOR EACH ROW. |
| Application tables | Before and after snapshots matched for all 20 columns and defaults, table owners and grant checksums, three primary keys, three cascading foreign keys, seven CHECK constraints and seven valid, ready indexes. RLS stayed enabled with zero policies on each table. |

## Phase 4.5 and 4.6 evidence

- **Phase 4.2B** established the hosted catalog and migration state above without creating a test identity.
- **Phase 4.5** was manual testing by the project owner. The owner observed one profile and one settings row after real Google authentication, matching Auth UUIDs and no duplicate rows on repeat login.
- **Phase 4.6** checked the local migration files against the recorded deployment commits. The first four match `c543062` and all five match `62215e2`. All 127 isolated database tests passed, including synthetic email and Google initialization, permissions, constraints, cascading deletes and transaction rollback. This review made no hosted database requests.

Hosted email registration and delivery, numeric verification and identity linking need separate testing. Continue to test rollback with isolated fixtures. A trigger failure can block registration.
