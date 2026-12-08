# PRD-60 — Passkey key vault

> Tiny PRD per `DESIGN.md` §16b. Dev agent reads this top-to-bottom,
> implements, runs the unit tests in §Verification, then hands off
> to QA.
>
> **Ambiguity rule (DESIGN §16b):** if anything below is unclear,
> STOP and load the `grill-me` skill rather than guessing. Guesses
> pollute the design history.

## Goal

A signed-in user unlocks the notes of every pair on a new device with
one passkey tap; the server stores only locked keys and never sees a
key or a passkey secret (`DESIGN.md` §12b amendment 2026-12-08).

## Scope

**In:**
- **Vault key:** one random AES-256 key per account (the vault key),
  created on the first device that sets up a passkey, kept in that
  device's IndexedDB keystore next to the pair keys.
- **Passkey wrap:** a WebAuthn passkey created with the `prf`
  extension. The PRF output for a random 32-byte salt goes through
  HKDF-SHA256 (info `endeary-vault-v1`) to an AES-GCM key, which
  encrypts the raw vault key. Stored: credential id, salt, `iv || ct`,
  a label, created / last used.
- **Pair keys in the vault:** each pair key the device holds is
  encrypted with the vault key and stored per (user, pair). A device
  that holds the vault key adds new pair keys automatically (new pair,
  key received by approval, key moved onto a new pair).
- **Unlock on a new device:** signed in, vault present, some pair keys
  missing: "Unlock notes" card -> `navigator.credentials.get` with the
  stored credential ids and the PRF eval -> vault key -> all pair keys
  into the keystore -> notes decrypt.
- **More passkeys:** a device holding the vault key can add another
  passkey (e.g. a second platform). Each passkey gets its own wrap of
  the same vault key.
- **No PRF:** if creation or the assertion returns no PRF result, the
  card says this browser can't unlock with a passkey and points to
  approval (PRD-61). No silent fallback.
- **Relying party:** the page's own host (beta and production get
  separate passkeys; they are separate projects anyway).
- **Prompt:** after signing in on a device that holds pair keys and no
  vault exists yet: in-flow card "Unlock your notes on any device with
  a passkey" (Face ID, fingerprint, or screen lock). Dismissible; stays
  in Settings.

**Out:**
- Passkeys as a login method: login stays Google / email (PRD-59).
  The passkey is only a local secret source, so the server never
  verifies WebAuthn signatures.
- Approval by another device or the partner: PRD-61.
- Listing and removing passkeys: PRD-62.
- Anonymous users: the vault needs a kept account.

## Touched files / new files

- `src/lib/crypto/vault.ts` — new: vault key, PRF wrap / unwrap, HKDF,
  pair key wrap / unwrap. Pure functions over WebCrypto.
- `src/lib/crypto/passkey.ts` — new: WebAuthn create / get with PRF,
  feature detection.
- `src/lib/crypto/keystore.ts` — vault key slot.
- `src/lib/data/vault.ts` — new: RPC calls.
- `src/components/VaultCard.tsx` — new: set up / unlock card.
- Pair key producers (pairing, key move, approval) — add to vault.
- `supabase/migrations/0020_key_vault.sql` — new.

## Data model impact

- Tables (RLS on, select own rows only, no write policies):
  - `vault_passkeys(user_id, credential_id text, prf_salt bytea,
    wrapped_vault_key bytea, label text, created_at, last_used_at)`,
    primary key (user_id, credential_id).
  - `vault_pair_keys(user_id, relationship_id, wrapped_pair_key bytea,
    updated_at)`, primary key (user_id, relationship_id); cascades on
    relationship and user delete.
- RPCs (security definer, empty search path, signed-in and not
  anonymous, own rows only; revoked from public and anon):
  - `vault_add_passkey(credential_id, prf_salt, wrapped_vault_key,
    label)`.
  - `vault_touch_passkey(credential_id)` — sets last used.
  - `vault_put_pair_key(relationship_id, wrapped_pair_key)` — caller
    must be a member of the pair.
- Size guards on every bytea (salt 32 bytes, wraps 60 bytes) and label
  length.

## UI behavior

- Set up card: mark art, one line, primary "Set up passkey". Success:
  "Notes can now be unlocked on any device you sign in on."
- Unlock card (new device): "Unlock notes" with the passkey icon; on
  success the locked notes animate to text (reduced motion: no
  animation).
- Errors (cancelled, no PRF, wrong passkey): one calm line each, retry
  stays available.

## Verification

1. Signed-in device with a pair: set up a passkey; the server row
   holds only salt, wrap and credential id (inspect: no 32-byte raw
   key anywhere).
2. Second browser signed in to the same account: "Unlock notes" with
   the same synced passkey decrypts old notes of every pair.
3. New pair created after setup: its key appears in the vault without
   any prompt; the second device unlocks it too.
4. Browser without PRF: the card explains and links to approval; no
   vault rows written.
5. Tampered wrap or a different passkey: unlock fails, nothing stored.
6. Another user cannot read or write vault rows (live probe).

**Unit tests (Dev writes & runs):**
- vault round trip: wrap / unwrap with a fake PRF output; HKDF info and
  sizes pinned; tamper and wrong-key rejection.
- passkey helper: PRF present / absent paths with a mocked
  `navigator.credentials`.
- auto-add of pair keys when the vault key is present.

**QA suite (QA writes & runs):**
- RPC payloads never contain raw keys or PRF output.
- SQL review: guards before writes, anonymous rejected, membership
  check on pair keys, grants.

## Open questions

- None at write time. A real-device check (iPhone Safari, Android
  Chrome, desktop Chrome) is needed; headless Chromium can use a
  virtual authenticator with PRF for automated checks.

## Decisions

- **D-60.1** Passkey PRF as the key source (owner, 2026-12-08).
- **D-60.2** One vault key per account, wrapped per passkey; pair keys
  wrapped by the vault key. Adding a pair or a passkey never needs the
  other passkeys.
- **D-60.3** No server-side WebAuthn verification: the passkey never
  authenticates to the server, so there is nothing to verify.
- **D-60.4** (owner) A signed-in device without the vault key shows the
  unlock ("connect") card whenever a vault exists, even with no missing
  keys; one tap gives it the vault key, uploads its own missing pair
  keys, and it auto-adds from then on.
- **D-60.5** (owner) No vault reset in PRD-60. When no passkey works,
  the card points to another device or the partner (PRD-61).
- **D-60.6** (owner) Cards: set-up card in the home flow (dismissible)
  and always in Settings under Account; unlock card in Settings, home,
  and inside a pair whose notes are locked.
- **D-60.7** (owner) WebAuthn user name: the account email, or "Endeary
  account"; RP name: the app name. Stored label: platform name from the
  browser (e.g. "iPhone", "Chrome on Windows").
- **D-60.8** (agent) The recovery "set" prompt after pairing stays
  until this device's vault is ready; then the passkey card replaces it.
  Signed-in users on browsers without PRF keep the password path.
- **D-60.9** (agent, review) First vault is single: the add RPC takes a
  per-user lock and, for a device starting the vault, fails with
  "vault exists" if another device got there first; that device then
  unlocks instead. The lock also keeps the 10-passkey cap exact.
- **D-60.10** (agent, review) Residual risk accepted for now: a stolen
  signed-in session can register the first passkey or fill slots and
  plant junk pair wraps (insert-only), locking backup until PRD-62 adds
  passkey removal from the devices list. Nothing leaks: every wrap is
  bound by AAD and needs the vault key or PRF output to forge.
- **D-60.11** (agent, review) The vault key stays extractable like the
  pair keys (both are in the same store; a non-extractable vault key
  would cost a second passkey tap when adding one, with little gain).
  `rpId` is the page host, so beta and production keep separate vaults.
- **D-60.12** (agent) Out of scope here: the unlock animation for
  locked notes, and the "ask your partner / other device" hint
  (PRD-61). Pair-level unlock is the vault card shown with the restore
  card when a locked note's "Unlock" is tapped.
