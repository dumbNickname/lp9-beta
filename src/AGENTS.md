# src/AGENTS.md

## Purpose

The web app: public pages (statically generated) and the `/app` single-
page shell where pairs give hearts, wish and claim.

## Ownership

- Owns application code, styles and static assets of the app.
- Build/test/lint config is owned by the root contract.

## Local Contracts

**Platform**
- Product name comes from one constant, set per build (§14a); never
  hard-code it.
- Base path: builds now use `/`, but the router still takes the base
  path and `<base href>` is set, so history URLs must always be absolute
  (path + query + hash). A bare `#x` drops `/app`.
- Pages are `noindex` until launch (PRD-57, D-57.8).
- `/app` deep links rely on the 404 → shell fallback; keep it client-
  routed.
- Supabase client is created lazily (prerender has no `VITE_*` env).
  The anonymous session starts only when the app is shown; public
  pages never create a user.
  All database calls live in the data layer; stores hold signals,
  refresh on focus, and ignore stale responses after a pair switch.
- Browser storage access is always wrapped (private mode, SSR).
- Solid 2: no `<A>` (plain anchors with the base; the router sets
  `aria-current`/`data-active`). Optional fetches use the small
  `createFetched` helper, never async memos, so nothing suspends the
  shell. Module-level stores reset during mount are `ownedWrite`.
  Never put JSX at module level (breaks prerender).

**Look and feel**
- Brand lives in `cook/BRAND.md`: blush milk canvas, garnet ink, dark
  theme "garnet night" (not grey). Colours only via semantic tokens;
  text ≥ 4.5:1 in both themes. Vivid world tones and brand coral are
  shapes only, never text.
- One family, Mona Sans (self-hosted, width axis: wide display,
  normal UI, italic notes). SVG hearts and line icons, no emoji glyphs
  in UI (wish emoji are user content).
- Three colour-coded worlds: Give (rose), My wishes (golden saffron),
  For partner (teal). World styles inherit the world colour.
- Mark and app icons: `public/icons/` (from `cook/mark.svg`); PNGs are
  rendered from the SVGs in a headless browser.
- In-page mark and wordmark come from one component (no SVG ids, so it
  can repeat); fills via the fixed mark tokens.
- Public pages share a site header (brand link home, App/Privacy/Terms,
  icon theme toggle) and a site footer; `/app` has its own app bar and
  neither. Phones hide Privacy/Terms in the header (they stay in the
  footer). Public-site styles live in their own stylesheet after the
  global one, and must not reuse app class names (a test guards it;
  landing worlds are `lworld*`). Privacy and terms share one legal layout: interim "In
  short" facts that must stay literally true to DESIGN §12, until the
  full texts land.
- Landing motion is "pass and reflect": hero slips cross once on load;
  worlds slide in on scroll only where scroll timelines exist. Physical
  motion flips in RTL via a direction variable.
- Visual over text: one short line per idea; illustrated empty states.
- Tasteful motion is welcome (heart burst on send, paired moment, jar,
  balance pulse); all motion off under reduced-motion. No streaks,
  progress bars, scores or comparisons.
- CSS logical properties only (RTL-ready).

**Pairing**
- Invite link carries the encryption key in the URL fragment. The app
  reads it once on open, strips it from the URL and holds it in memory
  only (never storage) until join or cancel, so it survives onboarding.
- Joiner via link sees who invited them; one "Join <name>" tap pairs.
  An already-paired user opening an invite lands in the new-pair flow;
  if that invite is already used, they go straight back to their pair.
- The inviter's key is moved onto the new pair by whichever notices the
  pair first: the waiting-screen poll or any later refresh. Background
  tabs freeze the poll, so the refresh path is required.
- Both sides see a full-screen "paired" moment (with a one-tap
  notifications ask that opens the browser prompt). Permission is never
  requested on load. There is no recovery password (PRD-62): Give's top
  slot carries the keep-your-account card (anonymous) or the passkey
  and approval cards (signed in); locked notes link there.
- Relationship kinds (§6c): picked on the invite screen (any mix, at
  least one, remembered per device for the next invite), edited by
  either partner in Settings > Pairs; the first pick is the archetype
  and sets the look (hearts, or stars on teal for friends) through one
  look module: copy says `unit()`/`units()`, never a literal "hearts",
  and the heart icon draws a star in the friends look.
  Data calls fall back to the pre-0018 schema.
- Prompt of the day lives in one prompts module (lists per look, picked
  by pair id + date); the Give card only flips and hands it on.

**Shell stability**
- Loading gates apply to the first load only; later refreshes update
  in place. The dashboard remounts only when the pair id changes.
  Otherwise refreshes wipe drafts, scroll and one-shot inputs.
- First load shows one loader across all gates, pure CSS so the static
  HTML is right: beating mark, or a dashboard skeleton when the head
  script flags a paired device (`data-returning`). No visible text.
  The look is remembered per device and applied by the same script, so
  a friends pair never flashes rose.

**Accounts** (PRD-59, §3)
- Anonymous first; signing in (Google or a typed email code, never a
  password or link) is optional. "Keep" links the current user; "I
  already have an account" switches to another (warn if this device's
  anonymous user has a pair; never merge). PKCE only.
- The device remembers its last user id; any other user's session
  (redirect return, code sign-in, another tab) wipes keys and local
  state, then reloads. Sign out is local scope and reuses that wipe.
- Sign-in entries hide while an invite key is held (a redirect drops
  it). Redirect results show once, in the page flow, and only for a
  redirect this device started.
- Google's logo keeps its brand colours (the one exception to tokens).
- Passkey vault (PRD-60, §12b): signed-in only. The vault store's
  sync runs on every pair refresh and user change;
  it pulls missing pair keys and pushes missing wraps, and stops before
  any write once a newer run or another user takes over. The vault key
  shares the keystore (slot per user) so the device wipe clears it.
  Pair keys arriving bump a tick that re-decrypts notes. PRF output and
  raw keys never leave the browser.
- Unlock by approval (PRD-61): commit, then reveal; the code covers
  requester, scope, both devices' keys and the nonce. The asking device
  pins the first approver key it sees and opens answers only with it;
  the approver pins the commitment, requester and scope it saw before
  posting its key, and seals by those, never by the current row. Every received
  key is checked before any write (own-device keys must open a
  partner-written note). Network errors leave a request as it is; only
  failed checks close it. The approver card sits above the tabs; the
  approver's key lives in memory only.

**Privacy mode** (§15c)
- Off by default, remembered per device. One eye switch in the app bar
  (mirrored in Settings). Veiled notes/private wishes are tappable:
  show this one / turn mode off / keep hidden. Anything showing note
  text must honour it.

**App shell**
- App bar: pair switcher, heart balance, eye, more menu. Mobile = two
  rows (pair name gets the width; balance is a full-width wallet strip);
  desktop = one row. Sticky elements offset by the measured bar height.
- More menu holds How it works (visual guide), Settings, Home.
- Give world includes the memory jar (partner notes, tap for a random
  one); the jar shows fullness, never a count.
- "Us" visuals (trial, owner reviews which stay): garland of the last
  14 days, almanac card (season dots, day clock, my words), shared
  milestone ribbon, wish stamp card, week warmth tint. Computed on the
  device from the decrypted feed; never split per partner (words show
  only my own notes and hide in private mode); day peeks honour private
  mode.
- History visuals are earned, never shown empty: garland after hearts
  on 3 different days, note jar after 5 readable partner notes, almanac
  once both gave on 7 different days (a quiet teaser before; never a
  progress count). Thresholds live in one place in the together lib.
- Day-1 "First steps" path tops Give until the three firsts are done
  (my heart, my wish, a yes to a partner wish) or it is hidden (per
  pair, cleared by reset). Shown only after the first feed and wish
  load, so long-time pairs never see it flash.
- Phones: one 16px gutter and 16px card padding; no tinted panels or
  left colour bars around lists; empty calendars stay hidden.
- Readability floor: no text under 14px (badges included), tap
  targets 44px (stand-alone text buttons too); selects draw their own chevron, keep the native picker.
- In-app confirm sheets only, never native dialogs.
- Layering: section heads < site header < tab bar < app bar/popovers <
  sheets < paired moment. Hints/coachmarks sit in the page flow and
  never cover controls.
- Every device-local storage key must also be cleared by Reset account.
- `?debug=true` reveals owner diagnostics (Settings → Notifications:
  test push, device report, worker/page/sticky test notifications, clear held). Never shown without it.

**Money rules**
- Balance is computed, never stored, and only your own is shown (§13b).

## Work Guidance

- No scoreboards (§5b). Non-comparing playful visuals are fine.
- Copy: warm, short, honest about anonymity and encryption (§3); no raw
  timestamps by default.
- Mobile first; check 360px and 1280px for overflow and layering.
- Desktop may pre-open forms; mobile keeps them collapsed.
- The stylesheet has duplicates; edit an existing rule before adding one.

## Verification

- Typecheck, lint and tests (root contract).
- UI changes: local static build + browser DOM audit, then re-run on
  the live site after deploy.

## Child DOX Index

- None.
