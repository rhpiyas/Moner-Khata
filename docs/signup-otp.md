# Signup email codes · Phases 5.4–5.6

**Status — implemented, off by default.** The hosted project still uses its confirmation link. Brevo verification, custom SMTP, activation of the illustrated signup template and real delivery checks are pending. Leave `VITE_SIGNUP_OTP_ENABLED=false` until the project and client can switch together.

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
2. Only enabled signup creates [pending state](../src/services/pendingSignup.js). The SDK needs the exact address sent at signup. Whitespace is trimmed and case and aliases are preserved. A masked address cannot be reversed. Only `maskEmail` output and deadlines reach the form. History carries the registration status and masked address.
3. `VerifyEmailPage` selects the real signup service or separate development recovery handlers. Both use [VerificationForm](../src/components/auth/VerificationForm.jsx), the existing `OTPInput`, `BackLink`, `AuthNotice`, loading buttons, `useAuthRequest` and `useCountdown`. Typing, paste and one-time-code autofill fill the slots. Enter or **Verify code** submits. Demo recovery never verifies signup.
4. [The signup OTP service](../src/services/signupOtp.js) uses the existing PKCE client. These are separate actions. The first checks six ASCII digits as a string, preserving initial zeros. The second asks Supabase to send another signup confirmation.

```js
// Verify the code for an existing signup.
await supabase.auth.verifyOtp({ email, token, type: 'email' })

// On a separate, deliberate resend request.
await supabase.auth.resend({ type: 'signup', email })
```

See Supabase's [manual code example](https://supabase.com/docs/guides/auth/auth-email-templates), [verifyOtp reference](https://supabase.com/docs/reference/javascript/auth-verifyotp) and [resend reference](https://supabase.com/docs/reference/javascript/auth-resend). Supabase generates, checks and consumes the code. There is no passwordless sign-in request, repeat registration, custom code table or browser SMTP client. The existing trigger already initializes profiles and settings when Auth creates a user.

## Tab storage and time

The tab's `sessionStorage` key `monerkhata.auth.pendingSignup` contains only `purpose: 'signup'`, the trimmed email, `issuedAt` and `expiresAt` in milliseconds. The address is readable by scripts in the same origin. Keep it out of URLs, logs, localStorage and analytics. The app never persists signup digits, passwords, full responses or a second token copy.

- A reload validates the purpose, email, exact fields, integer issue time, age and expiry. Invalid, future or extended records are discarded. If storage is blocked the current page works in memory. A reload can then require starting again. Direct visits without a challenge return to a public form.
- Each accepted signup or resend starts a **30-minute retention window**. This bounds exposure while leaving time to request a replacement after the code expires. A timer removes the record. Restoration and service reads also check age. **Change email**, an edited signup address, a new attempt and a real authenticated session clear it. Changing email starts over without modifying an Auth account.
- The app uses [shared constants](../src/constants/auth.js). The estimated expiry is issue time plus **300 seconds**. Resend unlocks after **60 seconds**. [Time remaining](../src/utils/otpTime.js) rounds the difference up to whole seconds and clamps at zero. A reload after 30 seconds shows `04:30` and `00:30`. The hook rechecks on visibility changes and page restoration, removing its timeout and listeners on cleanup.
- At `00:00` a new verification is blocked locally. A request already being checked can still succeed. These are client estimates measured from accepted responses. Network delay, mail delays and clock changes can affect them. Supabase decides actual validity, rate limits and whether any previous code still works.

## Session and recovery

The [session store](../src/services/sessionStore.js) processes `SIGNED_IN`, which can arrive before the verification promise resolves. It checks `sessionIdentity`, respects intervening logout or another account, and accepts a matching session response if the event has not arrived and the request is current. The SDK owns persistence and refresh. The guest guard replaces the route with `/notes` and the form unmounts. Router state, a successful resend or a response without a session cannot open Notes. If confirmation returns no usable session, refresh to check the SDK session before trying again.

The form prevents repeated submissions. The shared request lock covers registration, Google setup, demo login, verification and resend until the underlying operation settles. Leaving a page aborts its UI callbacks. A real SDK session event can still arrive. Superseded signup or resend replies cannot replace a newer challenge.

| Outcome | What the user can do |
| --- | --- |
| Incomplete code | Fill the first missing slot. |
| Invalid, expired or already used code | Correct the code or request another after cooldown. Ambiguous errors share one message. The deadlines stay unchanged. |
| Resend accepted | Check the inbox. Digits clear, focus returns to the first slot and both timers restart. Acceptance does not prove delivery. |
| HTTP 429 or email limit | Wait. Server limits can exceed the visible cooldown. The installed Auth error exposes status and code without a reliable retry duration. |
| Timeout, connection or provider failure | Check the inbox before another request. No automatic retries or validity extensions occur. |
| Invalid context or unavailable configuration | Return to signup or check the project configuration. There is no demo fallback. |

[Error mapping](../src/utils/authErrors.js) uses [Supabase error codes](https://supabase.com/docs/guides/auth/debugging/error-codes) and HTTP statuses. Raw provider diagnostics stay out of the UI.

## Enabling codes after hosted setup

Use a separately approved test project and a controlled mailbox for the later rollout. Keep the current link template and neutral screen paired until the switch. The flag is public build configuration and has no authority over authentication.

1. Complete Brevo phone verification and verify the sender. In Supabase **Authentication → Emails → SMTP Settings**, enable [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Enter the verified sender, SMTP host, port, username and SMTP credential there only. Check sending limits.
2. In **Authentication → Sign In / Providers**, require email confirmation and enable email/password signup. Under **Email**, verify an OTP length of **6** and set **Email OTP expiration** to **300** seconds. Review the effect on [other email links](https://supabase.com/docs/guides/auth/auth-email-passwordless). Check the [signup and resend interval](https://supabase.com/docs/guides/auth/rate-limits) is **60** seconds. Respect stricter project or provider quotas.
3. Follow the [email template guide](email-templates.md). Confirm public artwork access and inspect the existing illustrated `tmp/emails/hosted/confirmation.html`. Regenerate with the approved public asset directory if needed. In **Authentication → Emails → Confirm signup**, save the subject **Verify your MonerKhata account** and that HTML. Confirm it renders the six digits from `{{ .Token }}`. Use the approved simple variant if the editor rejects slicing. Leave recovery and email change alone.
4. Verify the intended test project's `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Set only the signup flag in the local environment or run `VITE_SIGNUP_OTP_ENABLED=true npm run dev` after stopping your own existing server. If using `.env.local`, preserve its other values and restart Vite. Keep demo mode off. Only the exact string `true` enables codes.
5. For a future hosted release, set the flag in the intended build environment and rebuild. A running bundle cannot read changed environment values. Coordinate the template and client change. To roll back, restore the confirmation-link template and rebuild with the flag false.

## Verification and Phase 5.7 checklist

`npm test` runs the isolated Node tests. For the optional [Playwright setup](phase-2.5-review.md#repeat-the-focused-browser-tests), reuse the local development server and run `node --test tests/browser/signupOtp.mjs tests/browser/registration.mjs` with the documented `NODE_PATH` and `MONERKHATA_URL`. The browser fixtures replace Auth before import and block external HTTP. These checks cannot establish real mail delivery.

**Later manual checks, after authorization and setup**

- [ ] Use a fresh test address, Bengali or English name and unique password. Confirm one email, sender, subject, artwork, six readable digits and no unexpected link. Keep codes and credentials private.
- [ ] Confirm the masked address, desktop and mobile layout, paste and manual entry. Refresh after 30 seconds and return from a background tab. Check both remaining times.
- [ ] Try an incorrect code, then the correct one. Confirm a real session, Notes, reload, Back, logout and protected-route behavior. Check profile and settings initialization once through approved test-project checks.
- [ ] With a new test case, wait five minutes. Verify expiry and request one resend. Check the cooldown, inbox, cleared digits and new deadlines. Verify with the replacement code. Respect rate limits.
- [ ] Check **Change email**, an interrupted connection and missing context. Confirm no old code, password or session is restored by the form. Record pass or failure without sensitive data.
