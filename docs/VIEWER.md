# The preview window

Geometry, states, handles, dragging, zoom, the status bar, the context menu. The citable IDs are
in [`../INTERACTION.md`](../INTERACTION.md); headings here carry the `E` id that owns them.

## Two states: hover → placed

- **Hover** — opens beside the pointer. Held open by ONE thing: the pointer being over the source
  image. Leaving it cancels **at once**, no grace period. A wheel belongs to the PAGE: it scrolls,
  and the scroll takes the preview down.
- **Placed** — one press (click, drag, or corner grab — all the same gesture, decided on the
  **press**). Held open by NOTHING; ends only on Escape or a click outside. Position is free, the
  wheel is the window's, the page underneath stays readable and scrollable.

**Exactly one thing holds the preview open at a time, and leaving it ends the preview.** Earlier
versions let both the image and the preview hold it, and every reported hover bug came from that
blur. A third rung (`detached` — dragged aside but still dying when the pointer left) was removed
in v0.28.0 for the same reason: a window you positioned deliberately must not vanish on its own.

Because a drag and a click reach the same state, decided on the press, there is nothing to tell a
3 px wobble from a real drag — **do not reintroduce `DRAG_SLOP`/`justDragged`.**

**Right-click does not dismiss a placed window, and that is deliberate.** The right button belongs
to the browser there, because its menu is the only thing that can Save or Copy the picture. Use
Escape or a click outside.

### Placed is NOT modal · `E2` · `E13`

`.dim` is transparent and exists for one job: catching the dismissing click before the page acts
on it.

- **The page still scrolls.** Only a wheel *over the frame* is claimed; one over the backdrop finds
  no scrollable ancestor until the document.
- **Dimming would fight the point** — you place a window to compare it with what is behind it.
- The dismissing click is swallowed at **window capture**, not by the backdrop's handler: the
  backdrop is inside the shadow host, so capture reaches `document`/`body` first and a page
  listening there would see a phantom click. Use `e.composedPath()[0]`, **not** `e.target` —
  outside the shadow tree the target is retargeted to the host.
- A click outside usually lands on the thumbnail, so it suppresses (`E2`).
- **A click off a pinned window only closes it (`E70`, narrowed v0.313.0, user).** Nothing under the pointer gets the press — not a link, button or field — except another userscript's docked widget (`[data-us-dock]`, e.g. Forum Stumbler's ▶ next page), where `thruSync()` sets `.dim.thru` (pointer-events none). Decided before the press, because a press already on the backdrop cannot be redirected: on mousemove, trusted mouseover, and in `layout()` from `twPtr`.

`bottomReserve` is retired: `usableHeight()` is now just the viewport, floored at 64 px because the
Browser pane reports `clientHeight` 0 while hidden. It survives as the single answer to "where is
the bottom", so the size cap, the opening position and `clampPosition()` cannot disagree.

### Suppression is armed by where the POINTER is, not by the dismiss · `E44`

`dismiss()` arms `suppressed` only when the pointer is over the source picture at that moment
(`stillUnderPointer`), not unconditionally from `active`.

**`onOut` is the only thing that lifts it.** Armed with the pointer somewhere else, no `mouseout`
for that picture is ever coming: the flag survives the next *entry*, `onOver` refuses on
`el === suppressed`, and only the leave after that clears it — so the picture takes **two** visits
to come back. Hover previews never hit this (the pointer leaving the picture cancels them, so
`active` is null by then); a **placed** window does, because it outlives hover entirely and can be
dismissed from anywhere on screen. Fixed v0.77.0.

The two cases the rule has to keep apart, both real:

- **Dismissed by clicking the thumbnail itself** (`E2`, the common case): the pointer *is* on it,
  so it suppresses, and hovering it again is refused until you leave. Without that the click that
  closed the window re-opens it on the next mouse movement.
- **Dismissed with the pointer elsewhere** — the ⊘ and ▶ buttons, a backdrop click away from the
  source, a right-click on a window that has been dragged off its thumbnail: nothing to suppress,
  because you are not standing on the thing that would re-open.

**The leave that lifts it may come from a child.** `mouseout` fires on the deepest element the
pointer was over, so a background-image element with a caption inside it reports the leave on the
caption. `onOut` tests `suppressed.contains(e.target)`, as the `active` branch below it always
did; testing `e.target === suppressed` left the picture refused until a leave from its own bare
area. Found v0.78.0.

### The bottom gap is bigger than the other three · `STATUS_TIP_H`

Every side keeps `EDGE_GAP` (4 px) clear; the bottom keeps `bottomGap()`: `EDGE_GAP`, plus `STATUS_TIP_H` only
under `keepClearStatus` (v0.315.0, default off, user: most people do not use the link bar, and it covering a
picture is cosmetic). The browser paints the link target over the bottom-left of the viewport. Flat pixels,
not a fraction: the strip is a fixed height.

**This is not `bottomReserve` coming back.** What was retired was a *setting* — a knob in the same
sweep as `maxWidthPct`, `maxHeightPct` and `dimOpacity` — and the invariant the retirement bought
was that only one expression decides where the bottom is. `bottomGap()` keeps that: `viewportBox()`
(the opening size) and `clampPosition()`'s hover branch both call it, so they cannot disagree.

The gap only binds a **hover** preview. `clampPosition()`'s placed branch is `KEEP_ON_SCREEN` and
lets a window sit wherever it was put, tip or no tip. The loading ring is nudged up by the same
amount, since it is a hover-time thing too.

### The status bar stays off the ◀ ▶ widget · `E69`

Superseded by v0.315.0: see "Widget and link bar vs the window" at the end of this file. The widget no
longer sets a floor under the window; `clearWidget()` nudges instead, and `keepClearWidget` shrinks.

## The wheel grows a PLACED window, about the POINTER · `E22`

`view.fixedW` is the whole of the state:

| `view.fixedW` | set by | `frameW` |
|---|---|---|
| `null` | nothing yet | `max(minFrameW(), min(imgW, growBox().w))` — follows the picture to the ceiling |
| a number | `resizeBy()`, i.e. a **hand resize** | `fixedW` — pinned, whatever the picture does inside |

**Nothing else pins the size. Not placing, not moving.** v0.29.0–v0.33.0 froze it on the move; that
became unreachable once the wheel went back to the page while hovering, because zooming then
requires placing, placing is a press, and a press almost always wanders the 3 px that counted as a
move. Every window was frozen at its opening size and the growth ceiling could not be reached at
all. *(The general shape is worth remembering: a rule correct in isolation was made vacuous by a
change elsewhere, and the symptom was not an error but a capability that silently stopped being
reachable.)*

**Zoom is anchored on the POINTER.** `zoomAt()` holds the pointer at a constant fraction of the
frame, so a growing window expands away from the cursor and a shrinking one collapses towards it.
Holding the frame's centre instead walks the edges past the pointer on zoom-out, at which point
`onPinWheel`'s `pointInPreview()` stops claiming the wheel and zooming out means chasing the window
with the mouse. `zoomCentre()` passes the frame's centre, so `+`/`−`/`0` behave as always — there is
no pointer in a keypress.

**A wheel over a HOVER preview is the page's.** v0.30.0 made it place-and-grow; that stole the
scroll wheel from every hover, since `nudgeIntoReach()` puts the cursor inside the frame. Scrolling
is constant and previewing is incidental to it, so the common gesture wins. The bought gesture
survives one click later.

**`enableWheelZoom()` is called from `place()`, `disableWheelZoom()` from `cancel()`** — not bound
for the life of the script. It is a non-passive capture listener on `window`; while attached, every
wheel event on the page is cancellable for nothing.

`fitScaleFor()` measures against `fixedW` when there is one, so `0` on a hand-sized window fits the
picture to the size that was chosen rather than to the browser window. It is what `0` returns to;
the zoom **floor** is `minScaleFor()` (see below).

**`upgradeViewer()` reads `userSized` against the OLD fit, before recomputing it** — and the test is
`Math.abs(scale - fitScale) > 1e-6`, not `>`, because a view deliberately zoomed *out* is as
hand-made as one zoomed in. Getting either wrong compiles and silently undoes sizing done by hand.

## Free positioning, and the frame as the title bar · `E21`

`clampPosition()` guarantees only that `KEEP_ON_SCREEN` (72 px) stays in view per axis. Deleting it
entirely strands a window dragged off screen, or one at `left: 1500` when the browser is narrowed
to 1200.

`hitRegion()` is three rings: **resize strip, move band, then the middle** (which pans if the
picture is spilling and moves the frame if not).

- **The resize strip STRADDLES the edge** — `RESIZE_OUT` (6 px) outside plus `RESIZE_IN` (6 px) in,
  so the cursor changes as the pointer arrives rather than after it crosses. `hitRegion()` tests the
  window grown by `RESIZE_OUT`, letting `dl`/`dr`/`dt`/`db` go negative so every comparison reads
  the same on both sides. The outer half is carried by **`gripEl`**, an invisible collar between
  backdrop and frame; it gets `hot` in `layout()` and loses it in `hideViewer()`, for the same
  reason the box does.
- **`MOVE_BAND` (13 px) is floored at the drawn ring's thickness** —
  `max(rb + MOVE_BAND, chromeThickness() + borderWidth)`. A painted handle with a dead strip along
  its inner edge is the worst of both. At defaults that is 25 px; the 13 only matters when
  `frameMargin` is small.
- **The move ring exists only while the frame margin is visible** (`chromeVisible()`). Faded, a
  press there falls through to the middle's rule. This is what keeps it from being an invisible
  band — the objection that killed v0.28.0's undrawn move band.

**Edges resize, not just corners**, because the growth ceiling is above 1× so a frame can have no
corner on screen at all. An edge is a whole strip and there is nearly always one visible.

**Geometry, not child elements.** Four corner divs plus four edge divs lands straight in the
`isBoxControl()` capture trap — `onBoxDown` is a capture listener on an ancestor and eats a child's
events first, symptom silence. Deriving regions from `view` also gives one code path for both
states.

A **hover** preview is deliberately not free: it is positioned by the script, so it stays fully on
screen while it fits, and is only stopped from sliding a gap in at an edge once grown past the
window.

### Remembered positions · `E64`

Where a window opens (user's design 2026-11-13, v0.315.0; `position` setting, default `auto`):
**`auto`** centres it in the window, and centres it on the pointer (`nudgeIntoReach`) when the
centred frame would not be under the pointer; `cursor` / `under` are the older beside / under rules;
`remember` reads the persistent `spot` (per site, last drop as fallback; `posKind()`). A browse
step (`commitSwap`) always re-reads the memory: `posLoad('spot')` is the persistent `spot` under
`remember`, else the **tab's** last drop (`sessionStorage` `hoverZoomTabSpot`), else the centre — so
flips migrate back to the centre until the user drags once; then the dropped axes hold for the tab.
A fresh hover still opens by the position rule. A pinned window stays put until the next flip.
Old `last`/`center` values migrate to `auto`. One memory (`spot`; was `tour` + `hover`, v0.312.0).

- **Written only by a drop** (`endDrag` → `posDropped`) of a placed window moved by a drag — see
  the threshold below — and to `spot` (the persistent one under `remember`, else the tab's). Resizes and zooms save nothing.
- **Spec = the widgets' window anchor**: `{x:{m,o}, y:{m,o}}`, the window's start/centre/end point
  `o` px from the viewport's same point, so a different-sized picture grows away from the edge it
  is anchored to. A drop flush with an edge or the centre anchors THERE (a wide picture's centre can
  never reach an outer third, so thirds alone would call a right-edge drop "centre"); otherwise the
  nearest third with the dock's hysteresis (`usDock.zone`). An axis the picture fills, or one the
  drag did not move, keeps the anchor it had — a sideways drag must not re-anchor the top.
- **Snap** (`boxSnap`): per axis to the start and end (`POS_SNAP_EDGE`, 16 px) and the middle
  (`POS_SNAP_CENTRE`, 40 px — the centre is where most things go and was the hardest to find at
  8), nearest wins, only on an axis the drag has moved, computed from the UNSNAPPED position so a
  snap can be pulled out of. Ctrl places freely. **The settings panel's drag uses the same
  function**, so the rules can be tried on it.
- **A drop always stays where it was put, but only a deliberate one is remembered** (`posDropped`):
  an axis is saved only when the drag moved it at least `POS_MOVE_MIN` (40 px) AND the window has
  `POS_ROOM_MIN` (80 px, or 10% of the window) of spare room on it. A picture nearly the window's
  size is janky to position, and nudging it must not overwrite the default (user's call).
- **A browse step re-reads the memory** (`commitSwap` → `posLoad('spot')`), not `view.anchor`,
  so a drop too small to be remembered lasts until the next step and no longer.
- `posApply` keeps the window whole on screen when it fits; `view.anchor` remembers the spec so an
  upgrade and a window resize re-place from it instead of keeping the centre. A hover preview still
  goes through `clampPosition()`, so under `keepClearStatus` it sits `STATUS_TIP_H` higher than the pinned drop.
- **Storage** only under `position: remember`: GM `hoverZoomPos` = `{spot:{sites,last}}`. A site gets an entry only
  when something is dropped there; `last` is the fallback. Otherwise a drop is
  kept in `sessionStorage` (`hoverZoomTabSpot`) for the tab. The user's
  idea of consolidating a common default and storing only exceptions was declined: ~60 bytes a site,
  and a site matching today's default would silently follow a later change.

### The zoom cluster, and the corner anchor that makes it usable · `E34`

The bar carries a slider and the zoom level, in that order, immediately left of the ⊘/AA/▶
buttons. Clicking the level swaps it for a text field in the same 52 px slot.

**The percentage is CSS pixels per media pixel, not screen pixels.** `view.scale` is a plain ratio
of layout units, so at 100% one image pixel occupies one CSS pixel — which equals one screen pixel
only at 100% browser zoom on a 1× display. Audited 2026-09-06 against four hand-measured readings
and the arithmetic is exact every time; a worked example, 480×854 clip on a 1080-tall screen:

| browser zoom | viewport CSS px | reading | media on screen |
|---|---|---|---|
| 100 % | 1080 | fullscreen 126 % | 1078 device px |
| 130 % | 830 | fullscreen 97 % | 1078 device px |

Both readings are right and they disagree, because browser zoom shrinks the CSS pixel while the
screen stays the same size: `(830 − 2·insetY)/854 = 0.97`, `(1080 − 2·insetY)/854 = 1.26`. The
picture is the same physical size in both rows — only the label moves. **A ruler held to the screen
therefore matches the reading only at 100 % browser zoom.**

**The fix is designed and agreed but NOT built** — a `displayScale` setting divided back out of
`devicePixelRatio`. [`ZOOM-UNITS.md`](ZOOM-UNITS.md) holds the formula, the setting, every code
site it touches and its traps; do not re-derive it here.

**The problem the anchor solves:** the frame follows the picture, so a control living on the frame
runs away from the pointer driving it. `zoomAnchored()` nails the frame's **bottom-right** corner —
`view.left`/`view.top` are recomputed from `right`/`bottom` after `reflow()` — while the picture
still zooms about the frame's centre. Those are two separate anchors and `zoomAt()` couples them,
which is why this is its own function rather than a call with corner coordinates.

**Bottom-right and not bottom-left**, because `.cap` is `name{flex:1}` then `meta`, with the
buttons `position:absolute; right:N`. Everything except the filename is already pinned to the right
edge, so a bottom-right anchor freezes the whole cluster; a bottom-left one would freeze only the
filename and leave the slider on the moving end.

The wheel keeps `zoomAt()` (anchored on the pointer, `E22`) and `+`/`−`/`0` keep `zoomCentre()` —
there is no on-screen control to hold still for either.

**The slider steps through a ladder of round percentages — one slider step is one stop.** A linear
track is useless (25 %–3200 % puts 100 % one pixel from the left end), and the log/pow mapping that
replaced it — `zoomPos()`/`zoomScaleAt()`, v0.47.0–v0.51.0 — was right about the *spacing* and
wrong about the *values*: it lands wherever the arithmetic falls, so zooming back in from the left
end read 84 %, 90 %, 95 %, 101 % and 100 % was not on the track at all.

**A ladder longer than the track is the same bug wearing round numbers, and v0.52.0 shipped it.**
That version built 143 stops for a 100 px slider and argued the density was a feature. It is not:
a range input maps pointer x to `round(fraction × max)`, so with more stops than pixels the browser
*cannot* select some of them. 100 % was one of the unreachable ones, and the drag read 92, 94, 98,
105 — round values, inconsistent gaps, no 100 %. **The stop count is capped by the track's pixels;
that cap is the whole design, not a detail of it.**

`ZOOM_BANDS` is the *wanted* step per percent band — 5 up to 200 %, 25 to 500 %, 50 to 1000 %, 100
to 2000 %, 200 to 5000 %, 500 above; 2 below 30 % and 1 below 10 % for a picture whose fit is tiny.
`walkStops()` turns bands into `[lo, …round values…, hi]` plus, per band, its stop count and the log
distance it covered. `fitStops()` then walks the budget down: while the ladder is longer than
`BAR_SLIDER_W - ZOOM_THUMB`, it coarsens the band with the most stops **per unit of log distance**
— per unit of track — one notch along `ZOOM_NICE`. `zoomStops()` caches the result per `lo/hi`
pair, and `zoomIndex()` finds the nearest stop by ratio so a wheeled or typed level parks sensibly.
`syncZoom()` writes `max` from the stop count **before** the value, or the value clamps against the
previous ladder's end.

Four properties this leans on, none of them accidental:

- **Every step divides its own band's ends — and so does its neighbour in `ZOOM_NICE`**, because
  `fitStops()` may coarsen any band by a notch. That is what keeps a boundary (100 % above all) a
  stop reached from both sides. It is also why the bands are 5/25/50/100 and not the 3/15 the
  request opened with: 100 is not a multiple of 3, so a 3 % ladder can only hit it by anchoring to
  25 %, which breaks the moment `lo` is a fit scale instead.
- **Density is thinned where the track is over-resolved, not where the ladder is longest.** The
  naive greedy — coarsen the biggest band — spends the cut on 30–200 %, the range actually being
  used, while leaving the 2000–5000 % band at three stops per pixel. Log distance per stop is the
  honest measure of "too fine", because equal log distance is equal track.
- **The ladder stays logarithmic to within a few percent of the track.** At `maxZoom` 32× it is 76
  stops: 5 % steps to 200 %, then 25s, 50s, 100s, 200s. 25 %→100 % takes 18 of them (24 % of the
  track) against the log mapping's 28.6 %, the low end being slightly favoured by the fixed bands.
- **The budget is deliberately pessimistic.** `ZOOM_THUMB` reserves 20 px of the 100 px slider for
  a thumb measured at ~16.4 px, because the thumb is the UA's and Firefox's is not Chrome's.

The ladder also fixes the arrow keys, which under the old track moved 1/1000 of the range — a
change too small to see. One press is now one round stop.

`lo` and `hi` are exact first and last entries, so the ends stay reachable: dragging fully left
gives the fit scale itself, not a rounded near-fit.

**A 64× ceiling costs the low end its 5 % steps** (`fitStops()` thins 30–200 % to 10s), and that is
the honest trade: 100 px of track cannot resolve both a 256× span and 5 % granularity. Raising
`BAR_SLIDER_W` buys the budget back — the ladder re-fits itself, nothing else needs touching.

**Its low end is `min(fitScale, max(0.25, noBarsScale()))`, not the zoom floor.** `minScaleFor()` is
~0.4 % for a large picture, which would spend most of the track on sizes nobody wants; the fit is
the natural zoomed-all-the-way-out point. Below-fit scales are still reachable by wheel and by
typing, and the thumb simply clamps to the left end there. The high end is
`min(cfg.maxZoom, MAX_SCALE_ABS)`.

**`noBarsScale()` is the letterbox floor, and it is per-picture.** `reflow()` will not shrink the
frame below `minFrameW()` — the width its own controls need, 260 px — so under
`minFrameW() / natW` the frame stops following the picture and centres it instead, with background
showing either side. Measured at the pre-v0.63.0 236 px: a 1600 px picture was clean to 15 % and
letterboxed at 14.5 % (236/1600 = 14.75 %); a 600 px one letterboxed under 39.3 %. Each button
added to the bar moves both numbers by `BTN_STEP`/`natW`. The same applies to height
against `MIN_FRAME` (48 px), which only bites on a very wide, very short picture.

**This is why the fix is not "raise the floor to 30 %".** 30 % is the letterbox point of an ~790 px
picture and nothing more: it still shows bars on anything narrower, and it needlessly forbids
25–30 % on everything wider than 944 px, where there were never any bars. Reported 2026-09-05 as
black bars at 25 %, with 30 % offered as the fix — right number, one picture wide.

The `min(fitScale, …)` on the outside keeps the fit reachable when the two rules disagree. A narrow,
very tall picture can have `noBarsScale()` above its own fit; there the picture is letterboxed at
every scale it can be seen at, so the floor gives up rather than putting the slider's left end above
the point `0` returns to.

**Nothing restricts what may be typed.** `parseZoom()` strips commas, spaces and `%`; `clampScale()`
does the rest, and the readout then shows what actually stuck, so a clamp is visible rather than
mysterious.

**The field cannot rely on `blur`, and that is why `commitZoomField()` exists.** The panel's inputs
commit on the native `change` event, which fires on blur — nothing else needed. The zoom field has a
`blur` handler that does the same thing, and until v0.55.0 it almost never ran: `onBoxDown` calls
`preventDefault()` on every press that is not a box control, and a prevented mousedown **does not
move focus**. So clicking the picture, the border or the bar left the field focused and the typed
number uncommitted, and Enter was the only way out. Reported 2026-09-05.

`commitZoomField()` is called from the two places that mean "done" without a blur: the top of
`onBoxDown` (any press whose target is outside `zoomWrapEl` — so the readout and the field itself
are exempt, everything else commits) and `onMove` when the pointer is no longer in
`pointInPreview()`. It returns immediately when the field is hidden, so putting it on the move path
costs a hidden-flag test per mousemove. **As the number boxes (`twAsk`, v0.426.0):** the level is used only if it
was changed (`zinEl.__start`; re-applying an unchanged rounded % moved the zoom a hair), and the press that closes
it does nothing else — no pan, move or tap (`onBoxDown` eats it and its click).

**The pointer-leaves rule has a consequence worth knowing:** move the mouse off the window *before*
typing and the field has already committed the unchanged value and closed. That is the trade the
behaviour was asked for with, not an oversight.

**The cluster is absolutely positioned, like the buttons — it is NOT a flex item.** This is the
whole of why it stays still, and two versions were spent learning it. A flex item's position is
whatever is left after the filename and metadata have taken their share, so it moves whenever
*they* change width: as the frame narrows the text shrinks, the free space runs out, and the
cluster starts sliding along the bar. With the pointer holding the slider thumb, a slider that
moves under it is a slider being dragged — the value ran to an end on its own. `.zctl` now sits at
`right: btnGutter()`, so its screen position depends on the frame's right edge and nothing else,
and `zoomAnchored()` nails that edge.

The project already knew this failure: *"The ⊘ is absolutely positioned … as a flex item after a
`flex:none` dimensions field it was pushed past the end and clipped."* Same bar, same cause.

v0.48.0's attempt — make `.cap .meta` shrinkable so the text collapses first — is kept, because the
text does have to give way, but it is not what holds the cluster still. **On its own it is not
enough:** it makes the cluster's position depend on text width *smoothly* instead of abruptly,
which is still a dependency.

**The minimum width is computed, not chosen** — `barMinW()` is the bar's padding, the slider, the
readout and `btnGutter()`, every one of them the same constant the stylesheet is built from:
260 px for a picture, 284 px with the ▶ present. Filename and metadata claim nothing, because at
that width they are clipped to nothing. `layoutChrome()` positions the cluster and sets
`padding-right` from `textGutter()`, which is `btnGutter()` plus the cluster, so the reserve and
the thing it reserves for cannot disagree.

**The cluster's width is written, never shrink-to-fit — and that is a Firefox bug fix.** An
absolutely positioned box with no `width` is shrink-to-fit, and Chrome sized it from the slider's
`flex-basis` (100 px) to exactly 158 px, flush at both edges. Firefox sizes it from the range
input's larger *intrinsic* width instead, so the box came out wider than its contents — and with
the default `justify-content: flex-start` the surplus parked **after the last item**, as a ~30 px
gap between the readout and the AA button. Chrome had no surplus, so Chrome looked right.

`layoutChrome()` now writes `zctlEl.style.width = zctlW()`, the same number `textGutter()` reserves,
and `.zctl` carries `justify-content: flex-end` as a second guard: if a browser still oversizes the
box, the surplus goes in front of the slider rather than behind the readout. The slider is
`flex:none; width:100px` for the same reason — with `barMinW()` now accounting for the ▶ it never
needs to compress, so nothing depends on how a browser sizes a form control.

**The Browser pane is Chromium, so this class of fault is invisible to every check made here.**
Reported by the user against Firefox and LibreWolf, v0.50.0.

**`caption()` runs before `layoutChrome()` in `layout()`.** `textGutter()` measures the cluster
through the `hidden` flags that `syncZoom()` writes, so reversing the two leaves the padding one
frame stale every time the cluster appears or disappears.

**It applies only while placed**, via `minFrameW()` — a hover preview has no controls and owes them
no room. `place()` therefore calls `reflow()` before `layout()`, or a small window pinned would keep
its old width until something else happened to reflow it.

**Slider input is throttled by its own measured cost.** A range input emits one `input` per pixel of
travel and each one resizes the picture; smoothed *downscaling* of a 3000–4000 px image is the
expensive direction, and the events outrun the redraws. `slideZoom()` starts its clock when the
previous zoom *finished* and waits `max(16, lastCost)`, so an expensive picture asks for fewer
redraws by itself. Measured on a 4000 × 3000 photo: a 60-event sweep across fit→100 % becomes 36
layouts. **Not `requestAnimationFrame`** — the Browser pane delivers no animation frames, and the
pane is where this gets tested.

The reported jank (100 % CPU, jerky below 100 %, fine above, only with AA on) was **not reproducible
here**: main-thread lag stayed under 2 ms across that band with AA both on and off, which fits
raster happening off the main thread. The throttle bounds how much of it is asked for; it is not a
verified fix for a fault that was never caught in the act.

**`caption()` caches everything but the zoom.** `layout()` calls it on every frame of a drag, and it
was running `new URL()`, `decodeURIComponent()` and `performance.getEntriesByName()` — a linear scan
of the resource-timing buffer — every time. Keyed on URL plus natural size; `deferredCaption()`
calls `resetCaption()` because the byte count is the one part that arrives late. Measured: 60 zoom
steps now scan the timing buffer zero times.

Four things this walks into, each silent:

- **`isBoxControl()` must list `zctlEl`** — `onBoxDown`/`onBoxClick` are capture listeners on the
  box and eat a child's events first.
- **`onPinKey` is capture on `window`, so it sees the field's keys first.** `capOwns()` stands
  aside for the field, and for the arrow/Home/End/PageUp-Down set while the slider has focus. It
  must also *handle* Escape and Enter rather than passing them: the document-level Escape listener
  below it cancels the whole preview.
- **`barWanted()` needs `zoomBusy()`** — a slider drag legitimately leaves the bar vertically, and
  a faded bar is `pointer-events:none`.
- **Every `[hidden]` here needs its own `display:none`** (`.zctl`, `.zoom`, `.zval`, `.zin`,
  `.zslider`), for the reason in the project `CLAUDE.md`.

**A hint on the bar says what a press does.** `capHintEl` — *(click this window to pin it)* — sits
between filename and metadata; `.box.placed .cap .hint{display:none}` drops it once placed. It is
the one thing here that cannot be guessed: a hover preview is pointer-transparent, so nothing about
it invites a click, and every control that would say so appears only *after* the click. It is
`flex:0 1 auto` with an ellipsis, so it gives way before the dimensions do.

### The status bar sits at the frame's bottom, always

`.cap` is `bottom:0` in CSS and **nothing writes an offset over it**. `stickBar()` is gone.

It took three versions, and the reason is structural rather than arithmetic. The float existed to
rescue a real trap: a frame grown past the viewport covers the screen, so no edge, corner or margin
is reachable, the middle pans, and the bar is below the bottom of the screen. But **the trap state
and the deliberately-positioned state are the same geometry** — "a window nobody can reach" and "a
window I pushed off the bottom" differ only in intent — so no rule written in terms of
`view.left`/`view.top` can separate them, and every version became a rescue that overrode the user.
(v0.35.0 tested `view.top < 0`, too coarse for a tall frame dragged down; v0.36.0 tested whether any
strip of margin was in view, which made the bar hop as a window slid left and right.)

**What made it disposable is the free frame**: an un-resized frame follows the picture, so zooming
out is a complete escape from a state zooming in created. Measured — a 2512 × 1392 frame over a
1265 × 705 viewport is back in view at 403 × 302 after eight notches out.

**Do not reintroduce a float keyed on `clampPosition()`'s `KEEP_ON_SCREEN` either.** That guarantees
72 px of the *frame*, which a strip of bare picture satisfies; it says nothing about a handle, and
it is a position test — the family that failed.

Residual, accepted knowingly: a **hand-resized** frame is pinned, so one dragged bigger than the
screen and then moved until all four edges are off it closes only with Escape (`K5`).

**The bar's precedence in `onBoxDown` is narrow:** `capEl.contains(e.target) && !(reg && reg.kind
=== 'resize')`. A resize region wins; the bar claims what is left. **Do not delete the rest as
redundant** — with `frameMargin: 0` there is no move ring at all, and with a small one the ring is
thinner than the bar, so without this the bar's upper rows would pan. Testing the bar *first* made
the two bottom corners answer a grab with a move cursor.

`onMove` mirrors this for the cursor but with **geometry** (`pointerOverBar()`), not `e.target`: a
mousemove on `document` is retargeted to the shadow host and can never name the bar. It is gated on
`chromeVisible()` so a faded bar shows the cursor its press would actually produce.
`.box.placed .cap{cursor:move}` was removed with it, or the bar would claim `move` over its own
resize strip. `resetBar()` clears state, or the next preview opens stale.

### A drag outlives the frame and the browser · `E24`

`onMove` is on `document`, and while a button is held the browser keeps delivering `mousemove` with
coordinates outside the viewport — so a pan follows the pointer off the page for free.

What does **not** arrive is the `mouseup` when the button is released out there. The drag then stays
live and the window follows the pointer back with no button held. **`e.buttons === 0` on the next
move is the only thing that can notice**, and it must end through the same `endDrag()` the ordinary
release uses, or the two paths drift.

### The growth ceiling is the viewport · `E7`

`growBox()` is `viewportBox()`: the wheel and corners may reach the screen's edges and no further, pinned or
touring (v0.313.0; `maxSizeMultiple`, which allowed a frame wider than the screen, is gone and `RETIRED`
deletes the stored key). A frame exactly the window's height, shoved up to see under it, once left an empty
strip that was fiddly to line up; with the cap, the window is moved instead of the picture hanging off.

### The viewport is `<body>` on a quirks-mode page

`document.documentElement.clientHeight` is the viewport height **only in standards mode**. CSSOM
special-cases it: the root element answers with the viewport, *unless* the document is in quirks
mode, and then `<html>` is an ordinary block that answers with its own padding box — the whole
document's height. So a doctype-less page returns the scroll height, `viewportBox().h` is enormous,
the `min` above never bites, and the preview opens many screens tall.

Measured 2026-09-05 in the Browser pane, one page with a 4000px div at a 1024px viewport:

| | `documentElement.clientHeight` | `body.clientHeight` |
|---|---|---|
| quirks (`BackCompat`) | **4016** | 1024 ✓ |
| standards (`CSS1Compat`) | 1009 ✓ | 7281 |

Neither element is right on its own — the branch is mandatory, and reaching for `<body>`
unconditionally is the *worse* of the two failures. `vpEl()` / `vpW()` / `vpH()` are the only
readers; nothing else may touch `clientWidth`/`clientHeight` for a viewport. Width survives quirks
mode by luck (a block `<html>` fills the viewport anyway), so the symptom is a preview that is too
**tall** and correctly wide — do not let that shape argue against a width fix.

Found on `phun.org`, which ships no `<!DOCTYPE>`. Reported as "it isn't restricted to the browser
window on all sites", which reads like a per-site resolver problem and is not one.

### Edge and corner resize · `E23`

`resizeBy()` sets the frame directly with the opposite edge anchored, then:

- **Picture at fit** → stays at fit, so it grows with the window.
- **Picture spilling** → scale kept, aperture shows more. Rescaling would undo a deliberate zoom.
- **Picture zoomed OUT below fit** → scale kept, same reason.

So `drag.refit` is captured alongside `drag.spilling`, and the test is `scale === fitScale` rather
than `!spilling` — "not spilling" used to mean "at fit" and no longer does.

`drag.spilling` is captured at **grab time**, not read per move, or the gesture would change
character halfway through as the frame passed the picture's size.

**Aspect is FREE; Shift locks it** to `drag.aspect` (the frame's shape when grabbed, not the
picture's, which would snap the frame the instant it was touched). The lock used to be the default,
back when a one-axis drag growing bands of background was an incoherent state; `E26` made it an
ordinary one.

**`ex`/`ey` may each be null, and that is what makes an edge a one-axis corner.** A `null` axis is
left alone unless Shift fills it from the aspect lock. On the axis not being dragged the frame grows
about its **centre** — anchoring to top or left makes the window crawl diagonally while you pull one
edge straight.

### The frame is a margin drawn ON the picture · `E25` — RETIRED v0.71.0

> **The grab border is gone.** `frameMargin`, `borderMode`, `chrome()`, `chromeThickness()`,
> `MOVE_BAND`, the four `.edge` strips and `hitRegion()`'s `'move'` kind all went with it; the
> status bar is the only move handle now. Kept below because the geometry it describes — what a
> painted-on ring costs, and why the hit band and the paint had to be the same number — is the
> argument against bringing one back. Everything below is history.

`frameMargin` (24 px, a setting) is a ring painted **over** the edges of the picture, exactly as the
status bar always has been — the bar *is* the bottom of that ring. Outer 12 px resize, rest of the
margin moves, picture pans.

v0.30.0 laid it out *around* the picture: that cost every preview 48 px each way and forced a 98 px
minimum window. Overlaying costs nothing and needs no minimum beyond what the ⊘ needs anyway.

- **Four `.edge` divs, `pointer-events: none`, sized by `layoutChrome()`.** Pure decoration;
  `hitRegion()` decides what a press does, from `view`, so they never enter the `isBoxControl()`
  trap. The sides run the full height *under* the bar — stopping at whichever is thicker leaves a
  visible gap in the ring just above the bar when the two disagree.
- **`chromeThickness()` is read by both the drawing and `hitRegion()`**, capped at a third of the
  frame. If the two capped differently, the ring you see and the ring you can grab would differ.
- **The ring fades with the bar and stops being a handle while faded** (`chromeVisible()`, read by
  `hitRegion()`). The bar gets this free from `pointer-events: none`; the ring is drawn rather than
  hit-tested, so the rule must be applied by hand. This is the whole answer to the invisible-band
  objection.
- **The `idle` class lives on `box`, not `capEl`** — the strips are siblings of the bar and CSS
  cannot select backwards, so one class on their common ancestor fades both halves as one thing.
  `showBar()`, `resetBar()` and `chromeVisible()` all read it there.
- **`pointerOverChrome()` extends `pointerOverBar()` to the ring**, by geometry, because the strips
  are pointer-transparent.
- **`insetX()`/`insetY()`/`outerW()`/`outerH()` are kept** even though the margin no longer feeds
  them: they replaced ~15 copies of `view.frameW + cfg.borderWidth * 2`, the expression most likely
  to be half-updated.

**Minimum window is 48 px of picture, and `barMinW()` wide once placed** (`minFrameW()`, see the
zoom cluster above) — 50 px and 238 px at the default border. Both are applied in `reflow()` (bounding
the opening size and the wheel) **and** in `resizeBy()` (bounding a hand resize); both places are
needed. Without a floor, `minDisplayed: 0` on a page of tiny pictures produced previews a few pixels
across.

**The ⊘ is absolutely positioned, 20 px in from the right edge.** As a flex item after a `flex:none`
dimensions field it was pushed past the end and clipped — invisible on exactly the previews where it
is most wanted. 20 px rather than flush because the corner is where the hand goes.

**The gutter keeping text off the ⊘ is set inline by `layoutChrome()` and clamped.** `.cap` is
`left:0;right:0` with `box-sizing: border-box`, so a padding wider than the frame does not shrink
the text — it forces the bar wider than the window, which is then clipped, dragging the ⊘ off its
20 px. Measured on a 50 px window: the bar came out 54 px.

Side and top strips are `rgba(30,30,46,.30)` against the bar's `.86` — deliberately near-transparent,
since they carry no text and only need to say "there is a handle here".

### The picture may be smaller than the frame · `E26`

The zoom floor was `fitScale` and `reflow()` never let a free frame exceed the picture, so frame and
picture were welded at the fit. Both limits had to go together.

- **`minScaleFor()` is the floor**: `MIN_MEDIA` (32 px) on the long side, **capped at
  `fitScaleFor()`** so a thumbnail under 32 px is never forced to open enlarged.
- **The background is already there** — `reflow()` centres the picture and the frame's colour shows
  around it.
- **Every enforcement of the old floor had to go together**: `zoomAt`, `verifyMedia`, the window
  `resize` listener, `upgradeViewer`, `resizeBy`. Miss one and the symptom is a zoom-out that
  silently springs back on a path nobody tests.

## A pan that runs out continues as a window move · `E32`

A frame larger than the screen (a hand resize or an old stored size) has its edges off it.
`reflow()` clamps the pan so the frame never shows past the picture's edges — and that clamp used
to be the end of the gesture, which left the edges of the picture **unreachable**: they sit at the
frame's edges, which are off-screen.

`panBy()` now measures what the clamp refused and adds it to `view.left` / `view.top`. One drag
pans until the picture's edge meets the frame, then carries the window along with no stop in
between. The placed clamp (`KEEP_ON_SCREEN`, 72 px) is the only limit, so any part of the picture
can be brought into view.

*(Where the handover happens: `pannable()` — the picture larger than the frame — is what the
middle of the frame does on a press, and it becomes true once the frame stops growing, i.e. at
the viewport ceiling or after a hand resize pins the frame. The cursor says which:
`move` (four arrows) = the window moves, `grab` (hand) = the picture pans.)*

## Every open fades from a settled zero

Reported as "`fadeMs` only works the first time; after that the preview opens instantly". The
window is one element reused for every preview, so `box.classList.add('on')` transitions from
**whatever opacity the last fade-out left**, and returning to an image before that fade-out
finished starts the fade-in from most of the way up — indistinguishable from no fade. A brand-new
element has the opposite problem: a transition needs a previous computed value, and the first
`add('on')` after insertion has none.

`showViewer()` therefore removes `on`, sets `transition:none; opacity:0`, forces a reflow with
`void box.offsetWidth`, clears both inline properties and only then adds `on`. Both cases become
the same case. *(Not measurable in the Browser pane — transitions do not advance while it is
hidden, see [`TESTING.md`](TESTING.md).)*

`applyLook()` is the other half: everything the appearance settings write to the window —
`--fade`, `--barfade`, border, radius, shadow — in one function, called from `showViewer()` and
from the panel's `persist()`, so a change made while a preview is up lands on it (`E33`).

## Close delay · `E85`

A hover preview whose picture the pointer leaves (`onOut`, `onOver` on nothing or on another picture) goes through
`leave()`, not `cancel()`: all hover state ends at once, but the window lingers (`lingerOn`) for `LEAVE_DELAY_MS`
before `hideViewer()`. A new hover starting meanwhile (`lingerWait`) extends that to `LINGER_MAX_MS`; its `paint()` /
`showViewer()` calls `lingerSwap()`, which lays a still copy of the old picture over the page (`swapShot`), hides the
window, and the new one opens with no fade; `holdUntilDecoded`'s release (or a video's open) drops the copy in the same
frame (`swapDone`). The new hover ending with no preview calls `lingerStop()`. Any press, key, wheel or context menu
during a linger closes it first (window capture), or a click meant for the page would land on a dead preview's
`altButton`. No cross-fade: the user rejected it because the two windows differ in size. Dismissal paths (click,
Escape) still use `cancel()` and close at once. Gallery cells have their own hover (`galPv`, the cell's `mouseleave`):
they call `leave()` / `lingerWait()` / `lingerStop()` the same way (v0.563.0; v0.561.0 missed them, so the user saw no
effect in galleries). Measured in Chrome on Commons, a 1000 ms delay: A→B never off, a swap copy for one frame;
off 1.1 s after leaving to blank page.

Why galleries flashed and pages did not (checked 2026-12-09, pane, `leaveDelay` 0, i.e. v0.560.0's behaviour): not a
longer gap — cell→cell the window was off 56–75 ms, page picture→picture 157–181 ms. A gallery's preview sits in one
place over cells that touch, so a gap reads as the window blinking; on a page each preview opens somewhere new after
the pointer crosses blank page. Ruled out: a re-layout moving the cell from under a still pointer (the cell's
`mouseleave` has no `galMovedAt < galLaidAt` check, unlike its `mouseenter`) — every leave measured followed a real
move, and no re-layout landed during a hover. Keep the close delay; it is the fix.

**250 ms, no setting** (user v0.566.0: only mouse speed and the gap between pictures matter, and a user controls one of
them). The cost of a long delay is closing a preview on purpose, so `lingerCut` ends the linger at once when nothing
new is hovered (`!active`) and the pointer is heading away (`lingerCutAt`): within `LINGER_EDGE_PX` (20) of the
viewport's edge or the widget's place (`tw.rect`, which counts while the widget is hidden under a preview), above the
top row or below the bottom row of the left picture's grid (`gridSpan`: every `img` with its `domChain`, taken once
per leave; a lone picture has none), or on a gallery's clicked picture (`galFly.el`) or strip — those two with no
margin, as cells surround them. Leaving the window closes it too. The check after a leave waits one tick
(`setTimeout(lingerCut, 0)`): the leave runs on `mouseout`, before the `mouseover` that may start the next picture, and
an edge picture must still swap. The `mousemove` check reads the event's own position — window capture runs before
`onMove` updates `pointer`. Measured in the pane: off 0–3 ms in every such case, 250–268 ms into a gap between pictures.

## The drop shadow needs SPREAD, not just blur

`0 8px 32px rgba(0,0,0,.55)` looks like almost nothing however far the numbers are pushed,
because a shadow with no spread is the box's own shape: its edge is *under* the box, so the
darkest thing visible outside is the halfway point of the blur — about 50 % of the colour, before
the alpha is even applied. Reported as "100 % opacity and 60 px gives maybe 30 % darkening".

`shadowCss()` sets spread to `size / 2` and blur to `size`, so the solid part of the shadow
reaches the box edge and the taper runs from there to roughly `size` px out — which is what the
two numbers claim to mean.

## The HOVER preview is POINTER-TRANSPARENT · `E1`

**This is the load-bearing decision.** `.box` has `pointer-events:none`; `.box.hot` turns it back
on, and `layout()` sets `hot` only when `placed`. Do not simplify this to always-on.

The bug it fixes: with a hit-testable preview, scanning a row of five thumbnails gives ONE preview —
it covers thumbnails 2–5, so the pointer never reaches them. *"If I have a row of 5 images and I
scan my mouse across them, I expect to get 5 preview windows."*

Consequences, which must be handled together:

- **No `HIDE_GRACE`/`hideTimer`.** The grace existed so the pointer could travel onto the preview.
  There is nothing to travel to, so leaving the image is unambiguous and `onOut` calls `cancel()`
  directly. **Re-adding a delay re-breaks scanning.**
- **Pinning and dragging are decided by GEOMETRY, not hit-testing.** A press lands on the page
  beneath, so the `mousedown`/`click` capture listeners test `pointInPreview(e.clientX, e.clientY)`
  against `view` and hand the event to the same `onBoxDown`/`onBoxClick` the hit-testable states
  use — one state machine, two ways in. Those handlers **must** keep `preventDefault()` +
  `stopPropagation()`, or a link beneath is followed.
- **Those listeners live on `CAP_TARGET` (= window), in capture**, with `contextmenu`. Not enough on
  its own: Open Links in New Tab is on window capture too, and order is the manager's to decide. So
  the press also stamps `<html>` via `claimClick()` (cleared by `releaseClick()` on any press we do
  not claim), which OLINT reads during the click. `mousedown` always precedes `click`, which makes
  the handshake order-independent. Full contract in [`../../CLAUDE.md`](../../CLAUDE.md).
- **`ours(e.target)` is only ever true once `hot` is set** — it means "on a placed window". Since the
  backdrop is hit-testable across the whole viewport while placed, `ours()` is true *everywhere*
  then, which is why `onMove` uses `pointInPreview()` geometry to decide whether to un-fade the bar.
  Using `ours()` there means the bar never fades again.
- **Nothing inside the frame is clickable on a plain hover preview**, by design. Anything needing a
  click — the ⊘, the context menu, the resize cursors — belongs to a placed window.

Two guards keep a drag from destroying what it is dragging: `onOver` and `onOut` both return early
while `drag` is set.

**A hover preview opening on an `imgEl` that still holds the last picture goes through `coverEl`**
(`stageCover`, from `showViewer` only, v0.270.0). `hideViewer()` clears the media only after the
fade (`fadeNow() + 60`), so a show inside that window (hover delay 0, quick moves between gallery
cells) put the new `src` over the old bitmap, and LibreWolf painted the old picture at the new size
(user: "the previous image, stretched"). `imgEl` is hidden, an off-screen `Image` decodes, then
`imgEl` is revealed under `showCover()` — the browse's method (TOUR.md §2). v0.268.0 revealed on
`imgEl.decode()` alone and still flashed: that signal does not mean imgEl has painted. Not used by
`upgradeViewer` (same picture, a brief stretch is harmless) or `commitSwap` (already covers).

**A new image window stays invisible until its picture decodes** (`holdUntilDecoded`, `.box.on.wait`
= opacity 0, `DECODE_WAIT_MS` 1500 cap; v0.323.0, user: the black frame before a picture "is really
annoying"). It decodes the copy the script already holds (`heldImage`: `preDecoded`, then `plKeep`)
and paints it with `showCover()`, because `imgEl`'s own `src` is a new request that a browser with
no disk cache, or Chromium's memory cache (measured in the pane: a held gallery original fetched
again, 270 ms), does not serve from the held copy. `galPv` starts `preDecode()` on mouseenter so the
decode overlaps the hover delay. `showCover`'s safety drop is 10 s, not 3, so a slow refetch is
still covered. **The cover never drops while `imgEl` has not loaded** (v0.560.0): `imgEl.decode()` can refuse early
(a `src` change, a refetch), and dropping then showed an empty frame for a moment — a candidate for the user's
"gallery hovers blink" (only gallery hovers use a held copy). Debug line `cover kept: the window's own picture has
not loaded yet`. Unverified as the cause. Unmeasured: decode time of a 20 MP AVIF in a visible browser — a hidden pane never
resolves `decode()`.

**`hot` is set by `layout()` and MUST be cleared by `hideViewer()`.** `layout()` stops running once
the frame is down, so a `hot` left set leaves the box with `pointer-events:auto` and `cursor:move`
at its last position: an invisible full-size rectangle that shows the move cursor, swallows every
click through `onBoxDown`, and makes `onOver`'s `ours(e.target)` true so no image under it ever
previews again. It arms on the first placement and survives every close. `hideViewer()` clears
`box.style.cursor` for the same reason, since `onMove` writes it inline.

**The general rule: a class that grants `pointer-events` must be removed on the path that HIDES the
element, not the path that lays it out.** Check it with `elementFromPoint` inside the old rectangle
after closing — it must return page content, not `hover-zoom-host`.

## Image actions — the browser's own menu · `E9`

**A userscript cannot *open* the browser's context menu.** A dispatched `contextmenu` event is
untrusted and browsers run no default action for untrusted events. "A button that simulates a right
click" cannot be built, at any price.

**But it can decline to suppress one.** On a **placed** window `altButton()` returns false,
`swallowMenuAt` stays unset, and the browser raises its real menu over our `<img>` — whose `src` is the
resolved full-size URL, so *Save image as…*, *Copy image*, *Copy image address* and *Open image in
new tab* all act on the original. Native chrome does target an `<img>` inside an **open** shadow
root.

**Only placed.** A hover preview is pointer-transparent, so the native menu there comes up for the
thumbnail underneath and offers to save *that*.

**The ⋮ menu was removed** (its narrow return on CSP pages is `E9a` below). Its Save and Copy ran in page JavaScript, so
they needed the host to send `Access-Control-Allow-Origin`, and Copy needed clipboard-write on top.
Most hosts send neither and nothing in a page context gets around it. The two that *do* work from
page JS are "open in a new tab" and "copy the URL". Removing it touched eight places
(`isBoxControl()`, `unplace()`, `onBoxDown()`, `onPinWheel()`, `onPinKey()`'s Escape, `cancel()`,
and the document `mousedown`/`keydown`/`resize` listeners) — `node --check` catches none of that; a
leftover call is a runtime `ReferenceError` in a handler, which fails silently.

### A picture shown from bytes gets our own menu · `E9a`

On a CSP page (`E49`: Brave, DuckDuckGo, Startpage, Qwant, Mojeek) `src` is a `blob:`/`data:` made in
the userscript's world, and the native *Save image as…* / *Open image in new tab* silently do nothing
on it (reported on Brave in LibreWolf, 2026-10-23). So when `shownFromBytes()` and the right-click
lands on `mediaEl`, the window `contextmenu` listener suppresses the native menu and opens
`bytesPopEl`: Save (`GM_download`, `saveAs`), Open (`GM_openInTab`), Copy address (clipboard), all
on `view.url`. This is the ⋮ menu's objection answered: GM functions need no CORS. Everywhere else
the native menu stays.

- **`GM_download` refuses a name without a whitelisted extension** (`not_whitelisted`), so
  `saveName()` appends one from `bytesMime` (the fetched blob's type). Any refusal other than
  `not_succeeded` (which includes the user cancelling the dialog) falls back to opening the tab.

### Middle-click saves the original · `E76`

`midSave()`, first thing in the window-capture `mousedown`: a middle press inside `pointInPreview()`
(hover or placed — geometry, because a hover preview is pointer-transparent and the press lands on
the thumbnail) calls `saveOriginal(view.url, true)`: `GM_download` with `saveAs: false`, so it lands
in the download folder (unless the browser always asks). Every save sends the page's URL as `Referer`
(`saveHeaders(page)`, skipped on `referrerSites`): hotlink-protected CDNs answer 403 without it (media.pmatehunter.com,
v0.512.0 — the preview played, the save failed). A `GM_download` refusal (a dialog save's `not_succeeded` aside: that is
also Cancel) is retried once through `fetchForSave` + `saveBlob`. `preventDefault` stops autoscroll;
`stopImmediatePropagation` + `claimClick()` keep the page and OLINT off it. `midSaveClick()` eats the
`mouseup`/`auxclick`/`click` within `MENU_CLAIM_MS` — without it the link under a hover preview
opens a tab. Window state is untouched. Buttons inside the window save too (no `isBoxControl()`).
In fullscreen (`midInFull`, user v0.365.0) anywhere counts but the gallery's own pieces (`galTopAt`: the
corner picture's middle press closes the gallery), with no geometry check: the pane saved there already, the
user's LibreWolf did not, cause not found — the `middle press not taken as a save` line now carries `full`,
`inPreview`, `galTop`. On a pinned window the saved mark sits 6 px inside the drawn picture's top-left at 22 px, from `layout()` (v0.366.0: the
pointer-following one was not seen in galleries or fullscreen); a hover preview keeps it by the pointer. It also shows for a gallery picture whose
thumbnail is in `GAL_SAVED_KEY` (saved by ⤓ or earlier), not only a middle press this visit.
Same `saveName()` and fallback as `E9a`; Tampermonkey's Download Mode must be *Browser API* in
LibreWolf.
- **On the thumbnail too, before it opens** (`E79`, user, v0.343.0: "it opens too late, so my middle
  click tells it to close the preview"): `midSaveEarly()`, right after `midSave()`. A middle press on
  `active` (target, a descendant, or its rect: covers) with a resolve in flight (`token` live) sets
  `saveOnShow = active`, claims the press (no tab, no `cancel()`), and `paint()` saves `view.url`
  when it shows; `cancel()` clears it. Preview already up but the press is off it on the thumbnail:
  saved at once. Not taken: modifiers, a placed window, nothing hovered (a door's middle press is the
  gallery's, and doors never become `active`).
- **Once per picture per page address** (user, v0.271.0): `midSaved` (url → press time, `Infinity`
  once `done` fires) is cleared when `location.href` changes, so a reload, leaving and coming back,
  or an SPA navigation saves again. A repeat press shows "Already saved" and still claims the
  press. A save that never reports done (failed) may be pressed again after `MID_RETRY_MS` (60 s).
  The context menu's Save is not covered: it is a deliberate choice.
- **Saved mark by the pointer** (user, v0.272.0): while a picture saved this visit is up, a 12 px
  `galSavedIcon` disc follows the pointer 14 px below-right (`syncSavedMark`, from `onMove`,
  `setMedia`, `hideViewer`, `hideSpinner` and the save's `done`); the spinner takes that spot first.
  Placed: only with the pointer in the window. No outline or shadow on any saved disc (user).
- **Alt+click was tried first (v0.226.0) and never reached the script in LibreWolf**; cause unknown,
  removed in v0.228.0. Worked with synthetic events in the pane.
- **Converting on save** (user, v0.257.0; `saveConvert` off/png/jpg/webp; `saveConvertTypes`, the
  real formats it applies to, ticked per format from `CONVERT_FROM`, default AVIF only, user v0.504.0;
  JPEG quality `JPEG_QUALITY` 92). A GIF converts only when `gifFrames()` reads exactly one frame from
  the whole file (`sniffFormat` alone calls every GIF animated); a GIF it cannot read to its end never converts. **A save fetches the file once** (user v0.513.0: with
  convert on, a video was fetched whole to sniff it, thrown away and downloaded again — a 2-minute silent wait):
  a URL ending in a video extension goes straight to `saveAsServed`; anything else reads its first `SAVE_HEAD` (64 KB,
  `Range`) and stops early on a `video/*` type or a server ignoring Range; only a format to convert fetches the whole
  file, and bytes already fetched but not converted are saved from memory (`saveBlob`), never fetched again.
  `fetchForSave` gives up after `SAVE_STALL_MS` (30 s) with no bytes, not a fixed total. `sniffFormat()` decides by the bytes (CDNs serve AVIF under
  `.jpg` names), animated files never convert, then `createImageBitmap` → canvas → `toBlob`; JPEG gets
  a white backdrop. Hand-off: `GM_download` of a blob URL, else an `<a download>` click (that one ignores
  `saveAs`). Any failure saves as served (`saveAsServed`, the old path). HEIC is sniffed but browsers
  cannot decode it, so it falls through. Conversion verified in Chromium; the blob hand-off to the
  manager is not verified.
- **Save rows** (user v0.513.0, `saveRowStart`/`saveStage`/`saveProg`/`saveRowEnd`): every middle-click save gets a row
  in the Downloads window (v0.515.0; GALLERY.md "Downloads window") — name, bar, "x of y MB · speed · time left" (speed
  over the last 4 s), ✕ stops it (`saveCtlCut` aborts the `GM_download`/`GM_xhr` handle and frees `midSaved` for a
  retry). Saved: green 4 s; failed: red until ✕, plus a note if the window is shut. The press itself toasts "Saving…". The ⤓ queue's
  saves have no `ctl.row` and are untouched. Tampermonkey's default download mode fetches the file itself and hands the
  browser a finished blob, so the browser's own list shows nothing until it is done: the row is the only live view.
  Measured on pmatehunter in Chrome: ~400 KB/s per download, the server's own cap.
- **Renaming on save** (user, v0.258.0; `saveRename` meaningless/always/off, `saveNameTemplate`, default
  `[site] - [page_title] - [orig_name]` since v0.259.0 — `migrate()` swaps the old default
  `[site] - ([page_title]) - [date]_[time]-###`, which is stored because the panel saves the whole cfg).
  `[orig_name]` = the file's own stem (`[name]` is the same, unlisted). Panel: heading, description,
  4-column grid of term buttons (click inserts at the cursor), input, example — one `.listwrap`. `saveName(url, page, ext)`; tokens in `NAME_TOKENS`,
  pure block `// ---- save names (pure)` … `end` (`meaninglessName`, `titleParts`, `pageIdOf`,
  `fillNameTemplate`), asserted in `test-resolver.js`. Empty tokens drop their brackets and one
  separator. `###` = `saveCount()`, per rendered name, persisted (`hoverZoomSaveCounts`, last 500), so
  a repeat never reuses a number. **The page is the picture's source, not this one** (`savePage`): a
  gallery thumbnail -> `galCur.href`, a harvested picture -> `__hzBase`; their titles come from
  `pageInfos` (filled by `keepDocInfo` in `galLoad`'s HTML read, the frame's report and
  `harvestFrom`). Site name: `og:site_name` / `application-name`, else a title segment matching the
  host's label, else the label capitalised. `[page_id]` = longest digit run in the page address, else
  a 5-char hash — what keeps same-titled pages apart.

### The status bar fades itself out · `E10`

The bar is drawn ON the picture, so on a meme, screenshot or comic panel it covers the text being
read. `.cap.idle` sets `opacity:0` **and** `pointer-events:none`; `showBar()` clears it and arms a
`BAR_IDLE_MS` timer.

**Three timings, deliberately different numbers:** `BAR_IDLE_MS` (1000) is how long the pointer must
be still before the fade starts, `BAR_FADE_MS` (1200) how long the fade takes, `BAR_SHOW_MS` (120)
the return. The fade is slow because all of it is reaction time and the bar carries the ⊘; the
return is fast because it is a control just asked for and a slow one reads as lag. `.cap` carries
the show duration and `.cap.idle` overrides it with the fade duration — that is what makes the two
directions differ.

**A pointer resting ON the bar holds it open indefinitely.** A still pointer fires no `mousemove`,
so only the fade timer can notice: it calls `pointerOverBar()` and re-arms instead of fading. The
test is **geometric**, not a hover state, because on a hover preview the bar is pointer-transparent
and `e.target` is the page underneath.

- **`.cap.idle` must drop `pointer-events` as well as `opacity`.** Opacity alone leaves an invisible
  move handle across the bottom of the picture — same class of bug as the `hot` ghost.
- **`showBar()` is called from `onMove` only when the pointer is over the window.** Calling it on
  every mousemove means the bar never fades while the pointer is anywhere on screen.
- **The timeout re-checks `view`** before adding `idle`, and `cancel()` calls `resetBar()`, so a
  preview cannot open with a stale class.

#### The two settings that turn it off, and what 0 actually means (v0.43.0, corrected in v0.44.0)

`barFade` (a checkbox, on by default) gated `barIdleMs` and `barFadeMs` in the panel and the
behaviour: off meant the bar and grab border stayed up for as long as the window did, and
`showBar()` returned without arming a timer. **Retired in v0.70.0 — see the two modes below;
`anyFades()` is what that sentence now reads.**

**`barIdleMs` of 0 means no delay and no fade — NOT "never shown".** The complaint was precise
and easy to over-read: *"when moving the mouse over the preview, the bar would briefly appear and
disappear. But when the mouse was over the border, it would stay visible. This is what I wanted,
just not the flickering when moving across the image."* v0.43.0 read that as "never appear" and
pinned `idle` on, which also killed the one case that was working. **It is a timing complaint, not
a visibility one.**

- **`barInstant()`** is the predicate: `barFade` on, `barIdleMs` 0.
- **`barWanted()`** is the question the fade timer already asked — `pointerOverChrome() ||
  popOpen() || !!drag` — lifted out so it can be asked *synchronously*. At 0 there is no timer to
  ask it later, and asking it a frame later is exactly the flicker.
- **`showBar()` at 0 toggles `idle` from `barWanted()` on the spot.** `onMove` sets `pointer`
  before calling it, so the answer is right in the same event.
- **`drag` is in `barWanted()`** or the bar vanishes mid-drag when the pointer leaves the border
  it grabbed.

**`.box.nobar` only removes the transition** — `transition:none` on `.cap` and `.edge`, nothing
else. It must stay after the `idle` rules (equal specificity, source order decides). v0.43.0 had
it repeat `opacity:0`, which is what made 0 mean "never", and is the line to check first if the
bar ever stops coming back.

**A consequence worth knowing:** `hitRegion()` returns no `move` region while `chromeVisible()`
is false, so at 0 a *zoomed* window has no grab handle while the pointer is over the middle of
the image — moving onto the border brings both the bar and the handle back instantly.

Note the Browser pane never advances CSS transitions, so **read the class, not the opacity** — and
time the flip with a `MutationObserver`, not a polling loop. See [`TESTING.md`](TESTING.md).

## Placed mode — the rest

- **Left click pins, right click dismisses a HOVER preview** (`E65`; `pinButton` retired in v0.126.0 —
  the user never swapped them and it doubled every rule). Dismiss is for
  "the preview is in my way but my cursor is staying here": it takes the preview down and records
  the element in `suppressed`, which `onOver` skips until `onOut` sees the pointer leave. Without
  that, the next mousemove just re-shows it. The right press is claimed in the document `mousedown`
  handler, **not** on `contextmenu` — mousedown fires first and would otherwise `cancel()` and clear
  `active` before the menu event could see what to dismiss; `swallowMenuAt` then suppresses the
  menu. It is a timestamp with a `MENU_CLAIM_MS` (1.5 s) life, not a flag: a right press released
  outside the window fires no `contextmenu`, and a flag would have eaten the next menu anywhere on
  the page.
- **While placed, the left button always drives the window.** Do not wire dismissal onto the button
  that resizes, moves and pans. Right press on the window is our menu; **a right press on the
  backdrop (`dimEl.catch`) closes it and eats the menu** — the page under a pinned window is covered
  by the backdrop, so the browser's menu there was for an empty page and useless (`E65`). Claimed in
  the window-capture `mousedown` by `composedPath()[0] === dimEl`, before `ours()`.
- **Two close buttons (v0.127.0, `E68`, user's call).** The old corner X (gone v0.30.0–v0.126.0)
  sat in the corner the hand reaches for to resize. Now `CX_SIZE` 26, `CX_INSET` 10 inside the
  border (v0.131.0): an SVG ring and ✕ at stroke 1.6, no fill, no shadow (user's call), 60% opacity,
  red and opaque on hover. It **stays at 60 % when the bar fades** (user v0.427.0, as the gallery picture's ✕ ⛶; it used to ride
  `.baridle` out); with the bar
  off (`.nobar`, set in `caption()`) it shows on `:hover` only. `hitRegion` returns null over it
  (offset by `borderPx()`, since CSS places it inside the border), so the corner resizes from the
  10 px inside it, the 6 px outside and the 24 px arms. The bar's `.xb` is the
  rightmost button; `btnGutter()` counts it, which is what keeps the zoom cluster clear at the
  minimum width (measured at 290 px: cluster ends 6 px before the first button). Both go through
  `closeByButton()` and both are in `isBoxControl()`.
- **Left of the corner ✕: the slideshow's ▶ / ❚❚** (`CX_GAP` 6, v0.596.0) — [`TOUR.md`](TOUR.md) §20 "The corner button".
- **The preview opens beside the pointer, then is nudged until the pointer is `REACH_INSET`
  (10 px) inside it** (`nudgeIntoReach`), on the axis that needs it. Centring it on the cursor
  solves reachability but moves it much further than needed. **This is why `cursorGap` was
  retired in v0.40.0** — the nudge overrode every value it could hold. **`position: 'under'`**
  (v0.269.0, user asked) centres it on the pointer instead; the only reason on record against
  centring was the travel, and pointer-transparency (`E1`) means covering the picture blocks
  nothing. Small pictures still go beside (`E73`) in every mode.
- **A preview that opened away from the pointer is pinned from the picture** (`E30`).
  `pressPinsPreview()` claims a press inside the window's rectangle *or*, in any mode, on the
  element the preview came from — or, inside that element's box, on a site element covering it
  (nsfw.xxx's `div.post` is the press target over the `<img>`; without this the site's click
  opened the post, v0.292.0). The target is `composedPath()[0]`: a gallery cell is in our shadow
  root, where `e.target` is only the layer's host (v0.293.0). Without it such a preview cannot be kept at all: it is
  pointer-transparent, the pointer is never over it, and leaving the picture closes it. v0.124.0
  keyed the second half on `position: 'center'`, so under `'last'` nothing could be pinned — the
  user read it as "a preview that does not open under the pointer cannot be pinned". `'center'`
  itself was retired in v0.125.0 (`migrate()` maps it to `'last'`, whose default is the centre).
- **Key and wheel listeners live on `CAP_TARGET` (= window), in capture**, so arrows and `+`/`−` are
  ours while placed. Keys are added in `place()` and removed in `unplace()` against that one
  constant; `wheel` uses the shared `WHEEL_OPTS` object for add *and* remove, or the removal
  silently no-ops.
- **In the frame's MIDDLE a drag pans only while the picture is spilling; otherwise it moves the
  frame.** `pannable()` is read per press, so zooming in and back out restores dragging with no
  state to keep in step. Before this the placed branch was `'pan'` unconditionally and the press was
  dropped when `pannable()` was false, so a placed frame at `fitScale` could not be dragged at all.

`place()` deliberately does **not** cancel the in-flight resolve — placing is a reason to keep
looking. `upgradeViewer()` holds the frame's centre, and for a placed view also its on-screen size
(`prevImgW / res.w`) and the fraction of the picture at the frame's middle, so a swap changes only
the pixels, never what the eye is tracking.

### Tooltips are drawn by the script, not by the browser

**`TIP_DELAY_MS` is the one value, and it exists because a native `title` has no scriptable delay.**
Every hint used to be `el.title = '…'`, whose appearance timing belongs to the browser and the OS —
about a second in Chrome, different in Firefox, and settable from neither CSS nor JS. Asked on
2026-09-05 for tooltips that are consistent and quicker, the only honest answer was to stop using
`title`: `setTip(el, text)` now replaces every one of them, and `TIP_DELAY_MS` (300 ms) is what all
of them wait — except a help tip given its own `delay` (the widget's, `TW_HELP_MS`, 1 s).
`wTip()` (the page widget and the gallery picture and strip, user v0.552.0) also hides the tip on its own after
1 s + 40 ms a character, 2–6 s.

- **A still pointer sends no `mouseleave`,** so a tip over a control the wheel is working (the old ⇅
  button) stayed up for ever (v0.171.0). Any `wheel` or `keydown` hides the tip (window capture);
  `twWheel` calls `hideTip()` itself, because its `stopImmediatePropagation` can outrank that listener.

- **`setTip()` removes the `title` attribute.** Leave it on and the browser draws its own tooltip a
  second later, underneath ours.
- **The tip is its own `popover="manual"` host on `<html>`, shown with `showPopover()`** (v0.145.0),
  so it is in the browser's top layer, above every z-index including other userscripts' widgets at
  2147483647 later in the DOM. A tip inside a host's shadow root is capped by that host's stacking —
  Forum Stumbler's bar covered the ◀ ▶ widget's tip that way. Inline `all:initial` overrides the UA
  popover box; `width:max-content` because a hidden Browser pane gives it a 0-wide containing block.
- **Above the element by default, below only when there is no room**, clamped to the viewport; a tip
  below sits under the pointer and over whatever widget is docked beneath.
- **Tips stay terse**, and ◀ ▶ have none on either widget — asked by the user 2026-09-23, reconfirmed v0.426.0 (the
  gallery's had gained some in v0.424.0).
- **`hideTip()` is called from `hideViewer()` and the top of `onBoxDown`.** A capture listener on
  `.box` calls `stopPropagation()`, so a `mousedown` on a non-control child never reaches that
  child's own listener — the tip's self-teardown cannot be relied on there.

## Fullscreen · `E35`

The bar's rightmost button. It fills the screen and puts the frame back exactly as it was — the
prior `fixedW`/`fixedH`/`left`/`top`/`scale` are snapshotted into `fullPrev` and restored verbatim.

**The DOCUMENT goes fullscreen, not our host.** Every coordinate in this script is
`position:fixed` against the viewport, and `vpW()`/`vpH()` read
`documentElement.clientWidth`/`clientHeight`. Fullscreening the document is the one route that
makes the viewport *be* the screen in every engine, so the entire geometry model keeps working
untouched. Fullscreening `host` instead depends on whether the fullscreen element resizes the
initial containing block — which is a subtlety that differs between engines and was not worth
betting the layout on. The page is still behind us, so `.dim.full` blacks it out.

**`maximise()` is not just the fallback, it is the whole implementation.** The API call only
changes what the viewport measures; `onFullChange()` then calls `maximise()`/`restoreFull()`, which
are the same two functions the fallback uses directly. So an iframe without `allow="fullscreen"`,
or a rejected request, degrades to a viewport-filling window rather than to nothing.

**`fitFull()` must `reflow()` BEFORE it centres.** `outerW()`/`outerH()` read `view.frameW`/`frameH`,
which are stale until `reflow()` has consumed the new `fixedW`/`fixedH` — centring first offsets the
window by half the size change. Shipped wrong once and caught in browser testing: a 1142→1265 grow
put the frame at `left: 62` instead of `0`.

**Escape is layered:** `onPinKey` leaves fullscreen and returns, so one press does not also unpin.
The browser eats Escape itself when the API is what put us there, and `fullscreenchange` restores;
this branch is what covers the maximise fallback. `unplace()` leaves fullscreen too — but only
`fullActive()` fullscreen, never the page's.

### `fullPrev` is written at the CLICK, and it is also the ownership flag · `E35`

Both halves of that sentence were bugs in v0.63.0, and the first one was serious.

**Never key off `document.fullscreenElement`.** It is set when the PAGE goes fullscreen too, and
`onFullChange` is registered on `document` in every frame of every site. v0.63.0 read it, found no
preview open, and called `exitFullscreen()` — so clicking fullscreen on YouTube entered and
immediately left it. It happened on excluded sites as well, because the listener was registered at
load, before any site check, and the site gates only ever guarded *previewing*. Two rules follow:

- **`fullActive()` is `!!fullPrev` and nothing else.** `onFullChange` returns immediately when it
  is null: that fullscreen belongs to someone else and is none of our business.
- **Nothing in the change handler may call `exitFullscreen()`.** Leaving is only ever driven by
  the button, a key, or `unplace()`.
- The listener is registered in `buildViewer()`, so a page that never opens a preview never has
  it at all. Registering globals at load in a `@match *://*/*` script is how this class of bug
  gets in — see the `isTopFrame` trap in the project `CLAUDE.md`.

**The snapshot is taken before anything moves, in `enterFull()`.** Taking it in the change handler
looked equivalent and was not: `resize` can arrive *before* `fullscreenchange`, and the resize path
calls `fitFull()` while `fullActive()` is already true — so the snapshot captured the
already-maximised geometry and "restoring" put the window back to fullscreen size. The symptom was
a window that came back pinned to the left edge at ~full height and refused to grow, because it was
sitting on the growth ceiling. Reported 2026-09-06.

`fullApi` distinguishes the real API from the maximise fallback, so `leaveFull()` knows whether to
ask the browser (and wait for `fullscreenchange`) or restore directly.

### An exit waits for the request to land · `E47`

`fullReq` holds the `requestFullscreen()` promise while it is in flight. `leaveFull()` called
before it settles — F pressed twice, a double-click followed by Escape — defers itself to the
promise. Without that it saw no `document.fullscreenElement` yet, restored directly and cleared
`fullPrev`, and the `fullscreenchange` that arrived a moment later found nothing of ours and was
ignored: the document stayed fullscreen with a windowed preview on it, until the browser's own
Escape. `restoreFull()` clears `fullReq`; a rejected request (an iframe without
`allow="fullscreen"`) settles it too, and the deferred exit then restores directly.

### Fullscreen is nailed to the screen · `E35`

Every other app's fullscreen is fixed, and ours was not: dragging the picture moved the window off
its own black backdrop and left a grey hole where it had been. Locked in v0.68.0 at three points,
all of which are needed — removing any one of them leaves a way to move it, plus a fourth found in
v0.74.0:

- **`hitRegion()` returns null while `fullActive()`.** No move band, no resize edge, so the
  cursor stops promising a drag as well.
- **`onBoxDown()` allows only `pan` in fullscreen**, and only while `pannable()` — looking around a
  picture the wheel has grown is the one drag that does not move the frame. The status bar is a
  move handle everywhere else and is not one here.
- **`.box.full`** gives `cursor:default` (after `.box.placed:not(.pan)`, or the move cursor still
  wins), and `enterFull`/`restoreFull` clear `box.style.cursor` because `onMove()`'s inline write
  outranks any rule. `onMove` writes `''` in fullscreen rather than a cursor name, so `.pan` can
  still say `grab`.
- **`panBy()` does not spill into `view.left/top` while `fullActive()`.** The one drag fullscreen
  *does* allow moved the window anyway: panning past the picture's edge hands the refused travel to
  the window, which is right everywhere else (a frame grown past the screen has edges nobody could
  otherwise reach) and wrong here, where the frame IS the screen. The window came off the edge and
  stayed there — nothing puts it back until fullscreen ends, since `fitFull()` only re-centres on a
  viewport change. Arrow-key panning took the same route. Found v0.74.0.
- **`commitSwap()` refits with `fitFull()` while `fullActive()`** instead of clearing
  `fixedW/H`. Cleared, the frame shrank to the next picture after a step, the black beside it fell
  outside `pointInPreview()`, and `galWheel`/`twWheel` read a wheel there as "off the window":
  dismiss → `unplace()` → out of fullscreen. Only swaps that commit through `swapViewer` hit it
  (preloaded steps, so it came and went). Fixed v0.367.0; reproduced and verified in the pane at
  1400×700 with `decode` stubbed (a hidden pane never settles it).

### The scrollbar's reserved strip · `E42`

Two separate things go wrong in real fullscreen, and each needed its own fix.

**The measurement.** `vpW()`/`vpH()` return `window.innerWidth`/`innerHeight` while our real
fullscreen is engaged (`fullActive() && document.fullscreenElement`), and
`documentElement.clientWidth`/`clientHeight` every other time. `.dim.full` is `100vw`/`100vh` for
the same reason: those units include the scrollbar's strip, `inset:0` stops short of it.

**The scrollbar itself.** `lockScroll()` also sets `scrollbar-width: none`, not just
`overflow: hidden`. Measured in fullscreen at 1920 wide, all three variants:

| root style | `innerWidth` | `clientWidth` |
|---|---|---|
| as-is (`overflow:hidden`) | 1920 | 1903 |
| `width:100vw` added | 1920 | 1903 |
| `overflow` cleared | 1920 | 1903 |

**`overflow` does nothing to the reservation in fullscreen** — it stops the page scrolling and
nothing more. Windowed, the same `overflow:hidden` takes the gap from 15 to 0, so the propagation
that normally reclaims the strip simply does not happen while the root is the fullscreen element.
`scrollbar-width:none` does reclaim it (15 → 0, verified, and restores cleanly).

**The two fixes are independent, and both are load-bearing.** With only the measurement fix the
window and backdrop *do* span the screen — `dimRight` and `boxRight` both read 1920 — and the strip
is still visible, because the browser paints the empty scrollbar track above page content and
nothing we draw can go over it. With only `scrollbar-width` the strip is freed but `clientWidth`
still sizes the frame short. The symptom that names this: a gap exactly one scrollbar wide with
**no draggable thumb in it**. Before `lockScroll()` existed the same inset was there with a real,
working scrollbar sitting in it, which read as normal rather than as a bug.

**Neither automated surface can enter real fullscreen**, so all of the above came from the user
running a probe in their own Chrome. The Browser pane swallows `requestFullscreen()` (the promise
never settles) and an extension-driven tab is `visibilityState:"hidden"`, which Chrome refuses with
`TypeError: not granted` — a synthetic click *does* carry user activation, so that is not what is
missing. The maximise fallback is testable and was verified: enter, `scrollbarWidth:'none'` with
gap 0 and the frame at full width; leave, both inline styles back to `''` and the page's scrollbar
returned.

Wheel zoom needs no guard: `fitFull()` sets `view.fixedW/fixedH`, which is the hand-resized state,
so the wheel already zooms the picture inside a fixed frame instead of growing the window.

### Fullscreen wears no border · `E43`

The frame's border is the window's edge, and in fullscreen there is no edge — it would draw a
`borderColor` hairline all the way round the screen and take `borderWidth` off every side of the
picture. `borderPx()` answers `0` while `fullActive()` and `cfg.borderWidth` otherwise; `insetX`,
`insetY`, `grabInset` and `applyLook` all read it, so the setting itself is untouched and comes
back on the way out.

**Order is the whole trick.** `fullPrev` is assigned first in `enterFull()`, so `borderPx()` is
already 0 when `applyLook()` runs, and `applyLook()` runs **before** `fitFull()` — which sizes the
frame from `vpW() - insetX() * 2`. Strip the border after the fit and the frame keeps the two
pixels it was told to reserve, leaving the picture short of the screen with nothing there. The
same holds in reverse: `restoreFull()` clears `fullPrev`, then `applyLook()`, then `reflow()`.

## Clicking the picture of a placed window · `E39`

Once the window is pinned its first click has been spent, so the picture itself is free: **one
click pauses a clip, two fill the screen**, in every placed variant including hand-resized and
fullscreen. Added v0.67.0.

**There is no `dblclick` listener, and there is no delayed single click.** The pair arrives as two
`click` events with `detail` 1 then 2; click 1 pauses immediately and records `tapPaused`, and
click 2 undoes that toggle before calling `toggleFull()`. The alternative — waiting ~250 ms to see
whether a second click follows — makes every pause feel late, which is the more common action of
the two.

**The handler is `boxTap()`, called from the `swallowNextClick` branch of the window-level `click`
listener, NOT from `onBoxClick`.** `onBoxDown` sets `swallowNextClick`, and that branch
`stopPropagation()`s on `window` capture — which is *above* the box, so `onBoxClick`'s own capture
listener never runs for a press the window owns. Putting the logic in `onBoxClick` looks right and
is dead code.

**What counts as "the picture":** `onBoxDown` records `tap = {x, y, mid}` where `mid` requires the
window to have been placed *before* this press (so the pinning click is not also a pause), the left
button, `hitRegion()` returning null (not a grab band, not a resize edge) and not the status bar.
`isBoxControl()` has already returned early, so the strip and its popups never reach here.
`onMove()` clears `tap` once the pointer has travelled more than `TAP_SLOP` (4 px), so a pan or a
move is not also a pause.

**The slop check must sit ABOVE `onMove`'s `if (!drag || !view) return;`, not below it.** Not every
press starts a drag: fullscreen with a picture that fits sets no `drag` at all, so a check inside
that guard never ran and the pause fired on release however far the pointer had travelled. Clearing
`tap` is about the pointer, not about a drag being in progress. Fixed v0.69.0.

## One cursor rule: it names what a press would do · `E40`

**`pressMode(reg)` answers "what would a press here start" — `resize`, `move`, `pan` or nothing —
and it is the same rule `onBoxDown` applies.** `applyCursor()` turns that into the cursor: the eight
resize arrows where a press would resize, the plain arrow everywhere else (user v0.548.0 dropped `grab`,
`grabbing` and `move`: pan and move still work, the cursor no longer announces them), and `none` once the
pointer has sat still `CURSOR_HIDE_MS` (2 s) over a placed preview (`curIdleArm()` from `onMove` on any real
move; `hideViewer` clears it). It is the only writer of
`box.style.cursor`, called from `onMove`, from `onBoxDown` after the drag is decided, and from
`endDrag()` — the last because a release with no further pointer movement has nothing else to
redraw it.

Before v0.69.0 the cursor was assembled inline in `onMove` from a different set of tests than
`onBoxDown` used, and the two drifted: fullscreen short-circuited to `''` and left the answer to
CSS, and a live drag kept whatever inline value the last hover had written. `.box.placed{cursor:default}`
is the fallback for the moment between `place()` and the first mousemove.

## Grab border and status bar are two independent three-way modes · `E41`

`borderMode` and `barMode` each answer `'always' | 'hover' | 'off'` for themselves, replacing the
`barFade` checkbox (may the pair fade) and `showStatusBar` (is the bar drawn). Added v0.70.0
because the old pair could not say "border always, bar only on hover", and "border off" was only
reachable by setting `frameMargin` to 0 — a size doing a visibility job.

- **`chrome()` returns 0 when `borderMode` is `'off'`.** That one line is the whole switch: the
  drawn strips, the insets, `chromeThickness()`, and `hitRegion()`'s move band all read it, so
  turning the visual off correctly takes the move handle with it.
- **Two idle classes, not one.** `baridle` hides `.cap` and `.vctl`; `edgeidle` hides `.edge`.
  `applyIdle(idle)` sets each only when that element's own mode is `'hover'`, so `'always'` never
  takes its class and one timer still drives both.
- **`borderVisible()` / `barVisible()` replaced `chromeVisible()`**, which could not answer for
  two elements at once. `hitRegion()` asks the border (the move band is the border's), `pressMode()`
  asks the bar.
- **The panel relabels itself.** `syncFurniture()` writes the subject of the two fade rows from
  which modes are `'hover'` — "Grab border and status bar fade after", or just one of them — and
  hides both rows when neither fades. `relabel()` rewrites `label.childNodes[0]`, so a row that
  will ever be relabelled must be **built with a hint**, or there is no `.hint` span to write into.

### Three questions about the bar, and they are NOT the same question · `E41`

This bit twice in one session, in both directions, so the three are now separate functions:

| | What it covers | Who asks |
|---|---|---|
| `pointerOverCap()` | the status bar rectangle, nothing else | `pressMode()` — the move handle |
| `pointerOverBar()` | that, plus the video strip, volume column and speed menu | fade-keeping |
| `pointerNearBar()` | a band up from the frame's bottom edge, `barHoverBand()` tall | fade-keeping |

**`pressMode()` may only ever use the narrowest one.** `onBoxDown` decides a move from
`capEl.contains(e.target)` — the literal bar — so anything wider makes the cursor promise a move
where the press pans. Folding the hover band in did it once; the pre-existing `overRect(vctlEl)`
in `pointerOverBar()` had been doing it since the strip shipped, over the strip's own background.

**`barHoverBand()` is `BAR_MIN_H`, or `BAR_MIN_H + VCTL_GAP + VCTL_H` (60 px) over a clip.** The
band has to clear the gap between the bar and the video strip, or the strip fades out from under a
hand crossing it on the way to the scrubber. Measured: parked 10, 40 and 55 px up from the bottom
all hold it open; 70 px lets it fade.

## The grab border is gone; the bar is the only handle · `E41`

v0.71.0 deleted the border outright rather than leaving it off by default. What that removed, so a
future session does not go looking: `frameMargin` and `borderMode` (both retired keys), `chrome()`,
`chromeThickness()`, `borderShown`/`borderFades`/`borderVisible`, `MOVE_BAND`, the `edgeEls` array
and its `.edge` CSS, the `edgeidle` class, and `hitRegion()`'s `'move'` kind — that function now
returns a resize region or null, nothing else.

**The status bar is the only move handle.** `pressMode()` and `onBoxDown()` both reduce to: on the
bar → move; otherwise pan if the picture spills, move if it does not. The two were already required
to agree (`E40`); with one handle left there is much less to disagree about.

### `barMode` docks the bar when it is 'always'

`'always'` puts the bar **below** the picture instead of over it; `'hover'` and `'off'` leave the
geometry alone. `barDock()` returns `BAR_MIN_H` or 0 and is added to `outerH()`, to the box's own
height, to `viewportBox().h` and to `fitFull()`'s `fixedH`.

- **Only 'always' docks.** A bar that fades cannot own layout — the picture would resize itself
  every time the bar came and went, which is the one thing worse than a bar drawn over it.
- **`.box.bardock .cap` is opaque.** The media is still absolutely positioned and clipped by the
  box's `overflow:hidden`, so a spilling picture runs on *under* the docked bar; the normal
  `rgba(30,30,46,.86)` would show it through. Measured with an 8-step zoom: image 4357 px tall in a
  903 px box, clipped, nothing visible through the bar.
- **The video strip needs no change.** It sits at `bottom: BAR_MIN_H + VCTL_GAP`, and the dock is
  exactly `BAR_MIN_H`, so it lands just above the docked bar on its own.

### The bar shows once pinned and fades on a still pointer (v0.322.0, user)

`barMode` 'hover' = hidden while hovering (`.box.barpin:not(.placed) .cap`, and `pointerOverCap()`
answers false so the invisible bar is no move handle), shown on `place()`, faded `barIdleMs()` (500)
after the pointer stops anywhere — `barWanted()` is `pointerOverChrome()` in and out of fullscreen,
so a pointer parked on the bar keeps it. `barStillFade` off: shown for as long as it is pinned.
Reversed: v0.73.0–v0.321.0 held the bar open while the pointer was anywhere on the preview, so it
never faded from under a picture being looked at; the user now wants the picture clear when still.
- **No bar in fullscreen** (user, v0.365.0): `barShown()` is false while `fullActive()`, so `barDock()` is 0
  and `fitFull()` uses the whole height. Leaving is Esc or a double-click; the bar's ⛶ is not reachable there.

**`onMove` calls `showBar()` once on the way OUT**, guarded by a `barOver` flag. Calling it on every
move outside the window would push the fade back on any movement anywhere on screen — which is the
failure the old "only call it when over" rule was avoiding, and the reason that rule cannot simply
be dropped. Measured: parked mid-picture for 1800 ms at a 300 ms idle, still shown; one move off the
window, faded; back on, shown.

## The floating video strip · `E36`

Play/pause, elapsed time, a scrubber, playback speed and sound, over the picture rather than in the
bar. Only over a clip (`.box.hasvid`), only placed (`.box.hot`), and only above `VCTL_MIN_H`
(`.box.tall`) — below that it would cover the clip instead of sitting on it.

**The scrubber's track** (user v0.514.0, `vseekPaint`, on `timeupdate`/`progress`/drag): an `appearance:none` range whose
4 px track is an inline `!important` gradient — every `video.buffered` range in the accent, the rest grey; the played
part has no colour of its own (user: a skip shows blue, grey, blue). v0.513.0 painted played blue and buffered light grey. Inline `!important` because Dark Reader rewrites a stylesheet gradient.

**It floats, so it reserves nothing.** No `btnGutter()` slot, no `barMinW()`, no `bottomGap()`. This
is the whole reason it is an overlay and not a second row: a reserved strip would have pushed the
zoom floor up again for every video, and a scrubber does not fit in the bar beside a 100 px zoom
slider anyway.

**Every element in it must be in `isBoxControl()`** — `vctlEl.contains(t)` covers the lot. The
capture listeners on `.box` eat a child's events otherwise, and the symptom is silence.
`pointerOverBar()` includes its rect for the same class of reason: without it the strip fades out
from under the hand reaching for the scrubber.

**Sound is the one control that can un-permit playback.** A clip autoplays *because* it is muted;
unmuting is allowed only because the click is a gesture. `playVideo()` therefore catches `play()`'s
rejection and falls back to muted rather than leaving a frozen preview. `soundWanted` carries the
choice from one preview to the next — `vidEl.muted` cannot, since `setMedia()` rewrites it.

**Native `controls` was rejected, and not only on looks.** A click on the native strip retargets to
`vidEl`, which is also the target for dragging the picture, so `isBoxControl()` cannot tell the two
apart and the control strip would be either dead or would eat every drag. Its fullscreen button also
escapes the frame, taking the bare video and losing zoom, pan and the bar.

**`clipSecs()`, not `secsOf()`.** `secsOf()` formats a string for the gate's debug line
(`"2s"` / `"length unknown"`); using it as a number silently makes every scrubber position `NaN`.

## The bar's controls clear the grab bands · `E37` — partly retired v0.71.0

> With the grab border gone, `grabBand()` is just `CORNER_REACH` (24 px) and the clearance now
> keeps controls out of the **corner resize zones**, which still exist. The reasoning below about
> reading the setting rather than the clamped thickness is moot; the padding trap is not.

The frame's own edges are draggable and the bar sits inside them, so a control under the bottom
corners (resize) or the side strips (move) is unreachable: `onBoxDown` gives the frame the press
before the control ever sees it. Every control therefore keeps `grabInset()` clear of both sides
of the frame, and the strip does the same.

**It is derived, not chosen.** `grabBand()` is the same `max(CORNER_REACH, RESIZE_IN + MOVE_BAND,
chrome() + borderWidth)` that `hitRegion()` tests, so raising the frame margin widens the clearance
instead of burying the slider. At the defaults that is 24 px, which puts `barMinW()` at 288 px for
a picture and 312 px for a clip (five buttons since the bar's ✕, `E68`).

**It reads `chrome()`, the SETTING, not `chromeThickness()`, the setting clamped to the frame.**
`barMinW()` feeds `minFrameW()` feeds `reflow()`, which is what sets `frameW` — asking about the
frame here is a loop. The setting is the larger of the two, so the clearance errs wide, which is
the direction that was asked for.

**The two paddings on `.cap` may not together exceed the frame.** `box-sizing: border-box` treats
padding as a *minimum*, not a share of the width: overflow it and the bar's border box grows past
the frame, and every `right:`-anchored control goes with it. Shipped wrong once — the buttons
stopped clearing the band and the slider jumped 10 px sideways at the narrowest zoom, which is the
exact failure the corner anchor exists to prevent (`E34`). `layoutChrome()` now clamps
`paddingRight` against what `paddingLeft` already took.

**The readout is left-aligned in its slot** (`.cap .zoom{justify-content:flex-start}`). The slot is
`BAR_ZOOM_W`, wide enough for "3,200%"; right-aligning it left a 24 px hole between the slider and
a short reading like "26%" — and that hole was inside `zctlEl`, so `isBoxControl()` swallowed the
press while `onMove`'s geometry still drew a move cursor over it. Reported as "the four-way arrow
shows but nothing happens".

**A control is never a move handle**, and the cursor now says so: `onMove` asks
`pointerOverControl()` — `root.elementFromPoint()`, because a document-level hit test only ever
names the shadow host — and leaves the cursor alone over anything `isBoxControl()` claims.

## Sound is remembered per site · `E38`

`cfg.siteAudio` maps host to `{muted, volume}` — **two independent values**, and both start silent
(`AUDIO_DEFAULT = {muted:true, volume:0}`): a preview that made noise on a page nobody asked it to
would be the worst possible first impression. After that the site's own answer is what a new
preview opens with.

- **`volume` is the UNMUTED level and is never overwritten by muting.** The mute flag overrides the
  output to silence; the level underneath survives, so the button toggles between silence and
  whatever was last set. A stored level of 0 is legal and means the button toggles 0 ↔ 0 — the
  icon changes and nothing else does. v0.67.0 removed a `toggleMute()` line that bumped a zero
  level to a default, because that made a deliberate 0 unstorable: it is the user's answer, not a
  gap to fill.
- **`saveAudio()` reloads before it writes.** The map is shared with every other tab on every other
  site; a read-modify-write against our own stale `cfg` would drop their entries.
- **The volume column and the mute button are one state.** Dragging the column to zero mutes.
  `syncVideoCtl()` shows a muted element as 0 rather than the level it will come back to, and puts
  `.muted` on `.vsound` so the icon goes red (`#f38ba8`).
- **An audio change never resumes a paused clip.** `applyAudioWish(wasPlaying)` takes the play
  state read *before* the change and only restarts what the change itself stopped — unmuting a
  clip that autoplayed because it was muted. It used to play unconditionally on any audio change,
  so touching the volume of a paused preview started it.
- **`volDrag` guards the column exactly as `zoomDrag` guards the zoom slider** — `syncVideoCtl()`
  writing `.value` mid-drag is a slider fighting the hand on it.
- **The column and the speed menu pop ABOVE the strip**, outside `vctlEl`'s rect, so
  `pointerOverBar()` counts them too or the bar fades out from under the pointer reaching for them.
  Both are clipped by `.box{overflow:hidden}` on a frame too short to hold them; accepted.

**The ⊘ popover (`blockPopEl`, `.pop`) lives in the shadow root, OUTSIDE `.box`** (v0.149.0):
`.box{overflow:hidden}` clipped it on a short window. It is `position:fixed`, placed by `placePop()`
on open and on every `layout()` — above the bar at the window's right end, clamped to the viewport,
free to spill past the window. Off-box is safe for clicks: dismissal fires only when
`composedPath()[0] === dimEl`, and `isBoxControl()` still lists it.

**The speed menu is a `.spop`, not a `.pop`.** It anchors to the rate button rather than the bar's
right edge, clamped so a narrow frame cannot push it off the left edge, and it joins `closePops()`
and `popOpen()` so one press closes it and the bar waits on it. Its custom field is a text box, so
`capOwns()` must claim the keyboard while it is open — `onPinKey` is capture on `window` and would
otherwise eat the digits.

**The ▶ that stops clips is a STROKED no-play glyph** (`ICON_NOPLAY`, two paths, `fill:none`). A
slash across a solid triangle reads as a triangle; outlining both is the only version that says
"no" at 13 px.

## Corrections to `E37` and the sound column

**The gap after the zoom readout cannot be closed completely.** The slider's right edge and the
buttons' left edge are both pinned to the frame's right edge, so the space between them is a
constant; a reading shorter than the slot's reserve leaves slack *somewhere* in it. Right-aligning
the readout put the slack before it (between slider and readout); left-aligning puts it after.
The only way to remove it is a slot that tracks the text, which moves the slider — `E34`. What was
done instead: `BAR_ZOOM_W` trimmed 52 → 44, measured against the widest reading the ceiling can
produce (`MAX_SCALE_ABS` 64 → "6,400%", 35 px at 11 px system-ui, plus `.zval`'s 6 px of padding).
Residual slack at a short reading is ~16 px.

**`box.style.cursor = ''` is not "no cursor", it is "whatever CSS says"** — and CSS says
`.box.placed:not(.pan){cursor:move}`. Suppressing the move cursor over a control therefore needs an
explicit `'default'`; the empty string left the four-way arrow exactly where the complaint was.
Child rules still win for the child's own box, so the buttons and sliders keep their `pointer`.

**`.cap .block` keeps `line-height:16px`.** The shared 18 px centres the letters of AA but drops the
taller circled glyph a pixel too low.

### The volume column: hover, with a close delay · `E38`

Hovering the sound button opens the column; leaving it closes after `VOL_CLOSE_MS`. Both halves
matter, and the project has now tried all three designs — the order is worth knowing, because two
of them look correct and are not:

1. **CSS `:hover` on a shared wrapper.** Failed: the pointer travelling from the button to the
   slider is briefly over *neither*, so the column vanished on the way to it. Whether it did
   depended on how fast the mouse moved, which is why it worked "a few of the times".
2. **Sticky — opened and closed by the button, dismissed on leave only after the slider had been
   used.** Correct, in that nothing could lose it, but tried and disliked: the button then meant
   two things at once, and the column outstayed its welcome.
3. **Hover plus a close delay** (current). The delay is what makes hover viable — a grace period
   cannot be outrun, where a hover test can.

Two details the delay alone does not cover:

- **The listeners are `mouseover`/`mouseout` on the wrapper, NOT `mouseenter`/`mouseleave`.**
  `.vvol` is a DOM child of `.vsound`, so enter/leave never fire for a crossing between the two —
  which is fine going *up* into the column (nothing closes it) and broken coming back *down*: the
  leave from the column armed the close timer and no enter on the wrapper existed to cancel it, so
  the column vanished while the pointer sat on the button. `mouseover`/`mouseout` bubble from
  descendants and fire on every internal crossing, so the close is always re-cancelled. Fixed in
  v0.67.0.
- **`toggleMute()` calls `openVol()`.** Once the column had been lost with the pointer still on the
  button, no further crossing existed to reopen it and clicking did nothing visible; the click is
  now itself a request to see the column.
- **The gap between button and popup is `padding`, not `margin`.** Margin is dead space outside
  the hover target; padding is inside it. The delay would have papered over this, but the dead
  pixels would still be there for the pointer to fall into.
- **`volDrag` re-arms the timer instead of letting it fire.** A drag is released wherever the hand
  happens to be, which is routinely off the column; without this the slider is taken away
  mid-adjustment.

**Why the column got STUCK open, and the two things that now stop it.** `volDrag` was armed on the
slider's `mousedown` and disarmed only on its `change` — and **a press on a range input that does
not move the value fires no `change` at all.** Click the thumb where it already is, or press and
release without dragging, and the flag is set for the rest of the preview's life: `laterCloseVol()`
sees it, re-arms, and the column can never close. Nothing recovers it short of tearing the window
down, which is exactly the reported symptom. Fixed in v0.68.0, two ways, because one of them is a
guarantee and the other is a repair:

- **`releaseSliders()` on the document's `mouseup`.** The release is the one event that always
  comes. `seekDrag` and `zoomDrag` are the identical shape and were cleared at the same time — the
  scrubber sticking stops it following the clip, and `zoomDrag` sticking holds the bar open for
  ever (`zoomBusy()`).
- **`openVol(e)` clears `volDrag` when `e.buttons === 0`.** Hovering the button with nothing held
  cannot legitimately be mid-drag, so no stuck flag survives the next hover. The `buttons` test is
  load-bearing: a real drag that wanders off the column and back must NOT be reset.

`.vvol` is shown by the `open` class only — there is no `:hover` rule left, so JS is the single
source of truth for its visibility.

### Our fullscreen hides the page's scrollbar

Fullscreening the *document* leaves the page scrollable underneath, so its scrollbar is still drawn
down the side of our black backdrop. `lockScroll()` sets `overflow:hidden` on **both**
`documentElement` and `body` — which of them carries the scrollbar is the page's choice, not ours —
and `unlockScroll()` puts back the exact inline values it found.

**Restore what was there, do not clear.** A page may carry its own inline `overflow`, and blanking
it is a change to the site that outlives the preview. The saved value is re-assigned verbatim;
assigning `''` is what "there was none" has to mean, and it is only used when that is true.

The lock reclaims the scrollbar's width, which fires `resize` → `fitFull()`. That is idempotent and
happens under the backdrop, so it is invisible.

**The rate clamp is the browser's, not ours.** Chromium throws `NotSupportedError` outside
[0.0625, 16] and Firefox ignores the assignment, so `setRate()` clamps and the readout shows what
stuck — the same contract as the zoom field.

---

## Gotcha: a capture listener on the box eats its own children's events

`onBoxDown`/`onBoxClick` are capture listeners on `.box`, and a control inside the box is a
*child* of it — capture descends from the ancestor, so those two run first and their
`stopPropagation()` keeps the child's own handlers from ever firing. Found on the X button, which
looked correct, hovered correctly, and did nothing. Both handlers now `return` early on
**`isBoxControl(e.target)`**, which is the one list of exempt controls — the bar's buttons, both ✕, the ⊘
popover, the zoom cluster and the video strip. Any new control placed inside the box
goes in there — it is not optional, and the symptom is silence. Found 2026-09-03 in browser testing; nothing
static catches it — `node --check` passes and the markup is fine.

## Screen size: big pictures shown small, the full one on a zoom · `E87`

User v0.595.0: a 45 MP picture looks no better than its screen-size copy on a 1080p monitor, and is what makes flipping slow. `view.url`,
`natW/natH`, the zoom %, saves and the caption always stay the original's; only what is drawn changes.
- **A copy** (`copies`, `copyMake`; `screenPx()` = whole screen in real pixels, so windowed and fullscreen share one): for ≥ 4 MP and at
  least twice the copy's pixels. `createImageBitmap` with a resize, drawn on `coverEl`; `imgEl` keeps the full `src` but `visibility:hidden`, so
  the browser never decodes it. `copyOn` = that state: anything that would reveal `imgEl` or drop the cover (`stageCover`, `showCover`)
  must check it. `coverSync` redraws the canvas at its shown size (a browser scales a canvas roughly).
- Measured (45 MP, 16 MB, Chromium, fast PC): full picture 0.6–3 s to paint with a ~0.25 s freeze; copy from **bytes** ~0.3 s off the
  main thread (freeze ≤ 76 ms), then 1 ms; copy from a held **Image** freezes ~0.3 s. So bytes (`heldBlobs`: opened galleries) are copied 8 ahead / 3
  behind, two at once; an Image only for the next two after a 400 ms rest. `fetch(only-if-cached)` to get an Image's bytes: misses and
  logs a console error. Sharpness against a Lanczos shrink: as good or better than the canvas shrink used before.
- No copy: animated files, a JPEG stored turned (`exifTurned`: browsers disagree on resizing those), an Image that is not `.jpg`. ≤ 14 kept
  while browsing (8 under 8 GB), 3 otherwise; ~8 MB each.
- **The site's own smaller file** (`probeSmaller`, in `probeImage`): where the element's srcset states widths (`sizesNote`), the original's size
  is read from the start of its download, that is stopped, and the narrowest file that still fills the screen (half the pixels or less) is loaded:
  `{w, h: the original's, display: small file}`; `isPart(res)` = display is an http address. Refused when its shape differs by 1.5 % (another
  crop) or it is narrower than stated: then the original as before. Only stated srcset sizes; sizes known from a URL pattern or offered as links on the
  picture's page are not used.
- **Zoom** (`fullCheck` from `layout`): once the picture shows over 1.05 × the pixels at hand, `fullLoad` turns the ring, downloads the
  original if only the small file is here, decodes it under the cover and swaps at the same zoom and place. It stays until the next picture.
- Fixtures: `big-pictures.html`, `door-skip.html?big&draw=1` (TESTING.md).

## Ad blockers drop our click listeners by their source text · `E86`

uBlock Origin's `aeld` scriptlet (`prevent-addEventListener`) replaces `addEventListener` in the page: a listener whose type
and source text match a site's rule is silently never attached. Tampermonkey's scripts get the same replaced function.
efukt.com's rule is `aeld, click, preventDefault` (uAssets `filters.txt`): 40 of our click listeners were gone, both ✕ included,
while everything on `mousedown` (pinning, dragging) worked (user v0.589.0).
- **Handlers call `noDefault(e)`, never the method by name**, in code or in a comment inside the handler: the rule reads the
  source text. `test-resolver.js` fails on it. The dock's one use is on `mousedown`, no known rule.
- Same helper in Open Links in New Tab 1.50.0, Forum Stumbler 0.94.0, RNFP 6.23.0; rule in `../CLAUDE.md`.
- Same symptom on another site (a button dead only with the ad blocker on): grep the site in uAssets `filters/*.txt` and
  AdGuard's base list for `aeld` / `prevent-addEventListener`, and look for its word in the handler.
- Tried and removed: re-delivering clicks "swallowed by the page" (v0.590.0). The click arrived; there was no listener.
- Fixture: `test-pages/lone-gif.html?aeld=click,preventDefault`; `__dropped` lists what was refused.

### Widget and link bar vs the window (v0.315.0)

The frame is capped at the viewport (4 px edge gap); `bottomGap()` is that gap plus `STATUS_TIP_H` only
under `keepClearStatus` (the browser's link-address bar paints over the page's bottom-left). The widget no
longer reserves floor. `clearWidget()` (from `clampPosition`) nudges a window that overlaps the widget
sideways or up/down, smallest move that stays on screen, only on axes still auto (`view.autoX/autoY`:
false once the user placed that axis); with no clean move it slides as far as there is room, or under
`keepClearWidget` shrinks the frame from the widget's side. Fullscreen ignores the widget too (v0.329.0, user: the widget only floats over the black, and fades there).

## The top layer · `E80`

User, 2026-12-05: the preview goes above every other thing on the page; our widget must still show over it. Trigger:
Steam's workshop card tooltip is a `popover`, and the top layer beats any z-index.

- **Tree order is still the stacking spec.** `topHost(h)` marks a host (`data-hz-top`); `topRestack()` takes the
  marked hosts from the preview's host on, in tree order, and hide+shows each as `popover="manual"`, then re-shows
  any open tip (`data-hz-pop`). Marked hosts before the preview (`galHost`, `galFlyHost` at rest) lose the attribute
  and stack by z-index as before. A new host that must sit over the preview: `topHost()` it and put it after the
  preview in the tree; nothing else.
- **Every marked host needs `all:initial` first in its inline style**, or the UA's `[popover]` box (inset 0, border,
  padding, Canvas background) draws round it. The privacy notes lacked it until v0.525.0.
- **When it runs** (`topWatch`, armed by `buildViewer`): a `MutationObserver` on `<html>`'s and `<body>`'s children
  (a marked host inserted or moved; microtask, so before paint); the page's `beforetoggle` open (restack in a
  microtask, after the page's `showPopover` returns) with `toggle` as backstop for browser-driven popovers; dialogs
  fire both since Chrome 132; `fullscreenchange`, since the fullscreen element enters the top layer after us.
- **The page's own fullscreen is left alone** (`E35`): no restack while `document.fullscreenElement` is set and
  `screenFull()` is false, so a YouTube fullscreen still covers our widget as it always did.
- **Not covered:** a popover inside a site's shadow root (its toggle events are not composed); a page stylesheet
  styling `[popover]::backdrop` (inline style cannot reach it); another script that also re-raises on `toggle`
  would ping-pong with us.
- Measured 2026-12-05: Steam RimWorld browse page in Chrome 156, the card tooltip open and wholly under the preview,
  widget above it; test page with a page popover shown before and after the preview, a `showModal()` dialog, the
  settings panel over the preview, focus kept in a panel field across a restack.

## The bar's ⛶ and the bar's dodge (v0.528.0)

- **No corner ⛶** (v0.528.0–v0.537.0 one sat left of the ring ✕; removed v0.538.0, user: three ⛶ in a gallery were
  one too many — the bar's and the gallery picture's stay). The bar's ⛶ sets `playKeepAt`, so its fullscreen change
  leaves a slideshow running (user: toggle without pausing); `onBoxDown` does not pause on it.
- **The bar reacts only to the preview under the pointer** (`onMove`: `ptrOnScene(e) && e.target === host`): the
  settings panel over the window leaves the bar as it is (user v0.529.0:
  test a setting without the window reacting under the panel). Its fade settings sit in the Preview tab.
- **The bar's buttons and zoom cluster move left of the page widget** as well as the gallery's corner picture and
  strip (`barFlyShift`; user: on a normal page they went under the widget and could not be reached).

## Closing a pinned preview: flight back and border (v0.538.0, `E83`)

- **`unplace(quick)`**: `backFrom()` reads the picture's rect, src and element (`tour.el`, else `active`) BEFORE
  `leaveFull` relayouts it; a fullscreen being left by `restoreFull` stashes its rect in `backFullRect` first.
  `backGo` waits for `fullscreenchange` (≤ 800 ms) when the document is still leaving our fullscreen (`!galScreen`),
  or the target rect is the fullscreen page's. Then `backFly`: a `data-hz-pop` popover ghost `<img>` from the window's
  rect to the picture's (`ghostFly`, `GAL_FLY_MS`), then `backMark`: a ring in the shared edge colour (`hzEdge`,
  `docs/GALLERY.md` "One edge colour") with a light 1 px rim (dark blue alone vanished on dark pages), following
  scroll, dropped only when the pointer is on that picture (user v0.539.0). Video: border only.
- **Opening never flies** (user v0.560.0 reverted v0.539.0's `arriveFly`: only closing a pinned or fullscreen
  preview flies). The close border hides while any preview is up (`backMarkPut` from `showViewer` / `hideViewer`).
- **Only on a page of pictures** (user v0.591.0): `manyPics()`, the widget's own counts (2+ pictures, or 2+ gallery covers,
  where the widget itself hides). A lone picture closes with no flight and no border. Gallery cells and a picture from
  another page always get both.
- **The border is a low ordinary layer** (`BACK_MARK_Z`), not a popover (user v0.591.0: it lay over the settings window).
  Do not put it back in the top layer.
- Hover previews never fly.
  Off screen (not a gallery cell): `scrollIntoView` centre first.
- **`quick` (no flight)**: `twPageBtn`, a typed page/gallery, `galChainStep`'s switch, `galHide`, `bigChipOpen`, the
  page reset. The user wants a page step's close instant; a closing gallery takes its cells with it.
- **A picture from another page** (`__hzBase` set and not this page, not a gallery cell): `landGo` stores
  `{u, k, t}` under `LAND_KEY` (`SS_KEYS`, so privacy mode keeps it in tab storage) and loads the page; `landArrive`
  (boot, the `tabHeldLoad` sessDone, and 1.5 s later for a site that navigates without reloading) matches `landKeys`
  (src, data-src, data-lazy-src, the link's href, all resolved through `baseOf`) for 60 s, tried at 0/0.6/1.5/3/6 s
  while a lazy page fills. User chose this over scrolling to the next-page link: showing pictures of a page you are not
  on surprised them. Following live is impossible: a page load ends fullscreen and this script instance.

## The focusing press · `E82` (retired v0.550.0)

v0.535.0–v0.549.0 ate the press that brought the browser forward (`focusEat`) and ignored moves while the browser
was not focused (`ptrOnScene`). User v0.550.0: both removed; the trouble they answered came from missing features.
A click into an unfocused browser acts at once.
