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
  part stays in memory / IndexedDB for this request only) and posts a
  request with its public key and a device label (browser + OS from the
  user agent). Scope: all pairs (own devices answer) and, per pair,
  the partner.
- **Code:** 4 symbols from a fixed set of 64 line icons, from
  SHA-256(request id || public key). Shown on the new device and on
  the approver. Icons, not emoji glyphs (UI rule).
- **Approve:** the approver sees "New device: Chrome on Android, 2 min
  ago", the 4 symbols, and "They match" / "Deny". Approve: ephemeral
  ECDH with the request key -> HKDF-SHA256 (info
  `endeary-approve-v1`, salt = request id) -> AES-GCM encrypts the
  payload. Own device sends the vault key if it holds one, else all its
  pair keys; partner sends only the shared pair key.
- **Receive:** the new device decrypts, stores keys (and the vault key
  if sent), deletes its request private key, marks done.
- **Safety rules (D-61.2):** requests expire after 15 minutes; max 3
  open requests per user; an approver who sees more than one open
  request from the same user cannot approve any until only one is left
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
- `supabase/migrations/0022_key_requests.sql` — new.
- `supabase/functions/notify` — new event kind for the partner push.

## Data model impact

- Table `key_requests(id uuid, requester uuid, relationship_id uuid
  null, device_pubkey bytea, device_label text, created_at, expires_at,
  status ('open','done','denied','expired'), responder uuid null,
  responder_pubkey bytea null, sealed_payload bytea null)`. RLS select:
  requester, or a member of `relationship_id` (partner). No write
  policies.
- RPCs (security definer, empty search path):
  - `create_key_request(relationship_id, device_pubkey, device_label)`
    — signed-in; per-pair scope requires membership; enforces the open
    limit.
  - `answer_key_request(id, responder_pubkey, sealed_payload)` —
    responder is the same user (own device) or the partner of that
    pair; request open and not expired; size guards.
  - `deny_key_request(id)`; `finish_key_request(id)` (requester).
- Expired rows are cleaned lazily on create.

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
