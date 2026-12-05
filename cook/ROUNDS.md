# Cook ledger: Endeary redesign

Keep the header current. One entry per round, newest at the bottom. Label every number as measured or eyeballed.

Started: 2026-12-03 18:30 UTC (step 1), cook rounds from step 3
Time: floor none (stepwise job) | cap none
Bar: composition 92 | light 90 | color 92 | materials 92 | detail 90 | motion 9/10
Calibration offset: none yet (no owner estimate)
Usage: not readable
Gate: stills approved no | final: live beta per step
Best so far: round none yet

## Decisions

Made without asking, one line each.
- 20:16 No image references: image model returned a credential error; bar is BRAND.md + rubric, absolute critic scores.
- 20:16 Brand: quote-heart mark, blush/garnet base, coral + rose/saffron/teal worlds, type, because the slop ban rules out the sand palette and the brief keeps the mirror and three worlds.
- 20:40 Brand review 1 (66/100) applied: Mona Sans single family replaces the stock Bricolage/Figtree/Fraunces trio; vivid tones shapes only; larger coral lens and shared tail point; solid small mark; no burst/ticker; stickers not stamps; tagline "Say the small things".
- 20:55 Brand review 2 (74) and confirm (86, no musts): fatter mark, coral never text, veiled slips with label, slips not tickets, hero "Notice the small things. Tell them."

## User feedback inbox

Exact words. Close an item only when a still or clip proves it.
- (none yet)

- 21:40 Owner: mark becomes the hug heart. Faces, notch and warm lens tried and judged (56-74); owner chose the simple form: true circles, teal lens with a round bottom, golden saffron #F4B000 (judge 83, ship). Rejected stills deleted.

---

<!-- Round entries follow the template in the cook skill. -->

- 21:50 Step 3a reskin: tokens, Mona Sans, icons; review 72, all musts/shoulds fixed (accent split, muted disabled, no uppercase labels, no glow, 3:1 inputs). Stills: `stills/step3a/`.
- 22:00 Step 3b landing r01: brand 68, UX/a11y 78 (critic scores, eyeballed from stills + code). Fixed: honest encryption and no-account copy, toggle label in an effect, RTL motion, wish half in the lede, coral closer slip.
- 22:06 r02: brand 74, UX 84. Fixed: heart hidden by slips, stamp-like scallops, promise copy, toggle label names next theme.
- 22:10 r03: brand 74, UX 86 (no musts). Fixed: filled-only hearts, chips on one row, night saffron soft #6b3c00 (measured 6.1:1), RTL tilt, #how focus target. Declined: redraw mark (locked), coral in hero (D-BR.6).
- 22:13 r04: brand 77, code 82. Fixed: header rules moved out of global.css, on-brand tokens, closer focus ring, -webkit-mask, chips as connected steps, smaller section heads, whole hero in the 390 fold, clean closer radius.
- Open for 3c+: desktop hero is a plain split; light world tints read faint; stickers lack a sticker cue; privacy list still a list. Best so far: r05 (not re-scored). Stills: `stills/r04/`, `stills/r05/`.
- 22:45 Step 3c legal pages: shared layout, world-tinted "In short" slip. Review 80; fixed four over-claims (key copy with recovery, full plaintext scope, session on app open, app data not hosting in Frankfurt). Stills: `stills/step3c/`.
- Step 4a (unlocks, select, readability): audit script flags text <14px, AA contrast, targets <44px per screen. Before: give 26 small texts, 104 small targets; after: 1 (tiny badge) and only chart dots. Found and fixed: season dots never filled (specificity). Review 84, no musts.
- Step 4b (starter path): critic 78. Fixed: step 3 waiting line, gate on first load, ring 3 cycles, 'Hide first steps' label, aria-current on the button. Check-on-fill contrast measured 6.3+ light, 8+ dark.

## Walkthrough round (mobile space + kinds)

- Two-phone walk at 390px with `e2e-local/walk.mjs`; stills in
  `cook/stills/walk1..5`. Wish title width 121px -> 200px; no overflow;
  remaining audit flags: "Edit my name" inline link, one 18px icon.
