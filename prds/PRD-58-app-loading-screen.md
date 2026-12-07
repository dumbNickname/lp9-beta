# PRD-58 — App loading screen

> Tiny PRD per `DESIGN.md` §16b. Ambiguity rule applies: stop and ask,
> do not guess.

## Goal

Replace the bare "Loading..." text on `/app` with a branded loader that
shows instantly from the static HTML: a beating mark for everyone, plus
a dashboard skeleton for returning paired users.

## Scope

**In:**
- One loading component used by every first-load gate in the app shell
  (session, profile, relationship), so the screen does not change
  between gates.
- **Mark:** the in-page mark component, centred, with a heartbeat
  (two quick beats, then rest, ~1.4 s loop) and a soft glow ring.
  Static under `prefers-reduced-motion`.
- **Skeleton (returning users only):** shapes of the app bar, the
  mobile wallet strip and two or three cards, with a soft shimmer
  (none under reduced motion), plus the small beating mark. Desktop
  shows the two-column shape. Shapes only, no fake text.
- **Who is returning:** the device has the active-pair marker
  (`active_relationship` in localStorage). Decided before first paint
  by the existing inline head script (sets a root data attribute);
  CSS picks mark or skeleton, so the prerendered HTML is right with no
  flash and no wait for JS.
- No visible text (owner choice). A visually hidden `role="status"`
  "Loading" for screen readers; skeleton and mark are `aria-hidden`.
- The "This device" footer is hidden while the loader shows (it
  flashes today).
- Semantic tokens only, both themes; logical properties; works at
  360px and 1280px.

**Out:**
- In-dashboard loading states (feed refresh, wish lists).
- Public pages.

## Touched files / new files

- `src/components/AppLoading.tsx` — created.
- `src/routes/app.tsx` — the three fallbacks use it; footer gated.
- `src/Document.tsx` / `src/lib/theme.ts` — head script also sets the
  returning flag (wrapped storage access, never throws).
- `src/styles/global.css` — loader styles (edit existing rules first).

## Data model impact

None.

## UI behavior

- New device / not paired: centred beating mark on the canvas.
- Paired device: skeleton of the dashboard with shimmer and a small
  beating mark; it gives way to the real dashboard when loaded.
- Reduced motion: same shapes, no movement.
- Later refreshes never show the loader (first-load gates only).

## Verification

1. Static `/app/index.html` contains the loader markup (mark and
   skeleton), not "Loading...".
2. Empty storage: only the mark is visible; skeleton hidden (DOM box
   check).
3. `active_relationship` set: skeleton visible on first paint (before
   hydration; check with JS disabled or by throttling).
4. Reduced motion: no running animations on loader elements.
5. Screen reader: one status "Loading"; decorative parts aria-hidden.
6. Dark and light themes: no hard-coded colours; 360px no overflow.
7. "This device" footer absent while loading, present once onboarding
   or pairing shows.

**Unit tests (Dev writes & runs):**
- `tests/unit/app-loading.test.tsx`: renders status, mark, skeleton
  parts; head script sets/clears the flag and survives throwing storage.

## Open questions

None.

## Dev notes

- Look before paint: `setLook` stores the look (`pair_look`, cleared by
  Reset account); the head script sets `data-look="friends"` on a
  paired device, so glow and shimmer are teal from the first frame.
- `AppLoading` renders a visually hidden `role="status"` "Loading", the
  lone beating mark and the dashboard skeleton (both `aria-hidden`).
  CSS shows the skeleton only under `html[data-returning]`.
- Head script: `RETURNING_INIT_SCRIPT` in the theme module sets/clears
  `data-returning` from `active_relationship`; Document injects
  `HEAD_INIT_SCRIPT` (theme + returning) in the same inline tag. The key
  is a literal there (no store import in the head path); a unit test
  keeps it equal to `ACTIVE_REL_KEY`.
- Choice: instead of three fallbacks, the shell renders one `AppLoading`
  above the gates while `firstLoading()` is true (mirrors the gate
  conditions exactly; gates now have no fallback). One instance means the
  heartbeat never restarts between gates. The same predicate hides the
  "This device" footer.
- Skeleton: mobile app bar row + full-width wallet strip + three cards
  (tall one holds the small mark); one-row bar from 40rem; two columns
  from 56rem (same breakpoints as the app bar and worlds).
- Modern Web Guidance "spinner" cross-check: motion is transform/opacity
  only (shimmer is a translated pseudo-element, not background-position;
  it flips in RTL). Forced colours: shapes get a CanvasText outline. Not
  taken: the guide's indeterminate `<progress>` (PRD pins `role=status`)
  and its "slow down, don't stop" reduced motion (project rule: all
  motion off). No `aria-busy` on `main`: a reactive attribute on the
  prerendered node risks staying stale after hydration.
- Build note: local `pnpm build` needs `VITE_SUPABASE_URL`/`_ANON_KEY`
  set (any dummy value); without them prerender of `/` answers 500 on
  master too (SessionProvider reads the client during prerender). Not
  changed here; worth a separate look given the "prerender runs without
  VITE env" rule.
- QA: browser DOM checks (verification 2-4, 6, 360/1280px) not run by
  Dev; please eyeball the beat rhythm and shimmer on a real phone, and
  dark theme skeleton contrast (`--color-muted-bg` on `--color-bg`).
