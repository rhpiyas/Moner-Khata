# Dashboard · Phase 3.5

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

## Card previews and mobile controls

- Grid uses one column through 325px of collection width, two through 840px and three above that. Only the last odd visible pin spans a two-column row. Its artwork sits beside the text. Filtering and pin changes use the same rule.
- Titles wrap to two lines. Below 170px of card width the title moves beneath the controls. Compact cards use 17px icons inside separate 34 × 36px targets. Pinned articles include a screen reader description.
- Grid and List show up to three read-only checklist rows with a remaining count. Strings represent pending tasks. Objects can provide `text`, `checked` and an optional stable `id`. The first-line indicator measures 16px through 660px of collection width and 18px above. A checkmark and accessible status distinguish completion.
- Below 1024px, the 56px New Note link hides after 28px down and returns after 14px up, within 40px of the top or within 2px of the bottom. Search focus, menus and the drawer temporarily hide it. Hidden links leave the tab order. The 14px slide takes 220ms with motion enabled. Bottom padding includes the safe area.

## Phase 3.5 verification

Chromium measured the first pinned row with the demo data and local fonts. Widths stayed unchanged. Smaller responsive minimums, tighter rules and contained artwork reduced row height.

| Viewport | Card width | Previous height | Current height | Reduction |
| --- | --- | --- | --- | --- |
| 1366 × 768 | 325px | 310.8px | 274.3px | 11.8% |
| 1440 × 900 | 343px | 317.1px | 279.2px | 11.9% |
| 1470 × 679 and 1470 × 735 | 350px | 319.6px | 281.2px | 12.0% |

Grid and List geometry checks covered Paper, Dark and System at the sizes above plus 320×568, 360×800, 375×812, 390×844, 412×915, 430×932, 768×1024, 820×1180, 1024×768, 1280×720, 1280×800, 1536×864 and 1920×1080. Browser tests cover zero through seven pins, scrolling, focus and temporary bilingual fixtures. Physical keyboards on mobile devices, native software keyboards, screen readers and other browser engines still need device testing.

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
