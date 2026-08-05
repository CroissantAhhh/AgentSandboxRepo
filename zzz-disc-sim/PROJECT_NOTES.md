# zzz-disc-sim — project notes

A local, plain HTML/CSS/JS web app that simulates Zenless Zone Zero's Drive Disc
gacha mechanics and calculates rolling statistics, styled to look like the
game's actual in-game UI (based on real screenshots the user provided, not
official assets — no ripped fonts/icons/textures).

No build step, no dependencies except one Google Font. Run with
`python3 -m http.server <port>` from this directory and open in a browser.

This project is standalone — its own `agents.py`/`run.py`/`.venv`, not
shared with `intro-project` or any other project in this repo. To hand
work to an agent that already knows this project's conventions:
`source .venv/bin/activate && python run.py coder "<task>"` (the `coder`
agent reads this file first).

## Files

- `data.js` — stat tables. `SUBSTATS` (10 substat types: label, type
  flat/percent, `perRoll` S-rank value). `MAIN_STATS` (labels only — main
  stat value is fixed by level, doesn't roll). `MAIN_STAT_POOLS` (per slot
  1-6; slots 1-3 are each a single fixed stat, slots 4-6 have 5-6 options).
  `INITIAL_FOUR_SUBSTAT_CHANCE = 0.2` and `UPGRADE_MILESTONES = 5` (levels
  +3/+6/+9/+12/+15) are explicit assumptions, not confirmed game data.
- `engine.js` — `rollNewDisc(slot)` picks a main stat, applies the
  "duplicate rule" (a substat can't match the main stat's type), picks 3 or
  4 initial substats, then fills the 5 upgrade milestones (reveal a new
  substat if under 4, otherwise enhance a random existing one). `matches()`
  checks slot/mainStat/substat-min-rolls against a target. `substatValue()`
  formats a stat's total value.
- `app.js` — all DOM wiring. Three tabs: **Simulator** (roll once / roll
  until match, 2,000,000-attempt cap, keeps last 10 in a history grid),
  **Bulk Roll** (roll a batch, random or specific slot, highlights matches),
  **Statistics** (200,000-trial Monte Carlo; toggle between "you pick the
  slot" and "random slot each drop" — the latter multiplies in a 1/6 slot
  chance). A shared "Target" builder (slot + main stat + desired substats
  with per-stat min-roll requirements) feeds all three tabs.
- `index.html` / `style.css` — the actual styling.

## Design language (established through direct user feedback — don't redo this without reason)

- **Not** ZZZ's promotional/angular/halftone style — the actual in-game
  Tuning screen (which the user screenshotted) is dark **rounded** panels,
  bold white text, gold (`--zzz-gold: #f5c518`) used sparingly for
  rarity/selection/match only. No cyan, no clip-path polygons, no skew.
- Font: **Baloo 2** (Google Fonts, weights 600/700/800) — a bold rounded
  geometric sans chosen to approximate the game's chunky lettering. Falls
  back to system bold sans-serif offline.
- Disc cards: circular slot-number badge, gold "S" rarity badge, small
  CSS-drawn circular gradient "disc" icon (radial-gradient, approximates
  the record-shaped item art), substat rows as dark pill shapes
  (label left, value right, both bold white). Each substat shows a small
  gold `+N` badge = roll count **beyond** the first appearance (base roll
  doesn't count; hidden entirely when N=0) — this exact convention came
  from a real screenshot the user provided.
- A `.compact` card variant (smaller padding/font, icon hidden) is used in
  the history/bulk-roll grids, which are `display:grid;
  grid-template-columns: repeat(auto-fill, minmax(...))` for responsive
  multi-column packing.
- Slot picker: a custom hex/flower-shaped cluster of 6 circular buttons
  around a decorative center hub (`.wheel-panel` / `.slot-wheel` /
  `.slot-btn` / `.slot-pos-1..6` / `.slot-hub`), built to match a real
  screenshot of the game's controller-style Tuning UI. Backed by a hidden
  `<select>` for state — `buildSlotWheel()` in `app.js` syncs clicks to it.
  Buttons must stay fully inside `.wheel-panel`'s bounds (this broke once
  from negative-offset positioning; fixed by widening the panel instead).
- Main stat picker: a **custom-built dropdown** (`.custom-select`,
  `#main-stat-dropdown`), not a native `<select>` — native `<option>`
  popups can't be reliably restyled cross-browser (that's why this exists).
  Backed by the same hidden-`<select>`-as-state-store pattern.
- Number inputs (`min rolls`, `Count`) have native spinner arrows hidden
  via `-webkit-appearance`/`-moz-appearance` — they clashed with the pill
  shape.
- Layout: `.main-layout` is a flex row — `#target-builder` as a
  ~340-400px sidebar, `.tab-area` flexing to fill the rest. Root
  `font-size: 20px` (bumped up from default 16px after user feedback that
  text was too small on a large monitor) scales all `rem` sizing globally.
  This desktop layout is untouched by anything below `@media` in
  `style.css` — nothing outside a media query was changed to add mobile
  support.
- **Responsive breakpoints** (`style.css`, bottom of file): `index.html`
  now has a `<meta name="viewport">` tag (it was missing, which alone
  made phones render the whole desktop layout zoomed out — likely the
  main cause of the "everything too large" narrow-screen complaint).
  `@media (max-width: 860px)` drops `.main-layout` to a single column
  (sidebar full-width above the tabs) rather than letting flexbox squeeze
  both columns thin. `@media (max-width: 520px)` shrinks the root
  font-size to 16px, tightens section/body padding, lets `.tabs`/
  `.actions` wrap instead of overflowing, and tightens the disc-card grid
  `minmax()`. The slot wheel (`.wheel-panel`, `.slot-btn`, `.slot-hub`,
  `.slot-pos-*`) was refactored to size itself off CSS custom properties
  (`--wheel-size`, `--wheel-btn-size`, `--wheel-hub-size`,
  `--wheel-hub-inset`, `--wheel-edge-gap`, `--wheel-side-gap`,
  `--wheel-side-inset`) defined on `.wheel-panel` with the same defaults
  as before, so the phone breakpoint can just override the variables to
  shrink the whole wheel (~260px → ~190px) with buttons staying correctly
  positioned/proportioned and inside the panel bounds — don't reintroduce
  hardcoded px values on the wheel pieces, or the mobile override breaks.

## CI: responsive check

`.github/workflows/zzz-disc-sim-responsive-check.yml` (repo root, not in
this directory — GitHub requires workflows there) runs on every PR that
touches `zzz-disc-sim/**/*.html` or `**/*.css`. It's **not** an LLM
agent — the user explicitly chose free/programmatic checks over a
Claude-vision-reviewed version (which would need a paid `ANTHROPIC_API_KEY`
in CI, since GitHub's runners can't use the local subscription login).

`checks/responsive-check.js` (Playwright, `package.json` in this dir
declares it as the only dependency) loads the app at 5 representative
sizes (iPhone SE, iPhone 14 Pro, iPad, a laptop, a desktop), exercises
Simulator/Bulk Roll/Statistics tabs and the main-stat dropdown, and after
**each** UI state checks for horizontal overflow (`scrollWidth` and every
element's right edge vs. viewport width). Screenshots are always saved to
`checks/screenshots/` (gitignored locally, uploaded as a CI artifact).

Important: inactive tabs are `display:none`, and elements with zero
rendered size are skipped by the overflow check (to avoid false positives
on genuinely hidden elements) — so overflow has to be checked while each
tab is actually the active one, not just once at the end after switching
away. This is not hypothetical: the first version of this script checked
only "after all interactions," which silently missed a deliberately
injected 2000px-wide element because it was on a tab that got hidden by a
later step. Confirmed by testing.

**Rule: no scroll on initial load.** `checkFitsWithoutScroll()` in
`responsive-check.js` fails the check if
`document.documentElement.scrollHeight` exceeds the viewport height, at
every tested size — checked only on **initial load**, before any
interaction. This is a deliberate scope limit, not an oversight: once
dynamic/unbounded content exists (e.g. up to 200 bulk-rolled disc cards),
no fixed layout can guarantee zero scrolling, so the rule can only
meaningfully apply to the base skeleton UI.

Getting all 5 sizes to genuinely fit (measured, not assumed — the page
needed ~1180-1230px of height before this, which didn't even fit the
1080px desktop size) required a real change, not just CSS trimming: the
"Desired substats" checklist (`<details class="substat-disclosure">` in
`index.html`, `#substat-count` span updated by `updateSubstatCount()` in
`app.js`) is now collapsed by default — it was ~800-1000px of the ~1000px
Target sidebar on its own. The `@media (max-width: 520px)` breakpoint also
got tighter (banner/section/heading margins) to close the remaining ~50px
gap on the smallest tested phone (iPhone SE, 667px tall). If you add
content to the always-visible skeleton (not behind the disclosure or a
tab), re-run the check locally — it's easy to blow the budget again,
especially on the 667px-tall breakpoint which has almost no slack.

**Landscape phones needed a separate fix, found via a real user
screenshot after the above shipped.** Portrait-only testing missed an
entire class of viewport: landscape phones (e.g. 667x375) are wide enough
to dodge the width-based stacking breakpoint but nowhere near tall enough
to actually stack Target above the tabs. Two distinct bugs came out of
debugging this — both are load-bearing, don't revert either without
re-reading this:

1. **`.main-layout` must be `flex-wrap: nowrap`, not `wrap`.** With
   `wrap`, the browser decides whether to break onto a new line using the
   items' raw `flex-basis` sum (340+600=940px) vs. the container width —
   this happens *before* any `flex-shrink` resolution, so `min-width: 0`
   cannot prevent it. Below ~1050px combined width, `.tab-area` would
   silently wrap onto its own line below `#target-builder` even though
   `flex-direction` was still `row`, producing the exact "sidebar
   stretched wide with dead space" look this file already warned about
   once. The intentional column-stacking case is handled entirely by the
   explicit `@media (max-width: 860px) and (min-height: 600px)` rule —
   the `min-height` condition specifically excludes landscape phones from
   that rule, since stacking sums both sections' heights while row
   layout only needs the taller one.
2. **`#target-builder` must NOT have `min-width: 0`** (unlike
   `.tab-area`, which still needs it). This card's real minimum width is
   set by the 260px wheel — shrinking the container below that just
   makes the wheel overflow into `.tab-area` instead of the container
   shrinking gracefully. Default `min-width: auto` (i.e. omit the
   property) respects that intrinsic minimum instead.
3. **`.tabs { flex-wrap: wrap }` had to move out of the `520px`-width
   media query into the base rule.** Once `#target-builder` legitimately
   gets narrow at landscape widths (down to ~230-320px, well above the
   520px breakpoint), `.tab-area` gets squeezed too, and the three tab
   buttons need to wrap without a width-based media query gating that.

A dedicated `@media (max-height: 500px)` block (separate from all the
width-based ones) handles the actual size reduction for short viewports:
drops root font-size to 15px, hides the disclaimer paragraph outright,
and shrinks the wheel/padding/buttons further via the same CSS-custom-
property mechanism the width breakpoint uses. `checks/responsive-check.js`'s
`DEVICES` list now includes two landscape entries
(`iphone-se-landscape`, `iphone-14-pro-landscape`) specifically so this
class of bug can't silently regress again.

## CI: full responsive/accessibility rule set

The check was expanded from just overflow+fit to the full rule set in
`checks/RESPONSIVE_RULES.md` — read that file first, it's the actual
source of truth (given verbatim by the user) and explains what's
automated vs. manual-only per section. Summary: `DEVICES` in
`responsive-check.js` now matches the requested 320/390/412/768/1024
(portrait + landscape) plus laptop/desktop kept from before (10 total).
New automated checks: touch-target size (44x44px min), element overlap,
minimum font-size (12px), form label association, WCAG-ish color
contrast (4.5:1 normal / 3:1 large text), and focus-visible-on-keyboard-
focus. The "Visual Review" section of the rules is NOT automated (can't
be, by the rules' own definition, and by the earlier explicit
free-CI-only decision) — do it manually via `checks/screenshots/*.png`
when you want it covered.

**Two real bugs the first pass of this expanded check surfaced, both
worth knowing about before touching related code:**

1. `#substat-checklist { display: grid }` was an **ID selector** setting
   `display` on a direct child of `<details>`. A non-important author
   rule on a `<details>` child overrides the browser's native "hide
   contents while closed" behavior, regardless of specificity — this is
   a genuine, confirmed (tested in isolation) CSS gotcha, not
   Chromium-specific. The checklist was silently rendering at full
   height (~517px) even while visually collapsed, which is what made
   most of the overlap/overflow noise in the first check run — none of
   it was really about landscape phones, it was this. Fixed by making
   `display: none` explicit and only setting `display: grid` under
   `.substat-disclosure[open] #substat-checklist`. **If you ever add
   another `<details>` disclosure, scope any `display` override to
   `[open]` the same way, or it'll silently misbehave the same way.**
2. The stacking media query's `min-height: 600px` misclassified 320x568
   (iPhone SE1-class, genuinely portrait) as "too short to stack,"
   forcing row layout onto a 320px-wide viewport. Changed to 500px — it
   sits in the real gap between the shortest tested landscape height
   (430px) and shortest tested portrait height (568px). If you add a
   device with a height between those, re-verify this threshold still
   separates them correctly.

**Touch-target compliance (44x44px) directly fights the "no scroll on
load" rule at the smallest sizes** — there's very little slack left.
Getting `mobile-320` and `mobile-320-landscape` to both pass required:
hiding the disclaimer at `max-width: 520px` too (previously only hidden
at `max-height: 500px`), recalculating the wheel's geometry around a
44px floor (not just bumping the button-size variable — the panel size
and position offsets are hand-tuned against a specific button size, see
the comments on `.wheel-panel` in both breakpoints), and adding an `h1`
shrink to the height-based breakpoint (previously only the width-based
one shrunk it — a landscape phone can be wide enough to dodge that
entirely while still being short). **If either constraint (44px touch
targets, zero-scroll skeleton) needs more room in the future, something
else has to give — there is no more free space at 320x568 or 568x320.**

## Known gaps / open work

- `data.js` values are approximate (community wikis, not verified against
  official/datamined sources) — flagged to the user already, don't
  "fix" this without being asked.

## Workflow notes

- The user iterates via screenshots of the running page — screenshot in,
  specific visual complaint or reference image, targeted CSS/JS fix out.
  Keep changes scoped to what's asked; don't redesign unrelated parts.
- After any change, it's good practice to run `node --check app.js` (no
  test suite exists) and confirm via `curl` that the dev server is serving
  the updated file.
