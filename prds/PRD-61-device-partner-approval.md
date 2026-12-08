# PRD-61 — Unlock by approval (own device or partner)

> Tiny PRD per `DESIGN.md` §16b. Dev agent reads this top-to-bottom,
> implements, runs the unit tests in §Verification, then hands off
> to QA.
>
> **Ambiguity rule (DESIGN §16b):** if anything below is unclear,
> STOP and load the `grill-me` skill rather than guessing. Guesses
> pollute the design history.

## Goal

A new device without a usable passkey gets pair keys from another
signed-in device of the same user, or from the partner, end to end,
after both screens show the same code (`DESIGN.md` §12b amendment
2026-12-08).

## Scope

**In:**
- **Request:** the new device makes an ECDH P-256 key pair (private
  part in IndexedDB for this request only) and posts only a commitment
  SHA-256(public key || 16-byte nonce) and a device label (browser + OS).
  Scope: all pairs (own devices answer) or one pair (that partner).
- **Code (D-61.3):** commit, then reveal. The approver taps "Show
  pictures" and posts its own ECDH public key; the new device then
  reveals its key and nonce (server and approver check the
  commitment). Both show 4 of 64 line icons from the first 24 bits of
  SHA-256("endeary-code-v1" || request id || requester/scope || device
  key || approver key || nonce). The approver pins the commitment,
  requester and scope it saw before posting its key. Icons with names under them, not emoji.
- **Approve:** the approver sees "Chrome on Android, 2 min ago", the 4
  icons, and "They match" / "Deny". Approve: ECDH(approver key, device
  key) -> HKDF-SHA256 (salt = request id, info `endeary-approve-v1` ||
  requester/scope || both keys) -> AES-GCM (AAD `approve:<id>`). Own device sends every
  pair key it holds plus the vault key (D-61.6); partner sends only the
  shared pair key.
- **Receive:** the new device opens the payload only with the approver
  key it saw before showing the code, checks every key (D-61.4), then
  stores them, deletes its request private key, marks done.
- **Safety rules (D-61.2, D-61.5):** requests expire after 15 minutes;
  max 3 live and 6 per hour per user; an approver who sees more than
  one live request from the same user in the same scope can only deny
  ("Several devices are asking. Deny the ones you don't recognise.").
- **Notice:** approvers see an in-flow banner on refresh / focus; the
  partner also gets a content-free push if push is on ("Your partner
  asks for help unlocking notes").
- **Entry points:** the locked-notes card on the new device offers
  "Ask my other device" and "Ask <partner>", next to the passkey
  unlock (PRD-60) when available.

**Out:**
- Anonymous users (both sides must be signed-in for own-device; the
  partner may be anonymous since they only need to hold the pair key).
- Sending notes themselves; only keys travel.

## Touched files / new files

- `src/lib/crypto/approve.ts` — new: ECDH, HKDF, payload seal / open,
  code derivation.
- `src/lib/data/keyRequests.ts` — new.
- `src/components/UnlockRequest.tsx`, `ApproveRequest.tsx` — new.
- `supabase/migrations/0021_key_requests.sql` — new.
- `supabase/functions/notify` — new event kind for the partner push.

## Data model impact

- Table `key_requests(id, requester, relationship_id null, commitment,
  device_label, created_at, expires_at, status ('open', 'begun',
  'revealed', 'answered', 'done', 'denied'), responder,
  responder_pubkey, device_pubkey, device_nonce, sealed_payload)`.
  Expiry is computed from `expires_at`, not a status. RLS select:
  requester, or a member of the active pair. No write policies.
- RPCs (security definer, empty search path):
  - `create_key_request(rel, commitment, label)` — signed-in, not
    anonymous; pair scope needs active membership; limits; partner push
    at most once per pair per 15 minutes.
  - `begin_key_request(id, pubkey)` — helper (same user for own scope,
    the other member for pair scope); from `open` only; several lock.
  - `reveal_key_request(id, pubkey, nonce)` — requester; from `begun`;
    must match the commitment.
  - `answer_key_request(id, sealed)` — the helper who began; from
    `revealed`; size guard.
  - `deny_key_request(id)` (helper); `finish_key_request(id)`
    (requester; drops keys and payload).
- Rows older than a day are purged on create (they back the hourly
  limit).
- Storage keys: localStorage `key_request` (id, scope, public key,
  nonce, first approver key seen); keystore slot `request:<id>`.

## Verification

1. Device A signed in with keys; device B signed in, no passkey: B asks
   "my other device"; A shows the same 4 symbols; approve; B decrypts
   all notes.
2. B asks the partner; partner's device shows the code; approve; B
   decrypts that pair only.
3. Mismatch / deny: B gets "Request denied", nothing stored.
4. Expiry: after 15 minutes the request can't be answered.
5. Two open requests from the same user: approver can only deny.
6. A third user can't see or answer the request (live probe); the
   partner can't answer a request scoped to a different pair.
7. The server row never holds a raw key (sealed payload only).

**Unit tests (Dev writes & runs):**
- approve round trip; tampered payload / wrong request key rejected.
- code derivation stable and request-bound; 64-icon set pinned.
- multi-request lock rule.

**QA suite (QA writes & runs):**
- SQL guards, grants, open-limit and expiry; push payload content-free.

## Open questions

- None at write time.

## Decisions

- **D-61.1** Own device and partner approval are the passkey fallback
  (owner, 2026-12-08). No password fallback.
- **D-61.2** Code match is required (owner); 4 icons of 64 (24 bits)
  bound to the request id, plus the open-request limit and the
  several-requests lock, so an attacker in the account can't grind a
  matching code.
- **D-61.3** Commit-then-reveal code (agent, after security review).
  A code over only the request id and device key could be ground out
  offline by whoever writes rows (the server picks the id), and the
  answer was not tied to the approver. Now each side fixes its key
  before seeing the other's, so one swap gets a 1-in-16.7M guess per
  human compare. A second review added: the approver checks the reveal
  against the commitment it saw before posting its key (else the server
  could swap the commitment after seeing it), and requester plus scope
  are in the code and the key derivation (else the server could
  relabel a partner request as "own device" and get every key sent).
  Cost: one extra tap ("Show pictures") and a few
  seconds while the new device reveals.
- **D-61.4** Every received key is checked before any write. Own-device
  answers keep a pair key only if it opens the newest note the partner
  wrote: someone holding this user's session can write notes as the
  user, not as the partner, so they can't plant their own key. A pair
  with no partner note can't be unlocked by own device; ask the
  partner. Partner answers: the server lets only the other member
  answer; only the asked pair key is kept, even with no notes. The
  vault key is kept only if it opens the vault's wrap of a checked key.
- **D-61.5** Limits: 3 live and 6 per hour per user, 15 minutes each;
  the several lock counts per scope (a partner can't see own-device
  requests, so they must not block it); partner push at most once per
  pair per 15 minutes; rows purged after a day.
- **D-61.6** Own device sends all held pair keys plus the vault key,
  not "vault key else pair keys": each is checked on arrival, and the
  notes open at once without waiting for a vault sync.
- **D-61.7** The approver card sits above the tabs (shows on any tab,
  a push opens any tab); the asking card is in the home flow next to
  the passkey card. Polling: asker every 3 s while live; approver every
  15 s while visible, 2.5 s while waiting for the reveal; plus focus.
- **D-61.8** The approver's key lives in memory only. After a reload
  the card shows "Another screen is checking this request"; deny and
  ask again.
- **D-61.9** Device label limited to ASCII letters, digits and
  `._()/+-` (no look-alike or direction characters).
- **D-61.10** Accepted: whoever can write rows (server operator, or a
  session thief on own-device requests) can still deny service by
  closing or answering requests badly; the new device then says the
  request was closed or didn't check out, and nothing is stored. A
  session holder can also begin an own-device request first (the real
  approver sees "another screen"). A sealed answer the new device never
  collects stays until rows are purged (a day, on the next create);
  only that device can open it.

## Dev notes

- Tests: `approve-crypto`, `key-requests-store`, `unlock-cards`, and
  the 0021 block in `migrations-lockdown`.
- Two reviews (DRY/KISS, security) before commit; the security review
  led to D-61.3..5 and D-61.9. The DRY review found: a network error
  discarded a good answer, overlapping checks could end "failed" after
  success, offline reload wiped the request, approver cards remounted
  on every refresh, stale refreshes won, empty answers were sent.
- Real-device check pending (owner): see `NEXT_SESSION.md`.
