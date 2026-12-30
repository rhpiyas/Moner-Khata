# MonerKhata — মনের খাতা

মনের কথা, মনের খাতায়।

MonerKhata is a personal notebook for writing in Bengali and English. Warm paper, botanical drawings and ruled pages frame a full-page rich text editor. This project is an exercise in building a complete local frontend before learning backend integration.

**Google sign-in and email registration use Supabase**, including in development. Password login and recovery are optional development demos. Notes use browser-local storage without cloud backup or account-level protection. Use sample content.

## Screenshots

| All Notes in Paper | Note editor in Dark |
| --- | --- |
| ![Pinned notes, checklist previews and Bengali cards](docs/screenshots/notebook.webp) | ![Ruled writing area with centered toolbar and an interactive checklist](docs/screenshots/editor.webp) |

Captured in Chromium using the running development app, built-in examples and a fictional profile.

## Features

- Write rich text, format headings and lists, check off tasks, add links and undo edits.
- Insert JPEG, PNG or WebP images. Adjust width, alignment and alternative text.
- Pin and favorite notes, search both languages, sort each collection and switch between Grid and List.
- Duplicate notes, move them to Trash, restore them or undo recent changes. Permanent deletion requires confirmation.
- Choose Auto-save or manual Save. Use Ctrl/⌘ + S to save and Ctrl/⌘ + K to search a collection or edit a link while writing.
- Edit a local profile, crop a photo and choose Paper, Dark or System. Layouts adapt to phone, tablet and desktop widths and respect reduced motion.

## Getting started

Use Node.js 24 and npm 11. The local notebook demo needs no external account. See the [authentication guide](docs/authentication.md) for Supabase configuration.

```sh
git clone https://github.com/rhpiyas/Moner-Khata.git
cd Moner-Khata
npm ci
npm run dev
```

Open the address Vite prints. For the [local demo](docs/authentication.md#demo-boundaries), start with `VITE_MOCK_AUTH=true npm run dev` and use the fixed demo login. Google can create an identity and Sign Up can send email. In demo mode open **DIU360 ideas** for an example checklist. Use **Settings** to try manual saving.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with demo access off by default |
| `npm run lint` | Check JavaScript, JSX and React Hooks |
| `npm test` | Run the Node test suite |
| `npm run build` | Generate the static bundle in `dist/` |
| `npm run preview` | Inspect that build locally with mock authentication disabled |

The [frontend checklist](docs/frontend-checklist.md) includes optional Playwright instructions and measured results. A production build does not provide sign-in yet.

## Technology and structure

React and JavaScript run on Vite. React Router manages navigation, Tiptap uses ProseMirror documents, Lucide supplies icons and Fontsource bundles Lora, Source Serif 4 and Noto Serif Bengali. Plain CSS uses custom properties and container queries.

| Path | Responsibility |
| --- | --- |
| `src/routes/`, `src/pages/` | Route guards, page titles, authentication screens and the design preview |
| `src/dashboard/` | Workspace, collections, search, sorting, menus and Undo |
| `src/editor/` | Tiptap, draft lifecycle, formatting and pictures |
| `src/account/` | Profile, photo crop, preferences and account demonstrations |
| `src/services/`, `src/hooks/`, `src/context/` | Local persistence, authentication adapter, preferences and themes |
| `src/components/`, `src/styles/`, `src/assets/`, `public/` | Shared UI, paper surfaces, artwork, icons and licenses |
| `tests/` | Unit tests and isolated browser regressions |

## Data storage

Notes, Trash records, preferences and profile fields live in localStorage. IndexedDB holds note pictures and avatar blobs. Demo identities on the same origin share notes and preferences. Profiles use separate local keys. Signing out leaves local content in place. Changing the browser, hostname or port changes which storage you see. Clearing site data can permanently remove your work.

Empty Trash includes entries hidden by search. There is no automatic deletion. The editor can save locally after loading without a connection. Reloading the website offline is not supported.

Read the [frontend architecture](docs/frontend-architecture.md), [editor and dashboard guide](docs/dashboard.md), [design system](docs/design-system.md) and [artwork catalog](docs/assets.md).

## Roadmap

Upcoming phases cover password login, email verification, recovery, ownership policies and private Storage. Sharing and realtime updates are longer-term goals. The [backend integration map](docs/backend-integration-map.md) identifies the local services to replace.

## Author

Rakib Hasan Piyas · [GitHub](https://github.com/rhpiyas) · [Portfolio](https://rhpiyas.work/)
