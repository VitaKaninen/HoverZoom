# NEXT — open work only

Start line: **"Read docs/NEXT.md and continue."** History is in git (`git log`), not here. Keep this file to what is
still open; delete an item the moment it is done or answered. When a new handoff lands, fold the previous ones into
the sections below (open items only) instead of keeping them as history.

## Next task

- **Handoff 2026-12-09 (user's batch, built v0.550.0–v0.555.0 so far):** focus rules gone (E82), timing box +
  250 ms row fade, gallery picture's ☐ Fullscreen / line icons / short self-hiding tips (`wTip`), closed gallery's card
  border, wheel zooms over previews and flips only over widgets, page widget move mode (`moveStart('tw')`, TOUR.md
  "Move mode"). **Still to build, in this order:**
  1. **Gallery widget move mode.** Retire dragging/resizing the clicked picture outside move mode (no drag by its
     background, no corner handles) and retire the strip's split/dock/join (`galStripM` 'dock'/'out', `galJoin`,
     `galDock`; everyone back to 'in'; drop `cursor:move` on `.strip`). Right-click menu "Move and size the gallery
     picture…" → `moveStart('gal')`: same dim / dashed snap lines (the rows it lands on) / panel; drag moves, corners
     resize. Panel gets **Portrait** and **Landscape** buttons: each shape keeps its OWN size and position (today
     `galAnchorRec` shares x/row and only `kp`/`kl` row counts differ) — switching shows that shape's box. OK keeps,
     Cancel restores. Window resize mid-move must not break.
  2. **Downloads manager** (the Downloads window becomes a full manager; GALLERY.md "Downloads window"):
     - Cancel needs no `confirm()` (`dlqAsk`); beside it a **Pause** that becomes **Resume**. A cancelled entry stays,
       its name struck through in red, with Resume still there.
     - Newest entry on top; entries kept **30 days** (all kinds), then dropped. **Clear history** button.
       Middle-click single saves become entries too (they vanish after 4 s today).
     - Done entries say **100 %** in green with the picture count. A failed/partial one expands on click to list what
       failed; right-click a failed picture → its URL, its file name, and the **gallery page's URL** (to visit).
     - **Privacy mode:** history kept for the session only; Forget clears it.
     - **⤓ (gallery picture and page widget) opens the manager under the pointer** instead of starting at once. At its
       top: a **Download** button and checkboxes (not radio — they combine), remembered: **Gallery images**,
       **Gallery videos**, **All images and video on the page** = every non-banner picture/video on the page, even
       ones the browse/gallery leaves out (user 2026-12-09). Default: the two gallery boxes ticked.
     - While downloading, the widget's ⤓ ring shows the rate: a spin per completed download (or similar).
  3. Docs/TEST-PLAN for each, as usual. Not yet live-tested by the user: TEST-PLAN 9b.1m, 9b.1v, 9b.1w, 9b.1z, 9b.1t,
     11b.12, 11b.17.
- **Fullscreen hiding (v0.534.0)**: one mechanism now (GALLERY.md "fsIdleSec"); not live-tested — TEST-PLAN
  11b.12–11b.16. If the user still sees the widgets come back or not fade, ask which browser and whether a gallery was open.
- **The "Waiting on the user" list**: the user doesn't know what these are — ask them **one at a time**, in plain
  words, and remove each as it is decided. Answered 2026-12-08: video pages (→ v0.531.0 "Browsing includes"), L8's
  two screens (kept), split downloads (→ v0.532.0), site off keeps the ⤓ queue running (→ v0.533.0).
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

User 2026-12-08: L24 and Flickr — "let's circle back to this"; raise them again later.

- L24: a clip cell already shows the site's still, so L24 for clips is only the label (PRELOAD.md "Built (v0.449.0)").
- Flickr album lists: covers are background `div`s with text, refused by `backgroundGate`; a look-through was tried
  and reverted (gained nothing).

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
