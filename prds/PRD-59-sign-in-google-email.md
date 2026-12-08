# PRD-59 — Sign in with Google or an email code

> Tiny PRD per `DESIGN.md` §16b. Dev agent reads this top-to-bottom,
> implements, runs the unit tests in §Verification, then hands off
> to QA.
>
> **Ambiguity rule (DESIGN §16b):** if anything below is unclear,
> STOP and load the `grill-me` skill rather than guessing. Guesses
> pollute the design history.

## Goal

An anonymous user can turn their account into a kept account with
Google or a one-time email code, keeping the same user id and all pairs, and
sign in to that account on another device (`DESIGN.md` §3, §10,
amendment 2026-12-08).

## Scope

**In:**
- **Link (upgrade):** an anonymous user links Google
  (`linkIdentity({ provider: "google" })`) or an email address
  (`updateUser({ email })`, confirmed by a 6-digit code typed in the
  app, `verifyOtp` type `email_change`). `auth.uid()` stays the
  same; every pair, heart and wish stays attached.
- **Sign in on another device:** "I already have an account" on the
  welcome screen and in Settings: Google (`signInWithOAuth`) or email
  code (`signInWithOtp` with `shouldCreateUser: false`, then
  `verifyOtp` type `email`).
- **Switch warning (D-59.3):** signing in replaces this device's
  anonymous user. If that user has no pair, switch silently. If it has
  a pair, a confirm sheet: "This
  device has a pair with Ana that isn't saved to an account. Switching
  leaves it behind." Cancel / Switch anyway. No merging.
- **Identity already used:** linking a Google account or email that
  already belongs to another Endeary account fails; the app offers
  "Sign in to that account instead", which goes through the switch
  warning.
- **Device owner marker (D-59.8):** the device remembers the last
  user id; when a different user's session appears (sign-in, switch),
  the device's keys and local keys are wiped before the app loads that
  user's data.
- **OAuth return:** PKCE flow; the redirect lands on `/app`; the
  session is read from the URL once at app start and the URL is cleaned (one-shot URL
  input rule). Errors from the provider show as a calm callout, never
  a stuck loader.
- **Sign out (signed-in users only):** "Sign out on this device"
  clears the device's keys and every local storage key (the Reset
  account list), signs out, and returns to the welcome screen. The
  account stays on the server. The confirm sheet says notes on this
  device lock until they are unlocked again (PRD-60/61).
- **Reset account** stays for anonymous users only; signed-in users see
  Sign out instead.
- **Settings "Account" card:** anonymous: "Keep your pair safe: sign
  in" with Google and email buttons. Signed in: the Google email or
  address in use, the provider icon, and Sign out.
- **Interim legal facts:** the privacy "In short" list gains a literal
  fact: signing in stores your email (and Google name if you use
  Google) with Supabase Auth, used only to sign you in.
- **Owner guide:** `docs/sign-in-setup.md` for both projects: Google
  Cloud OAuth client (web, test mode is fine for beta), the Supabase
  Google provider, manual linking on, redirect URLs (beta Worker
  domain, `endeary.com`, local), email templates showing the code
  (`{{ .Token }}`) in the brand voice, and the SMTP note (D-59.6).

**Out:**
- Keys for old notes on a new device: PRD-60 (passkey) and PRD-61
  (device / partner approval). After this PRD alone, a new device sees
  pairs, hearts and wishes, but note texts show as locked.
- Retiring the recovery password, the device list, and the nudge card
  after the paired moment: PRD-62.
- Deleting abandoned anonymous users: `IDEAS.md` (cron cleanup).
- Unlinking a provider, changing the email, deleting the account
  (GDPR §12d): later PRDs.
- Apple, Facebook, Microsoft and other providers (owner, 2026-12-08).
- Email notifications (Phase 6 stays parked).

## Touched files / new files

- `src/lib/session.ts` — kept-account state (`isAnonymous`, provider,
  email), link / sign-in / sign-out helpers, OAuth return capture.
- `src/components/AccountCard.tsx` — new: Settings "Account" card and
  the sign-in sheet (Google + email field).
- `src/components/SettingsPage.tsx`, `DeviceSettings.tsx` — Account card
  first; Reset for anonymous only.
- `src/components/Onboarding.tsx` — "I already have an account".
- Legal page "In short" facts — the sign-in fact.
- `supabase/config.toml` — `enable_manual_linking = true` (local only;
  the hosted projects are set in the dashboard).
- `docs/sign-in-setup.md` — new owner guide.

## Data model impact

- None. Anonymous and linked users share the same id, so every policy
  and RPC keeps working.

## UI behavior

- Account card, anonymous: one short line ("Use this on another device?
  Sign in to keep your pair.") plus two buttons: Google (logo) and
  Email. Email opens a single field and "Send code"; then a 6-digit
  code field ("Check your inbox") with resend after 60 s.
- Account card, signed in: provider icon + email, "Sign out on this
  device".
- Welcome screen: small secondary link "I already have an account"
  under the main action; it opens the same sign-in sheet in sign-in
  mode.
- While an invite link is pending (key held in memory), the sign-in
  entry is hidden: a redirect would drop the key (D-59.4).
- All sheets are in-app confirm sheets; no native dialogs. Mobile
  first, 44px targets, both themes.

## Verification

1. Anonymous user with a pair links Google on beta: same user id
   before and after (check `auth.uid()` via the app's profile row),
   pair and hearts still visible, Settings shows the Google email.
2. Same for email: the code arrives, typing it signs in with the same
   id (no page change).
3. Fresh browser profile: "I already have an account", Google: lands
   on the same pair; balance and wishes match; notes show as locked.
4. Fresh browser with an anonymous user that has a pair: sign in shows
   the switch warning; Cancel keeps the anonymous pair; Switch signs in.
5. Fresh browser with an anonymous user without a pair: sign in
   switches with no warning.
6. Linking a Google account already used by another account shows
   "Sign in to that account instead".
7. Sign out clears keys and local keys (every key in the reset list)
   and shows the welcome screen; signing back in restores the pair.
   Switching accounts on a device wipes the previous user's keys and
   local keys (D-59.8).
8. Provider error / cancelled consent returns to `/app` with a callout,
   no stuck loader; URL has no leftover `code`/`error` params.

**Unit tests (Dev writes & runs):**
- session helpers: link / sign-in / sign-out call the right Supabase
  methods; sign-out clears storage keys and keystore.
- switch decision: no pair -> switch; pair -> sheet.
- device owner marker: same user keeps state; a different user wipes.
- Account card renders both states; email resend timer; invite-pending
  hides sign-in.
- OAuth return: URL cleaned, error mapped to a callout.

**QA suite (QA writes & runs):**
- No secret or token reaches logs or the URL after return.
- Sign-out removes every key listed by `resetStorageKeys()`.

## Open questions

- None at write time. Live checks 1-3 and 6 need the owner's Google
  OAuth client; the email code checks need a real inbox.

## Decisions

- **D-59.1** Providers: Google and passwordless email only (owner,
  2026-12-08). No passwords stored by the app.
- **D-59.2** Anonymous-first stays; sign-in is an optional upgrade
  (owner).
- **D-59.3** Switch, never merge (owner). The left-behind anonymous
  user is not deleted at switch time: a cancelled Google consent would
  have lost it. Cleanup of old unpaired anonymous users is an idea.
- **D-59.4** Sign-in is hidden while an invite key is held in memory;
  join or cancel first. Keeps the "key never in storage" rule.
- **D-59.5** Sign out is per device and wipes local keys; server data
  stays.
- **D-59.6** Beta uses Supabase's built-in mail (a few per hour); a
  custom SMTP sender is a pre-launch item (Phase 10).
- **D-59.7** Email uses a typed 6-digit code, not a link: on iOS an
  installed app and Safari have separate storage, and mail apps open
  links in their own browser, so a link often signs in the wrong place.
- **D-59.8** The device remembers its last user id and wipes keys and
  local state when a different user's session appears. One rule covers
  OAuth returns, code sign-in and switching.
- **D-59.9** (agent, review) Google "sign in" makes a new user when that
  Google address has no account yet (Supabase cannot refuse it, unlike
  the email code). The return notice says so ("made a new one") instead
  of pretending to welcome back; the switch warning already covered a
  left-behind pair.
- **D-59.10** (agent, review) The auth listener applies only the same
  user. Another user's session (email-code sign-in, another tab) wipes
  this device and reloads; the sign-in panel never reloads itself.
- **D-59.11** (agent, review) Sign out uses the local scope: other
  devices stay signed in. Return notices appear only for a redirect
  this device started (stored intent), so a crafted error link shows
  nothing.

## Dev notes

- Built: session device marker + listener wipe, `account` actions,
  sign-in panel (Google + email code), Account card (first in
  Settings; in the welcome footer only once a profile exists),
  onboarding "I already have an account", return notice bar, sign-out
  copy for signed-in users, privacy fact, owner guide
  `docs/sign-in-setup.md`.
- Reviews: one code-quality and one security review (subagents); all
  high/medium findings fixed. Left as is: email-exists / no-account
  messages reveal whether an address has an account (Supabase's API
  reveals it anyway); a device whose storage cannot write the user
  marker skips the switch wipe.
- Checks: unit tests for helpers, panel, card, notice, onboarding entry,
  listener wipe, sign-out scope; local build probe at 390px (entry,
  email step, 44px controls, crafted vs started error return, footer
  card). Live Google/email checks wait on the owner's dashboard setup.

