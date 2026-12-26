# Privacy: what is kept, the storage gate, privacy mode, Forget

User's goal (v0.506.0): a shared computer must be able to use Hover Zoom without it keeping a
record, the way a private window does. Not a defence against forensics or the state: that user
should not run it (user's words). Download and browsing history are the browser's job.

## The gate — every stored write goes through it

- **`hzSet` / `hzGet` / `hzDel`, never `GM_setValue` / `GM_getValue` / `GM_deleteValue` directly**
  (outside the synced us-* blocks, which store nothing themselves). A direct call bypasses privacy
  mode. The gate code sits right after `const KEY`, above `let cfg` (TDZ rule): `recording()` reads
  `cfg` in a `try`, so boot reads work before `cfg` exists.
- `recording(kind)` is false while privacy mode is on, in a private window (`GM_info.isIncognito`,
  Tampermonkey; other managers unverified), on a site Hover Zoom is off on (`siteEnabled()` — this
  closes the gap where a site with learned door rules recorded visits after being turned off), and in
  any page that saw privacy mode on (`privTouched`: its memory holds unkept data, so it keeps nothing
  until reloaded; also set when another tab Forgets, via `FORGOT_KEY`). Kinds: `marks` (`STORE_LISTS`,
  off with `galleryTicks`), `learn` (`STORE_LEARN` + `CFG_LEARN`, off with `learnSites`).
- Not kept = held in `storeHeld`; `hzGet` reads it first, so the page works as usual. Once privacy mode
  has touched the page (`privTouched`), `tabHeldSave()` mirrors `storeHeld` into the manager's per-tab
  storage (`GM_saveTab`, key `TAB_HELD`), and `tabHeldLoad()` at boot restores it (lists merged) and sets
  `privTouched` — so held data lives as long as the **tab** (a gallery seen in privacy mode keeps its tick on
  the list page) and a tab that held anything keeps nothing until closed (else a later write would carry the
  held items to disk). No `GM_getTab` (other managers) → per page. Forget clears it (`tabHeldClear`).
  `heldOnly(key, item)`: a list item not in the disk copy — such ticks draw in `PRIV_TINT` (mauve #cba6f7). Exceptions that always reach the disk: `STORE_FREE` (settings, the
  privacy timer, Forget's copies, `hzSpeed` — line speed per file format, no sites or URLs), the download queue (`hzDl*`, `hzHeldDisk:`), a clear (`''`, `[]`,
  `{}`), every `hzDel`, and the user's own single deletions (`diskEdit`: hpRow and doorRow Forget,
  clearing a gallery mark) — without `diskEdit` a Forget pressed in privacy mode would undo itself.
- **Learned data inside the settings** (`CFG_LEARN`: the area stores, `videoDelays`, `siteAudio`):
  `saveSettings()` writes the disk's copy of those fields while `recording('learn')` is false, so a
  settings change saves and the page's learning does not. Known cost: a wait the user adds by hand to
  `videoDelays` while not recording is lost on reload.

## Privacy mode

`PRIV_KEY` `{until, ever}`. On = `ever` or `now < until + PRIV_WARN_MS`. Turned on (`privStart`) from
Settings → Privacy or the manager menu (*Turn on privacy mode…* opens `privAsk()`: duration + ☐ Reminder
colour; flips to *Turn off privacy mode*; 3 s `privNote`) for `privacyFor` minutes (30 min – 12 h, or 0 =
*until I turn it off*). Forever is for the user who runs with it always on, like a browser set to clear
history on close (user 2026-12-01); it is not hidden — the menu label shows it, by intent, the same way an
incognito window looks different. Not meant to protect a user caught at the machine while it is on.
`privacyTint` (off by default): every blue accent turns mauve (user v0.509.0: "anywhere we use blue"). Our
stylesheets write blue as `var(--hzacc,#89b4fa)`; `privAccent()` sets `--hzacc` (and `--hzacct` count text,
`--hzaccg7/4` glows) on the page's `<html>`, which inherits into every shadow root (`all:initial` does not reset
custom properties). **New blue in a stylesheet must be written `var(--hzacc,#89b4fa)`.**
**Dark Reader** (measured in Chrome v0.512.0): it rewrites every colour custom property it can parse, on any element
(root, host, inside a shadow root, `!important` or not, `rgb(var())`, `oklch`, `color-mix`), into darkened
`--darkreader-{bg,text,border}--<name>` copies — mauve became grey fill / dark-purple border — and keeps those copies after
we remove ours (privacy off left it mauve after a reload). It leaves `light-dark(c, c)` alone, so every tint value goes
through `drKeep()`; off, `privAccent` sets the three `--darkreader-*--hzacc*` to `initial`, which masks the stale copy so the
fallback blue shows. Also: preview frame
(`applyLook`, normally the grey `borderColor`), widget `--border`/`--accent` (`twTheme`), panel border, gallery
frames (`galMarkVars` `--hzm`). Left blue: the activity window (its own window). New ticks are mauve regardless.
Checked live in Chrome (Dark Reader on) v0.509.0: chips, counts, panel, widget, preview frame, corner picture. Other tabs follow via a `PRIV_KEY` listener.
An `ever` mode has no end note. `privTick()` (top frame, 1 s): from `until`, a note bottom-right of a page
**in view** (`visibilityState`) counts down 30 s with *Keep it on 30 more minutes* / *Turn it off now*;
then it turns off. Never a system notification, sound, title change or anything that flashes the
taskbar or wakes a screen (user). Expired with no page in view = turns off silently. Advanced's log
ticks are disabled while it is on (logs and privacy mode are mutually exclusive by the gate anyway).
Every log is off while it is on (`logOn(k)`, `actOff()`): nothing collected, not even in memory; their
Diagnostics ticks show unticked and greyed. No separate badge: the reminder colour replaced it.

## Proving nothing is kept (Chrome, 2026-12-01, v0.509.0–v0.510.0)

Method: `test-pages/stored-snapshot.js` (views every record in the stored-data window, returns name → length:hash);
snapshot, act, snapshot, diff. Baseline must be taken **with privacy already on** — a page's own writes in the
seconds before switching (size checks, their first-of-hour Forget copy) otherwise show as false leaks. Control must
run in a tab **opened after** privacy went off (a tab that held anything keeps nothing until closed). Results: two
privacy sessions (previews, galleries opened from the list and in a new tab, paging, browse, window drag, a
second site) changed only the privacy timer; the same gallery opening with privacy off changed 6 records. A new tab
showed none of the private session's ticks. Activity stayed empty. `saveSettings()` no longer writes a Forget copy
while not recording (it only ever copied old data, but stamped the time).
**The site's `sessionStorage`** (the site can read it; a browser that restores sessions keeps it): every key in
`SS_KEYS` goes through `ssGet`/`ssSet`/`ssDel` (user v0.511.0). Once privacy mode has touched the page they write to
`sessHeld`, mirrored into the manager's tab storage under `TAB_SESS` beside `TAB_HELD`, and `ssSweep()` moves any
of ours already in the site's storage over (first `privacyOn()` true, and on tab load). Boot reads run before
`GM_getTab` answers, so the second argument of `tabHeldLoad` re-reads them (gallery memos merged, pointer, panel).
Left on the site, holding no addresses: `hzPageDebug`, `hzDlHere`, `hzPredTab` (logs are off while private).
**A new sessionStorage key that holds addresses joins `SS_KEYS` and uses `ssSet`.**

## Forget and the stored-data window

- `undoNote(k)`: before a store's first write in each hour, its old value goes into `UNDO_KEY`
  (26 h kept): a list keeps only `{last, n}` (lists are append-only, oldest first), the settings keep
  only their `CFG_LEARN` subset. `forgetSince(t)` restores each store from its earliest copy at or
  after `t − 1 h` — it may forget up to an hour more, never less. `forgetSince(0)` deletes every
  store but `STORE_FREE`/download keys and the `CFG_LEARN` fields. Both then reload the page; other
  tabs stop keeping (`FORGOT_KEY`).
- `hzGalInfo:<host>` (known galleries, GALLERY.md "Remembered counts"): kind `learn`, no `undoNote` copies (up to ~300 KB a
  site, 26 hourly copies each); each entry carries its first-seen time and `galInfoForget` drops by it. It holds galleries
  merely **listed** on a visited page, not only opened ones (user agreed 2026-12-26). `galInfoOff` stops this page writing
  after a Forget. Gallery links → Forget deletes the site's.
- Settings → Privacy → *Everything Hover Zoom keeps*: every GM value by name (`storeName`), size,
  View, Delete, Delete all; closing after a delete reloads the page.
- Not covered by Forget: the site's own `sessionStorage` from before privacy mode (tab only; tab storage is cleared) and the
  download queue's bytes in the site's IndexedDB (`dlqForgetGone()` at boot drops any queue no live
  tab carries — no `DLQ_TABP` heartbeat within `DLQ_LOCK_MS` and not this tab's own `DLQ_HERE` — and
  the existing `heldDiskSync(false)` then clears the bytes; so a closed tab's half-done download is
  forgotten the next time a page with the script loads).

## Sites → Run

Switching between "everywhere except" and "only on these sites" with a non-empty list asks first:
the list would mean the opposite, so it is emptied (*Save a copy, then empty it* / *Empty it* /
*Cancel*). Switching to "only on these sites" then says that records from before stay until deleted
under Privacy.

## Defaults (user v0.506.0)

`logRequests` off (migrated off once, `privacyV1`); `actLog` stays on (memory only, gone with the
page); `ruleHealth` stays on (it is functional: it skips broken rules) but is gated like the rest.
`predictLog` and `galleryTicks` live on the Privacy tab.
