# Artwork catalog

Original project assets are local. The catalog covers the original design assets and Phase 7 browser icons. Paths are relative to the project root. SVG artwork uses transparent backgrounds. The logo takes the current text color through a CSS mask. Illustrations use multiply in Paper and a warm monochrome screen blend in Dark. DecorativeIllustration also supports a single-color mask.

| Path | Purpose and creation | Themes |
| --- | --- | --- |
| src/assets/branding/logo.svg | Hand-authored notebook, page edges and sprouting leaves | Both |
| public/favicon.svg | Simplified notebook and leaf with a rust bookmark on a green tile | Fixed for both |
| public/favicon-32.png and public/apple-touch-icon.png | 32px browser fallback and 180px touch icon rendered from the SVG | Both |
| public/app-icon.png | 512 × 512 PNG rendered locally from the favicon with Sharp | Fixed for both |
| src/assets/textures/paper-light.webp | 384px square tile of layered periodic noise in cream tones | Paper |
| src/assets/textures/paper-dark.webp | 384px square tile with lower grain amplitude over charcoal green | Dark |
| src/assets/illustrations/auth-journal.svg | Curved mirrored pages, engraved edges, rust bookmark, fountain pen and blossoms. Phase 2.5 refines the stem, leaves and petals, reuses curved page contours and rules, and adds a tapered grip, split nib and hatched shadow | Both |
| src/assets/illustrations/sidebar-flower.svg | Asymmetric flowering spray using repeated petals and veined leaves | Both |
| src/assets/illustrations/decorative-leaf.svg | Rotated sprig with curved stems and buds for page corners | Both |
| src/assets/illustrations/profile-branch.svg | Trailing botanical stem for profile panels | Both |
| src/assets/demo/mountain.svg | Procedural ridgelines, hatching, sunrise and fir silhouettes | Both |
| src/assets/demo/rainy-window.svg | Drawn window frame with scattered rain strokes, books, plant and cup | Both |
| src/assets/demo/tea-cup.svg | Curved porcelain, saucer, flower motif and steam | Both |
| src/assets/empty-states/empty-notes.svg | Reduced open book and pen paths | Both |
| src/assets/empty-states/empty-favorites.svg | Ruled notebook with gold star polygon | Both |
| src/assets/empty-states/empty-trash.svg | Tapered wire basket with curved mesh paths | Both |
| src/assets/empty-states/empty-search.svg | Paper and double-ring magnifier paths | Both |
| src/assets/empty-states/not-found.svg | Two torn page shapes with broken rules | Both |

The illustrations use custom vector paths, repeated SVG groups and procedural linework. The journal and flowers have cleaner outlines and less irregular shading than the reference engravings. Empty states are original interpretations without dedicated screenshots. Dark mode deliberately unifies illustration colors, including the illustrated bookmark. Separate CSS ribbons retain their accent color. The sticky branding container inherits its paper background so the illustration blends correctly inside its own stacking context.

BrandLogo draws the curved underline inline. Paper.jsx and paper.css provide borders, ruled lines, shadows, spine, ribbon and section dividers. The textures are precomputed and repeated with CSS. Font files come from the three Fontsource variable packages listed in package.json. Their original license texts are distributed with the build.

## Google authentication

The [Google Identity brand bundle](https://developers.google.com/static/identity/images/signin-assets.zip) supplies the Android + Web light square icon. The local SVG isolates its 20 × 20 G by omitting the two button background and border paths and cropping the viewBox. The mask, colors and gradient are unchanged. The button uses the Latin 500 WOFF2 from [Google Sans](https://fonts.google.com/specimen/Google+Sans), distributed under the SIL Open Font License in public/licenses/google-sans.txt. Both assets load locally.
