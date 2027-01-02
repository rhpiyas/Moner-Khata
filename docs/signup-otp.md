# Signup email codes · Phase 5

**Implemented.** The project owner [verified signup, delivery, resend and session restoration](authentication.md#phase-5-owner-reported-results) with the real project. Automated checks use simulated Auth responses.

## From registration to Notes

```mermaid
flowchart TD
  A[Email and password signup] --> B[Supabase signUp]
  B -->|Session event| S[Session store]
  B -->|User with null session| C{Signup codes enabled?}
  C -->|No| D[Check email for instructions]
  C -->|Yes| E[Pending signup on /verify-email]
  E -->|Submit six digits| F[Supabase verifyOtp]
  F -->|Recoverable error| E
  F -->|Valid session| S
  E -->|Request after cooldown| G[Supabase resend]
  G -->|Accepted, restart timers| E
  G -->|Failed, keep deadlines| E
  S -->|Authenticated| H[Replace route with /notes]
```

1. `SignupPage` and `useAuthForm` validate the name, email and matching passwords. [Registration](../src/services/emailRegistration.js) calls `signUp` once. A returned user ID and explicit null session mean the browser can show the next step. This can include an obfuscated response. Never infer that an account exists or mail arrived. A session follows the existing sign-in path.
2. Only enabled signup creates [pending state](../src/services/pendingOtp.js). The SDK needs the exact address sent at signup. Whitespace is trimmed and case and aliases are preserved. A masked address cannot be reversed. Only `maskEmail` output and deadlines reach the form. History carries the registration status and masked address.
3. `VerifyEmailPage` selects signup, [password recovery](authentication.md#password-recovery) or explicit demo recovery. Signup uses `email` verification and `signup` resend. Recovery uses `recovery` verification and a new reset request. Both use [VerificationForm](../src/components/auth/VerificationForm.jsx), the existing `OTPInput`, `BackLink`, `AuthNotice`, loading buttons, `useAuthRequest` and `useCountdown`. Typing, paste and one-time-code autofill fill the slots. Enter or **Verify code** submits. Demo recovery never verifies signup.
4. [The signup OTP service](../src/services/signupOtp.js) uses the existing PKCE client. These are separate actions. The first checks six ASCII digits as a string, preserving initial zeros. The second asks Supabase to send another signup confirmation.

```js
// Verify the code for an existing signup.
await supabase.auth.verifyOtp({ email, token, type: 'email' })

// On a separate, deliberate resend request.
await supabase.auth.resend({ type: 'signup', email })
```

See Supabase's [manual code example](https://supabase.com/docs/guides/auth/auth-email-templates), [verifyOtp reference](https://supabase.com/docs/reference/javascript/auth-verifyotp) and [resend reference](https://supabase.com/docs/reference/javascript/auth-resend). Supabase generates, checks and consumes the code. There is no passwordless sign-in request, repeat registration, custom code table or browser SMTP client. The existing trigger already initializes profiles and settings when Auth creates a user.

## Continuing from Login

After Supabase returns `email_not_confirmed`, **Verify email** opens the same code form. Login never repeats signup or resends automatically. A pending challenge for the same address keeps its original cooldown and expiry. With unknown timing, the tab stores the signup purpose, email, Remember me choice and `resumedAt` for 30-minute retention. It hides the countdown and lets Supabase check an existing code. Only an accepted **Resend code** starts new clocks. The route records the login origin. The pending record keeps the Remember me choice through a resend or direct return to verification. Changing email returns to Login. When numeric signup is disabled, Login points the user to the existing confirmation link instead.

## Tab storage and time

For a known issue time, the tab’s `sessionStorage` key `monerkhata.auth.pendingSignup` contains `purpose: 'signup'`, the trimmed email, `issuedAt` and `expiresAt` in milliseconds. A login continuation also includes the boolean `remember`. The address is readable by scripts in the same origin. Keep it out of URLs, logs, localStorage and analytics. The app never persists signup digits, passwords, full responses or a second token copy.

- A reload validates the purpose, email, exact fields, integer issue time, age and expiry. Invalid, future or extended records are discarded. If storage is blocked the current page works in memory. A reload can then require starting again. Direct visits without a challenge return to a public form.
- Each accepted signup or resend starts a **30-minute retention window**. This bounds exposure while leaving time to request a replacement after the code expires. A timer removes the record. Restoration and service reads also check age. **Change email**, an edited signup address, a new attempt, a real authenticated session and sign-out clear it. A sign-out from another tab also invalidates outstanding registration and resend replies. Changing email starts over without modifying an Auth account.
- The app uses [shared constants](../src/constants/auth.js). The estimated expiry is issue time plus **300 seconds**. Resend unlocks after **60 seconds**. [Time remaining](../src/utils/otpTime.js) rounds the difference up to whole seconds and clamps at zero. A reload after 30 seconds shows `04:30` and `00:30`. The hook rechecks on visibility changes and page restoration, removing its timeout and listeners on cleanup.
- At `00:00` a new verification is blocked locally. A request already being checked can still succeed. These are client estimates measured from accepted responses. Network delay, mail delays and clock changes can affect them. Supabase decides actual validity, rate limits and whether any previous code still works.

## Session and recovery

The [session store](../src/services/sessionStore.js) processes `SIGNED_IN`, which can arrive before the verification promise resolves. It checks `sessionIdentity`, respects intervening logout or another account, and accepts a matching session response if the event has not arrived and the request is current. The SDK owns persistence and refresh. The guest guard replaces the route with `/notes` and the form unmounts. Router state, a successful resend or a response without a session cannot open Notes. If confirmation returns no usable session, refresh to check the SDK session before trying again.

The form prevents repeated submissions. The shared request lock covers password login, registration, Google setup, demo login, verification and resend until the underlying operation settles. Leaving a page aborts its UI callbacks. A real SDK session event can still arrive. Superseded signup or resend replies cannot replace a newer challenge.

| Outcome | What the user can do |
| --- | --- |
| Incomplete code | Fill the first missing slot. |
| Invalid, expired or already used code | Correct the code or request another after cooldown. Ambiguous errors share one message. The deadlines stay unchanged. |
| Resend accepted | Check the inbox. Digits clear, focus returns to the first slot and both timers restart. Acceptance does not prove delivery. |
| HTTP 429 or email limit | Wait. Server limits can exceed the visible cooldown. The installed Auth error exposes status and code without a reliable retry duration. |
| Timeout, connection or provider failure | Check the inbox before another request. No automatic retries or validity extensions occur. |
| Invalid context or unavailable configuration | Return to signup or check the project configuration. There is no demo fallback. |

[Error mapping](../src/utils/authErrors.js) uses [Supabase error codes](https://supabase.com/docs/guides/auth/debugging/error-codes) and HTTP statuses. Raw provider diagnostics stay out of the UI.

## Project configuration

The flag controls signup codes only. Recovery works independently. Both services validate the challenge purpose before verification or resend. Starting recovery clears the previous signup challenge. Supabase controls the email content and validates the code.

- The owner enabled new users, email/password signup, email confirmation and Google OAuth. The password minimum is eight characters with no required character classes. The app preserves spaces and compares confirmation exactly.
- Supabase [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) uses Resend with verified DNS for `monerkhata.rhpiyas.work`. The sender is MonerKhata (`noreply@monerkhata.rhpiyas.work`). Keep SMTP credentials in Supabase only.
- The [Confirm signup template](email-templates.md) must render `{{ .Token }}`. Match the app’s six digits, 300-second expiry and 60-second resend interval. Provider limits may require a longer wait.
- In the ignored `.env.local`, keep the intended Supabase URL and publishable key. Set `VITE_SIGNUP_OTP_ENABLED=true` as in [the example](../.env.example), leave demo mode off and restart Vite. Only the exact string `true` enables the code form. Use `false` for a project that sends confirmation links.

Open `/signup` at the local URL Vite prints. Use the same origin and tab throughout the test. The local flag does not change a deployed build.

## Verification and regression checklist

`npm test` runs the isolated Node tests. For the optional [Playwright setup](phase-2.5-review.md#repeat-the-focused-browser-tests), reuse the local development server and run `node --test tests/browser/signupOtp.mjs tests/browser/registration.mjs` with the documented `NODE_PATH` and `MONERKHATA_URL`. The browser fixtures replace Auth before import and block external HTTP. These checks cannot establish real mail delivery.

**Repeatable manual checks with a mailbox you control**

- [ ] Use a fresh test address, Bengali or English name and unique password. Confirm one email, sender, subject, artwork, six readable digits and no unexpected link. Keep codes and credentials private.
- [ ] Confirm the masked address, desktop and mobile layout, paste and manual entry. Refresh after 30 seconds and return from a background tab. Check both remaining times.
- [ ] Try an incorrect code, then the correct one. Confirm a real session, Notes, reload, Back, logout and protected-route behavior. Check profile and settings initialization once through approved test-project checks.
- [ ] With a new test case, wait five minutes. Verify expiry and request one resend. Check the cooldown, inbox, cleared digits and new deadlines. Verify with the replacement code. Respect rate limits.
- [ ] Check sign-out in another tab during verification. The original tab should drop the pending address and return to Signup. A delayed resend response must not restore the challenge.
- [ ] Check **Change email**, an interrupted connection and missing context. Confirm no old code, password or session is restored by the form. Record pass or failure without sensitive data.
