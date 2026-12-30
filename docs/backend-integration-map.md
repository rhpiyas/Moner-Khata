# Backend integration map

Email registration uses Supabase. The notebook still uses browser storage and development-only demo login. See the [registration guide](authentication.md).

Keep React forms, editor commands, dialogs and previews responsible for presentation. Replace the adapters in stages. File paths below are relative to `src/`.

| Area | Current boundary and source | Future Supabase responsibility | Safety consideration |
| --- | --- | --- | --- |
| Login and signup | `pages/auth/` → `services/authService.js` → `mockAuthService.js` for demo login only. Signup calls Supabase through `emailRegistration.js`. | Add real login and session restoration | Remove demo credentials. Keep passwords out of logs and browser persistence |
| OTP and recovery | `verifyOtp`, `resendOtp`, `requestPasswordReset` and `resetPassword` use sessionStorage challenges and deadlines for demo recovery only | Auth sends email, validates purpose and grants recovery | Enforce expiry, rate limits and single use on the server. Treat countdowns as hints |
| Session and account actions | `routes/AppRoutes.jsx`, `dashboard/AppLayout.jsx` and `account/AccountActions.jsx` use demo flags, guarded logout and UI-only password/deletion flows | Restore Auth sessions, subscribe to changes and implement confirmed account operations separately | Resolve the session before showing protected content. Protect dirty drafts and clear user-specific caches when identity changes |
| Profile | `account/useAccount.js` and `services/profile.js` read a local identity key | Associate profile fields with the authenticated user in PostgreSQL | Use stable user IDs and enforce ownership. Reject stale edits |
| Note CRUD | `services/noteRepository.js` reads and saves document JSON in localStorage. `editor/draft.js` flushes synchronously | Database adapter loads scoped records and confirms asynchronous writes | Preserve IDs, schema versions, timestamps and Unicode. Add revision checks, retry semantics and explicit pending states before switching storage |
| Favorites, pin and Undo | `repository.change`, `repository.undo` and `dashboard/useFeedback.js` use local fields and in-memory tokens | Persist metadata changes with conditional updates | Keep newer content intact and invalidate stale Undo operations |
| Trash and Restore | `deletedAt`, `deleteForever` and the local removal index track reversible and permanent deletion | Database handles scoped restore and transactional permanent deletion | Recheck the confirmed set even when filtered. Retain shared images until references are gone |
| Note pictures | `editor/usePictures.js`, `services/imageStorage.js` and `imageCleanup.js` use IndexedDB and document keys | Private Storage holds objects. The database tracks stable references | Validate uploads, authorize reads and preserve original dimensions and alt text. Avoid storing expiring URLs in documents |
| Avatars | `account/PhotoPicker.jsx` crops locally. `services/profile.js` commits an IndexedDB avatar reference | Private Storage and profile persistence coordinate replacement | Upload and confirm the replacement before retiring the prior object. Keep avatar cleanup separate from note pictures |
| Preferences | `context/ThemeProvider.jsx`, `hooks/usePreferences.js` and `dashboard/Library.jsx` use localStorage | Optionally synchronize chosen settings per account | Decide which preferences remain device-specific. Keep System tied to each display and avoid resetting active editors |

## Suggested learning sequence

1. Establish session restoration and test sign-in, verification, recovery and sign-out using disposable accounts.
2. Introduce owner-scoped database operations and verify Row Level Security with separate accounts before migrating any content. Client route guards provide no access control.
3. Make the repository and draft lifecycle asynchronous. Confirm successful writes before navigation, preserve failed drafts and handle conflicts.
4. Add private image storage and reconcile references before allowing cleanup. Consider Realtime and sharing only after access boundaries are tested.

Existing demo notes and preferences are shared across identities on one browser origin. Never assign them automatically to the first signed-in user. Any future import needs explicit ownership selection, a recoverable local copy and verification of document and picture counts.
