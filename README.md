# MonerKhata — মনের খাতা

মনের কথা, মনের খাতায়।

MonerKhata is a personal journal for writing in English and Bengali. Phase 2.5 refines the frontend-only authentication demo built on the Phase 1 design system. See the [review and browser checks](docs/phase-2.5-review.md) for the responsive layouts, artwork and test results. Start at /login or change the appearance at /design-system.

## Run locally

Use Node.js 24 and npm 11 (tested with 24.17.0 and 11.13.0). From the project root run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Use `demo@monerkhata.test` with `Demo1234` or try Sign Up with sample data. Expand **Demo verification code** on the verification page. See the [authentication guide](docs/authentication.md) for recovery and session behavior. If dependencies are already installed, only the second command is needed. No environment variables or external accounts are required.

| Script | Purpose |
| --- | --- |
| npm run dev | Run Vite with hot reload |
| npm test | Run Node validation and mock service tests |
| npm run lint | Check JavaScript, JSX, Hooks and component exports |
| npm run build | Build the static bundle in dist/ |
| npm run preview | Serve the latest build locally |

React and JSX run on Vite. React Router handles navigation, Lucide React supplies interface icons and plain CSS uses custom properties. Fontsource packages bundle the type locally.

## Project map

| Directory | Contents |
| --- | --- |
| public/ | Browser icons and font licenses |
| src/assets/ | Branding, textures, illustrations, demo and empty-state artwork |
| src/components/ | Common branding, layout surfaces and reusable UI controls |
| src/context/ and src/hooks/ | Theme provider, validation, request and countdown hooks |
| src/pages/auth/ and src/components/auth/ | Five screens, journal spread and shared controls |
| src/services/, src/utils/ and src/constants/ | Authentication adapter, mock service, validation and limits |
| src/styles/ | Reset, tokens, themes, typography, utilities and motion |
| src/routes/ | Route table |
| src/pages/DesignSystem/ | Removable preview and examples |
| docs/ | [Reference analysis](docs/design-reference.md), [design guide](docs/design-system.md) and [asset catalog](docs/assets.md) |
| references/ | Local design images, ignored by Git and unused at runtime |

## Scope and future work

Authentication is currently a frontend-only simulation. No real accounts, passwords or verification emails are managed by a backend.

The development server enables mock authentication. Production builds disable it. The /notes page only confirms sign-in and provides logout. Use sample data. The preview remains available for testing Paper, Dark and System preferences.

The dashboard, editor, note storage, favorites, trash, profile and settings remain future work. A later backend phase can replace the auth service with Supabase Auth. No Supabase client, database or email service is installed. Remove or restrict the preview before public release.

Planned writing and library routes are /notes, /notes/new, /notes/:noteId, /favorites and /trash. Personalization will use /profile and /settings. Alongside authService, the planned interfaces are noteService for editing, search, pins, favorites and trash, profileService for identity and preferences, and storageService for attachments. Rich text, images, auto-save, sharing and realtime updates remain future work.
