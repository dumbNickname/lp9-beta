# IDEAS.md — backlog of ideas and TODOs for later

> Parking lot. Not decisions. Promote an item into a PRD (and
> `DESIGN.md` if it changes a decision) before building it. Newest
> first within each section. Keep entries short.

## Owner actions

- Re-check the dark "ember" palette and the app shell on a phone.
- Finish push setup (`docs/push-setup.md`).
- Branch protection on `master` is still unset.

## Anonymous users are temporary

Owner direction: anonymous mode is a temporary home, not an account.
- Public pages create no user (done); the user appears on first `/app`
  visit. Next step: create it only at the first invite or join, keeping
  the onboarding name on the device until then.
- Expire unused anonymous users after a long idle time, but short
  enough that someone who tried it for two days and left is cleaned up
  (pick the window; ties in with `REVIEW.md` 6 cleanup).
- Coming back after expiry: reconnect from what the device still holds
  (keys, pair markers), or start fresh with a clear message. Open: what
  must the device keep for that, and what does the partner see.
- Logging in later upgrades the same anonymous user in place, so no
  data transfer is needed.
- CAPTCHA (Cloudflare Turnstile) on anonymous sign-in and email-code
  sends before custom SMTP raises the mail limit: free anonymous users
  could otherwise mail codes to strangers. Needs the app to pass the
  token (PRD-59 guide, step C4).

## Sitemap and robots.txt

The public pages (home, privacy, terms, guides) have no `sitemap.xml`
or `robots.txt`. Add both at build (keep `/app` out of the sitemap),
then submit the sitemap in Google Search Console.

## Own domain on the Google sign-in screen

Google's consent screen names the redirect domain (`<ref>.supabase.co`).
Options:
1. **Google Identity Services (preferred, free):** the app opens
   Google's own sign-in window, gets an ID token, and passes it to
   Supabase (`signInWithIdToken`, `linkIdentity` with a token, nonce).
   Google then shows the app's own address. Load Google's script only
   on tap; test the iOS installed app (pop-ups); keep the redirect flow
   as fallback. Dashboard: add the client ID to the Supabase Google
   provider's authorised client IDs. Next: write it as a PRD.
2. **Supabase custom domain** (`auth.endeary.com`): no code, but needs
   the paid plan plus the custom-domain add-on, per project.
3. **Google brand verification** (production): official app name, but
   likely still names the Supabase domain; not enough alone.

## Parked: endeary.pl redirect

`endeary.pl` stays on OVH parking until the Polish version. DNS alone
cannot redirect over HTTPS (OVH redirection has no certificate), and the
free OVH hosting takes only its own domain. When needed, via GitHub Pages:
- New public repo (e.g. `endeary-pl`): `index.html` and `404.html` that
  send `location.pathname + search + hash` to `https://endeary.com` with
  `location.replace`, plus `<meta http-equiv="refresh">` and
  `<link rel="canonical">` as no-JS fallback. Pages source: branch root.
- Verify `endeary.pl` on the GitHub profile (Pages, TXT challenge).
- `endeary.pl` zone at OVH: delete the parking A records and the
  `1|...`/`3|welcome` TXT markers; add the same four A, four AAAA and
  `www` CNAME as `endeary.com` (see `docs/production-setup.md` Part E).
- Repo Pages custom domain `endeary.pl`, then Enforce HTTPS.
- Result: instant redirect, not a true 301. For a real 301: move the
  `.pl` nameservers to a free Cloudflare zone (copy MX/SPF, move DNSSEC)
  and add a Redirect Rule.

## Parked: email notifications

Account linking is now PRD-59..62 (Google + email code, passkey vault,
approval). Thinking so far, to pick up when Phase 6 resumes:
- **Only kept accounts have an email.** Email notifications (§8) need
  PRD-59 first.
- Supabase's built-in SMTP is rate-limited (a few/hour) and meant for
  auth mail; fine for sign-in links, not for notifications.
- **Transactional mail** (claim / accepted / declined / daily hearts):
  a Supabase Edge Function + Resend (free tier ~3k/mo), triggered by a
  DB webhook on `coupon_claims` status changes, plus a daily cron
  (pg_cron -> `net.http_post`) for the throttled hearts nudge (§8b). The
  `user_settings` table (§13a) holds the toggles.
- **Content-free emails** (§8b, §15e): no titles/comments — "Ben
  answered your coupon, open the app".
- **Cheaper interim:** in-app "new since last visit" dots (no email),
  and the Web Share API to ping the partner via WhatsApp etc. manually.

## Discussed with owner

### Notifications about new hearts?
- **Built as web push: PRD-53** (owner setup in `docs/push-setup.md`).
  Open follow-ups: per-event toggles in Settings (`user_settings` §13a),
  quiet hours, and a daily digest mode instead of per-event coupon pushes.
- Original reasoning: **yes, but gentle.** DESIGN §8 already
  planned a throttled daily email (max 1/day, content-free: "Ben
  appreciated you", no count, no preview). Email is parked (needs
  account linking).
- **Web Push via PWA** is the natural fit once installable (see below):
  works on Android + desktop; on iOS only after "Add to Home Screen"
  (iOS 16.4+). Needs a service worker + VAPID keys + a Supabase Edge
  Function to send, plus a `push_subscriptions` table. Same rules:
  opt-in, max 1/day for hearts, content-free text, immediate only for
  coupon-flow events (claim / yes / delivered).
- Anti-pattern to avoid: a push per heart (feels like likes/scoreboard).
- Interim (no infra): the in-app "new" markers (PRD-46) and the tab
  badges already exist.

### "Watch rings" gadget around the balance
- Owner idea: a smartwatch-style ring/bars around the heart number.
- **Owner clarification: not for comparison — just fun data
  visualisation.** So no goals/pressure needed; rings can simply show
  e.g. hearts given this week, progress to the next wish, plans coming
  up.
- **Take:** good for attractiveness, but must stay non-competitive
  (never partner vs partner, never totals). Candidate rings, all
  self-referential and gentle:
  1. **Noticing ring** — did *I* give at least one heart today / this
     week (a personal habit, e.g. 3 days a week goal chosen by the
     user). Fills with rose.
  2. **Saving ring** — progress to my next wish (balance / cheapest
     not-yet-affordable coupon). Fills with amber. This naturally
     motivates without comparing.
  3. **Together ring** — a plan in the next 7 days (Coming up has a
     dated claim). Fills with sage.
- Tap -> a small sheet explaining each ring; goals are optional and
  default off (DESIGN: "hoarding accepted", "no nudges against it").
- Risks: streak guilt. Mitigate: weekly (not daily) targets, no
  streak counter, rings reset quietly, never show the partner's ring.
- Needs a scoreboard-risk decision in DESIGN before building (§5b).

### Install as an app (PWA)
- Done: PRD-52. Open follow-ups: real brand icon once named; a subtle
  "install" hint on the home page for mobile visitors.

### Seen while testing
- **Worlds redesign follow-ups (PRD-49):** the tab icons are text glyphs
  (♥ ✦ ❀); swap for custom SVGs with the brand. Maybe a swipe gesture
  between worlds on mobile. The "Give" world could show "you noticed N
  things this week" (local only, no comparison), a scoreboard-risk
  review first.
- **Balance pill animation** when hearts arrive (count-up + tiny pop)
  on the next load after a new note.
- The **recovery-password overlay after pairing** is heavy (long warning
  and 2 fields right at the happiest moment). Maybe show it after the
  first note is sent, or as a small banner "Protect your notes".
- **Onboarding archetype question** ("What describes you best?") comes
  before pairing, but the archetype belongs to the relationship. Better
  asked by the inviter when creating the invite (it's the default
  template set). When a user adds a 2nd pair the old hint is reused
  silently.
- **Hash tab + new pair**: after pairing a 2nd person the app keeps the
  `#coupons` tab. Consider jumping to Notes for a new pair.
- **Composer**: after sending, the Undo affordance is on the note in the
  feed below; maybe a toast "Sent · Undo" right under the button.
- **Empty "Coming up"** takes space for new couples; hide until the
  first accepted claim.

- **Coming up -> .ics export** ("add to my calendar") for accepted
  claims with a date.
- **Delivered moment**: after "We did it", prompt the claimer to
  send hearts back ("How was it?") — closes the loop without scoring.
- **Coupon "claimed N times"** stays hidden (no scoreboard); maybe show
  "last enjoyed 3 weeks ago" instead.
- **Private nickname for partner** (only I see it, e.g. "Bear"), stored
  per relationship on my side. Asked owner; unconfirmed.
- **Heart comment prompts per archetype**: rotate prompts tuned to
  getting_to_know / established_couple / close_friends.
- **Appreciation symbol per pair** (owner agreed): hearts read romantic,
  awkward for close friends. Default by archetype (close friends =
  star; getting to know = owner to pick, maybe star), pair can change it
  in Settings. Copy follows the symbol ("Send a star", star balance),
  not only the icon. Different symbols also tell pairs apart.
- **"Read" moment**: the first time the receiver opens a new note, give
  it a soft unfold animation; show new-since-last-visit notes first
  (local `last_seen_at`). No read receipts to the sender (avoid
  pressure).
- **Weekly "look back"**: a gentle, local-only card ("This week you
  noticed 4 things about Bob") with no numbers comparing partners. Needs
  a scoreboard-risk review before building.
- **Older notes pagination** (feed caps at 50).
- **Quick-pick phrases** ("Thank you for...", "I loved when you...") as
  chips that prefill the comment.
- **Unpair / archive relationship** server-side (only local reset exists).
- **Haptics** (`navigator.vibrate(10)`) on heart select, on Android only.
## Idea pool (owner: "as many as possible"; keep, drop or redesign)

Each idea: a short line, then options. Nothing here is decided.

**Daily habit (noticing)**
- Wish card actions (Edit / Delete / Mark private) behind one menu and
  no per-card "Waiting for X" chip when the section says it (critic).
- "Noticed" quick chips under the composer (made food, listened, fixed
  something) that pre-fill a sentence. Options: per kind sets; hide
  after first week.
- Evening nudge (push, opt-in): "Anything you noticed today?" at a
  chosen hour. Options: off by default; skip on days a heart was sent.
- Weekly look back card on Sunday: three notes from this week, flip to
  read. Options: only partner notes; only once both gave.
- Photo hearts: attach one small encrypted photo. Options: size cap;
  never in push; drop if storage costs bite.
- Voice note hearts (encrypted, 20 s). Options: later; heavy on storage.

**Wishes (coupons)**
- Wish stickers: pick a sticker/illustration per wish instead of emoji.
  Options: 12 drawn stickers; colour from the world.
- Seasonal idea packs (winter evenings, summer trips). Options: server
  side list so packs change without a release.
- "Surprise me" wish: partner picks what it is. Options: price range
  only; reveal on accept.
- Wish wishlist from partner ideas: tap "I'd love this" on a partner's
  idea to ask them to add it for you.
- Recurring wishes ("a coffee date every month"). Options: re-arm after
  done; cap per month.
- Gift a wish without hearts on birthdays (both agree). Options: one
  per year per occasion.
- Wish expiry ("before summer ends"). Options: soft label only.

**Moments and motion**
- Send moment: the heart flies to the partner's avatar, card folds
  into an envelope. Options: 600 ms, reduced-motion = fade.
- Unfold animation the first time a note is read.
- Done moment: "How was it?" card, one tap sends hearts back.
- Anniversary of pairing: a quiet card with the first note.
- Paper texture and stamp marks on delivered wishes.

**Relationship kinds (now a mix)**
- Prompt tone by kind (romantic vs friendly wording).
- Idea sets per mix: blend sets when several kinds are picked.
- Show the inviter's kinds on the join screen (peek returns only the
  archetype today).

**Server-side (Supabase, Edge Functions, cron)**
- Daily prompt served from a table (owner edits without a release),
  same prompt for both partners that day.
- Push digest: one gentle push a day max, content-free.
- Lazy jobs to cron: auto-refund, reminders, invite cleanup, deleting unpaired anonymous users left behind by a sign-in switch (D-59.3).
- Encrypted backup export (JSON + key file) and import.
- Account linking: now PRD-59..62.
- Abuse limits per pair (rate limits on invites, hearts per minute).
- Anonymous usage counters (no content): pairs active per week, to
  learn what is used. Options: opt-in only; drop if it feels creepy.

**Pairs and people**
- Long names: initials avatar plus first word in tight spots; full name
  in headers. Options: optional nickname per pair.
- Partner nickname set by me, only I see it.
- Pair photo / colour in the switcher for people with several pairs.
- "Pause" a pair (travel, break) without archiving.

**Accessibility and reach**
- Polish and German copy (locale is already stored).
- Large text mode check (200% zoom) as an E2E pass.
- Screen reader walkthrough of the whole flow.
- Offline compose queue: write hearts offline, send when back.

**Drop candidates (worth asking)**
- Week warmth tint: subtle, maybe nobody notices.
- Stamp card next to the almanac: two history widgets may be one too
  many.
- Coming-up calendar on phones: a simple list may do.

## Design

- Subtle paper grain texture on `--color-bg` (SVG noise, very low
  opacity, respects reduced-motion/data-saver).
- Pairing screens have cards now (PRD-47); still missing an
  illustration of "two phones".
- Replace text-glyph icons (♥ ✦ ❀ ◔ … ➜ ✓) with one small SVG icon set
  (`REVIEW.md` UX #3).
- **Delight moments** (no gamification pressure): a soft heart burst when
  a note is sent; an "unfold" animation the first time a new note is
  read; a warm full-card moment on "Delivered" ("How was it?" -> send
  hearts back); the balance pill counts up when new hearts arrived.
- Style the privacy / terms pages (Phase 8 content).
- OG image + favicon (heart mark) once named.

## Tech debt

(See `REVIEW.md` for the ranked list; items below are not duplicated
there.)

- Undo after spend: a giver can undo hearts (5-min window) that the
  receiver already escrowed in a claim, so the balance can go negative.
  Product call: block undo once spent, or allow and show it.
- CI: add a Playwright smoke against the built site (no DB) to catch
  blank-page regressions.
- A failed anonymous sign-in leaves `/app` on the loader forever; show a
  short "Can't connect, try again" state instead.
- Local `pnpm build` fails without `VITE_SUPABASE_*`: prerendering `/`
  returns 500 because the session provider touches the Supabase client.
  CI has the values; fix so prerender needs no env (root rule).
- Node 26 (LTS, EOL 2029): its built-in `localStorage` breaks the jsdom
  storage tests. Fix the test setup, then move CI from 24 to 26. Also
  bump the GitHub actions (`checkout`, `setup-node`, Pages) to current
  majors.
- Edit/undo window expiry isn't live-tested (needs time travel). Add a
  SQL test harness (pgTAP on a preview branch) someday.
- `listReceivedAmounts` pulls every row; fine for 2 users, but move to a
  `sum()` RPC if it ever matters.
