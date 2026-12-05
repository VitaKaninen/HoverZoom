# NEXT — open work only

Start line: **"Read docs/NEXT.md and continue."** Session history is in git (`git log`), not here.
Keep this file to what is still open; delete an item the moment it is done or answered.

## Next task

None open. The preload plan (PRELOAD.md "Plan") is built through v0.460.0.

**Handoff (session of 2026-12-05, v0.522.0–v0.523.0):**
- *Asked:* turning a site off (disabled list, or removed from an only-these list) must stop gallery things at once, no
  reload. *Done, v0.522.0:* `siteStateSync()` (SETTINGS.md "The site turning off…"); verified on `door-long` (150
  chips gone in 0.1 s, back on re-enable, an open gallery closes). Downloads queue left running (said so; no answer).
- *Asked:* Steam workshop mods got gallery chips ("10" wrong); make galleries stricter without breaking others; user
  then proposed per-site confidence (8 galleries × 8 pictures, menu flip, remembered) and added "galleries are for
  600 px+ photos; small images excluded". *Done, v0.523.0:* GALLERY.md "Galleries per site" + "Small pictures are never
  a gallery's". Verified on `door-long` (off at first, on after 8 big galleries ~8 s; user-off = 0 reads).
  User declined a minimum picture count (small galleries must still preview). Per-page patterns / manage list: not
  built (recommended waiting).
- The Steam retest below closed this session's open item.

**Handoff (second session of 2026-12-05, v0.524.0):**
- *Asked:* "Read docs/NEXT.md and continue" → ran the Steam retest live in Chrome myself; mid-turn the user added the
  RimWorld top-rated browse page (`steamcommunity.com/workshop/browse/?appid=294100&browsesort=toprated&…&num_per_page=50`).
- *Done:* both pages: no ▦, no gallery read counted (v0.523.0 gating works). Found every workshop card previewed
  NOTHING (a wrong door rule); fixed v0.524.0 (GATES.md P17 "A linked page whose pictures `looksLikeImage` rejects");
  the stored rule dropped itself on a 10 % recheck; the cards then previewed 636–1274 px originals.
- *Asked last, unanswered:* move the preview into the browser's top layer so site popovers (Steam's card tooltip,
  a `popover` element) cannot cover it? The preview host is z-index only, deliberately under the panel/docked widgets
  (`buildViewer` end), so this means the panel and widget join the top layer too.

**Handoff (session of 2026-12-02/03, v0.518.0–v0.519.0):**
- *Asked:* after long fullscreen gallery slideshows on eporner (900-picture gallery) pictures flashed stretched, some
  loaded slowly with no network traffic, and changing pages "blinked" forward and back. *Done, v0.518.0:* at a full
  gallery cap a fresh hold was revoked on arrival (no `keepItem` yet → Infinity) while its item kept `hit`/`hqTried` —
  fixed (GALLERY.md "Memory keep", TEST-PLAN memory-full step). Not verified live (cap-full state not reproduced).
  Page-change blink: diagnosed from the user's 2026-12-03 03:10 export, fixed v0.521.0 (GALLERY.md "A page turn clears
  `set.at`"); not reproduced live (needs real fullscreen exit).
- *Asked:* girlstop galleries not full quality while the post page is. *Done, v0.519.0:* `galResolve` tries the
  cell's own image link first (sound, cause unconfirmed — GALLERY.md galPv note). Measured: the user's Chrome
  (Tampermonkey, version unseen) and the pane harness both show 5000×3332 AVIF blobs in the gallery — not reproduced.
  User's debug log answered it: gallery hover = the thumbnail itself (450x300) → the bytes path failed for the AVIF.
  v0.520.0: `typedBlob()` (candidate fix) + debug line `gallery preview: only the thumbnail itself {tries}`.
  *Open:* user to retest a girlstop gallery on v0.520.0 with debug on; if that line appears, its `tries` give the cause.

**Handoff (session of 2026-12-01/02, v0.512.0–v0.513.0):** the user asked for, and got: gallery strip ◀ ▶ back at the
outer edges with one text size (v0.488/489 reversed); Advanced → memory readout toggle (`galleryMemory`); privacy tint
under Dark Reader fixed (`drKeep` light-dark(), PRIVACY.md); clicked-picture rows per shape `kp`/`kl` (portrait 2,
landscape 1); "Arrow keys start the slideshow" wording; manager menu shows activity window, exports and Draw lines only
while debug is on; saves send the page as Referer (pmatehunter CDN 403s without it); a save fetches the file once
(convert-on sniffed whole videos, 120 s, then re-downloaded); bottom-left save rows with speed/ETA/✕; buffered stretches
on the seek bar. Answered without code: widget fade is fullscreen/gallery only; Google's "Save" button in LibreWolf is
Google's own; eporner's 340 KB mp4 is the full-size original (GIF 17.7 MB, thumbnail WebP 1.45 MB). Verified live in
Chrome: an 82.7 MB pmatehunter save ran one download at the server's ~400 KB/s cap; the user has not confirmed the file
arrived whole (user confirmed 2026-12-02). Parallel ranged chunks to beat the per-download cap were mentioned, not asked
for (log first).

**Handoff (session of 2026-12-02, v0.514.0):** ⤓ queue deadline is on silence, not the whole file (GALLERY.md); seek bar
blue only where buffered (VIEWER.md). Seek bar checked on the test page with a faked gapped `buffered`; the ⤓ fix is
**not run live** — TEST-PLAN 9b.5e.
v0.515.0 (same session): the download strip and bottom-left save rows became the **Downloads window**, shut by
default (GALLERY.md "Downloads window"); widget fade setting `tourFade` removed. Checked on the fixtures in the pane
(door ring, widget ring, menu label, failure note, Retry, ✕, drag); **not run live** — TEST-PLAN 9b.5f. A stray empty
`C:\Users\VitaKaninen\AppData\Local\strip_rm.py` from a mistaken command was handed to the user to recycle.

**Handoff (session of 2026-11-27):** the user asked for (1) the shared next-page finder → built v0.460.0/v0.461.0
(`docs/NEXT-PAGE.md`; FS 0.92.0, OLINT 1.49.0); (2) TEST-PLAN 4.7 → the finder was checked live on eporner and two
gaps were fixed; the activity-line half is not run yet (needs the installed script at ≥ v0.461.0); (3) Collected data
rows in Settings with on/off, Copy/Show/Export/Clear, Export all / Clear all, plus a manager menu Export all → built
v0.462.0 (SETTINGS.md "Collected data"), tested on the test page only. No question to the user is open. Unexplained:
one FS release run had a single test failure (near `page-walk`'s learned-address cases) that 25 reruns never repeated.

**Handoff (session of 2026-11-28):** the user asked for (1) the cleanup item → done v0.463.0; (2) TEST-PLAN 4.7 in
Chrome → passed; (3) an analysis of their 2026-11-28 export → PREDICT.md "Findings"; (4) fix A, hover-pattern
learning "in as many ways as possible" (place, page, row/column, shape), helpful logging, two export modes, and a
reference card → all built v0.464.0 (PRELOAD.md L17a/L26, GALLERY.md "Hover patterns", SETTINGS.md export,
LOADING-REFERENCE.md). Last offer: colour as a pattern key (costs a re-fetch per thumbnail) — not answered.

**Handoff (session of 2026-12-01):** the user asked for, in order: slow page/gallery steps (stalled thumbnails hold
slots → v0.479.0); empty gallery cells after skipping GIF pages (v0.480.0 cell falls back to the original, v0.481.0 GIF
reads stop on a cut); pmatehunter.com galleries not detected (v0.482.0 slug-site related strip, v0.483.0 id-ending
slugs, marks over the site's z 8 card overlay, button beside a top badge); a gallery row-height report that was the
wrong problem (v0.484.0 reverted by v0.485.0); rows-per-page setting `galleryRows` 5 + floor 120 (v0.486.0); the box
taking the full-size picture's shape (v0.487.0); and the grid redesign of the clicked picture (v0.488.0, GALLERY.md
"sits on the grid"); v0.489.0 strip ◀ ▶ against its text, least width = the text as it is (box opened padded until a corner drag). Not checked in a browser: the fill path in a live gallery (Endless kept the Chrome test from
filling), window resize and fullscreen with the grid.

**Handoff (second session of 2026-12-01, v0.490.0–v0.495.0, all on pmatehunter.com, tested live in Chrome):** the
user asked (1) why a gallery opened large then shrank to 2 pages → the frame read took the site's Playboy banner
(→ `/go/playboy/`) as picture 13; v0.490.0 refuses a card shape linking to pages beside one linking to its files, and
`galRows` crops a too-wide picture instead of an empty page; v0.491.0 renamed the kept-list keys; (2) a 15-picture
gallery read 68 → the related slider outnumbered it and became `domSig`; v0.492.0 applies the rule to the commonest
shape too (`fileSigs`); (3) leave browser tabs open → global CLAUDE.md line; (4) 1-row clicked picture: RAM readout,
Endless and ⛶ sat under the strip → v0.493.0/v0.494.0 `--hzsh` lift; (5) video cards showed 46+/53 and lost the chip
on hover, "can it preview the video?" → v0.495.0 video pages (`pageMainVideo`, `videoPageOf`, kind `'video'`, no chip,
poster previews; the `.mp4` plays only under videoMode `'all'`). Kept-list keys are now `hzGalLists6` etc. — rename
again whenever the picker changes. Not checked: the `.mp4` actually playing under 'all'; a top-placed strip
(`.overt`). Last offered: make the video play under "Looping clips only" too (one line) — not answered.

**Handoff (third session of 2026-12-01, v0.503.0–v0.506.0, settings and privacy):** the user asked for (1) the
settings panel in tabs, slimmed (they approved each cut) → v0.503.0 (SETTINGS.md top section); (2) tips only over a
label's words, tips that say what each thing is, Window merged into Preview, inline hotkey, *Preview all pictures*,
convert ticks per format → v0.504.0; (3) wheel zoom step retired, the picked convert format greyed out → v0.505.0;
(4) privacy → v0.506.0, all in `docs/PRIVACY.md`: one storage gate (`hzSet`/`hzGet`/`hzDel`), timed privacy mode with
a quiet 30 s end note, Privacy tab, stored-data window, Forget recent, Run-switch dialogs, abandoned downloads dropped,
request log off by default. Tested on the test page only. Last question to the user: add a small "logging is on"
badge while an address-holding log (request log, judged-wrong log) is on? — superseded by the privacy redesign, built
v0.507.0–v0.509.0 (PRIVACY.md; TEST-PLAN 9b.5b passed in Chrome incl. tab memory; not run: the activity note,
the manager menu item itself). LibreWolf private windows: privacy mode shows locked on (user checked, 2026-12-01). A stray empty file from a
mistaken command, `C:\Users\VitaKaninen\AppData\Local\splice.py`, is outside the project; the user was given a
command to recycle it.

**Handoff (fourth session of 2026-12-01, v0.507.0–v0.510.0, privacy redesign):** the user asked for (1) privacy mode
that reads stored data but keeps new data only for the tab → v0.507.0 (`GM_saveTab`); (2) "until I turn it off" for
always-on users, a manager-menu item with a popup, an opt-in reminder colour → v0.507.0; (3) every log off while private
(the activity log had kept recording under a greyed box), an activity-window note → v0.507.0/v0.508.0; (4) every blue
accent mauve under the reminder → v0.509.0/v0.510.0; (5) a thorough live test that nothing is kept → done in Chrome,
method and results in PRIVACY.md "Proving nothing is kept". The five site-`sessionStorage` entries → tab storage while private: user said yes, built v0.511.0. Chrome was left with
privacy off; the user resets the settings. Not checked: the widget's absence on pmatehunter single-gallery pages with
privacy off (thought to be `twGalleryPage`, normal), the manager menu item itself, the activity note, timed expiry.

**Handoff (fifth session of 2026-12-01, v0.511.0):** (1) privacy mode keeps our site-`sessionStorage` keys in tab
storage (PRIVACY.md) — tests pass, **not run live** (needs the installed script at ≥ v0.511.0; check with the
stored-snapshot method plus `Object.keys(sessionStorage)` on the site); (2) Commons cat "low res on hover" — not
reproduced in Chrome (hovers reach the 4–5k px originals), but the widget's ▶ start showed a one-guess preload (the
250px srcset entry) with no full search after; fixed (`cutPre` in `tourFromStart`). Open: each Commons hover also
probes two non-pictures 4× each — the `File:` page link (`looksLikeImage` passes `/wiki/File:X.jpg`) and a
`thumb.wikimedia.org` URL with `/thumb` dropped but the `250px-` segment kept (some rule other than MediaWiki's;
finding it with an `upgradeRules` call in node was denied by the classifier, not retried). If the user still sees
low res, ask: hover or ▶, and which browser.

## Waiting on the user (ask only if they bring it up)

- Colour as a hover-pattern key (GALLERY.md "Hover patterns"): needs each thumbnail fetched again as bytes; offered
  2026-11-28, not answered.

- L8 takes as many of the fetched page's pictures as this page shows in its first 2 screens (v0.459.0) — right number?
- L24: a clip cell already shows the site's still, so L24 for clips is only the label (PRELOAD.md "Built (v0.449.0)").
- Flickr album lists: covers are background `div`s with text on them, refused by `backgroundGate`; a look-through
  was tried and reverted (gained nothing). User's call whether to pursue.
- D (from 2026-11-13): one slideshow scope whatever the start (`S25`, `E60`); same frame rules pinned or touring
  (`E21` vs `growBox`). Waits on a yes.

## Not live-tested (TEST-PLAN ids; run on a real site when the area is touched)

- v0.464.0: 4.8 (L17a on Endless arrival), 4.9 (L26 learned places; checked: unit tests, Settings row on the test
  page), 4.10 (anonymised export; checked against the 2026-11-28 export file in node).

- 7.12d–l: activity checklist, hover-cuts-only-what-it-must, cheap count, full clips, shade corners, leaving a hover
  keeps its download, L10 order, L8 singles, M10 (G: next gallery before page 2).
- ⤓ pause/resume on a hover (Chrome's `prompt()` trap, TESTING.md); a real red failure corner; the page-step
  thumbnail cut; L13's step-past jump; badge learning on eporner; Dark Reader's pinned blue after a manager update.
- Next-page finding: TEST-PLAN 4.7 passed live in Chrome 2026-11-27 (eporner `/cat/all/7/`, bottom → M5 fetched only
  `/cat/all/8/`; installed version not read). FS/OLINT on a live site not yet run. v0.462.0's Export all real save
  dialog under Tampermonkey not yet run.
- LibreWolf in general (frames never load there; the user's main browser).
- Real middle press before the preview (`E79`, synthetic only); a middle press on a results-page door never saves
  (`active` is null) — known gap.

## Shelved (do not propose unless asked)

- Keep pictures on disk across reloads: cause was LibreWolf's disabled disk cache, fixed in about:config; user wants no
  per-browser script change. Measured if revived: eporner original ≈ 2.8 MB, thumbnail ≈ 27 KB; 2 back + 2 ahead at
  1920×970 ≈ 1.2 GB; GM_xhr costs a fixed ~120–135 ms per request over `<img>`.
- Newcomer aids (first-use hints, gesture sheet, basic/advanced settings split): script is unfinished, one user.
