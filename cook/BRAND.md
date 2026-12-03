# Endeary brand

The brand for the redesign. Product rules stay in `DESIGN.md`; this file
holds the identity and how to apply it.

## Idea

Endeary is a two-person habit of noticing. One partner sees something
lovely, says it in a short note, and a heart travels across. Nothing is
counted against anyone.

- **Promise:** the small things get said.
- **Core metaphor:** a mirror. Two people facing each other, each
  noticing the other. Nothing is owed back.
- **Tagline:** "Say the small things." Hero pair: "Notice the small
  things. Tell them."
- **Avoid:** dating apps, gamified trackers, greeting-card cuteness,
  wellness beige, therapy seriousness.

## Audience and feeling

Couples and close friends, 25 to 45, phones first, short sessions in
the evening or right after a moment happens. They should feel seen
and a little delighted, never graded.

Personality: warm, candid, playful, grown-up. Like a friend who points
out the nice thing you did.

## Voice

- Short sentences, second person, plain verbs: "Say it", "Send a heart",
  "Ask for this".
- Name the feeling, never the mechanics: "Ada noticed", not "+3 points".
- No scores, streaks, levels, "performance", "earn", "karma".
- No em dashes; use a full stop or a comma.
- Polish later (endeary.pl): same tone, informal "ty".

## Mark: the quote heart

A closing speech mark (fat round head, tail sweeping down) and its
mirror image, side by side on a vertical axis. The heads are the
lobes, the tails meet in the point: it reads as a heart first, the
speech mark second.

- The speech mark means saying it; the mirror means two people facing
  each other; the heart is what the two make together. Copy never
  calls it "speech marks" (a mirrored closing mark is not a true
  opening mark).
- Left half rose, right half saffron. The heads overlap by about a
  third of their width, so a clear coral lens shows at the top: the
  "third thing" the two make. That split and lens are the ownable part.
- Tails meet in one shared point; only a hairline split runs between
  them. One mark at every size; the lens stays visible from 24px.
  Below that (favicon 16px) it is a two-colour heart, which is fine.
  The hairline split shows from about 64px; smaller sizes must render
  it closed (no blurry seam). Check the 16px favicon on a real tab
  strip: the saffron half has the least contrast on blush milk.
- One-colour versions: ink on canvas, canvas on ink.
- Wordmark: "endeary", lowercase, display face at heavy weight, tight
  tracking. The mark sits left of it or alone.
- Built in SVG from two identical paths, one mirrored with a transform,
  so the symmetry is exact. Source: `cook/mark.svg`.
- Wordmark ownability (Mona Sans is also GitHub's face): test widths
  in step 3; if it reads as a dev tool, draw a custom "y" whose tail
  ends in the mark's point.

## Colour

Bright and saturated, never grey, never beige. Hue families stay fixed
across themes; each world has a vivid tone (shapes only), an ink
(text, ≥ 4.5:1) and a soft tint (fills). Contrast measured on canvas.

| Role | Day | Night |
|---|---|---|
| Canvas | `#FDF6F7` blush milk, cool side | `#1C0A0F` garnet night |
| Surface | `#FFFFFF` | `#2B1219` |
| Ink | `#2A1014` garnet ink (16.7:1) | `#FFF1EE` (17.3:1) |
| Muted ink | `#73505A` (6.5:1) | `#D4AEB4` (9.6:1) |
| Brand coral | `#FF5A3C` vivid, shapes only | `#FF7A5C` |
| Give, rose | `#E23D5F`, ink `#B4244A`, soft `#FFE1E7` | `#FF8FA6`, soft `#4A1A26` |
| My wishes, saffron | `#FFB321`, ink `#8A5300`, soft `#FFEDC2` | `#FFC95C`, soft `#5A3000` burnt amber |
| For partner, teal | `#1E9E86`, ink `#0E6B59`, soft `#D2F1E8` | `#5FD6BC`, soft `#103A32` |

- Vivid tones never carry text (they fail 4.5:1 on canvas). Text in a
  world colour uses that world's ink.
- One primary per screen. Landing and neutral screens: canvas text on
  garnet ink pill (16.7:1). Inside a world: white on the world ink
  (rose 6.4, saffron 6.3, teal 6.4:1). Night: garnet on the world's
  vivid tone (≥ 8.8:1). Never white on vivid rose.
- Coral is the brand tone and never text (any dark coral ink is
  indistinguishable from rose ink). It owns the shapes of the
  landing's big moments: the mark, the lens, large fields with a
  meaning (a mark crop, a slip). Never a decorative blob or circle.
  Rose stays the Give world's colour inside the app.
- The three worlds keep their meaning: Give = rose, My wishes =
  saffron, For partner = teal (was sage; brighter, same role).
- No purple, no gradients as decoration. One allowed blend: the coral
  overlap where rose meets saffron.

## Type

One family, **Mona Sans** (variable weight + width, OFL, self-hosted,
latin and latin-ext for Polish). The system comes from its axes, not
from a stack of families.

- Display and wordmark: width 112 to 125, weight 800, tight tracking.
  Wide and heavy reads warm and loud without shouting.
- Headings: width 105, weight 700. UI and body: width 100, weight 400
  to 600, 15 to 17px.
- Heart notes: italic, one size up, in the sender's world ink. The
  partner's voice comes from colour, slant and scale.
- Scale: display clamp(2.75rem, 11vw, 6rem), tight line height 0.95;
  body 1rem / 1.55. Numbers in the balance use tabular figures.
- No uppercase tracking labels, no monospace.

## Shape and texture

- Soft but confident: 20px cards, full pills for actions, 12px inputs.
- Notes are slips: small cards with one soft torn edge. Wishes are
  round-cornered stickers. Neither looks like a ticket or a receipt.
- Hearts are the brand heart path, filled, in world colours.
- Big colour fields over thin lines; flat colour, soft shadow only on
  lifted things (sheets, the card in your hand).

## Motion: pass and reflect

- Pairs from opposite sides meeting in the middle: only the hero and
  the moment of sending, so it stays special.
- A sent heart travels across the mirror axis to the partner side and
  settles. One heart, no burst.
- Easing: travel `cubic-bezier(0.22, 1, 0.36, 1)` 500 to 700ms; small
  pops `cubic-bezier(0.34, 1.56, 0.64, 1)` 180 to 320ms.
- Landing: a hero where two notes swap across the mark; one or two
  scroll-driven moments (CSS `animation-timeline: view()` behind
  `@supports`) where the story needs them, not on every block.
- App: view transitions between worlds, the travelling heart on send.
  The balance changes without counting animation (no scoreboard
  energy). Only transform and opacity.
- Reduced motion: fades only, no travel.
- Banned: floating icons, particles, bursts, orbs, rings popping out,
  parallax for its own sake, number tickers.

## Privacy mode (§15)

The app's eye toggle uses the mark: open = full colour, closed = the
outline of the mark in muted ink, lens empty. Same icon, two states.

- Veiled note: the slip keeps its shape and world colour; the text
  becomes three soft rounded bars in the world's soft tint, with the
  closed mark small in the corner. Sender and time stay visible.
  The bars never shimmer or pulse, so they cannot be mistaken for a
  loading skeleton.
- Every veiled item carries a short label, "Hidden. Tap to show.", for
  sight and screen readers (§15d asks for explicit text).
- Veiled wish: the sticker shows its back: plain world soft tint, a
  folded corner, the closed mark centred. Title and cost hidden.
- No emoji placeholders anywhere.

## Imagery

Code only: shapes, hearts, tickets, the mark, real UI. No stock photos,
no drawn people. Illustrations use the three world colours on canvas.
