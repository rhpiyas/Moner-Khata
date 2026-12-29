# MonerKhata database setup

Phase 3.2 set up the local CLI and three migration files. Phase 3.3 implements the profiles SQL. All migrations remain unapplied. The hosted database is unchanged. Review and execution of the complete schema are planned together for Phase 3.7.

## Local tools

The application uses `@supabase/supabase-js` through `src/lib/supabase.js`. Developers use the project-local `supabase` CLI to manage configuration and generate migration files.

The [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) requires Node.js 20 or later for npm usage. This setup used Node.js 24 and CLI 3.8.0.

- On a fresh checkout, run `npm ci` from the repository root and verify with `npx supabase --version`.
- The initial installation used `npm install --save-dev supabase`. Running `npx supabase init` once generated `supabase/config.jsonc` and supporting files. This repository is already initialized.

## Migration workflow

Work on `backend/database-schema`. Before generating a migration, check `supabase/migrations/` for an existing file covering the same change. For a new change, run `npx supabase migration new <short_snake_case_name>` with a descriptive name. The CLI produces `YYYYMMDDHHMMSS_name.sql`. Check that each timestamp is unique and later than the previous one. Review the staged diff, commit each change separately and push to the tracking branch. Keep Phase 3 work off main.

### Migration progress

| File in `supabase/migrations/` | Purpose | Status |
| --- | --- | --- |
| `20261229175101_create_profiles.sql` | User profiles | SQL implemented in Phase 3.3, execution pending |
| `20261229175110_create_notes.sql` | Notes and Tiptap JSON | Comments only, implementation pending in Phase 3.4 |
| `20261229175116_create_user_settings.sql` | User preferences | Comments only, implementation pending in Phase 3.5 |

Keep the existing filenames and timestamps when completing these unapplied migrations. Check the SQL and review the Git diff without applying the files or recording the scaffolds as executed.

## Profiles schema

The unapplied migration `20261229175101_create_profiles.sql` defines `public.profiles` for display names and optional avatars. Supabase Auth manages identity and email.

| Column | PostgreSQL type | Nullable | Default | Meaning |
| --- | --- | --- | --- | --- |
| `id` | `UUID` | No | None | Primary key and foreign key to `auth.users(id)` |
| `full_name` | `TEXT` | No | None | Bengali or English name. Different users may share a name. |
| `avatar_path` | `TEXT` | Yes | `NULL` | Future Storage object path. Leave empty as `NULL` for the initials fallback. |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Creation time |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | Initial modification time |

```mermaid
erDiagram
    "auth.users" ||--o| "public.profiles" : has
```

Every profile must use the UUID of exactly one existing Auth user. The shared primary key allows zero or one profile per user. Deleting the Auth user removes the associated profile via `ON DELETE CASCADE`. Automatic profile creation at signup is planned for a later phase.

Both timestamp defaults apply on insert when the value is omitted. A future trigger will refresh `updated_at` on edits.

The migration enables row level security (RLS) without policies. Once applied, ordinary API users will have no row access until applicable policies are added. Policies and API permissions are planned for Phase 8.

## Local files

Keep local values in ignored `.env.local` and commit only empty placeholders in `.env.example`. Vite exposes `VITE_` variables to browser code. Use only the project URL and publishable key there. Keep passwords, access tokens and privileged keys out of the frontend and Git. Keep private exports in the ignored `dumps/` directory.
