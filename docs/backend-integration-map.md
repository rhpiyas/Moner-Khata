# Backend integration map

Google sign-in, password login, email registration, password recovery and real sessions use Supabase. The notebook still uses per-account browser storage. See the [authentication guide](authentication.md).

Keep React forms, editor commands, dialogs and previews responsible for presentation. Replace the adapters in stages. File paths below are relative to `src/`.

| Area | Current boundary and source | Future Supabase responsibility | Safety consideration |
| --- | --- | --- | --- |
| Login and signup | `pages/auth/` → `services/authService.js` → `googleAuth.js`, `passwordLogin.js` or `emailRegistration.js`. Demo login requires an explicit development flag. | Recheck each sign-in method after recovery | Keep passwords out of logs and browser persistence |
| OTP and recovery | [Signup OTP](signup-otp.md) uses `services/signupOtp.js` and tab-scoped deadlines when enabled. [Recovery](authentication.md#password-recovery) uses `services/passwordRecovery.js` and `services/recoverySession.js` | Keep verification and rate limits in Supabase Auth | Enforce expiry, rate limits and single use on the server. Treat countdowns as hints |
| Session and account actions | `services/sessionStore.js` restores sessions, processes SDK events and performs local logout. Password and deletion previews are demo-only | Implement confirmed account operations separately | Resolve the session before showing protected content. Protect dirty drafts and clear user-specific caches when identity changes |
| Profile | `account/useAccount.js` and `services/profile.js` read a local identity key | Associate profile fields with the authenticated user in PostgreSQL | Use stable user IDs and enforce ownership. Reject stale edits |
| Note CRUD | `services/noteRepository.js` reads and saves document JSON in localStorage. `editor/draft.js` flushes synchronously | Database adapter loads scoped records and confirms asynchronous writes | Preserve IDs, schema versions, timestamps and Unicode. Add revision checks, retry semantics and explicit pending states before switching storage |
| Favorites, pin and Undo | `repository.change`, `repository.undo` and `dashboard/useFeedback.js` use local fields and in-memory tokens | Persist metadata changes with conditional updates | Keep newer content intact and invalidate stale Undo operations |
| Trash and Restore | `deletedAt`, `deleteForever` and the local removal index track reversible and permanent deletion | Database handles scoped restore and transactional permanent deletion | Recheck the confirmed set even when filtered. Retain shared images until references are gone |
| Note pictures | `editor/usePictures.js`, `services/imageStorage.js` and `imageCleanup.js` use IndexedDB and document keys | Private Storage holds objects. The database tracks stable references | Validate uploads, authorize reads and preserve original dimensions and alt text. Avoid storing expiring URLs in documents |
| Avatars | `account/PhotoPicker.jsx` crops locally. `services/profile.js` commits an IndexedDB avatar reference | Private Storage and profile persistence coordinate replacement | Upload and confirm the replacement before retiring the prior object. Keep avatar cleanup separate from note pictures |
| Preferences | `context/ThemeProvider.jsx`, `hooks/usePreferences.js` and `dashboard/Library.jsx` use localStorage | Optionally synchronize chosen settings per account | Decide which preferences remain device-specific. Keep System tied to each display and avoid resetting active editors |

## Suggested learning sequence

1. Keep Google, signup, password login and recovery regression checks in place as database authorization evolves.
2. Introduce owner-scoped database operations and verify Row Level Security with separate accounts before migrating any content. Client route guards provide no access control.
3. Make the repository and draft lifecycle asynchronous. Confirm successful writes before navigation, preserve failed drafts and handle conflicts.
4. Add private image storage and reconcile references before allowing cleanup. Consider Realtime and sharing only after access boundaries are tested.

Existing demo notes and preferences are kept separate from real account data on one browser origin. Never assign them automatically to the first signed-in user. Any future import needs explicit ownership selection, a recoverable local copy and verification of document and picture counts.
