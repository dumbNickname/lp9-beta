# WORKLOG

Log of autonomous work sessions: owner brief, findings, decisions, what
to look at. Product rules live in `DESIGN.md`; open agent choices in
`no-human-decisions.md`.

## Session: accounts and devices (PRD-59..62)

**Brief:** replace the per-pair recovery password with kept accounts
(Google or email code); pairs and note keys follow the person. Build
one PRD at a time, test, and get independent code and security reviews.
- **Planned (owner grilled):** four PRDs: sign-in, passkey key vault,
  own-device / partner approval with a 4-icon code match, retire the
  recovery password + devices list. DESIGN §3/§10/§12b amended.
- **PRD-59 built:** sign-in panel, Account card, onboarding entry,
  return notices, per-device sign out, device user marker.
- **Reviews found:** sign out was global (now local scope); another
  user's session via the auth listener skipped the wipe (now wipes and
  reloads); crafted error links raised notices (now need a started
  redirect); Google sign-in can create a new account (now said);
  privacy fact incomplete (rewritten); email abuse once custom SMTP
  is on (CAPTCHA step in the guide).
- **Look at:** Google + email flows on a real phone once the dashboards
  are set up.
- **PRD-60 built:** passkey vault (PRF), cards on home / Settings /
  locked notes, sync on load, focus, pairing and recovery restore;
  migration 0020. Chromium virtual authenticator: PRF create/get,
  exclude and no-PRF paths pass.
- **Reviews found:** overlapping syncs could drop the note refresh and
  a user switch mid-sync could write old keys (now checked before each
  write); two first set-ups could split the vault (now a lock plus
  "vault exists"); signed-in users lost the recovery prompt with no
  replacement (kept until vault ready); Settings hid the success line;
  no unlock next to locked notes; upgrade did not sync; empty passkey
  list opened an open prompt; archived pairs accepted wraps; label
  control chars. Accepted: session-thief lockout until PRD-62.
- **Look at:** passkey set-up and unlock on iPhone Safari, Android
  Chrome and desktop Chrome with a signed-in beta account; a synced
  passkey on a second device (CDP can't copy PRF secrets).
- **PRD-61 built:** unlock by approval. The new device asks "my other
  device" or the partner; the approver taps "Show pictures", both
  screens show 4 named icons, "They match" seals the keys end to end.
  Migration 0021, push kind `unlock_help`.
- **Reviews found:** the first code (request id + device key) could be
  ground out offline by whoever writes rows, and the answer wasn't tied
  to the approver (now commit-then-reveal over both keys); a session
  thief could plant their own pair key via a note written as the user
  (keys now must open a partner-written note); unlimited
  create/finish loops and pushes (now rate limit and push throttle);
  answer raced create (advisory lock); ex-partners could read rows
  (active pairs only); look-alike labels (ASCII whitelist). Code:
  network errors discarded good answers, overlapping checks, approver
  cards remounting each refresh, stale refreshes, partner "several"
  lock they couldn't clear (now per scope).
- **Second security review:** the approver now pins the commitment
  it saw before posting its key, and the code binds requester and
  scope; the server helper refuses a vanished row; the partner push
  goes after the insert; a device no longer lists its own pair request.
- **Learned:** a short matching code only helps if neither side (nor
  the server) can choose its key after seeing the other's, and both
  sides pin what they saw before committing; it must also cover what
  is being asked for (who, which scope); "verified by
  opening a note" must name whose note. Solid 2: `onCleanup` inside
  `onSettled` throws; return the cleanup instead.
- **PRD-62 step 1:** recovery password removed everywhere (prompt,
  Settings row, restore, copy, crypto, data calls, markers dropped on
  load; migration 0022 drops the RPC and columns). Anonymous users get
  a "Keep this on any device" card on Give. Devices list next.
- **Real-device walk (PRD-60 + PRD-61), beta, signed in:** see the
  owner checklist given in chat on 2026-12-08; record results here.

## Session: production DNS (PRD-57 Part E)

**Brief:** point `endeary.com` at GitHub Pages via the `ovhcloud` CLI,
back up the old zone and log every step outside the repo; `.pl` to
redirect to `.com`.
- **Done:** apex A/AAAA to GitHub Pages, `www` CNAME to the Pages host,
  old OVH hosting records and markers removed; mail records kept;
  checked on the OVH nameserver and a public resolver.
- **Found:** the CLI API key could create records but not delete them,
  so deletes were done by hand in the OVH Manager. The free OVH hosting
  bundled with the domain refuses to detach `endeary.com` and takes only
  one domain, so it cannot serve a `.pl` redirect.
- **Decided (owner):** `endeary.pl` stays parked; GitHub Pages redirect
  plan written in `IDEAS.md`. Docs now use the `origin` remote.
- **Then:** owner finished F-H; production live on `endeary.com` with
  HTTPS enforced, prod Supabase migrated, `notify` deployed. CI moved
  to Node 24.
- **PRD-58 loading screen** (owner picks: beating mark for everyone,
  dashboard skeleton for paired devices, no text, heartbeat). Checked
  in a local browser at 360/1280, both themes, reduced motion.
  Owner saw rose flash on a friends pair: the last look is now stored
  per device and set by the head script.
- **Prod stuck on loading:** anonymous sign-ins were off in the prod
  Supabase project (422 `anonymous_provider_disabled`); owner enabled
  them. Setup guide's first-release check now names the symptom.
- **Prod two-user E2E passed** (onboard, invite link, join, 2 hearts
  with a note arrive, balance shows).
- **CI:** the gitleaks Action failed with a spurious "missing license";
  replaced by the pinned CLI with checksum. Local hook has no scanner
  on ARM (installer is x86_64 only); scan by hand before pushing.
- **Released** `master` to `release`: loader, friends look and Node 24
  CI on `endeary.com`.
- **Owner:** keep-alive log in Cloudflare; heartbeat feel and skeleton
  contrast on a real phone.

## Session: design + UX pass

**Brief:** fix the looping invite-link experience; review privacy mode;
stronger visuals with less text, mobile first; a "how it works" guide;
pick a gadget. Push each task and verify live.

**Owner answers:** push per task; tasteful motion OK; privacy mode off
by default, one quick toggle, tap a hidden item to reveal or turn off;
agent picks the gadget; mobile header = two rows with a wallet strip.

### Invite link
- **Found:** a new user opening a link went through onboarding and then
  landed on the generic pairing screen with the invite gone. Every
  refresh briefly showed "Loading", which unmounted the screen, and the
  link had already been stripped from the URL. The same bug wiped
  half-typed notes on tab focus. Links opened by an already-paired user
  were ignored, and nobody got a clear "you're paired" moment.
- **Done:** the invite is held in memory from app start until join or
  cancel; loading only gates the first load; onboarding shows "Alice
  is waiting for you" and pairs in one tap; already-paired users land
  in the new-pair flow; both phones get a full-screen paired moment.

### Inviter's comments locked after pairing
- **Found:** the inviter sends the link from a chat app, so the app tab
  is in the background and its pairing poll is frozen. On return a
  refresh finds the new pair first and the key never moves to it, so
  the composer asked for a recovery password that didn't exist.
- **Done:** any refresh that finds the new pair adopts the waiting key
  (only for a pair this user created as inviter, after the invite, with
  no key yet) and shows the paired moment.

### Privacy mode
- **Found:** three toggles; on at every launch, so each open hid
  everything; the hidden-wish row offered a permanent "Unmark".
- **Done:** off by default, remembered per device; one eye in the app
  bar; veiled items ask "show this one / turn off / keep hidden";
  one-time hint under the eye once notes exist (`DESIGN.md` §15c).

### Visuals
- Onboarding: floating hearts, one big name field, relationship chips.
- Pairing: Invite/Join as two big tiles, native "Send link", a broken-
  link visual for a dead invite with "invite them instead".
- Recovery prompt: two icon facts; the full honest text folded away.
- Give: icon tabs, "Send 3 hearts" button with a heart burst,
  illustrated empty states.
- How it works: four colour-coded cards with tiny mock-ups and "take me
  there", in the more menu above Settings.
- Gadget: memory jar. Partner notes drop in as hearts; tap for a random
  past note. Shows fullness, never a count.
- Mobile app bar: two rows. The pair name gets the full width (home
  moved to the menu); the balance is a full-width wallet strip whose
  heart pulses when hearts arrive. Desktop unchanged.

### Caught by browser tests
- The privacy hint covered the more menu, Back and the heart picker;
  it now sits in the page flow and shows only on Give.
- A type error passed unit tests and failed CI; typecheck now runs
  before every push.

### For the owner to look at
- The paired moment on both phones; onboarding via a link.
- Heart burst on send; balance pulse when hearts arrive.
- The memory jar; the How it works page.
- Eye + tap-to-reveal; the mobile header with a long partner name.
- All of the above in dark theme.

### Left for later
- QA pass on these changes; stylesheet dedupe.

## Session: used invite links, push check

**Brief:** reopening a used invite link should land in the app; check
the owner's push setup; confirm the PRD-54 fix.

- Used invite + already paired -> back to the pair (DESIGN §4
  amendment). Live E2E first still showed the error: RPC errors are
  plain objects, so the "already used" text was never read. Fixed with
  a shared data-layer helper; regression test with the real error shape.
- A claims test had a hard-coded date that went stale; now relative.
- Push: server side verified live (trigger -> `notify` -> push sent).
  Web build lacked the public key: the repo secret was named
  `VAPID_PUBLIC_KEY`, the workflow read `VITE_VAPID_PUBLIC_KEY`. The
  workflow now accepts either; owner guide updated.
- PRD-54 re-probed live: relationship UPDATE (archive, member swap,
  blob overwrite) changes 0 rows; outsider reads 0 rows; helpers denied.
- Working title `lp9` now shown everywhere (README, app header, page
  titles, home-screen name via manifest); owner found "APP_NAME" looked
  like a broken template.

## Session: iOS install + camera

- Install hint no longer names Safari: Chrome/Edge on iOS 16.4+ also
  add to home screen via Share.
- Owner: camera failed in the installed iOS app (worked in browser).
  The scanner starts the camera without a tap and had no retry. Now a
  failed start shows "Allow camera" (retry from a tap) plus, on iOS,
  where to re-enable it (Settings -> Apps -> Safari -> Camera). Owner
  to verify on device.

## Session: architecture + security review loops

**Brief:** review the code for architecture/UX debt and security gaps,
fix in loops, then merge, deploy migrations and run E2E.

- **Code:** stores drop stale responses by request sequence (not just
  pair id) and reset error/loading flags; one focus-refresh helper; all
  browser storage through one wrapper; Reset account wipes keys listed
  by their owning modules; pairing poll can't overlap; "invite already
  used" detected by error code; pure claim/date/relationship helpers;
  icons in one module; heart-note timer only inside the edit window;
  dead CSS duplicates removed.
- **Security (PRD-55):** RPCs signed-in only; no direct invite inserts;
  profile writes limited to name/locale/theme; push endpoints limited
  to real push services, 10 devices per user.
- Push can't be E2E-tested headless (Chromium refuses the subscription);
  owner tests on devices.

## Session: either partner marks done

**Brief:** the wisher should also be able to finish a claim; trust is
key. Asked whether there is history of completed items.

- **Owner answers:** either side marks done; copy "We did it" / "Done";
  history stays as is (Past claims / Given before, last 20 each).
- **Done (PRD-56):** `deliver_claim` open to both members, records
  `delivered_by`, push goes to the other partner.
- **Owner look:** accepted claim on the wisher's side now has "We did
  it"; Details show who marked it. Live-verified: API smoke (pending,
  outsider and double tap rejected) + browser E2E (claimer taps, Past
  claims shows Done, "Marked done by You").

## Session: push not arriving

**Brief:** owner ran the push setup, notifications still do not arrive;
review code (headless browsers cannot test push).

- **Found live:** `notify` deployed (401 without secret), VAPID public
  key in the bundle. Wiring correct end to end.
- **Bug:** the hearts trigger stamped the 20 h throttle before knowing
  a push could go out (no device yet / Vault not set), silencing the
  next real heart. Regression test added.
- **Invisible failures:** `notify` swallowed push-service errors and
  answered `sent: 0`. Now logs them and returns `devices` + `failed`.
- **Done:** own Notifications card in Settings (ask button, per-browser
  unblock steps, Check again, refresh on focus); `?debug=true` Send
  test (own devices, max 1 per 30 s) showing the function's answer;
  re-subscribe when the VAPID key changed; verification guide in
  `docs/push-setup.md`.
- **Owner to do:** open `app?debug=true#settings` on the phone, Send
  test, read the answer against the table in `docs/push-setup.md`.
- **Owner test:** Send test answered `sent:1` but nothing showed. Added
  debug device diagnostics: service worker reports back to the page
  when a push arrives (shown / failed / never arrived), a Local test
  notification without the server, and permission / worker / push
  service info. Table in `docs/push-setup.md`.
- **Result:** with the diagnostics the owner saw permission granted,
  worker active, FCM endpoint, `sent:1`, and "received and showed it".
  The app chain works end to end; the owner had Do Not Disturb on.
  Pending: re-test with DND off.
- **Known flake:** the dashboard tabs test times out (5 s) in the full
  suite on this machine, also without these changes; passes alone.

## Session: push review, hearts uncapped

**Brief:** push still not visible; review as Supabase/web-platform
expert; then drop the 20 h hearts cap.

- **Review:** chain correct live (SW served, VAPID key in bundle,
  `notify` deployed). Desktop Chrome: Send test `sent:1`, Local
  test (no server) also invisible -> OS notification settings for
  Chrome. Permission prompt only appears on Turn on (opt-in by design).
- **Done:** hearts push on every heart (migration 0015, DESIGN §8a
  amended 2026-10-16), copy and docs updated, test adjusted.
- **Proposed, not built:** `urgency: high`, in-flow Turn on card,
  `pushsubscriptionchange` handling + re-save on app start.

## Session: name and domains

**Brief:** owner checked domains; asked for honest advice and help
buying.

- **Done:** availability checks across TLDs; owner picked **Endeary**
  and `endeary.com` + `endeary.pl` were registered.
- **Docs:** naming exploration removed from `DESIGN.md` §14 (name,
  principle, mirror motif kept); domain and trademark discussion
  dropped; beta keeps `lp9`.
- **Production plan (grilled):** one repo; beta on a Cloudflare Worker
  (`workers.dev`), prod `release` branch -> GitHub Pages `endeary.com`
  with DNS at OVH and a second Supabase project; daily keep-alive cron
  on the Worker instead of Pro; names "Endeary" / "Endeary beta";
  prod `noindex` until launch; backups a later PRD. PRD-57.
- **To do:** PRD-57 setup steps.

## Session: push still invisible on desktop Chrome

**Brief:** a third-party push demo shows on the same Chrome;
ours (server and Local test) do not. App not installed.

- **Suspect:** fixed tags + `renotify: false`. A notification with a
  reused tag that still sits in the OS tray is replaced silently,
  so every later test or push looks like nothing happened.
- **Done:** service worker sets `renotify: true`; Local test uses a
  unique tag; debug adds Page test (`new Notification`), Clear held,
  and Chrome's held count. Regression tests added.
- **Owner to do:** after deploy, reload with `?debug=true`, Clear
  held, then Local test / Page test / Send test; report the lines.
- **Root cause (test device):** both "Google Chrome" entries in OS
  Notifications were off; Chrome reports shown, the OS drops them. No
  app bug. Added debug Sticky test (`requireInteraction`). Pending:
  owner turns both on, re-tests; then phone.
- **Ask:** "native integration" like the demo site's address-bar
  bell. That bell only appears while a site requests permission (state
  "default", or Chrome warning that the OS blocks it); ours is already
  granted, and Turn off/on cannot reset permission, so it never shows.
  Owner chose: one-tap ask on the paired moment (no ask on load).

## Session: production environment built (PRD-57)

**Brief:** build the production plan; on-demand beta deploy script like
other Cloudflare Worker apps; step-by-step setup guide; review all docs.

- **Done:** beta Worker (`cloudflare/`, static assets + daily keep-alive
  cron for both projects), `pnpm deploy:beta` (exported vars, then
  `.env.beta`, then `.env`), CI split (master -> Worker, release ->
  Pages, `PROD_*` secrets in environment `production`), per-build name,
  `noindex` + `robots.txt`. Owner guide `docs/production-setup.md`.
- **Owner answer:** beta deploys both from CI on push and by hand.
- **Note:** until the Cloudflare secrets exist, pushes to `master` build
  beta but do not deploy it; the old github.io beta keeps its last
  deploy.
- **Docs reviewed:** root/child AGENTS, DESIGN §11b/§14/§16e/§16f/tech
  stack, README, supabase README, push docs, NEXT_SESSION, PROGRESS.
- **To do:** `docs/production-setup.md` Parts A-H.

## Session: Supabase explicit table grants

**Brief:** Supabase email: from 2026-10-30 new `public` tables get no
automatic Data API grants (also new projects, previews, `db reset`).
Align the code.

- **Found:** no migration wrote table grants; every table relied on the
  old auto-grant. The new prod project (and every preview) would have
  come up with all tables unreachable: app broken. Live beta probe:
  `anon` held full grants (incl. TRUNCATE) on every table, RLS the only
  barrier.
- **Owner answer:** least privilege, not the email's broad template.
- **Done:** migration 0016: default privileges revoke all on future
  tables/sequences; per table revoke all, then `authenticated` SELECT
  where a select policy exists + profile column UPDATE, `service_role`
  full DML, `anon` nothing; `push_state` service-role only. Checked in
  PGlite (exact ACLs, new table gets none). Static test guards every
  table. DESIGN §13c amended; supabase AGENTS/README rule.
- **Owner to look at:** after deploy, beta app still loads hearts,
  wishes, profile edit, push subscribe; keep-alive still logs ok (42501).
- **Verified live (beta):** anon 42501 on all tables; two-user API
  smoke (pair, hearts, wish submit/approve/claim, profile name edit,
  co-member name) ok; direct table writes and other profile columns
  denied; `push_state` closed to users.

## Session: security audit of the database

**Brief:** review the grants change and audit what users can reach.

- **Method:** read every migration and the `notify` function; live
  probes on beta as anon, as a paired user, and as an outsider (a third
  user) against every table and RPC; GraphQL, storage, schema listing.
- **Found:** outsiders and anon blocked everywhere; helpers closed.
  Two gaps: `set_recovery_password` accepted any value (MEDIUM), and the
  0011 per-schema function default never removed PUBLIC (reproduced in
  PGlite; the per-function revokes still covered every function).
- **Owner answer:** fix both; park "undo after spend" in `IDEAS.md`.
- **Done:** migration 0017 (recovery parameter checks, global function
  default), static tests, REVIEW/AGENTS updated.

## Session: production setup with owner (PRD-57)

- Beta deployed by hand, live at
  `endeary-beta.impalatab.workers.dev`; two-user E2E (pair, hearts,
  note read) passed. Cloudflare secrets in GitHub Actions; CI job
  `beta` now deploys on push (first run failed on a wrong account id).
- Public-repo pass: personal and account details removed from docs;
  public-repo rule added to root AGENTS.
- Removed accidentally committed `wrangler dev` temp files; `.wrangler/`
  ignored.
- Branch `release` created from `master` (Supabase needs it to exist
  before connecting). Prod project connected. Setup guide: added that
  step, OVH redirection cleanup, GitHub domain verification, Pages
  source check.
- Setup guide reworked with what the live run taught: first beta deploy
  by hand before CI, account id format, Actions secrets vs environment
  secrets, re-run after changing a secret, why anonymous sign-ins are
  required, `release` before the Supabase connect, DNS moved earlier.

## Session: redesign step 1, Solid 2 migration

- Brief: redesign with the Cook loop and Modern Web Guidance (skills
  installed project-locally, gitignored); first migrate to Solid 2 like
  the sibling project. Work on `master`, push per step to beta.
- Done: Solid 2.0.3, router 2, Vite 8 + `@solidjs/vite-plugin`,
  prerender crawler; new document/router/app shell; all components
  converted (effects, lifecycle, class arrays, plain anchors);
  `createFetched` helper; build output `dist/client`; post-build,
  Worker, CI and service worker cache path updated.
- Findings: Solid 2 batches writes, so tests flush after events and
  direct writes; store resets during Dashboard mount need `ownedWrite`;
  the invite capture keeps a plain mirror because two captures run in
  one tick.
- Independent review: no blockers. Fixed: same-tick confirm sheets
  (plain mirror), `createFetched` dedupes equal sources and ignores
  results after disposal, dashboard refetch keyed by pair id, no
  one-frame Onboarding flash after sign-in, unknown paths render the
  app without the site header (matches the 404 shell), SW precaches
  `app/`, exact dependency pins, sub-path nav test restored.
- Beta deep links now return HTTP 404 with the app shell, like Pages.
- Checks: typecheck, lint, 533 tests, build, local two-user E2E
  (pairing, hearts, tabs, deep link, unknown path).
- Manual look: none beyond the usual click-through on beta.

## Session: redesign step 2, brand strategy

- Done: `cook/BRAND.md` (idea, voice, quote-heart mark, palette with
  measured contrast, one-family type on Mona Sans, privacy-mode look,
  "pass and reflect" motion), `cook/BRIEF.md`, `cook/SHOTS.md`,
  `cook/ROUNDS.md`, `cook/mark.svg`; `DESIGN.md` §14c amended.
- Findings: the image model returned a credential error, so there are
  no generated reference images; the bar is the brand file plus
  absolute critic scores. Screenshots can be read, so cook stills work.
- Independent review: three rounds (66, 74, then 86 with no musts). Fixed: stock font trio
  dropped, vivid tones and coral never text, mirror without "owed
  back", fatter mark with a visible coral lens and shared point, no
  burst or number ticker, stickers and slips instead of stamps and
  tickets, veiled slip and sticker back replace emoji.
- Manual look: the mark and palette on a real phone (blush canvas must
  not read as beige).
- Mark iteration with owner: faces in the lens, a hug notch and warm
  lens colours were tried; fresh judges scored them 48-74 (Janus/vase
  faces, slit and drop readings, Mastercard and Tinder echoes). Owner
  chose the simple form: true-circle lobes, plain teal lens with a
  round bottom above the seam, golden saffron `#F4B000` (judge 83,
  "ship"). Saffron vivid changes app-wide; inks unchanged.
- Manual look: the 16px favicon on a real tab strip (saffron half).

## Session: redesign step 3a, tokens, font, icons

- Done: brand tokens (blush milk, garnet ink, worlds rose / golden
  saffron / teal, garnet night), Mona Sans self-hosted (width axis,
  normal + italic, latin preloaded), display type wide and heavy, app
  icons and favicon from the hug-heart mark on a garnet tile.
- Independent review: 72; fixed all musts and shoulds (accent split
  into primary and emphasis, muted disabled buttons instead of
  opacity, no uppercase labels, no page glow, input borders at 3:1,
  tabular figures, larger maskable mark, italic preload).
- Checks: typecheck, lint, 533 tests, build, local two-user E2E.
- Manual look: the favicon on a real tab strip; the installed icon on
  a phone home screen.

## Session: redesign step 3b, landing

- Done: new landing (hero slips crossing the hug heart, three world
  fields with scroll-in, night privacy band with a veiled slip, coral
  closing slip), site header with brand link and icon theme toggle,
  site footer, public-site styles in their own stylesheet.
- Cook rounds r01-r04 with two fresh critics each (68/78, 74/84,
  74/86, 77/82); fixes and declines in `cook/ROUNDS.md` and D-BR.6-8.
- Finding: the session provider signs every public-page visitor in
  anonymously; repeated test runs hit the auth rate limit
  (`REVIEW.md` 16).
- Checks: typecheck, lint, 535 tests, build.
- Manual look: slip swap on load and world scroll-in on a real phone;
  the torn edge on older Safari.

## Session: anonymous sign-in only in the app

- Done: public pages no longer create anonymous users; the session
  starts on the first app view (also after client navigation).
  Regression test added; browser check: 0 sign-ups across landing,
  privacy, terms, then 1 on `/app`.
- Owner direction logged in `IDEAS.md` (anonymous users are
  temporary; expiry and reconnect to design). Footer source link: no.

## Session: redesign step 3c, legal pages

- Done: privacy and terms on one legal layout with a short factual
  summary; full texts stay owner work (D-BR.9).
- Review 80; all musts fixed (claims made literally true to §12).
- Manual look: owner reads both summaries for tone and truth.

## Session: redesign step 4a, earned history and readability

- Done: select chevron inside the box (owner report), history widgets
  appear only once earned (D-BR.10), readability floor (14px text, 44px
  targets), onboarding headline matches the landing.
- Found: almanac season dots never filled on any device (CSS
  specificity); fixed with a regression test.
- E2E now seeds backdated hearts to reach the history states and runs
  a readability audit per screen.
- Next: 4b day-1 starter path, 4c prompt of the day, 4d heart send
  moment, 4e wish stickers (owner picked all four).
- 4b: day-1 starter path on Give (D-BR.11). Stores now expose a
  first-load flag so first-run UI does not flash for existing pairs.
- Manual look: the path on a real phone on day 1; the breathing ring.

## Session: mobile walkthrough, space, relationship kinds

- Brief: two phones (390px), one invites the other, whole flow (hearts,
  ideas, custom wish, yes, claim, plan, done, settings); fix what looks
  off; let pairs pick a mix of relationship kinds.
- Found: the landing stylesheet's `.world` rule padded and tinted the
  app's wish worlds, so cards were three gutters deep and titles got
  121px; ticket stub looked broken; section heads squeezed by the
  button; an empty calendar took half a screen; For partner said "no
  wishes yet" next to drafts; many 22px text buttons; 10-11px badges.
- Fixed all of the above (D-BR.13); titles now 200px wide.
- Kinds (D-BR.12, DESIGN §6c amendment): migration 0018 adds a kinds
  list to pairs and invites, an RPC to change them, and a two-argument
  invite RPC; picker on the invite screen and in Settings.
- E2E helpers now live in the gitignored `e2e-local/` (walk, audit,
  probe, build/check scripts).
- Manual look: invite screen picker and Settings > Pairs on a phone;
  the wish lists on a narrow phone.
- Critic round: 72/100. Fixed: Coming up row (title got 60px, now
  stacks), claim cards (lead-in as eyebrow, bold title), section heads
  wrap the button under long titles, starter step copy shorter, tab
  badge clear of the icon, gap under the app bar; migration 0019 closes
  a null-archetype hole in the new invite RPC.
- Live beta: kinds mix reaches the pair (migration applied), 0 errors.

## Session: look by relationship kind

- Owner: the first kind guides colours, the exchanged symbol and wish
  ideas; changing kinds later adapts the UI. Built (D-BR.14): friends
  give stars on teal, couples hearts; mix switch; all app copy through
  one unit helper. E2E runs a friends pair (`KIND=friends`).
- Found in E2E: the server stores kinds sorted, so a mix with Close
  friends turned into stars; the client now leads with the archetype
  (first pick). Regression test added. Partner notes and claims lost
  their left bars (tint / dashed border instead).
- Manual look: a friends pair on a phone (balance, composer, tabs).

## Session: prompt of the day (4c)

- Flip card on Give (D-BR.15); tone by look; E2E opens it and shoots
  the front (`give-prompt`). 0 errors, 0 contrast/target issues.
- Manual look: the flip on a phone (motion feel), and with reduced
  motion on.
- Critic 74/100. Fixed: closed card is a slim strip (front no longer
  sets its height); turning it over fills the note placeholder (no
  extra "Write to" button); friends look recolours links and focus
  rings teal; starter step 3 caption "waiting". Kept: Send looks
  disabled until an amount is picked (it is disabled).

## Sign-in setup and launch indexing switch

- Owner set up Google sign-in (one Google project, beta + prod clients;
  published) and email codes on beta. Prod email templates are locked
  until custom SMTP (EU sender next). Search Console verified.
- Post-build gained a launch switch: `INDEX_SITE_URL` opens the public
  pages to indexing with a sitemap; unset keeps disallow-all (default,
  D-57.8). Unit test runs the script on a fixture.
