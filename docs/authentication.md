# Authentication

Both **Continue with Google** buttons and **Create account** use the configured Supabase project, even in development. They can create real identities. Email signup can send email. Password login and [password recovery](#password-recovery) use the same project unless the local demo is explicitly enabled. Forgot password can send real email.

See [Signup email codes](signup-otp.md) for the Phase 5 prerequisites, pending email storage and manual delivery checks. Use `false` if your project sends confirmation links.

## Authentication architecture

```mermaid
flowchart TD
    Login[Email and password] -->|signInWithPassword| Auth
    Email[Email signup] -->|signUp with full_name| Auth[Supabase Auth]
    Buttons[Login or Signup] -->|Google via Supabase| Google[Google consent]
    Google -->|Provider callback| Auth
    Auth -->|New auth.users row| Trigger[on_auth_user_created]
    Trigger --> Profile[profiles]
    Trigger --> Settings[user_settings]
    Auth -->|Signup with null session| Pending[Check email]
    Pending -->|Signup codes enabled| OTP[Verify six digits]
    OTP -->|Session| SDK
    Auth -->|Google authorization code| Callback["/auth/callback"]
    Callback -->|One PKCE exchange| SDK[Supabase client]
    Auth -->|Session events| SDK
    SDK -->|getSession and auth events| Store[Session store]
    Store --> Guard{Authenticated?}
    Guard -->|Yes| Workspace[Local notebook]
    Guard -->|No| Guest[Public pages]
```

The trigger runs when Auth creates an identity. Its rows can exist before the user confirms an email or signs in. Only a session opens the notebook. Database permissions and ownership policies are a separate layer.

## Local setup and redirects

Use the project URL in `VITE_SUPABASE_URL` and its browser publishable key in `VITE_SUPABASE_PUBLISHABLE_KEY`. Keep local values out of Git. Restart Vite after environment changes. Google credentials belong in the Supabase Google provider settings. Anything exposed through Vite is public.

Copy the variable names from [the example](../.env.example) into an ignored `.env.local` at the project root. Replace these placeholders with values for your intended test project.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_MOCK_AUTH=false
VITE_SIGNUP_OTP_ENABLED=true
```

Run `npm ci` on a fresh checkout and `npm run dev` once. Use `http://localhost:5173` for the documented callback. Check that the email provider requires confirmation, that its password policy matches the app and that the Google provider is enabled. Keep service role keys, database passwords and the Google client secret out of Vite.

If client initialization fails in development, the console names the two required Supabase variables without printing values. The public forms remain available and show an error on submission.

**Future Vercel builds.** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SIGNUP_OTP_ENABLED=true` for each intended environment before building. Leave `VITE_MOCK_AUTH` unset. Rebuild when values change. Keep SMTP, OAuth secrets and database credentials out of Vite. Confirm that the callback for each intended origin is allowed before testing Google sign-in.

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
4. `AuthCallbackPage` captures the response before the router starts. `oauthCallback.js` strips query and fragment data from browser history, checks errors first and rejects missing, duplicate and mixed-purpose responses. Only this route calls `exchangeCodeForSession`. The SDK uses its stored verifier to finish [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow). Automatic detection is off. One document shares one exchange promise, including during Strict Mode remounts. Reloading mid-exchange can require starting again. Signup codes use /verify-email. Real password recovery remains separate.
5. A valid session opens `/notes` with history replacement. User-supplied destinations are ignored. After a failure the page displays safe text and a link to Login. Start a fresh attempt there. Never share callback URLs or log codes, tokens or provider responses.

## Email and password login

1. [LoginPage](../src/pages/auth/LoginPage.jsx) uses `useAuthForm` to validate the current form values, including browser autofill. The email uses `autocomplete="username"` and the password uses `current-password`. Login accepts any nonempty password, preserving whitespace and case. The signup length rule only applies to new passwords.
2. `loginWithEmail` selects the real [password service](../src/services/passwordLogin.js) outside the explicit development demo. The shared lock prevents conflicting actions. The service passes only the trimmed email and original password to [signInWithPassword](https://supabase.com/docs/reference/javascript/auth-signinwithpassword). Supabase Auth verifies credentials. Login does not query profiles, register a user or run the new-user trigger.
3. `sessions.completeSignIn` reconciles the returned user and session with SDK events. A missing or mismatched session cannot open Notes. The guest-route guard alone replaces Login with `/notes`. Passwords stay in the mounted form and are never added to history or application storage.
4. Unknown users, wrong passwords and restricted accounts receive the same credential error. Google remains a separate choice. Network, timeout, rate limit, configuration and temporary service failures offer retry guidance without exposing provider diagnostics.
5. Only `email_not_confirmed` offers [verification continuation](signup-otp.md#continuing-from-login). Login sends no confirmation email. Use **Verify email** to enter an existing code or explicitly request a replacement.

### Remember me

[The storage adapter](../src/lib/authStorage.js) selects the destination before the SDK saves a successful password session. The choice also applies when completing verification from Login.

| Setting | SDK session location | Expected behavior |
| --- | --- | --- |
| Unchecked (default) | `sessionStorage` | Same-tab refresh works. An independently opened tab does not inherit this login. |
| Checked | `localStorage` | Same-origin tabs can share the session and it can survive a browser restart. |
| Storage access denied at startup | SDK memory | Reload loses the session. Google redirects also require usable storage for PKCE. |

The SDK uses a document-specific channel to keep tab sessions out of cross-tab broadcasts. The adapter maps SDK writes back to the existing project keys, including PKCE verifiers. Shared-storage changes tell other participating tabs to recheck their own SDK session or sign out. A tab with its own password session stays isolated. Ordinary signup verification and Google retain their existing persistence. The SDK handles [session refresh](https://supabase.com/docs/guides/auth/sessions). The app never moves tokens between stores.

Closing a tab is not server-side logout. Browsers may restore closed tabs or copy session storage when duplicating a tab. Storage limits, clearing data, expiry and revocation can end a remembered session. Use **Log out** on shared devices.

### Manual password login checks

**Phase 6.8 owner-reported results.** All seven live checks passed. The owner confirmed rejection of incorrect passwords, verified login without a new OTP, same-tab restoration and independent-tab isolation when unchecked, persistence across tabs and browser restarts when checked, logout with Back and protected-route checks, unconfirmed login through verification, and Google OAuth through the callback to Notes.

Phase 6.9 used synthetic sessions and offline responses. For a repeat check, use the configured local server, demo mode off and controlled accounts. Include a direct return to `/verify-email` after leaving a pending login and a second tab with a different remembered account. Verify that the original tab keeps its unchecked choice and that signing out and back in there leaves the other account intact.

1. Open `/login` in a clean browser profile. Try invalid input, then a wrong password. Check that no account details appear and Google remains available.
2. Sign in with a confirmed password account, **Remember me** unchecked. Refresh Notes, open the same origin in an independent tab, then log out and try Back and `/notes`.
3. Repeat with **Remember me** checked. Test a second tab, browser restart and logout across shared tabs. Use sample notes only.
4. With an existing unconfirmed test account, check that login sends nothing. Continue to verification. Use a valid code or deliberately request a new one, then confirm the cooldown, Notes and reload behavior.
5. Recheck Google consent and the callback in the same browser. Do not include passwords, tokens or codes in test reports.

## Password recovery

**Phase 7.** The owner configured custom Resend SMTP, the verified domain and the branded [Reset password template](email-templates.md) with hosted artwork and [`{{ .Token }}`](https://supabase.com/docs/guides/auth/auth-email-templates). The owner reported completing live end-to-end recovery testing in Phase 7.8. The Phase 7.9 review used synthetic accounts and mocked Auth responses.

1. **Login → Forgot password.** [ForgotPasswordPage](../src/pages/auth/ForgotPasswordPage.jsx) validates the trimmed address. [requestPasswordRecovery](../src/services/passwordRecovery.js) calls the shared client's [resetPasswordForEmail](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail) without a redirect. Supabase generates the six digits and asks its [SMTP provider](https://supabase.com/docs/guides/auth/auth-smtp) to deliver the email when eligible. The browser gets no delivery receipt. Account-specific replies share conditional wording. Network errors and rate limits offer retry guidance.
2. **Verify email.** [pendingOtp.js](../src/services/pendingOtp.js) stores only the purpose, address and timestamps under `monerkhata.auth.pendingRecovery` in sessionStorage. The masked form restores the original **300-second** expiry and **60-second** resend cooldown. Returning to the same address during cooldown resumes the original challenge. A deliberate resend calls the recovery request again. Only acceptance starts new timers. Supabase enforces actual validity and rate limits. Signup uses a separate key and [different operations](signup-otp.md). Neither a refresh nor a failed verification sends mail.
3. **Verify the session.** [verifyRecoveryOtp](../src/services/passwordRecovery.js) requires six ASCII digits, including initial zeros. [recoverySession.js](../src/services/recoverySession.js) calls [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp) with `{ email, token, type: 'recovery' }`. The returned user and active SDK session must agree on ID and match the requested address. The pending record is consumed. The verified session requires its own SDK expiry. A matching token refresh updates that deadline. Before changing a password, the app checks the deadline even if a background tab delayed the timer.
4. **Reset password.** [ResetPasswordPage](../src/pages/auth/ResetPasswordPage.jsx) applies the existing new-password rules and exact confirmation. `updateRecoveredPassword` checks the current SDK identity again before [updateUser({ password })](https://supabase.com/docs/reference/javascript/auth-updateuser). Supabase authorizes the change using the verified session. Confirmation stays local. There is no old-password prompt, application table write or migration.
5. **Return to Login.** Success unmounts both password fields and ends the temporary session with [local sign-out](https://supabase.com/docs/reference/javascript/auth-signout). Login replaces the reset history entry and shows a success notice. **Change email** abandons an OTP. **Back to login** on the reset form signs out without changing the password. A failed cleanup preserves the update result and offers sign-out retry if local removal is uncertain. Cancellation and cleanup retries recheck ownership before sign-out. If local removal succeeded but server revocation failed, acknowledge the warning and return to Login. No automatic update retry or global logout runs.

### Session boundaries

- The installed SDK (2.121.0) writes PKCE verifier slots even for a numeric request. The storage adapter keeps those temporary slots in memory during the shared request, preserving Google callback state. No callback or extra environment variable is needed.
- The SDK saves the session and can emit `PASSWORD_RECOVERY` before verification returns. A shared login client would expose that session to normal persistence, events and account switching. Verification, update and logout therefore use a short-lived instance from the same Supabase configuration, with its own storage key, memory only, no automatic refresh and URL detection off. Events can invalidate the attempt. Neither an event nor router state grants access. A regular sign-in or sign-out invalidates outstanding recovery work.
- [Route guards](../src/routes/AppRoutes.jsx) keep recovery in verification or reset and reserve Notes for normal login. Recovery issues a real authenticated session. UI guards do not limit token permissions or replace RLS. An issued access token can remain usable until expiry even after [sign-out](https://supabase.com/docs/guides/auth/signout).
- Scripts on the same origin can read the pending address. Invalid records and records over 30 minutes old are discarded. Storage denial limits the pending step to memory. Duplicating tabs can copy sessionStorage. After verification, reloading requires a new request. Page exit attempts cleanup, but closing a browser cannot guarantee server revocation. A lost response during update leaves the outcome uncertain. Try signing in before requesting another code.
- The explicit development demo uses simulated recovery only. Production ignores demo storage and never falls back to it after an SDK failure.

### Recovery regression checks

The [request tests](../tests/passwordRecovery.test.js) and [session tests](../tests/recoverySession.test.js) use controlled clocks to check pending records, duplicate requests, event ordering, expiry, identity changes and cleanup retries. The [Chromium cases](../tests/browser/passwordRecovery.mjs) run the installed SDK against in-memory HTTP responses at 1440, 1280, 768, 390 and 320 pixels. They also cover switching from signup, cancellation during verification, subsequent password login and keyboard focus after a cleanup warning. These checks cannot establish live delivery, device autofill or server-side password invalidation.

To repeat the live checks after a configuration change, follow these steps.

1. Use an approved confirmed test account and mailbox you control. Start Vite once with the configured project and demo mode off. Open Login in a clean browser profile and use the same origin and tab throughout.
2. Submit Forgot password once. Check the sender, subject **Reset your MonerKhata password**, artwork, six digits and masked address. Keep all codes and credentials private.
3. Refresh during entry, check remaining times, try an incorrect code, then test expiry and one explicit resend. Respect provider limits. Paste the replacement code. Confirm Reset Password opens without Notes.
4. Check a mismatch and a short password, then submit a unique matching test password. Expect Login and a success message. Back and direct reset navigation must not restore the form.
5. Check that the previous password fails and the new one opens Notes. Log out. In a separate attempt verify cancellation, reset-page refresh and protected routes. Record outcomes without credentials.

## Session, routes and logout

`src/lib/supabase.js` creates the shared application client with `flowType: 'pkce'`, persistence when storage is available, `autoRefreshToken: true` and `detectSessionInUrl: false`. The SDK owns stored tokens and refresh. The app keeps a display identity in memory.

- `useAuth` subscribes to `sessionStore.js`. The first subscriber starts `getSession()` and one [auth state listener](https://supabase.com/docs/reference/javascript/auth-onauthstatechange). The last unsubscribes. Sign-in and sign-out invalidate old reads. A late refresh or profile event cannot choose the account during restoration. The synchronous listener handles initial sessions, sign-in, token refresh, user updates and sign-out. Returning from the browser back-forward cache triggers another read.
- Guards show a placeholder while initializing. Guests can open public auth pages. Protected routes require an identity. Signed-in users visiting Login or Signup go to Notes. A rejected session returns to Login. Temporary connection failures offer a retry on the protected route. The callback sits outside both guards.
- The existing confirmation dialog and unsaved-edit checks lead to [local sign-out](https://supabase.com/docs/reference/javascript/auth-signout) with `scope: 'local'`. This ends the current Supabase session. Other devices and the Google browser account can stay signed in. If sign-out fails while the session is still active, retry from the workspace.
- The display name uses a valid `full_name`, then `name`, then “User”. The fallback follows Auth metadata updates. An open draft or a saved local profile takes precedence. The email comes from the Auth user. A trusted HTTPS Google photo may display when no local avatar is set. Initials cover unavailable photos. Metadata has no authorization role.
- For a new Auth user, the existing `on_auth_user_created` trigger calls `private.handle_new_user()` to initialize `public.profiles` and `public.user_settings`. React does no application-table reads or writes to sign in. Returning users keep their saved data.

## What remains local

The workspace is recreated on identity changes. Each real Auth UUID has independent note, trash, preference, picture and avatar keys. Profiles already use an identity key. New accounts start empty. Legacy demo data stays in place. Logout leaves saved content on this device. Local edits do not sync to Supabase or other devices.

Browser storage is readable to someone with access to that browser profile. Use sample content. Server-side permissions and RLS are required before exposing application data through the API. A client route guard only controls the UI.

## Vercel checklist

Set the three public environment variables listed under local setup for the intended deployment and rebuild. `vercel.json` [rewrites](https://vercel.com/docs/routing/rewrites) known SPA paths to `/index.html`, leaving assets and API paths alone. Once the production origin is known, set the Supabase Site URL to it, allow the exact HTTPS callback ending in `/auth/callback`, and add the website origin to Google's authorized JavaScript origins. Keep the Supabase provider callback registered in Google Cloud. Verify a direct callback visit loads the app and shows a safe missing-code message.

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

- **User with an explicit null session.** With signup OTP enabled, show the masked email and six-digit code form. With the flag disabled, show “Check your email for verification instructions.” This also covers obfuscated responses. Never inspect identities to determine whether an address is registered. Refreshing this entry cannot grant access. **Change email** or **Back to Sign Up** opens a fresh form.
- **Session returned.** With confirmation disabled the SDK may immediately emit a valid signed-in session. The shared guard then opens Notes. Registration checks that the returned user and session have the same ID. Missing or inconsistent responses produce safe feedback. A registration status by itself cannot grant access.
- **Failure.** Stay on Signup and re-enable the form. `utils/authErrors.js` maps [provider codes](https://supabase.com/docs/guides/auth/debugging/error-codes) and HTTP statuses to safe feedback. Account conflicts and unknown errors share a generic message. Never log submitted credentials, tokens or complete responses.

## Demo boundaries

- Demo mode is off by default. Run `VITE_MOCK_AUTH=true npm run dev` for development only. Use `demo@monerkhata.test` and `Demo1234` on Login. Never enter a real password on the demo Login page. Remember me chooses persistent demo storage. Production ignores this flag. Google and email registration remain real even in demo mode.
- A real session takes priority. Old demo flags are ignored outside explicit demo mode. A failed Google attempt never grants demo access.
- In explicit development demo mode, **Forgot password** issues a local six-digit challenge. Resend has a 60-second cooldown and the code expires after five minutes. Verification allows one temporary demo reset. It never signs anyone in. Legacy signup codes are ignored.
- A new signup takes priority over an older demo challenge. Explicit demo recovery navigation selects that flow. Without a valid context, `/verify-email` returns to Signup in OTP mode or Login in link mode.
- Browser-local notes are shared across demo identities. A demo session flag cannot authorize database access. Keep real sessions separate from local sample data.

## Validation and feedback (Phase 4.4)

`authValidation.js` defines the rules. `useAuthForm` shows errors after blur or submit, rechecks touched fields during edits and focuses the first invalid input. It checks the values present at submit time so silent autofill is included. Each field points to its own hint and the form points to the current API alert.

| Field | Local rules |
| --- | --- |
| Full name | Trim the ends, preserve internal spacing, require at least two letters and allow up to 80 Unicode code points. Bengali, English, mixed scripts, combining marks, contextual joiners, periods, hyphens and apostrophes are supported. Control characters are rejected. |
| Email | Trim outer whitespace. Require a local part, one @ and a dotted domain with nonempty labels of up to 63 UTF-16 units. Reject embedded whitespace, controls, repeated local dots and label-edge hyphens. Keep case, dots, plus aliases and subdomains. Supabase makes the final acceptance decision. |
| New password | Use 8–128 Unicode code points with at least one non-whitespace character. No required mix of character classes. Spaces, case and Unicode sequences are sent unchanged. The existing-account login rule only checks presence. |
| Confirmation | Require an exact match with the current password, including all spaces. The request excludes confirmation. |

### Failure and recovery

- `authErrors.js` uses [Supabase error codes](https://supabase.com/docs/guides/auth/debugging/error-codes), recognized SDK errors and status codes. The form only displays locally authored feedback. Password login maps a thrown fetch TypeError to connection guidance. Existing-account conflicts get the same fallback as an unknown registration error. The app never counts identities or looks up an address.
- HTTP 429 means wait. For network interruptions, timeouts or server failures during signup, check the inbox before resubmitting. Losing the response leaves the server outcome uncertain. The browser aborts the actual Auth transfer after 30 seconds through the SDK fetch adapter. The SDK may surface an abort as a connection error. The app never automatically repeats signup, email sending or a PKCE exchange.
- The form lock covers password login, real registration, signup verification, resend, recovery, Google setup and development login in the same document. Unmounting stops callbacks from changing a different screen. The underlying operation can still complete and a real SDK session event remains authoritative.
- If the browser reports offline before Google sign-in, reconnect and click again. A blocked outgoing redirect unlocks after 15 seconds. Cancellation, mixed credentials, duplicate codes and expired or consumed codes require a fresh attempt. Never paste a callback URL into a new tab.
- An expired or revoked session closes protected content. A temporary restore failure keeps the protected URL and offers **Try again** without clearing SDK credentials. SDK refresh events reset the expiry check. If no refresh arrives by expiry the app checks the SDK again. A sign-out event closes workspaces sharing that session. Local drafts are device-only, so save edits before signing out elsewhere.
- Local logout can finish before server revocation. If the latter fails, Login explains what was confirmed. If the local session remains active after a failed logout, the workspace shows an error and allows retry.
- The demo recovery address stays in the mounted form draft. Only the development simulation keeps a synthetic recovery challenge in tab storage. Production ignores the demo switch. Signup uses real verification and resend only when enabled. Numeric recovery is independent of the signup flag.

## Verification

Run `npm run test:db` for the isolated database suite, `npm test`, `npm run lint` and `npm run build`. For [optional Chromium tests](phase-2.5-review.md#repeat-the-focused-browser-tests), reuse the development server and run `node --test tests/browser/auth.mjs tests/browser/passwordLogin.mjs tests/browser/loginSession.mjs tests/browser/registration.mjs tests/browser/signupOtp.mjs tests/browser/passwordRecovery.mjs tests/browser/oauth.mjs` with Playwright available via NODE_PATH. The tests block external HTTP and use mocked Auth or the installed SDK with in-memory responses. They do not verify hosted registration, real Google consent or deployed redirects.

For OTP mode, follow the [signup code checklist](signup-otp.md#verification-and-regression-checklist). For a manual test of confirmation-link mode with the flag disabled, first confirm a separately authorized **test project** and a mailbox you control. A valid submission may send email.

1. Open `/signup`. Try a blank name, invalid email, short password and mismatched confirmation. Check the first error receives focus.
2. Enter a Bengali or English name, a test address and a unique matching password. Submit once. Check the loading state and masked email. Do not share credentials or email links.
3. Refresh the verification screen. Confirm there is no demo code, resend or workspace access. Return to Signup and check that the fields are empty.
4. In that test project, verify email delivery and the profile and settings for the new UUID through authorized checks. Check that the name is trimmed and the avatar path is empty.

## Phase 4.5 manual results

The project owner reported successful real Google sign-in, cancellation, Dashboard access, matching Auth and application UUIDs, automatic profile and settings creation, and repeat login without duplicate rows. Sessions survived refresh and browser restart. The owner also confirmed logout across tabs, guest protection for `/notes`, redirection away from `/login` when signed in, and validation for empty fields, invalid email, short passwords, mismatched confirmation and subsequent corrections.

Phase 4.6 used isolated PGlite fixtures and mocked external authentication. The new regression cases exercise stale events during restoration, incomplete registration responses and profile metadata changes. See [database verification](database-verification.md#phase-45-and-46-evidence) for the evidence boundaries.

## Phase 5 owner-reported results

The owner tested email/password signup against the real project. The branded email arrived, an incorrect code was rejected, resend worked and a valid code opened Notes. The owner confirmed email verification in Supabase Auth, session restoration after refresh and automatic `profiles` and `user_settings` rows with matching Auth IDs. The automated review used isolated fixtures and did not repeat live signup or send mail. These results do not establish database authorization for user content.

## Future work

| Phase | Planned work |
| --- | --- |
| 8 | Application RLS policies, API permissions and user ownership enforcement |
| Later | Database-backed notes, profile and settings integration, private image storage, production deployment, Google OAuth brand verification, Privacy Policy and Terms of Service |

## Repeatable manual checks

Use an approved test project, synthetic content and accounts you control. Start with demo mode off. Keep credentials, codes and links private.

- [ ] At desktop and phone widths in both themes, submit empty fields with Enter. Expect focus on the first invalid field and readable hints without overlap.
- [ ] Try a mixed Bengali and English name, an alias and a pasted password containing spaces. Edit the password again. Expect an exact mismatch until both fields agree and a masked address for pending verification.
- [ ] Disconnect before Google setup, reconnect, cancel consent and use Back. Expect usable controls. Complete a fresh attempt in the same browser. Expect a clean Notes URL and the correct profile on refresh.
- [ ] Open two tabs, save sample content, log out in one and check the other tab and Back. Expect protected content to close. Another account should have independent notes, trash and settings. Returning to the first account should restore saved local data.
- [ ] In a controlled test environment, interrupt a session check and then restore connectivity. Expect retry on the original route. A revoked session should return to Login. Check account initialization and repeat sign-in against the approved test project.
