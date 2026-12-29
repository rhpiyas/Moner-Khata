# Phase 7 frontend checklist

Baseline commit `b78d144` on `main`. All persistence and destructive tests used disposable profiles and generated fixtures. The 13 design references were reviewed locally. The README screenshots come from the running app.

## Coverage

| Area | Status | Evidence and limits |
| --- | --- | --- |
| Authentication | Verified in the local demo | Form switching, validation, OTP entry and paste, timers, recovery, guard redirects and logout |
| Dashboard and Favorites | Verified in Chromium | Pin grouping, favorites, search, sorting, Grid/List, mobile action area, menus, toast and Undo |
| Editor | Verified in Chromium | Blank drafts, rich text, history, links, tasks, images, bilingual text, long strings, manual and automatic saves, navigation guards |
| Trash | Verified in disposable storage | Undo, Restore, permanent deletion, filtered Empty Trash, stale revisions, empty reload and shared images |
| Profile and Settings | Verified in Chromium | Name, bio, crop, photo changes, stale saves, Save and leave, appearance, layout, Auto-save and account demos |
| Themes and branding | Verified | Paper, Dark, emulated System changes, route titles, SVG and PNG icons, theme-color and direct invalid URLs |
| Responsive layout | Verified in emulation | 576 route/theme/size combinations. No horizontal overflow detected. Physical keyboards, safe areas and browser chrome need device checks |
| Accessibility | Partially verified | Focus, keyboard operation, labels, hit tests, reduced motion and 48 axe-core scans. Screen reader and physical device checks remain |
| Persistence and errors | Verified with simulated failures | Corrupt JSON, storage denial and quota, failed writes, stale tabs, missing images, retry and a separate injected render failure |
| Performance | Measured locally | Vite assets, local production entry and a development collection exercise. No field performance data |
| Build and regression | Passed | Lint, Vite production build, 35 Node tests and 51 Chromium tests |
| Backend | Pending | [Integration map](backend-integration-map.md). Auth and storage remain local simulations and browser services |

## Repeat the regression checks

```sh
npm run lint
npm test
npm run build
```

For browser checks, run `npm run dev` in one terminal. In another terminal, use the exact Vite origin and a separate tooling directory. These commands use a POSIX shell.

```sh
npm install --prefix tmp/qa --no-save playwright@1.66.1
./tmp/qa/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/tmp/qa/node_modules" MONERKHATA_URL="http://127.0.0.1:5178" node --test tests/browser/*.mjs
```

The example origin was used for this review because port 5173 belonged to another project. The tests depend on the Vite development modules. Use `npm run preview` separately to inspect production assets and the disabled demo. Never run destructive manual tests in a personal profile.

## Additional review

The separate Chromium sweep checked Login, Signup, verification, both password pages, All Notes, Favorites, Trash, editor, profile, settings and 404 in Paper and Dark. The 24 viewport pairs included the following groups.

- Phones and reduced heights — 320×568, 358×620, 360×800, 375×812, 390×844, 390×360, 430×932, 559×380 and 560×380.
- Tablets and breakpoint edges — 600×900, 601×700, 621×900, 768×1024, 820×1180, 850×800, 851×800, 1023×768 and 1024×768.
- Desktops — 1280×720, 1280×800, 1440×900, 1470×735, 1536×1024 and 1920×1080.

At 390×844 and 1280×720, axe-core 4.14.1 ran rules tagged WCAG 2.0/2.1 A and AA. After correcting label mismatches, the final scans reported no violations for the tested views. The scans covered rendered page states. Dialog and screen reader coverage remains partial. The automated suite checks additional dialog, pointer, touch and keyboard behaviors.

Separate Playwright smoke tests passed in Firefox 162.0.1 and WebKit 27.2. Each exercised login, creation with Bengali and English text, Favorites, persistence after reload, reopening the editor, Dark appearance, navigation at 320×568, Trash and Undo. Neither run reported console errors or warnings. This is a subset of the Chromium suite. WebKit coverage does not establish compatibility with Safari on physical Apple devices.

## Production measurements

Vite reports decimal kB. Each cell shows uncompressed / gzip. Totals include optional routes, shared modules and the design preview. Initial downloads exclude those lazy chunks.

| Asset | Baseline | Phase 7 |
| --- | ---: | ---: |
| Entry JavaScript | 400.96 / 128.02 | 344.52 / 110.62 |
| Entry CSS | 51.03 / 13.11 | 24.67 / 7.23 |
| Editor JavaScript chunk | 453.22 / 144.13 | 454.03 / 144.39 |
| Editor CSS chunk | 8.03 / 2.52 | 8.36 / 2.60 |
| All JavaScript | 854.18 / 272.15 | 884.18 / 287.31 |
| All CSS | 59.06 / 15.63 | 63.91 / 20.72 |

Deferring the workspace and secondary pages reduced entry JavaScript by 14.1% and entry CSS by 51.7%. Total output grew with new UI, safety checks and separate shared chunks. Tiptap and ProseMirror remain the largest deferred code. The three local variable fonts total 276.69 kB and both texture tiles total 67.30 kB.

A production preview opened a protected URL in three fresh Chromium contexts. Each landed on Login and fetched just the entry JavaScript. First contentful paint was 32 ms in Paper, 24 ms in Dark and 28 ms in System with a dark preference. Observed layout shift was zero in those visits. These single local samples are sensitive to caching and machine load. No Lighthouse score or production-host estimate was derived.

A separate development run filtered 210 visible notes to one match in about 40 ms including Playwright overhead. No animations remained on the settled collection. Normal-motion pin and Trash operations completed without console errors. Expected React error reports during deliberate render-failure injection were isolated from the clean regression run.

## Release limits

- Test actual iOS and Android keyboards, Bengali IME composition, touch gestures, high zoom and assistive technologies before a public release.
- Browser data can be lost when storage is cleared. Failed writes and manual drafts may exist only in memory. A loaded editor can save locally offline, but there is no offline installation or guaranteed offline reload.
- Shared demo notes provide no account isolation. Cleanup deliberately retains uncertain image references. No public deployment, canonical URL, cloud storage or real email flow exists.
