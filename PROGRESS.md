# Progress — Couples Gamification App

> Single source of truth for **what's being built and where each PRD
> stands.** Updated by the orchestrator (chat session) whenever a PRD
> transitions state. PRD files themselves live at stable paths
> (`prds/PRD-NN-slug.md`) and never move.

## How to read this file

- **Phase** — high-level grouping from `HANDOFF.md`. Phase 0 is repo
  bootstrap; phases 1–10 are user-visible feature work + launch.
- **Status:**
  - `todo` — PRD exists, not started.
  - `in-progress` — Dev agent is working on it.
  - `dev-done` — Dev agent reports the PRD's Goal is met and unit
    tests pass. Awaiting QA.
  - `qa-done` — QA agent's adversarial tests pass; findings (if any)
    addressed.
  - `merged` — landed on `master`, deployed to beta (production ships via `release`).
- **PRD** — file path. `—` means the PRD has not been written yet
  (placeholder row for a future phase).

## Process & tooling references

- `DESIGN.md` §16 — process, slicing, agents, secret hygiene
- `DESIGN.md` §17 — license & brand protection
- `.opencode/agent/dev.md` — Dev agent contract
- `.opencode/agent/qa.md`  — QA agent contract
- `scripts/install-toolchain.sh` — set up a fresh dev machine

## PRDs

### Phase 0 — Repo & infrastructure bootstrap

Goal: deployable empty SolidStart site on GitHub Pages with the right
toolchain. No app logic yet.

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 00 | License file (AGPL-3.0)                               | `prds/PRD-00-license.md`                       | qa-done  |
| 01 | Trademark notice                                      | `prds/PRD-01-trademark.md`                     | qa-done  |
| 02 | README skeleton                                       | `prds/PRD-02-readme.md`                        | qa-done  |
| 03 | Progress tracker + `prds/` convention                 | `prds/PRD-03-progress-tracking.md`             | qa-done  |
| 04 | Dev subagent definition                               | `prds/PRD-04-dev-subagent.md`                  | qa-done  |
| 05 | QA subagent definition                                | `prds/PRD-05-qa-subagent.md`                   | qa-done  |
| 06 | `.gitignore` + `.env.example` + gitleaks pre-commit   | `prds/PRD-06-secret-hygiene.md`                | merged   |
| 07 | Supabase bootstrap (GitHub integration + first migration)  | `prds/PRD-07-supabase-bootstrap.md`            | merged   |
| 08 | SolidStart + Vinxi bootstrap                          | `prds/PRD-08-solidstart-bootstrap.md`          | merged   |
| 09 | GitHub Actions deploy workflow + 404 fallback         | `prds/PRD-09-deploy-workflow.md`               | merged   |
| 10 | Theme toggle + CSS custom properties                  | `prds/PRD-10-theme-toggle.md`                  | merged   |

### Phase 1 — Supabase + auth foundation

PRDs to be expanded when Phase 0 is `merged`. Source: `HANDOFF.md`
Phase 1 task list 1.1–1.9.

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 11 | Supabase client + anonymous sign-in                   | `prds/PRD-11-supabase-client-anon-auth.md`     | merged   |
| 12 | `profiles` table + trigger + RLS                      | `prds/PRD-12-profiles-table-rls.md`            | merged   |
| 13 | Data-access layer + reactive profile store            | `prds/PRD-13-data-access-layer.md`             | merged   |
| 14 | First-launch onboarding                               | `prds/PRD-14-onboarding.md`                    | merged   |

### Phase 2 — Pairing + encryption foundation

Source: `HANDOFF.md` Phase 2.

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 15 | `relationships` + `pairing_invites` tables + RLS      | `prds/PRD-15-relationships-pairing-tables.md`  | merged      |
| 16 | Pairing RPCs (create/redeem/revoke)                   | `prds/PRD-16-pairing-rpcs.md`                  | merged      |
| 17 | WebCrypto helpers (AES-GCM)                           | `prds/PRD-17-webcrypto-helpers.md`             | merged   |
| 18 | IndexedDB per-relationship key store                  | `prds/PRD-18-indexeddb-keystore.md`            | merged   |
| 19 | QR generation (invite payload + key)                  | `prds/PRD-19-qr-generation.md`                 | merged   |
| 20 | QR scanning (camera + manual fallback)                | `prds/PRD-20-qr-scanning.md`                   | merged |
| 21 | Pair flow UI (invite + redeem, end-to-end)            | `prds/PRD-21-pair-flow-ui.md`                  | merged    |
| 22 | Password-wrapped key recovery                         | `prds/PRD-22-password-key-recovery.md`         | merged |
| 23 | Pairing / recovery warning UI                         | `prds/PRD-23-pairing-warning-ui.md`            | merged |
| 24 | Pairing UX fixes (deep-link QR, copy, iOS scan)       | `prds/PRD-24-pairing-ux-fixes.md`              | merged |
| 25 | Pairing flow correctness (confirm, pending, peek)     | `prds/PRD-25-pairing-flow-correctness.md`      | merged |
| 26 | App shell polish + nav + mobile selectors             | `prds/PRD-26-app-shell-polish.md`              | merged |

### Phase 3 — Core points loop (hearts) — first vertical slice

Source: `HANDOFF.md` Phase 3. From this phase onward each task becomes
its own end-to-end PRD per `DESIGN.md` §16a.

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| 27 | `points` table + RLS + RPCs + data layer              | `prds/PRD-27-points-table-rpcs.md`             | merged |
| 28 | Give hearts (composer, encryption, backdating)        | `prds/PRD-28-give-hearts.md`                   | dev-done |
| 29 | Hearts timeline (decrypt, edit/delete windows)        | `prds/PRD-29-hearts-timeline.md`               | dev-done |
| 30 | Spendable balance                                     | `prds/PRD-30-spendable-balance.md`             | dev-done |
| 31 | Privacy mode (shoulder-surf veil)                     | `prds/PRD-31-privacy-mode.md`                  | dev-done |
| 32 | Warm editorial design system + dashboard layout       | `prds/PRD-32-editorial-design-system.md`       | dev-done |
| 33 | Palette refresh: ember dark + livelier light          | `prds/PRD-33-palette-ember-dark.md`            | dev-done |
| 34 | Pair badge + edit my display name                     | `prds/PRD-34-pair-badge-edit-name.md`          | dev-done |

### Phase 4 — Wishlists + coupon approval

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| 39 | App tabs (Notes / Coupons) shell                      | `prds/PRD-39-app-tabs-shell.md`                | dev-done |
| 35 | `coupons` table + RLS + RPCs + data layer             | `prds/PRD-35-coupons-table-rpcs.md`            | merged |
| 36 | Wishlist UI (mine + partner's, approve/decline)       | `prds/PRD-36-wishlist-ui.md`                   | dev-done |
| 37 | Starter coupon templates                              | `prds/PRD-37-starter-templates.md`             | dev-done |
| 38 | Per-coupon private flag (device-local)                | `prds/PRD-38-coupon-private-flag.md`           | dev-done |
| 40 | Highlight coupons I can afford                        | `prds/PRD-40-affordable-highlight.md`          | dev-done |
| 43 | Multiple relationships: switcher + `?rel=`            | `prds/PRD-43-relationship-switcher.md`         | dev-done |

### Polish — anonymous mode (email parked, polish first)

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 44 | In-app confirm sheet (replace window.confirm)         | `prds/PRD-44-confirm-sheet.md`                 | dev-done |
| 45 | "Settings & this device" panel                        | `prds/PRD-45-device-settings.md`               | dev-done |
| 46 | "New since last visit" + waiting badge                | `prds/PRD-46-new-since-last-visit.md`          | dev-done |
| 47 | Pairing + onboarding visual polish                    | `prds/PRD-47-pairing-onboarding-polish.md`     | dev-done |
| 48 | Fix: nav double-current + input overflow on mobile    | `prds/PRD-48-nav-current-and-input-overflow.md` | dev-done |
| 49 | App shell redesign: app bar, 3 worlds, ticket coupons | `prds/PRD-49-app-shell-worlds.md`              | dev-done |
| 50 | Layering, alignment, calendar whose-wish, claim chips | `prds/PRD-50-layout-polish.md`                 | dev-done |
| 51 | Settings as its own page (`#settings`)                | `prds/PRD-51-settings-page.md`                 | dev-done |
| 52 | Installable PWA + browser colour                      | `prds/PRD-52-pwa-install.md`                   | dev-done |
| 53 | Web push notifications (opt-in, content-free)         | `prds/PRD-53-web-push.md`                      | dev-done (live; delivery to device confirmed, visible-on-screen check pending: macOS settings; hearts uncapped 0015) |

### Security (from `REVIEW.md`)

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 54 | Lock relationship writes + helper grants (HIGH)       | `prds/PRD-54-lock-relationship-writes.md`      | merged (live-probed) |
| 55 | Signed-in RPCs, invite/profile/push lockdown          | `prds/PRD-55-security-followups.md`            | dev-done |

### Environments

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 57 | Production at endeary.com + beta on a Worker          | `prds/PRD-57-production-environment.md`        | dev-done (live, prod E2E passed; keep-alive check pending) |

### Polish

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 58 | App loading screen (beating mark + skeleton)          | `prds/PRD-58-app-loading-screen.md`            | dev-done (live on both) |

### Accounts and devices (owner, 2026-12-08)

Kept accounts (Google, email code) and note keys on every device. Build
in order.

| #  | Title                                                 | PRD                                            | Status |
|----|-------------------------------------------------------|------------------------------------------------|--------|
| 59 | Sign in with Google or an email code                  | `prds/PRD-59-sign-in-google-email.md`          | dev-done |
| 60 | Passkey key vault                                     | `prds/PRD-60-passkey-key-vault.md`             | dev-done |
| 61 | Unlock by approval (own device or partner)            | `prds/PRD-61-device-partner-approval.md`       | dev-done |
| 62 | Retire recovery password; devices and passkeys list   | `prds/PRD-62-retire-recovery-device-list.md`   | in-progress |

### Phase 5 — Coupon claim/escrow flow

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| 41 | `coupon_claims` table + RLS + escrow RPCs             | `prds/PRD-41-claims-table-rpcs.md`             | merged |
| 42 | Claims UI: claim, respond, deliver, coming up, history | `prds/PRD-42-claims-ui.md`                    | dev-done |
| 56 | Either partner marks a wish done                      | `prds/PRD-56-either-marks-done.md`             | dev-done (live-verified) |

### Phase 6 — Email notifications

**Parked** by owner. Thinking recorded in `IDEAS.md`
("Parked: email + account linking").

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| —  | (Phase 6 PRDs not yet decomposed)                     | —   | todo   |

### Phase 7 — i18n

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| —  | (Phase 7 PRDs not yet decomposed)                     | —   | todo   |

### Phase 8 — GDPR + privacy + content pages

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| —  | (Phase 8 PRDs not yet decomposed)                     | —   | todo   |

### Phase 9 — Homepage + SEO polish

Name locked: Endeary (`DESIGN.md` §14a).

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| —  | (Phase 9 PRDs not yet decomposed)                     | —   | todo   |

### Phase 10 — Pre-launch checklist

Includes the legal review noted in `DESIGN.md` §17d.

| #  | Title                                                 | PRD | Status |
|----|-------------------------------------------------------|-----|--------|
| —  | (Phase 10 PRDs not yet decomposed)                    | —   | todo   |

## Decomposition rule

A phase's `(not yet decomposed)` row is replaced with concrete PRD rows
**when the previous phase is `merged`**. This keeps PRDs from being
written against assumptions that earlier work will invalidate.

The orchestrator may decompose the next phase earlier if a PRD in the
current phase reveals it must change the shape of the next phase's
work — but only if; not preemptively.
