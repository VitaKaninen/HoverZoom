# Shared widget positioning — Hover Zoom, Forum Stumbler, RNFP

**Status: built in all three** — Hover Zoom v0.121.0, Forum Stumbler v0.76.0, RNFP v6.16.0. Each
script's own `CLAUDE.md` points here.

**The code is `dock/us-dock.js`, and it is the only copy to edit.** `node dock/sync-dock.js` writes it
between the `// ==== us-dock begin/end ====` markers of all three scripts (re-indented; RNFP uses
2 spaces); `--check` fails if any copy differs. `node dock/test-dock.js` tests the layout and drops;
`test-pages/dock.html` runs three stand-in widgets from three separate copies, as three scripts would;
`test-pages/dock-live.html` runs the real RNFP and Hover Zoom together (serve the Monkey Scripts
folder: the `monkey-root` launch entry, `python -m http.server 8740 --directory ..`).

## Behaviour (all decided by the user, 2026-09-22)

- **Hover Zoom drags only in move mode** (user v0.555.0): its `handle()` returns `moving('tw')`, so a press on the
  widget never drags; the widget's right-click menu "Move the widget…" starts `moveStart('tw')` (HZ
  `docs/TOUR.md` "Move mode"). The dock itself is unchanged; Forum Stumbler and RNFP still drag freely.

- **Anchors are only ever chosen by the user's drop.** Growth, pushes and window resizes never
  create or change one.
- **Window anchor: three zones per axis** (start / centre / end thirds). The point measured depends on
  the CURRENT anchor — bottom-anchored measures its bottom edge, centre its centre, top its top — which
  gives half the widget's size of hysteresis at each boundary. An edge-anchored widget grows away
  from its edge; a centre-anchored one grows both ways.
- **Snap 8px** to window edges, the window's centre, and other widgets' edges. **Ctrl** held during a
  drag disables it (read from the move event; no key listener). **Not Alt** — Firefox reserves it.
- **Status line**: one more window snap, `STATUS_BAND` (21 px) above the bottom, so a widget can sit
  clear of the browser's link-URL bubble — the page can never draw over that bubble. Set by eye
  (25 sat 4 px high); the bubble is browser UI in screen px, so it does not scale with page zoom.
- **Widget anchor**: a widget dropped against another's edge attaches to that edge; on the other
  axis it takes a window edge it also touches, else the other widget's nearest left/centre/right.
  Only the DROPPED widget attaches.
- **Group moves**: dragging a widget carries everything attached to it. Dragging an attached widget
  pulls it off and re-anchors it where it lands. (Chosen over breaking attachments on drag: that
  needed one script to rewrite another's saved state.)
- **Attached widget absent** (script inactive here, HZ hidden): use the window anchor stored with the
  drop (`fx`/`fy`); the attachment is kept for when it returns.
- **No overlap unless the user dropped it overlapping** (recorded in `ov`). A widget that grows pushes
  unattached ones away; if they cannot move without leaving the screen, the grower is pushed back.
- **Kept inside the viewport** always; the clamp is display-only, the stored anchor is kept.
- **Memory**: FS and HZ store per site; a new site uses the last drop anywhere.
- **Fill** (`fill: true`, only Hover Zoom): stacked on or under a WIDER widget (y-attached either
  way, not side by side), it takes that widget's width and left edge and joins its x-group. Never
  narrows, never makes the other widget wider, off while it is being dragged. The script gets the
  width as `rect.w` in `apply` and must report its natural size through `size()` (HZ clears the
  `min-width` it applies, measures, restores it), or the lent width feeds back. Known wrinkle: a
  widget dropped against a filled one is aligned against its natural rect, so it may shift once.
- **RNFP** stretches: its top stays; its bottom gives way to the window and to widgets below it,
  down to its minimum height, before it moves (`stretchMin`).

## Mechanism

- **Every script runs the same `solve()` over ALL widgets and positions only its own.** Inputs are
  attributes on each widget's element: `data-us-dock` (id), `-a` (anchor spec JSON), `-s` (natural
  size), `-t` (when that size last changed — the newer one is the grower), `-d` (live position, only
  while dragged), `-st` (stretch minimum), and `hidden`.
- **Never read another widget's displayed position as a layout input** (the drag position excepted;
  only its own script writes it). Inputs never change as a result of outputs, so the scripts cannot
  fight; two different versions give a wrong-looking layout until both update, never a loop.
- **Publish the NATURAL size only.** RNFP's squeezed height is an output; publishing it would feed
  back. Sizes and positions are kept to 0.01 px: whole pixels leave a fractional widget up to 1 px
  short of a window edge, or hanging off it.
- **The widget's size must not depend on its position**: `width:max-content` or `nowrap` content.
  A fixed box with only `left` set shrinks as it nears the right edge, which would loop.
- **Size changes are caught two ways**: `ResizeObserver`, and a `MutationObserver` on the widget's
  own subtree (the Browser pane never fires `ResizeObserver`). Content inside a SHADOW root is
  invisible to the second, so Hover Zoom calls `sizeChanged()` itself after each counter change.
- **A scrollbar appearing fires no `resize`**; the root element is watched with `ResizeObserver`.
- Other docks are noticed through a `MutationObserver` on the direct children of `<body>` and
  `<html>` (so a widget must be one) plus attribute observers on each widget.
- **A script with its own geometry (RNFP)** passes `handle: () => false`, publishes its rect through
  `load`/`size` and `reload()`, and runs its own drag with `snap()`, `dragAt()` and `dragEnd()`.
- **Colours are shared too**: `usDock.THEME` (RNFP's palette, dark and light) and `usDock.FONT`;
  `usDock.theme()` picks by `pageIsDark()` — `<body>`, `<html>`, then what paints the window's middle
  (apps paint a wrapper; our own widgets skipped), and a page that paints nothing is light unless it
  declares a dark `color-scheme`. Not the OS setting: a plain white page under a dark OS is light.
- **Hover Zoom's widget is in the browser's top layer** (with its preview, `VIEWER.md` `E80`), so it paints over
  the sibling scripts' widgets whatever the DOM order; theirs stay at z max.
- **A widget's shadow passes under the others** (`clipShadow`, every relayout): all widgets sit at
  the top z-index, so DOM order decided whose shadow painted over whom. Each docked element gets an
  evenodd `clip-path` — the viewport minus every other widget's rect within `SHADOW_REACH` (40 px) of
  it. Rects come from the solver's `out`, identical in every script. Each hole is rounded by the other
  widget's published `radius` (`-r`); a square hole left light spots where its corners fall outside the body. Bodies overlapping mid-drag cut
  nothing, or the body itself would be clipped. Don't set `clip-path` on a docked element elsewhere.
- **A widget that is thrown away calls `destroy()`** (FS rebuilds its bar; RNFP closes its panel).
