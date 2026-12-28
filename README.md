# MonerKhata — মনের খাতা

মনের কথা, মনের খাতায়।

MonerKhata is a personal journal for writing in English and Bengali. The full-page Tiptap editor connects to [note management](docs/dashboard.md) with scoped bilingual search, sorting, Favorites, Trash and Undo. Sign in at /login to open /notes. Open /settings to select Paper, Dark or System, set the collection layout or switch to manual saving.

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
| npm test | Run Node validation, mock service and notes tests |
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
| src/account/ | Profile form, photo adjustment, theme previews and account demonstrations |
| src/dashboard/ | Signed-in layout, sample notes, collection logic and controls |
| src/editor/ | Lazy editor, toolbar, rich document helpers and autosave |
| src/routes/ | Route table |
| src/pages/DesignSystem/ | Removable preview and examples |
| docs/ | [Reference analysis](docs/design-reference.md), [design guide](docs/design-system.md) and [asset catalog](docs/assets.md) |
| references/ | Local design images, ignored by Git and unused at runtime |

## Scope and future work

Authentication is currently a frontend-only simulation. No real accounts, passwords or verification emails are managed by a backend.

The development server enables mock authentication. Production builds disable it. Notes, pictures, layout and per-page sorting preferences persist in this browser after logout. The demo identities on one origin share notes and preferences. Each profile has its own local key. Use sample content only. Clearing site data removes local edits.

Trash keeps notes until you restore or permanently delete them. Empty Trash includes entries hidden by search. Permanent deletion has no Undo.

Open DIU360 ideas to try the BookLoop checklist, or choose New Note to start a draft. See [local saves and editor controls](docs/dashboard.md#local-editor). Open [My Profile](docs/dashboard.md#profile-and-settings) to edit the local display name, bio and photo. Supabase integration comes later. Remove or restrict the design preview before public release.
