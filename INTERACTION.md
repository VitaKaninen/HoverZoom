# Preview window — interaction reference

What the preview **window** does, as a state machine. Menus, buttons, the status bar contents and
the loading ring are out of scope except where they change what the window itself accepts.

Describes `Hover-Zoom.user.js` **v0.320.0**.

**Two words the user uses:** *the widget* is the floating ◀ `n / N` ▶ box; *the browse* is the pinned
preview stepping through a queue of the page's pictures. The code and `docs/` say `tour` for the browse.

**This file is the vocabulary, not the reasoning.** Each item is one or two lines saying what the window does. *Why* it does it lives in [`docs/`](docs/) — `E` items point straight at the section that holds the argument, and every other ID can be found with `grep -rn "S05" docs/`.

---

## How to cite this document

Every item has a short permanent ID. Say the ID instead of quoting:

| Prefix | Covers | Example |
|---|---|---|
| `R` | The governing rule | `R1` |
| `P` | Preconditions — what must be true before anything opens | `P4` |
| `S` | States | `S10` |
| `T` | Transitions | `T17` |
| `K` | Terminators — what closes a hover window | `K3` |
| `B` | Button map rows | `B2` |
| `E` | Known edges and consequences | `E1` |

**IDs are permanent.** New items are appended with new numbers; a removed item's ID is retired and
never reused, so a reference in an old conversation never silently points at something else. If an
item's *content* changes materially, the ID stays and the change is noted in `## Changes` at the
bottom.

**Retired, never to be reused:** `E4`, `E5` — defined against v0.9.0 and dropped without a note, so they were dangling citations for several versions — and `S07`, `S08`, `S09`, `S11`, `T08`, `T09`, `T11`, `T12`, `T13`,
`T14`, `T20`, `E3` — all of them belonged to the detached state, which v0.28.0 removed — and
`T25`, the move-freeze, removed in v0.34.0 — and `B2`, the right-button map, removed with `pinButton` in
v0.126.0. See the 2026-09-04 rows in `## Changes`.

---

## Index

| ID | Name | Family | Held open by |
|---|---|---|---|
| `S01` | idle | waiting | — |
| `S02` | armed | waiting | the source image |
| `S03` | resolving, silent | working | the source image |
| `S04` | resolving, visible | working | the source image |
| `S05` | hover-held | open | the source image |
| `S06` | hover-held, upgrading | open | the source image |
| `S10` | placed | placed | nothing |
| `S12` | placed, image spilling | placed | nothing |
| `S13` | dragging (pan), placed | transient | the held button |
| `S14` | dragging (move), placed | transient | the held button |
| `S15` | placed, upgrading | placed | nothing |
| `S19` | dragging (resize), placed | transient | the held button |
| `S20` | dragging (zoom slider), placed | transient | the held button |
| `S21` | typing a zoom level, placed | placed | nothing |
| `S22` | holding the scrubber, placed (clip only) | placed | the held button |
| `S23` | speed menu open, placed (clip only) | placed | a press anywhere else |
| `S24` | volume column showing, placed (clip only) | placed | the pointer leaving it, after a delay |
| `S25` | browse — placed, stepping through a queue of the page's pictures | placed | nothing |
| `S26` | scrubbing — an arrow held, the counter running | transient | the held key |
| `S27` | slideshow — browsing that presses ▶ by itself every `playDelay` s once the next original is in; playing or paused | placed | nothing |
| `S16` | suppressed | gone | — |
| `S17` | fading out | gone | — |

**There are two states, and everything else is a phase on the way in or out of one of them:
`S05`, which the image holds open, and `S10`, which nothing holds open.** One gesture separates
them — a press on the window.

The ladder used to have a third rung between them (`S07`, detached: dragged aside, but still
dying the moment the pointer left it). It is gone. Its defining behaviour was that a window you
had deliberately positioned would disappear on its own, which is the opposite of what
positioning one means.

---

## R — the governing rule

### R1 · One holder at a time

**Exactly one thing holds the window open at any moment, and leaving that thing ends the window.**

- While it is a hover preview (`S05`, `S06`) that thing is **the source image**. Never the window —
  the window is invisible to the pointer and cannot hold itself open.
- Once placed (`S10`) **nothing** holds it. It ends only on an explicit dismissal.

There is no third answer any more. `S07` used to be held by the window itself, which is what made
a deliberately positioned window vanish when the pointer wandered off it.

Every hover bug this script has had came from two things holding it at once. Any proposed change
that reintroduces a second holder should be treated as a regression until argued otherwise.

### R2 · One window at a time

**While a window is placed, no new preview opens.** Hovering is off until it is dismissed, which
costs one click anywhere outside it.

This is not a limitation working around the code; it is what keeps every other gesture
unambiguous. Two windows on screen would have no answer to which one the wheel zooms, which one
the arrow keys pan, or which one Escape closes — and the page is still readable and scrollable
underneath, so the reason to want a second one is thin.

*Code: `onOver`, `onOut`, `cancel`, `dismiss`, `place`, `unplace`.*

---

## P — preconditions

None of the states are reachable unless all of these pass, evaluated the moment the pointer
arrives — nothing is decided in advance.

| ID | Precondition | Default |
|---|---|---|
| `P1` | The element is an `<img>`, a **playing gif-style `<video>`** (`E16`), or has a CSS background image and contains no `<img>` of its own | — |
| `P2` | Displayed at least `MIN_DISPLAYED` on screen | 16 px |
| `P14` | Displayed under `SMALL_BELOW` on its longer side: previews only as an **avatar** (square-ish, and the original found is ≥ 96 px and ≥ 2.4× its size on the page; nothing, not even the ring, until one is found — except in a learned avatar area, `P16`) Anything else that small is a button or an icon. An **emoji** (alt is an emoji or `:shortcode:`, an emoji class, or a known emoji host — `E73`) is decided first, at any size under 128 px and even under `MIN_DISPLAYED`. Skipped under `activation: modifier` | `SMALL_BELOW` 48, `smallAvatars` on, `smallEmoji` on |
| `P3` | Displayed no larger than `maxDisplayed` — **retired in v0.40.0**, nobody could name a reason to skip big pictures | — |
| `P4` | Not a media/plugin tag, and no **player** on this page covering it: not inside a `<video>`, not sitting in a **video surface** (a laid-out player's rectangle, or the player box derived from it), and no **dormant** (not laid out) player in it or within three ancestors — a laid-out player beside it is beside it, and geometry alone decides whether it covers it. A `<video>` that is muted, controls-less, looping or autoplaying, and under a minute long is an animated picture rather than a player — it is none of those things (`E12`). No setting — a player on the page always wins | — |
| `P5` | The site passes the blacklist / whitelist test. The host tested is the **page's**, not the frame's (`E29`) | blacklist, empty |
| `P6` | The hotkey (`modifierKey`). Under `activation: modifier` it must be held — **either order**, hold then point or point then press (`E28`). Under `hover` the reverse: held, or tapped off for the tab with `hotkeyToggle`, it holds previews back (`E66`) | activation = hover |
| `P7` | Not page furniture — a CSS background that is part of the page rather than a picture on it (`E17`) | `skipFurniture` on |
| `P8` | Neither the displayed URL nor any candidate is on the never-preview list | `blockList` empty |
| `P9` | Not marked decoration by the page itself: no `aria-hidden="true"` (ignored on an `<img>` with non-empty `alt`), no `role="presentation"`/`"none"` on the element | `skipFurniture` on |
| `P15` | A CSS background is not a **sprite sheet** — one slice of a sheet of icons: drawn over 1.5× the box in both axes, or a box ≤ 128 px offset into it by negative px, or (checked by loading the file, before resolving) a box ≤ 128 px drawing it at natural size when the file is over 1.5× the box in both axes. `cover`/`contain` never are ([`docs/GATES.md`](docs/GATES.md)) | — |
| `P16` | A small square picture inside a **learned avatar area** for this site skips `P14`'s avatar handling and previews as an ordinary picture: ring at once, regular placement, a press on it pins. Three confirmed avatars sharing a page structure (`domChain`) make an area, any number per site; three matched hovers in a row with no avatar-sized original remove it; unused 90 days it is marked (still working), and a marked area used again lengthens the site's span; deleted a year past it (v0.206.0–v0.209.0, [`docs/GATES.md`](docs/GATES.md)) | `smallAvatars` on |
| `P11` | Not a thumbnail leading AWAY to a video page: no ancestor `a[href]` matching the video-URL shapes. A different question from `P4` and a different setting since v0.59.0 — that one is about where you are standing, this one about where the picture goes (`E31`). It still refuses when the page holds a dormant `<video>` — a site that previews its own videos, remembered per site from then on (`E61`) | the bar's ▶ off (v0.531.0; `videoMode` scopes only the browse) |
| `P12` | Anything that moves is allowed to reach the frame at all — a video file by its URL, an animated GIF/WebP/APNG by sniffing its first 4 KB (`E27`, `E31`, `E32`) | the bar's ▶ on (v0.531.0) |
| `P13` | The frame is not a captcha — reCAPTCHA, hCaptcha, Cloudflare, Arkose, Google's `/sorry/` page — judged by the frame's own URL, once, at load ([`docs/GATES.md`](docs/GATES.md)) | — |
| `P10` | Not a **band** across the top of the page (`E20`) — a masthead, channel banner or leaderboard ad. The one furniture rule that applies to an `<img>` as well | `skipFurniture` on |
| `P18` | A picture the page already draws at least as large as a preview would be: no preview, but a ⌕ chip on its corner opens one pinned, to zoom ([`docs/SETTINGS.md`](docs/SETTINGS.md) `bigChip`) | `bigChip` on |
| `P17` | Not a **door**: a thumbnail in a learned door area for this site — same-origin link to a page that, for three thumbnails of this structure, held no copy more than 1.5× bigger than drawn (search results, gallery covers). Refused silently, so a click follows the link; out of the browse too. Learned from hovers and from the idle door scan (no hover: 3 linked pages of each grid, `doorScan`); keyed by the link's first path segment too, so `/gallery/` and `/photo/` cards in one grid are separate areas; 10 % of refused hovers recheck silently and a leaf drops the area at once; ageing as `P16`; Settings → Per-site fixes → Forget ([`docs/GATES.md`](docs/GATES.md)) | learned, none at first |

The element tested is not always the one under the pointer. When the hover target fails `P1`, a
single picture directly beneath it in the same card is tried instead (`E18`), and that picture
then faces every precondition here in its own right.

A candidate that passes all ten still shows nothing unless a probe finds an image **shaped like
it** (`E19`) that passes `bigEnough()` — see `T04`. By default (`sizeGate` off, v0.168.0) that is
"the window would draw it larger than the page does", so the page's own picture previews enlarged
(up to `zoomLimit`, 4×) when nothing bigger exists. With `sizeGate` on it is **larger than**
what is displayed, strictly (the ratio setting retired v0.503.0). Either way it
applies to what a linked page declares as well, and the page's own file wins over the linked page's
when it is bigger.

`P7` is five separate tests, listed in `E17`. It applies to CSS backgrounds only; the one rule
that also judges an `<img>` is `P10`, and it is deliberately much narrower. `P10` runs on CSS
backgrounds too, which is not an accident — see `E20`.

`P8` is checked in three places — before the spinner (`eligible`), before any candidate is probed
(`collectCandidates`), and in the not-larger fallback — so a blocked image costs no request and
shows no ring.

`P9` reads the element itself and never an ancestor: carousels routinely mark cloned slides
`aria-hidden`, and those are real pictures on screen that a user will hover.

*Code: `eligible`, `eligibleDirect`, `coveredMedia`, `wallpaperReason`, `decorativeReason`,
`blockMatch`, `playerSurfaceReason`, `videoLinkReason`, `overVideoSurface`, `siteEnabled`, `onOver`, `doorReason`/`doorVerdict`/`doorLearn`/`doorHover`/`doorAt`.*

---

## S — states

### Waiting

#### S01 · idle
No window, no timer, no memory. The resting state.
- **On screen:** nothing.
- **Ends on:** the pointer entering an eligible element (`T01`).

#### S02 · armed
The pointer is on an eligible element and the `hoverDelay` timer (default 50 ms) is running. Nothing has
been requested yet.
- **On screen:** nothing.
- **Held by:** the pointer being on the element.
- **Ends on:** leaving the element — silently, with no trace and no network cost.
- **Nothing paints before 150 ms (`E62`)**, and on a site with a learned wait not before that:
  `S03`/`S04` still start on time, but nothing — not even the ring — appears until the wait is
  over; a hit that arrives inside it is kept back and painted the moment it ends.

### Working

#### S03 · resolving, silent
Probes are in flight. For the first `SPINNER_DELAY` (150 ms) nothing appears at all, so a cached or
instant hit never flashes a ring.
- **On screen:** nothing.
- **Held by:** the pointer being on the element.
- **Ends on:** a result, exhaustion of the candidate list, or leaving the element.

#### S04 · resolving, visible
Still searching past 150 ms. The ring appears near the cursor and trails it. There is still no
window.
- **On screen:** the ring only.
- **Held by:** the pointer being on the element.
- **Ends on:** the first hit (`T03`), no hit at all (`T04`), or leaving the element.

### Open — held by the image

#### S05 · hover-held
The window is up and transient.
- **Placement:** decided once, when it opens, and never revisited. With `position: auto` (the
  default) it opens centred, or centred on the pointer when the centre misses it. With `position: cursor` it opens beside the pointer and is nudged the smallest distance that puts the pointer
  `REACH_INSET` (10 px) inside its edge. (`cursorGap` was retired in v0.40.0: that nudge always
  overrode it, so the gap could never survive.) With `position: under` (v0.269.0) it opens
  centred on the pointer, then clamped on screen like the others. With `position: remember` it opens where a pinned
  preview was last dropped — the centre until one is (`E64`) — and the pointer is *outside* it, so the press that pins it is the one on the picture
  itself (`E30`). Either way it stays 4 px clear of the viewport's edges and **24 px clear of the
  bottom**, which is where the browser paints the link target it would follow (`STATUS_TIP_H`).
- **On screen:** the window, **pointer-transparent** — but only to *hover and wheel*, which is
  the distinction that matters:
  - **hover** passes through. `mouseover` reaches the element underneath, which is what makes a
    scan across a row of thumbnails give one window per thumbnail.
  - **the wheel over it** pins it and zooms it (`twWheel`); off it, the page scrolls and the
    scroll closes the window (`K2`).
  - **a press or click does NOT.** It genuinely lands on the page, but the script's own
    document-level capture listeners test the pointer against the window's rectangle and claim
    it before the page sees it. See `E1` — that is the price of click-to-pin.
- **Held by:** the pointer being on the source image. Nothing else (`R1`).
- **Accepts:** left press → placed (`T07`), on the press, whether or not it turns into
  a drag; right press → dismiss (`T10`), and
  the browser's own menu is suppressed with it. Default button map `B1`. This is the one state
  that keeps right-click: the window is transparent here, so the browser's menu would come up for
  the *thumbnail* underneath (`E9`).
- **The wheel over the window or its picture pins it and zooms** (`E22`); anywhere else it is the
  page's, and the scroll takes the preview down with it (`K2`).
- **Ends on:** leaving the image, **immediately** — no grace period, even though the window is
  sitting under the cursor.

#### S06 · hover-held, upgrading
`S05` while the search is still running, because a bigger original may exist (always on since v0.39.0, was `keepSearching`, on
by default, up to 8 probes).
- **On screen:** the window, plus the ring docked into its lower-right corner — the only signal
  that what you are looking at is not final.
- **On upgrade:** the frame keeps its centre; only the pixels change.
- **Ends on:** as `S05`. Leaving mid-search does **not** abort loads already in flight (`E6`).

### Placed — held by nothing

#### S10 · placed
A wheel notch or a press promoted it — a scroll, a click, a drag, or a resize, all the same
thing. The backdrop starts catching clicks meant for the page, and the keyboard belongs to the
window. **The size is still not settled: the frame goes on following the picture up to the
growth ceiling, and only a hand resize pins its edges** (`E22`, `E23`).
- **On screen:** the window and an invisible backdrop. Nothing is dimmed: the reason to
  place a window is to compare it with what is behind it.
- **Held by:** nothing. It outlives hover, scrolling and focus loss entirely.
- **The page underneath stays alive to read.** The scrollbar and keys still scroll it under the
  window. A **wheel off the window** scrolls it too and **closes the window** (a gallery turns its
  page instead). It does not act on clicks, and no new preview opens while this one is up (`R2`).
- **Accepts:** wheel **over the frame** → grow the whole window about the pointer to the viewport,
  then zoom the picture inside it, also about the pointer (`WHEEL_ZOOM_STEP`, 15 % per
  notch, `E22`); the wheel **over the widget** flips pictures (`S25`); anywhere else it scrolls the page and closes
  the window; `+` / `−` → zoom about the frame centre (1.25× per press), **down past the
  fit and into the frame's background** (`E26`); `0` → fit the picture to the current frame;
  ← → `[` `]` step pictures, ↑ ↓ turn the page (the keyboard never pans — drag does); **a corner or an edge → resize** (`S19`, `E23`);
  **the frame margin or the status bar → move, always** (`S14`, `E25`, `E21`); **the middle
  → move the frame, or pan the picture once it is spilling** (`S14` / `S13`).
- **Its status bar carries five buttons, and only here**, right to left: ✕ close (`E68`), ⛶ fill the screen
  (`E35`), ⊘ never preview this image, which asks first (`E11`), a no-play glyph that stops
  showing clips in this tab (`E27`, clip only), a magnifier to show where the full-size picture
  is (`E75`, only while the window still shows the page's own copy), AA smooth-or-hard-pixels, a plain toggle
  (`E31`). **Every one of them clears the frame's grab bands** (`E37`). The ⊘ and the magnifier open a
  popover, **upward** out of the bar; a press anywhere else in the frame closes it. A second ✕, a
  ring, sits 10 px inside the top-right corner and stays when the bar fades (`E68`); left of it the slideshow's
  ▶ / ❚❚ (`T44`).
- **Over a clip, a translucent strip floats above the bar** (`S22`, `E36`): play/pause, elapsed
  time, a scrubber, playback speed and sound. It overlays the picture and reserves no layout, so
  it costs the zoom floor nothing. Hidden on a frame shorter than 110 px.
  - **Speed** opens a menu upward (`S23`) — 10/25/50/100/125/150/200/300 % plus a custom field.
  - **Sound** — the button mutes and unmutes and turns red while muted; hovering or clicking it
    reveals a vertical volume column (`S24`). The mute flag and the unmuted level are two
    separate values remembered **per site**, and every site starts muted at level 0 (`E38`).
- **And a zoom cluster left of those buttons:** a 100 px slider stepping through round zoom
  percentages, and the current level,
  which is clickable and becomes a text field (`S20`, `S21`). Zooming from either **holds the
  frame's bottom-right corner still**, so the control does not run away from the pointer driving
  it (`E34`). The level shows on a hover preview too, but only when it is off its fit; the slider
  is placed-only. **A placed frame is never narrower than its bar's controls** —
  288 px, or 312 px while the no-play button is there (`barMinW()`), and wider still if the
  frame margin is raised — the controls always clear the grab bands (`E37`).
- **May be dragged partly off the screen** (`E21`); the frame itself never grows past the viewport.
- **Ends on:** a press anywhere outside it, either button — a right press there brings no menu
  (`E65`) — Escape, either ✕ (`E68`), or the hotkey (`K9`, `E66`). **Right-click on the window does
  not close it** — it raises the browser's own menu over the picture instead (`T21`, `E9`).
- **Note:** the key and wheel listeners are bound on `window` in capture, so they outrank the page
  and any sibling userscript.

#### S12 · placed, image spilling
The frame has reached the viewport, or has been pinned by a hand resize, so zooming in
pushes the image out past its edges. That is the moment panning starts to mean something — and the moment the frame around the
picture becomes what moves the window, because the middle is now the pan surface (`E25`, `E21`).
- **Cursor:** the plain arrow (v0.548.0; was `grab`).
- **Accepts:** drag the image to pan (`S13`); wheel keeps the pixel under the pointer where it is.
- **Zoom ceiling:** `MAX_ZOOM` (32×).

#### S13 · dragging (pan), placed
Press in the middle while the picture is spilling — and only while it is spilling; with nothing
to pan the same press moves the frame instead (`S14`). The picture moves inside a frame that
stays put.
- **Cursor:** the plain arrow (v0.548.0; was `grabbing`).
- **Bounds:** clamped so the frame never shows past the edges of the picture — and **what the
  clamp refuses moves the window instead** (`E32`), so a frame bigger than the screen still has
  reachable edges.
- **It outlives the window and the browser** (`E24`): once started, the pan follows the pointer
  across the frame's edge and off the browser entirely, and ends on the release wherever that
  happens.

#### S14 · dragging (move), placed
Press on the **frame margin** or the **status bar** (`E25`), or anywhere in the **middle** of a
frame whose picture is not spilling. The whole frame moves; the picture stays put inside it, and
its size is not touched — moving used to freeze it, and no longer does (`E22`).
- **Cursor:** the plain arrow (v0.548.0; was `move`).
- **Bounds:** it may go off the edges of the screen, but never so far that less than 72 px of it
  is left in view (`E21`).
- **The frame margin and the status bar move the frame whatever the zoom** — together they are
  the title bar, and once the picture spills they are the only handles that move rather than pan
  or resize (`E25`, `E21`).

#### S19 · dragging (resize), placed
Press on a corner or an edge. The frame is resized with the opposite edge anchored, and the
picture follows or does not depending on what it was doing (`E23`).
- **Cursor:** `nwse-resize` / `nesw-resize` on a corner, `ew-resize` / `ns-resize` on an edge.
- **Aspect:** free — drag the window to any shape you like. **Shift** locks it to the frame's
  shape as it was when the edge was grabbed (`E23`).
- **Bounds:** no shorter than 48 px and **no narrower than `barMinW()`** — 288 px, or 312 px while
  the no-play button is there (`E34`, `E37`); at the default border that is a 290 × 50 window, which is what keeps the
  ⊘ reachable at any size (`E25`). No larger than the growth ceiling.

#### S20 · dragging (zoom slider), placed
Press on the slider in the status bar. Zoom follows the thumb from the picture's fit (or 25 %,
whichever is lower) up to `MAX_ZOOM` — but never below the scale at which the frame stops
shrinking and letterboxes the picture instead (`noBarsScale()`), which for a narrow picture is
well above 25 %. One slider step is one **round** percentage — 5 % apart up to
200 %, widening with the level (`ZOOM_BANDS`) — so 100 % and its neighbours are always on the
track. The ladder is never longer than the track has pixels, or the thumb could not land on every
stop (`fitStops()`); a bigger `MAX_ZOOM` would buy its range by coarsening the low end.
- **The frame's bottom-right corner does not move** while it grows or shrinks; the picture zooms
  about the frame's centre (`E34`).
- **The bar cannot fade while the drag is live**, even when the pointer wanders off it.
- Below-fit and above-`MAX_ZOOM` levels are still reachable by wheel and by typing; the thumb just
  sits at its end there.

#### S21 · typing a zoom level, placed
Click the level and it becomes a text field in the same slot.
- **Accepts anything** — `200`, `200%`, `1,000%`. Out of range is clamped, not refused, and the
  readout then shows what actually stuck.
- **Enter** applies and closes; **Escape** closes without applying and does **not** close the
  window.
- **Anything else that means "done" applies it too:** a press anywhere but the readout itself —
  picture, border, bar, the slider — and the pointer leaving the window. `blur` alone cannot
  carry this: `onBoxDown` calls `preventDefault()`, so a press on the window never moves focus
  off the field (`commitZoomField`).
- The window's own keys are suspended while it is open, or `0`, `-` and Escape would be eaten by
  the window instead of typed (`E34`).

#### S22 · holding the scrubber, placed (clip only)
Drag the scrubber in the floating strip to move through the clip.
- **The bar and the strip cannot fade while it is held** — `pointerOverBar()` counts the strip's
  rect as well as the bar's (`E36`).
- `timeupdate` keeps writing the readout but **must not write the thumb** while `seekDrag` is set,
  or the value fights the hand holding it — the same rule the zoom slider's `zoomDrag` follows.
- Arrow keys nudge it while it has focus, and the window's own pan keys stand aside (`capOwns`).

#### S23 · speed menu open, placed (clip only)
Click the speed readout and a menu opens **upward** out of the strip.
- 10/25/50/100/125/150/200/300 %, the current one marked, plus a **custom** field taking any
  percentage (clamped to what the media element accepts, 6.25–1600 %).
- **Enter** applies and closes; **Escape** closes without applying. The field owns the keyboard
  while it is open, or the window's own keys would eat the digits (`E38`).
- It is a popover, so a press anywhere else in the frame closes it and the bar cannot fade while
  it is up.

#### S24 · volume column showing, placed (clip only)
Hover the sound button and a vertical column appears above it; clicking the button also opens it.
- **Ends on:** the pointer leaving both the button and the column, after a grace period
  (`VOL_CLOSE_MS`). The delay is load-bearing — without it the crossing between the two loses
  the column (`E38`). Crossing *back* from the column to the button keeps it (`E38`). A drag that
  ends outside the box still counts as held.
- **Hovering the button with no mouse button held resets the hold**, so the column can never be
  stranded open (`E38`).
- **Dragging it to zero mutes**; the button toggles between silence and the stored unmuted level,
  which may itself be zero — then the button only changes the icon. Muted, the icon is red.
- **Changing the volume never starts a paused clip** (`E38`).
- Released, the level and the mute state are written to the **site's** entry as two separate
  values (`E38`).
- The column reaches above the strip, so the bar counts it as its own and will not fade under it.

#### S25 · browse
A placed window stepping through a queue of the page's pictures. Each step swaps a different
picture into the same window, at the browse's spot (`E64`); the page scrolls behind it to keep
the current picture on screen (`T35`).
- **Entered from:** the wheel over the widget (the widget's number; on a pinned
  picture, that picture — `T38`; the ⇅ button went in v0.542.0); ▶ / → with nothing open (the number + 1),
  ◀ / ← (− 1); a typed number (click either number on the widget); or ◀ / ▶, ← → `[ ]` or the
  wheel over the widget on a hovered or placed window, which step from that picture (`T29`, `T30`). A
  wheel over the window zooms it instead.
- **The same in a gallery** (v0.317.0): a gallery's pictures are the list (`tour.gal`, `galEntries`), and
  every rule here — spot, size reset, page picture at once, ends, hold, wheel, keys — is the same code.
  "Page" is the gallery's page there (`galPageStep`), a screen of scrolling elsewhere (`twPage`).
- **The widget** (`E63`) is a page row `◀ Page n / N ▶` (a screen of whole pictures from the counter's list;
  shown only at 4+ pictures a page on average; a click, ↑ ↓ / PageUp / PageDown and a typed page all close any open window first, fullscreen too; ▶ with no page after says "No more pages" in red 2 s — `docs/TOUR.md`) above `◀ n / N ▶`
  and ▶ (slideshow), in a box of its own, placed by the shared dock that Forum Stumbler and RNFP also
  use. Hidden while a gallery is open: the gallery's strip is its widget (`G6`). A ⤓ ring joins it while downloads run or failed (opens the Downloads window); shown on pages with two pictures at the browse's floor, or while a browse runs. A pinned picture shows its own number. Click either number to type where
  to go (`twAsk`, "Jump to page: [n] (n/N)"; a click away goes only if it was changed, and does nothing else): past what is loaded it goes to the last loaded and asks for more, so the next try
  reaches further. Right-click: a menu of where the preview opens, the widget's options and the
  gallery options (`galMenuShow`). After the count: a yellow `(N)` for skipped duplicates, then an
  orange ⚠ when most pictures looked up on this site had links to a larger file that all failed to
  load (TOUR.md "Dead-link ⚠").
- **The list is derived on every press and kept nowhere** (`E54`). Lazy-loaded and newly appended
  images are picked up for free, and a virtualised feed deleting the picture under you is
  survivable — the anchor is the element, then its URL, then the place it was last seen.
- **Membership is `eligibleDirect()`**, so the browse can only hold things that would preview if
  hovered, and it inherits every gate — the block list, the banner and furniture
  rules — with no separate list; `videoMode` then leaves out clips or videos (`browseTakes`, counted in yellow). Clips and images share one list. Elements with a CSS background
  image are hoverable but not in the browse.
- **One scope: the whole page** (v0.313.0; `{ }` and the post/reply scope are gone), minus sidebars,
  with a floor on the longer side as drawn (`TOUR_MIN`, 128 — emoji, badges and avatars
  fall under it; a start picture smaller than that lowers it to its own size). The page scrolls
  along on every site; there is no per-site list.
- **Nothing is ever dropped for failing to resolve** (`E56`): a page of 50 gives a browse of 50, so
  the counter means what it says and a picture spotted half way down stays where it was.
- **Every picture opens at the browse's spot** — the centre until a browse picture is dragged
  elsewhere (`E54`, `E64`); the buttons are in the widget, which does not move.
- **The frame is capped at the viewport** for as long as a browse is running — it is a lightbox.
- **Past either end it wraps** (`E67`): ◀ on the first picture, ▶ on the last once the page has no
  more to give, with a fading note. Every input stops once at each end first (`E72`).

#### S26 · scrubbing
An arrow held down, or ◀ ▶ held (repeating after 500 ms at 30/s, Windows' keyboard defaults).
- The counter steps at the key's repeat rate — uncapped since v0.163.0 (user's call) — and **every step shows its picture** (v0.164.0; before, nothing resolved
  until the key was still). **No step waits** (v0.167.0): it shows the loaded original, else the
  page's own picture, else an empty frame with a centred ring; the original replaces it once the
  user rests `TOUR_REST_MS` (`tourRest`). See `E72`.

#### S15 · placed, upgrading
Placing is a reason to keep looking, not to stop, so the search runs on.
- **On upgrade:** three things are held constant — the frame's centre, its on-screen size, and the
  fraction of the picture sitting at the frame's middle. Only the pixels improve.
- The same holds for a hover preview the wheel has already grown (`E22`) — otherwise a late
  upgrade would quietly undo the sizing just done by hand.

### Gone

#### S16 · suppressed
No window, and the image it came from is blocked from opening another one.
- **Entered from:** a right-click dismiss (`T10`), or dismissing a placed window with a click
  outside it (`T16`) — which very often lands on the thumbnail it came from. **Only if the pointer
  is on that image at the moment of the dismiss** (`E44`); dismissed from anywhere else the image
  is not suppressed at all and hovering it again previews straight away.
- **Why it exists:** without it, the very next mouse movement over the same image would re-open what
  you had deliberately got rid of.
- **Ends on:** the pointer leaving that image and coming back (`T15`) — leaving through a child of
  it (a caption over a background image) counts, since v0.78.0. Other images are unaffected.

#### S17 · fading out
The window has been ended and is running out its fade (200 ms; none under `activation: modifier`). It is already
inert.
- **Accepts:** nothing. Not hit-testable, holds no state. A clip is paused the instant the fade
  starts, so sound never outlives the window (v0.78.0).
- **Then:** ~60 ms later the decoded image is released, so a long session does not accumulate
  bitmaps. One teardown timer at a time: a second fade started inside the first's window restarts
  it rather than being cut short by it.

---

## T — transitions

| ID | From | You do | It becomes |
|---|---|---|---|
| `T01` | `S01` | Point at an eligible element | `S02` |
| `T02` | `S02` | Wait `hoverDelay` (default 50 ms) | `S03` |
| `T03` | `S03`/`S04` | First hit arrives | `S05` (or `S06` if still searching) |
| `T04` | `S03`/`S04` | Nothing bigger exists | `S01` — no window ever appears |
| `T05` | `S05` | Move onto the next image | that image's `S02`; this window stays until that one paints (`E85`) |
| `T06` | `S05` | Move onto blank page | `S01` after `LEAVE_DELAY_MS`, at once where the pointer is heading away (`E85`) |
| `T07` | `S05` | **Press** the window — click, drag or corner, all the same | `S10` |
| `T10` | `S05` | Right-click | `S16` |
| `T15` | `S16` | Leave that image, come back | `S02` |
| `T16` | `S10` | Escape, or click anywhere outside it | `S01` (`S16` for the click, `E2`) |
| `T17` | `S10` | Wheel over the frame, or `+` / `−` | Grows the whole window to the growth ceiling, about the pointer for a wheel and about the frame's centre for a key; past that `S12`, the picture spilling inside it. Zooming back out shrinks the frame again unless a hand resize has pinned it (`E23`) |
| `T18` | `S10` | Press `0` | `S10`, the picture fitted to the current frame |
| `T19` | `S10` | Resize the browser window | `S10`, kept at the size you gave it — it does not close or re-fit |
| `T21` | `S10` | Right-click the window | `S10` unchanged — the browser raises its own menu over the picture (`E9`) |
| `T22` | `S05` | Wheel over the window or its picture | `S10`, zoomed one notch (`E22`) |
| `T23` | `S10` | Drag a corner or an edge | `S19` → `S10` at the new size, frozen there (`E23`) |
| `T24` | `S10` | Wheel anywhere **but** the frame or the widget | `S01` — the page scrolls and the window closes; in a gallery the gallery turns a page (`galWheel`) |
| `T26` | `S10` | Single click on the picture — not the bar, not a control — with under 4 px of travel | `S10`; a clip pauses or resumes, a still image does nothing (`E39`) |
| `T27` | `S10` | Double click in the same place | `S10` fullscreen, or, if already there, out of it and the window closes (v0.386.0). Click 1's pause is undone (`E39`); the border comes off for as long as it lasts (`E43`) |
| `T28` | `S10` fullscreen | Drag the picture, an edge, or the status bar | Nothing moves — fullscreen is locked to the screen, and the cursor stays an arrow. A spilling picture still pans, with the `grab` cursor, and panning past its edge does not carry the window with it (`E35`, `E40`) |
| `T29` | `S05` | `→` or `←` (or `[` / `]`) on a preview you are only hovering, page or gallery | `S25` — it pins and steps to the next picture, at the browse's spot (`E54`) |
| `T30` | `S10`/`S25` | ◀ ▶ on the widget, ← → or `[` `]` (the keyboard never pans; ↑ ↓ turn the page) | `S25` on the next picture, at the browse's spot. Size, zoom and pan all reset — a hand-set size belongs to its picture (v0.317.0, user) (`E54`, `E55`). Past either end it wraps (`E67`) |
| `T31` | `S25` | Hold the key, or ◀ ▶ for 500 ms | `S26` — the counter steps at the repeat rate and every step shows at once what is on hand (`E72`). Stops and wraps at the ends like any step (`E72`). A held button's release does not step again |
| `T32` | `S25` | ⊘ on the picture | `S25` on the next one — mid-browse, blocking means "not this one", not "close the window" |
| `T33` | `S25` | Reach a picture that will not resolve | `S25` showing the page's own thumbnail with the reason in the bar, and ↻ to ask again (`E56`) |
| `T34` | `S25` fullscreen | double click, the button, Esc, or the browser's own exit | The window closes and the browse ends (user, v0.386.0; it used to come back windowed — `E57` — which `restoreFull` still does a moment before closing). With the gallery fullscreen (`G17`) only Esc / the browser's exit / the clicked picture's top ⛶ leave the screen; double click, the button, the preview's ✕ and the clicked picture's bottom ⛶ close the window and the gallery stays fullscreen. The closed window flies back to its picture (`E83`) |
| `T35` | `S25` | Every landing on a learned site (`E58`), either way; elsewhere the page never moves | The page scrolls so the picture sits near the top of the screen (only when it has left the 10–40 % band), so the page shows what comes next, as a reader scrolls. When the bottom comes on screen the page's own loader fires and the new batch joins the browse, measured ~14 pictures before the end. ▶ on the last picture with the bottom still off screen scrolls on one screen instead of wrapping |
| `T36` | `S25` | Reach the end of a page that will not load any more | The **next page** is fetched and parsed in the background and its pictures join the list — the document is never navigated, so the window and the script survive. It stops when nothing on the page says which way is forward (`E59`) |
| `T37` | — | (retired v0.313.0: `{` `}` narrowed the scope; the browse is always the whole page) |
| `T38` | `S01` | ▶ on the widget, or → (◀ or ← for the last) | `S25` on the **first** picture of the smallest area holding them all, sidebars left out, opened at the browse's spot and pinned. Nothing on the page is hovered on the way (`E63`) |
| `T39` | any | Drag the widget (Ctrl held: no snapping) | It moves, snapping 8 px to window edges, the window's centre and other scripts' widgets; widgets attached to it move with it. The drop is remembered for this site and as the default for new ones (`E63`) |
| `T41` | any | The wheel over the widget | The wheel over the widget (4 px round it) steps like ◀ ▶; over a preview the wheel always zooms (v0.554.0; v0.366.0–v0.553.0 a pinned window in a gallery or fullscreen flipped there, `docs/TOUR.md`); from idle it opens at the widget's number. The tick that starts the browse drops the rest of its spin until the wheel rests 300 ms or 500 ms pass. There is no ⇅ button (removed v0.542.0), no armed state and no reach setting since v0.317.0 (`E72`) |
| `T42` | `S10`/`S25` | The magnifier, then paste or drop the original's address | The window upgrades to it in place, and the pattern from the small address to the big one is kept for that image host (`E75`) |
| `T40` | `S10`/`S25` | Drag a pinned window and let go (Ctrl held: no snapping) | It snaps to the window's corners and edge middles (16 px) and centre (40 px) on the axes the drag moved, and stays where it is dropped. A drop is kept for the tab (`sessionStorage`; for good under `position: remember`) and holds the axes moved — but only on an axis moved 40 px or more with 80 px (10%) of room to spare; otherwise nothing is remembered (`E64`) |
| `T43` | `S05`/`S06`/`S10`/`S25` | Middle-click the window | The original (`view.url`) saves to the browser's download folder with no dialog; the window is left as it was — a hover preview is not pinned (`E76`) |
| `T44` | any / `S25` | ▶ left of the widget's ▶ (or on the gallery strip, or left of the window's corner ✕, v0.596.0), or Space on a pinned picture | `S27`, from the widget's number if nothing was open (fullscreen in a gallery); again: paused, again: playing. A large faded ❚❚ / ▶ flashes over the window. Right-click ▶: type the seconds |
| `T45` | `S27` | A press on the window (not the bar's ⛶ or the corner ▶), wheel or key zoom | `S27` paused, ❚❚ flashes; click 2 of a double-click resumes it (fullscreen goes on playing) |
| `T25` | — | *Retired in v0.34.0.* Moving the window used to freeze its size as a ceiling; it no longer touches the size at all (`E22`) |

---

## K — terminators

Everything that closes a **hover** window (`S05`, `S06`). `S10` survives all of these except `K5`
and the explicit dismissals in `T16` — which is now the whole of the difference between the two
states.

| ID | Trigger | Notes |
|---|---|---|
| `K1` | The pointer leaves the source image | Immediate, no grace. |
| `K2` | Page scroll | A placed window survives a scroll it did not cause (scrollbar, keys, the browse's own), but a wheel off it closes it (`T24`). A wheel over a *hover* preview pins and zooms it instead (`T22`). |
| `K3` | Browser window loses focus | Modifier mode forgets a held key, since no keyup will ever arrive for it (`E28`). |
| `K4` | Browser window resize | A placed window keeps the size it was given (`T19`). |
| `K5` | Escape | Closes it, but does **not** suppress the image (`E2`). |
| `K6` | `mousedown` on the page outside the window's rectangle | — |
| `K7` | Releasing the hotkey | Modifier mode only. Pressing it again over the same picture — or twice quickly anywhere on it — **pins it**; a press on a pinned window closes it without suppressing (`E66`). |
| `K8` | Any mouse button held down | Suppresses *new* windows rather than closing the current one. Unconditional since v0.39.0. |
| `K9` | Pressing the hotkey, `hover` mode without toggle | Closes whatever is open, **pinned included**, like a right press (suppresses). Not while any button is held: the hotkey is then the drag's (`E66`). |

---

## B — button map

| ID | Setting | On `S05` | On `S10` |
|---|---|---|---|
| `B1` | — (the only map since v0.126.0) | Left places · right dismisses and suppresses — on the preview or on its picture (`E30`, `E65`) | Left resizes, moves or pans by region · right on the window raises the browser's own menu over the picture (`E9`) · either button off the window closes it, with no menu (`E65`) |
| `B2` | *Retired in v0.126.0* with `pinButton` — place with **right** | — | — |

The left button always drives a placed window. The browser's own context menu is reachable over a
**placed** window, which is the only place `Save image as…` and `Copy image` work at all (`E9`).

---

## G — the gallery (a result's pictures over the page)

A layer of the linked page's thumbnails over a darkened page, the result itself left clear
in a blue ring. Detail: [`docs/GALLERY.md`](docs/GALLERY.md).

| ID | What | Behaviour |
|---|---|---|
| `G1` | Peek | A click on the ▦ chip of a **gallery door** (`P17`; not a door to more results) opens its gallery on any site, no mode needed; middle-click does too when Settings → Galleries → *Middle-click opens a gallery* is on (off by default). The chip sits top-left on every gallery door (Settings → Galleries → *Show the ▦ chip on every gallery*; off: only under the pointer); hovering a door's chip or marks shows its gallery preview (`G13`). The chip's icon is grey until the gallery's first 30 thumbnails (or its first page, if smaller) have loaded, then blue |
| `G2` | Gallery mode | **Retired v0.291.0.** Was a per-site switch with previews off; `G1` does its job |
| `G3` | Open | Locked on the result it was opened from; the page under it takes no hovers |
| `G4` | Closes on | The door's chip (now a yellow ✕), a left or middle press on the clicked picture — it flies to the bottom-right corner on open (its remembered place; a fifth of the window tall, full size, blue border) and back to its card on close — middle-click on the same result when middle-click opens galleries (another result switches), Esc (after any preview), a Ctrl tap, a page scroll. A browser-window resize does **not** close it: the picture goes to its place for the new size and the rows are laid out again (same picture's page). A press between pictures does nothing. A page scroll cannot happen: the wheel turns the gallery's page |
| `G5` | Cells | Hover = the ordinary hover preview of the cell's original, from the picture's own page (`S05`); a press on the cell or the preview pins it and starts the browse on the gallery (`S10`, `S25`, `E30`, as on a page); middle-click on the preview saves; with no preview up, a click opens the page the picture links to |
| `G6` | Pages and the strip | ▶ on the last page (in Endless, or a gallery of 2+ pages) shows "No more pages" in red for 2 s and brings up ✕ beside it, which closes the gallery; it goes when the page changes (v0.425.0). Rows: `galleryRows` (5) to a screen, never under `galleryRowMin` (120 px, fewer rows then); more pictures than fit become pages; a gallery that fits one page grows its rows to fill the screen; a whole gallery of more pages takes the tallest rows that keep its page count, its pictures spread over every page (41 at 5 rows: 26 in 4 rows + 15), and its last page grows into any rows left spare (v0.573.0, user); a row the clicked picture cuts slides up or down within the space between rows to clear it, only when it then holds more pictures (v0.574.0, user); the clicked picture stays on the window's grid, the lines it snaps to, which move only with the window (size, fullscreen), never with the pictures (v0.572.0, user); only in the gallery picture's move mode do empty rows get faint placeholder cells, so the cells sit on the lines it snaps to (v0.571.0, user; v0.567.0 drew them always). A strip inside the clicked picture's frame, below it (default) or above; dragged off by its background it docks to the picture's top or bottom or sits anywhere, as wide as its text: ◀ Page n / N ▶ (only with 2+ pages) and ◀ picture n / N ▶ (`+` while still reading). It works as the page widget (v0.319.0, user): the idle number is the start (`galStartAt`), ◀ ▶ repeat when held, a click on either number types where to go ("Page: [n] (n/N)"; while that box is up nothing previews), it fades with `tourFade`. Stepping is the browse's (`S25`, `T30`): the picture row, ← → [ ]; pages turn only by the page row, ↑ ↓ and PageUp PageDown (`galPageStep`: a pinned preview goes to that page's first picture; past the last, more load). A click on the page row's ◀ ▶ closes any preview first (v0.421.0); a fullscreen preview's screen passes to the gallery, which stays fullscreen (v0.567.0, user). Resting the pointer 1 s on the strip's page row hides any preview, windowed or fullscreen (leaving sooner cancels, v0.538.0: crossing it flashed the screen; a picture a page step brings up under a rested pointer starts hidden), back on leaving; a click on its ◀ ▶ still closes the preview at once; nothing else hides it; the setting *Pointing at the page numbers hides the preview* (`galleryRowHides`, on) turns it off (v0.534.0). The wheel over the strip or the clicked picture flips pictures, over a preview zooms (a hover one is pinned first), elsewhere only closes a pinned preview; it never scrolls the page behind or turns a page. The dock widget hides while a gallery is open |
| `G7` | Reading on | While open, a hidden frame scrolls the linked page a screen every 0.4 s and lists every picture it mounts without loading it; the set loads thumbnails only through the pages ahead of the furthest one reached (more ahead the further the user goes). The strip shows the full count, "N+" until 4 s at the bottom with nothing new (cap 3 min). Closing does not stop it; it closes a pinned gallery preview |
| `G9` | Picture menu, moving | The clicked picture sits on the rows, 1 or 2 rows tall with the cells' gap round it (v0.488.0): a corner drag picks 1 or 2 rows, a move lands on a row and snaps to a side margin within a row height (Ctrl frees x only); 2 dropping to 1 past two full-page rows; the rows are always the `galleryRows` grid of the window (v0.567.0); at 1 row the strip lies over the picture. Moving and resizing happen only in move mode (right-click → Move and size the gallery picture…, v0.556.0, user; `docs/TOUR.md` "Move mode"), where Portrait / Landscape pick which shape is set: each shape keeps its own rows, side and row (`rec.sp.p` / `rec.sp.l`; portrait default 2 rows, landscape 1), per site, the start for sites not seen yet. **Not in fullscreen** (v0.567.0, user: no separate fullscreen place): no move mode there (menu item gone, entering fullscreen cancels it), and the saved place is pulled onto whole rows of the screen's grid (`galFsBox`). Outside move mode a press that travels over 10 px is no click (`GAL_TAP_SLOP`, v0.557.0). The strip stays inside the picture (docking it or taking it off: retired v0.556.0). Right-click on the picture, the strip or the page widget: the one menu (`galMenuShow`) |
| `G10` | Picture tools | A click on the clicked picture opens the preview (the browse, from the gallery picture last shown — forgotten 10 s after a pinned preview closes or once the pointer clears its border, v0.559.0 — else the page's first, windowed) or closes it; a double click is the gallery's fullscreen on and off (v0.539.0, user; a click closed the gallery before). Hovering it shows ⤓ ✕ at its top right and ☐ Fullscreen at its bottom left above Endless (v0.559.0; bottom right v0.552.0; a ⛶ button before): queue every picture not saved yet (`G11`) (into `saveFolder`; click again to stop; all saved asks first); ✕ closes everything back to the page (v0.538.0); Fullscreen is a switch, ticked while on: previews pinned or opened in a gallery go fullscreen (`galleryOpenFull`, v0.540.0, user; since v0.549.0 flipping it also switches the open preview to that mode; before, v0.538.0–v0.539.0, it opened the preview fullscreen) — never the gallery's fullscreen. Opening the gallery's page in a tab is ↗ at the top-left. The right-click menu holds only what the picture does not: Load all, Move…, All settings (Endless, ↗, ✕, ⓘ left it v0.559.0, user). Hidden while dragging or asking to join |
| `G11` | Download queue | ⤓ (gallery picture or widget) opens the Downloads window with Download under the pointer and ticks Gallery images / Gallery videos / Everything else on the page (v0.558.0); entries newest first, kept 30 days, each with Pause/Resume and Cancel (no question; struck red, Resume stays), failed ones listed on click, right-click a failed picture for its address, name and page. Carries on across pages and tabs of that site, one tab working it; closing the site's last tab with downloads left warns. See [`docs/GALLERY.md`](docs/GALLERY.md) Download queue |
| `G12` | Endless | ☐ Endless at the clicked picture's bottom-left (Show all galleries — including ones already viewed — retired v0.503.0: viewed ones never join), the readout R/P/D above (ⓘ, the help box, and ↗ new tab at its top-left; buttons hidden until hovered, ✕ ⛶ at 60 % until then): past a gallery's last page or picture the next queued door on the page opens, back from its first goes to the one before; the browse carries on across, a user step holding once at each gallery's end ("Last picture of this gallery"; always, since v0.503.0) and stopping for good at the queue's ends. The box cycles Endless → **Last** (yellow: stop for good at the end of the gallery on screen; forgotten when the gallery closes) → off. Page row: a two-part switch `P:page/pages (queue's pages)` `G:gallery/galleries` (P: pressed on open; G: pressed = the row's ◀ ▶ step whole galleries; a click on the pressed one types a number). Picture row: `41 / 90 (12,574)`, the queue's total in grey. Hovering P:, G: or the picture numbers (only those) says what they count, `P`/Page blue and `G`/Gallery green in the strip and the tip. Through a switch the old numbers stay up. A small box widens (bars beside the picture) rather than growing taller to fit the strip's text; ⤓ stays this gallery's. Closing scrolls to the current gallery's card. See [`docs/GALLERY.md`](docs/GALLERY.md) Endless |
| `G13` | Gallery preview | The pointer on a gallery door's ▦ chip or its marks 150 ms lays its first page of thumbnails around it, the door left in place; no strip, no controls, nothing clickable. The door itself shows nothing (user v0.528.0). Closes on leaving the chip and marks or the window, a page scroll, a left press (the link is followed) or another hover; a middle press or the chip opens the gallery (`G1`). See [`docs/GALLERY.md`](docs/GALLERY.md) "Loading ahead" |
| `G14` | Load all | In the gallery's right-click menu (also Settings → Galleries; off the picture since v0.423.0), on by default: every original of the open gallery loads, after the thumbnails of the page on screen and the pages ahead: the page on screen first (a backward step: from its end), then the rest; the 3 either side of a hovered picture go before everything. Each gallery the queue lands in starts from its first page; it pauses when the memory cap is full of pictures ahead. Off (data saver): only the 3 either side of a hovered picture. Order per moment: [`docs/PRELOAD.md`](docs/PRELOAD.md) M6–M9. The clicked picture is never smaller than 160×134 so its controls never overlap. See [`docs/GALLERY.md`](docs/GALLERY.md) "Loading ahead" |
| `G15` | Arrival check | A press on a linked thumbnail records what the script took the link for (gallery, results, or not a gallery link); the page it opens judges itself 2.5 s after load and fixes a wrong verdict: an unrecognised gallery link teaches a door sample, a door that opens a photo page drops its rule, a tab's gallery/results verdict is corrected. A page of more results loses its stored ✓ (v0.587.0). Setting `missLog` (off by default, Diagnostics) logs each miss with both addresses (v0.411.0) | [`docs/GALLERY.md`](docs/GALLERY.md) "Arrival check" |
| `G16` | Stable layout | A thumbnail, once on screen, never moves while the rest load (v0.435.0). Where the site's page declares each thumbnail's width and height, every place is laid out at once and each picture fades into its own place as it loads; otherwise they join in page order a row at a time — a row shows once nothing still to come can respace it. The row height is fixed by the first layout shown; a gallery whose listed pictures are all in spreads over the screen even while its read goes on (v0.466.0). A site whose declared sizes keep proving wrong stops being trusted | [`docs/GALLERY.md`](docs/GALLERY.md) "Stable layout" |
| `G17` | Gallery fullscreen | Only a double click on the clicked picture makes the gallery fullscreen, and only it (or Esc, the browser's exit, closing the gallery) ends it (v0.539.0; v0.538.0 had a top ⛶; before, any fullscreen entered with a gallery open was the gallery's). The two fullscreens never touch each other (user): a fullscreen preview (⛶, the preview's ⛶ / double click, a slideshow) is the picture's alone — closing it gives the gallery back windowed unless the gallery's was on; turning the gallery's off under a fullscreen preview leaves the preview as it is. Closing the preview, a page step or a switch keep the gallery's; a page or gallery step under a fullscreen preview hands the screen to the gallery (`galKeepScreen`, v0.567.0). An Endless switch is not a close: the old clicked picture goes at once and the new one appears in its place, no flight back, no border (`galFlyGone`, v0.567.0). ✕ on the clicked picture closes everything at once (v0.538.0; was one level a press, v0.475.0; `galScreen`). Thumbnails and the clicked picture keep one size in every mode | [`docs/GALLERY.md`](docs/GALLERY.md) "Gallery fullscreen" |
| `G18` | Skipping a switch | ▶ (or ◀) on the page row while Endless is still switching that way moves straight on to the gallery after it; its downloads in flight stop; the other way waits for the switch. Once the gallery shows, a press steps as usual. Re-presses are never ignored (user, v0.470.0; `galLandSkip`) | [`docs/GALLERY.md`](docs/GALLERY.md) "Pressed page button" |
| `G8` | Marks | Seen (one tick), visited (two), saved (blue disc) on results, on sites with learned doors; chip, tick and disc side by side on one dark pill; a click on a mark clears it |

---

## E — known edges and consequences

Consequences of the design rather than decisions in their own right, and several are open to
change if you want them changed. **The argument for each one lives in `docs/`**, under a
heading tagged with the ID — `grep -rn "E22" docs/` lands on it. Keeping one copy is why
this table is a table.

| ID | What it is | Argument in |
|---|---|---|
| `E1` | A press on a hover preview is claimed by geometry, not by hit-testing | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E2` | A click outside a placed window suppresses the image it came from | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E6` | Leaving mid-search does not abort probes already in flight | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E7` | The growth ceiling — the viewport (the `maxSizeMultiple` setting is gone, v0.313.0) | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E8` | An upgrade is almost never visible | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E9` | The browser's own context menu is the one that can save and copy | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E9a` | …except on a picture shown from bytes (`E49`): right-click there opens our own Save / Open / Copy, acting on the real URL | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E76` | Middle-click on the window saves the original to the default download folder (`GM_download`, no dialog) | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E79` | **A middle press on the hovered thumbnail saves its original** (v0.343.0): shown → saved at once; still loading → the press is held (`saveOnShow`) and the load is not cancelled, and it saves the moment it paints. The link never opens a tab. Before, it cancelled the load and went through to the link | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E80` | **The preview is above everything the page has** (v0.525.0): it and every host of ours after it in the tree live in the browser's top layer, re-shown in tree order (`topRestack`), so a site's popover, modal dialog or own z-index never covers it, while the widget, the settings panel, the gallery's top layer, Downloads and tips stay above it. Other userscripts' docked widgets now sit under it. The page's own fullscreen still covers us | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E81` | The slideshow is a timed press of ▶: every step rule holds; it stops at the last picture (no wrap; Endless crosses galleries at once — the once-per-end hold is for presses, never the slideshow (v0.567.0) — and stops at the last one), on any close or leaving fullscreen by Esc (a ⛶ press keeps it); it never steps to an original not yet loaded, and the line's learned speed per format can only slow it, eased 0.5 s a picture | [`docs/TOUR.md`](docs/TOUR.md) §20 |
| `E83` | **A pinned preview or browse that closes flies back to its picture** and leaves a border round it in the shared edge colour until the pointer is on that picture (v0.538.0, v0.539.0, user). Opening never flies (v0.560.0, user reverted v0.539.0). Only on a page the widget counts 2+ pictures or covers on; a lone picture just closes (v0.591.0, user). The border hides while any preview is up and lies under our windows. A gallery that closes leaves the same border on its card (v0.553.0, user). A page or gallery step, a typed page, a gallery switch and closing the gallery close at once with no flight. A picture the browse brought from a later page of the site: the close loads that page, scrolls to it and borders it (the page cannot follow live: loading a page ends fullscreen and the script with it). A hover preview never flies | [`docs/VIEWER.md`](docs/VIEWER.md) "Closing a pinned preview" |
| `E84` | **A `<video>` with only a poster previews as its video** (`posterOnly`: a poster, no `src`, no `<source src>`, nothing loaded — Wikipedia's player before its click). It is a still, not a player: no player gate, no player box, not dormant; `shownUrl` is the poster, so URL rules run on it (MediaWiki thumbnail → the `.webm` itself) and the preview shows the poster until the video plays. Once the site's click gives it a source it is a player again (user v0.544.0) | [`docs/GATES.md`](docs/GATES.md) |
| `E85` | **A hover preview outlives its picture by `LEAVE_DELAY_MS`** (250 ms, not a setting since v0.566.0; user v0.561.0: the window flashed off between pictures). No delay where the pointer is heading away: within 20 px of the window's edge or the widget, above its grid's top row or below its bottom row, onto a gallery's clicked picture or strip, or out of the window. Onto another picture that will preview, it stays until that one paints, at most 1.5 s, and the two switch with no gap and no fade (user: the windows differ in size, so no cross-fade). Gallery cells too (v0.563.0). A press, key, wheel or right-click during the wait closes it at once | [`docs/VIEWER.md`](docs/VIEWER.md) "Close delay" |
| `E86` | **Our buttons work under an ad blocker that drops click listeners by their source text** (v0.592.0; uBlock Origin on efukt.com killed both ✕) | [`docs/VIEWER.md`](docs/VIEWER.md) "Ad blockers drop" |
| `E87` | **A picture far bigger than the screen is drawn from a screen-size copy, or the site's own smaller file; zooming past its pixels turns the ring and brings the full one, same zoom and place** (v0.595.0) | [`docs/VIEWER.md`](docs/VIEWER.md) "Screen size" |
| `E82` | **Retired v0.550.0** (user): the press that brought the browser forward was eaten, and moves were ignored while it was not focused. Now a click acts at once and moves always count. | `docs/VIEWER.md` "The focusing press" |
| `E77` | **Fullscreen on a site that scrolls along with the browse does not set `overflow:hidden`** (v0.273.0) — only `scrollbar-width:none`, which is what frees the strip there (`E42`). The lock stopped the page loading more: the walk reached the bottom, nothing came, and leaving fullscreen loaded the batch | [`docs/TOUR.md`](docs/TOUR.md) §9 |
| `E78` | **A press or wheel on the gallery's top layer never reaches a preview under it** (v0.331.0): `pointInPreview` is a coordinate test, so the clicked picture over a preview saved it on a middle press instead of closing the gallery. `galTopAt` excludes the clicked picture, its strip, its menu and the download strip | [`docs/GALLERY.md`](docs/GALLERY.md) |
| `E10` | The status bar fades itself out | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E11` | The ⊘ button, and why it is not on a hover preview | [`docs/GATES.md`](docs/GATES.md) |
| `E12` | A wall of playing clips is a picture page, not a video site | [`docs/GATES.md`](docs/GATES.md) |
| `E13` | The frame reaches the bottom of the window — **retired in v0.33.0** | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E14` | The preview itself may be a video | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E15` | The original can come from the page the thumbnail links to; in an area where it never has (3 links), the fetch is skipped bar a 10 % recheck, and one success removes the skip (v0.212.0) | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E16` | The thing you hover can be the clip itself | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E17` | What counts as a page background | [`docs/GATES.md`](docs/GATES.md) |
| `E18` | The pointer may never touch the picture at all | [`docs/GATES.md`](docs/GATES.md) |
| `E19` | An upgrade has to be the same picture, not just a bigger file | [`docs/GATES.md`](docs/GATES.md) |
| `E20` | The band across the top of the page | [`docs/GATES.md`](docs/GATES.md) |
| `E21` | A placed window may hang off the edges of the screen | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E22` | The wheel over a preview zooms it (a hover one is pinned first); over the widget it flips; anywhere else it scrolls the page and closes a pinned window (v0.317.0) | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E23` | Edges and corners resize, and what the picture does depends on what it was doing | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E24` | A drag outlives the frame's edges and the browser's | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E25` | *Retired in v0.71.0 — the grab border is gone.* The frame was a margin you could grab, drawn over the picture | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E26` | The picture may be smaller than the frame | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E27` | Turning off clips for the rest of the tab | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E28` | The modifier key works in either order | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E29` | The script runs in every iframe; the menu and the site test belong to the page | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E30` | A preview that opened away from the pointer is pinned from the picture, not from the window — in any mode | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E31` | “Is it a video” is three questions, and they get three answers | [`docs/GATES.md`](docs/GATES.md) |
| `E32` | An animated GIF or WebP is only detectable inside the file | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E33` | A later hit may never downgrade the frame | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E31` | Smoothing — the AA toggle, and why there are only two answers | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E32` | A pan that runs out of picture continues as a window move | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E33` | The settings panel is never modal, and who owns the keyboard and wheel | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E34` | The status bar's zoom slider and level, the bottom-right corner anchor, and why the percentage is CSS pixels rather than screen pixels | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E35` | Fullscreen — why the DOCUMENT goes fullscreen, why maximise IS the implementation, and the three points that nail it to the screen | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E36` | The floating video strip: why it overlays rather than reserves, and why not native `controls` | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E37` | Every control clears the frame's grab bands, and the padding trap that broke it | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E38` | Sound is remembered per site as two values, and starts muted everywhere | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E39` | Clicking the picture of a placed window: one click pauses, two fill the screen, and the 4 px slop that separates a click from a drag | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E40` | One cursor rule: a resize arrow wherever a press would resize, the plain arrow elsewhere (no `grab`/`move` since v0.548.0); still 2 s over a placed preview, it hides until the pointer moves | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E41` | The grab border is gone and the bar is the only handle; `barMode` docks the bar when 'always'; 'hover' shows it once pinned and fades it 500 ms after the pointer stops (always, since v0.503.0) | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E42` | Real fullscreen measures the screen with `innerWidth`, and frees the scrollbar's strip with `scrollbar-width:none` — `overflow` alone does not reclaim it there | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E43` | Fullscreen wears no border, and it goes before the fit measures — removed afterwards the frame stays short by it | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E44` | A dismiss suppresses only while the pointer is on the picture; armed from anywhere else nothing lifts it until the visit after next | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E45` | `naturalWidth` is density-corrected under `srcset`, so the "same URL, same picture" test compares ratio there, not pixels — and the failure display (`E53`) sizes from the probe, not the element, or `verifyMedia()` closes it in one frame | [`docs/GATES.md`](docs/GATES.md), [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E46` | The probe budget falls on the guesses; the ancestor link and the displayed src are always tried, and a srcset list contributes two | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E47` | A fullscreen exit waits for the request still in flight, or the change it fires finds nothing to undo | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E48` | A media URL in the ancestor link's query IS the answer, so the page behind it is never fetched; and an anchor holding a strip of thumbnails only speaks for the biggest one | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E49` | The page's `img-src` CSP refuses the probe, silently and in a millisecond; the bytes are then fetched with GM_xhr and shown as `blob:`, or `data:` where blob is refused too | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E50` | Size parameters are dropped from an extensionless CDN path only when the last segment is an opaque id and the path is not a script endpoint | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E51` | GM_xhr's own timeout does not cover a pending permission dialog, so every GM_xhr here carries a second timer of its own | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E52` | A picture still silent after 3 s earns one ranged request, which says whether to keep waiting and for how long; a diagnostic that times out means slow, never dead | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E53` | **Debug mode only** (v0.317.0): a hover that resolved nothing AND hit a real failure shows the page's own picture with the reason; otherwise, and always when merely nothing bigger was found, nothing shows | [`docs/RESOLVER.md`](docs/RESOLVER.md) |

| `E54` | The browse's list is derived on every press and kept nowhere; the anchor is an element and a position, never an index; every picture opens at the browse's remembered spot (the centre until one is dropped), because the buttons live in the widget rather than on the frame | [`docs/TOUR.md`](docs/TOUR.md) |
| `E55` | The keyboard never pans: ← → `[` `]` step, ↑ ↓ turn the page (screens on a page, pages in a gallery) | [`docs/TOUR.md`](docs/TOUR.md) |
| `E56` | A browse never drops an entry: one that will not resolve shows the page's own picture; the reason and a ↻ show only in debug mode (v0.317.0) | [`docs/TOUR.md`](docs/TOUR.md) |
| `E57` | A zoom and a top-left corner belong to the picture they were taken on, so leaving fullscreen after a browse step fits the new picture and puts it at the browse's spot instead | [`docs/TOUR.md`](docs/TOUR.md) |

| `E58` | A lazy page loads more only because the browse scrolls the page along ahead of itself (`T35`) — never a jump to the bottom, which skipped the middle of feeds that mount batches near the viewport (Google in Firefox); removed v0.144.0. Only on sites where the user's own scrolling has been seen to add pictures (`scrollSites`, v0.141.0; forgotten after 5 empty page loads in a row, v0.143.0). A page that loaded nothing is not asked again until it has grown | [`docs/TOUR.md`](docs/TOUR.md) |

| `E59` | Which link is forward is decided by three rungs — a declared `rel=next`, the hole in a numbered pager's range, then a forward word — and **ambiguity is refused, never guessed**. A harvested entry is a detached element carrying the page it came from, so its relative URLs resolve against that page and not against this one | [`docs/TOUR.md`](docs/TOUR.md) |
| `E60` | The browse is stricter than a hover: a floor on the longer side as drawn (`TOUR_MIN`, lowered to the start picture's own size when that is smaller). The scope and `{`/`}` retired v0.313.0 | [`docs/TOUR.md`](docs/TOUR.md) §1a |
| `E61` | A player that arrives AFTER the hover — YouTube's inline preview landing on the thumbnail — is withdrawn from under, by geometry, polled every 100 ms rather than waited for as a mouse event; and a page holding a dormant `<video>` refuses its video-link thumbnails under `all` up front, because its own player is coming. So do thumbnails in an area where the site's player has landed 3 times (learned per area, v0.210.0; 3 watched hovers with no player drop it). A late cover that is not a player only makes the hover a covered one | [`docs/GATES.md`](docs/GATES.md) |
| `E62` | **No preview paints before 150 ms**, on any site, so a player that lands at once never flashes. A site whose player lands later is **learned** from the one event that matters: a preview that was on screen closing with the pointer still on the picture, by any path. After three from one area, a hover in that area — the shared head of their ancestry, on the shared head of their page paths, so the site's photo pages are not covered — waits 1.25× the slowest before showing anything; the resolve runs during the wait, and a close inside it is the wait working. Three flashes after the wait make it longer (the row says `updating, n of 3` and the wait is off meanwhile); three on pictures no area covers add another area. Nothing is ever site-wide unless the user adds the site by hand. A flash within 2.5 s of a press or key (a bare modifier and a repeat excepted — every mousedown, a pinned window's keys and an arrow that starts the browse all stamp it) is the user's doing and never counts, and **a close counts only if a `<video>` or frame is then where the picture was** — a page redrawing its grid teaches nothing. **Three covered waits in a row that run out with no player drop the rule** (the site's entry with its last one); a player inside a wait, or a flash under the rule, clears the strikes. A user's own entry in the panel is never touched, and 0 ms turns learning off for that site | [`docs/GATES.md`](docs/GATES.md) |
| `E63` | The widget is a separate fixed box positioned by the shared dock (`dock/us-dock.js`, identical in Forum Stumbler and RNFP): anchors to the nearest window third or to another widget, chosen only by a drop; attached widgets move as a group; a growing widget pushes others; per-site memory | [`docs/WIDGET-DOCK.md`](docs/WIDGET-DOCK.md) |
| `E64` | Where a window opens: centred, or under the pointer when the centre misses it (`position: auto`); a browse flip migrates back to the centre unless the user dragged — then the dropped axes hold for the tab (`sessionStorage`); `remember` keeps a persistent per-site spot; anchored like the widgets (edge, centre or nearest third per axis). The widget nudges the window aside, `keepClearWidget` / `keepClearStatus` forbid overlap | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E65` | One click model, whatever `position` says: a press on the preview or on its picture pins; a right press on a hover preview or its picture closes it; once pinned, a right press on the window is the browser's menu (`E9`) and **any press off it, either button, closes it with no browser menu**. A close with the pointer on the picture suppresses it (`S16`), so the next click and right-click there are the page's. `pinButton` is retired | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E66` | The hotkey is always live. `hover`: held, it holds previews back and a press closes the open one (`K9`). (The lone-tap "previews off for this tab" toggle retired v0.503.0.) `modifier`: previews only while held, with no hover delay, no 150 ms grace, no learned wait and no fade; release closes; a second press (within 450 ms, or while the picture that just closed is still under the pointer) pins, even before it has painted; a press on a pinned window closes it and shows nothing until the key is up, so the next hold brings it back with no re-hover; a click pins, and a right press with the key held pins and keeps the browser's menu when it lands on the preview (`K7`) | [`docs/SETTINGS.md`](docs/SETTINGS.md) |
| `E67` | The browse's ends wrap: ◀/← on the first picture goes to the last one loaded, ▶/→ on the last to the first, with "Wrapped to the first/last picture" faded over it after 1 s; ▶ first asks for more (the page scrolled on, then the next page) and wraps only when `tourExhausted()`. It never closes at an end (v0.162.0). With nothing open the widget shows the start number (first picture on screen; in a gallery the first on its page, or the last one stepped to there); the wheel opens at it, ▶ at +1, ◀ at −1 (wrapping) | [`docs/TOUR.md`](docs/TOUR.md) |
| `E68` | Two ✕: one at the right end of the bar (fullscreen moved left of it, and `btnGutter` counts it, so the minimum pinned width grew by one button), and a transparent ring-and-✕ 26 px across, 10 px in from the top-right corner, on a pinned window, fading with the status bar (hover-only when the bar is off). `hitRegion` answers null over it, so the corner still resizes from the ring round it | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E69` | The window keeps its status bar off the ◀ ▶ widget. Widget docked at the window's bottom (its bottom within `TW_FLOOR_BAND` of it): `bottomGap()` grows to clear it, so the opening size, the browse and fullscreen all stop above it. Widget higher up: a bar that lands on it moves the window up or down, whichever is less and still on screen and above the bottom strip, and if neither fits it shrinks from the bottom to end above the widget (`clearWidget()` from `clampPosition()`, `view.capH`); not during a drag, nor in fullscreen | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E70` | A click outside a placed window that lands on a page **control** — a button, field, label, `[role=button]`-like, or another userscript's docked widget (`[data-us-dock]`) — closes the window AND reaches the control; links and pictures still only close it. The backdrop goes `thru` while the pointer is over one (`thruSync()` on mousemove, trusted mouseover, and every `layout()`, so a window that opened or changed under a still pointer is covered); not in fullscreen | [`docs/VIEWER.md`](docs/VIEWER.md) |
| `E73` | **A small picture's preview never covers it** (v0.175.0): an avatar opens beside it (`besidePicture()`, after any remembered spot), with no `nudgeIntoReach()`, and a press ON the picture goes to the page instead of pinning (`pressPinsPreview`) — small pictures are mostly buttons. Not inside a learned avatar area (`P16`). An emoji gets no window at all (v0.176.0, user's call): `emojiHover` shows only the picture at `emojiSize` on a plain backing, pointer-transparent, 18 px below-right of the pointer (flipped for room) and following it — no bar, no ✕, no pin, no name; moving to the next emoji within 800 ms skips the hover delay | [`docs/GATES.md`](docs/GATES.md) |
| `E72` | **Every user step — click, key, hold, wheel — follows one rule** (`tourNav(dir, repeat, user)`, v0.166.0): it never waits for a picture — the loaded original, else the page's own picture, else an empty frame, and the full search only after the user rests on it (`tourShow`/`tourRest`, v0.167.0); a step past an end does not wrap but shows "Last picture"/"First picture" and steps in that direction are ignored for 1 s (`SEAM_HOLD_MS`; dropped, not queued; a step back the other way is taken at once, v0.198.0), so a hold or free-spinning wheel visibly stops; the next step after wraps. Internal steps (⊘, a grown list, a failed picture) pass no `user`. Galleries step through the same function. The wheel (`T41`) steps once per event carrying 50 px of travel (a notch is 100; touchpad deltas accumulate, reset after 500 ms idle or a reversal). **Any user step within `STEP_GAP_MS` (150) of the last one taken is dropped** (an accidental second notch or a key repeat), until `tourFast()` lifts it for the rest of that browse (`tour.fast`, v0.187.0): a key or ◀ ▶ held `FAST_HOLD_MS` (3 s); 10 wheel steps in a row each under `STEP_GAP_MS` apart; or 15 wheel steps within 1.5 s. The wheel counts steps it *asked* for, dropped ones included. Its listener is `window` capture bound at boot, ahead of `onPinWheel`, with `stopImmediatePropagation` | [`docs/TOUR.md`](docs/TOUR.md) |
| `E75` | **The user can teach where the original lives** (v0.218.0): the bar's magnifier, on a placed window still showing the page's own copy (`teachShown`), opens a popover taking a pasted or dropped address; it must load and be bigger, then `taughtRuleFrom()` turns the pair into a rewrite kept per image host in `taughtRules`, tried first for every later picture from that host. Listed under *Per-site fixes* | [`docs/RESOLVER.md`](docs/RESOLVER.md) |
| `E74` | **One list per page, tracked whether a browse is open or not** (v0.187.0–v0.188.0): the widget's list is the page's roll — live pictures plus *ghosts* whose elements left the page (a recycling feed), at their stored positions — so the idle `– / N` and the browse's `n / N` only grow, and survive closing and reopening (Imgur: 96 stayed 96 on the way back up). ▶/◀ from idle and a pin on one of those pictures open the SAME list, at the first/last picture or at the pinned one; a pin on a picture the widget does not count (a reply, a sidebar, under the floor) keeps the area rule (`E54`). Arriving on a ghost shows the preloaded answer at once, then binds to the page's element when it remounts, or shows the different picture now in that spot; ▶ from idle on an unmounted first picture waits for it. A picture that fits the first screen scrolls the page to its very top | [`docs/TOUR.md`](docs/TOUR.md) §1d |
| `E71` | On a thread or an article with comments, the widget's count and a start from it keep to the **post** (`postEnd()`): a thread's replies start at its 2nd post; comments under a post start at their list. From a pinned picture only when it is in the post. Page 2+ of a thread has no post end. A user step past the post's last picture, with pictures below, stops once with "End of post — more below"; the next step drops the cut and goes on into the replies (a picture it skips by itself goes straight on; v0.408.0). Blocking the post's last picture goes back one and shows the note there, armed (v0.409.0). Setting `showPostEnd` draws the cut as a red line and each sidebar's inner edge as an orange one, and logs what it found to the console | [`docs/TOUR.md`](docs/TOUR.md) §1c |

`E3` is retired with the detached state (v0.28.0); `E4` and `E5` are retired as dangling.

---

## Where this lives in the code

| Area | Functions |
|---|---|
| Eligibility (`P1`–`P6`, `P11`, `P12`) | `eligible`, `playerSurfaceReason`, `videoLinkReason`, `overVideoSurface`, `videoPreviewsOn`, `siteEnabled` |
| The captcha gate (`P13`) | `CAPTCHA_HERE`, the `onOver` gate beside `siteEnabled()` |
| The sprite gate (`P15`) | `spriteReason` (in `refusal`), `sheetCheck` (awaited in `onOver`'s resolve timer), `SPRITE_OVER`, `SPRITE_MAX_SHOWN` |
| A late player, and the learned wait (`E61`, `E62`) | `selfClosed` (the trigger), `lastUserAct`/`USER_QUIET_MS`, `playerArrived`, `lateCover`, `playerReplaced`, `withdrawn`, `watchTimer`/`VDELAY_POLL_MS`, `PLAYER_GRACE_MS`, `holdMs`/`ruleMs`/`holding`/`holdTimer`, `domChain`/`pagePath`, `sharedHead`/`chainPrefix`/`chainMatches`/`pathPrefix`/`pathMatches`, `vdRuleFor`/`vdNearRule`, `vdLearn`/`vdForget`/`vdWorked`, `vdWaitOf`/`vdHoldFor`, `vdApply`/`vdRecord`, `videoOver`/`VDELAY_EVIDENCE_MS`, `vdEntryFor`, the panel's `delayList` |
| Hover state machine (`R1`, `R2`, `S01`–`S06`, `S16`, `E44`) | `onOver`, `onOut`, `cancel`, `dismiss`, `stillUnderPointer`, `suppressed`/`suppressedCovered` |
| Press / click ownership (`E1`) | `pointInPreview`, `onBoxDown`, `onBoxClick`, the document `mousedown` and `click` listeners |
| Press regions and dragging (`S13`, `S14`, `S19`, `E21`, `E23`, `E25`) | `hitRegion`, `regionCursor`, `onBoxDown`, `onMove`, `resizeBy` |
| Zoom units (`E34`) | `zoomUnit`, `toShown`/`fromShown`, `fmtZoom`, `parseZoom`, `zoomStops`/`stopsKey`, `zoomLo`/`zoomHi`, `clampScale`, `fitScaleFor`, `displayScale` — see [`docs/ZOOM-UNITS.md`](docs/ZOOM-UNITS.md) |
| The cursor (`E40`) | `pressMode`, `applyCursor`, `regionCursor`, `curIdleArm`, the `.box.placed` CSS fallback |
| Furniture modes (`E41`) | `barMode`, `barShown`/`barFades`/`barVisible`, `barDock`, `applyIdle`, `barWanted`/`barOver`, `pointerOverCap`/`pointerOverBar`/`pointerNearBar`/`barHoverBand`, `syncFurniture` |
| Probing (`E19`, `E45`, `E46`) | `collectCandidates`/`SRCSET_KEEP`, `resolve`/`MAX_PROBES`, `probe`/`probeImage`/`probeVideo`, `IMAGE_PROBE_MS`/`PROBE_RETRY_MS`, `nativeSize`/`samePicture`/`markUnstable` |
| Placed mode (`S10`–`S15`, `S19`) | `place`, `unplace`, `onPinKey`, `onPinWheel` |
| Wheel zoom, both states (`T17`, `T22`, `T24`) | `enableWheelZoom`, `disableWheelZoom`, `onPinWheel` |
| Geometry (`S12`, `E7`, `E21`, `E25`, `E26`) | `view`, `reflow`, `layout`, `zoomAt`, `pannable`, `viewportBox`, `growBox`, `clampPosition`, `fitScaleFor`, `minScaleFor`, `maxScale`, `insetX`/`insetY`, `outerW`/`outerH` |
| Fullscreen (`E35`, `E43`, `E47`) | `toggleFull`, `enterFull`, `leaveFull`, `restoreFull`, `fitFull`, `onFullChange`, `fullActive`, `fullPrev`/`fullApi`/`fullReq`, `lockScroll`/`unlockScroll`, `borderPx` |
| Video strip (`S22`, `E36`) | `buildVideoControls`, `syncVideoCtl`, `syncVideoTime`, `togglePlay`, `playVideo`, `clipSecs`, `isBoxControl`, `pointerOverBar` |
| Speed menu (`S23`) | `buildRateMenu`, `toggleRateMenu`, `syncRateMenu`, `commitRateField`, `setRate`, `RATES`, `capOwns` |
| Sound (`S24`, `E38`) | `audioFor`, `saveAudio`, `AUDIO_DEFAULT`, `toggleMute`, `applyAudioWish`, `rememberAudio`, `openVol`/`laterCloseVol`/`closeVol`, `volDrag` |
| Click on the picture (`T26`, `T27`, `E39`) | `boxTap`, `tap`/`tapPaused`/`TAP_SLOP`, `onBoxDown`, `onMove`, the `swallowNextClick` branch of the `window` click listener |
| Grab-band clearance (`E37`) | `grabBand`, `grabInset`, `btnGutter`, `barMinW`, `layoutChrome`, `pointerOverControl` |
| Zoom cluster (`S20`, `S21`, `E34`) | `buildZoomControl`, `syncZoom`, `openZoomField`, `closeZoomField`, `zoomAnchored`, `ZOOM_BANDS`/`walkStops`/`fitStops`/`zoomStops`/`zoomIndex`, `zoomLo`/`noBarsScale`/`zoomHi`, `parseZoom`, `commitZoomField`, `capOwns`, `minFrameW` |
| Upgrades (`S06`, `S15`) | `resolve`, `upgradeViewer` |
| The browse (`S25`, `S26`, `T29`–`T39`, `T41`, `E54`–`E60`, `E63`, `E67`, `E71`, `E72`, `E74`) | `tourEntries`/`tourEntriesIn`/`tourRoll`/`rollMerge`/`rollFind`/`ghostLive`/`widgetEntries`/`tourIsWidget`/`pageRoll`/`twTrack`/`rollKey`/`rollOver`/`tourShowGhost`/`tourRebind`/`tourFast`/`tourOrder`/`tourSize`, `tourWorthy`/`tourPics`/`tourLevels`/`tourWrapper`/`tourPick`/`tourScopeNow`/`tourRescope`, `tourAt`/`tourTarget`/`tourBefore`/`tourRemember`/`tourFollow`, `tourNav`/`tourGo`/`tourSeam`/`seamNote`/`tourShow`/`tourRest`/`blankFrame`/`tourFallback`/`tourFallbackRes`/`tourPageRes`/`placeholder`, `tourStart`/`tourEnd`/`tourSync`/`tourWall`/`tourExhausted`, `tourOwnsArrows`, `swapViewer`, the widget: `buildTourWidget`/`twRefresh`/`twCount`/`twWanted`/`twSync`/`twNear`/`twPress`/`twWheel`/`twWheelClick`/`twWheelZone`/`twWheelSet`/`twWarmFirst`/`tourFromStart`/`mainPics`/`sideColumn`/`tourCommon`, `postEnd`/`postGroup`/`postLead`/`postPics`/`idlePics`/`postLineSync`, `dockLoad`/`dockSave`, `usDock`, `primeLink`/`priming`, `candSig`, `retryShown`, `tourExcursion`/`excWatch`/`twoFrames`/`tourMore`/`tourMoreOnce`/`tourGrow`/`tourAdopt`, `plFill`/`plRun`/`plPump`/`plReserve`/`plVidLeft`/`plWarmVideo`/`plKey`/`plStop`/`plKeepImage`, `hwStart`/`hwFill`, `pgTick`/`pgWant`/`pgFill`, `twLoadSync`, `noRushHosts`/`hardBlock`, `nextPageIn`/`pageNumOf`/`fetchDoc`/`rebase`/`harvestFrom`/`tourCross`, `baseOf` — see [`docs/TOUR.md`](docs/TOUR.md) |
| Remembered positions (`T40`, `E64`) | `POS_KEY`, `posStore`/`posLoad`/`posSave`/`posKind`, `posApply`/`posAxis`/`posSpec`, `boxSnap`/`posSnap`, `posDropped` (from `endDrag`), `view.anchor` |
| The hotkey (`P6`, `K7`, `K9`, `E66`) | `isHotkey`, the `keydown`/`keyup` listeners, `hotTap`/`hotLast`/`hotQuiet`/`releasedOn`/`pinOnShow`/`pressHeld`, `setOff`/`hzOff`/`OFF_KEY`, `fadeNow`, `toast` |
| Close buttons and the click model (`E65`, `E68`) | `xEl`/`cornerXEl`, `closeByButton`, `CX_INSET`/`CX_SIZE` in `hitRegion`, `isBoxControl`, `pressPinsPreview`, the `dimEl` branch of the capture `mousedown` |

Function names are used rather than line numbers, which rot.

---

---

## Changes

**Kept in git, not here.** This file used to carry a hand-written changelog of every version
since v0.9.0 — ~4.6k tokens restating what `git log` already holds, with dates and diffs
and no chance of going stale. `git log --oneline` is the index; each commit message names the
version and the change in the same sentence this table used to.
