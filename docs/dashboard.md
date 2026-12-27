# Dashboard · Phase 3

Run `npm run dev`, then sign in with the [demo account](authentication.md). All notes use temporary in-memory mock data. Refreshing or signing out restores the initial samples. Use sample data only.

## Navigation and layout

React Router mounts `src/dashboard/AppLayout.jsx` for the signed-in routes. Guests return to Login. The workspace keeps the navigation mounted, focuses the main region on route changes and shares notes through the router outlet.

| Route | Purpose |
| --- | --- |
| /notes | All active notes with pinned entries first |
| /favorites | Active starred entries |
| /trash | Deleted entries, newest deletion first |
| /notes/new and /notes/:noteId | Editor placeholders with a return link and a read-only preview for available notes |
| /profile and /settings | Phase 6 placeholders |

At 1024px and wider the sidebar stays visible. Below that width the header opens a modal navigation drawer. Escape, the backdrop, a route link or the close button dismisses it. The floating plus opens New Note on All Notes and Favorites. The account menu includes Profile, Settings and Log out.

Grid uses one, two or three columns based on available space. List condenses previews into rows. Only the layout preference is saved by the library in localStorage under `monerkhata.viewMode`. Appearance uses the existing Paper, Dark and System preferences at /design-system. Cards, botanical artwork and empty states reuse the [local assets](assets.md). Transitions respect reduced motion.

## Collections and actions

`sampleNotes.js` seeds ten active notes and three in Trash. Each has an id, title, content, checklist array, optional image, createdAt and updatedAt timestamps, nullable deletedAt, isPinned and isFavorite. Bengali samples can specify lang. The workspace owns the array in React state. `notes.js` filters, sorts and groups it and returns immutable updates. `Library.jsx` manages search, view selection and feedback. `Sections` and `NoteCard` render the results.

- Press Ctrl+K or Command+K to select search. Matches update as you type within the current collection. Search trims the query and compares Unicode-normalized, case-insensitive substrings in titles, body text and checklist items. Try **SPRINT** or **বৃষ্টি**. Escape clears the query while search has focus.
- Open a card with Enter. Use the three-dot menu to open, pin, star or move it to Trash. Arrow keys, Home and End move between actions. Escape dismisses the menu.
- Pinning moves a note between sections in All Notes. Each section keeps the latest updates first. Removing the final pin removes the section headings. The star works independently and changes Favorites immediately.
- Moving a note to Trash sets deletedAt and offers a brief Undo. Restore clears that timestamp and preserves both flags. There is no permanent deletion or Empty Trash action.
- Visit /notes?skeleton in development to inspect the loading treatment. Normal sample data loads synchronously.

## Checks and next phases

Run `npm test` for the note logic and authentication checks. With the dev server running and [Playwright available](phase-2.5-review.md), run `node --test tests/browser/auth.mjs tests/browser/dashboard.mjs`. Set MONERKHATA_URL to the Vite origin if it differs from http://localhost:5173.

The complete rich text editor belongs to Phase 4. Phase 5 will add persistent data management. Supabase integration comes later. The demo has no backend, upload service or real access control.
