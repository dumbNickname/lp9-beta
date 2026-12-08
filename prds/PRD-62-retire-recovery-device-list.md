# PRD-62 — Retire the recovery password; devices and passkeys list

> Tiny PRD per `DESIGN.md` §16b. Dev agent reads this top-to-bottom,
> implements, runs the unit tests in §Verification, then hands off
> to QA.
>
> **Ambiguity rule (DESIGN §16b):** if anything below is unclear,
> STOP and load the `grill-me` skill rather than guessing. Guesses
> pollute the design history.

## Goal

Remove the per-pair recovery password completely and give signed-in
users one place to see and remove their passkeys and signed-in devices
(`DESIGN.md` §12b amendment 2026-12-08).

## Scope

**In:**
- Remove the recovery password: the prompt after pairing, set /
  change / restore in Settings and on the dashboard, the warning copy,
  the prompted-once storage markers, the crypto helper, and the data
  calls. Owner: nobody relies on it yet (not released).
- Migration: drop `set_recovery_password`, clear and drop the
  `wrapped_key_blob`, `wrap_salt`, `wrap_iterations`, `wrap_algo`
  columns.
- The paired moment follow-up becomes the PRD-59 sign-in nudge (or the
  PRD-60 passkey card when already signed in).
- One-time cleanup of the old `recovery_prompted:*` storage keys.
- Settings "Your devices" (signed-in): passkeys (label, created, last
  used, Remove) and signed-in sessions (browser + OS, last active,
  "This device" tag, Sign out). Removing the last passkey warns that
  new devices will need approval.
- Copy: every remaining mention of a recovery password goes (How it
  works guide, privacy facts, Reset confirm).

**Out:**
- Account deletion (separate GDPR PRD).

## Data model impact

- Migration `0022_retire_recovery_password.sql`: drop the RPC and the
  four columns.
- RPCs (security definer, empty search path, own rows only):
  `vault_remove_passkey(credential_id)`; `my_sessions()` (id, user
  agent, created, refreshed, is current via the JWT session id);
  `sign_out_session(id)` (deletes that `auth.sessions` row; its access
  token stays valid until expiry, at most an hour, noted in copy).

## Verification

1. No recovery password text or control anywhere in the app (DOM
   search on every screen, both modes).
2. Migration applied: columns and RPC gone; app still pairs and shows
   notes.
3. Device list shows this device and another signed-in browser; Sign
   out on the other one ends its session within the token lifetime.
4. Remove a passkey: its row is gone; unlock with it fails.
5. Old `recovery_prompted:*` keys removed on load.

**Unit tests (Dev writes & runs):** list rendering, remove flows,
storage cleanup; `resetStorageKeys` no longer lists retired keys.

**QA suite (QA writes & runs):** another user's sessions / passkeys
can't be listed or removed.

## Open questions

- None at write time.

## Decisions

- **D-62.1** Remove completely, no migration path (owner, 2026-12-08).
- **D-62.2** Two steps (agent, owner asked for the old parts gone
  first): the removal ships first, the devices list after.
- **D-62.3** The pairing follow-up for anonymous users is a small
  "Keep this on any device" card at the top of Give (Sign in opens
  Settings, "Not now" hides it per device), not a sheet after the
  paired moment. Signed-in users get the passkey card there already.
- **D-62.4** Locked notes link to that top slot ("unlock notes") only
  when signed in; anonymous users have no way to unlock, so no link.

## Dev notes

- Step 1 (removal): component, warning, crypto helper, data calls,
  prompted markers (dropped on load by a retired-keys helper outside
  the session module, which many tests mock), Settings row, privacy
  fact, CSS, and their tests. Migration 0022 drops the RPC and the
  four columns.

