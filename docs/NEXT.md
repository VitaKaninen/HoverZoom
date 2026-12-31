# NEXT — open work only

Start line: **"Read docs/NEXT.md and continue."** History is in git (`git log`), not here. Keep this file to what is
still open; delete an item the moment it is done or answered. Update it as you go (each decision + why, what was
ruled out + why, before long work), not only at a handoff. When a new handoff lands, fold the previous ones into
the sections below (open items only) instead of keeping them as history.

## Next task

Handoff 2026-12-31 (328k tokens). Nothing in progress; no question to the user is open.

- **Asked:** after clearing all data, galleries on page 1 took very long to be found and on page 2 never were (anonymised export
  attached); more logging allowed; a way to export and import settings.
- **Done, pushed:** v0.597.0 detection (GALLERY.md "Small pictures are never", "An area's kind"): reproduced on `door-small.html` /
  `door-stall.html`, right live in Chrome on two eporner photo searches. v0.598.0 settings file (SETTINGS.md "Settings file").
- **Unproven:** the user's own failing pages were never identified (the log's 92 + 8 split = eporner photo search); not run in
  LibreWolf; the settings export not under a real manager's save dialog.
- **Next:** wait for the user's retest (TEST-PLAN 2.0c, 4.9a). If galleries are still missed, ask for a new activity export: its
  "read … →" lines now carry the measured sizes and the links read.

v0.596.0 (2026-12-31): slideshow button in the window's corner (TOUR.md §20 "The corner button"); checked
in the pane (window and gallery fullscreen), not in LibreWolf or real fullscreen. The sync check now covers Comment Alert
(was Nexus Check).

- **Bug reports cleared 2026-12-31 at the user's word**: they will report anew what reappears. Do not chase or ask about old
  ones. Old suspects and evidence, if one comes back: `git show cc6da8e:docs/NEXT.md`.
- **The "Waiting on the user" list**: the user doesn't know what these are — ask **one at a time**, in plain words, and remove
  each as it is decided.
- **How far ahead / back pictures are kept loaded** (the full-buffer topic): saved for later (user, 2026-12-08); wait for them
  to raise it.
- Not built for v0.595.0's screen-size pictures: the site's other sizes beyond `srcset` (a page's "1920 px / original" links,
  URL patterns).
- Known gap: a plain page's fullscreen browse still leaves fullscreen on a page step (TOUR.md page row).

## Waiting on the user (ask only if they bring it up)

User 2026-12-08: L24 and Flickr — "let's circle back to this"; raise them again later.

- L24: a clip cell already shows the site's still, so L24 for clips is only the label (PRELOAD.md "Built (v0.449.0)").
- Flickr album lists: covers are background `div`s with text, refused by `backgroundGate`; a look-through was tried
  and reverted (gained nothing).

## Not live-tested (TEST-PLAN ids; run on a real site when the area is touched)

- v0.589.0–v0.596.0: 9b.1s (screen-size pictures), 9b.1y (chips on return), 11b.22 (slow line, big files), 11b.23 (corner button).
- Older rounds: 2.0a, 2.0b, 9b.1m, 9b.1n, 9b.1t, 9b.1v, 9b.1w, 9b.1z, 9b.5e–9b.5l, 11b.12–11b.17, 11c.1–11c.4; v0.575.0's
  last-row spread.
- v0.528.0–v0.529.0 slideshow round (TEST-PLAN 11b.1–11b.11): `ptrOnScene` gating with another app on top; the
  gallery strip's chevrons were not looked at. (Picture fades: user confirmed working.)

- v0.525.0 top layer (VIEWER.md `E80`): our own fullscreen (preview and gallery) restacking over `<html>` — the pane
  would not pin from synthetic clicks; a page's own fullscreen (YouTube) still covering the widget; the gallery's
  layers, Downloads and the privacy notes over the preview; LibreWolf (popover API since Firefox 125).
- v0.518.0 memory-cap fix (GALLERY.md "Memory keep"; cap-full state not reproduced); v0.521.0 page-turn blink
  (GALLERY.md "A page turn clears `set.at`"; needs a real fullscreen exit).
- v0.514.0 ⤓ silence deadline — 9b.5e; v0.515.0 Downloads window — 9b.5f.
- v0.511.0 privacy tab storage for site-`sessionStorage` keys (stored-snapshot method + `Object.keys(sessionStorage)`).
  Privacy: the manager menu item, the activity note, timed expiry; widget absence on pmatehunter single-gallery pages.
- v0.495.0: the `.mp4` playing under videoMode `'all'`; a top-placed strip (`.overt`).
- v0.489.0 grid: the fill path in a live gallery, window resize and fullscreen with the grid.
- v0.464.0: 4.8 (L17a on Endless arrival), 4.9 (L26 learned places), 4.10 (anonymised export).
- v0.462.0: Export all's real save dialog under Tampermonkey. FS/OLINT next-page finder on a live site.
- 7.12d–l: activity checklist, hover-cuts-only-what-it-must, cheap count, full clips, shade corners, leaving a hover
  keeps its download, L10 order, L8 singles, M10 (G: next gallery before page 2).
- ⤓ pause/resume on a hover (Chrome's `prompt()` trap, TESTING.md); a real red failure corner; the page-step
  thumbnail cut; L13's step-past jump; badge learning on eporner; Dark Reader's pinned blue after a manager update.
- LibreWolf in general (frames never load there; the user's main browser).
- Real middle press before the preview (`E79`, synthetic only); a middle press on a results-page door never saves
  (`active` is null) — known gap.

## Later — after the user's feature requests are mostly done (user, 2026-12-09)

- **Gallery-mode GPU cost — closed (user, 2026-12-11).** v0.578.0–v0.580.0: blur removed, darkness is the
  `galleryDim` setting (GALLERY.md "No blur behind a gallery"). Residual: eporner search-photos 4.0% → 15.8% GPU with a
  gallery open in LibreWolf only, not Chrome — the user is pursuing LibreWolf testing in another session; no script
  change (see memory "No per-browser workarounds").
- **Whole-script efficiency audit** (user, 2026-12-11). First pass done at v0.580.0 (grep by cost class). Ranked;
  "settled?" is the user's call, still unasked per area. Measure with the perf recorder (TESTING.md) before and after.
  1. Done v0.581.0: `onMove` calls `playerArrivedSoon()` — `playerArrived()` at most once per `VDELAY_POLL_MS` (it
     rect-reads every `<video>` and up to `PLAYER_UP` ancestors; was every mousemove while a preview is open).
  2. Done v0.581.0: `dlqTick` (2 s, every top-frame tab) reads `GM_listValues()` once and passes keys/jobs down
     (`dlqJobs(keys)`, `dlOnes(keys)`, `dlPrune` returns survivors, `dlqLeaveSync(jobs)`, `dlPaint(jobs)`,
     `galDlShow(jobs)`, `dlqOrphans(jobs, keys)`); was 6 key scans + 2 per tick. Polling itself kept (user: Downloads
     settled; `GM_addValueChangeListener` not tried).
  3. Low: `gifStills` blob URLs (gallery GIF first frames) are never revoked — page lifetime, small.
  4. Low: ~60 page-lifetime Maps/Sets with no bound (`galCache`, `pageCache`, `probeCache`…; blobs ARE bounded by
     `keepTrim`/`BYTES_MAX`). Only matters on very long infinite-scroll sessions; check memory before acting.
  5. Low: `postEnd()` walks every element again whenever the element count changes (infinite feeds); memoised
     v0.179.0, measured acceptable v0.184.0.
  Clean, no action: GPU/paint (no `filter` but two static drop-shadows, no `will-change`, no layout-property
  animation; one event-driven width transition on download bars); observers are childList on html/body only; the
  loading ring's 60 ms interval runs only while loading (RESOLVER.md: not rAF/CSS on purpose); `privTick` 1 s is one
  memoised read; other mousemove/scroll handlers return early when their feature is idle.

## Shelved (do not propose unless asked)

- Keep pictures on disk across reloads: cause was LibreWolf's disabled disk cache, fixed in about:config; user wants no
  per-browser script change. Measured if revived: eporner original ≈ 2.8 MB, thumbnail ≈ 27 KB; 2 back + 2 ahead at
  1920×970 ≈ 1.2 GB; GM_xhr costs a fixed ~120–135 ms per request over `<img>`.
- Newcomer aids (first-use hints, gesture sheet, basic/advanced settings split): script is unfinished, one user.
