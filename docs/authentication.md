# Authentication

**Sign Up makes a real Supabase request in both development and production.** It can create an identity and send email. For a local notebook demo, use Login with `demo@monerkhata.test` and `Demo1234`. Never enter a real password on the demo Login page.

## Email registration (Phase 4.3A)

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the intended environment before starting Vite or building. Use only a publishable browser key. Missing configuration shows an error on submission. There is no demo registration fallback.

1. `SignupPage` uses `useAuthForm` and `authValidation.js`. The first invalid field gets focus. Names allow Bengali and other Unicode letters, marks, spaces and common punctuation. The existing rules require two letters and at most 80 code points. Email must have a valid local part and dotted domain. The password must contain 8–128 code points including at least one non-whitespace character. Confirmation must match exactly.
2. `signUpWithEmail` in `services/authService.js` loads the single client from `lib/supabase.js` on demand. The registration service trims outer name and email whitespace, preserves internal spaces and sends the password unchanged. Only these fields reach [Supabase signUp](https://supabase.com/docs/reference/javascript/auth-signup).

   ```js
   await supabase.auth.signUp({
     email: address,
     password,
     options: { data: { full_name: fullName.trim() } },
   })
   ```

3. Supabase places the name in `auth.users.raw_user_meta_data`. On a new identity, the [deployed database trigger](database-setup.md#phase-42--automatic-user-initialization) creates a profile and default settings using the Auth UUID. The browser never inserts or queries these rows during signup. A profile may exist before email confirmation.
4. `useAuthRequest` locks the form, shows progress and ignores results after unmount. A service lock prevents duplicate requests across form remounts in the same tab. Leaving before client loading finishes cancels submission. A request already sent may still complete on the server. There is no automatic retry.
5. On success the form unmounts and its identity draft is cleared. The router replaces the signup entry with `/verify-email`. Only a status and, when pending, a masked email travel in history state. No passwords, full name, provider responses or tokens are stored there.

## What the response means

- **User with a null session.** Show “Check your email for verification instructions.” This also covers obfuscated responses. Never inspect identities to determine whether an address is registered. Refreshing this entry cannot grant access. **Back to Sign Up** opens a fresh form.
- **Session returned.** This differs from the expected confirmation configuration. The SDK holds the session in memory only. The app shows a completion notice and leaves the workspace closed. Persistence, automatic refresh and URL callback handling are disabled for this registration-only client. Review these options when adding session management.
- **Failure.** Stay on Signup and re-enable the form. `utils/authErrors.js` maps [provider codes](https://supabase.com/docs/guides/auth/debugging/error-codes) and HTTP statuses to safe feedback. Account conflicts and unknown errors share a generic message. Never log submitted credentials, tokens or complete responses.

## Demo boundaries

- Login and Remember me control a browser-only demo flag. Login, account recovery and demo workspace access are disabled in production or with `VITE_MOCK_AUTH=false`. This switch does not disable real registration.
- Only demo **Forgot password** issues a local six-digit challenge. Resend has a 60-second cooldown and the code expires after five minutes. Verification allows one temporary demo reset. It never signs anyone in. Legacy signup codes are ignored.
- A signup result takes priority over a recovery challenge on `/verify-email`. Without either context the route returns to Login. There is no signup OTP, resend, Google OAuth or real login yet. Google shows a preview in development and is disabled in production.
- Browser-local notes are shared across demo identities. A demo session flag cannot authorize database access. Keep real sessions separate from local sample data.

## Verification

Run `npm test`, `npm run lint` and `npm run build`. For [optional Chromium tests](phase-2.5-review.md#repeat-the-focused-browser-tests), reuse the development server and run `node --test tests/browser/auth.mjs tests/browser/registration.mjs` with Playwright available via NODE_PATH. The tests stub the client and block external HTTP. They do not verify hosted registration.

For a manual test, first confirm a separately authorized **test project** and a mailbox you control. A valid submission may send email.

1. Open `/signup`. Try a blank name, invalid email, short password and mismatched confirmation. Check the first error receives focus.
2. Enter a Bengali or English name, a test address and a unique matching password. Submit once. Check the loading state and masked email. Do not share credentials or email links.
3. Refresh the verification screen. Confirm there is no demo code, resend or workspace access. Return to Signup and check that the fields are empty.
4. In that test project, verify email delivery and the profile and settings for the new UUID through authorized checks. Check that the name is trimmed and the avatar path is empty.

Before Phase 5, confirm whether the email template supplies a link or a numeric code. Only implement the matching verification flow once confirmed. Verify expiry and resend limits with Supabase and establish a trusted session before opening protected routes.
