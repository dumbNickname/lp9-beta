# Cook brief: Endeary redesign

## Target

Redesign the whole Endeary web app (landing, privacy, terms, `/app`
with every world and sheet) around the brand in `cook/BRAND.md`, with
tasteful motion. Stack stays: Solid 2, Vite, plain CSS tokens.

## References

No image references: the image model was unavailable (credential
error), so the bar is `cook/BRAND.md` plus the rubric, scored
absolutely by fresh critics against best-in-class consumer app and
landing design. A code-built brand board (`/brand`, not linked, not
indexed) is the identity reference once step 3 builds it. Screens and
viewports are listed in `cook/SHOTS.md`.

## Bar

UI mapping of the cook dimensions:

| Dimension | Means here | Target |
|---|---|---|
| Composition | layout, hierarchy, spacing, rhythm | 92 |
| Light | depth: surfaces, elevation, contrast | 90 |
| Color | palette fidelity, vividness, no grey/beige | 92 |
| Materials | typography and component craft | 92 |
| Detail | small touches, states, empty states | 90 |
| Motion | timing, easing, purpose (1 to 10) | 9 |

Scores are critic medians (eyeballed). Contrast, overflow and layering
are measured from the DOM each round.

## Rules

- Brand file and `DESIGN.md` product rules win (no scores, own balance
  only, privacy mode, three worlds).
- Slop ban (cook rules) plus: no eyebrow labels, no counters, no em
  dashes in copy, no beige, no purple.
- Text ≥ 4.5:1 both themes; mobile first (360 and 390), check 1280+.
- Motion only transform/opacity; reduced motion = fades.
- Modern Web Guidance: search before HTML/CSS/client JS work.
- Fonts self-hosted; no third-party requests at runtime.
- Small VM: one heavy job at a time through the guard.
- Stills live in `cook/stills/` (gitignored). Once the owner picks,
  delete the rejected renders; keep only current ones.

## Time and process

- Steps, each with at least one independent review loop:
  1. Solid 2 migration (done).
  2. Brand strategy and references.
  3. Tokens, fonts, logo, landing + legal pages.
  4. App shell and worlds, in sub-steps.
- Each round: build, stills at shot presets, side by side, two fresh
  critics, fix the weakest, log in `cook/ROUNDS.md`.
- Push each finished step to beta (`master`), live E2E. Never
  `release`.

## Deliverable

Live beta with the new design; docs and tests updated; owner reviews
before any production release.
