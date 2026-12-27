# Authentication review · Phase 2.5

## Visual checks

At 1470 × 679, the signup action originally ended about 706px from the top, or 774px with all four validation errors. The refined action ends around 631px in both states. The test measures the bottom edge after fonts and motion settle. The full page fits without clipping or zoom changes.

Reviewed the five auth references, mobile composition, both dashboard palettes and note editor alongside Chromium screenshots. The cover retains the original logo, paper, Bengali tagline and journal. Curved pages, lighter shadow hatching and finer pen details replace the stiffest shapes. The artwork remains a cleaner vector interpretation of the reference engraving.

## Verification

Checked all five screens in Paper, Dark and System appearance at these CSS viewport sizes.

| Group | Sizes |
| --- | --- |
| Portrait phones | 320×568, 360×800, 390×844, 412×915 |
| Landscape phones | 568×320, 844×390 |
| Tablets | 768×1024, 1024×768 |
| Laptops and desktops | 1280×720, 1280×800, 1366×768, 1440×800, 1470×679, 1470×735, 1440×900, 1536×864, 1920×1080 |

The viewport sweep found no horizontal overflow, missing fonts or broken illustrations. OTP digits stayed on one row. Short phones still scroll vertically for longer forms. Browser checks also covered remembered and tab sessions, validation, rapid switching, keyboard entry, paste, OTP expiry and resend, recovery, route guards and the theme preview.

The sweep used headless Chromium, emulated touch and a controlled clock. Virtual keyboards on physical phones, native autofill, real mobile browser chrome, screen readers and other browser engines need separate device testing.

## Repeat the focused browser tests

Run the development server with the [local demo](authentication.md) enabled. These optional tests use Node's test runner with Playwright and Chromium. Use the URL printed by Vite. To keep test tooling separate from application dependencies on macOS or Linux, run the following from the project root.

```sh
npm install --prefix tmp/qa --no-save playwright@1.66.1
./tmp/qa/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/tmp/qa/node_modules" MONERKHATA_URL="http://localhost:5173" node --test tests/browser/auth.mjs
```

The two repeatable browser tests cover short-screen signup, error correction, tab and history alignment, narrow OTP entry and single-use recovery. The broader visual sweep was a separate review. Run `npm test` for the seven validation and mock-service tests without browser tooling.
