# MonerKhata — মনের খাতা

মনের কথা, মনের খাতায়।

MonerKhata is a personal journal for writing in English and Bengali. Phase 1 establishes the frontend design system for a full-stack learning project. The temporary [Design System Preview](http://localhost:5173/design-system) is the only application screen. The root redirects there and unknown routes show a torn-page illustration.

## Run locally

Use Node.js 24 and npm 11 (tested with 24.17.0 and 11.13.0). From the project root run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite and visit /design-system. If dependencies are already installed, only the second command is needed. No environment variables or external accounts are required.

| Script | Purpose |
| --- | --- |
| npm run dev | Run Vite with hot reload |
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
| src/context/ and src/hooks/ | Theme provider and consumer hook |
| src/styles/ | Reset, tokens, themes, typography, utilities and motion |
| src/routes/ | Route table |
| src/pages/DesignSystem/ | Removable preview and examples |
| docs/ | [Reference analysis](docs/design-reference.md), [design guide](docs/design-system.md) and [asset catalog](docs/assets.md) |
| references/ | Local design images, ignored by Git and unused at runtime |

## Scope and future work

Only the appearance preference persists. Form examples and sample cards are local demonstrations. Use sample values. No accounts, authentication, note storage, email delivery, database or backend exist yet.

Planned account routes are /login, /signup, /verify-email, /forgot-password and /reset-password. Future writing and library routes are /notes, /notes/new, /notes/:noteId, /favorites and /trash. Personalization will use /profile and /settings.

In later frontend phases, introduce src/services/ with mock data and local storage behind four interfaces. Use authService for sessions, verification and recovery, noteService for editing, search, pins, favorites and trash, profileService for identity and preferences, and storageService for attachments. Connect those interfaces manually to Supabase in a later learning phase. Rich text, images, auto-save, sharing and realtime updates remain future work. Add shared layouts, constants and utilities as actual consumers appear. Remove or restrict the preview before public release.
