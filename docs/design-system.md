# Design system

Use the preview at /design-system to test changes to shared components. Keep specimen data and navigation inside the preview folder.

## Paper and ink

Use semantic properties from src/styles/themes.css. These values are base colors before texture blending.

| Token | Paper | Dark |
| --- | --- | --- |
| --background | #f8efdf | #171e19 |
| --sidebar-bg | #f1e4cd | #111812 |
| --card | #fff7e9 | #262e26 |
| --text | #172c19 | #f5ead3 |
| --muted | #62563f | #cec3ac |
| --primary | #19371d | #b9ca8b |
| --on-primary | #fff8e9 | #182516 |
| --secondary | #d9dcc0 | #3d4c2d |
| --accent | #a85224 | #e19a63 |
| --border | #cdbd9f | #687553 |
| --danger | #992f1d | #ffa088 |

Reserve --outline for field borders, --focus for keyboard focus, --star for favorites and --success and --warning for status. Always pair status color with text. PaperSurface accepts app, side, auth, editor, card or elevated. PaperCard supports padding, lined and ribbon. Apply .ruled to writing blocks and use the shared 2rem line height. The auth surface shades its right edge to suggest a spine.

The default is Paper. ThemeProvider reads monerkhata.theme, resolves system with matchMedia and sets data-theme on the document element. The early script in index.html mirrors the initial choice to prevent a flash. Keep both readers aligned. useTheme exposes theme, resolved and setTheme. Restricted storage falls back to session memory.

## Type and layout

Use Lora for --font-brand and --font-heading, Source Serif 4 for --font-body and Noto Serif Bengali for --font-bengali and mixed text fallback. Mark Bengali passages with lang="bn". Body text is 17px at the default root size with 1.55 leading. Headings scale with the viewport. Local variable WOFF2 files support regular through bold. SIL Open Font License 1.1 notices ship in public/licenses/.

Spacing follows 4px steps. Use --radius for 8px controls, --panel for 14px cards and --pill for round switches. Start with stacked specimens. At 640px use paired columns. At 1024px switch from a menu to a sticky sidebar near 21% width. Main content caps at 1152px. The gallery fits as many 215px specimens as space permits.

## Controls and motion

- Use Button with primary, secondary, outline, ghost or danger. Loading disables activation. Give IconButton a descriptive label.
- TextInput, PasswordInput and TextArea accept native input props, visible label, helper, error, leading and trailing content. PasswordInput owns the visibility button. Checkbox and ToggleSwitch use native checkbox behavior.
- SegmentedControl takes a label, options with value and label, current value and onChange. Native radio semantics support arrow keys. Supply a matching value.
- Modal uses a controlled native dialog. Pass open, onClose, title and description. Restore focus through the native close behavior. Keep the dialog fixed even when using panel styles.
- Prefer 140ms for presses, 220ms for selection and dialog changes and 300ms for larger entrances. Use .fade or .rise sparingly. Respect reduced motion and keep all decorative layers clear of interaction.

## Authentication layouts

The auth styles in `src/components/auth/` scope the type scale to the journal. Lora headings range from 38 to 52px on desktop. Source Serif 4 inputs reach 20px on desktop and stay at 16px on phones. Actions reach 22px, and the compact feedback line uses approximately 14–16px. The Bengali tagline uses the existing Noto Serif Bengali face.

The 45/55 spread keeps the cover independent of the active form. At heights up to 800px, the top inset, heading gap and signup spacing contract. Mobile pages normally stack. Landscape phones use a 39/61 spread when there is enough width. Allow natural scrolling for validation, larger text and short screens.

The route controls a 270ms sliding selection and a directional 10px form entrance over 220ms. Keep focus in the radio group when switching. Other route changes focus the named form region so the next Tab reaches its first control. Existing reduced-motion rules apply.
