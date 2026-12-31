# Testing notes and the debug log

What each test-page case is for, the `debug` setting, and the long list of Browser-pane behaviours that will otherwise waste a session. The commands themselves are in [`../CLAUDE.md`](../CLAUDE.md).

## Perf recorder (v0.177.0)

For "the page lags / CPU is high": `document.dispatchEvent(new CustomEvent('hover-zoom:perf', {detail: true}))`
starts, `{detail: false}` stops and prints, `{detail: 'report'}` prints without stopping. The report is also
dispatched as `hover-zoom:perf-report` (`detail` = the text) — some sites (Daily Mail, Imgur) swallow
the console, so a harness listens for that instead. Output is totals
only — no URLs, no page function names — so the user can paste it from a private site.

- **Our side:** `setTimeout`/`setInterval`/`MutationObserver`/`ResizeObserver` are shadowed at the top of
  the IIFE with `perfWrap`, so every timer and observer callback is timed by function name (anonymous
  ones by their first 60 chars of source). Hot listeners (mousemove/over/out, the wheels, the scrolls)
  are wrapped where registered. A new high-frequency listener should be registered through `perfWrap`.
  `perfWrap` returns the same wrapper per function, so add/remove still pair.
- **Inside them:** `perfHot()` rebinds ~45 top-level function declarations (the scan, the gates, the
  tour's steps) to timed wrappers while recording and restores them on stop — declarations are
  assignable bindings, so every internal call goes through the wrapper. Times are inclusive. Add a
  function there to see it; a function captured as a value before recording starts is not counted.
- **Firefox rounds `performance.now()`** (16.7 ms steps with resistFingerprinting — the user's
  browser, 2026-09-27); the report prints the measured step. Per-call max is meaningless then;
  totals over many calls still hold.
- **Measured on the test page (v0.178.0): a browse step runs `tourEntriesNow` ~4 times**
  (19 for 5 steps) — each a full `tourPics` pass through `refusal()` per picture.
  User's site, Firefox, v0.177.0: `twWheel` 81 calls / 18.3 s, `pgTick`/`twLoadSync`/`twWarmFirst`
  ~250 ms per call — the scan is what costs there; idle with a browse open was 0.0 ms of ours.
  Fixed by `postEnd` memo (v0.179.0). Google Images in Chrome, v0.179.0: `twLoadSync` 36 full scans in
  20 steps for a debug-only label (now returns early without `debug`, v0.180.0); `blockMatch` 40k
  calls compiling a RegExp per entry per call (now compiled once per list, answers memoised per URL).
  Chrome's `long-animation-frame` scripts come back with no `sourceURL` for Tampermonkey userscripts
  (all "unattributed"), so the bucket split does not separate us from other userscripts there.
- **Chrome sweep, 2026-09-27, v0.184.0** — fast wheel (ticks 16 ms apart) through the browse, blocking
  time summed over the ticks: Google Images 464 pics ~1 s/90 ticks (was 5.8 s at v0.180.0); Daily Mail
  home 435 pics 255 ms/60; Imgur 213 ms/40 (was 486; its feed recycles elements, so the memos miss);
  Bing 6 ms a step; Wikipedia list 4 ms; Guardian gallery ~1 ms. Page scrolling costs us <1% everywhere
  (`twRecount` ~0.15 ms an event); Flickr's own scripts blocked ~1 s during the same scroll. Commons (120 px
  thumbs) and Lemmy list pages show no widget — under the 128 px `tourMinDisplayed` floor, by design.
  Harness: dispatch `WheelEvent`s at the widget's count from `javascript_tool`; listen for
  `hover-zoom:perf-report`. Screenshots of Claude's own tabs (pane, Claude in Chrome) are allowed since 2026-11-26.
- **Everyone's side:** a `long-animation-frame` observer (Chrome/Edge 123+; the Browser pane lacks it)
  buckets script time in frames >50 ms by source — Hover Zoom (matched against our own stack URL),
  other extension (Tampermonkey's `name=`), page, unattributed — with forced-layout time per bucket.
  Unverified: what `sourceURL` Tampermonkey's userscripts report there; if everything lands in
  "unattributed", the bucket split is unusable and only the timer table counts.
- **What neither sees:** compositing/paint with no script behind it (a looping clip, an animated GIF,
  `.vctl`'s `backdrop-filter` over a moving page). Idle CPU with a near-empty timer table is that.

## Diagnostics — the `debug` setting (v0.13.0)

Off by default and silent when off. It exists for the one class of bug that cannot be reasoned
about from the source: **"it behaves differently in my browser than in yours."** Every gate in
this script is a DOM read, so only the DOM in front of the user can say which one fired.

- `dbg('loaded', …)` at boot prints the **installed version**, via `GM_info.script.version` so it
  cannot drift from the header. The settings panel shows the same string in its heading. For a
  "works in Chrome, not in Firefox" report, *is the installed copy even current* is the first
  question and this is how it gets answered without opening the manager.
- **`document.dispatchEvent(new CustomEvent('hover-zoom:debug', {detail: true}))` turns the log
  on for this page only** (v0.105.0) — from the console, or from a browser tool's JS. Never stored,
  gone on reload, and a page that fires it gains nothing but its own console noise. Reports print
  as one JSON string in this mode, because a tool reading the console sees `Object` otherwise.
  The manager's copy cannot be reached any other way from a page.
- `hoverReport()` prints one line per hover: what was under the pointer, `playerGate` and
  `videoLinkGate` (the two halves of the old `videoGate`, reported separately since v0.59.0
  because they answer to different settings), whether an `<a href>` ancestor was findable **at
  all**, how many laid-out `<video>` elements the page has, and `retargetedFromShadowRoot` — the
  listener only ever sees a shadow host, so this says whether the real target was inside one (and
  therefore never eligible).
- `playerSurfaceReason()` and `videoLinkReason()` return a *string* rather than a boolean for
  exactly this. Keep it that way; a boolean cannot be reported.
- **`videosOnPage` names every `<video>`'s length and, for anything refused, which `gifLike()`
  clause refused it** — `clip, 2s` or `player — it has controls` / `… it runs 214s, over the 60s
  clip limit`. `GIF_MAX_SECS` is a guess about real sites and this is the only way to check it
  against one without adding logging first: hover with `debug` on and read the lengths back.

Two lessons from reading the first real report back (2026-09-03, v0.14.0 fixed both):

- **Every path that paints a preview must log**, and every path that rejects one as well.
  `resolve()`'s `showEvenIfNotLarger` fallback (deleted in v0.43.0) called `onHit` with no
  `dbg('hit', …)`, so a hover that *did* show something produced no `hit` line at all. A log with
  a silent success path is worse than no log: it reads as positive evidence that nothing was
  shown. The boot line prints `minRatio` and `minDisplayed`, because "no hit line" means nothing
  without them — and v0.43.0 gave the main loop's `bigEnough()` rejection its own `dbg` for the
  same reason, since `minRatio` below 1 is now the diagnostic for "why does this not preview".
- **Print positions, not just sizes.** The first `hoverReport` logged `1903×798` for the page's
  video and left the actual question unanswerable — gate 0 tests the element's centre against the
  video's *rectangle*, so a video of exactly the right size sitting somewhere else looks identical
  in the log to one directly under the pointer. Each video now prints `x,y w×h` plus its own
  verdict (`[CONTAINS the pointer target]` / `[does not contain it]` / `[too small, skipped]`), so
  the gate's decision is readable rather than inferred. General rule: **log the operands of the
  comparison, not a summary of one of them.**

**`closestAcross()` — `closest()` does not cross a shadow boundary.** Neither does
`parentElement`. A site that builds its cards from custom elements can put the `<img>` inside a
shadow root and the `<a>` that wraps it outside, and the video-**link** gate then sees no link at
all and cannot fire. The composed walk (ordinary `closest()`, then hop to `getRootNode().host` and
continue) is what the gate uses now. This is a real gap regardless of which browser exposed it;
`collectCandidates` still uses plain `closest()` and is a candidate for the same treatment if an
ancestor-link candidate ever comes back missing on a shadow-DOM site.

- **Cases 39–41 are the banner gate** (v0.38.0), and all three must start within `BANNER_TOP`
  (300 px) of the document top or they test nothing — 41 is a row of two bands that must both
  preview, 39 is the banner with four decoys beside it that must not, 40 is a one-column gallery
  that must. The vertical budget is part of the fixture: measured at 1265 px they sit at 87, 172
  and 263 px down. Re-measure with the probe in [`banner-test-sites.md`](../banner-test-sites.md)
  after editing that block, and note the shape half of the gate is asserted offline in
  `test-resolver.js` against ~40 real pages, so a threshold change fails there by site name.
- **Cases 29–35 are the v0.21.0 gates**, and 30/31 are the ones that fail loudly if the cover
  walk is loosened: 30 puts two pictures under one cover (must show nothing), 31 puts text over a
  background (must not reach through to it). 35 lives **outside** the `.grid`, because the whole
  point of it is spanning the window — inside a `.case` box its padding put it at 98.26 % of the
  viewport, passing the 98 % test by 0.3 % and proving nothing.
- **The test page has no `GM_xmlhttpRequest` stand-in**, so `diagnose()` answers `unknown` and a 404
  is never classified — rule-health failures (RESOLVER.md "Rule health") never count there. Define a
  fetch-backed `window.GM_xmlhttpRequest` from the console after load; it is looked up at call time.
- **To test a real site's card shape without installing anything, rebuild it in the test page.**
  The Browser pane blocks `http://localhost` requests from an `https` origin
  (`ERR_BLOCKED_BY_CLIENT`), so the script cannot be injected into a live site from here.
  Constructing the site's markup with its real cross-origin URLs inside `test-page.html` at
  runtime exercises the entire pipeline — cover walk, `UPGRADES`, the video probe — against the
  actual files. That is how gifwow was verified.
- **`test-pages/recycling-feed.html` is Imgur's shape** (v0.187.0, TOUR.md §1d): tiles at fixed
  positions, only those within ~1.5 viewports mounted, the page lengthening near the bottom.
  `?lag=600` delays remounts so arrival lands on ghosts; `changeTile(n)` in the console swaps a
  tile's picture at its next mount (the "different picture here now" path). It also watches
  `scrollY` on a timer, because a hidden pane fires no `scroll` event.
- **`test-pages/infinite-scroll.html` is the tour's load-more fixture** (v0.98.0; a hidden Browser pane fires no IntersectionObserver, so it only works while the pane is shown). An
  IntersectionObserver on a sentinel appends the next batch, which is the shape every real
  infinite feed uses and the reason a synthetic `scroll` event cannot make one load more.
  `?batches=N` caps the growth so the exhausted flag has something to hit, and every tile is a
  distinct `?n=` URL so the counter and the preload buffer cannot be confused by the fixtures
  sharing one file. A batch is deliberately taller than the viewport, or the sentinel never
  leaves the fold and the page loads everything at once, testing nothing.
- **`test-pages/pager-1.html` … `pager-4.html` are the cross-page fixture** (v0.99.0), and they
  are **four static files rather than one script-built page on purpose**: the tour reaches page 2
  with `fetch()` + `DOMParser`, which does not run scripts, so a fixture that builds its own
  markup is fetched empty and proves nothing. Cost one rewrite. Each page offers its "next" by a
  different rung of `nextPageIn()` — declared `rel=next`, a numbered pager, then a forward word —
  so one walk exercises all three, and page 3 carries the decoys that must be refused (a backward
  link, two sort controls, an off-site "next"). Every href in them is **relative on purpose**:
  resolving a harvested page's links against the page you are standing on gives a plausible wrong
  URL every time, which is what `__hzBase` exists to prevent. The 12×12 logo is under
  `minDisplayed` by its own attributes — the only size gate a page with no layout can offer.
- **`test-pages/forum-thread.html` is the tour's scope fixture** (v0.100.0): one post with eleven
  pictures — one drawn 60×150 — dressed with everything a tour must leave out: avatar, badges,
  emoji, signature, sidebar, five replies with their own. A tour begun on picture 1 must read
  `1 / 12` (the eleven and the post's signature, which the longer-side floor admits); `}` must go
  to 15 (the thread) then 17 (the page). Post 4's two pictures are 100×75 on purpose, under the
  floor, so the thread level is 15 and not 17. **Dispatch synthetic keys on `document.body`, not
  `window`** — the hover-then-arrow path (`T29`) is a `document` listener and an event dispatched
  at `window` never reaches it, which reads as "→ does not pin". Cost one round.
- **`test-pages/late-player.html` is the learned-wait fixture** (`E62`, v0.106.0): grid A lands a
  player on every card 600 ms in (`?slow`: 1200; `?instant`: 0, which the grace must swallow with
  nothing stored; `?swap`: the thumbnail is replaced by a looping clip, which no player gate sees
  and the trigger must still catch; `?clip`: a preloaded muted looping clip lands OVER the
  thumbnail, gif-like at once, and must withdraw with `(clip, 2s)` — v0.115.0), grid B never does, and the page prints the
  stored entry for `localhost` with a "Forget this site" button. The expected numbers are in
  [`GATES.md`](GATES.md) under `E62`. Hover with the pointer **still** — that is the user's
  case, and the poll is what makes the timing right there. The Browser pane maps hover
  coordinates at 1.28× the screenshot frame at 1024×768; probe it with a `mousemove` listener
  before trusting a coordinate, because the first run here hovered A2 while aiming at A1.
- **`test-server.py`, not `python -m http.server`.** It is the same static server plus
  `?slow=<seconds>`, which stalls that one response. Nothing else can reproduce the symptom that
  motivated the resolve spinner: against localhost every probe finishes in single-digit ms, so
  a slow resolve — the state the user actually sees as "hovering does nothing" — is otherwise
  unreachable. Case 15 uses it. It is threaded, or one `?slow=` would block the whole page.
- **`?csp=<policy>` puts that policy on the response**, which is the only way to test `E49` — a
  `<meta>` CSP lands too late to catch early image loads. `test-pages/csp-img-src.html` is the
  fixture; open it with and without `?csp=img-src%20'self'` and compare. It relies on **`localhost`
  and `127.0.0.1` being different origins**, so it needs no network and no third-party host. Read
  its comment before editing it: every fixture in it is chosen so the status bar names the winner
  (`scene.jpg` 1600×1200 = the probe ran, `icon_big.png` 480×360 = it was blocked), and case 2 is
  the internal control that separates "CSP stopped the probe" from "the hover never fired".
- **The page defines GM stand-ins** (`GM_getValue`/`GM_setValue`/`GM_addValueChangeListener`/
  `GM_registerMenuCommand`) over `localStorage` before loading the script, so the settings panel
  opens from a button in the corner instead of the manager menu. `GM_addValueChangeListener` is
  wired to the `storage` event, which is genuinely cross-tab: open the page twice and the
  settings-staleness path below is reproducible for real.
- Case 14 is the only fixture whose original (800×600) is smaller than the viewport cap, so it
  is the only one that exercises the "frame grows before the image spills" branch of `reflow()`.
  Every other case has a 1600×1200 original, which opens already clamped to the cap.
- Case 16 is the `?imgurl=` shape — a 32px icon wrapped in an `/imgres?imgurl=…` viewer link.
- **Case 20 is the only case where a progressive upgrade is VISIBLE**, and it exists because
  "it never upgrades" was reported as a bug. Its `data-src` is probed first and already clears
  the gate, so the preview opens at 800×600; the ancestor link is bigger again but carries
  `?slow=3`. Measured: preview at 1085 ms, ring docks at 2077 ms, swap to 1600×1200 at 4400 ms.
  Every other upgrade on the page resolves inside one frame, which is exactly why the feature
  looks absent in normal use — see `INTERACTION.md` `E8`.
- **`test-server.py` honours `$PORT`** (default 8899) and `.claude/launch.json` sets
  `autoPort: true`, so two sessions can each run their own copy. Without that the second
  session's `preview_start` just fails on the first session's server, which it cannot stop.
- **The Browser pane's screenshots came back blank/stale for a whole session** (2026-09-03)
  while `document.elementFromPoint` proved the content was there — same family as the
  zero-rAF problem below. Verify by reading DOM state and computed style, not by looking.
  Also note the pane letterboxes the emulated viewport: screenshot coordinates were 800×446
  against a 1280×720 CSS viewport, a 0.625 scale factor that must be applied to every
  coordinate taken from `getBoundingClientRect()`.
- **Driving the script with synthetic `MouseEvent`s works and is far cheaper than coordinates.**
  Nothing checks `isTrusted`, so `dispatchEvent` on the element (plus a `mousemove` on `document`
  to set `pointer`) exercises the real handlers — including the pointer-transparent place path, by
  dispatching `mousedown`/`mouseup`/`click` at `document` inside the frame's rect. Do the whole
  sequence in **one** `javascript_tool` call: each round trip to the pane costs ~700 ms, which is
  longer than most of the timings being measured.
  - **Once the window is PLACED, dispatch into the shadow root, not the document.** A placed
    window is hit-testable, and `document.elementFromPoint` returns the shadow **host**, whose
    events never propagate down to `.box` — so `onBoxDown` never runs and the drag silently does
    nothing. Use `host.shadowRoot.elementFromPoint(x, y)` first and fall back to the document.
    The geometry handoff in the window `mousedown` listener only covers the `!placed` case, by
    design, so nothing catches this for you. Cost 20 minutes on 2026-09-04.
  - **Check the grab point is actually on screen before dispatching.** A placed window may hang
    off the edges now, so a point computed from its rect is routinely negative or past the
    viewport; `elementFromPoint` returns null there, the event goes to `body`, and the test reads
    as a broken feature. Assert `0 <= x < clientWidth` in the helper.
  - **`dismiss()` sets `suppressed`, so the same case will not re-open.** Two consecutive tests
    on case 1 make the second look like a regression. Use a different case, or move the pointer
    off and back first.
- **`.case` DOM order is NOT case-number order** — cases 15 and 16 are swapped in the markup. Find
  a case by its heading text, never by array index; an index-based probe reports the wrong case's
  result and case 15 stalls 3 s on purpose, so it reads as a failure at any shorter wait.
- **Clear `blockList` between browser test runs.** It persists in `localStorage`, and the fixtures
  share image files — blocking case 1 also silences cases 16 and 19, which then look like
  regressions. Cost 10 minutes chasing exactly that on 2026-09-03.
- **A synthetic sweep of all 20 cases needs a wait longer than the first COLD probe, or the
  early cases read as failures that are not there.** A 700 ms-per-case loop on a fresh load
  reported cases 1–4 and 10 as showing nothing; each of those resolves to a 1600×1200 original
  that had never been fetched, and every later case reusing `photo.jpg` passed off the warm
  `probeCache`. Re-hovering any of them alone at 2 s showed the full-size image. The tell is that
  the failures are exactly the cases that are FIRST to want a given file — if a "regression" set
  looks like that, lengthen the wait before believing it. Two or three cases per
  `javascript_tool` call: the pane's timers run slow when it is hidden and a 20-case sweep hits
  the 45 s tool timeout.
- **The Browser pane reports `innerWidth`/`innerHeight`/`clientWidth`/`clientHeight` as ZERO
  while it is hidden** — `getBoundingClientRect()` on ordinary elements keeps working, so nothing
  looks broken and every viewport-relative measurement is quietly meaningless (the preview opens
  34×26 and clamps to nothing). Measured 2026-09-03 while verifying `bottomReserve`; same family
  as the blank-screenshot and zero-rAF problems. **Call `resize_window` to pin an emulated
  viewport before measuring any geometry**, and sanity-check `clientHeight` in the same call as
  the measurement rather than trusting it.
- **Step a browse in real Chrome at a person's pace — one press per 3–5 s, and few runs.** Each
  step makes the preloader fetch full-size originals ahead (3–10 s each to resolve), so 3 presses/s
  saturates the user's connection and the preview sits on one picture while the index races on.
  The index still drives following and loading, so scroll results hold; any timing at the END of a
  list (did the batch arrive before the wall?) is an artefact at that speed. (2026-09-23, user.)
- **The user's real Chrome (the `claude-in-chrome` tools) now tracks the file on disk** (user,
  2026-09-23; an uncommitted edit was live there the same day). Before that it ran the manager's
  installed copy (disk v0.138.0, log v0.137.0). Read the version off the log before testing a fix: on any page,
  `document.dispatchEvent(new CustomEvent('hover-zoom:debug',{detail:true}))` turns the log on and
  prints it. **The test page ALSO loads its own copy** — two hosts, two previews. Silence the page's copy first:
  `localStorage.setItem('hoverZoomSettings', JSON.stringify({siteMode:'blacklist',
  siteList:['localhost']}))` and reload; the manager's copy reads GM storage and is unaffected.
  Real fullscreen, real playback and trusted key presses all work there, which is how `E47` and the
  fade-out pause were verified (2026-09-06). The manager copy's `debug` cannot be switched from the
  page; for a log, re-enable the page copy with `{debug:true}` and accept the double preview.
- **The pane is Chromium, so it cannot see a Firefox-only layout fault at all.** v0.50.0 shipped a
  ~30 px gap in the status bar that existed in Firefox and LibreWolf and not in Chrome: an
  absolutely positioned flex box with no `width` is shrink-to-fit, and the two engines size it
  differently when it holds a form control. Everything measured here was correct. **Give any
  abspos box that holds a form control an explicit width**, and treat "verified in the pane" as
  "verified in Chromium" when writing it up.
- **A `javascript_tool` call that times out has still run everything up to the timeout.** A
  45 s-capped call that hovered, measured, then *wrote a setting* left that setting written; the
  next measurement was of the changed config and read as "the new setting does nothing". Keep a
  call that mutates settings separate from the one that measures, and re-read the stored value in
  the same call that reports a number.
- **`location.reload()` from `javascript_tool` frequently does NOT reload the pane's page.** The
  call returns, the next call still sees the old script instance, and a settings change therefore
  reads as "the new setting does nothing" — which cost twenty minutes on 2026-09-04 chasing a
  `zoomFactor` that was in `localStorage`, was returned by `GM_getValue`, and still had no effect.
  Navigate to the URL with a **changed query string** (`?v=2`, `?v=3`) instead; same-URL
  `navigate` is also treated as a no-op. The tell is that `document.getElementById('hover-zoom-host')`
  is still non-null on what should be a fresh page.
- **A reloaded page can still run the PREVIOUS build of the script.** `test-page.html` pulls it
  with a plain `<script src="./Hover-Zoom.user.js">`, and the pane's browser serves that from its
  HTTP cache — even across a changed page query string, which only busts the *page*. Symptom: a
  control you just added is missing from the panel and every conclusion drawn afterwards is about
  old code. Bust it explicitly before reloading:
  `await fetch('/Hover-Zoom.user.js', {cache:'reload'}); location.reload();` — and when something
  you just wrote appears to be absent, check that first rather than the code.
- **`scrollTo` in the pane fires no `scroll` event** (no animation frames, so no rendering step to
  dispatch it; measured 2026-09-26). Anything keyed to scrolling — `twRecount`, `pgTick`, `hwFill` —
  needs `dispatchEvent(new Event('scroll'))` after the scroll, or it reads as a script bug.
- **CSS transitions do not advance while the pane is hidden**, so opacity reads as its start value
  for ever. Anything about fading has to be reasoned from the code — measuring it there returns
  `0` and looks like a bug in the thing you are testing (2026-09-05, chasing `fadeMs`).
- **A `computer{action:"hover"}` to a coordinate the pointer is already at fires no `mouseover`,**
  so a second test against the same element silently does nothing and reads as a script bug. Move
  the pointer somewhere else first, and re-derive coordinates from a fresh screenshot after any
  pane resize — the emulated viewport is letterboxed into the pane, so a stale scale factor puts
  every click off-target.

- **`computer{action:"zoom"}` ignores its `region`** in this pane — "region crop not yet supported"
  — and returns the whole screenshot, so there is no way to magnify a 24 px control. Read the
  computed style instead (`getComputedStyle(el).color` settled the red mute icon in one call).

- **The pane cannot place a click at a single-pixel position, so per-pixel behaviour of a control
  is NOT measurable here.** Clicking a 100 px `input[type=range]` at x, x+2, x+4, x+6 returned the
  same value every time, with pointer moves in between to rule out click coalescing — while probes
  40 px apart on the same slider were consistent and linear. Emulated-viewport scaling (785 CSS →
  770 screenshot px) means a screenshot pixel is not a CSS pixel, and the mapping quantises.
  **Measure the slope over a wide baseline and divide**: three clicks gave 0 / 38 / 75 over 83.6 px
  of travel — 0.9 values per pixel, thumb ~16.4 px — which is what `ZOOM_THUMB` is set from.
  Synthetic `PointerEvent`/`MouseEvent` do not drive a native range input at all (untrusted events
  are ignored), so that shortcut is closed too. Found 2026-09-05 verifying v0.53.0's zoom ladder,
  after v0.52.0 shipped a ladder with more stops than the track had pixels.

Shadow roots are `mode: 'open'` specifically so the test harness can read the viewer. Encapsulation
is identical to `closed`; only script access differs, and the page can find `#hover-zoom-host`
either way.

**A `file://` load will not work** — the preview pane renders local files as a static `data:`
snapshot and the external script never executes. Use the HTTP server.

---

## The browser test page

Browser test: `python test-server.py`, then open `http://localhost:8899/test-page.html`. 41 cases,
19 of them marked `hz bad` — things HZ+'s generic path gets wrong or has no answer for, 5 of which
it rejects outright. (Counts drift; `grep -c 'class="case"' test-page.html` is the truth.)
(`.claude/launch.json` wraps the same command as
`hover-zoom-test`, but `.claude/` is gitignored — a fresh clone has only the direct command.)

**Boot after load, as the manager does: `test-pages/boot-late.html`** (`?s=<path from root>`, default
`Hover-Zoom.user.js`). It injects the script 300 ms after `load` and keeps errors in
`window.__errs`. The menu stand-ins (`.gm-cmd`) must appear and `__errs` must be empty. The other
test pages load the script while the document is still `loading`, which defers the boot, so they
pass a TDZ break that kills the script under Tampermonkey. v0.310.0 died that way: `latePlayerArea`
read `GAL_NAME`. Run it after any change to a function the boot path can reach.

## Live sites in Chrome — run a pushed build without Tampermonkey

A live https page cannot fetch the working copy from `localhost` (Chrome's Local Network Access
refuses it, even with CORS/PNA headers, and asks the user to let the site reach their machine —
do not ask for that). Push, then in the page via `javascript_tool`: define `GM_getValue`/
`GM_setValue` over a `Map` holding `hoverZoomSettings = {"debug":true}`, stub the other `GM_*`,
`fetch` `raw.githubusercontent.com/VitaKaninen/HoverZoom/<commit sha>/Hover-Zoom.user.js` (a sha,
not `master`: the CDN caches) and run it with `new Function(src)()`. Synthetic `mouseover` on the
`elementFromPoint` target learns areas; real pointer input is the `computer` tool's `hover` by `ref`
(from `find`; no screenshot needed). Hook `console.log` to collect `dbg` lines as JSON. Synthetic
hovers passed where real ones failed twice — finish on real hovers. A `fetch`-backed
`GM_xmlhttpRequest` stub cannot read cross-origin, so `diagnose()` says unknown and every dead guess
logs `retrying` ×3 — an artefact of the stub, not of the manager. The pane works for this too
(`<script>` text injection; girlstop.info 2026-11-16), so Chrome being disconnected is no blocker.

## Two Browser-pane traps that fire before you act

- **The Browser pane is Chromium; a Firefox-only layout fault is invisible to every check made
  here.** Give any absolutely positioned box holding a form control an explicit width — shrink-to-fit
  diverges between engines. See [`docs/TESTING.md`](docs/TESTING.md).
- **The Browser pane reports `innerWidth`/`clientHeight` as ZERO while hidden**, and delivers zero
  animation frames while claiming to be visible. Pin a viewport with `resize_window` before
  measuring anything geometric, and never use `requestAnimationFrame` for something that must
  animate. More of these in [`docs/TESTING.md`](docs/TESTING.md).

## Clips and videos fixture

`test-pages/clip-mix.html`: 6 pictures, 4 page clips, 3 thumbnails linking to a `?slow=4` mp4, 2 to a watch page; its
comment gives the yellow `(n)` per `videoMode`. The page clips count only once their duration loads (`gifLike`), so
the number grows a second after load. **`?slow=` works on ranged requests too** — a `<video>` only ever asks for
ranges; the probe and the window's own load each wait. Chrome then reuses the probe's bytes, so for the label give
the link a fresh `?slow=…&z<n>` before each hover. Set `videoMode` in `localStorage.hoverZoomSettings` and reload.

`/big/<name>.mp4?mb=N&cap=K&one=1` (test-server.py): a real clip padded to N MB with a `free` box (it previews),
each response capped at K KB/s, `one` = 429 while another request for that path is in flight.
`test-pages/split-save.html` drives split saves: set `saveFolderAsked: true` (or `prompt()` kills the save), clear
`localStorage.hoverZoomSplit`, hover a tile, dispatch a middle `mousedown`/`mouseup`/`auxclick` on its `<img>`; the
blob lands in `window.__saved`. Measured v0.532.0: 24 MB at a 400 KB/s cap, 33 s in pieces (405 → 1012 KB/s; the
pane's 6-per-host limit and the preview's own player hold connections) vs ~60 s whole, bytes identical.

## Gallery fixtures — traps (2026-11-12)

- **Fixture galleries other than `door-grow.html` have no script inside**, so their frames never report, and two of
  them teach the tab "no frames on localhost" (`hzNoFrame` in sessionStorage, v0.355.0). On `door-search.html` d7
  (door-grow) then gets no count. To test frame reading, clear sessionStorage and open door-grow first, or alone.
- `test-pages/door-long.html`: 150 doors to `gallery-a.html?long=N` (no script inside, so every frame ends
  `no report` in 4.5 s), same structure as door-search (its learned rule applies). For pace tests: a hidden pane
  fires no scroll events — send `WheelEvent('wheel')` on window, `scrollBy`, then `document.dispatchEvent(new
  Event('scroll'))`. `read_console_messages` `pattern` is a plain substring (`a|b` matches nothing). Resource
  timing stops at 250 entries, so count requests from the debug lines instead.
- **`node test-resolver.js | tail -1` printing `Node.js vNN` means it crashed mid-run**, not passed — read the stack.
- `test-pages/door-gif.html`: 4 doors to `gallery-gif.html` (L24 GIF stills, ▶ marks); GM_xhr shimmed with fetch. Hover 3
  doors to learn the door rule, then open with the chip's `mousedown` (TESTING "Driving the gallery").
- `test-pages/door-count.html`: 6 doors (each card has an `80` badge) to `gallery-count.html?c=N` (HTML 50, states "80 photos", mounts to 80 on
  scroll; frames report). Load all off to see the L13 skip (on, the list is wanted for the originals). Opening each
  gallery reads it to its end (the idle L7 read did not start on this page); 3 → `countAreas: learned`; a fresh tab
  (clear sessionStorage) then shows `80` on every chip with no frame.
- `test-pages/door-flaky.html` (gallery) and `page-flaky.html` (page browse): full-size files answer 503 to their first
  `?fails=` 2 requests (`/many/` on `test-server.py`; the picture and its diagnosis), then load. Expect `the full size did
  not answer, asked again in 30 s`, then `✓ full size` ~32 s later with nothing pressed. Refusal counts live in the
  server and lists in `sessionStorage`: restart the server (or rename the pictures) and clear it for another run.
- `test-pages/lone-gif.html`: one GIF in a link to itself; `?aeld=click,preventDefault` acts as uBlock Origin's rule (`E86`), `?wide` puts the ✕ over the picture.
  The pane's click sends no mousemove: hover the ✕ first, or the closed picture stays suppressed as if the pointer were on it.
- `test-pages/door-slow.html`: 20 originals of 5 MB over one shared 500 KB/s line (`/many/…&mb=5&line=500`, bytes refused
  with a 403 as a hotlink-protected host does). v0.589.0: one at a time, each ~10.4 s, the first 10.4 s after opening; `line=8000` in
  `gallery-slow.html`: one alone, then ten at once. `__img` = which code asked for each file. Rename the
  pictures for a cold run. Hover d2–d4 once to learn the doors, middle-press d1, hover a cell, step with →.
- `test-pages/door-skip.html`: 4 doors to `/skip-gallery?s=N` (60 originals of 2 MB, one 2000 KB/s line), every full-size `decode()`
  slowed to 900 ms (`?draw=`); `?hz=path` runs another copy of the script. Hover d2–d4 once, then left-click a ▦ chip; a door is cold once.
  Send → from page JS ≥ 200 ms apart (faster ones are dropped). Read the `step` events in `localStorage.hoverZoomPredict`: each
  picture stayed on must have `full`. Resource Timing with `transferSize` > 2e6 = what was really downloaded.
  `?big&draw=1`: 24 originals of 45 MP, held as bytes (screen-size copies). A gallery list read before a server change is kept: clear both stores on `pagehide`.
- `test-pages/big-pictures.html`: 45 MP pictures. b1–b6 have no other size, s1–s6 also state a 2400 px file (12 MB original on a 4 MB/s line),
  x1's is another crop. `__face()` = what the preview draws (`imgDrawn` false + `cover` = a copy), `__got()` = files downloaded. One wheel tick
  zooms 15 %: 4 pass the copy. The pane can take 0.8 s between frames when idle: `first` / `full` there are not the script's time.
- `test-pages/door-cats.html`: ticks only where a chip is. `.cat` tiles and a text link → `cat-page.html` (more galleries),
  `.result` tiles → `/counted`; `__marks()` = chip / tick per tile, `__stored()` = the seen and visited lists (`cats-shim.js`).
- `test-pages/door-counted.html`: remembered counts. 12 doors to `/counted?g=N` (`test-server.py`; `/counted-set?n=22` changes
  them, `/counted-reads` lists reads since the last call, `f` = frame). `?tall` (not at the bottom, idle reads run), `?rest` (6 of
  16 mount later), `?new` (a 13th door first). `?late`: unsized pictures land 0.2 s apart; `__chips()` = [door, landed, chip drawn] in ms.
  `__away(days)` then navigate = a new tab days later; `__known()` = the store;
  `__log(re)` = activity lines. `galleryEndless: false` in the settings, or the thumbnail rounds read every gallery anyway.
- `test-pages/door-whole.html`: 12 doors to `gallery-whole.html?w=N` (static, script inside, frames report); learns
  `hzHtmlWhole` (localStorage on fixtures). Clear `sessionStorage` (`hzNoFrame` from other fixtures) and `hzHtmlWhole` first.
- **A new gallery fixture shows no ▦ chip until** galleries are on for the site — 8 confirmed galleries, or seed
  `hoverZoomSettings.galleryHosts = {localhost: {user: true}}` — and its pictures pass `galBigSize` (≥ 600 px long
  side; `/many/x.jpg?w=800&h=600`, display size in `width`/`height`). Then a real hover on the door and a left-click on
  the chip opens the gallery in the Browser pane. The gallery's shadow root is closed: `elementFromPoint` sees only its host.
- `test-pages/door-search.html`: doors d1-d8 (d6 → `door-big.html`, 240 static; d7 → `door-grow.html`,
  150 mounted 10 per scroll; d8 → `gallery-shapes.html`, no declared sizes, `G16`), leaves l1-l2.
  `/many/<name>.jpg` takes `?w=&h=` (size) and `?slow=` (seconds), cached 10 min — bump the fixture's names for a cold run. Seed a door rule in `hoverZoomSettings.doorAreas` to skip learning.
- **Gallery pictures must be distinct files.** The browse's duplicate check compares bytes, so
  one file under many `?query` addresses folds into one entry in the frame's read. Use the test
  server's `/many/<name>.jpg` (a picture drawn from the name, needs PIL).
- **A wrapper class `post` makes the widget count one forum post**, not the page. Name fixture
  wrappers `tile`/`item`.
- `photo-200x150.jpg` upgrades by URL rule to a 1600 px `photo.jpg`: a leaf. Doors use `mural.jpg`.
- Synthetic middle presses need a `mouseup` too, or `mouseDown` stays set and no hover previews.
- **A hidden pane never settles `img.decode()`**: every browse swap then sits on the spinner with the frame blank,
  and the saved mark (hidden under the spinner) never shows. A blank frame there is not a bug; check the debug lines.
- **`prompt()` throws in the pane** ("not supported"): the first save's `saveFolderAsk()` kills it silently. Set
  `saveFolderAsked: true` in `hoverZoomSettings` first.


## Live sites in Claude in Chrome

- **Privacy-mode checks**: `test-pages/stored-snapshot.js` diffed before/after; see PRIVACY.md "Proving nothing is kept".

- **The Browser pane cannot run the script on an https site**: a `<script src="http://localhost:8899/…">` there
  fails to load (`test-pages/live-harness.js` is the GM stand-in harness that tried). Use Chrome.
- **pornpics.com is refused by both browsers' safety lists** — do not route around it; ask the user for a
  `hover-zoom:gallery-state` trace from their browser instead.
- **⤓ in Chrome opens `prompt()` (save folder) the first time** (`saveFolderAsk`) and the tab's renderer then
  times out every `javascript_tool` call; Escape via `computer` does not reach it. Avoid it: open a gallery, dispatch
  `contextmenu` on `#hover-zoom-tour`, `mousedown` the menu's `.it` "All settings…", set the input whose placeholder
  is `The download folder itself` and fire `change` (sets `saveFolderAsked`). Set 2026-11-17 to the default, user's pick.
- Driving the gallery from `javascript_tool`: chips are `[data-hz-door]` inside each `[data-hz-marks]` shadow root
  (`mousedown` button 0 opens); ⤓ is a leaf `span` starting `⤓` (plain `⤓` = ready); queue progress is `span.txt`
  ("Saving N / M"), site-wide, in any tab of that site. A ⤓ on a fully saved gallery calls `confirm()`.
- Do not `Escape` after opening the settings panel with a gallery open: it closes the gallery too.
- **`computer` coordinates are the screenshot frame, not CSS px**: 1456×838 against a 1610×927 viewport (2026-11-26).
  Convert with `1456 / innerWidth` before hovering. A synthetic `mouseover` never opens a door (`galDoorHover` needs
  the real pointer in `galPt`), so hover for real and then dispatch only the press: a middle `mousedown`/`mouseup`/`auxclick`
  at the pointer's CSS point opens the gallery. Clicking a chip with no hover did not open one.
- The trace records a load when it **finishes**: filter on `s` (start), and wait for the in-flight ones before
  reading "nothing started".
- Each `javascript_tool` call dies at 45 s: poll in calls of ≤ 30 s.
- **Loading-ahead trace** (v0.396.0, `ahT`/`ahTraceDump`, debug only — records nothing until `hover-zoom:debug` true
  or Settings debug): `document.dispatchEvent(new CustomEvent('hover-zoom:ahead-trace', {detail: JSON.stringify({since, max, urls, clear})}))`
  prints one `ahead trace {…}` console line: `events` (`thumb`/`orig`/`page` loads with `tag` main|count|gal|galo|shown,
  `s` start, `ms`, `ok`, `g` = door in page order, `p` = picture; `act` = open/close/page/preview/slide/look; `note` = the
  `loading ahead:` dbg lines) and `state` (anchor, behind, queue position, `ahead`, gate waits by tag, plKeep/held MB).
  Page with `since` = the last `now`. Detail goes as a JSON string (sandbox). `sum: 1` = per kind/tag count + median
  ms, per gallery loads, the last `steps` notes. `attr: 1` writes the JSON to `<html data-hz-trace>` instead of the
  console — use it: `read_console_messages` kept returning stale lines (2026-11-26). `hover-zoom:debug` true is
  kept in the tab's sessionStorage (`hzPageDebug`), so the trace records from boot after a reload.
- **Setting one value in the settings panel from `javascript_tool`:** find the input's own row (climb while the
  parent holds a single input), never test an ancestor's `textContent` — that matched every row and set 16 settings
  in the user's Chrome at once (2026-11-26; restored to defaults). **Cache:** a new tab clears the script's
  memory (sessionStorage, Maps) but not Chrome's HTTP cache — thumbnails at 2–4 ms are cache hits; for a cold run use
  listing pages / galleries not visited before.

**The user's Chrome runs Dark Reader**, which copies our shadow-root stylesheets and rewrites `background:var(--bg)` to
`var(--darkreader-bg--bg)`. That variable was undefined (`--bg` is set inline by `twPaint`), so the widget panel drew
transparent. Since v0.406.0 `twPaint` also sets `--darkreader-{bg,text,border}--<key>` to our own colours (SETTINGS.md
"Dark Reader"). Check `[...root.styleSheets]` for a `darkreader--sync` sheet before calling a
colour a bug. Key `repeat` on `computer` mostly lands one step; dispatch `keydown`s with 500 ms gaps instead. A
`left_click_drag` with `modifiers` does not hold Ctrl: drive a Ctrl resize with synthetic mousedown/move/up.

The user's Chrome HAS Tampermonkey with Hover Zoom, and it **runs the file on disk** (2026-11-26 #9: an unpushed edit was live on the next reload; the "pushed copy only" note from earlier that day was wrong). **The version it logs is the installed header, not the disk file's** (v0.438.0 code logged `v0.437.0`), and the first load after a burst of edits ran an earlier save (2026-11-27): reload once more and check for something only the new code does (a new trace field) before trusting a result. Right after a save it can briefly run nothing (no `perf-report` answer, no error): reload again. It runs in Claude in
Chrome's tabs. Never tell the user it is not installed; "no widget" is not "not running". Prove it alive
from the page: dispatch `hover-zoom:perf` with detail `'report'` and count `hover-zoom:perf-report`
answers (one per copy), then `hover-zoom:debug` true and a synthetic `mouseover` on a thumbnail — a
running, enabled copy logs `hover {…}` (`read_console_messages`, source `userscript.html`). Silence
there with Bing logging = the site is off in that browser's site list (2026-11-13: www.google.com, Chrome
only). `chrome-extension://` pages are unreachable (the tool rewrites the URL). The installed copy plus an
injected one = two copies answering. To test a pushed version on a live page anyway: in the tab's
`javascript_tool`, `fetch('https://raw.githubusercontent.com/VitaKaninen/HoverZoom/<commit>/Hover-Zoom.user.js')`,
define `window.GM_getValue/GM_setValue` over `localStorage` keys prefixed `hzt:` (plus no-op
`GM_addValueChangeListener`, `GM_registerMenuCommand`, `GM_unregisterMenuCommand`), and append a
`<script>` whose text comes from a `trustedTypes.createPolicy(...).createScript` (Google enforces Trusted
Types) with the page's `script[nonce]` nonce. Works on Google Images and Bing (2026-11-13). Remove the
`hzt:` keys before closing the tab. Bing redirects once after load: inject in its own call.
