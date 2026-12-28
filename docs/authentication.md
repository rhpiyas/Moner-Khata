# Authentication

Authentication is currently a frontend-only simulation. No real accounts, passwords or verification emails are managed by a backend.

## Try the local demo

Run `npm run dev` and open the address Vite prints. Use sample data throughout. The fixed demo login is `demo@monerkhata.test` with password `Demo1234`. Login is case-insensitive for the email and compares the password exactly. The checkbox starts unchecked.

| Route | Behavior |
| --- | --- |
| `/` | Opens Login for guests or All Notes for a restored demo session |
| `/login` | Checks the demo login and opens `/notes` |
| `/signup` | Validates name, email and matching passwords, then starts signup verification |
| `/verify-email` | Requires an active signup or recovery challenge, otherwise returns to Login |
| `/forgot-password` | Starts recovery verification for any syntactically valid email, with no account lookup |
| `/reset-password` | Requires verified recovery. Otherwise resumes a pending recovery challenge or opens Forgot Password |
| `/notes` | Opens the [dashboard](dashboard.md) with Log out in the account menu. Guests return to Login |
| `/design-system` | Keeps the Phase 1 preview and appearance selector available |

### Sign up or recover access

1. Choose **Sign Up** or follow **Forgot password?** from Login. Submit the form with sample values.
2. Check the masked address, then expand **Demo verification code** below the resend control. No email is sent. **Change email** returns to the originating form. The email and optional name travel in browser history state for this action. Passwords and codes never travel in router state or URLs.
3. Type the six digits or paste the whole string into any slot. Leading zeroes count. Use Left and Right to move, Delete to clear, and Backspace on an empty slot to return to the previous digit. Press Enter or **Verify code**.
4. Signup opens a tab session only after verification. Recovery grants a single reset for the next five minutes. Submit matching new passwords to clear that permission and return to Login. The fixed demo login still works. Neither flow creates reusable credentials.

A challenge lasts **five minutes**. Resend unlocks after **60 seconds**, invalidates the previous code, clears and focuses the inputs, and restarts both clocks. An expired challenge can be replaced. A successfully verified challenge is removed. Reloading or switching tabs preserves the original deadlines. The UI calculates remaining time from the current clock, `issuedAt` and `expiresAt`. The service independently checks deadlines before accepting a code.

## State and limitations

- `monerkhata.mock.session` contains only an active flag. Login uses sessionStorage by default or localStorage with **Remember me**. Logout clears both flags and temporary flow state in the current tab. The theme preference is independent.
- `monerkhata.mock.verification` in sessionStorage contains the masked address, purpose, demo code and timestamps. Signup also retains the supplied name and email for the profile. Verification transfers those values to `monerkhata.mock.displayName` and `monerkhata.mock.email` in the current tab until logout. Only that simulated verification produces the Verified badge. `monerkhata.mock.recovery` holds a reset deadline. Use the same tab and origin to continue a flow.
- Browser storage must be available. The demo stores no submitted passwords, real tokens or credential database. Browser password managers are separate from the app.
- All checks run on the client. Anyone can alter local storage or the clock. Route guards only control the demonstration and cannot protect data. The mock is enabled by the development entry in `src/services/authService.js`. Run `VITE_MOCK_AUTH=false npm run dev` to disable it. Production builds and `npm run preview` disable mock actions and the code helper.

## Components and validation

React Router nests the five pages under `AuthLayout`. Its branding and journal stay mounted while the form changes. `AuthTabs` reads the route and uses the shared radio control. The layout stacks at 850px and below, with a compact spread for landscape phones at least 560px wide and at most 500px tall. Change Paper, Dark or System at `/design-system` on the same origin.

`AuthForm`, `EmailField` and `NewPasswordFields` reuse the Phase 1 controls. `useAuthForm` checks touched fields and focuses the first invalid input on submit. `useAuthRequest` locks duplicate submissions and aborts outstanding work when the page unmounts. `OTPInput` and `useCountdown` handle entry and timing separately. Only expiry and resend availability trigger timer announcements.

| Field | Rules |
| --- | --- |
| Full name | Trim outer spaces. Require at least two Unicode letters and at most 80 code points. Allow marks, spaces, periods, apostrophes and hyphens. Reject control characters and digits |
| Email | Trim outer whitespace. Require one @, a local part and a complete dotted domain. Allow aliases and general providers |
| Login password | Required, compared without changes |
| Signup or reset password | 8–128 code points, with at least one non-whitespace character. No composition rules, trimming or paste restrictions |
| Confirmation | Required and identical to the original, checked again when either changes |

Run `npm test` for validation, cancellation, storage, resend, expiry and one-time use. The tests inject a clock and memory storage. Run `npm run lint` and `npm run build` for static checks. Limits and the 650 ms simulated delay live in `src/constants/auth.js`.

Password fields show text prompts until a user types or autofills a value. Each visibility toggle affects only its own field. On desktop the layout reserves one line per field for feedback. A password error takes the place of its helper. Longer messages can wrap. Verification and reset confirmations disappear after five seconds and do not replay on refresh or history navigation.

The [Phase 2.5 review](phase-2.5-review.md) explains how to run the optional Chromium tests.

## Future Supabase Auth integration

Replace the development adapter in `src/services/authService.js`. Keep the pages calling login, signup, requestPasswordReset, verifyOtp, resendOtp, resetPassword and logout through that boundary. Translate provider responses into the current promise results and user-facing errors. Handle asynchronous session restoration before evaluating routes, and update the UI when the provider reports session changes.

Replace the mock challenge and recovery readers with provider-backed flow state. Remove the demo helper, fixed credentials and all mock storage keys. Let the provider handle credentials, email delivery, code validity and recovery authorization. Treat countdowns as display hints. Enforce access to future private notes on the backend independently of the router.
