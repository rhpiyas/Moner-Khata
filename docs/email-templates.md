# MonerKhata authentication emails

The owner installed and tested the branded signup email. The owner installed and previewed the branded Reset password template with `{{ .Token }}` and hosted artwork. The owner reported completing live recovery in Phase 7.8. See the [recovery regression checks](authentication.md#recovery-regression-checks). Email change remains future work. The templates work independently of React, Vite, SMTP credentials and a running Supabase project. No script here updates a hosted project or sends mail.

## Review the designs locally

Use Node.js 24 and npm from the repository root. On macOS, run

```sh
npm run preview:emails && open tmp/emails/preview/index.html
```

On other systems, run `npm run preview:emails` and open the printed file URL. No server or app route is involved. Choose an email, a sample code, boxes or simple text, images on or off, and a width from 320 to 600 pixels or Desktop. Use a window wide enough for the selected width. The preview shrinks to fit smaller windows.

The preview reads the checked-in HTML and stops if it differs from the generator. Its restricted renderer checks the expected Go actions and slice bounds before evaluating the selected branch. Images on uses the same layout with local artwork. Images off uses the standalone image-free file. The preview contains sample codes. **Never paste a file from `tmp/emails/preview/` into Supabase.**

## Choose the files

Each directory below contains `confirmation.html`, `recovery.html` and `email_change.html`. Each file is a complete HTML document with its own styling.

| Artwork | OTP display | Directory to copy from |
| --- | --- | --- |
| No remote images required | Six boxes with length guard | `supabase/templates/` |
| No remote images required | Single token only | `supabase/templates/simple/` |
| Public HTTPS images | Six boxes with length guard | `tmp/emails/hosted/` after building with a URL |
| Public HTTPS images | Single token only | `tmp/emails/hosted/simple/` after building with a URL |

For a future signup template update, build the illustrated version below. In Supabase **Authentication → Emails → Confirm signup**, paste the **entire** `tmp/emails/hosted/confirmation.html` into the HTML editor. Set the subject from the table, check the preview and save. Leave the installed recovery template unchanged and email change inactive. The generated HTML includes a short hidden inbox preview.

| File | Supabase Dashboard | Subject |
| --- | --- | --- |
| [confirmation.html](../supabase/templates/confirmation.html) | Authentication → Emails → Confirm signup | Verify your MonerKhata account |
| [recovery.html](../supabase/templates/recovery.html) | Authentication → Emails → Reset password | Reset your MonerKhata password |
| [email_change.html](../supabase/templates/email_change.html) | Authentication → Emails → Change email address | Confirm your MonerKhata email change |

Use the authentication template for email changes. The similarly named notification goes out after a change.

## Prepare the illustrated version

The five branding images are public in the Supabase Storage bucket `email-assets`. The committed HTML keeps the cream paper, ink colors, wordmark, dividers, rules, instructions, OTP and credit without any network requests. The illustrated design adds these files from [public/email-assets](../public/email-assets).

| Asset | Design |
| --- | --- |
| `paper-texture.jpg` | Repeating JPEG prepared from the app's `paper-light.webp` |
| `monerkhata-logo.png` | Open notebook with sprouting leaves drawn for the approved reference |
| `bookmark.png` | Textured rust ribbon based on the app's paper bookmark |
| `botanical-illustration.png` | Flowering stems using the leaves and petals from `sidebar-flower.svg` |
| `clock.png` | Outline clock next to the expiration |

After arranging permanent hosting, open each file in a private browser window to confirm anonymous access over HTTPS. Use a public directory that serves the real image bytes without cookies, expiring signatures or redirects to login. A normal Vite build copies the five files into `dist/email-assets/`. Building does not publish them.

Build against the public branding directory from the repository root.

```sh
npm run build:emails -- --assets "https://qrybyuannlpvezqlwiiv.supabase.co/storage/v1/object/public/email-assets"
```

Check the successful build message and inspect the absolute URLs in `tmp/emails/hosted/`. The script checks URL syntax only. It cannot verify ownership, DNS, file availability or mail proxy access. Do not use a private hostname, a signed URL or a secret. Supabase receives literal image URLs. There is no runtime Vite substitution. Regenerate and replace the hosted HTML if the directory changes.

## How verification works

1. Supabase Auth generates the OTP and renders the email using [its email template variables](https://supabase.com/docs/guides/auth/auth-email-templates).
2. Resend delivers the resulting message.
3. The [signup](signup-otp.md) or [recovery](authentication.md#password-recovery) form submits the digits to Supabase with the corresponding verification type. The email contains no link, button or verification logic.

The only input is `{{ .Token }}`. For six ASCII digits, `{{ if eq (len .Token) 6 }}` guards six [Go string slices](https://pkg.go.dev/text/template#hdr-Functions), starting with `{{ slice .Token 0 1 }}` and ending with `{{ slice .Token 5 6 }}`. No integer conversion occurs, so initial zeros survive. Adjacent spans avoid spaces and table-cell separators when copying. Client-specific selection and autofill can still vary.

Other lengths render the complete token in a single block. That branch cannot rescue a renderer that rejects the syntax at parse time. If the hosted editor rejects the advanced template or a client splits the code, use the corresponding `simple/` file with only `{{ .Token }}`.

**Check the server settings before use.** The expected email OTP length is six digits and expiration is 300 seconds. Supabase enforces the actual deadline. The static line “Expires in 5 minutes” does not set a timer. Update that line, the signup preheader, the related tests and app constants whenever the policy changes.

With [Secure Email Change](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook#email-change-behavior-and-token-hash-mapping) enabled, the current and new inboxes each receive their own code. Both confirmations are required. The same neutral text works in either inbox and discloses neither address. Hook payload field names are separate from the Dashboard template variables.

## Maintenance and testing

Edit `scripts/emails/messages.js` for copy and `scripts/emails/layout.js` for layout. `assets.js` validates directory URLs, `build.js` writes deployable files, and `preview.js` and `render.js` create the offline review. Regenerate the committed files and check them with

```sh
npm run build:emails
npm run test:emails
npm run preview:emails
```

Commit the source and regenerated `supabase/templates/` files together. The no-argument build is deterministic. It leaves any earlier illustrated output untouched. Run the HTTPS build again for each illustrated release. The generated `tmp/` files stay outside Git.

[Automated checks](../tests/emailTemplates.test.js) cover exact text, tag balance, layout markers, URL safety, assets, code order, leading zeros, short and long codes, and parity with the committed HTML. They also run under `npm test`. Browser and hosted checks are separate.

The local review used Chromium at 320, 375, 390, 430, 600 and 800 pixels. It also covered missing images and stripped media queries. Separately, an offline Go `text/template` syntax check parsed the full files and evaluated fixture strings using a local variable in place of `.Token`. This did not exercise Supabase or Go's [HTML-specific escaping](https://pkg.go.dev/html/template).

The 580px fluid card uses presentation tables, inline mobile defaults, solid colors and local serif fallbacks. Larger screens get wider art and type via media queries. The logo has empty alt text because the adjacent wordmark is live text. Artwork sits in separate cells so it cannot cover instructions or the centered two-line credit. The flower ends above the footer divider to keep that credit clear on narrow screens.

### Before release

- Check that Confirm email is enabled and the project can edit templates. [Supabase documents a custom sender requirement](https://supabase.com/docs/guides/auth/auth-email-templates#hosted-projects) for some newer Free projects using its built-in email service. SMTP setup remains separate.
- Validate the selected files with the hosted renderer. Confirm the delivered codes, leading zeros, real expiry, both email-change recipients and the matching frontend flows in an authorized test environment.
- Inspect Gmail web, Android and iOS, Apple Mail, Outlook web and desktop with images on and blocked. Check narrow screens, selection, mobile autofill, dark mode and inbox previews. Outlook may flatten the spans or ignore maximum widths and rounded corners. Clients may remove backgrounds, override colors or suppress preview text. Use the simple version if needed.
- The owner verified live signup delivery and rendering. Repeat recovery checks after template or SMTP changes. Other mail clients and email change require separate verification.
