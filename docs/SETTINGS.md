# Settings, storage and the manager menu

The settings panel, how `cfg` is read and written, the per-tab staleness trap, the site and block list editors, the manager's menu command, and the in-window controls that are not stored settings.

## The panel: tabs, one line per row, the rest in hover text (user, v0.503.0)

**This section is the authority on the panel's layout.** Older sections below describe earlier
layouts (one long scroll, an Advanced fold, a "How it works" button) where they disagree.

- **Tabs:** Preview (with a "The preview window" section; the Window tab merged into it, user
  v0.504.0) · Browse (`browseAll` — TOUR.md §1e; `playDelay`, the slideshow's seconds per picture, also typed by right-clicking ▶; `picFade`/`picFadeSec`,
  the picture change — TOUR.md §20; `fsIdleSec`/`fsFadeInSec`/`fsFadeOutSec`, the fullscreen widget fade — GALLERY.md).
  Preview also holds `barRestFade`/`barRestSec`/`barFadeSec` under `barMode` (the bar's fade, back as settings in
  v0.528.0 after living as constants 500/250 ms; `barMode` 'always' migrates to no fade, as it was) · Galleries · Saving · Sites · Privacy (v0.506.0: privacy mode, the record
  kinds `galleryTicks` / `learnSites` / `predictLog`, stored data, Forget — reasons in
  [`PRIVACY.md`](PRIVACY.md)) · Advanced, plus **?** in the
  title bar for the help pane (a second press returns to the tab it came from, `panelHelpFrom`).
  The open tab is `panelTab`, kept in the per-tab panel state, so a re-render or reload stays on it.
  Built by `tab(id, title)` in `openPanel()`; everything after a `tab()` call mounts into its pane.
- **A row is a short label and its control.** `row()` puts the explanation (and the default) in a
  tip on the label's words only (`.lt` span; user v0.504.0: not the whole row), never a hint line.
  List editors take `opts.tip` the same way, on the description's words; `section(title, tip, control)`
  likewise, and can hold a control (Sites → Run's select).
- **Every tip says what the thing IS, then what the setting does** (user v0.504.0): a new user has
  never seen the preview window, the status bar, the widget or a gallery. Galleries' tips share
  `GAL_IS`, Saving's `SAVE_IS`.
- **Preview tab specifics (v0.504.0):** the hotkey select sits inline after *Show previews* and shows
  only for "Only while a hotkey is held" (the key still applies in pointing mode, at its last value).
  `sizeGate` shows inverted as *Preview all pictures* (on = `sizeGate` false, the default).
- **`wheelZoomStep` retired v0.505.0** (user: the status bar's zoom control covers it), fixed at
  `WHEEL_ZOOM_STEP` 15. Not to be confused with the wheel FLIPPING pictures (gallery, fullscreen,
  widget): no setting for that; one notch is one step by design (`TW_WHEEL_STEP_PX` 50 against a
  100 px notch, and a step under `STEP_GAP_MS` after the last is dropped until `tourFast()`).
- **Convert ticks (v0.505.0):** the format picked in *Convert to* is unticked and greyed out among
  the *Convert these* ticks, and dropped from `saveConvertTypes`.
- **Settings file (v0.598.0, user asked):** Advanced → *Export settings* / *Import settings…*. JSON in a `.txt` (the manager's
  download whitelist). Holds every `DEFAULTS` key but `CFG_LEARN` (derived from browsing) and `areasAgedOn`; of the learned stores
  only entries the user made (`userMade`: `e.user` set), under `bySite`. `blockOffered` must go along, or `migrate` puts back shipped
  blocks the user removed. Import (`settingsFrom`, pure, tested): `migrate`d, wrong types and missing keys take the default (wrong
  ones named in the toast), learned data and unknown stored keys stay; confirm first; *Undo changes* reverts it. Not in the file:
  stores outside `cfg` (widget and window positions, marks, known galleries). A new setting needs nothing here.
- **The user's slimming rule:** a setting most people would never touch is not offered; its
  behaviour is fixed at the old default. Ask before retiring one (user approves each cut).
- **Retired v0.503.0, fixed at:** `minDisplayed` 16 (`MIN_DISPLAYED`), `smallBelow` 48
  (`SMALL_BELOW`), `emojiSize` 200 (`EMOJI_SIZE`), `minRatio` 1 (sizeGate is "any bigger"), `maxZoom`
  32 (`MAX_ZOOM`), `cornerRadius` 6, `shadow` on, `barStillFade` on, `tourMinDisplayed` 128
  (`TOUR_MIN`), `tourLoadMore` on, `tourSkipDupes` on, `tourCrossPage` on, `saveConvertFrom` (replaced v0.504.0 by `saveConvertTypes`), `saveJpegQuality` 92 %, `galleryEndlessStop` on, `galleryEndlessViewed` off,
  `galleryPattern` on (its Forget row is on Sites), `galleryCoverMark`/`galleryReadyMark`/`galleryChips`
  on (the ▦ chip always shows: a gallery user must see which thumbnails are galleries — user),
  `bigChip` on, `keepClearWidget`/`keepClearStatus` off, `hotkeyToggle` off (its tab-wide off switch
  `hzOff` went with it).
- **Merged v0.503.0:** `galleryPreload` + `doorScan` into `hoverPreload` (*Load ahead*: off is the
  data saver); `gallerySavedMarks` into `galleryTicks` (*Mark seen and saved results*).
- **`galleryRowMin` became `galMinH()`:** 60 % of a full-screen row (`screen.availHeight / galleryRows`),
  never under 48; `GAL_MIN_H` 120 only when the screen height is unknown. Stateless, and it scales
  with the display, where a fixed 120 px was right for a ~1080 px screen only.
- **Kept on purpose:** `displayScale` (below), both memory caps (Advanced),
  `saveRename`. `tourFade` (widgets fading with the pointer's distance) was removed v0.515.0 by the user;
  `readSettings` deletes the stored key.
- **The widget/gallery right-click menu** (`galMenuShow`) holds only Endless, Load all, and the
  actions; every other setting lives in the panel alone.

Earlier retirements (v0.317.0), fixed at: `fadeMs` 200, `barIdleMs` 500, `barFadeMs` 250,
`shadowSize` 24, `shadowStrength` 50 %, `spinnerTheme` auto, `tourFadeTo` (fades by distance,
`TW_FADE_PX`), `posPerSite` on, `tourWorkers` 6 (`PL_WORKERS`), `preloadAhead` all (12 under data
saver), `preloadMB` automatic, `tourHoldRate` none, `wheelRange` gone. The debug row also gates the
failure reason and ↻ (`E53`, `E56`).

## Everything saves as it is changed (v0.40.0)

There is no Save button. Every control writes `cfg` and calls `persist()` (`saveSettings()` +
`probeCache.clear()` + `refreshSiteMenu()`) on its own `change` event, and the footer is
**Reset to defaults · Undo changes · Close**.

- **Undo is a snapshot, not an inverse.** `cfg` is deep-copied into `panelOpened`; the button
  writes that back and re-renders. It undoes the whole visit, not the last edit, which is what
  "revert it to the way it was before they started editing" asks for — and it costs one
  `JSON.parse(JSON.stringify())` instead of a change log.

### The snapshot must outlive a re-render, and Reset must not eat the lists (v0.45.0)

Reported, and both halves were real: *"I hit reset to default and it wiped my saved sites lists.
Then when I clicked undo changes, it did not restore them."*

- **`panelOpened` is module-level and captured behind `if (!panelOpened)`.** It used to be a
  `const opened` inside `openPanel()` — so Reset, whose last act is `openPanel()`, re-took the
  snapshot **from the values it had just wiped**. The button that undoes Reset was destroyed by
  Reset. `showPanel()` is the only thing that clears it, so a fresh visit re-arms and every
  re-render (Reset, Undo, `refreshPanel()`, another tab's write) keeps the original.
- **`RESET_KEEPS`** — `siteList`, `blockList`, `referrerSites`, `siteAudio` (v0.78.0), `videoDelays` —
  is carried out of `cfg` and back over `DEFAULTS`. Those are things the user set per site; there
  is no default that reconstructs them, and the ✕ per row (or the sound button) already undoes
  them one at a time. Everything else is a knob with a right answer, which is what "reset to
  defaults" is asking about.
- **Shipped block entries** (`DEFAULT_BLOCKS`, v0.174.0, user's call): site UI icons (the emoji moved to
  `EMOJI_HOSTS` in v0.175.0 — see [`GATES.md`](GATES.md) `P14`) — Gmail's
  buttons were the trigger, since every picture previews by default (v0.168.0). Kept as ordinary
  entries at the TOP of `blockList` so the user can ✕ them. `blockOffered` records which have been put
  in once, so a removed one stays removed and a future version's new entry is still added (on top) at
  load. Reset adds every missing one back on top and leaves the rest of the list in order. Never
  write `*.gstatic.com*`: Google Images' results are `encrypted-tbn*.gstatic.com` — each entry names
  its host and path, and `test-resolver.js` asserts they spare real pictures.

**Undo still rolls the lists back**, because it restores the whole object — that is the
difference between the two buttons, and both now say so in a `title`.

Verified end to end: seeded lists survive Reset while the numbers go back; Undo after Reset
returns every value to the panel's opening state; an outside write (the ⊘, the site-toggle menu
command) re-renders without moving the baseline; and closing and re-opening re-arms it.
- **Cancel could not survive auto-save**, and Save had nothing left to do; both went with it.
- **Numbers commit on `change`, not `input`.** A half-typed number is not a value anyone meant,
  and `input` fires on every keystroke. `num()` also clamps to its own min/max now — the
  attributes never bound anything on their own.
- **Lists write through on every mutation** (`store()` inside `list()`), which is what OLINT
  always did. The note below about entries reaching storage only on Save is history: it was
  right while a Cancel button existed to be made a lie.
- **Every exit still flushes the text editor.** `closePanel()` runs `panelFlush()` —
  `sites.flush()` / `blocks.flush()` / `refSites.flush()` — because a click can outrun the
  textarea's own blur. That covers Close, Escape, and the rebuild an outside write triggers.
  (It used to be "Close and the backdrop"; the backdrop went in v0.43.0.)

## Wording rules the panel follows (v0.43.0)

Two sweeps, both asked for after reading the panel end to end:

- **"Image", never "picture".** Both were in use with no distinction being drawn, so one of them
  was noise. The video rows are the only place a *contrast* is meant, and they say so in words —
  a looping clip with no controls is an *animated image*, not a video.
- **A numeric hint states the unit at the END of its first clause**, not the front: "time the
  preview window takes to fade in when it opens, and out when it closes, **in ms**". Anything
  further is a second sentence. The old form led with the bare unit ("ms of a still pointer
  before…"), which reads as a fragment and buries what the number is.

`zoomFactor` was *Maximum initial zoom level* beside `maxZoom`'s *Maximum zoom* — two labels for
what reads as one idea. It is **Opening zoom limit** now: `maxZoom` is how far you may zoom by
hand, `zoomFactor` only how far a small image is enlarged on the way up.

## `saveFolder` — where saves go (user, v0.328.0)

A subfolder of the browser's download folder, prefixed to the `GM_download` name (`saveFolderFor`:
split on `/` or `\`, each part filled by `fillNameTemplate` / `templateName` so `[site]` etc. work,
`.`/`..`/empty parts dropped). A script cannot name a folder outside the download folder: both
browsers' download APIs take relative paths only, and a save dialog's chosen folder is never
reported back — so "ask the first time and remember" is a `prompt()` on the first save without a
dialog (`saveFolderAsk`, `saveFolderAsked`), not the dialog. Empty = the download folder itself.
**Not verified:** that Tampermonkey makes the subfolders; it may need its Download mode set to
Browser API, and its extension whitelist may refuse `.avif` (`saveName` already keeps a known
extension). The plain-link fallback (`viaLink`) ignores the folder.

## `sizeGate` and `zoomLimit` (v0.168.0)

The user's call: a small picture is worth enlarging even when no bigger file exists, so a hover
always previews by default. `sizeGate` (off) turns `minRatio` back on as the only-if-bigger test;
off, `bigEnough()` asks whether the window would draw it larger than the page does. `zoomLimit`
(4) replaced `zoomFactor` (2), retired so a stored 2 does not survive. The browse shows every
picture either way — a rejected candidate there falls back to the page's own (`tourFallback`).

## `bigChip` — preview a picture already shown full size (user, v0.306.0)

A picture the page draws at least as large as the window would (nsfw.xxx post pages draw it
window-tall) stays refused by `bigEnough()`. `resolve` keeps the biggest candidate turned down
only for size (not video) on `token.small`; when the hover found nothing, `bigChipShow` puts a ⌕
chip (`.bigchip`, viewer root) on the *drawn* picture's top-left corner (`drawnRect`: object-fit
contain / scale-down / none leave bars, user v0.309.0 — it sat over nsfw.xxx's modal's black bar). A press opens that file pinned
(`bigChipOpen`, as `galPin` does), to zoom. It goes when the pointer is off both picture and chip
(`bigChipWatch`, document mousemove) or on any scroll. Both ends of the hover call it: after the
resolve, and in the player-wait timer when the wait outlasts the resolve (the common path).

## `showEvenIfNotLarger` retired — it is `minRatio` below 1 (v0.43.0)

*Preview pictures that are already full size* asked the same question as the row above it.
`minRatio`'s floor was 1, so "show it even though nothing is bigger" needed its own switch; the
floor is **0.1** now, which says the same thing on a dial instead of a checkbox — and answers the
reason it was wanted, which is finding out *why* a given image gives no preview.

`bigEnough()` is the only gate either one ever reached, and the shown src is already the last
candidate `collectCandidates()` returns, so below 1 it passes on the ordinary path. `resolve()`'s
separate fallback probe of the shown URL went with the setting.

- **`migrate()` converts:** a stored `showEvenIfNotLarger: true` sets `minRatio` to 0.9 unless it
  is already below 1. Approximate on purpose — the old flag had no floor at all — and stated in
  the panel rather than guessed at silently.
- **The main loop now logs the rejection** (`rejected — under the required upsize`, with both
  sizes and the ratio). It used to `continue` in silence, which is the one thing a diagnostic
  setting cannot do.

Three more settings went in v0.40.0, for the same reason as v0.39.0's seven:

| Retired | Why |
|---|---|
| `enabled` | A master off switch for a script the manager can disable, and which already has a per-site switch two rows below it. |
| `maxDisplayed` | "Ignore pictures displayed larger than N." Nobody could name the case. |
| `noReferrer` | Converted to a site list rather than deleted — see "Strip the referrer, per site" below. |
| `smoothing` (panel row) | The value stays; the *row* went. It is toggled from the AA button on the image itself (`E31`). |
| `cursorGap` | **It never did anything.** The window opens at `pointer.x + gap` and `nudgeIntoReach()` then pulls it back until the pointer is 10 px inside the frame — which is unconditional, because a pointer-transparent preview is pinned by a press *inside its rectangle* (`E1`). The gap was overwritten on every path, at every value. |

**The first section is ordered by what people change**, not by topic: *Show a preview* →
*Hotkey* → *Opens* → *Hover delay* → the gates. `position` came up out of Advanced to sit there,
with a hint that **changes with the value**: under *Where I last put it* the preview opens away from
the pointer, so the hint says how to pin it and how to set the spot (`E30`, `E64`).

**The footer is not sticky any more.** `.panel` is a flex column, `.body` is the scroller and
`.foot` sits below it — reported as "there is open space below the buttons and text scrolling
under them", which is what `position:sticky` with negative margins looked like in practice.

### "Done editing" was eaten by its own blur

Pressing the button blurred the textarea, `commitText()` closed the editor, and the click that
followed found `editing()` false and re-opened it — so the button looked dead. `mousedown` +
`preventDefault()` on the button keeps focus in the textarea, so the click arrives while the
editor is still open. **Both lists had it**; it showed on whichever one was tried second.

*Clear all* is gone with it — the ✕ per row and the text editor both already do the job.

## The ⊘ adds TWO entries, and that is not a bug

Reported from Google Images: blocking one result put both `encrypted-tbn0.gstatic.com/…` (the
thumbnail) and `images.stockcake.com/…` (the original it resolved to) on the list.

`blockCurrent()` adds `view.url` and `activeShown` because **they stop different things**, and
dropping either leaves a hole:

- **The shown URL is what `eligible()` tests**, before anything is probed. Without it the hover
  still fires, the resolver still runs, and the spinner still flashes before finding every
  candidate blocked.
- **The resolved URL is what stops the same image reached another way** — a second thumbnail on
  the page at a different size, or the item page itself. Without it, blocking a watermark on one
  card leaves it previewing from the next.

On an ordinary site the two are usually the same URL and you get one row. A search engine is the
case where they are farthest apart, and it is also the case where blocking is least useful — you
will not meet that thumbnail again. **The cost of the honest version is a stray row you can
delete**; the cost of the tidy version is a block that silently does not hold. Both rows are
visible in Exceptions immediately (the panel re-renders — see below) and either can be removed.

If it ever needs to become a choice, the place is the ⊘'s confirmation popover, which already
exists to ask.

## The script runs in every iframe · `E29`

`@match *://*/*` with no `@noframes`, so an ad or embed frame gets its own copy — with its own
`cfg`, its own hostname, and, until v0.40.0, **its own pair of menu commands.** Tampermonkey
lists the commands of every frame together, so the "Disable for this site" that was clicked was
often an iframe's: it added *that* frame's host to the list, the page went on previewing, and a
second click on the other entry finally hit the top frame. The tell was both labels showing at
once — two frames disagreeing about whether the site was listed.

- **Menu commands are registered only when `window.top === window.self`.**
- `galleryMemory` (Advanced, default on, user v0.512.0): the RAM / Preloaded / Disk readout (`galStoreTick`); off hides it,
  the tick keeps running for `keepTrim`.
- **The menu, in order** (`refreshSiteMenu` unregisters every id in `menuIds` and re-adds all): Hover Zoom settings;
  Enable/Disable for this site; ☑/☐ Galleries on this site (only where door rules exist; GALLERY.md "Galleries per
  site"); privacy mode; ☑ Enable debug mode (`cfg.debug`, user 2026-11-17, closes the menu, 3 s toast).
  **Only while debug mode is on** (user v0.512.0): Hover Zoom activity window; Export collected data, then clear older
  records (and its anonymised twin; user v0.467.0, `dataExportAll(anon, true)`); ☑ Draw where browsing stops
  (`autoClose: false`). The panel keeps all of them regardless. Once the file is saved, each log's `keep` cuts it to
  `DATA_KEEP` (activity 40 blocks, requests 30 reads, prediction 150 events with their page line, misses 10 rows; the
  missing-rules list is state, never trimmed). Purpose: the next export holds only what is new plus what led up to it —
  tokens, not privacy (the user: the panel's Clear buttons are for privacy). No `confirm()`: user's call, and a cancelled
  save trims nothing. The panel's Export all does not trim.
- **One label per setting, everywhere it appears** (v0.426.0): the panel, the right-click menu (`galMenuShow`) and
  the manager's menu use the same words, and the gallery's buttons' names (Endless mode, Show all galleries).
- **Every destructive button asks first** (`confirm()`): Reset to defaults, widget colours reset, every Collected data
  Clear and Clear all, a host's learned-gallery Forget. Not the activity window's Clear (a
  view of this session, nothing stored) or a list row's ✕ (Undo changes brings it back).
- **`pageHost()` is what the site list matches**, not `location.hostname`: the top frame's host
  where it can be read (`ancestorOrigins`, then a same-origin `window.top.location`, then
  `document.referrer`), so a disabled site is disabled inside its frames too.
- **A quoted site-list entry is one page** (`siteEntryMatches`, v0.217.0): `"site.com/home?sort=new"`
  matches that host (± `www.`), that exact path (trailing `/` ignored, no deeper paths, no
  subdomains), and every listed query param with its value — order and extra params ignored, so
  `&page=2` or a reorder still matches. Matched against `pageUrl()` on every check, so SPA
  navigation is honoured. A cross-origin frame can only learn the host, so quoted entries miss
  inside such frames (they still preview). `toggleSite()` removes any entry matching the page,
  quoted ones included.
- **A bare entry with a path is that path and below** (v0.227.0): `site.com/gallery` = host suffix
  (subdomains too) + `/gallery` or `/gallery/…`, segment-bounded (not `/gallerys`); listed params
  still required. A trailing `*` on bare or quoted = raw path prefix (`/gallery*` takes `/gallerys`,
  `/gallery/*` does not). Before this a bare entry with a `/` matched nothing, and quoted entries had
  no way to cover a subtree — the user's "on for /thisthing, off for the root and /otherthing" needs
  `"site.com/"` plus `site.com/otherthing`.

Frames still preview — the fix is about *which host* the decision is made against, not about
running there.

## Smoothing, and the AA button · `E31`

`image-rendering` on the preview's media element. **There are only two real answers**, measured
in the browser rather than assumed: Chromium accepts `auto`, `pixelated`, `crisp-edges` and
`-webkit-optimize-contrast` and rejects `smooth` and `high-quality` outright — and it renders
`crisp-edges` the same as `pixelated`. Offering `crisp-edges` as a third would be the fake choice
v0.39.0 spent a version deleting.

**So v0.44.0 deleted the menu with it.** The AA button was given a popover in v0.39.0 in the
expectation of more options; two never arrived, and a menu whose whole job is to pick one of two
is a click and a target for something a toggle says on its own. The button *is* the state now —
`sharp` when pixelated, and its `title` names what the next press does. `SMOOTHING_OPTS`,
`popItem()`, `smoothingPreview`, `previewSmoothing()` and `chooseSmoothing()` all went; the
hover-to-preview-an-option behaviour went with them, and it has no meaning against a toggle.

Anything else people associate with resampling — Lanczos, bicubic, Mitchell — is not reachable
from CSS at all. It would mean drawing the picture into a `<canvas>` at every zoom step, which
costs a re-resample per notch on a full-size image and, worse, puts a canvas where the `<img>`
was: *Save image as…* and *Copy image* then act on the resample rather than the original, which
is `E9`, a core feature.

**It is a stored setting, not a per-tab one** (unlike the ▶), chosen from the frame rather than
the panel because the only way to pick one is to look at a picture while you do it.

- **`toggleSmoothing()` does `reloadSettings()` first**, like `blockCurrent()` — it writes the
  whole object from outside the panel.
- **`markSmoothing()` owns both the class and the title**, and `layoutChrome()` calls it rather
  than setting either itself. Two writers for one button's appearance is how they drift.
- **The panel has no smoothing row at all.** Two places to set one value is how they get out of
  step, and the panel cannot show you the difference.
- **It goes in `isBoxControl()`** with the ⊘ and the ▶ — *and so does the ⊘'s popover*, or the
  capture listeners on `.box` eat the clicks inside it and the symptom is silence.
- **The buttons are placed right-to-left in `layoutChrome()`** from `BTN_RIGHT`/`BTN_STEP`, and
  the caption's right padding is whatever that walk ends at. The old fixed `right:` per button
  could not survive a third one that is sometimes beside the ▶ and sometimes not.

### The ⊘'s popover

`.pop` is a child of `.box`, anchored `bottom: BAR_MIN_H + 4` so it opens **upward** from the
status bar and stays inside the frame (`.box` has `overflow:hidden`). `buildPop()` swallows
`mousedown` so opening it never places, drags or dismisses the window. `showBar()`'s idle timer
checks `popOpen()`, or the bar fades out from under it. There were two until v0.44.0 made the AA
button a toggle; `closePops()` / `togglePop()` are kept general rather than inlined, because the
next confirmation will want the same shape.

## Strip the referrer, per site

`noReferrer` was a global checkbox, and that was the wrong shape: stripping the referrer fixes
hosts that refuse a request naming another site and breaks hosts that require their own site as
the referrer, so one switch means flipping it at every navigation. It is now `referrerSites`, a
suffix-matched host list with a *+ This Site* button; `noReferrerHere()` reads it against
`pageHost()`. Since v0.106.0 it sits under **Per-site fixes** at the bottom of Advanced, beside
the learned-wait list (below), because both are "this one site misbehaves" answers nobody needs
until they do.

The site to add is the one you are **on**, not the image's host — that is what the browser sends
as the referrer and what `pageHost()` returns.

## The wait for a late player, per site · `E62` (v0.106.0)

`videoDelays` is `host → {ms, rules, samples, fixes, user}`; the behaviour and the arithmetic
are in [`GATES.md`](GATES.md) under `E62`. What the panel does with it, `delayList()`:

- **Not built on `list()`** — an entry is a host *and* a number, so the add row carries an `ms`
  field and there is no "Edit as text". Adding with the number blank focuses the number.
- **Adding a host writes `{ms, user: true}`** and drops every learned entry the new host covers
  (`entryCovers`), so a user's `example.com` retires the script's `www.example.com` and the
  script never re-learns under it (`vdEntryFor` answers with the user's). Adding a host that is
  already there replaces it, learned or not.
- **Each row says where it came from:** `1250 ms — learned, one area on /videos` (or `2 areas`,
  `on any page`), with `· updating, 2 of 3, no wait meanwhile` appended while a correction is
  being sampled and `· another area, 1 of 3` while a second area is; `learning, 2 of 3` before a
  rule exists; `0 ms — yours`.
- **The number is clickable** (`msField`): a number input in place, Enter or blur commits, and the
  entry keeps whatever it was — a learned one stays learned and goes on being adjusted from the new
  value; a correction in progress is dropped, so the wait is back on at that value. Only the ✕ and
  re-adding change an entry's kind. The ✕ removes it; a learned one comes back after three more
  withdrawals, which is the point of adding a 0 ms entry instead.
- The script's own writes go through `vdRecord()` → `refreshPanel()`, so an open panel shows a
  sample landing. `RESET_KEEPS` includes it; Undo restores it with everything else.

## The panel is never modal · `E33`

v0.42.0 had two modes and a **Test settings live** button between them. v0.43.0 deleted the
button and kept the live one: there is no backdrop, the page underneath always works, and only
`Escape` or **Close** closes the panel. Every setting already wrote through on `change`, so the
modal half was a mode that only took things away.

- **`persist()` calls `applyLook()` and re-`layout()`s an open window**, which is what makes it
  live: border, radius, shadow, fade and the bar timings are re-written to the window that is
  already up instead of waiting for the next one.
- **The panel host covers the viewport** (`inset:0`) and is unconditionally
  `pointer-events:none`; only `.panel` takes input. Without that it eats every hover on the page.
- **`ours()` counts `panelHost` too.** Otherwise a hover over the panel is a hover over an
  ordinary page element and `onOver` tries to preview it.
- **A click outside the panel does nothing to it.** The `.back` element is gone rather than
  hidden — with the page live underneath, a stray click on it must reach the page.
- **`advOpen`, `panelPos` and the body's `scrollTop` survive a re-render**, because `openPanel()`
  is how *every* outside write refreshes the panel (below). `showPanel()` — the manager's menu
  command — is the one entry point that resets them, so a fresh visit starts shut and placed.
- **The same four survive a navigation within the tab (v0.110.0).** `savePanelState()` writes
  `{open, adv, scroll, pos}` to `sessionStorage` under `hz-panel` on open, close, the fold's
  `toggle`, and `pagehide` (scroll and drag are only captured there); `restorePanelState()` at
  the bottom of the script reopens it. `sessionStorage` is per tab and per origin, which is the
  scope asked for: a same-site link or a refresh keeps it, a closed tab forgets it, a different
  site starts fresh. Top frame only — the storage is shared with same-origin iframes.

### Two regressions the collapse introduced, both fixed in the same version

Neither is visible until the panel is non-modal *always*, which is why they arrived together
with the button's deletion:

- **One Escape closed the panel AND the pinned preview.** `onPinKey` sits on `window` capture and
  therefore runs before the document-level handler that closes the panel; `panelOwns(e)` only
  keeps it out when the event is inside the panel, and an Escape pressed with focus on the page
  is not. `onPinKey` now returns on `Escape` whenever `panelHost` exists — the panel is the
  window on top, so Escape is its exit first, wherever the focus is.
- **A preview first opened while the panel was up buried the panel.** Both hosts sit at
  `z-index: 2147483647`, so DOM order is the only tie-break left, and `buildViewer()` appended.
  It now inserts *before* `panelHost` and before any `[data-us-dock]` element (Forum Stumbler's
  bar, RNFP, our own widget) — a preview built after another script's widget covered it.
  `openPanel()` appends, so the other order is already right.

### Whatever is on top owns the keyboard and the wheel

Reported: with a preview pinned, the settings panel could not be scrolled or typed in — the
preview's `window`-capture wheel and key listeners took them first (they outrank the page by
design, `E22`).

`panelOwns(e)` is the arbiter, and `onPinKey` / `onPinWheel` / the `scroll` cancel all defer to
it: it owns whatever `composedPath()` says is inside it, and nothing else. Escape is the
exception described above.

**And the wheel stops at the panel's edge** (v0.112.0). Reported: scrolling the panel to its end
and carrying on scrolled the page underneath. Two layers: `overscroll-behavior: contain` on
`.body`, which stops the browser chaining the scroll out of that container, and a `wheel` listener
on `.panel` (`passive: false`) that walks from the target up to the panel looking for anything
that can still scroll in that direction — the body, the `.entries` list, a textarea — and calls
`preventDefault()` when nothing can. The walk is what keeps a nested list scrollable when the body
itself is at its end. The Browser pane's `scroll` action delivers no `wheel` events to the page at
all, so this was verified by dispatching `WheelEvent`s and reading `defaultPrevented`.

### The whole background is the handle

Reported first as "the title bar scrolls away": the only grab was the `h2`, which lived *inside*
`.body` — the scroller — so it was gone a few notches down a ~3000 px panel. v0.43.0 answered
that with a fixed `.head` plus two 7 px edge strips, and **that was the wrong shape** — the ask
was not "more bars like the preview window has", it was *grab it anywhere that is not text*.

So v0.44.0 deleted the strips. One `mousedown` on `.panel`, and `dragBg(e)` decides:

- **A press on text or a control is not a drag** — `INPUT`/`SELECT`/`TEXTAREA`/`BUTTON`/`OPTION`
  by tag, and `label,p,summary,h3,span,b,.hint,.listdesc,.listhead,.listex,.empty,.intro,.guide,
  .auto` by `closest()`. Everything else — padding, the gap in a row, the panel itself — moves it.
- **`.head` short-circuits to true** before those tests, so the title bar drags from its text too.
- **Only the drag path calls `preventDefault()`.** That is the whole answer to "can text still be
  selected and copied": a press that is not a drag is never touched, so selection behaves exactly
  as it did. Verified by selecting a hint's contents with the panel live.
- **A scrollbar press is not a drag.** `.body` reports *itself* as the target when its own
  scrollbar is pressed, so without `onScrollbar()` the panel would move instead of scrolling —
  a 15 px-wide bug on Windows and invisible on overlay-scrollbar platforms.
- **The cursor rules mirror `dragBg()`** and must be kept in step with it: containers get
  `cursor:move`, text elements take it back, and the later control rules (`.row label`,
  `input[type=checkbox]`) still win on specificity.

### Where it opens

Centred on the first open in a tab, and **wherever you left it after that** — `panelPos` is
module-level and `showPanel()` deliberately does *not* reset it, unlike `advOpen`. It was the
right-hand edge in v0.43.0, on the reasoning that the page is the point; reported as wrong,
because a window you have to move every time is worse than one you have to move past.

`placePanel()` clamps against `clientWidth`/`clientHeight`, and the centring falls back to
1024×768 when those read 0 — which the Browser pane does while hidden, and which is exactly how
this was first measured as "centred at 512, 384" on an 1085 px viewport.

### Moving off the panel commits what is half-typed

Reported: a number had to be clicked out of before it took. `num()` commits on `change`, which
fires on blur — correct (a half-typed number is not a value anyone meant) but wrong to *reach*,
because the pointer is on its way to the picture the number changes.

`.panel`'s `mouseleave` blurs `sr.activeElement`, which fires the pending `change`. `num()` also
blurs on Enter, since Enter fires `change` but leaves the caret sitting in the box.

**`TEXTAREA` is exempt.** The list editor commits on its own blur, and losing it because the
pointer wandered off would drop a paste in progress.

### An outside write re-renders the panel

Reported: adding an image to the exceptions list with the preview's ⊘ left the panel showing the
old list until it was closed and re-opened. `blockCurrent()` and `toggleSite()` both write the
whole `cfg` from outside the panel, so both now call `refreshPanel()` — `openPanel()` again if
one is up. That is also what `GM_addValueChangeListener` has always done for another tab's write.

`openPanel()` carries `.body`'s `scrollTop` across the rebuild, or a ⊘ press throws the reader
back to the top of the panel.

## Dark Reader is switched off inside our UI (v0.560.0, user: "make sure we are always protecting our GUI")

`hzShadow` → `drGuard(root)`: a `MutationObserver` on the root's children sets `media="not all"` and `sheet.disabled`
on every `<style>` whose class holds `darkreader` (its sync copies, inline and override sheets sit beside ours), and
disables every adopted sheet (we adopt none); `topRestack` re-runs it (`drOffAll`), since adopting fires no mutation.
Our UI is dark already, so our own sheets and inline colours then stand as written. Why: the move-mode panel's
buttons came out white under Dark Reader, after the var-copy fixes below kept missing new UI. The `--darkreader-*`
copies and `paintOver` below are kept (harmless). Checked in the pane against a fake `style.darkreader` and adopted
sheet only; not yet against a real Dark Reader. Filter / Filter+ mode inverts the whole page and nothing here helps.

## Dark Reader and the widgets (v0.406.0)

Dark Reader copies a shadow root's stylesheet into a `style.darkreader--sync` sheet beside it, rewriting `var(--bg)` to
`var(--darkreader-bg--bg)` (also `-text-`, `-border-`). Variables we set inline are never given those names, so the
widget's panel went transparent. `twPaint` sets `--darkreader-{bg,text,border}--<key>` to our own values: its rules
then draw our colours, and stylesheet `:hover` colours keep working (inline `!important`, Forum Stumbler's way, would
pin them). Verify with `[...root.styleSheets]` on a Dark Reader tab.

## Dark Reader repaints the loading ring

Reported: the ring is always light while Dark Reader is on, and obeys `spinnerTheme` with it off.
`applySpinTheme()` runs on every hover and reads the setting first, so nothing inside the script
explains it — DR is rewriting our rules.

**The fix comes from Sudokupad-Tools' `docs/LESSONS_LEARNED.md`, "Beating DarkReader",** which
settled this against a real DR install over many versions. Two of its findings are exactly our
case:

- **DR rewrites `var()` usage inside STYLESHEETS, not inline.** Our ring was themed by setting
  `--spin-arc` on the host and consuming it in a shadow-root rule — the losing shape.
- **A stylesheet `!important` does not help** (DR emits an equal-specificity counter-rule after
  ours), but **an inline `!important` literal is not fought at all**, and once you also strip the
  `data-darkreader-inline-*` marker DR does not come back to the element.

So `applySpinTheme()` keeps the custom properties (they cost nothing and work with no DR) and
then calls `paintOver()` on each circle: `style.setProperty(prop, literal, 'important')` plus
`removeAttribute('data-darkreader-inline-' + prop)`. `applyLook()` does the same for the frame's
background and border colour, the other two colours a user picks.

**What was tried and removed:** `class="darkreader"` on our `<style>` elements — the one lever
the DR issue tracker offers. It is DR's own marker for sheets *it* injects, and DR's teardown
removes every `style.darkreader` on the page (measured in the Sudokupad work: 43 → 0 when a
`darkreader-lock` meta went in), so it invites our stylesheet being deleted out from under us.
A page-wide `<meta name="darkreader-lock">` — what Sudokupad-Tools uses — is right there and
wrong here: this script runs on every site and does not get to turn the user's dark mode off.

Still true: in **Filter / Filter+** mode DR inverts the whole page as a post-process and nothing
in the page can help. Unverified here — this machine has no Dark Reader.

## The settings panel, rewritten around decisions (v0.39.0)

The test a settings panel has to pass, in the user's words on reading the old one: *"there are
several options that even I don't know what they do, and I am the one who told you what I
wanted. How can that be?"* Thirty controls had accumulated, each one added because a behaviour
was arguable at the moment it was written, and nothing had ever asked whether the argument was
still live.

**A setting whose second answer nobody would ever pick is not a choice — it is a thing the
script should get right.** Seven went, and each one names the question it was pretending to ask:

| Retired | Why there was never a second answer |
|---|---|
| `sameShapeOnly` | "May an upgrade be a completely different picture?" No. The gate is loose (4×) precisely so that cropped thumbnails still pass; turning it off is asking for the rotating-banner bug back. |
| `keepSearching` | "Should it stop at the first hit rather than the best one?" The whole point is the best size. |
| `followLinks` | "Should a guess be preferred over the site's own answer?" The item page's media *is* what the thumbnail stands for. The cost — one request per link hovered — is real and is now stated in **How it works** instead of behind a switch. |
| `hoverThroughOverlays` | "Should a card with a click-catcher over it do nothing?" That is the bug it was built to fix. |
| `skipWhileMouseDown` | "Should previews fire while you are dragging a selection across the page?" |
| `skipBanners`, `skipDecorative` | Not their own idea — both are "is this page furniture", which is what `skipPageBackgrounds` already asked. Three switches for one question is three chances to leave it half on. |

Two were **inverted or merged** rather than deleted, and those conversions are real arithmetic
in `migrate()`, which runs before `RETIRED` deletes the old keys:

- **`skipVideos` → `previewVideos`, off by default.** Same behaviour, stated as the thing you
  would turn ON. A double negative in a checkbox label is a reliable way to make a panel
  unreadable, and this one was "Never preview videos", which two negatives deep.
  (`previewVideos` itself was retired in v0.59.0 — see below. v0.44.0 had flipped its default to
  on as part of a bulk defaults pass, which is why the gates read as switched off on a fresh
  install for fifteen versions while these notes still said "off by default".)
- **`skipPageBackgrounds` → `skipFurniture`.** Only that key converts; the other two are dropped,
  because it is the one that was ever plausibly turned off on purpose.

`playVideos` left storage altogether — see the ▶ section below.

**Everything else moved rather than went.** `hoverDelay`, `wheelZoomStep`, `frameMargin`, the
colours — every number and colour is now inside a collapsed `<details>` labelled *Advanced
options*. Nobody opens this panel to change them, and together they buried the four that people do
change. (`minDisplayed`, `minRatio` and `zoomFactor` came back out in v0.69.0 — see below.)

## The three gates that decide IF and HOW BIG live in *The preview* (v0.69.0)

`zoomFactor`, `minRatio` and `minDisplayed`, in that order, directly under *Hover delay*. They are
the three numbers that decide whether a preview appears at all and how large it opens, which is
the same question the visible section already answers; leaving them behind *Advanced options*
filed "why does nothing happen on this image" under a fold. The section they left — *Matching* —
held only those and `hoverDelay`, so it is gone. `hoverDelay` sat at the top of *Appearance* until
v0.78.0; it is behaviour, not looks, so it now follows *Opens* in *The preview*.

**Labels since v0.78.0:** *Location* → *Opens*, *Required upsize* → *Minimum size ratio*, *Pin
preview with* → *Pin with* (retired with `pinButton`, v0.126.0), *Video to play in a preview* → *Play in a preview* with *No video at
all* → *Nothing that moves* (which is what `none` means, `E32`, so the hint no longer has to say
so), *Delay before the preview appears* → *Hover delay*, *Preview fade in / out* → *Preview fade*.
Storage keys unchanged.

### Plain language is a behaviour change, not a rewording

`hoverDelay`'s hint was *"milliseconds before resolving"*. Resolving is the right word for what
the code does and it is the wrong word for the panel: nobody outside this file knows what it
means, and what a reader wants to know is *how long before the window appears*. That is not
strictly the same thing — resolving starts at that point and the window appears when a candidate
lands — but it is the function they will associate with the number and the one they care about.
**Where accuracy and usefulness disagree in a hint, usefulness wins**; the accurate version lives
here and in the code comments.

The same pass shortened every hint that had grown into a paragraph. The reasoning behind a gate
belongs in this file; the panel gets the sentence that lets someone decide.

### Three sentences and a button

The panel opens on what the script is and how to use it, then a **How it works** button that
unfolds seven short paragraphs — finding the original, the docked ring, pinning, moving and
zooming, the browser's own context menu, the ⊘, and clips.

**That long text is where the panel's old instruction rows went.** There used to be a section of
`note()` rows — labelled rows with no control — explaining the placed window near the bottom of
the panel, i.e. after everything they were needed to understand and in the middle of a list of
switches. `note()` is deleted with them; if a row with no control is ever wanted again, it comes
back with it.

### `pick()` returns its row, so a dead control can hide

"The key" means nothing while activation is *On hover*, and a control that does nothing is the
whole complaint this rewrite answers. `pick()` now returns `{ el, row }` and the modifier-key row
is hidden unless the mode select says `modifier` — live, on `change`, not only when the panel
opens.

**`.row[hidden]{display:none}` is required.** `.row{display:flex}` outranks the UA's `[hidden]`
rule, so the row would keep its box — the identical trap as `img[hidden]` on the viewer's two
faces, which cost a version there.

### Both lists have an "Edit as text" mode

The row-with-an-✕ list and a plain textarea are good at opposite things and neither replaces the
other: removing one entry is a click in the first and a careful selection in the second, while
pasting forty sites in from somewhere else — or copying the list out — is impossible in the first
and trivial in the second. So both, with the text form as a **mode** rather than a second
permanent control, because two editable views of one list is how they get out of step.

- **It commits on BLUR** — and on the Done editing button, which needs `mousedown` +
  `preventDefault()` to survive its own blur (see above).
- **Close and the backdrop flush it too** (`sites.flush()` / `blocks.flush()`), for the one case
  blur cannot cover: the click handler may run before the blur is delivered.
- **Entries are sorted after every mutation, not at save time.** A list that reorders itself when
  you press Save is a list you cannot proof-read before pressing it. Case-insensitive, with an
  exact comparison as the tie-break so the order is stable.

## One video checkbox became two controls (v0.59.0) · `E31`

`previewVideos` switched all four video gates together, so "I don't want a video site's listing
thumbnails previewing" and "I don't want a preview on top of the player I am watching" could not
be answered differently. They are different questions — the full argument is in
[`GATES.md`](GATES.md) `E31`, including which half of the underlying test is robust and which
will break. What the panel shows:

- **Browsing includes** (Browse tab, v0.531.0) — a `pick()`: *Pictures only* ⊂ *Pictures and looping clips* ⊂ *Pictures, clips and full videos* (default since v0.561.0, user).
  Stored as `videoMode`: `'none'` | `'clips'` | `'all'` (keys kept, no
  migration). See "videoMode is the browse's scope" below; until v0.530.0 this row was *Play* on the Preview tab.
- ~~**Preview on top of a video player**~~ — `previewOverPlayer`, added here and **removed in
  v0.62.0**. It could not do what its label promised: a real player is refused by
  `eligibleDirect()` before the setting is read, so ticking it only un-gated posters and
  endscreen stills sitting on the player. See [`GATES.md`](GATES.md). A page with a player on it
  now always refuses previews on that player, with no switch.

### Both rows are named for what they DO, after v0.61.0

The first attempt named them for what they are *about* — **Moving pictures**, with options
*Animated clips only* / *Clips and video thumbnails* / *Nothing that moves*, and a checkbox
**Preview on the player itself**. Reported unreadable, and correctly: the options are noun
phrases that never say whether the thing is played or refused, and a checkbox whose hint leads
with the unchecked behaviour never says what checking it does.

The rules that came out of it, and that any new row should follow:

- **A `pick()`'s label carries the verb so its options do not have to repeat it.** *Video to play
  in a preview: Looping clips only* reads as a sentence; three options each starting "Play…"
  reads as a stutter.
- **A checkbox hint states the CHECKED behaviour first**, then the unchecked one. The reader is
  looking at an empty box and asking what ticking it does; answering with what the empty box
  already does is answering a question they did not ask.

### `none` DOES mean "nothing that moves", but only since v0.62.0

**An animated GIF or WebP is an image to every URL test in this script** — `MEDIA_RE` accepts
`.gif`/`.webp` and no property says whether the frames move. For one version `videoMode` gated
video files only, and the option was honestly relabelled to admit it. v0.62.0 makes it true
instead, by reading the file's first 4 KB (`E32` in [`RESOLVER.md`](RESOLVER.md)).

Measured on gifwow 2026-09-06, which is why this is written down: its grid is 30 animated
`.webp` and **zero `<video>`**, and each item page declares both
`og:video` → `…/gp-5fjtt.mp4` and `og:image` → `…/gp-5fjtt.gif`. At `none` the resolver skips the
mp4 and falls through to the `og:image`, which is an animated GIF — so roughly half the tiles
still previewed something moving, under an option that had promised they would not.

Detecting animation means fetching the bytes and parsing them (a GIF's second image descriptor,
a WebP's `ANMF` chunk) on every candidate. **Not done, and not obviously wanted**: an animated GIF
is a picture, and previewing pictures is the entire purpose of the script. The label tells the
truth instead, and the hint says so outright.

### videoMode is the browse's scope, not the hover's (user v0.531.0, reversing v0.59.0–v0.530.0)

The user: the setting was always meant to say what the browse (widget, ◀ ▶, slideshow) steps through, never what a
hover may play. Old reason it gated hovers: "video thumbnails previewing" was a complaint (`E31`), and `none` held
animated GIFs still (`E32`). Answer now: a hover plays any clip or video, under every value; **the bar's ▶ (per tab,
`playVideos`) is the one remaining stop**, and `videoPreviewsOn()` is `playVideos` alone, so the `E32` sniff runs only
when it is off. A dormant or learned site player still refuses (`E61`, `videoLinkRefused`).

- `mediaKind(el)`: a `<video>` or a link straight to a video file is a `'clip'`; a teaser card, a `VIDEO_LINK_RE`
  link or a page read as a video page (`doorIsVideo`) is a `'video'`; the rest `'pic'`. `browseTakes(kind)` reads
  `videoMode`. `tourPics()` drops what it refuses and counts it in `tourSkipped` — every list and every
  loading-ahead line built on `tourPics` (browse, widget, L1/L2, L10) follows the setting with no code of its own.
- The widget's yellow `(n)` adds the left-out clips and videos to the duplicates; its tip names both counts.
- A hovered thumbnail of a clip or video with nothing found after `VLOAD_STILL_MS` (250) opens the window on the
  thumbnail itself (`res.still`) with a pulsing "Loading…" (`vloadEl`, `vloadSync`); the video then gets the
  thumbnail as `poster`, and the label stays until it can play (and on `waiting`).
- The hover streak (L27, `hsNote`): `HS_AFTER` (3) clips or videos hovered on one page queue the next `HS_AHEAD` (6)
  after the last one, whatever the setting, and buffer them (`plWarmVideo`, kept past `plVidsAhead`).

**Migration is deliberately not faithful on the second control.** `migrate()` converts
`previewVideos` → `videoMode` (`true` → `'all'`, `false` → `'clips'`), which is the question that
checkbox was really answering. `previewOverPlayer` takes its new default `false` for everyone,
including users whose stored `true` used to mean "preview over the player too" — that behaviour
was the reported complaint, not a preference anyone recorded.

## The ▶ in the status bar — clips, per tab (v0.39.0)  · `E27`

*Specified as `E27`.* `playVideos` was a stored setting and it was the wrong shape for the
question. Whether a moving preview is wanted is a judgement about the page in front of you: the
answer is usually yes, because some posts have no still form at all, and the times it is no are
one page and one session.

So it is a plain `let playVideos = true` at module scope, turned off from the preview's own
status bar and reset by a reload. Nothing writes it to storage.

- **Shown only while the frame is actually holding a clip** — `.box.hot .cap.hasvid .vidoff`.
  That is the moment the question arises; the rest of the time it is a control for a situation
  that is not happening.
- **`hasvid` is set in `layoutChrome()`, not in `caption()`.** `layout()` calls `layoutChrome()`
  first, and the bar's right-hand gutter has to be wide enough for both buttons — reading the
  class in the wrong order leaves the gutter one frame stale, which is visible as the filename
  running under the ▶ for a moment on every media swap.
- **It goes in `isBoxControl()`**, like the ⊘, or `onBoxDown`/`onBoxClick` eat its click at
  capture and the symptom is silence.
- **It closes the window through `dismiss()`**, so the clip you just refused does not immediately
  re-open under the stationary pointer — suppressing the source element when the pointer is
  standing on it (`E44`), and needing nothing when it is not.

## The hotkey is always live (v0.126.0) · `E66`

`activation` keeps its values; what changed is that `hover` gives the key a job too (user's call):
held, it holds previews back and a press closes the open one, pinned included; `hotkeyToggle`
turns that into a tap that switches previews off for the tab (`GM_getTab`, falling back to
`sessionStorage`; a `toast()` says which). `modifier` gained "press again over the same picture
pins" (`releasedOn` → `pinOnShow`, pinned in the hover's `paint()`), so pinning needs no click.

**`modifier` has no latency (v0.127.0):** `keyed` in `onOver` zeroes `hoverDelay`, the grace and any
learned wait, and `fadeNow()` zeroes the fade — the user is asking with the key, and 120 + 150 + fade
read as lag. It is also what broke a quick double press: the first release cancelled a hover still
in its delay, so there was nothing for the second press to recognise. The double press is now
recognised by time (`hotLast`, `HOT_DOUBLE_MS` 450, pointer within 12 px) as well, and keyup leaves a
pending `pinOnShow` alone. A press on a pinned window `unplace()`s (no suppression) and sets
`hotQuiet` so that same press shows nothing; the next hold does. A right press with the key held pins
(`place()` in the capture mousedown) and lets `contextmenu` through when it lands on the preview.

- **A tap is the key alone.** `hotTap` is armed on its keydown and cleared by any other keydown,
  any mousedown and blur, so Ctrl+C / Ctrl+click never toggle.
- **Any held button owns the key** (`pressHeld`, set on every mousedown incl. our own controls):
  Ctrl mid-drag means "no snapping" and must not close the window being dragged. `mouseDown` is
  not enough — presses on our own UI return before setting it.
- **The Ctrl+click-opens-a-tab report (modifier mode) did not reproduce** with synthetic events in
  v0.126.0: the pin's mousedown and click were both `defaultPrevented`. If it recurs, get the
  debug log for that click.

## The modifier key works in either order (v0.39.0)  · `E28`

*Specified as `E28`.* Reported: holding the key and then pointing at a picture worked; pointing
first and then pressing the key did nothing, and the key had to be held before the pointer
arrived every time.

**The gate was fine; there was simply no event.** `P6` is read inside `onOver`, which runs on
`mouseover` — and `mouseover` fires on a *crossing*. When the pointer is already parked on the
picture, pressing the key produces a `keydown` and nothing else, so the gate was never re-asked.

The keydown handler now calls `hoverAtPointer()` the first time the modifier goes down:
`document.elementFromPoint(pointer.x, pointer.y)`, then `onOver({ target, clientX, clientY })` —
a plain object, because `onOver` reads exactly those three fields. **Going through the same
function is the point**, not a convenience: a second copy of the eligibility path would drift
from the first, which is the same argument that made the pointer-transparent press hand its event
to `onBoxDown`.

`modifierDown` gates it to the leading edge, so key auto-repeat does not re-run the lookup on
every repeat. Releasing the key still cancels (`K7`) and pressing it again re-opens — verified in
the browser: point without the key → nothing, press → preview, release → gone, press → back.

**`blur` clears `modifierDown`** (`K3`). Only `keyup` cleared it, and Alt+Tab or Ctrl+Tab deliver
the keydown and then take the keyup with them: back in the tab, every hover previewed with no key
held until some unrelated key was released. Verified with a synthetic keydown + blur, v0.78.0.

**Testing note that cost time:** driving this with synthetic events needs the case scrolled into
view first. `elementFromPoint` returns `null` for a point outside the viewport, so a test that
hovers a case 1600 px down the page reports "the key does nothing" and looks exactly like the bug
being fixed. Related, and also worth knowing: **dispatch the placing press at `document`, not at
`window`** — `isBoxControl(e.target)` calls `Node.contains(t)`, and a `Window` is not a `Node`,
so the handler throws before it can place anything.

## The list editor matches the sibling scripts (v0.16.0)

> The **Edit as text** mode and the alphabetical order are v0.39.0 and are described in
> "The settings panel, rewritten around decisions" above. Everything below still holds.

`siteList` and `blockList` were raw textareas with a button row underneath. They are now the same
widget Open Links in New Tab uses — description, an italic examples line, `input` + blue **Add** +
green **+ This Site**, then the entries as rows with a `✕` — because these panels are read side by
side and a second dialect of the same control is a cost with no benefit. Colours come from the
shared palette (`#89b4fa` Add, `#a6e3a1` add-current, `#313244` rows, `#f38ba8` remove).

Entries staged in a local array and reached storage only on Save, because Cancel would otherwise
have been a lie. **Since v0.40.0 they write straight through**, like OLINT's, because there is no
Save and no Cancel.

`list(key, opts)` returns `{ items, flush }` rather than the old textarea element. `addLine()` is
gone. Removal is **by value, not index** — entries are
unique because `add()` dedupes, and an index would be wrong the moment display and storage order
disagree.

## The manager's menu, and the panel's Save row (v0.33.0)

**"Enable / Disable for this site"** sits beside "Hover Zoom settings" in the userscript
manager's menu. Adding or removing the current host is by far the most common single change
anyone makes, and doing it through the panel means opening it and scrolling to the site list.

- **The label is the ACTION, not the mode.** `siteMode` inverts what being on the list means —
  `whitelist` lists the sites where it runs, `blacklist` the sites where it does not — so a fixed
  label would be wrong in one of them. `siteMenuLabel()` just reads `siteEnabled()`: enabled here
  means the command would disable, and the other way round.
- **The label is kept honest by unregistering and re-registering**, from `refreshSiteMenu()`,
  called at boot, from `toggleSite()`, from every panel write (`persist()`), and from the
  `GM_addValueChangeListener` handler. `GM_unregisterMenuCommand` is feature-detected and needs
  its own `@grant`; a manager without it keeps the label it had at load rather than growing a
  second entry underneath the first.
- **"☑/☐ Draw where browsing stops"** (`toggleLines()`, v0.160.0) is the Diagnostics
  checkbox `showPostEnd`, put in the menu at the user's request because it is toggled often while
  the post end is tuned; expected to go when that work settles. `refreshSiteMenu()` re-registers
  every entry each time, in the order site, lines.
- The gallery-button menu item is gone with gallery mode (v0.291.0; [`GALLERY.md`](GALLERY.md)).
- **`toggleSite()` removes EVERY entry that covers the host, not an exact match.** `siteEnabled()`
  matches by suffix, so on `www.example.com` a listed `example.com` is what is in force —
  removing only an exact `www.example.com` would leave the site listed and the menu would report
  that nothing had happened.
- **`reloadSettings()` first**, for the same reason `blockCurrent()` does it: this writes the
  whole `cfg` object back, and it is written from outside the panel.
- **The site turning off stops everything at once, no reload** (user v0.522.0): `siteStateSync()`, called from
  `toggleSite()`, `persist()` and the remote `GM_addValueChangeListener`, compares `siteEnabled()` with `siteWasOn`.
  Off: closes any gallery / gallery preview (`galHide('site')`), resolves every waiting `ahPics`/`ahPages` slot,
  stops the hidden frame, halts loading ahead (`galPreStop`, `siteHalted` so turning back on clears only its own
  halt), removes every `[data-hz-marks]` pill, ends the browse and preview, `plReset()`. On: `galMarkSoon()` +
  `doorScanSoon()`. `galMarksHere()` includes `siteEnabled()` — before, pills were drawn on an off site (Steam,
  2026-12-05). The Downloads queue is left running (things the user asked to save).

**The panel's button row was `position: sticky` here; v0.40.0 made it a flex row below the
scroller instead** — see the top of this file. The panel is ~3000 px of scroll against a ~700 px
viewport, which is why the row has to be pinned somehow.

## Settings are per-tab snapshots — always re-read before rendering the panel

`cfg` is read once at load, so every tab holds its own copy. A tab open for a while is editing a
stale snapshot: the panel renders old values *and*, because Save writes the whole object, it
reverts anything another tab changed since. Symptom as reported: "I change one thing and it
saves other things I had previously disabled."

Two defences, both needed:

- `reloadSettings()` at the top of `openPanel()` — the one that always works, including where
  the manager has no change API.
- `GM_addValueChangeListener` on `KEY`, acting only when `remote` is true. This is the better
  fix because it also keeps the *running* script current, not just the panel, and re-renders an
  already-open panel. It needs the `@grant`, and it must be feature-detected — not every manager
  implements it.

Verified against the `storage`-event stub in `test-page.html`: a silent write is picked up on
open, a signalled write is picked up immediately, and saving afterwards preserves the other
tab's values instead of clobbering them.

## `siteAudio` is stored but has no panel row · `E38`

`cfg.siteAudio` is a host-to-`{muted, volume}` map written by the strip's sound control, not by the
panel. It is the only setting with no row, and deliberately: the thing that sets it is the control
you are already looking at when you want it changed, and a panel list of every site you have ever
unmuted is a privacy footprint nobody asked for.

**It is still an ordinary key in the same blob**, so it rides the same `GM_setValue` write, the same
cross-tab `GM_addValueChangeListener`, and the same migration path as everything else. Two
consequences worth knowing:

- **`saveAudio()` calls `reloadSettings()` first.** Every tab on every site shares this map; a
  read-modify-write against a stale `cfg` would drop entries written by another tab. `blockCurrent()`
  does the same thing for the same reason.
- **It is not in `RETIRED` and must not be added there** — retiring a key deletes it on read, which
  would silently wipe every site's answer.

The full argument for per-site rather than global, and why the default is muted everywhere, is in
[`VIEWER.md`](VIEWER.md) `E38`.

## `barFade` + `showStatusBar` → `borderMode` + `barMode` (v0.70.0)

Two booleans became two three-way modes, `'always' | 'hover' | 'off'`, one per element. The
mechanism is in [`VIEWER.md`](VIEWER.md) under `E41`; what belongs here is the conversion and the
panel shape.

**`migrate()` converts:** `barMode` is `'off'` when `showStatusBar` was false, else `'always'` when
`barFade` was false, else `'hover'`. `borderMode` is `'off'` when `frameMargin` was 0, else the same
`barFade` test. Both are skipped when the new key already exists, so a partial old profile cannot
overwrite a new answer.

**`barIdleMs` of 0 still means no delay and no fade, not "never shown"** — unchanged, and still the
easiest thing to misread here. See `E10`.

**Panel order in *Appearance*:** fade, border, corner, then *Status bar* with its two fade rows
directly under it (hidden unless the mode is `'hover'`), then the shadow rows. The bar's rows sit
together because they were once three rows apart from the setting that controls them.

## Descriptions: the reader is not the author (v0.70.0)

Every hint was rewritten against one rule — **more words made it more confusing, not less** — and
the panel's prose went from 865 words to 401. What got cut, in order of how much it saved:

- **The reason the option exists.** *Ignore images smaller than* opened with "This is the ONLY size
  filter — nothing separately singles out icons, avatars or emoji". That answers *why isn't there
  an avatar setting*, which nobody is asking while reading it.
- **Mechanism where a symptom would do.** The referrer list spent four lines explaining referrers.
  You arrive at that setting because previews are blank, so the hint is now the symptom and the
  action. 74 words to 18.
- **Restatement of the control.** *Show a preview* described hovering versus the modifier key; its
  two options already say exactly that. Hint deleted rather than shortened.
- **Facts about other controls.** *Show the status bar* explained the AA button. AA, ⊘ and ▶ each
  carry their own tooltip.

**Numeric hints end with `(default: N)`.** There is no other way to find the default short of
Reset to defaults, which throws away every other answer at the same time.

What was deliberately kept: the below-1 case on `minRatio`, "larger originals still shrink to fit"
on `zoomFactor`, and the 0 case on `barIdleMs`. Each is behaviour a reader cannot infer from the
label, and each was already the answer to a real question.

## The grab border went entirely (v0.71.0)

`frameMargin` and `borderMode` are retired keys. There is no drawn frame any more and no setting for
one; the status bar is the only move handle. Mechanism and what was deleted: [`VIEWER.md`](VIEWER.md)
under `E41`.

**`barMode` lost a meaning and gained one.** `'always'` now *docks* the bar below the picture rather
than only pinning it visible, because a bar that never goes away has no business covering the bottom
of the image. `'hover'` still draws it over the picture — it is temporary, so it may.

**Fade defaults are 1000 / 500** (were 1200 / 600), and the *fades after* hint now says what the
delay is measured from, which changed: outside fullscreen it counts from the pointer **leaving the
preview**, not from the pointer going still.

## `displayScale`, and why it is not an Advanced setting (v0.72.0)

The zoom-percentage fix from [`ZOOM-UNITS.md`](ZOOM-UNITS.md) needs one number the browser cannot
tell us. It sits in **The preview** — the first section, under *Ignore backgrounds and banners* —
not in Advanced, and the reason is asymmetric harm:

**Left at 1 on a scaled display, the readout is worse than it was before the feature existed.**
`zoomUnit()` becomes the raw `devicePixelRatio`, so a 150 % Windows laptop reads 150 % where a 1:1
picture used to read 100 %. Set correctly it is a no-op at 100 % browser zoom and a fix at every
other zoom. A setting that silently degrades a large group of users until they find it does not
belong behind a fold, and scaled displays are most laptops sold in the last decade.

**The hint does not explain how to find the number** (v0.73.0). It said "Windows 125 % is 1.25, a
Retina Mac is 2" plus the live `devicePixelRatio`, which named two platforms out of many and still
did not cover the reader. It is now one sentence: *if the zoom percentages look wrong, set this to
your display scaling.* Where to find that number is a search-engine question, and a panel hint is a
bad search engine.

## `barIdleMs` and `barFadeMs` are completely independent (v0.72.0)

Reported: the delay setting was changing the fade as well. It was — `barInstant()` was
`anyFades() && !barIdleMs()` and it drove a `nobar` class whose only job was `transition: none`, so
**a zero delay silently disabled the fade duration**. The two questions had been fused since
v0.44.0, when a zero delay genuinely was meant to mean "no fade either".

- **`nobar` is gone entirely.** The out-transition is already `var(--barfade)`, which is `0ms` when
  the setting is 0 — a class to force instantness was never needed for that.
- **`barNoDelay()` replaces `barInstant()`** and now answers only the timer question: at 0 the
  answer is given synchronously rather than a frame later, which is still the fix for `E10`'s
  flicker.

Measured both ways: delay 0 / fade 250 hides the moment the pointer leaves and still animates over
0.25 s; delay 1000 / fade 0 is still showing 400 ms after leaving, gone by 1300 ms, with a computed
transition of 0 s.

Defaults are **250 / 250**.

## One duration for both directions of the bar fade (v0.73.0)

The intended model, stated by the user and now what the code does:

1. Pointer moves onto the preview → the bar fades **in** over `barFadeMs`.
2. Pointer leaves → the bar holds at full opacity for `barIdleMs`.
3. Then it fades **out** over `barFadeMs`.

`BAR_SHOW_MS` (a fixed 120 ms) is gone. The fade-in used it while the fade-out used `--barfade`, so
the setting labelled as the fade duration only ever controlled half the fade. Both directions now
read `var(--barfade)`, which also makes `.box.baridle` a plain `opacity:0` — it no longer needs to
restate a duration.

The old asymmetry had a reason worth recording before it is re-proposed: a slow return reads as lag
on a control you have just reached for, which is why the return was pinned fast and short. That is
an argument for a *small default*, not for a second hidden constant — and the default is 250 ms.

**Labels are `Status bar fade delay` and `Status bar fade duration`.** The old pair, *fades after*
and *fades out over*, read as one setting split across two rows.

Measured at delay 250 / duration 2000: on the preview, shown with a computed transition of 2 s;
120 ms after leaving, still at full opacity; 420 ms after leaving, fading, still 2 s.

## Collected data (user, v0.462.0)

Diagnostics holds one block, `dataRows()`, built from `dataLogs()` (module level, so the manager menu's
`dataExportAll` reads the same list). Order: Activity, Request log, Prediction log, Gallery links judged wrong,
Built-in rules that keep missing. Each row: name (tooltip = what it holds), count or `empty`, Copy / Show / Export /
Clear (greyed when empty; Activity adds Open…), then its ☑ on the right like every other setting row. Under them:
Export all (one `hover-zoom-data-<stamp>.txt`, a `=====` header per log) and Clear all. Adding a log = one entry in
`dataLogs()`: `{id, name, key, tip, count() → '' when empty, text(), show()?, clear(), open()?, onToggle()?}`.

- Switches: `actLog` (new; `actOff()` gates `actKeep`/`actSend` — try/catch because `act()` runs before `cfg` at
  boot), `logRequests` (`usLog.enable`), `predictLog`, `missLog`, `ruleHealth` (new; off = `ruleOutcome` counts
  nothing and `ruleSkipped` skips nothing).
- Request log: Copy and Export carry `usLog.text({anon: true})`, Show the real hostnames (REQUEST-LOG.md).
- **Export all, two ways (user, v0.464.0):** with names (as stored), or anonymised — `dataAnon(text, kinds, ctx)` rewrites
  each log as the file is written, never the stored logs; one `ctx` numbering across the file, so site3 is one site
  everywhere. Kinds per log (`anon` in `dataLogs()`): `u` addresses → `siteN/…`, `t` “titles” (and an unquoted
  `read X → `) → `title N`, `f` picture/clip file names → `file N.ext`, `h` hostnames → `siteN`. Activity `uthf`, Request
  log `h` over the raw text (not its own siteN, which would clash), Prediction log none (anonymous by rule), gallery-link
  misses `uh` (DOM chains stay: structure, no names), rules `h` (rule names in quotes stay). The host pattern needs a
  lowercase TLD and no `-`/word char after it, or `img.to-photo` in a chain reads as a host. New log text that names a
  gallery must quote its title “…” or the anonymised export leaks it. Manager menu has both.
- Rules Clear forgets only the listed rules: a rule's past hits are what keep it from ever being skipped.
- Export all writes the prediction log's page `sum` first (`predSum('export')`), as the retired menu export did.
