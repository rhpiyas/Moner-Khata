# Frontend architecture

## Entry, routes and session

`src/main.jsx` mounts React in Strict Mode. The root route keys `ThemeProvider` by account so switching users clears the old workspace. The app uses a React Router browser router in `src/routes/AppRoutes.jsx`. `PageTitle` uses static route names so note content stays out of the tab title.

The five guest forms share `AuthLayout`. It remembers names and email addresses by route for the lifetime of the layout. Passwords stay in the current form. Password login uses Supabase with tab or persistent SDK storage. Unconfirmed users can continue verification without another signup. Signup uses the Supabase client and passes a masked address to the pending screen. Google uses the same OAuth service on both forms. The separate `/auth/callback` route handles one PKCE exchange outside the guards. `useAuth` subscribes to the SDK-backed session store. Real recovery uses tab storage for the pending address and deadlines. A separate in-memory SDK session keeps verified recovery out of the notebook. The opt-in development adapter simulates login, recovery and local sessions. Remember me uses localStorage for the demo session flag. Production disables the demo adapter. See [authentication](authentication.md).

The protected layout loads after the session check. `src/dashboard/AppLayout.jsx` owns the repository, account provider, preferences, sidebar, drawer, toast queue and outlet. Library, editor, profile, settings and the design preview load on demand. Suspense shows page or collection placeholders while modules load. Local note and profile reads are synchronous. The router error element handles rendering and route failures. Individual services handle failed writes and image reads.

## Reading and organizing notes

`createRepository` in `src/services/noteRepository.js` exposes snapshots through `useSyncExternalStore`. In demo mode it migrates built-in examples in memory, then reads versioned records. Stored changes supersede their examples. A malformed record is skipped with a warning. An unreadable deletion index or unavailable storage suppresses initialization and preserves the last readable snapshot on refresh.

| Local location | Data |
| --- | --- |
| `monerkhata.note.v1.<id>` | One JSON note, including document, timestamps, pin and favorite flags |
| `monerkhata.removed.v1` | Permanently removed IDs that prevent sample reseeding and stale saves |
| `monerkhata.profile.v1.<identity>` | Trimmed display name, bio and optional avatar key |
| `monerkhata.theme`, `monerkhata.viewMode`, `monerkhata.autoSave` | Appearance, layout and save preference |
| `monerkhata.sort.<scope>` | Sort order for All Notes, Favorites or Trash |
| IndexedDB `monerkhata.images` → `pictures` | Local image and avatar blobs |

These are the original demo keys. For real sessions the profile key uses the Auth UUID. Other keys, including IndexedDB picture keys, gain the prefix `monerkhata.user.<uuid>.`. No examples are seeded for real users. Queries and scroll positions live in the workspace for the current visit. `Library` watches storage events. `dashboard/notes.js` scopes results, normalizes Unicode strings and uses a Bengali/English collator with numeric sorting. A WeakMap caches normalized text for each immutable record. All Notes groups pins separately. Favorites keeps pins first.

Moving to Trash sets `deletedAt`. Restore clears it. Permanent deletion rechecks revisions and the confirmed set, including hidden matches for Empty Trash. It commits deletion markers before removing records. Web Locks coordinate restores and permanent removal where supported. `useFeedback` retains up to five notifications, checks field-specific Undo tokens against current data and pauses the visible clock on hover, focus, pending Undo or a hidden document. A failed Undo can be retried while valid.

## Writing and saving

`EditorPage` opens active records or a fresh draft for `/notes/new`. The Tiptap configuration in `editor/extensions.js` checks documents, cleans pasted marks and disables remote image paste. Links require HTTP or HTTPS. Titles, previews, names and messages render as text. `editor/document.js` derives searchable text, tasks and image references from the document tree.

`editor/draft.js` keeps the immutable ProseMirror document between changes. Auto-save waits 850 ms after edits with a five-second deadline. Done flushes before leaving. Manual mode saves on Save, Ctrl/⌘ + S, Done or Save and leave. Blank new notes are skipped. The first successful write replaces the draft URL while retaining the editor instance.

Route blockers and browser unload warnings guard dirty work. Revision checks reject stale local writes. Failed drafts stay in memory for retry or a recovery copy. Closing the tab, clearing storage or crashing can lose unsaved work. There is no remote synchronization.

## Pictures, account and appearance

`services/imageStorage.js` checks type, size, signature and decoded dimensions. Note nodes reference `local:` keys and preserve intrinsic dimensions, width percentage, alignment and alternative text. Concurrent reads share one pending request. Each consumer revokes its own object URL. Missing images retain their references. `imageCleanup.js` avoids pruning shared or uncertain references and can leave unused blobs behind.

`account/PhotoPicker.jsx` edits a temporary canvas crop. `services/profile.js` saves an `avatar:` blob before committing the profile reference and retires the old photo after success. Unreadable and stale records cannot be silently overwritten. `useAccount` shares the saved identity and decoded URL across navigation and profile. Missing photos fall back to initials.

The head script resolves the initial Paper, Dark or System choice. `ThemeProvider` follows media and storage events and updates browser color. `hooks/usePreferences.js` synchronizes layout and Auto-save across tabs. Shared CSS tokens and reduced-motion rules live in `src/styles/`.

## Testing and future work

Node tests exercise pure logic, injected clocks and storage adapters. Optional Playwright tests use disposable Chromium contexts, synthetic files and simulated failures. See the [verification checklist](frontend-checklist.md) and [backend integration map](backend-integration-map.md).
