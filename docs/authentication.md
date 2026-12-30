# Authentication

Both **Continue with Google** buttons and **Create account** use the configured Supabase project, even in development. They can create real identities. Email signup can send email. Email/password login and recovery are still development demos.

## Local setup and redirects

Use the project URL in `VITE_SUPABASE_URL` and its browser publishable key in `VITE_SUPABASE_PUBLISHABLE_KEY`. Keep local values out of Git. Restart Vite after environment changes. Google credentials belong in the Supabase Google provider settings. Anything exposed through Vite is public.

The redirect chain has two separate callbacks. See [Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google).

| Who redirects | Where they send the browser | Where to check |
| --- | --- | --- |
| Google | `https://qrybyuannlpvezqlwiiv.supabase.co/auth/v1/callback` for the existing project | Google Cloud OAuth web client → Authorized redirect URIs |
| Supabase | `http://localhost:5173/auth/callback` for local development | Supabase Authentication → URL Configuration → Redirect URLs. The existing `http://localhost:5173/**` covers it |

Use `http://localhost:5173` as the local website origin. Switching to the numeric loopback address, a different port, browser or device changes the storage available for PKCE.

## Google sign-in (Phase 4.3B)

1. Login and Signup call `signInWithGoogle` from a separate button. The email fields can be empty. The form locks during setup, and email registration shares the lock across tab changes within that document.
2. `googleAuth.js` asks the singleton SDK for `signInWithOAuth` with provider `google` and the current origin plus `/auth/callback`. There are no extra Google API scopes or offline access requests. The SDK creates a verifier, keeps it in its own storage and sends a challenge. With `skipBrowserRedirect: true`, the form can check that it is still mounted and that the URL points to the configured Supabase authorization endpoint before navigating.
3. Google checks consent and returns to Supabase. Supabase sends a short-lived code to the app. A redirect alone never opens the notebook. If a provider configuration failure stops at the hosted page, use Back and check both redirect settings.
4. `AuthCallbackPage` captures the response before the router starts. `oauthCallback.js` strips query and fragment data from browser history, checks errors first and rejects missing, duplicate and mixed-purpose responses. Only this route calls `exchangeCodeForSession`. The SDK uses its stored verifier to finish [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow). Automatic detection is off. One document shares one exchange promise, including during Strict Mode remounts. Reloading mid-exchange can require starting again. Future email confirmation and password recovery need separate routes.
5. A valid session opens `/notes` with history replacement. User-supplied destinations are ignored. After a failure the page displays safe text and a link to Login. Start a fresh attempt there. Never share callback URLs or log codes, tokens or provider responses.

## Session, routes and logout

`src/lib/supabase.js` creates one client with `flowType: 'pkce'`, `persistSession: true`, `autoRefreshToken: true` and `detectSessionInUrl: false`. The SDK owns stored tokens and refresh. The app keeps a display identity in memory.

- `useAuth` subscribes to `sessionStore.js`. The first subscriber starts `getSession()` and one [auth state listener](https://supabase.com/docs/reference/javascript/auth-onauthstatechange). The last unsubscribes. New events invalidate old reads. The synchronous listener handles initial sessions, sign-in, token refresh, user updates and sign-out. Returning from the browser back-forward cache triggers another read.
- Guards show a placeholder while initializing. Guests can open public auth pages. Protected routes require an identity. Signed-in users visiting Login or Signup go to Notes. A restoration error closes protected content and shows a safe message on Login. The callback sits outside both guards.
- The existing confirmation dialog and unsaved-edit checks lead to [local sign-out](https://supabase.com/docs/reference/javascript/auth-signout) with `scope: 'local'`. This ends the current Supabase session. Other devices and the Google browser account can stay signed in. If sign-out fails while the session is still active, retry from the workspace.
- The display name uses a valid `full_name`, then `name`, then “User”. A local profile takes precedence. The email comes from the Auth user. A trusted HTTPS Google photo may display when no local avatar is set. Initials cover unavailable photos. Metadata has no authorization role.
- For a new Auth user, the existing `on_auth_user_created` trigger calls `private.handle_new_user()` to initialize `public.profiles` and `public.user_settings`. React does no application-table reads or writes to sign in. Returning users keep their saved data.

## What remains local

The workspace is recreated on identity changes. Each real Auth UUID has independent note, trash, preference, picture and avatar keys. Profiles already use an identity key. New accounts start empty. Legacy demo data stays in place. Logout leaves saved content on this device. Local edits do not sync to Supabase or other devices.

Browser storage is readable to someone with access to that browser profile. Use sample content. Server-side permissions and RLS are required before exposing application data through the API. A client route guard only controls the UI.

## Vercel checklist

Set both public environment variables for the intended deployment and rebuild. `vercel.json` [rewrites](https://vercel.com/docs/routing/rewrites) known SPA paths to `/index.html`, leaving assets and API paths alone. Once the production origin is known, set the Supabase Site URL to it, allow the exact HTTPS callback ending in `/auth/callback`, and add the website origin to Google's authorized JavaScript origins. Keep the Supabase provider callback registered in Google Cloud. Verify a direct callback visit loads the app and shows a safe missing-code message.

## Manual Google test

Use an approved test project and a Google account you control. Completing consent may create an Auth user and run the existing trigger. Use the matching provider callback for that project.

1. Start Vite with the demo flag off. Open `http://localhost:5173/login` in a clean browser profile. Check that `/notes` redirects to Login.
2. Leave the form blank, choose Google and cancel. Check the cancellation message or use browser Back if the provider keeps you there. Check that the button is usable again.
3. Retry from Signup and approve consent in the same browser. Expect a short signing-in screen followed by `/notes` without auth parameters. Check the read-only email and display name on Profile.
4. Save a sample note. Refresh, inspect Favorites, Trash and Settings and open Login directly. Expect the same account and a redirect to Notes.
5. Confirm logout. Check Back and a direct protected URL. Sign in again from Login and verify the sample note survives. A different approved account should have its own notebook.

## Email registration (Phase 4.3A)

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the intended environment before starting Vite or building. Use only a publishable browser key. Missing configuration shows an error on submission. There is no demo registration fallback.

1. `SignupPage` uses `useAuthForm` and `authValidation.js`. The first invalid field gets focus. Names allow Bengali and other Unicode letters, marks, spaces and common punctuation. The existing rules require two letters and at most 80 code points. Email must have a valid local part and dotted domain. The password must contain 8–128 code points including at least one non-whitespace character. Confirmation must match exactly.
2. `signUpWithEmail` in `services/authService.js` reuses the client from `lib/supabase.js`. The registration service trims outer name and email whitespace, preserves internal spaces and sends the password unchanged. Only these fields reach [Supabase signUp](https://supabase.com/docs/reference/javascript/auth-signup).

   ```js
   await supabase.auth.signUp({
     email: address,
     password,
     options: { data: { full_name: fullName.trim() } },
   })
   ```

3. Supabase places the name in `auth.users.raw_user_meta_data`. On a new identity, the [deployed database trigger](database-setup.md#phase-42--automatic-user-initialization) creates a profile and default settings using the Auth UUID. The browser never inserts or queries these rows during signup. A profile may exist before email confirmation.
4. `useAuthRequest` locks the form, shows progress and ignores results after unmount. A service lock prevents duplicate requests across form remounts in the same tab. A request already sent may still complete on the server. There is no automatic retry.
5. On pending verification the form unmounts and its identity draft is cleared. The router replaces the signup entry with `/verify-email`. Only a status and, when pending, a masked email travel in history state. No passwords, full name, provider responses or tokens are stored there.

## What the response means

- **User with a null session.** Show “Check your email for verification instructions.” This also covers obfuscated responses. Never inspect identities to determine whether an address is registered. Refreshing this entry cannot grant access. **Back to Sign Up** opens a fresh form.
- **Session returned.** With confirmation disabled the SDK may immediately emit a valid signed-in session. The shared guard then opens Notes. A registration status by itself only displays completion and cannot grant access.
- **Failure.** Stay on Signup and re-enable the form. `utils/authErrors.js` maps [provider codes](https://supabase.com/docs/guides/auth/debugging/error-codes) and HTTP statuses to safe feedback. Account conflicts and unknown errors share a generic message. Never log submitted credentials, tokens or complete responses.

## Demo boundaries

- Demo mode is off by default. Run `VITE_MOCK_AUTH=true npm run dev` for development only. Use `demo@monerkhata.test` and `Demo1234` on Login. Never enter a real password on the demo Login page. Remember me chooses persistent demo storage. Production ignores this flag. Google and email registration remain real even in demo mode.
- A real session takes priority. Old demo flags are ignored outside explicit demo mode. A failed Google attempt never grants demo access.
- Only demo **Forgot password** issues a local six-digit challenge. Resend has a 60-second cooldown and the code expires after five minutes. Verification allows one temporary demo reset. It never signs anyone in. Legacy signup codes are ignored.
- A signup result takes priority over a recovery challenge on `/verify-email`. Without either context the route returns to Login. Signup OTP, resend and real password login are pending.
- Browser-local notes are shared across demo identities. A demo session flag cannot authorize database access. Keep real sessions separate from local sample data.

## Verification

Run `npm run test:db` for the isolated database suite, `npm test`, `npm run lint` and `npm run build`. For [optional Chromium tests](phase-2.5-review.md#repeat-the-focused-browser-tests), reuse the development server and run `node --test tests/browser/auth.mjs tests/browser/registration.mjs tests/browser/oauth.mjs` with Playwright available via NODE_PATH. The tests stub the client and block external HTTP. They do not verify hosted registration, real Google consent or deployed redirects.

For a manual test, first confirm a separately authorized **test project** and a mailbox you control. A valid submission may send email.

1. Open `/signup`. Try a blank name, invalid email, short password and mismatched confirmation. Check the first error receives focus.
2. Enter a Bengali or English name, a test address and a unique matching password. Submit once. Check the loading state and masked email. Do not share credentials or email links.
3. Refresh the verification screen. Confirm there is no demo code, resend or workspace access. Return to Signup and check that the fields are empty.
4. In that test project, verify email delivery and the profile and settings for the new UUID through authorized checks. Check that the name is trimmed and the avatar path is empty.

Before Phase 5, confirm whether the email template supplies a link or a numeric code. Only implement the matching verification flow once confirmed. Verify expiry and resend limits with Supabase and establish a trusted session before opening protected routes.
