# MonerKhata database authorization

Phase 8.9 deployed all four authorization migrations to production. Phase 8.10 verified access through the Data API. Browser-local notes remain separate from PostgreSQL. Frontend route guards control navigation and cannot protect database rows from API requests.

## Migration order and assumptions

The [first five migrations](database-setup.md#migration-progress) create three RLS-enabled tables, indexes, constraints and the signup trigger. They define no application policies or explicit table grants. The [historical hosted audit](database-verification.md#production-access) recorded extra administrative privileges. The Phase 8.12 read-only audit confirmed the expected policies, ownership, role memberships and effective grants.

The next four migrations follow those five versions in production.

1. [20270102155205_configure_api_permissions.sql](../supabase/migrations/20270102155205_configure_api_permissions.sql) checks enabled RLS and stops on existing policies. Permissive policies can combine with OR. Resolve unexpected policies separately before proceeding.
2. [20270102155212_create_profiles_rls_policies.sql](../supabase/migrations/20270102155212_create_profiles_rls_policies.sql) checks profile identity.
3. [20270102155213_create_notes_rls_policies.sql](../supabase/migrations/20270102155213_create_notes_rls_policies.sql) checks ownership and the Trash lifecycle.
4. [20270102155214_create_user_settings_rls_policies.sql](../supabase/migrations/20270102155214_create_user_settings_rls_policies.sql) checks preference ownership.

RLS remains enabled throughout. Tables awaiting policies deny ordinary row access. The migration executor needs ownership authority. API roles need existing schema usage and access to auth.uid(), with no ownership, elevated role memberships, independent inherited grants or RLS bypass.

## API permissions

Authentication establishes identity. The API selects the PostgreSQL role and supplies a verified request identity. For these requests, `anon` has no signed-in user, while signed-in users share `authenticated`. The trusted `auth.uid()` returns the subject UUID or NULL without a subject. Authorization checks both SQL privileges and row policies.

| Role | Table | SELECT | INSERT fields | UPDATE fields | DELETE |
| --- | --- | --- | --- | --- | --- |
| anon | profiles, notes, user_settings | None | None | None | None |
| authenticated | profiles | Own | None | full_name, avatar_path | None |
| authenticated | notes | Own, including Trash | user_id, title, doc, is_pinned, is_favorite | title, doc, is_pinned, is_favorite, deleted_at | Own Trash only |
| authenticated | user_settings | Own | None | theme, default_view, auto_save, sort_preferences | None |

REVOKE clears existing table and corresponding column privileges for PUBLIC (all roles), anon and authenticated on these three tables. GRANT restores reads and note deletion at table level and limits inserts and edits by column. A table-wide UPDATE would also permit writing protected columns. Neither API role receives TRUNCATE, REFERENCES, TRIGGER or MAINTAIN. No sequence privileges, service_role grants, default privileges or schema permissions change.

## How a write is checked

- SELECT uses `USING ((SELECT auth.uid()) = user_id)` on notes and settings. Profiles use `id`. An unfiltered query still returns only the caller's rows.
- INSERT on notes uses WITH CHECK on the proposed owner. The foreign key alone would accept another existing user. Defaults generate the UUID and timestamps and leave deleted_at NULL.
- UPDATE uses USING for the old row and WITH CHECK for its replacement. An attempt to target another user can affect zero rows. Column privileges also protect ownership, IDs and creation or update timestamps. The current updated_at defaults run on insert only. Server-side edit timestamps remain future work.
- DELETE additionally requires `deleted_at IS NOT NULL`. Set deleted_at to move a note to Trash and clear it to restore. The owner can purge immediately after trashing. This lifecycle provides no minimum retention. Account deletion still cascades through the existing foreign keys.

The profile and settings primary keys support identity lookups. Notes reuse idx_notes_user_id and the partial active, favorites and Trash indexes. All existing JSONB and preference checks remain in force.

## Signup

The [Auth trigger](../supabase/migrations/20261230174858_initialize_new_users.sql) calls private.handle_new_user() after each auth.users insert. SECURITY DEFINER runs with the function owner's rights. The empty search path and qualified targets keep writes directed to public.profiles and public.user_settings. NEW.id sets ownership. Metadata supplies only a display name.

The fixture uses a common trusted migration owner. The definer must retain insert and conflict-handling privileges and the ability to write through RLS, as a table owner without FORCE RLS can. Direct EXECUTE remains revoked from PUBLIC, anon and authenticated. API clients never need to insert profiles or settings.

## Verification and coverage

Run `npm run test:db` after installing dependencies. Each test file uses an in-memory PGlite database. The original default-deny suite stops at the fifth migration. Other suites apply the full sorted history. The privilege suite first simulates broad grants before the sixth migration. Tests use transaction-local roles and synthetic request subjects, assert active RLS and restricted role attributes, and roll back each case. They distinguish privilege errors, policy violations and filtered results, then check stored rows. No project credentials are needed.

PGlite exercises PostgreSQL policies but simulates Auth and does not exercise JWT validation, PostgREST, hosted grants or real sessions. Storage object policies, sharing and frontend synchronization remain future work.

The [live runner](security/live-rls-testing.md) recorded 110 passes and three safety exclusions with two existing accounts. Both disposable notes were removed and both test sessions signed out locally. Fresh signup, permanent profile and settings creation or deletion, anonymous writes to those tables and anonymous note creation were excluded. Protected column grants blocked ownership edits before the UPDATE policy could check a replacement owner. The isolated suite covers that policy separately.
