# Prediction log (v0.435.0, user 2026-11-26; v0.436.0 timings, queue, export)

Purpose: compare what the user does in galleries with what loading ahead (GALLERY.md "Loading ahead") had
ready, so the guesses are tuned from evidence. **It is not learning**: nothing in it changes behaviour. Behaviour
learning is a separate feature, L26 (GALLERY.md "Hover patterns"), which the user asked for 2026-11-28 after first
rejecting it (shared computer; behaviour differs by site) — per site and a rolling 20 galleries answer both.
**User's rule (2026-11-28): log everything except where in a gallery a picture sits** — positions go to the
learning (L26), not the log (they hunt specific shots; gallery content is random). Most logging comes out if the
script is published.

**Anonymous by rule (user):** no hostnames, URLs, titles or picture addresses — ever. A site is `s` + FNV-1a
of (random salt + host), the salt stored with the log; a gallery is its door's number on its page
(`galDoorList` order, 1-based, 0 = not on the page); pictures are numbers. Adding a field: keep it this way.

- Setting `predictLog` (default on, Settings → Diagnostics, Copy / Show / Clear). GM key `hoverZoomPredict`
  `{salt, ev, cut}`, one log for all sites and tabs, last `PRED_MAX` 8000 events. Written every 3 s and on
  `pagehide` (`predFlush` re-reads first, so tabs append, not overwrite). Top frame only.
- **Export** (how the log reaches Claude): manager menu → *Export all collected data*, or the row's Export
  (SETTINGS.md "Collected data"). Export all writes the page's `sum` first. `cut` is no longer read.
  A userscript cannot pick the folder: the save dialog does, and the browser reopens it where it was last. The
  user posts the file into the chat. `cut` shifts down when `PRED_MAX` trims the front.
- Events (`pg` = page-load id, `t` = seconds since its first event):
  `page` {v, at: local time to the minute (v0.464.0, to line up with the request log), tab, site, per, cfg {la: Load all, en: Endless, mb: gallery memory MB}, doors, n: pictures per door
  or null} once per page load · `open` {g, sw: 1 = the queue switched to it, ls: 1 = its list was read before the switch (sw only), land, th, q} · `look` {g, th} ·
  `page` {g, dir, p: page stepped to, th, q} · `more` {g, p, q}: a step past the list read so far (waits on
  `galTourMore`) · `ready` {g, p, ms, first, n}: that page's thumbnails all in, ms from the press; `cut: 1` +
  `th` when the user moved on first · `mode` {m: P|G} · `gstep` {dir, q} · `pv` / `slide` {g, i, ms: from the pointer resting (after `hoverDelay`) to the preview shown, v0.465.0, pre, pat: 1 = a learned L26 place, q} · `miss` {g, i, why: left (pointer went before it showed) | none (no full size), ms, q} (v0.465.0) (`pv` = a preview shown, v0.443.0; before that every cell the pointer crossed) · `save` {g, i, p: its page, on: the page on screen} (a middle-press save of a gallery picture) ·
  `set` {k: endless|last|loadall, v} · `list` {g, from, n, ms, end}: a frame read of the open or a queued gallery
  ended · `halt` {why: limited|memory|froze, g, or} (memory: once per gallery, v0.464.0) · `close` {g, p} · `gsum` {g, n, th, or, dr}: a gallery left
  (closed or the queue moved on) · `sum` {why: leave|export, g: [{gs, th, or, dr}]}: the page, galleries with
  equal totals grouped (`gs` = their numbers).
- `th` = [thumbnails of that page already loaded, of the page's size] (`galPer`; before a gallery is open,
  `galPer(null)` is a window-based guess, so `open`'s `of` can differ from `ready`'s `n`). `pre` = 1 original
  loaded ahead (`hqTried && hit`), 2 = in flight (`hqBusy`), 0 = not started, 3 = only the thumbnail found, 4 = the server did not answer, asked again later (3 and 4 since v0.585.0; both were 0). `q` = the paced gates
  (`ahPics`, `ahPages` as `p.`) per tag `[waiting, in flight]` (`ahGate`'s `on` counts), `vis` = the open
  gallery's own thumbnails loading (ungated). `or` = originals ever loaded ahead (`predOr`, set beside
  `hqTried`; survives the memory keep, which clears `hqTried`), `dr` = those since dropped.
- `ready` hooks: `predWatch` from `galFlip`, `galMiddle`, the read-on step; `predCheck` from `galThumbSettled`
  and `galShow`. A repeat watch of the same page keeps the first press's time.
- **Timing** (v0.588.0, user: add logging to catch these things, privacy no concern; still no addresses). `step` {dir, by,
  gap: ms since the last press, lag: ms before the page heard of the press, did: stepped | dropped… | at the end | held
  at the end, took: ms in the handler, i, busy: loads in flight; when stepped: first: ms to anything new on screen,
  dec: ms to load + decode it (seconds with `pre` 1 = the browser had dropped the file, or a slow decode), full: ms to
  the original, mp, cp: 1 = drawn from a screen-size copy (VIEWER.md "Screen size"; dec 0 = it was ready), end: full | next step | closed | still waiting at the export, stay}, written when it ends. `freeze` {ms
  the page stood still (over 400, a gallery or browse open, tab in view), step: ms since the last press, busy, held /
  keep: MB in memory, mp}. `corner`: every `flyNote`, debug on or off (box = where it should be, flies = where it is),
  also 0.5–40 s after an opening. `hide` {ok, why not}: each attempt to fade the fullscreen widgets.
- Reading it: per `open`/`page`, `ready.ms` is the wait the user saw; `q` at the press says what was ahead of it.
  `pre` per `pv`; `gsum`/`sum` for traffic the user never reached. A `q` taken at a press shows 0 in flight often
  because the press itself just cut them — not a stall.

## Findings, export 2026-11-28 (v0.448–v0.463, one site, Load all + Endless on, 2245 events)

- Thumbnail waits: page steps 221, median 33 ms (217 ready at press). Endless arrivals 155, median 617 ms, 63 > 1 s,
  179 s total = 76 % of all thumbnail waiting. Arrival with the next gallery's p1 already in: median 50 ms; with none
  in (74 of 155): median 1.7 s. Next gallery = this + 1 in 144/155, so the guess is right, it is just not loaded.
- Cause: L17 (`gal`) is waiting in 791/794 logged `q`s, in flight in 206; behind `galp` (L23) by the M7 order, and
  M11 = M6 puts it after L14 (the whole gallery's originals). Median stay before Endless moves on: 16 s.
- Hovers: 14 % `pre=0`; first hover on a gallery page 44/96 miss vs 45/538 later; `galp` in flight in 85/89 misses;
  first hover median 7.1 s after landing. `pv` has no wait time, so the miss cost is unmeasured.
- 130/219 gallery visits had no hover; 9094 originals loaded ahead, 592 distinct pictures hovered.
- M9 (a step back is temporary): 10 back steps → 6 forward, 3 back, 1 open. Supports it; small n.
- Proposed to the user (not built): L17's first gallery p1 ahead of L23/L14 under Endless (as `galL17First` in M10);
  add the hover's wait to `pv`.
- Built v0.464.0 from the gaps below: `at`, `ls`, `pat`, the halt once, request-log `origs` pace names its tags (`galp 12 galo 40`).
  Built v0.465.0: hover wait (`pv.ms`, `miss`). Not built: position on the page (the user's rule above), `q` before
  cuts (not confirmed wrong).
## Findings, exports 2026-12-01 (one site, 5 page loads: 2 on v0.469.0, 2 on v0.470.0, 1 header lost; Endless + Load all)

- Export 2026-12-26 (v0.584.0): on one site 163 of 468 browse steps had `pre` 0, 48 of them with an idle queue while
  `gsum.or` said every original was tried and none dropped — answered with the thumbnail only (fixed v0.585.0). Other
  sites ~0. Next export: `pre` 4 confirms server stalls there, `pre` 3 = the site rule finds nothing bigger.
- The log keeps page loads across versions: check each `pg`'s `v` before comparing. The v0.469.0 loads hold the
  `gal` waiter leak fixed in v0.470.0 (`q.gal` waiting grew to ~2,400); v0.470.0 loads stay under ~170.
- Page steps 306, median 17 ms; Endless arrivals 161, median 850 ms, 77 % of all waiting. Arrival with 0 thumbs
  ahead 118/161 (median 975 ms); with some ahead median 67 ms.
- Cause, fixed v0.472.0: L17's job for the **next** gallery ended "stopped" within ~100 ms every time and was never
  queued again; only "2 galleries ahead" loaded (second export: 3–5 ahead fully loaded, the next one 0/85). Two
  walks started in one tick and the second skipped the next gallery on the first's `g.warm` mark (GALLERY.md
  "Gallery, endless"). Reproduced on `door-whole.html` with v0.471.0 (next gallery's job stopped in 4 ms), gone
  with v0.472.0. Measure arrivals again from a v0.472.0 export.
- Browse (106 steps, 105 with the original already in): every step restarted the L17 walk — 109 L17 jobs
  started and stopped in 106 s. v0.472.0 keeps the running walk when nothing it depends on changed (not yet
  measured live).
- Log artifact: a page press that becomes an Endless switch logs `page` p+1 of the old gallery, then a `ready`
  with `cut: 1` whose `ms` is the time to the *next* press (4–6 s). Exclude `cut` rows from wait statistics.

- Log gaps hit in this analysis: `pv` has no wait ms; `i` is gallery-wide and page sizes
  vary, so position on the page cannot be derived (add `pi`); `q` at a press is read after its cuts (read it before);
  `open` sw:1 gives no L17 state for that gallery (none / list read / thumbs n); request-log `origs` rows carry no
  tag, so bytes per line (L23 vs L17) are unknown; no wall-clock on `page`, so it cannot be joined to the request
  log; the memory `halt` repeats on every hover (log once per gallery).
