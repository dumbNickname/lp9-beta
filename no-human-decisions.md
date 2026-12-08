# no-human-decisions.md

> Decisions the orchestrator/agents made **autonomously** while keeping
> momentum, where a human could reasonably prefer a different option.
> Review at leisure; question or override any of these and we'll do a
> follow-up PRD. Newest at top.
>
> This file is a review queue, not a source of truth. Once a decision is
> ratified or changed, move the rationale into `DESIGN.md`/the PRD and
> trim the entry here.

## Accounts: retire recovery password (PRD-62) 2026-12-08

Rationale in the PRD.

### D-62.2 Removal ships before the devices list

### D-62.3 Anonymous pairing follow-up is a dismissible "Keep this on any device" card on Give

### D-62.4 Locked-note "unlock" link only when signed in

## Accounts: unlock by approval (PRD-61) 2026-12-08

Rationale in the PRD.

### D-61.3 Commit-then-reveal code; approver taps "Show pictures" first

### D-61.4 Own-device keys must open a partner-written note; partner answers only for the asked pair

### D-61.5 Limits: 3 live, 6 per hour, several lock per scope, push once per pair per 15 min

### D-61.6 Own device sends all pair keys plus the vault key

### D-61.7 Approver card above the tabs; polling only while visible

### D-61.8 Approver key in memory only (reload: deny and ask again)

### D-61.9 Device label ASCII whitelist

### D-61.10 Denial of service by whoever writes rows accepted

## Accounts: passkey vault (PRD-60) 2026-12-08

### D-60.8 Recovery prompt stays until the vault is ready on this device

### D-60.9 Only one device can start the vault (lock + "vault exists")

### D-60.10 Session-thief lockout accepted until PRD-62 passkey removal

### D-60.11 Vault key extractable; vault tied to the page host

### D-60.12 Unlock animation and partner hint deferred

## Accounts: sign-in (PRD-59) 2026-12-08

### D-59.3 Left-behind anonymous user is kept
- Not deleted at switch time (a cancelled Google consent would lose
  it); cleanup cron is an idea.

### D-59.7 Email sign-in is a typed 6-digit code, not a link
- iOS installed app and Safari keep separate storage; a link often
  signs in the wrong place.

### D-59.8 / D-59.10 Device user marker
- A different user's session wipes this device's keys and local state;
  the auth listener reloads on it.

### D-59.9 Google sign-in can create a new account
- Supabase cannot refuse it; the notice says a new account was made.

### D-59.11 Sign out is local; notices need a started redirect

### Email messages reveal whether an address has an account
- Kept for clear UX; Supabase's API reveals the same.

## "Us" visuals trial 2026-10-02 (owner: build all, prune later)

### D-UX.7 Shared palette, never per partner
- Garland bulbs, season dots and clock petals count both partners'
  notes together; colours rotate by position, not by who gave.

### D-UX.8 Words = my notes only, hidden in private mode
- Partner's words would read as a judgement of them; private mode
  hides the cloud because it is note content.

### D-UX.9 Stamp card on "saving up" wishes
- Max 10 stamps (big wishes: one stamp = price/10). Is a progress
  visual despite "no progress bars"; owner asked for it as a trial.

### D-UX.10 Milestones 1 / 10 / 25 / 50 shared notes; week warmth 0-3
- Absolute thresholds on hearts in the last 7 days; quiet weeks just
  return to the normal background.

## Design/UX session 2026-10-01 (see `WORKLOG.md`)

### D-UX.1 Invite link: "Join Alice" on onboarding pairs in one tap
- **Why:** the joiner already saw who invited them and pressed a button
  naming them; a second "Join Alice?" confirm felt like a loop.
- **Alternative:** always show the confirm step (old D-25.1 literal).

### D-UX.2 Already-paired user opening an invite -> new-pair flow
- **Why:** the link was silently ignored before. Now it opens "New
  pair" on the confirm step; nothing redeems without a tap.

### D-UX.3 Privacy discoverability via a one-time coachmark, not a features page
- **Why:** shows at the moment it matters (first notes with text); the
  in-app "How it works" guide covers the rest. Owner suggested a
  features page as one option.

### D-UX.4 Per-item reveal lasts until reload or until the mode is turned on again
- **Why:** simplest mental model; no timers (§15c still says no
  auto-re-hide timer).

### D-UX.5 Gadget = memory jar (partner notes, tap for a random one)
- **Why:** resurfaces appreciation (core product goal), uses existing
  data, no numbers or comparison. Visual cap of 14 hearts so it never
  reads as a count. Rejected: weekly ring (risk of streak feel), daily
  prompt (already rotating placeholders).

### D-UX.6 Onboarding archetype as chips; default "New together"
- **Why:** visual, one tap; same values as before. Hidden when joining
  via a link (inviter's archetype applies).

## Phase 4 — Wishlists (PRD-35..39)

Owner-ratified: receiver adds, giver approves; price 1–50;
drafts editable/deletable by the receiver; giver may gently decline
("not for me"); templates via an empty-wishlist picker. Recorded in
`DESIGN.md` §6b/§6e/§13a.

### D-35.1 Either member may retire an approved coupon
- **Why:** §6b says the deliverer retires. But the receiver may also
  stop wanting something, and retiring only refunds, so there's no harm
  in letting both.
- **Alternative:** giver-only per §6b literal.

### D-38.1 No `@solid-primitives/storage` for private flags
- **Why:** a plain signal + try/catch localStorage behaves the same;
  avoids a dependency + the pnpm minimumReleaseAge friction. §15b named
  the lib but the behaviour is what matters.

### D-39.1 Tabs via `location.hash`, not sub-routes
- **Why:** GH Pages only prerenders `/app`. Sub-routes rely on the
  404.html fallback (which serves with HTTP 404). A hash keeps one
  clean 200 page and back-button support.
- **Alternative:** `/app/coupons` route + prerender entry.

## Phase 3 — Hearts (PRD-27..32)

Owner-ratified (not autonomous, recorded for context):
backdate window 30 days / no future; one timeline received + given;
per-entry heart amounts shown, no totals; no key on device -> block
comment, allow hearts-only + restore prompt; visual direction warm
editorial paper + ink.

### D-27.1 All `points` writes via RPC, no INSERT policy
- **Decision:** RLS has only a SELECT policy; `give_points` is
  `security definer` and derives `receiver_id` server-side.
- **Why:** receiver can't be spoofed; one place enforces windows.
- **Alternative:** INSERT policy with `giver_id = auth.uid()` (§13c
  sketch) — more surface, receiver needs extra check.

### D-27.2 event_date upper bound = `current_date + 1`
- **Why:** server `current_date` is UTC; a user in UTC+2 at 01:00 has
  "today" = server's tomorrow. UI still caps at local today.

### D-27.3 Deleted points hidden by SELECT policy
- **Decision:** `deleted_at is null` in the RLS predicate, so silent
  delete is enforced server-side for both partners.

### D-30.1 Balance from a dedicated amounts query, not the feed
- **Why:** feed is paginated (50); balance must count everything.

### D-31.1 Privacy mode signal is in-memory only
- **Decision:** plain Solid signal, default ON per load; no
  `@solid-primitives/storage` until per-coupon flags (Phase 4) need it.

## PRD-25 — Pairing flow correctness

### D-25.1 Join requires an explicit confirm step (no auto-redeem)
- **Decision:** opening the deep-link / scanning no longer immediately
  redeems. It shows a "Join <inviter name>?" confirm screen; redemption
  happens only on the Join tap. Lets the user move the link between
  browsers before burning the invite.
- **Why:** auto-redeem on open silently consumed the invite on whatever
  browser opened it (e.g. iOS Safari), stranding the user who wanted to
  use another browser and yanking the QR from the inviter.
- **Owner input given:** chose confirm step over instant redeem.

### D-25.2 peek_pair_code RPC for the confirm preview
- **Decision:** add a read-only `peek_pair_code(p_code)` RPC returning the
  inviter's `display_name` + `archetype` (NEVER the key) for a valid,
  unconsumed, unexpired code. Used only to render "Join <name>?".
- **Why:** RLS lets only the invite creator SELECT the invite, and the
  co-member profile policy needs an existing relationship — so the
  redeemer can't read the inviter name pre-pairing without an RPC.
- **Alternative:** generic "Join this relationship?" with no name (no
  migration) — rejected for weaker trust/clarity.

### D-25.3 Persist + re-show the inviter's pending invite; drop short code
- **Decision:** the inviter's pending invite stays visible/re-openable
  (QR + link + cancel) until consumed or cancelled, surviving reload.
  Remove the standalone short 8-char code from the invite UI (it can't
  pair on its own — the key lives in the link), or demote it to a
  non-actionable reference at most.
- **Why:** the short code confused the owner ("what is this code?") and
  is useless for joining; losing the QR on reload/consume was jarring.

## PRD-26 — App shell polish + navigation

### D-26.1 Header nav + <select> dropdowns + light styling pass
- **Decision:** add header navigation links (home / app / privacy /
  terms); convert the archetype and locale pickers to native `<select>`
  dropdowns (current layout breaks on mobile); apply a first-pass visual
  polish using existing theme tokens (no brand overhaul — brand
  still pending).
- **Owner input given:** nav + selectors + light polish now; full
  redesign deferred.

### D-26.2 "Reset account" escape hatch (dev/testing)
- **Decision:** add a small "Reset account" action in the app shell that
  clears local device state (IndexedDB keys, pairing/recovery localStorage
  markers) and signs out -> a fresh anonymous user on reload. Lets the
  owner re-test pairing on a real device (no incognito on mobile) without
  being stuck on a stale already-paired anon account (which skips PairFlow
  and lands on the recovery-password overlay).
- **Why:** owner hit "B jumped to recovery password" because that browser's
  anon user was already paired from a prior test. Reset unblocks testing.
- **Owner input given:** "2" (nav + a reset/re-test escape hatch), plus
  "write down idea for unpair feature in future".
- **Scope note:** this only resets the LOCAL device/account (client-side +
  sign-out). It does NOT dissolve the server-side relationship for the
  partner. That is the future "unpair" feature below.
- **Alternatives:** full server-side unpair (dissolve relationship for both
  members) — deferred; see Future ideas.

### Future idea — Unpair / dissolve relationship
- Real product feature (not just local reset): a member ends a
  relationship, which dissolves it server-side for both parties (RLS +
  RPC + confirmation UI + key cleanup). Likely needed once multiple
  relationships per user are allowed. Own PRD later; not in PRD-26.

## PRD-24 — Pairing UX fixes

### D-24.1 QR encodes a deep-link URL with key in the fragment
- **Decision:** the pairing QR encodes an app URL
  `<origin><basePath>app#pair=<v1:code:keyB64>` instead of the raw
  payload. iOS native Camera then recognizes it as a URL, opens the app,
  and the app reads `#pair=` on load to auto-run/pre-fill Join. Plus a
  Copy button + selectable full-invite field on the invite screen, and an
  html5-qrcode in-app scanner fallback for browsers lacking
  `BarcodeDetector` (iOS).
- **Why:** raw-text QR (`v1:...`) is unusable by iOS native Camera ("No
  usable data found") and the manual code shown was the short code, not
  the full payload -> manual pairing was impossible.
- **Owner input given:** chose deep-link URL over raw-payload-only.
- **Tradeoff (accepted):** the AES key rides in the URL fragment. It is
  never sent to the server (fragments aren't transmitted), but it lands
  in the joiner device's browser history. Acceptable for beta; a paired
  device already holds the key. Revisit if history exposure matters.
- **Alternatives:** (a) keep raw payload + in-app scanner only (key never
  in a URL, but iOS native Camera still can't act on the QR — scan must
  happen inside the app); (b) put key in a query param (would be sent to
  the server — rejected).

## PRD-22 — Password-wrapped key recovery

### D-22.0 Not using Supabase Vault (kept client-side wrap)
- **Decision:** hand-rolled client-side PBKDF2+AES-GCM wrap, NOT Supabase
  Vault / pgsodium.
- **Why:** Vault encrypts with a Supabase-managed server-held root key,
  so the server could decrypt — breaks the E2E promise (DESIGN §12b:
  server must never see the key/password). No out-of-box Supabase feature
  does client-only key wrapping by definition. Our design is the correct
  safe architecture.

### D-22.3 Recovery prompt lives in the app shell, not gating PairFlow
- **Decision:** on pair-success, immediately `refreshRelationship()` so
  the relationship becomes active in the store right away; the "set
  recovery password" prompt then renders as a one-time, skippable overlay
  in the app shell/dashboard (after a relationship first appears), NOT as
  a blocking step inside PairFlow.
- **Why:** avoids a fragile "DB has relationship but store doesn't yet"
  gap; keeps polling-stop semantics clean; PairFlow unmounts as soon as
  the relationship is active (AppGate swap). Sounder UX: pairing
  completes instantly, recovery is an optional follow-up.
- **Scope expansion:** PRD-22 now also touches `src/routes/app.tsx`
  (hosts the overlay). Approved by owner. The merged PRD-21 QA timing
  barrier that assumed `refreshRelationship` fires on the poll tick is
  updated by QA (contract changed legitimately; test's real subject —
  polling stops — still holds; §16c: test the contract not incidentals).
- **Alternatives:** keep the prompt gating inside PairFlow (simpler diff,
  keeps the store/DB gap).

### D-22.1 Wrap method = AES-GCM encrypt of raw key bytes
- **Decision:** wrap the per-relationship AES key by exporting it raw
  and AES-GCM-encrypting those bytes with a PBKDF2-SHA256 (600k iters,
  per-relationship random salt) derived wrapping key. `wrapped_key_blob`
  = `iv (12 bytes) ‖ ciphertext`.
- **Why:** reuses the existing AES-GCM patterns in `src/lib/crypto/aes.ts`;
  GCM auth tag gives tamper detection (wrong password / tampered blob ->
  decrypt throws -> "couldn't unlock").
- **Alternatives:** `crypto.subtle.wrapKey` with **AES-KW** (purpose-built
  key wrap, no IV) — cleaner semantically but a separate algo path not
  otherwise used in the codebase.

### D-22.2 Recovery password skippable at pair time
- **Decision:** the "set recovery password" prompt after pairing is
  skippable, with the honest data-loss warning (copy lands in PRD-23).
- **Why:** DESIGN §12b + PRD-22 open question say prompt-but-honest;
  forcing it would block pairing. Skipping = comments unrecoverable on
  device loss until a password is set later in settings.

## PRD-21 — Pair flow UI

### D-21.1 Inviter key storage before relationship id exists
- **Decision:** store the freshly generated AES key in the existing
  IndexedDB keystore (PRD-18) under a **temp key** `invite:<code>`. When
  pairing is detected, read it back, re-store under the real
  relationship id, delete the temp entry.
- **Why:** IndexedDB persists across reloads, so inviter won't lose the
  key while waiting. Reuses PRD-18 keystore; no new storage layer.
- **Owner input given:** "indexeddb or local storage is fine."
- **Alternatives:** (a) localStorage instead of IndexedDB (simpler API,
  but splits key storage across two mechanisms); (b) id-independent
  storage / derive-on-demand (more complex, no clear benefit).
- **Cleanup risk to watch:** abandoned invites leave stale `invite:<code>`
  entries in IndexedDB. Acceptable for beta; could add a sweep later.

### D-21.2 Inviter "waiting" detection
- **Decision:** light **poll every ~3s** while the invite/QR screen is
  open, stop polling on pair success or on unmount; also refresh on tab
  focus (reuse existing focus-refresh pattern from profile store).
- **Why:** pairing happens in seconds with both people present; poll
  gives a live "waiting -> paired" flip without Supabase Realtime
  wiring. Focus-only would feel stuck while A stares at the QR.
- **Alternatives:** (a) focus-refresh only (cheapest, can feel stuck);
  (b) Supabase Realtime subscription (best UX, more moving parts / infra
  — revisit if polling feels heavy).

## PRD-20 — QR scanning

### D-20.1 Manual fallback = paste full payload
- **Decision:** when camera unavailable/denied, user pastes the full
  `v1:<code>:<keyB64>` payload string (same content the QR encodes),
  parsed via `parseInvitePayload`.
- **Why:** the AES key rides in the QR; a short code alone can't transfer
  the key, and comment E2E needs the key on both devices. Full-payload
  paste works today with zero backend change.
- **Owner input given:** owner initially suggested entering a profile ID;
  that doesn't fit the code-based `redeem_pair_code` RPC and transfers no
  key, so it was set aside in favor of full-payload paste.
- **Alternatives:** (a) code-only now + key via recovery password later
  (PRD-22) — short code but comments stay locked until PRD-22 ships;
  (b) profile-ID pairing — needs a new invite/accept RPC + RLS + still no
  key transfer (larger design change).

### D-20.2 Native BarcodeDetector, no scan library
- **Decision:** scanning uses the native `BarcodeDetector` API only; no
  `html5-qrcode` dependency added. Unsupported/denied falls back to the
  manual payload paste.
- **Why:** manual paste fully covers the unsupported case, so a heavy
  scan dep wasn't needed. Fewer deps, smaller bundle.
- **Owner input given:** "ok" to native-preferred, lib-as-fallback.
- **Alternatives:** add `html5-qrcode` as a fallback for browsers lacking
  `BarcodeDetector` (notably some iOS Safari versions) — revisit if
  real-device testing shows camera scanning is important there.

## PRD-19 — QR generation

### D-19.1 Payload format `v1:<code>:<keyB64>`
- **Decision:** compact versioned delimited string; parser splits on the
  first two colons only, so the base64 key tail stays intact.
- **Why:** base64 alphabet never contains `:`, so the format is
  unambiguous and lossless; smaller than JSON in the QR.
- **Alternatives:** JSON payload (more self-describing, larger QR).

### D-19.2 QR library `qrcode@1.5.4`
- **Decision:** `qrcode` (MIT), generation-only.
- **Owner input given:** picked `qrcode` over `qr-code-styling`.
- **Alternatives:** `qr-code-styling` (logo/dot styling we don't need).

## Solid 2 migration (redesign step 1)

### D-S2.1 Same stack as the sibling project
- **Decision:** Solid 2 + `@solidjs/router` 2 on plain Vite 8 with
  `@solidjs/vite-plugin`; prerender `/`, `/privacy`, `/terms`, `/app`.
  SolidStart/Vinxi dropped (no Solid 2 support).
- **Owner input given:** asked for the same setup.

### D-S2.2 `createFetched` instead of async memos
- **Decision:** a tiny signal + effect helper replaces `createResource`
  for optional lookups (names, status). Never suspends.
- **Why:** an async memo would suspend into the shell's `<Loading>` and
  blank the whole screen on every refetch.
- **Alternatives:** async memos with local `<Loading>` boundaries.

### D-S2.3 404 page is the `/app` shell
- **Decision:** post-build copies the prerendered `/app` HTML to
  `404.html`; the router renders the app for unknown paths; the Worker
  uses `404-page` handling.
- **Why:** Solid 2 hydrates the markup it gets; the home page as 404
  would mismatch the app route.

### D-S2.4 Same-page hash links get `aria-current`
- **Decision:** accepted. The router marks `#how` on `/` as current
  (same path). Harmless; revisit in the landing redesign.

### D-BR.1 Brand chosen by the agent (owner gave free hand)
- **Decision:** blush milk + garnet ink, worlds rose / saffron / teal, Mona Sans as
  the only family, tagline "Say the small things." The mark itself was
  chosen by the owner (hug heart, §14c). Full file: `cook/BRAND.md`.
- **Why:** keeps the name, mirror motif and three worlds; leaves the
  sand palette and the counters and eyebrows the slop ban forbids.
- **Alternatives:** Bricolage + Figtree + Fraunces (rejected by review
  as the stock generated-design trio); Gabarito or Schibsted display.

### D-BR.2 Coral never as text
- **Decision:** coral is shapes only; text in colour uses world inks.
- **Why:** every coral ink that passes 4.5:1 is indistinguishable from
  rose ink (1.1:1 apart).

### D-BR.3 No image references
- **Decision:** cook runs without generated reference images; the bar
  is the brand file plus absolute critic scores.
- **Why:** the image model returned a credential error.

### D-BR.4 Accent split into primary and emphasis
- **Decision:** `--color-accent` is the primary fill only (garnet pill;
  near-white at night). Text and line emphasis (links, current nav
  item, dashed drafts, today ring, ticket edge fallback) use a new
  `--color-link` (rose ink). Warning callouts use the saffron tone.
  Form controls get their own border token at 3:1 or more.
- **Why:** after the brand swap the accent equalled body ink, so links
  lost emphasis and night borders turned harsh white (step 3a review).

### D-BR.5 Reskin before relayout
- **Decision:** step 3a swaps tokens, font and icons app-wide with
  layouts unchanged; uppercase tracked labels and the page glow go now.
  Gradients inside app cards wait for the step 4 screen redesign.
- **Why:** one small, reviewable diff that already looks like the
  brand; card visuals get redesigned anyway.

### D-BR.6 Landing: coral only in the closer
- **Decision:** the hero shows the hug-heart mark in its own colours;
  coral appears once, as the big closing slip. Three critics asked for
  coral above the fold; declined.
- **Why:** a coral crop of the mark tested weaker than the full-colour
  mark (it stopped reading as a heart), and holding coral back makes the
  closing call to action the payoff.

### D-BR.7 Landing details
- **Decision:** slips get one irregular torn bottom edge (not
  scallops, which read as stamps); example hearts are filled only (an
  empty outline reads as a rating); the privacy band shows a large
  veiled slip labelled "Hidden until you tap." beside three honest
  promises (only note text is encrypted; no accounts yet). The theme
  toggle is an icon whose label names the theme and the next one.
- **Why:** critic rounds r01-r04 (68-86).

### D-BR.8 No source link in the footer
- **Decision:** the footer says "Free and open source, AGPL-3.0" with
  no repository link. Owner confirmed: no link.
- **Why:** the owner is the copyright holder; the AGPL source offer
  binds people running modified copies of others' code. Revisit if
  outside contributions are merged.

### D-BR.9 Interim legal pages
- **Decision:** privacy and terms show a short "In short" summary and
  say the full texts come before public launch. Privacy lists only
  facts from DESIGN §12 (note text E2E encrypted, locked key copy with
  a recovery password, everything else plaintext, no email, Frankfurt).
  Terms: beta, free during the beta, be kind. No contact address yet.
- **Why:** the pages were bare placeholders; real legal text and the
  controller contact are owner work (§11d, §12d).

### D-BR.10 Earned history, readability floor
- **Decision:** garland after 3 heart days, jar after 5 partner notes,
  almanac after both gave on 7 different days (owner picked the
  thresholds); the almanac teaser shows no count. Smallest text token
  raised to 14px, so the two smallest sizes are now equal on purpose;
  app-bar buttons 44px.
- **Why:** owner: show history once there is a story to be proud of.
  An automated audit found 12-13px text and 40px targets on main screens.

### D-BR.11 Day-1 starter path
- **Decision:** three stops in the world colours and tab icons (send a
  heart, make a wish, say yes to the partner's wish); step 3 says
  "once <partner> makes one" until there is one. The next stop's ring
  breathes 3 times, then rests. Hide is permanent per pair.
- **Why:** teaches where things live on day 1 without a checklist
  feel. Critic 78; must-fixes (dead-end step 3, flash before load)
  applied.

### D-BR.12 Relationship kinds: where and how many
- **Decision:** kinds are picked on the invite screen (per pair), any
  mix of the three, at least one; either partner edits them in
  Settings; onboarding no longer asks. The invite carries the kinds to
  the pair on redeem. The client falls back to the old schema until
  the migration is live.
- **Why:** owner: "I might want a mix, so first choice should not
  limit choices later". The owner left "where" and "mix" open, so the
  recommended defaults were used.

### D-BR.13 Mobile space
- **Decision:** phones get one 16px gutter (page) and 16px card
  padding; the wish worlds no longer sit in a tinted, padded panel;
  section heads and claim rows lose the left colour bars; the empty
  "Coming up" calendar is hidden until something is planned; For
  partner shows its empty state only when there are no drafts either;
  stand-alone text buttons, badges and the price stepper meet 44px /
  14px.
- **Why:** walkthrough on a 390px phone: wish titles had 121px and
  wrapped to 4-7 lines. Cause: the landing's `.world` rule leaked into
  the app (now `lworld*`, guarded by a test). Titles now get 200px.

### D-BR.14 Friends look
- **Decision:** first kind decides; friends: star glyph (same box as the
  heart), teal heart colour, Give teal and For partner rose (swapped,
  so worlds stay distinct); My wishes stays saffron. A couple+friends
  mix gets a Hearts/Stars switch. Landing and onboarding keep hearts.
- **Why:** owner: the first choice guides colours, the exchanged symbol
  and wish ideas; a later change of status adapts the UI.

### D-BR.15 Prompt of the day
- **Decision:** client-side list per look (14 couple, 12 friends), hash
  of pair id + date so both partners see the same one; face-down card
  above the composer, flip on tap, one reroll (not remembered across
  reloads). No server table yet (`IDEAS.md` keeps it as an option).
- **Why:** owner asked for flipping cards as motion; zero schema cost;
  a shared prompt gives the pair something in common.

## PRD-58 — App loading screen

### D-58.1 Look remembered for the loader
- **Decision:** the device stores the pair's last look; the head script
  applies it only when a pair is active, so the loader is teal for a
  friends pair from the first frame. Cleared by Reset account.
- **Why:** owner saw a rose flash before the friends colours loaded.

### D-58.2 Gitleaks CLI in CI
- **Decision:** CI runs the pinned gitleaks binary (version and
  checksum shared with the installer) instead of the gitleaks Action.
- **Why:** the Action failed a push with a spurious "missing license";
  the CLI has no license check and drops a Node 20 action.
