# Next session — resume here

> Short orientation for the orchestrator. Read first, then follow the
> read order at the bottom. History lives in git + PRD Dev notes, not here.

## Where we are

- **Built and live** (anonymous mode, single project, GH Pages + Supabase):
  - pairing (QR / invite link / confirm), E2E-encrypted notes; keys
    follow a signed-in user by passkey or approval (no recovery
    password since PRD-62);
  - hearts: composer, timeline, edit 24 h / undo 5 min, balance;
  - wishes (coupons): add / approve / gently decline / retire, starter
    ideas, per-device private flag;
  - claims (escrow): claim → yes (+ date/note) → done (either partner taps "We did it"); decline /
    withdraw / cancel refund, 14-day lazy auto-refund, reminders;
  - several pairs per account (switcher, `?rel=`);
  - app shell: app bar (home, pair switcher, balance pill, ⋯ menu),
    worlds Give / My wishes / For partner, ticket cards, Coming-up
    calendar, desktop 2 columns, settings page (`#settings`);
  - installable PWA (manifest, icons, theme-colour, offline shell SW);
  - web push (opt-in, content-free): server side live; web build has
    the public key; owner device test pending.
- Status per PRD: `PROGRESS.md`. Most PRDs from 28 on are `dev-done`
  (no separate QA pass yet); SQL PRDs 27/35/41 are merged + live-smoked.

- **Design/UX pass** (invite-link fix, privacy mode rework, visual
  onboarding/pairing, paired moment, heart burst, How it works guide,
  memory jar): decisions in `WORKLOG.md`; autonomous choices in
  `no-human-decisions.md` (D-UX.*). Owner should eyeball the list at
  the bottom of `WORKLOG.md`.

## Start here (in order)

- **Redesign in progress** (Cook loop): step 1 Solid 2 migration and
  step 2 brand strategy done (`cook/BRAND.md`, mark in `cook/mark.svg`,
  `DESIGN.md` §14c amendment). Step 3a (tokens, Mona Sans,
  icons) 3b (landing, site header/footer, `site.css`) and 3c (interim legal pages) done. 4a (earned history, readability) and 4b (starter path) done. Mobile space pass and relationship kinds (mix, picked on the invite, editable in Settings; migration 0018) done. Look by kind (stars on teal for friends) and 4c prompt of the day (flip card) done. Next: 4d send moment, 4e wish stickers, plus the open 3b shoulds in `cook/ROUNDS.md`; then
  app screens (step 4, includes the in-card gradients). Mark and palette now owner-approved (simple hug heart, teal
  lens, golden saffron `#F4B000`).

- **Migration 0016 (explicit table grants)** live on beta and
  smoke-verified via API; owner to click through the app once (incl.
  push subscribe). Reaches prod with the first `release` push.
  Security audit done (0017 live); findings in `REVIEW.md`.

0. **PRD-57 production** is live on `endeary.com` (HTTPS, prod Supabase
   migrated, `notify` deployed, two-user E2E passed). Left: keep-alive
   log check (owner, Cloudflare: `keepalive prod: ok`), then mark
   PRD-57 merged. Next PRD: weekly prod backup (D-57.11) before real
   users. PRD-58 loading screen is live on both sites; owner checks
   heartbeat feel and dark skeleton contrast on a phone.
0a. **Accounts and devices (PRD-59..62)**, owner decisions 2026-12-08
   (Google + email code, passkey vault, own-device / partner approval,
   recovery password removed). Build in order; status in `PROGRESS.md`.
   PRD-59 (sign-in), PRD-60 (passkey key vault, migration 0020) and
   PRD-61 (unlock by approval, migration 0021) are dev-done. PRD-62
   is in progress: the recovery password is gone (migration 0022);
   left: Settings "Your devices" (passkeys with Remove, signed-in
   sessions with Sign out; migrations from 0023). Then write a PRD for Google's own sign-in window so the
   consent screen shows our domain, not Supabase's (`IDEAS.md`, "Own
   domain on the Google sign-in screen", option 1).
1. **"Us" visuals trial:** owner reviews garland, almanac (season /
   clock / words), milestone ribbon, wish stamps, week warmth on the
   live site and picks which stay (D-UX.7–10). Remove the rest.
2. **Push: confirm visible on screen.** Whole chain verified on the
   a desktop test device (Chrome, FCM): Send test -> `sent:1`, but
   even the Local test (no server) stays invisible, so the OS hides
   Chrome notifications, or a reused tag silently replaced an old
   one in the tray (now `renotify: true`, unique local tags, Page test
   + Clear held + held count in debug). A third-party push demo shows on the
   same Chrome, app not installed. Root cause found: the OS had both
   Chrome notification entries off; enable
   and re-test, then test on the phone. Paired moment now has a
   one-tap notifications ask (owner choice). Hearts now push on every heart (no 20 h cap,
   migration 0015). Next: fix OS settings and re-test with
   a real heart from the partner; if visible, mark PRD-53 merged. Open
   proposals (not built): `urgency: high` in `notify` for idle Android,
   in-flow "Turn on" card, `pushsubscriptionchange` + re-save on app
   start. If still not visible,
   follow the "This device (debug)" table in `docs/push-setup.md` (OS
   notification settings for the browser). Headless Chromium cannot
   subscribe to push, so no automated web E2E.
   Debug UI lives behind `?debug=true`; decide later whether to keep it.
3. **Unfinished reviews:** the independent review subagents timed out
   (gateway) every time. `REVIEW.md` holds the orchestrator's own
   findings. Re-run in small scopes, one per call, each ~10 min of work:
   (a) SQL/security and (b) shared lib done as review loops 1-2
   (PRD-55); still open: (c) stylesheet split (~2.4k lines), (d) UX with
   Playwright DOM probing on the live site.
4. **QA pass** on dev-done PRDs (QA agent → `tests/qa/`), then mark merged.
5. Pick polish with the owner from `REVIEW.md` UX list + `IDEAS.md`
   ("Seen while testing", watch rings, delight).

## Parked (owner decision)

- Email notifications + account linking (Google / magic link):
  `IDEAS.md` → "Parked: email + account linking".
- Phases 7 (i18n), 8 (GDPR pages: delete/export), 9 (homepage/SEO, needs
  name), 10 (pre-launch) not started.

## Deployment

- Beta: Cloudflare Worker `https://endeary-beta.impalatab.workers.dev/`
  from `master` (CI on push, or `pnpm deploy:beta`); live E2E passed.
  Old `dumbnickname.github.io/lp9-beta/` keeps its last deploy until the
  custom domain redirects it. Supabase beta project
  `mxjhablmyxeyzciyyovx` (eu-central-1).
- Production: `endeary.com` on GitHub Pages from `release`, own Supabase
  project (not created yet). Steps: `docs/production-setup.md`.
- Keep-alive: daily cron on the beta Worker pings both projects.
- Push/VAPID keys and other secrets live outside the repo.

## Owner action items

- Passkey vault (PRD-60) and unlock by approval (PRD-61): one combined
  real-device walk on beta, signed in (steps in `WORKLOG.md`, session
  "accounts and devices"). Covers passkey set-up and unlock, asking the
  other device, asking the partner, deny, and the several-requests
  lock. Try iPhone Safari, Android Chrome, desktop Chrome.
- Sign-in (PRD-59): set up Google OAuth + Supabase per
  `docs/sign-in-setup.md` (beta, then prod), then on a phone: link
  Google, sign in on a second device, email code, sign out, and the
  "to check once" item in that guide. Beta fully set up (Google +
  email code). Prod: Google client set; Google app published (In production); templates are locked until
  custom SMTP. Next owner step: EU SMTP sender with a free tier (e.g.
  Brevo or Mailjet; SMTP key, not a password) on both projects, then
  the code template (prod) and CAPTCHA, before releasing sign-in to
  production (`docs/sign-in-setup.md` C3-C4). Also: verify
  Google Search Console: `endeary.com` verified (DNS TXT at OVH; keep
  the record). Prod stays noindex until launch (D-57.8); at launch set
  `INDEX_SITE_URL` in the production post-build step, release, then
  submit `sitemap.xml` in Search Console.
- Push: none (steps 1–4 done).
- Landing: look at the hero slip swap and the scroll-in worlds on a real phone.
- Legal pages are interim (D-BR.9): full privacy policy and terms, plus a contact address, before launch.
- Branch protection on `master`; sign Supabase DPA before launch.
  Production setup: `docs/production-setup.md` (all parts done; production
  live). `endeary.pl` parked (`IDEAS.md`).

## Read order on resume

1. This file → `PROGRESS.md` → `REVIEW.md` → the PRD you work on →
   the relevant `DESIGN.md` sections.
2. Root `AGENTS.md` "Environment gotchas" (nvm, local E2E recipe,
   build timeout, `rm -rf dist`, Supabase pause, small writes).
3. Browser E2E scripts lived in `/tmp/opencode/pw/` and are likely
   gone. Recreate from the AGENTS.md recipe; moving them into
   `tests/e2e/` is `REVIEW.md` #17.
