# NEXT — open work only

Start line: **"Read docs/NEXT.md and continue."** History is in git (`git log`), not here. Keep this file to what is
still open; delete an item the moment it is done or answered. Update it as you go (each decision + why, what was
ruled out + why, before long work), not only at a handoff. When a new handoff lands, fold the previous ones into
the sections below (open items only) instead of keeping them as history.

## Next task

- **2026-12-31: `../Nexus-Check` is not in Projects** (searched 3 levels), so `node shared/sync-shared.js --check` prints
  `missing` and exits 1; every copy that exists matches, the other suites pass at v0.595.0. Asked the user whether they
  removed it on purpose. If yes: drop its target from `shared/sync-shared.js` and its name from `docs/REQUEST-LOG.md`.
- **Handoff 2026-12-31 #2 (session hit 339k; built v0.594.0-v0.595.0, committed and pushed; nothing half-done).** Asked: (1) continue
  from this file -> late chips, v0.594.0; (2) the ad blocker fix (`noDefault`, `E86`) in the other three scripts -> Open Links in New Tab
  1.50.0, Forum Stumbler 0.94.0 (gist too), RNFP 6.23.0, pushed; not run under an ad blocker; (3) does "Fullscreen gallery browse" need
  work -> no, fixed in v0.593.0 unless it recurs; (4) screen-size pictures, full size on a zoom -> v0.595.0. The user confirmed both X
  buttons work on efukt.com. **Last asked:** no question; told the user the limits of v0.595.0 (entry below) and to try it. No reply yet.
- **2026-12-31, v0.595.0 (user's idea: screen-size pictures).** Built both halves, VIEWER.md "Screen size" (`E87`). Checked in the pane (Chromium)
  on `big-pictures.html` and `door-skip.html?big`; not on a real site, Firefox / LibreWolf or the laptop. My picks, told to the user: copies
  8 ahead / 3 behind, no setting. Not built: the site's other sizes beyond srcset (a page's "1920 px / original" links, URL patterns).
  **Next:** the user's word (TEST-PLAN 9b.1s). The v0.593.0 thumbnail bug: nothing to do unless it recurs (then an export before a reload).
- **2026-12-31, v0.594.0 (chips late on returning to a results page, open since v0.575.0).** Cause: every landing picture restarted
  the 250 ms chip timer (GALLERY.md, `galMarkLand`). Reproduced and fixed on `door-counted.html?late`: chip 3–109 ms after its picture,
  was up to 1.3 s. Not checked on a real site or the laptop. **Next:** the user's word (TEST-PLAN 9b.1y).
- **Handoff 2026-12-31 (session hit 334k; built v0.593.0, committed and pushed; nothing half-done).** Asked: in a fullscreen
  gallery browse, after skipping 20–30 ahead, why every third picture stays a thumbnail with the ring turning (→ ← shows it),
  and why waiting does not load the whole gallery, ahead first, then behind. Done: the entry below.
- **2026-12-31, v0.593.0.** Four causes fixed, GALLERY.md "Loading ahead" ("A slow picture's stand-in", "A skip stops…", "Memory keep") and TOUR.md
  "The files can go". Old bug reproduced and fix checked on `door-skip.html` in the pane; not on the user's site. The 5-minute
  drop only by unit test. Seen, not fixed: the picture that lands on screen is still downloaded a second time for the window's own
  `<img>` where the site refuses bytes (shown at once regardless). **Next:** the user's word; if it recurs, an export (`step` without `full`).
- **2026-12-30, v0.589.0.** User's rule: originals at once = as many as all arrive within 15 s, else one at a time (GALLERY.md
  "How many at once"); the small-picture check no longer downloads 3 whole originals first. Checked on `door-slow.html`,
  slow and fast line; not on the laptop, and the page browse's share (`plWorkers`) not run.
- **Handoff 2026-12-30 (session hit 336k; built v0.588.0, committed and pushed; nothing half-done).** Asked: (1) why originals
  never load and the next key does nothing on the Windows 7 laptop, then a lock-up; (2) mid-task: more logging (press to
  screen, anything useful; privacy no concern), and why the clicked picture and its widget open in the wrong place and
  will not hide. Done: the entry below. Tested only in the built-in browser on `door-slow.html` (loading, on-screen upgrade,
  `step` / `freeze` / `corner` lines); not tested: Firefox, the laptop, the hide fix, presses queued by a freeze.
  **Last asked:** no question; told the user to update the laptop, export right after it misbehaves and before a reload,
  and to try Galleries memory at 256 MB if it still locks up. No reply yet.
- **2026-12-30, v0.588.0 (Windows 7 laptop: originals never upgrade, → does nothing, freezes, clicked picture misplaced, will
  not hide).** Found from three exports and reproduced on `door-slow.html`: downloads cut at 30 s while arriving, then given up
  on after 4 (RESOLVER.md E52 step 5, GALLERY.md "How many at once"). By reading, not reproduced: presses queued by a frozen
  page were dropped as too soon (now timed by when they were pressed); the widgets stayed up when the wait ended over
  them and the pointer left slowly (`fsWake`). A slow picture shows its thumbnail after 600 ms (`SWAP_SLOW_MS`); one stepped
  past drops its decode. **Not proven: the lock-up.** Suspects: decoding 14 MB files, or 1 GB of kept pictures on that
  machine. **Next:** the user's next export; read `step`, `freeze`, `corner`, `hide` (PREDICT.md "Timing").
- **2026-12-26, pornpics: galleries failed, then worked again by themselves (user, after v0.587.0); cause unknown.** v0.587.0 did
  not target it; symptom never described. Claude is refused that site in every tool (do not route around). If it recurs, ask
  for the `hover-zoom:gallery-state` line BEFORE a reload (a reload clears the traces), what goes wrong, and view-source
  copies in `saved-pages/` (git-ignored; never commit). Not the per-site switch: ticks were drawn, so galleries were on.
  Suspects, none proven: `galKindDone` is keyed by `domChain` without the link's kind (`doorChainOf` has it), so categories
  and galleries in one grid share one verdict; `galLeafAt` finding a category's thumbnail bigger in a gallery page.
- **2026-12-26, v0.587.0.** Ticks only where a chip is; stored ticks on non-galleries drop themselves (GALLERY.md "Ticks only
  where a chip is"). Checked on `door-cats.html` in the pane; not on a real site (TEST-PLAN 2.0b).
- **Handoff 2026-12-26 (session hit 302k; built v0.585.0–v0.586.0, both committed and pushed; nothing half-done).** Asked:
  (1) full sizes not loading ahead on two sites → v0.585.0; (2) why chips and counts are forgotten between visits → they were
  kept per tab; (3) keep them for good, spot-check once all else is done, recheck all if one changed (old counts stay until
  replaced), check on middle-click open too → v0.586.0. Both entries below. **Last asked:** whether to store them
  permanently; answered yes, built. No open question. My own picks, told to the user, no reply yet: 10 min before a
  count is checked again, 3 random checks a page load. **Next:** the user's report from real sites.
- **2026-12-26, v0.586.0.** Gallery answers + counts kept across tabs, spot-checked last, all rechecked on a change, checked on open
  (GALLERY.md "Remembered counts"). Checked in the pane on `door-counted.html`: instant counts, 3 spot checks when static, all 12
  when changed, open + close, privacy mode stores nothing. Not checked: a real site; Forget only by unit test.
- **2026-12-26, v0.585.0.** User's export (0.584.0): in a browse, full sizes stopped loading ahead (one site after a few
  pages of a long gallery; another only on arrival, thumbnail first). Cause found and fixed: a server stall left the
  thumbnail as the final answer, in galleries and in the page browse (GALLERY.md "Loading ahead", TOUR.md §6). Reproduced
  old / fixed new on `door-flaky.html` and `page-flaky.html`. Inferred, not proven, for the user's sites: the log had no field
  for it (now `pre` 3 / 4, PREDICT.md), and the long-gallery site could not be picked out (its galleries logged `pre` 1).
  Ruled out: the memory cap (it stopped only pictures behind the user). **Next:** if it recurs, export right away on that
  page — the activity section covers only the page it is exported from — and look for `did not answer`.
- **Handoff 2026-12-17 (session hit 301k; built v0.582.0–v0.583.0).** Asked: Windows 7 laptop (Firefox ESR 115.47,
  slow, often `halt froze`) — in a fullscreen Endless slideshow the hidden corner picture goes wrong after a gallery
  switch (won't show on hover, wrong place / half off-screen / wrong shape when the preview closes), the slideshow
  stalls with the ring spinning, nothing preloaded. Done: v0.582.0 `corner picture:` debug lines (`flyNote`); the user's
  log showed no fly-back and no ghost, but the box kept the old shape across a switch. Their export showed ~3,200
  originals runs in 8 min. v0.583.0 (GALLERY.md "Loading ahead" and "An Endless switch is not a close"): the switch box
  takes the new shape; `galHqAll` keeps a live run doing the same work; skips what keep trim drops on arrival
  (`keepPastBehind`, real size in `keepRoomFor`); debug sums remaining restarts with callers. Checked on door-long only
  (Chromium, hidden pane), not on the laptop. The user's next export (0.583.0): corner picture much better; slideshow
  stalls were exactly pace + 60 s on originals loaded earlier then dropped by the keep (cause of those AHEAD drops not
  found). v0.584.0 (TOUR.md §20): `playFetch` loads a missing next original at once, the picture on screen leads
  `galHqSlide` (Endless landing's first picture), `playAwake` keeps the screen on while playing (wake lock, else a 1 px
  canvas video — unverified on Firefox 115), `fsShowNow` brings widgets back at once on leaving fullscreen.
  **Last asked:** update the laptop to 0.584.0, say whether the screen stays on, and with debug send any
  `memory keep: dropped a picture AHEAD` and `gallery originals: restarted mid-way` lines — not yet answered. Offered,
  not answered: the corner picture shows briefly in its windowed place when a slideshow enters fullscreen. Earlier this session: explained the 60 s `PLAY_WAIT_MAX_MS` stall and that saved widget /
  gallery-picture places do not self-correct (re-place via "Move and size the gallery picture…").

- **Handoff 2026-12-11 #2 (session hit 318k; built v0.570.0–v0.575.0).** Asked and done: gallery rows (placeholders only
  in the picture's move mode v0.571; short pages grow, the gallery picture stays on the window's grid v0.572; even
  page spread at the tallest rows that keep the page count v0.573; a row the picture cuts slides to clear it only if it
  then holds more v0.574; a whole gallery's ≥75 %-full last row spreads to the margins v0.575). All but v0.575's spread
  checked live on girlstop. Late chips on coming back: v0.594.0, first entry.
  v0.576.0 (right-click a chip: clear this site's ✓/⤓ marks) checked on the fixture, not yet on a live site (TEST-PLAN 2.0a).
  Not live-tested: v0.575.0's last-row spread; the one-page-gallery growth (no short gallery on girlstop's front page).

- **Handoff 2026-12-11 (side session hit 323k; built v0.567.0–v0.569.0).** Asked (via the parent session): fix six
  gallery/widget/fullscreen/slideshow bugs on girlstop. Done and live-checked in Chrome, the fullscreen ones by the user in
  real fullscreen: placeholder rows on short pages (rows never grow), no moving the gallery picture in fullscreen and it
  snaps to whole rows (`galFsBox`), page/gallery step keeps the gallery fullscreen (`galKeepScreen`), slideshow crosses a
  gallery's end at once, Endless switch swaps the corner picture in place (`galFlyGone`), close border round the `<img>`
  and dropped/hidden under a gallery (v0.568.0). Not fixed: a plain page's fullscreen browse still leaves fullscreen on a
  page step. Last asked the user: reproduce the stuck slideshow (Open bugs, first item) with v0.569.0's debug line on —
  not yet answered. The user's other unexplained symptoms were not re-checked.
- **Handoff 2026-12-09 (session hit 307k; built v0.560.0–v0.564.0; last question to the user: none open).** Not
  live-tested by the user unless noted: TEST-PLAN 9b.5i (Downloads, rewritten v0.564.0), 9b.5j (move mode), 9b.5l
  (close delay).
  - Close delay (`E85`): the user confirmed it works in galleries. v0.566.0: fixed at 250 ms, no setting, and no
    delay where the pointer heads away (edges, widget, past the grid, gallery picture/strip) — not yet tried by the user (TEST-PLAN 9b.5l).
  - Defaults changed to the user's own settings (v0.561.0).
  - Downloads manager redesign (v0.562.0), then v0.564.0 after the user tried it on eporner: **all three ticks apply to
    the open gallery's page, never the current page** (the old current-page scroll and download are deleted);
    window wholly on screen, corner resize, scrolls under a gallery, page copy in the right-click menu. The user has
    not yet tried v0.564.0 or v0.565.0 (list keeps its scroll). Gallery-side checks (wheel in the list, the
    "Everything else on its page" items) are untested — test them live in Chrome: left-click a card's ▦ chip opens
    the gallery (a scripted middle press does not).
  - Dropped by the user: open downloads folder / show on disk. Still unverified: the gallery-blink cover fix
    (VIEWER.md) and the Dark Reader guard against a real Dark Reader.
- **Handoff 2026-12-09 (session hit 363k; user's batch, built v0.550.0–v0.556.0; last question to the user: none open):** focus rules gone (E82), timing box +
  250 ms row fade, gallery picture's ☐ Fullscreen / line icons / short self-hiding tips (`wTip`), closed gallery's card
  border, wheel zooms over previews and flips only over widgets, page widget move mode (`moveStart('tw')`, TOUR.md
  "Move mode"). **Still to build, in this order:**
  1. (done v0.556.0: gallery picture move mode.)
  2. (done v0.558.0: Downloads manager, GALLERY.md "Downloads manager"; not live-tested: TEST-PLAN 9b.5h.) v0.559.0 (start memory forgets, Fullscreen box moved, menu trimmed): not live-tested, TEST-PLAN 9b.1n — open the gallery in Chrome by left-clicking the ▦ chip.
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

- **Slideshow spins on the next picture and never steps** (user 2026-12-11, v0.568.0, girlstop, real fullscreen): after
  visiting the first gallery a few times, ▶'s ring spun at every due step in every gallery and page until the gallery was
  closed and reopened; manual steps worked. The log showed only gaps (no step 9:10:23–9:11:00, 9:11:44–9:11:55) and no
  "memory full". v0.569.0 logs `slideshow: waiting for the next original {tried, hit, busy, fail, run}` once per picture —
  ask the user for that line (v0.570.0 adds `look`, `ahG`, `pv`; the user could not reproduce it 2026-12-11, debug was off in
  that tab). Third suspect: a `galLook` left set over a live gallery — `galHqAhead` then starts no run and `keepPlaces`
  loses `now`. Suspects: an item left `hqBusy` (a cut load whose promise never settled) or `hqTried` with
  `hit` cleared by `galResolve`'s failed re-probe — both make `galHqAll` skip it forever, and `playReady` waits for it.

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
  reproduced. Suspects: handles stacked under the picture (the stale `galGridM` suspect is gone: removed v0.572.0). v0.528.0 logs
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
