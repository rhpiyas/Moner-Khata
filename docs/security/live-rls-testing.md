# Live authorization checks

This opt-in Node 24 utility checks the [Phase 8 database permissions](../database-security.md) through the Supabase JavaScript SDK. The target is the linked MonerKhata production origin pinned in the runner. It does not use the CLI, privileged SQL or a service key.

## Run locally

Use the repository root on `backend/row-level-security`. Run one instance at a time.

1. Run `npm run test:rls:offline` to exercise the SDK with an in-memory HTTP simulation. Run `npm run test:db` for PostgreSQL policies and signup trigger behavior in PGlite.
2. Use two distinct, verified password test accounts with existing profile and settings rows. Avoid concurrent edits. Confirm the deployed schema still matches the reviewed Phase 8.9 baseline, particularly the absence of update triggers on profiles and settings. Same-value writes still generate database writes and may produce events.
3. Run `npm run test:rls:live` in a private interactive terminal. Enter each email and password once, pressing Return after each. All four fields are hidden. Do not pass credentials as arguments, environment variables or chat messages.

The runner loads Vite production configuration and accepts only the exact expected HTTPS origin and a publishable key. Each client uses separate in-memory authentication. Redirects, persistence, refresh and Data API retries are disabled. Requests time out after 15 seconds. Credentials are released after login. JavaScript cannot guarantee immediate memory erasure. The two test sessions use local logout. The runner never requests global sign-out.

## What is verified

- Both signed-in identities must match the supplied addresses and have different IDs and sessions. Anonymous requests use a third client.
- Each account must see one structurally valid profile and settings row. Cross-account and anonymous reads request only identifiers. Updates reuse current values with primary key, timestamp and value filters. The profile check uses a null avatar path and skips nonempty paths to keep personal values out of URLs. The settings check uses auto_save. Protected columns receive same-value probes.
- Two notes use database-generated IDs and a random run marker. Each owner verifies defaults, edits, active deletion denial, Trash visibility, restoration, content preservation and final purge. Foreign inserts use separate exact markers. Other-account and anonymous mutations target only registered disposable notes.
- Successful writes need the expected returned identifier and owner readback. A successful response with zero rows may indicate row filtering. Permission errors must match PostgreSQL 42501 and the expected diagnostic. Empty results cannot prove a column denial. A column rejection does not establish UPDATE WITH CHECK independently.
- Unexpected visibility or mutation stops the suite. Network, JWT, input and server failures cannot establish successful authorization. Existing rows establish consistency only. Fresh signup, permanent profile/settings creation or deletion, anonymous inserts and real ownership transfers are excluded. Full editable field coverage and trigger regression remain available in isolated tests.

## Cleanup and recovery

Ctrl+C, SIGINT and SIGTERM request a stop at a safe checkpoint. Let outstanding requests finish. The finalizer attempts owner-only cleanup before closing each test session. Every cleanup write checks the ID, owner, exact title and lifecycle state. An uncertain insert is reconciled by exact run marker and owner without retrying the insert.

Forced termination, network loss or session expiry can prevent cleanup. Preserve the current report and status file before another run. A RUNNING status includes the random run ID. If interrupted, ask the project owner to reconcile the affected account using the exact title `__MONERKHATA_RLS_TEST__<run>__<suffix>`. Suffixes A and XA belong to A, B and XB to B. Edited notes append `_edited`. Confirm the generated ID, account, run time and exact marker before owner-scoped trash and purge. Leave ambiguous rows untouched. Never delete by prefix or assume a subsequent run removes earlier notes.

## Results

The Git-ignored directory `tmp/security/phase-8.10/` holds status.txt and the latest live-rls-report.md and live-rls-report.json. Wait for FINISHED and check the commit and start time. Each recorded check includes its expectation, sanitized outcome and severity. A stopped workflow records a blocked remainder. Counts refer to recorded checks. Review skipped probes even on exit 0.

| Exit | Meaning |
| --- | --- |
| 0 | Required checks and cleanup completed within the stated scope |
| 1 | Assertion failure |
| 2 | Authentication, environment or request blocked |
| 3 | Fixture or session cleanup unconfirmed |
| 4 | Inconclusive verification, interruption or runner failure |

Cleanup uncertainty takes precedence over assertion errors. Review individual findings before retrying. No installation, default test, build, deployment or development script starts live testing.
