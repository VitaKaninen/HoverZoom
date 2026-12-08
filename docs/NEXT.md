# NEXT — open work only

Start line: **"Read docs/NEXT.md and continue."** History is in git (`git log`), not here. Keep this file to what is
still open; delete an item the moment it is done or answered. When a new handoff lands, fold the previous ones into
the sections below (open items only) instead of keeping them as history.

## Next task

- **Widget fade (v0.530.0)**: the user saw no fade either way. In Chrome the preview-fullscreen fade ran fine both
  ways before the fix; the fix (GALLERY.md "galFlyZ moves") covers the gallery's corner picture only. If they still
  see none, ask: gallery open or not, and which browser.
- **The "Waiting on the user" list**: the user doesn't know what these are — ask them **one at a time**, in plain
  words, and remove each as it is decided. Answered 2026-12-08: video pages (→ v0.531.0 "Browsing includes"), L8's
  two screens (kept), split downloads (→ v0.532.0). **Last asked, not answered yet:** "when you turn Hover Zoom off
  for a site, should its queued gallery downloads stop too?" (the Downloads-queue half of "Galleries per site").
- **Handoff 2026-12-08 (session hit 339k):** built v0.530.0 (fullscreen widget fade survives the corner picture's
  restack), v0.531.0 (videoMode = what the browse takes; hover always plays; Loading… on the thumbnail; yellow
  skip count; hover streak L27), v0.532.0 (split video saves). Not live-tested: TEST-PLAN 11b.11's slow-fade step,
  11c.1–11c.4, 9b.5g.
- The **full-buffer topic** (how far ahead/back pictures are kept loaded): saved for later (user, 2026-12-08); wait
  for them to raise it.

## Open bugs

The user (2026-12-08): these mostly appear after the script has run a while and they switch tabs or programs and
come back; nothing to do about them now.

- Commons: each hover probes two non-pictures 4× each — the `File:` page link (`looksLikeImage` passes
  `/wiki/File:X.jpg`) and a `thumb.wikimedia.org` URL with `/thumb` dropped but `250px-` kept (some rule other than
  MediaWiki's; finding it with `upgradeRules` in node was denied by the classifier, not retried). If the user still
  sees low res there, ask: hover or ▶, and which browser.
- girlstop gallery hover shows the thumbnail itself (AVIF bytes path failed). v0.520.0 added `typedBlob()` (candidate)
  and the debug line `gallery preview: only the thumbnail itself {tries}`. User to retest with debug on; the `tries`
  give the cause.
- Gallery: a click on ⛶ closed the gallery (user, v0.527.0) — not reproduced.
- Gallery corner picture can't be resized, and portrait pictures drop to one row, mostly on Win7 (user) — not
  reproduced. Suspects: handles stacked under the picture, a stale `galGridM` with n=1. v0.528.0 logs
  `gallery: corner picture pressed {corner, hit, rows, ...}` under debug; ask the user for that line.
- Chip preview slow after switching back from another app — unverified; suspect the browser dropping decoded
  pictures while covered. "Show all the thumbnails at once" was rejected: it keeps the delay and hides the early
  pictures. The user wants each picture to appear as soon as it can.
- Unexplained: one FS release run had a single test failure near `page-walk`'s learned-address cases; 25 reruns
  never repeated it.

## Waiting on the user (ask only if they bring it up)

- Galleries per site (v0.523.0): per-page patterns / a manage list — not built, recommended waiting. The Downloads
  queue keeps running when a site is turned off (said so; no answer).
- Colour as a hover-pattern key (GALLERY.md "Hover patterns"): needs each thumbnail re-fetched as bytes.
- L24: a clip cell already shows the site's still, so L24 for clips is only the label (PRELOAD.md "Built (v0.449.0)").
- Flickr album lists: covers are background `div`s with text, refused by `backgroundGate`; a look-through was tried
  and reverted (gained nothing).
- D (2026-11-13): one browse scope whatever the start (`S25`, `E60`); same frame rules pinned or touring
  (`E21` vs `growBox`). Waits on a yes.

## Not live-tested (TEST-PLAN ids; run on a real site when the area is touched)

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

## Shelved (do not propose unless asked)

- Keep pictures on disk across reloads: cause was LibreWolf's disabled disk cache, fixed in about:config; user wants no
  per-browser script change. Measured if revived: eporner original ≈ 2.8 MB, thumbnail ≈ 27 KB; 2 back + 2 ahead at
  1920×970 ≈ 1.2 GB; GM_xhr costs a fixed ~120–135 ms per request over `<img>`.
- Newcomer aids (first-use hints, gesture sheet, basic/advanced settings split): script is unfinished, one user.
