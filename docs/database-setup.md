# MonerKhata database setup

Phase 3.2 set up the local CLI and three migration files. Phases 3.3–3.5 added the profiles, notes and user settings SQL. Phase 3.6 added indexes and JSONB checks in a fourth file. Phase 3.7B deployed all four migrations to production. Phase 3.7C rechecked the production catalog and verified runtime behavior in disposable local PostgreSQL databases. See the [verification report](database-verification.md) for results, grants and limitations.

## Local tools

The application uses `@supabase/supabase-js` through `src/lib/supabase.js`. Developers use the project-local `supabase` CLI to manage configuration and generate migration files.

The [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) requires Node.js 20 or later for npm usage. This setup used Node.js 24 and CLI 3.8.0.

- On a fresh checkout, run `npm ci` from the repository root and verify with `npx supabase --version`.
- The initial installation used `npm install --save-dev supabase`. Running `npx supabase init` once generated `supabase/config.jsonc` and supporting files. This repository is already initialized.
- Run `npm run test:db` for the isolated database suite or `npm test` to include the application unit tests. The [test fixture](database-verification.md#repeat-the-isolated-tests) runs in memory without a hosted project link.

## Migration workflow

The initial schema was developed on `backend/database-schema`. Before generating a migration, check `supabase/migrations/` for an existing file covering the same change. For a new change, run `npx supabase migration new <short_snake_case_name>` with a descriptive name. The CLI produces `YYYYMMDDHHMMSS_name.sql`. Check that each timestamp is unique and later than the previous one. Review the staged diff, commit each change separately and push to the tracking branch. Review and run the isolated tests before merging. Production deployment requires separate approval.

### Migration progress

All five timestamps match the production migration history as of Phase 4.2B. Catalog verification covers the deployed definitions. It does not establish runtime behavior.

| Migration file | SQL implementation | Static SQL review | Production | Catalog verification |
| --- | --- | --- | --- | --- |
| `20261229175101_create_profiles.sql` | Complete (3.3) | Passed | Applied | Passed |
| `20261229175110_create_notes.sql` | Complete (3.4) | Passed | Applied | Passed |
| `20261229175116_create_user_settings.sql` | Complete (3.5) | Passed | Applied | Passed |
| `20261229181856_optimize_schema.sql` | Complete (3.6) | Passed | Applied | Passed |
| `20261230174858_initialize_new_users.sql` | Complete (4.2) | Passed | Applied | Passed |

Preserve the applied migration files and their timestamps. Use a new migration for future changes.

## Phase 3.7B — Production deployment

The local Supabase CLI 3.8.0 applied the first four migrations from `backend/database-schema` at `c543062` to the linked `moner-kotha` production project. The authenticated project reference matched the approved target. Before deployment the remote migration history was empty, the read-only catalog inspection found no conflicting objects in `public`, and the dry run listed only those four files.

The push excluded Vault updates, seed data and custom roles. The final dry run reported an up-to-date database and zero pending migrations.

| Table | Columns | Primary key | Foreign key to `auth.users(id)` | Validated CHECK constraints | RLS | Policies |
| --- | ---: | --- | --- | ---: | --- | ---: |
| `public.profiles` | 5 | `id` | `id` | 0 | Enabled | 0 |
| `public.notes` | 9 | `id` | `user_id` | 1 | Enabled | 0 |
| `public.user_settings` | 6 | `user_id` | `user_id` | 6 | Enabled | 0 |

Read-only PostgreSQL catalog inspection confirmed column types, nullability and defaults against the definitions below, including both JSONB defaults. All three foreign keys specify `ON DELETE CASCADE`. All three primary key indexes and the four additional notes indexes were valid and ready. The B-tree keys and partial predicates matched the optimization migration. No application rows were read or written during verification.

## Phase 4.2 — Automatic user initialization

[Migration five](../supabase/migrations/20261230174858_initialize_new_users.sql) was applied to `moner-kotha` production on 2026-12-30 UTC from `backend/authentication` at `62215e2`. The CLI applied only version `20261230174858`, skipping Vault, seeds and roles. The final dry run found zero pending migrations.

The [hosted catalog review](database-verification.md#phase-42b-production-verification) verified the function, trigger and permissions. The pre-deployment Auth count was zero. PGlite covered synthetic inserts and rollback. The [Phase 4.5 owner report](database-verification.md#phase-45-and-46-evidence) confirms Google user initialization. Hosted email registration and delivery still need testing.

```mermaid
flowchart TD
    A[Email signup] --> C[auth.users INSERT]
    B[First Google signup] --> C
    C --> D[on_auth_user_created]
    D --> E["private.handle_new_user()"]
    E --> F[public.profiles]
    F --> G[public.user_settings]
```

The arrows show execution order. Both inserts use the same Auth UUID from `NEW.id`. The trigger runs `AFTER INSERT FOR EACH ROW` on `auth.users`. Login, linking Google to an existing identity and metadata updates do not initialize rows unless Auth inserts a new identity. Earlier identities receive no backfill.

Email signup can supply `options.data` as `{"full_name":"Sam Writer"}`. Google metadata may look like `{"full_name":"Sam Writer","name":"Sam","picture":"https://example.test/photo"}`. The function reads only string values from `NEW.raw_user_meta_data`. It trims surrounding whitespace and selects the first usable value from `full_name`, then `name`, then the literal `User`. Internal spaces, punctuation and Unicode survive. Metadata never decides permissions.

1. The profile receives `id` and `full_name`. Timestamps use database defaults. The initial `avatar_path` stays NULL for a future Storage object path. Provider URLs, email fields and tokens are ignored.
2. Settings receive only `user_id`. The database supplies paper, grid, automatic saving, empty sort preferences and the initial timestamp. No notes are created.

Each insert ignores only a conflict on its own primary key, preserving edits on retry. Other errors propagate and can block signup. The Auth insert and both writes share a transaction and roll back together. Email confirmation may happen later. Never infer verification or authorize access from a profile's existence.

The [security definer](https://www.postgresql.org/docs/17/sql-createfunction.html) runs with the function owner's privileges. It has an empty search path, schema-qualified target tables and no dynamic SQL. The local API configuration excludes `private`. The migration revokes direct execution from PUBLIC, anon and authenticated. It adds no frontend grants or RLS policies. See [runtime observations and pending checks](database-verification.md#phase-45-and-46-evidence).

## Database relationships

Each application table references Supabase Auth directly. A user can own notes or configure settings before a profile exists.

```mermaid
erDiagram
    "auth.users" ||--o| "public.profiles" : has
    "auth.users" ||--o{ "public.notes" : owns
    "auth.users" ||--o| "public.user_settings" : configures

    "auth.users" {
        UUID id PK
    }
    "public.profiles" {
        UUID id PK, FK "auth.users.id"
        TEXT full_name
        TEXT avatar_path
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    "public.notes" {
        UUID id PK
        UUID user_id FK "auth.users.id"
        TEXT title
        JSONB doc
        BOOLEAN is_pinned
        BOOLEAN is_favorite
        TIMESTAMPTZ deleted_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    "public.user_settings" {
        UUID user_id PK, FK "auth.users.id"
        TEXT theme
        TEXT default_view
        BOOLEAN auto_save
        JSONB sort_preferences
        TIMESTAMPTZ updated_at
    }
```

## Profiles schema

The migration `20261229175101_create_profiles.sql` defines `public.profiles` for display names and optional avatars. Supabase Auth manages identity and email.

| Column | PostgreSQL type | Nullable | Default | Meaning |
| --- | --- | --- | --- | --- |
| `id` | `UUID` | No | None | Primary key and foreign key to `auth.users(id)` |
| `full_name` | `TEXT` | No | None | Bengali or English name. Different users may share a name. |
| `avatar_path` | `TEXT` | Yes | `NULL` | Future Storage object path. Leave empty as `NULL` for the initials fallback. |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Creation time |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | Initial modification time |

Every profile must use the UUID of exactly one existing Auth user. The shared primary key allows zero or one profile per user. Deleting the Auth user removes the associated profile via `ON DELETE CASCADE`. The deployed Phase 4.2 trigger is configured to create profiles when Auth inserts new identities.

Both timestamp defaults apply on insert when the value is omitted. A future trigger will refresh `updated_at` on edits.

Row level security (RLS) is enabled with no policies. Policies and API permissions are planned for Phase 8.

## Notes schema

The migration `20261229175110_create_notes.sql` defines `public.notes` for private rich-text notes.

| Column | PostgreSQL type | Key | Nullable | Default | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | PK | No | `gen_random_uuid()` | Independent note identity |
| `user_id` | `UUID` | FK to `auth.users(id)` | No | None | Required owner |
| `title` | `TEXT` | — | No | `''` | Unicode title, including Bengali and English. Duplicates allowed. |
| `doc` | `JSONB` | — | No | Empty document below | Tiptap document tree |
| `is_pinned` | `BOOLEAN` | — | No | `FALSE` | Pin in the owner's list |
| `is_favorite` | `BOOLEAN` | — | No | `FALSE` | Include in Favorites |
| `deleted_at` | `TIMESTAMPTZ` | — | Yes | `NULL` | Time moved to Trash |
| `created_at` | `TIMESTAMPTZ` | — | No | `NOW()` | Creation time and date sorting |
| `updated_at` | `TIMESTAMPTZ` | — | No | `NOW()` | Last edit display and recent sorting |

### Ownership and access

Each note must have exactly one existing Auth user. The caller supplies `user_id`, which can repeat across notes. The app may supply a UUID from `crypto.randomUUID()`, or omit `id` for PostgreSQL to generate one. Permanently deleting the Auth user removes their note rows via `ON DELETE CASCADE`. External Storage objects require separate cleanup.

The foreign key checks that the owner exists. It cannot establish that the caller is the owner. RLS is enabled with no policies. Phase 8 will review API permissions and define policies for reading, creating, updating and deleting only one's own notes. No public access is intended.

### Tiptap documents

The default matches `blankNote().doc` in `src/editor/document.js`. The SQL cast `::jsonb` converts the literal into this JSON object.

```json
{"type":"doc","content":[{"type":"paragraph","content":[]}]}
```

Pass the object directly. Encoding it again would store a JSON string. JSONB preserves nested nodes, ordered content arrays, marks and attributes. These represent paragraphs, H2/H3, bold, italic, underline, links, bullet and numbered lists, checked and unchecked tasks, and image references with dimensions and alignment. PostgreSQL checks JSON syntax. The app must still validate the Tiptap schema, supported links and image references.

### Trash and edit times

An active note has `deleted_at IS NULL`. Moving it to Trash sets the time. Restoring it clears the time back to `NULL`. Both operations should preserve the independent pin and favorite flags, allowing all four combinations. Permanent deletion removes the row. A future retention job could use the Trash timestamp to identify expired notes. No cleanup runs in this phase.

Both time defaults apply only when omitted on insert. The local draft currently supplies edit times on save. A later trigger will refresh `updated_at` on edits, including autosaves. Flag and Trash changes should preserve the current last-edited sorting behavior.

### Frontend mapping for future CRUD

A future adapter will translate JavaScript camelCase fields to PostgreSQL snake_case and back. No adapter or local data import has been implemented.

| JavaScript or session source | Database column |
| --- | --- |
| `id` | `id` |
| Auth user UUID | `user_id` |
| `title` | `title` |
| `doc` | `doc` |
| `isPinned` | `is_pinned` |
| `isFavorite` | `is_favorite` |
| `deletedAt` | `deleted_at` |
| `createdAt` | `created_at` |
| `updatedAt` | `updated_at` |

Before importing local notes, account for these differences in `src/services/noteRepository.js` and `src/editor/document.js`.

- **Identity.** Local notes share browser storage across mock accounts. Confirm the intended owner before importing. Map demo IDs such as `diu360` to UUIDs. Duplicates need their own note IDs.
- **Content.** Keep an empty title as `''` and display “Untitled note” in the UI. Derive previews and checklists from `doc`. The optional local `lang` hint has no dedicated column.
- **Images.** Current validation accepts `local:` keys for IndexedDB blobs and `sample:` keys for bundled assets. Convert these references to Storage object paths and adapt validation when integrating Storage. Duplicated notes can share an image, so check remaining references before cleanup.
- **Conflicts.** The local repository compares serialized revisions and tracks removed IDs to block stale saves. This schema has no revision column. Future remote writes need explicit conflict handling to avoid overwriting changes or reviving deleted notes.

## User settings schema

The migration `20261229175116_create_user_settings.sql` defines `public.user_settings` for account preferences.

| Column | PostgreSQL type | Key | Nullable | Default | Purpose |
| --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | PK and FK to `auth.users(id)` | No | None | Identify the account and its settings |
| `theme` | `TEXT` | — | No | `'paper'` | Selected appearance |
| `default_view` | `TEXT` | — | No | `'grid'` | Shared collection layout |
| `auto_save` | `BOOLEAN` | — | No | `TRUE` | Automatic or manual note saving |
| `sort_preferences` | `JSONB` | — | No | `'{}'::jsonb` | Optional sort choices by collection |
| `updated_at` | `TIMESTAMPTZ` | — | No | `NOW()` | Time of the last settings change |

### Identity and access

Each settings row requires an existing Auth UUID. Using it as the primary key limits each user to zero or one row. Permanently deleting the Auth user removes that row via `ON DELETE CASCADE`. The Phase 4.2 trigger inserts only the Auth UUID so the table determines the initial preferences.

RLS is enabled with no policies. Phase 8 will review API permissions and add policies for users to read, create and update only their own settings. No public or cross-account access is intended.

### Preference rules

- The theme check allows only `paper`, `dark` and `system`. Paper is the app's light appearance. Store the selected `theme`, including `system`. Each device resolves System to Paper or Dark based on its current OS preference.
- The layout check allows only `grid` and `list`. Both checks require exact lowercase values. The columns also reject SQL NULL.
- Auto-save defaults to enabled. `FALSE` selects manual saving. The editor controls save timing.
- `NOW()` initializes the timezone-aware timestamp when omitted on insert. A future trigger will refresh it on subsequent changes.

### Collection sorting

Use a single JSON object with independent, optional keys. Preserve the camelCase values from `sortOptions()` in `src/dashboard/notes.js`.

```json
{
  "notes": "updatedAt",
  "favorites": "title",
  "trash": "deletedAt"
}
```

The default `{}` leaves every choice to the app. For missing or unsupported values, `validSort()` uses the fallback below.

| Scope | Supported values | Fallback |
| --- | --- | --- |
| `notes` | `updatedAt`, `createdAt`, `title`, `reverseTitle` | `updatedAt` |
| `favorites` | `updatedAt`, `createdAt`, `title`, `reverseTitle` | `updatedAt` |
| `trash` | `deletedAt`, `oldest`, `updatedAt`, `createdAt`, `title`, `reverseTitle` | `deletedAt` |

The Phase 3.6 migration checks the object shape and known sort values. Validate incoming preferences in the app as well, especially when importing older local data.

### Settings mapping and future synchronization

LocalStorage stores strings. The dotted paths below identify keys inside the single `sort_preferences` column.

| Source | Current value | PostgreSQL destination | Future conversion |
| --- | --- | --- | --- |
| Auth session | Current Supabase Auth user UUID | `user_id` | Use the authenticated account ID |
| `monerkhata.theme` | `paper`, `dark`, `system` | `theme` | Keep the selected value |
| `monerkhata.viewMode` | `grid`, `list` | `default_view` | Keep the shared layout string |
| `monerkhata.autoSave` | `"true"`, `"false"` | `auto_save` | Only the string `"false"` disables saving automatically. Convert to a boolean. |
| `monerkhata.sort.notes` | All Notes sort string | `sort_preferences.notes` | Validate for `notes` and preserve case |
| `monerkhata.sort.favorites` | Favorites sort string | `sort_preferences.favorites` | Validate for `favorites` and preserve case |
| `monerkhata.sort.trash` | Trash sort string | `sort_preferences.trash` | Validate for `trash` and preserve case |

Today these keys are browser-local and shared across mock accounts. Theme, layout and auto-save follow storage events across tabs. Each collection reads its sort when opened. If storage is unavailable, the app uses defaults and keeps changes in memory.

Future integration will load the account's preferences after login, and persist edits for other devices to retrieve. Retain local fallbacks when offline and reconcile changes per account. This migration adds no synchronization or data import.

## Backend Phase 3.6 — Schema Optimization

`20261229181856_optimize_schema.sql` follows the profiles, notes and user settings migrations. It adds indexes for the default library views and validates JSONB on `public.notes` and `public.user_settings`. These two tables must exist first. The migration left profiles unchanged.

### Index inventory and query patterns

All four definitions use PostgreSQL's default B-tree method. The three collection queries filter by one owner. The final `id ASC` gives equal timestamps a stable order for pagination.

| Index | Table | Ordered columns | Type | Predicate | Intended query and potential benefit | Write and storage cost |
| --- | --- | --- | --- | --- | --- | --- |
| `idx_notes_user_id` | `public.notes` | `user_id` | Full B-tree | All rows | Find all notes for an owner, including Trash, during lookups and cascading account deletion | One entry per note, maintained on insert, owner change and removal |
| `idx_notes_active_user_pinned_updated` | `public.notes` | `user_id, is_pinned DESC, updated_at DESC, id ASC` | Partial B-tree | `deleted_at IS NULL` | All Notes in pinned-first, recently edited order may avoid a separate sort | Active rows only. Edits, pin changes and Trash transitions require maintenance |
| `idx_notes_favorites_user_pinned_updated` | `public.notes` | `user_id, is_pinned DESC, updated_at DESC, id ASC` | Partial B-tree | `is_favorite = TRUE AND deleted_at IS NULL` | Favorites in the same order may scan fewer entries when favorites are sparse | Extra entry for each active favorite. Edits and membership changes add writes |
| `idx_notes_trash_user_deleted` | `public.notes` | `user_id, deleted_at DESC, id ASC` | Partial B-tree | `deleted_at IS NOT NULL` | Read one user's Trash newest deletion first | Trashed rows only. Moving, restoring and purging change membership |

Primary keys already index individual note IDs and the shared profile and settings UUIDs. The notes foreign key alone does not index `user_id`. No individual partial index covers all notes for a cascade. No separate flag indexes are needed for these planned queries.

A query must imply the [partial index predicate](https://www.postgresql.org/docs/current/indexes-partial.html) for PostgreSQL to consider that index. The collection indexes target the default order. Title, creation date and oldest-first sorting may require separate sorts. The user-first Trash index targets per-owner reads, leaving global retention cleanup for separate evaluation.

Autosaves that change `updated_at` can update both the active and Favorites indexes for one note. Compare the overlapping indexes with realistic favorite ratios, write rates and storage use before drawing performance conclusions. Evaluate full-text and Bengali search separately.

### Additional JSONB constraints

| Named check | Required shape or value |
| --- | --- |
| `notes_doc_structure_check` | A JSON object with `type` equal to `"doc"` and a `content` array |
| `user_settings_sort_object_check` | A JSON object, including the default `{}` |
| `user_settings_notes_sort_check` | Optional `notes` string from the All Notes list in [Collection sorting](#collection-sorting) |
| `user_settings_favorites_sort_check` | Optional `favorites` string from the Favorites list |
| `user_settings_trash_sort_check` | Optional `trash` string from the Trash list, including `deletedAt` and `oldest` |

A PostgreSQL [CHECK constraint](https://www.postgresql.org/docs/current/ddl-constraints.html) can pass on an unknown result. The document check requires both keys and uses `IS TRUE`. Each sort check allows an absent key but requires a supported string when present. Explicit JSON null fails for known keys. Future keys remain unrestricted. The original columns still reject SQL NULL.

Both JSON defaults meet these rules. An empty content array in `{"type":"doc","content":[]}` also passes the structural check, while the local repository expects at least one child. Keep the existing empty paragraph default. Continue checking nested nodes, marks, links and image references in the app.

### Relationships, timestamps and security

The [ER diagram](#database-relationships) shows the three direct UUID references to `auth.users(id)`. The shared primary and foreign keys allow at most one profile and one settings row per account. Each note has an independent primary key and one required owner, allowing many notes per account. All three foreign keys specify `ON DELETE CASCADE`. Storage cleanup remains separate.

Profiles and notes have `created_at` and `updated_at`. Settings have only `updated_at`. These timestamps default to `NOW()` on insert. The nullable notes field `deleted_at` starts as NULL. Automatic edit timestamps and scheduled cleanup remain future work.

The catalog confirms RLS is enabled on all three tables. The [access review](database-verification.md#production-access) records the current table grants. Local tests confirmed default denial for both ordinary API roles even when given temporary CRUD privileges in the fixture.

### Remaining verification

- [x] **Phase 3.7C** — Verified defaults, constraints, invalid documents, optional sort keys, JSON nulls, cascading deletes and default denial for ordinary API roles locally. No synthetic data was created in production.
- [ ] Compare `EXPLAIN` estimates with `EXPLAIN ANALYZE` results for representative reads. The latter runs the query. Measure latency, index size and autosave costs across note counts and favorite ratios.
- [ ] **Phase 8** — Review API permissions and implement ownership policies. Test anonymous access and cross-account isolation with distinct accounts.

## Local files

Keep local values in ignored `.env.local` and commit only empty placeholders in `.env.example`. Vite exposes `VITE_` variables to browser code. Use only the project URL and publishable key there. Keep passwords, access tokens and privileged keys out of the frontend and Git. Keep private exports in the ignored `dumps/` directory.
