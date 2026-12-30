# Dashboard and editor

Run `VITE_MOCK_AUTH=true npm run dev` for the [demo account](authentication.md#demo-boundaries). Demo edits stay in this browser across reloads and sign-outs. Real accounts use separate local storage keyed by Auth UUID and start without examples. Use sample data only.

## Navigation and layout

React Router mounts `src/dashboard/AppLayout.jsx` for the signed-in routes. Guests return to Login. The workspace keeps the navigation mounted, focuses the main region on route changes and shares notes through the router outlet.

| Route | Purpose |
| --- | --- |
| /notes | All active notes with pinned entries first |
| /favorites | Active starred entries |
| /trash | Deleted entries, newest deletion first |
| /notes/new and /notes/:noteId | Full-page editor for a blank draft or an active note |
| /profile | Edit name, bio and photo for the current identity |
| /settings | Appearance, note preferences and account controls |

At 1024px and wider the sidebar stays visible. Below that width the header opens a modal navigation drawer. Escape, the backdrop, a route link or the close button dismisses it. On mobile the floating plus opens New Note on populated All Notes and Favorites views. Empty views use their illustrated action. Search with no matches offers Clear Search. The account menu includes Profile, Settings and Log out.

Grid uses one, two or three columns based on available space. List condenses previews into rows. The layout preference is saved in localStorage under `monerkhata.viewMode`. Appearance uses the existing Paper, Dark and System preferences at /settings. Cards, botanical artwork and empty states reuse the [local assets](assets.md). Transitions respect reduced motion.

## Card previews and mobile controls

- Grid uses one column through 325px of collection width, two through 840px and three above that. In All Notes the last odd visible pin spans a two-column row. Its artwork sits beside the text. Filtering and pin changes use the same rule.
- Titles wrap to two lines. Below 170px of card width the title moves beneath the controls. Compact cards use 17px icons with separate targets. Compact note actions have 40px targets. Pinned articles include a screen reader description.
- Grid and List show up to three read-only checklist rows with a remaining count. Strings represent pending tasks. Objects can provide `text`, `checked` and an optional stable `id`. The first-line indicator measures 16px through 660px of collection width and 18px above. A checkmark and accessible status distinguish completion.
- Below 1024px, the 56px New Note link hides after 28px down and returns after 14px up, within 40px of the top or within 2px of the bottom. Search focus, menus and the drawer temporarily hide it. A dedicated bottom strip reserves 76px plus the device safe area. The workspace scrolls above the strip, which releases its space when the action becomes inert. Hidden links leave the tab order. The 14px slide takes 220ms with motion enabled. Bottom padding includes the safe area.

## Phase 5.5 verification

In Chromium at 320 × 568, the second Favorites menu at (279, 499) and the second All Notes menu at (279, 523) both received the intended hit after the change. The browser tests check the centers of visible card actions through scrolling, sorting and layout changes.

At 1470 × 735 the sample Favorites image row went from 314.9px to 281.2px, matching the Dashboard at the same 349.9px width. At 390 × 844 the first Trash row went from 226.5px to 215.5px with 42px targets. Narrow cards stack Restore and Delete Forever.

## Phase 3.5 verification

Chromium measured the first pinned row with the demo data and local fonts. Widths stayed unchanged. Smaller responsive minimums, tighter rules and contained artwork reduced row height.

| Viewport | Card width | Previous height | Current height | Reduction |
| --- | --- | --- | --- | --- |
| 1366 × 768 | 325px | 310.8px | 274.3px | 11.8% |
| 1440 × 900 | 343px | 317.1px | 279.2px | 11.9% |
| 1470 × 679 and 1470 × 735 | 350px | 319.6px | 281.2px | 12.0% |

Grid and List geometry checks covered Paper, Dark and System at the sizes above plus 320×568, 360×800, 375×812, 390×844, 412×915, 430×932, 768×1024, 820×1180, 1024×768, 1280×720, 1280×800, 1536×864 and 1920×1080. Browser tests cover zero through seven pins, scrolling, focus and temporary bilingual fixtures. Physical keyboards on mobile devices, native software keyboards, screen readers and other browser engines still need device testing.

## Collections and actions

`sampleNotes.js` seeds ten active notes and three in Trash. Each has an id, title, content, checklist array, optional image, createdAt and updatedAt timestamps, nullable deletedAt, isPinned and isFavorite. Bengali samples can specify lang. The workspace subscribes to a local repository. Cards and search use readable text and task summaries derived from the document. `notes.js` filters, sorts and groups it and returns immutable updates. `Library.jsx` manages search and view selection. The workspace shares `useFeedback` with the editor. `Sections` and `NoteCard` render the results.

- Press Ctrl+K or Command+K to select search. Matches update as you type within the current collection. Search trims the query and compares Unicode-normalized, case-insensitive substrings in titles, body text and checklist items. Try **SPRINT** or **বৃষ্টি**. Escape clears the query while search has focus.
- Open a card with Enter. Use the three-dot menu to open, pin, star, duplicate or move it to Trash. Arrow keys, Home and End move between actions. Escape dismisses the menu.
- Pinning moves a note between sections in All Notes. Each section follows the selected sort order. Removing the final pin removes the section headings. The star works independently and changes Favorites immediately.
- Favorites keeps pins first in one grid or list. Entering the editor from a card preserves the collection, query and scroll position. Title sorting uses Bengali collation, case-insensitive matching and natural numbers. Blank titles go last within their group. Each collection remembers its own order in `monerkhata.sort.<scope>`.
- Moving a note to Trash sets deletedAt. Restore clears it. Both operations preserve the document, timestamps, pin and favorite flags. Trash has no expiration. Delete Forever targets a single deleted note. Empty Trash covers the full confirmed set, including hidden search results. Cancel or Escape leaves the contents alone.
- A shared queue shows up to five recent notifications one at a time. Reversible actions have a thin countdown line. Hover, keyboard focus, hidden tabs and pending Undo writes pause the clock. Queued notices retain their remaining time. Failed Undo can be retried while the original change remains current. Undo for pin, star, trash or restore checks the latest action for the field and merges the old value into the current record. Permanent deletion cannot be undone.
- Visit /notes?skeleton in development to inspect the loading treatment. Normal sample data loads synchronously.

## Profile and settings

Use sample information only. The email comes from the session and stays read-only. Save changes stores the trimmed display name, optional bio and avatar reference under `monerkhata.profile.v1.<identity>`. Cancel restores the saved values. Google metadata supplies display defaults until you save a local profile. The fixed demo login has a separate profile.

Choose a JPEG, PNG or WebP up to 5 MB. Drag the crop or focus the preview and press the arrow keys. Zoom and Reset adjust the selection. Apply photo keeps a temporary square crop up to 512 pixels wide. Save changes writes the blob to the existing IndexedDB pictures store under an `avatar:` key before updating the profile. A replacement failure leaves the old reference intact. Note cleanup considers only `local:` keys.

The device stores Paper, Dark or System in `monerkhata.theme`. System follows the browser’s color preference. The head script resolves the guest theme before React loads. Signed-in users get their own theme after session restoration. Theme, layout and Auto-save changes propagate across tabs. Log out ends the current Supabase or demo session. Change password and Delete account appear only in the local demo. Use dummy inputs.

A future Supabase adapter will need authenticated user IDs, private avatar storage and authorization for each profile and note. Replace the local profile and image services and the preference storage functions when those services exist. Local key separation provides no access control.

## Local editor

- The editor shares the signed-in layout. Open DIU360 ideas for the reference checklist. Enter in the title focuses the body. Select text before applying formatting. Ctrl or Command with K opens the link dialog, and S saves.
- The first control shows the current paragraph style. Choose Normal paragraph, Heading 2 or Heading 3. Open the menu with Enter, Space or an arrow key. Move with the arrow keys, select with Enter or Space and dismiss with Escape.
- Bold, Italic and Underline can be active together. Checklist, Bullet list and Numbered list convert the current list or selected lines. Link, Image, Undo, Redo and Clear formatting follow. The centered toolbar uses two rows when the writing column is narrower than 650px. Both rows and the divider stay above the scrolling text.
- Select an image to change alignment, edit its description or choose Small, Medium, Large, Full or Reset. Presets use 25%, 50%, 75% or 100% of the writing width, capped at the original size. On wide screens the corner handle commits one undo step on release. Escape dismisses the controls. Changes to size, alignment and alternative text belong to that document, so duplicates can safely share one image.
- The file limit is 5,242,880 bytes, with a decoded limit of 40 million pixels and 16,384 pixels per side. Retry image repeats a failed storage write. A missing image can be retried in place without deleting the note.
- A blank draft gets a persistent URL after its first meaningful save. Autosave waits 850ms after changes with a five-second limit during continuous input. With Auto-save enabled, Done, Back and editor cleanup flush pending edits.
- Turn off Auto-save in Settings (`monerkhata.autoSave`) to cancel pending timers and switch to manual saving. Save or Ctrl/Command + S commits the current note. Done saves and exits. Navigation and logout offer Keep editing, Discard changes or Save and leave. Discard keeps the last saved version. Browser unload warnings depend on the browser and cannot recover drafts after a crash.
- A failed write keeps the draft in memory. Retry after freeing space, or copy the text before leaving. If another tab changed the note, duplicate the draft to preserve both versions.
- `noteRepository.js` stores one record per edited note under `monerkhata.note.v1.<id>`. Tiptap JSON is authoritative. Updates replace the corresponding seed in memory. Original samples are converted on demand and stored edits take precedence. Trashed notes remain recoverable.
- `imageStorage.js` stores decoded and validated JPEG, PNG and WebP files up to 5 MB each as blobs in IndexedDB. Documents reference stable keys. The editor releases temporary URLs and attempts to discard never-saved images on exit.
- Permanent removal first commits a single list of deleted IDs at `monerkhata.removed.v1`. This prevents old sample records from returning even when every note is gone. Individual records are then removed. If removal is interrupted the list still hides them.
- The repository rechecks confirmed IDs and saved revisions, rejects a changed bulk set and uses Web Locks where available to coordinate restores and permanent deletions. Collections refresh on storage events. An open editor keeps its own revision. A conflicting draft can be saved as a new copy. Concurrent edits have no server arbitration and localStorage has no cross-tab transaction.
- After a successful deletion, image cleanup scans nested references across all surviving documents. It only considers local blobs from the deleted documents. When Web Locks are unavailable, a draft or editor holds the picture lock, or ownership is uncertain, cleanup skips those blobs. Unused files can therefore remain in IndexedDB.
- There is no cloud backup or account isolation. Browser storage limits, site data deletion and crashes can cause loss. A future remote repository will need asynchronous writes, version checks and explicit account ownership.

## Checks and next phases

Run `npm test` for the note logic and authentication checks. With the dev server running and [Playwright available](phase-2.5-review.md), run `node --test tests/browser/*.mjs`. Set MONERKHATA_URL to the Vite origin if it differs from http://localhost:5173.

Supabase integration comes later. The demo has no backend, upload service or real access control.
