# UI audit: why the 2D museum looks thin next to the 3D one

Branch `feat/ui-pass`. Pages checked at 1440x900 and 390x844 (real device emulation over the Chrome DevTools protocol, first-visit questions skipped): `classic.html`, `room.html?id=I.4` (the same glass panel the 3D museum opens), `passport.html`, `freeplay.html`, `desk.html`, `certificate.html`. `index.html?open=I.4` was tried too, but headless Chrome never finished placing the 3D exhibits, so the panel did not open there; room.html runs the same `.gbp` panel.

Screenshots (not committed, they are large PNGs):

| Page | Before | After |
| --- | --- | --- |
| Classic lobby | `review/ui-shots/before/classic-1440.png`, `classic-390.png` | `review/ui-shots/after/classic-1440.png`, `classic-390.png` |
| Room panel (I.4) | `review/ui-shots/before/room-1440.png`, `room-390.png` | `review/ui-shots/after/room-1440.png`, `room-390.png` |
| Passport | `review/ui-shots/before/passport-1440.png`, `passport-390.png` | `review/ui-shots/after/passport-1440.png`, `passport-390.png` |
| Freeplay | `review/ui-shots/before/freeplay-1440.png`, `freeplay-390.png` | `review/ui-shots/after/freeplay-1440.png`, `freeplay-390.png` |
| Visitor desk | `review/ui-shots/before/desk-1440.png`, `desk-390.png` | `review/ui-shots/after/desk-1440.png`, `desk-390.png` |
| Certificate | `review/ui-shots/before/certificate-1440.png`, `certificate-390.png` | `review/ui-shots/after/certificate-1440.png`, `certificate-390.png` |
| Room panel, Learn step after a guess (gilt Continue) | not taken | `review/ui-shots/after/room-step2-1440.png`, `room-step2-360.png` |
| 3D museum (landing only) | `review/ui-shots/before/museum-1440.png` | not retaken |

## What makes it look flimsy

### 1. Frames are hairlines
- Almost every frame is `1px solid var(--gold)` or a 1px `--gold-line` ring at **55% alpha**, then a 3-4px inset. At 1x that is a faint brown line, not gilt. The room panel, its answer buttons, the room number plate, signs, the toast, the quiz options and the widget boxes all use it.
- `--frame-gilt` (plinths, rank card, judge card) was a 1px 55% line + a 1px 35% line. On the passport rank card it disappears into the marble.
- Nothing has a shaded side: no reveal under the gold, so the gilt never looks raised.

### 2. Surfaces read flat
- `--veins` alphas were 6-10% (one 22% white). On the ivory marble the veins are barely there, so plinths look like beige paper.
- `--grain` (walnut) was 2.5% light / 5% dark stripes: the header, buttons and panel look like flat dark brown, without the sheen of polished wood.
- `--stone-veins` on walnut and wing colors was 4-7%: invisible.
- The panel's steps band and footer were a flat 35-45% black wash.

### 3. Type goes too small
- `--t-xs` was 12px and is used for card ids, meta lines, slider ends, casefile meta, builder counts, punches. `.punch` was **11px** (`0.6875rem`, site.css ~535) and `.gbp-card__text` 12px (panel.css ~481).
- `--t-sm` 14px carried most UI labels; next to 17px reading type and big Cinzel titles the small type looked weightless.
- The answer-letter discs in the panel used 14px Cinzel inside a 36px ring.

### 4. Radii and edges
- `--r-sign` 2px and `--r-paper` 3px, plus many hard-coded `2px`/`1px`/`3px` radii in panel.css and widgets.css: corners look like cut card, not carved stone or cast metal. Some parts used 6-8px (`.gbp-digit`, `.gbp-card__art`), so shapes were inconsistent.

### 5. Buttons and controls
- `.btn--ghost` was transparent with a 1px line: on marble it read as an outline, not a plaque.
- Header tools (Read aloud, Calm mode) were 1px rings on transparent.
- The panel's close and expand buttons were 1px 55% rings on transparent: the most-used controls looked like the weakest.
- The disabled Continue button was the gold button at 35% opacity, a muddy olive that looks broken, not "not yet".
- Hover states mostly changed only the border color; there was no lift and little press.

### 6. Hard-coded colors (breaks the tokens rule)
- **panel.css: 44 hex values** (its own ivory-on-walnut palette, three copies of the gold gradient `#E4CA88 / #A4823A`, `#EFEAE0`/`#241811` marble, `#1A120C` sticky footer, `#120C08` lock).
- **site.css: 8 hex values** (body gradient stops, `.btn:hover` `#4A3527`, plinth edge, ticket, inputs, gold punch).
- **widgets.css: 2** (slider thumb gradient).

### 7. Motion
- The panel already unfolds from its exhibit (`unfold`) and steps turn like pages (`turnPage` + `settleIn`), but the **first** step appeared all at once.
- Buttons had the sheen on hover but no lift; answer options, sorter cards and story choices did not respond to hover or press at all.

### 8. Consistency
- Three gold-button recipes (site `.btn--wing`, panel `.gbp-btn--wing`, panel `.gbp-xp`) and three marble recipes (`.gbp-idea`, `.gbp-card__face--front`, `.gbp-ticket`) with slightly different stops.

## What changed

**Tokens (`css/tokens.css`, existing lines plus one block in the glass section):**
- `--gold-line` 55% to 78%. New `--gilt` / `--gilt-hover` gradients and `--gilt-pale/-hi/-lo/-dark` stops, so every gold surface is one recipe.
- `--frame-gilt`: 2px gold, a shaded reveal, an ivory margin, an engraved inner rule and a lit hairline. New `--frame-gilt-dark` and `--press`.
- `--veins` doubled in strength with two more veins and soft clouding; `--stone-veins` doubled; `--grain` gets stronger stripes, wider figure and a sheen band; `--bevel-dark` deeper.
- Type floor: `--t-xs` 12 to 14px, `--t-sm` 14 to 15px.
- `--r-sign` 2 to 4px, `--r-paper` 3 to 6px.
- New `--case-*` tokens for the ivory-on-walnut palette inside the panel, `--walnut-hover`.

**Panel (`css/panel.css`):** no hex left. 2px gold border with an inner reveal and engraved rule; head is a lit walnut cornice over a double gilt rule; steps band is sunk into the case; footer is a walnut base under a gold rule. Close and expand are gilt-rimmed walnut bosses that turn gold on hover, lift, press in, and the close cross turns a quarter. Answer options are solid walnut plaques with a gold edge that lift on hover and press on click; letter discs are larger and bevelled. Continue is cast gilt with a lit top and dark foot; disabled is now an engraved, dashed, unlit plate (readable, clearly waiting). Ghost buttons are solid walnut. Key-idea tablet, reward ticket, card face share the marble recipe with a 2px gilt edge. Lock digits are 2px gilt wells.

**Site (`css/site.css`):** no hex colors left (mask `#000` stays: it is a mask, not a color). Header cornice is 2px gold with a lit and a shaded line; the current nav item gets a gilt underline and glow. Header tools are walnut plaques with a gold edge, gilt when pressed. `.btn` is grained walnut with engraved type, lifts on hover with a brighter gold inner ring, presses in. `.btn--ghost` is now an ivory marble plaque. Signs, toasts, footer wing panels get the 2px gilt frame; footer wing panels lift on hover. Quiz options lift and press; notices, feedback and tickets get veins and bevels. `.punch` uses the 14px floor.

**Widgets (`css/widgets.css`):** shared finish only. No hex. Sentence box is a gilt-framed well, sorter cards and story choices lift and press, bins and piles are sunk, fields have a gold underline and inset shade, radii follow the tokens.

**Motion (`js/panel.js`, two lines):** the first step's pieces now `settleIn` one after another as the panel opens (after the unfold on the 3D museum, sooner on room.html). All new motion is scaled by `--motion` or goes through `js/motion.js`, so calm mode and reduced motion stop it.

## Checks
- No horizontal scroll at 390px on every page checked, and at 360px on the room panel's Learn step (`scrollWidth - clientWidth = 0`).
- No console errors or exceptions on any checked page, before or after.
- Contrast: all new text pairs are existing token pairs (walnut ink on walnut, ivory on walnut, walnut on gilt). The disabled button text is `--case-ink-faint` (#B9AA8F) on near-black, above 7:1.

## Not done
- `css/pages/*.css` (passport tiles, freeplay mode cards, desk) were out of scope for this pass; they inherit the new tokens (frames, veins, radii, type floor) but keep their own layouts.
- The comic section of `css/learn.css` and the `.mu-card` section of `css/museum.css` were left to their owners.
