# MonerKhata — মনের খাতা

মনের কথা, মনের খাতায়।

MonerKhata is a personal notebook for writing in Bengali and English. Warm paper, botanical drawings and ruled pages frame a full-page rich text editor. The project combines a local notebook with Supabase authentication as a backend learning exercise.

Sign in with Google or [email and password](docs/authentication.md#email-and-password-login). A [six-digit email code](docs/signup-otp.md) confirms signup. [Supabase Auth](docs/authentication.md) manages sessions, and a database trigger creates the profile and settings.

[**Remember me**](docs/authentication.md#remember-me) keeps a password session across visits when browser storage permits. Leave it unchecked for a tab session. [Forgot password](docs/authentication.md#password-recovery) uses a six-digit email code and returns you to Login after reset. Notes stay in this browser without cloud backup. Use sample content until database ownership policies and server-side persistence are in place.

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
```

Choose one development mode before starting Vite.

- **Configured Supabase project.** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SIGNUP_OTP_ENABLED` in an ignored `.env.local` using the [setup instructions](docs/authentication.md#local-setup-and-redirects). Run `npm run dev` and open the URL Vite prints (usually `http://localhost:5173`). Leave `VITE_MOCK_AUTH` unset for real password login and recovery. A recovery request can send email. Confirm the redirect settings for that origin before using Google sign-in.
- **Local notebook demo.** Run `VITE_MOCK_AUTH=true npm run dev` and use the [fixed demo login](docs/authentication.md#demo-boundaries). Open **DIU360 ideas** for an example checklist. The flag only enables demo controls in development. With Supabase configured, Google and email signup still use the real project and may create users or send email.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with demo access off by default |
| `npm run lint` | Check JavaScript, JSX and React Hooks |
| `npm run test:db` | Run isolated database tests with PGlite |
| `npm test` | Run Node tests, including the same database tests |
| `npm run preview:emails` | Generate [offline previews of the three authentication emails](docs/email-templates.md) |
| `npm run build` | Generate the static bundle in `dist/` |
| `npm run preview` | Inspect that build locally with mock authentication disabled |

The [authentication test guide](docs/authentication.md#verification) explains how to run focused Playwright checks with mocked Auth. Production builds support configured Google sign-in, email signup, password login and recovery. The demo adapter is disabled.

## Technology and structure

React and JavaScript run on Vite. React Router manages navigation, Tiptap uses ProseMirror documents, Lucide supplies icons and Fontsource bundles Lora, Source Serif 4 and Noto Serif Bengali. Plain CSS uses custom properties and container queries.

| Path | Responsibility |
| --- | --- |
| `src/routes/`, `src/pages/` | Route guards, page titles, authentication screens and the design preview |
| `src/dashboard/` | Workspace, collections, search, sorting, menus and Undo |
| `src/editor/` | Tiptap, draft lifecycle, formatting and pictures |
| `src/account/` | Profile, photo crop, preferences and account demonstrations |
| `src/lib/`, `src/services/`, `src/hooks/`, `src/context/` | Local persistence, authentication adapter, preferences and themes |
| `src/components/`, `src/styles/`, `src/assets/`, `public/` | Shared UI, paper surfaces, artwork, icons and licenses |
| `supabase/` | [Schema and migrations](docs/database-setup.md), configuration and [database verification](docs/database-verification.md) |
| `tests/` | Unit tests and isolated browser regressions |

## Data storage

Notes, Trash records, preferences and profile fields live in localStorage. IndexedDB holds note pictures and avatar blobs. Real accounts use separate local keys based on the Auth UUID. Demo identities on the same origin share notes and preferences. The app never imports demo notes into a real account. Signing out leaves local content in place. Changing the browser, hostname or port changes which storage you see. Clearing site data can permanently remove your work.

Empty Trash includes entries hidden by search. There is no automatic deletion. The editor can save locally after loading without a connection. Reloading the website offline is not supported.

Read the [frontend architecture](docs/frontend-architecture.md), [editor and dashboard guide](docs/dashboard.md), [design system](docs/design-system.md) and [artwork catalog](docs/assets.md).

## Roadmap

[Phase 8 ownership policies and API permissions](docs/database-security.md) are tested locally. Cloud deployment is pending. The [backend roadmap](docs/authentication.md#future-work) includes database-backed notes and private Storage. Sharing and realtime updates are longer-term goals. The [backend integration map](docs/backend-integration-map.md) identifies the local services to replace.

## Author

Rakib Hasan Piyas · [GitHub](https://github.com/rhpiyas) · [Portfolio](https://rhpiyas.work/)
