# Test plan: loading ahead, the gallery preview and galleries (v0.387.0 – v0.397.0)

Written for the user to run by hand (user, 2026-11-26). Each test says what to do, what should happen,
which console line proves it, and what counts as a failure. **When a later version changes a behaviour
tested here, update its test in the same commit.** Report a bug by its number ("4.3 fails: …") plus the
console lines around it.

Spec: `docs/GALLERY.md` "Loading ahead". IDs such as `G13` are in `INTERACTION.md`.

---

## 0. Setup (once per session)

0.1 **Version.** Open Hover Zoom's settings. The grey line at the bottom right must show the version you
    expect (v0.395.0 or later).

0.2 **Debug on.** Settings → Advanced → *Debug mode*. Reload the page. In the console (F12 → Console), type
    `loading ahead` in the filter box. Every decision in this plan prints a line starting
    `loading ahead:`. The other lines to watch for are `gallery originals:` and `gallery preload stopped:`.

0.3 **Request log on.** Settings → Advanced → Collected data → *Request log* ☑, on by default. It holds the `gallery` and
    `aheadwarm` rows.

0.4 **Network panel.** Open F12 → Network and leave *Disable cache* **off**, or test 10 means nothing.
    What to look for there:
    - Gallery page reads (counts) are `fetch` requests for the gallery pages' HTML.
    - Thumbnails and originals are image requests.

    Sort by start time to see the order. I don't know whether LibreWolf lists the script's requests in
    the page's own Network panel. If the panel stays empty while the console shows loads, say so;
    don't take it as the script doing nothing.

0.5 **Start each test in a new tab.** Since v0.390.0 the tab keeps every gallery list it has read
    (sessionStorage). In a tab you've already used, counts and lists come from memory and no page reads
    happen. Test 11 tests exactly that, but in every other test it hides what you're looking for. A new
    tab starts empty. The browser's own image cache still carries across tabs, so for a truly cold run
    use a gallery page you haven't visited.

0.6 **Know your page size.** How many thumbnails a gallery page holds depends on the window
    (`galPer`): about 48–72 at 1314×826 and 84–126 at 1920×970. "One page of thumbnails" below means
    that many.

0.7 **Optional timing snippet.** Paste this into the console right after the page loads:

    ```js
    performance.setResourceTimingBufferSize(10000)
    ```

    After the test, paste this. It reports the gaps between image start times:

    ```js
    (() => { const s = performance.getEntriesByType('resource').filter(r => r.initiatorType === 'img').map(r => r.startTime).sort((a, b) => a - b); const g = s.slice(1).map((t, i) => Math.round(t - s[i])).sort((a, b) => a - b); return { images: s.length, minGap: g[0], medianGap: g[g.length >> 1], maxGap: g[g.length - 1] }; })()
    ```

    Caveats:
    - The page's own images are counted too. Run it on a stretch where the page itself is quiet, such as
      after scrolling has stopped.
    - Cached images may not appear.
    - I haven't confirmed that LibreWolf records the script's images here (see 0.4).

Test pages:
- **Live:** a pornpics search (e.g. `?q=standing`), since that's where the complaint came from, and any
  other site with learned gallery doors (eporner, girlstop).
- **Local:** `python test-server.py`, then `http://localhost:8899/test-pages/door-long.html` (150
  galleries of 40 pictures each).
- **Claude's runs (user, 2026-11-26):** in Claude in Chrome on live sites (eporner, girlstop), not the test server;
  pornpics is refused to Claude. Measure with the trace (`hover-zoom:ahead-trace`, `docs/TESTING.md`). A new tab
  clears the script's memory; Chrome's image cache stays, so use listing pages not visited before for cold runs.

---

## 1. Pacing (every test depends on it)

1.1 **Picture start spacing.** On a fresh tab of a search page, wait 10 s, then run the 0.7 snippet.
    - **Expect:** `minGap` ≥ ~50 ms and a median in the 100–150 ms range. Claude's fixture run measured
      58 / 141 / 453 ms (min / median / max).
    - **Fail:** many gaps of 0–10 ms, meaning a burst.

1.2 **At most 6 originals in flight.** In the Network waterfall during an originals run (test 7.2), count
    the image bars open at any one moment.
    - **Expect:** never more than 6 for the script's originals. On a fast line, fewer overlap: a 100 ms
      download with a 125 ms gap finishes before the next one starts.

1.3 **Page read spacing.** Look at the `fetch` rows for gallery pages while counts run (test 2.1).
    - **Expect:** starts 300–800 ms apart, at most 4 open at once.
    - **Fail:** dozens of gallery pages starting within a second.

1.4 **A hidden tab pauses.** While pictures are loading, switch to another tab for 10 s, then come back.
    - **Expect:** no new requests start while the tab is hidden (requests already in flight may finish).
      Loading resumes within a second of coming back.
    - **Fail:** traffic carries on in the hidden tab, or nothing resumes on return.

1.5 **A refusal stops it** (only if it happens on its own; it can't be triggered on demand).
    - **Expect:** a 429 or 503 on a gallery page prints `gallery preload stopped: …`, and nothing more
      loads ahead on that page until a reload. The request log's `gallery` row shows the refusal.

---

## 2. Counts and the ▦ chip

2.0 **Galleries per site.** On a site never used before (or after deleting `galleryHosts` from the stored settings),
    open a results page of big-photo galleries.
    - **Expect:** no ▦ at first; within seconds a 3 s popup "Galleries turned on for this site" and the chips appear.
      The userscript menu shows "☑ Galleries on this site"; clicking it removes every chip at once, closes an open
      gallery, and says "Galleries on this site: off"; a reload keeps it off. Steam workshop pages never turn on.
    - **Fail:** chips on Steam mods; a site of big galleries that never turns on (debug: `galleries on this site:`).

2.0a **Clear this site's marks** (v0.576.0). On a results page with some ✓ ticks and ⤓ discs, right-click a ▦ chip.
    - **Expect:** a box "Clear this site’s ✓ and ⤓ marks?" with Clear, Cancel, ✕. A click outside (even on a card)
      only closes it — the page does not follow the link. Cancel / ✕ / Esc close it. Clear removes every tick and disc
      on the page, says "Marks cleared on this site", and they stay gone after a reload; another site's marks stay.
    - **Fail:** the browser's own menu, a click outside opening the card, or marks back after a reload.

2.0b **No ticks on categories** (v0.587.0). Open a category from a page of category tiles, wait 3 s, go back.
    - **Expect:** no ✓ or ✓✓ on any tile without a ▦ chip; galleries you opened keep theirs beside their chip.
    - **Fail:** a tick with no chip, or a gallery's tick gone after a reload.

2.0c **Galleries found on every results page** (v0.597.0). After Clear all stored data, open an eporner photo search, wait for the
     ▦ chips, then page 2 and 3. **Expect:** chips on each within about 10 s, also when the first galleries hold small pictures
     or load slowly. If not: Advanced → Activity → Copy; each "read … →" line says what was measured.

2.1 **Counts first, for every gallery.** On a fresh tab, without moving the mouse, watch the chips.
    - **Expect:** numbers appear on the chips, starting with the galleries nearest the middle of the
      screen and spreading outward, at the 1.3 pace. Counts keep coming during fast scrolls.
    - The number is `N+` when it came from the gallery page's HTML alone, and `N` once the gallery was
      read to its end (test 6.1).
    - Doors to another site (a different origin) get no count. That's by design.

2.2 **Grey until round 1 is in** (v0.388.0; round 1 = 10 since v0.418.0).
    - **Expect:** a chip's ▦ icon is grey until that gallery's first 10 thumbnails (round 1, or its whole first page, if
      smaller) have loaded, then it turns blue. A gallery with a broken thumbnail still turns blue. The open gallery's yellow ✕ is
      never grey.
    - **Fail:** a chip that stays grey after its gallery's thumbnails are visibly in (open the preview
      to check), or a chip that turns blue before any thumbnail request.

2.3 **The count is the gallery's own, and stays a gallery** (v0.405.0). eporner `/search-photos/standing/`:
    `standing-pose` (`PzRdoVKzNwD`) and `Standing DP's` (`Woq5tDLi910`).
    - **Expect:** their chips read 5 and 19, as the site's own badges do. The preview and the open gallery show the
      gallery's own pictures. Hover, leave and hover again 4+ times: the chip stays and the preview keeps opening.
    - **Fail:** 8 (the site menu's category tiles), or the chip vanishing after a hover (`door leads to: results`
      in the log). Before v0.405.0 both happened and stuck for the tab, even across a cache clear.
    - eporner, Chrome, v0.405.0: verified. Door kinds settled ~3 s after load; counts were read about one page every 0.5 s,
      done by ~14 s; thumbnails 30 per gallery (whole galleries under 30), ~110 ms each from a warm cache.

2.4 **A gallery's photos are pictures, not galleries** (v0.517.0). Any eporner `/gallery/…/` page.
    - **Expect:** no ▦ on the gallery's own photos (each links to its `/photo/…/` page); ▦ on the related-gallery cards
      below. Hovering a photo shows its full size (2592×1728-class, sharp), not the 296-wide thumbnail stretched.
    - **Fail:** ▦ on the photos, or a blurry preview with `hit (declared by the linked page)` naming a `_296x1000` file in
      the debug log. A rule learned wrongly before v0.517.0 goes after ~10 photo hovers or one click into a photo.
    - eporner, Browser pane, v0.517.0: verified. 20 ▦ on 20 related cards, none on 66 photos; photo 004 showed
      `…-004.jpg` 2592×1728 from the photo page's own markup.

---

## 3. Main page: rounds of 10 thumbnails + 1 original per gallery (v0.415.0)

3.1 **Order from the first gallery on screen.** Load a fresh tab and don't hover anything. Open the activity window.
    - **Expect, round 1:** from the first gallery visible on screen down the page, one gallery at a time, a header
      `Page: gallery N “…” — round 1: thumbnails 1–10 + full-size picture 1`, ending ✓ `11/11` with its time. With
      Endless on, this reaches the last gallery on the page before any round 2 starts.
    - **Expect, rounds 2 and 3:** then, from the same first gallery down, `thumbnails 11–20 + full-size picture 2`,
      then `21–30 + full-size picture 3` (galleries under that size skip the thumbnail part).
    - Galleries above the first one on screen get counts but no thumbnails.

3.1b **The next gallery after a preview.** Once the 3 rounds are done, open a gallery preview (5.1) on gallery N
    and move off it.
    - **Expect:** `loading ahead: the next gallery's first page, after a preview` for gallery N+1: the rest of its
      first page of thumbnails (beyond 30). Only when nothing else is waiting.

3.2 **A hovered gallery goes first.** On a fresh tab, hover a gallery near the bottom of the screen within
    the first second.
    - **Expect:** the first `Page: … round 1` header is for the hovered gallery, followed by the
      galleries below it.
    - Not tested before: whether a hover *after* loading has started moves the start point. By the spec
      a hover moves it only when scrolling stops (test 4.3).

3.3 **It keeps going down the page.** Leave a long search page alone for a minute.
    - **Expect:** `loading ahead: thumbnails` lines keep arriving, about one gallery every 4 s on eporner (measured
      cold, Chrome), until the last gallery. The chips below turn blue in order.
    - **Fail, already reported once and never reproduced:** all traffic stops for minutes, the galleries
      below stay grey, and a small scroll restarts it. If you see this, copy every `loading ahead:` line
      from the last 30 s **before** you scroll, and note whether a gallery or preview was open at the
      time. The suspect is a stuck gate in `galPreNext`.

3.4 **The page's own pictures first, then counts, then rounds** (v0.440.0, `docs/PRELOAD.md` M1). Fresh tab.
    - **Expect:** the full-size pictures of what is on screen and the next screen load first; `gallery count from
      its page` lines start only after them; `loading ahead: round {thumbs}` only after the counts. Each round is
      every gallery's next 10 thumbnails, then every gallery's next full-size picture (`round {orig: true}`).
      eporner, Chrome: L1 done 3.5 s, counts from 3.9 s (v0.440.0; the counts-before-rounds hold added after).
    - Once the 3 rounds are done, `loading ahead: the whole page` and the rest of the page's pictures load.

---

## 4. Scrolling

4.1 **Scrolling loads only what is on and near the screen** (v0.440.0, M4). Scroll down slowly.
    - **Expect:** `loading ahead: scrolling; only what is on and near the screen`. Meanwhile only round-1 thumbnails
      (`round {round: 1, thumbs}`) of galleries on screen or up to 2 screens below, their counts, and the full size of
      pictures in that window. No full-size gallery pictures, no rounds 2–3.

4.2 **Fast scroll past: what left the screen is dropped.** From the top, scroll quickly 5+ screens down.
    - **Expect:** one `loading ahead: the gallery loading left the screen; its waiting loads dropped` per job cut
      (not one per scroll event); requests in flight finish. eporner, Chrome (v0.440.0): verified, before the
      once-per-job fix (it then repeated every 200 ms).
    - **Fail:** the script keeps loading the galleries you scrolled past.

4.3 **Stop, wait 1 s for a hover.** After 4.2, stop scrolling and hover a gallery straight away, within
    about a second.
    - **Expect:** after about 1.25 s, `loading ahead: scroll stopped; from the hovered gallery`. The gallery
      preview opens on that cover at 500 ms, and the main page waits while any preview is up (`galPreNext`), so
      `loading ahead: thumbnails` for that gallery and the ones below come once the pointer leaves the cover.
      eporner, Chrome: verified (v0.404.0).

4.4 **Stop with no hover.** Repeat 4.2, then stop with the pointer on empty space.
    - **Expect:** `loading ahead: scroll stopped; from the first gallery on screen`, and loading restarts
      there.

4.6 **The bottom loads the next page** (v0.440.0, M5; not yet run live). Scroll to the bottom of a results page and stay.
    - **Expect:** no `idle, reading a count to its end` lines while at the bottom. Once this page's rounds and its
      remaining pictures are done: `next page: loading ahead its gallery lists, then 3 rounds`, the next page's
      `gallery count`-style list reads, then its rounds; no 20 % rule (nothing needs opening first).
    - Then go to the next page: its galleries open at once (lists read ahead).

4.7 **The right next page** (v0.460.0, shared finder, `docs/NEXT-PAGE.md`). On a site whose pager elides pages
    (`1 … 5 6 [7] 8 9 … 42`) go to a middle page, then 4.6.
    - **Expect:** the `next page:` line loads page 8 (debug log names the URL). On a page with no pager (or two
      different "Next" links) nothing loads ahead rather than a wrong page.

4.8 **The next gallery is ready when Endless gets there** (v0.464.0, L17a). Load all and Endless on. Open a gallery,
    step through its pages without hovering, and let Endless move on.
    - **Expect:** the next gallery's first page is there at once (activity: L17's job for the next gallery starts before
      "Open gallery: full-size pictures"). In the prediction log the `ready` after an `open` with `sw: 1` is under ~100 ms.
    - **Expect (v0.472.0):** the activity line "Next galleries: thumbnails … of the next gallery" ends **done**, not
      "stopped" after a few ms with 0 loaded (before, only "2 galleries ahead" ever loaded).
    - A click-open (not Endless) keeps the old order: this gallery's full size first.

4.9 **Learned places load first** (v0.464.0, L26). On one site, open 5+ galleries and in each preview the first and
    the last picture, then close it. Settings → Sites → Learned on this site: the "Gallery pictures you look at" row names them.
    - **Expect:** the next gallery opened loads those two originals first (activity line L26 done before L23); a
      preview of them is instant. Forget clears the row.

4.9a **Settings file** (v0.598.0). Settings → Advanced → Export settings; change a few options; Import settings… and pick the
     file. **Expect:** a question first, then every option and list as saved; Undo changes brings the present ones back; a
     different text file is refused.

4.10 **Anonymised export** (v0.464.0). Manager menu → Export all collected data, anonymised.
    - **Expect:** no site name, address, gallery title or file name anywhere in the file; `site1`, `title 1`, `file 1`
      instead, the same site keeping one number in every section. The plain Export all still has the names.

4.5 **Cut work is redone.** A gallery whose loading 4.2 cut short (its line says `cut: true`) gets loaded
    again later when you scroll back to it.
    - **Fail:** a gallery that stays grey forever after a fast scroll.

---

## 5. Gallery preview (`G13`)

5.1 **Opens after 500 ms.** Rest the pointer on a gallery cover.
    - **Expect:** after half a second, that gallery's first page of thumbnails is laid out around the
      cover, and the cover stays in place. There's no page bar, no picture bar, no controls and no
      strip. The storage readout (RAM / ahead / disk) shows at the cover's bottom right (v0.394.0).
    - **Fail:** it opens instantly, opens over a normal (non-gallery) picture, or shows any bar.

5.2 **Nothing in it is clickable or hoverable.** Move over the thumbnails around the cover.
    - **Expect:** no hover preview and no highlight. Moving off the cover closes the whole preview
      (5.3).

5.3 **Closes on leaving the cover.** Move the pointer off the cover. **Expect:** it closes at once.

5.4 **Closes on leaving the window fast** (v0.388.0–v0.389.0). Move from a cover straight out of the
    browser window, both within half a second of arriving on it and after it has opened.
    - **Expect:** it never opens after you've left, and an open one closes.
    - **Fail:** a preview appears once the pointer is outside, at the spot where it left.

5.5 **Closes on scroll.** Scroll the wheel while it's open. **Expect:** it closes and the page scrolls.

5.6 **A left click follows the link.** **Expect:** the preview closes and the browser opens the gallery's
    page, as with no script.

5.7 **Moving to the next cover switches it.** Move straight from one cover to the cover beside it.
    - **Expect:** the first preview closes, and after 500 ms the second one opens.
    - **Fail:** nothing opens on the second cover until you leave and come back.

5.8 **Middle-click opens the real gallery from it.** Middle-click the cover while the preview is up.
    **Expect:** the preview closes and the gallery opens (section 7). The chip does the same.

5.9 **No normal hover preview on covers.** **Expect:** a gallery cover never shows the ordinary enlarged
    picture preview, only the gallery preview (`P17`).

5.10 **The preview is not "seen".** Open previews of 3 galleries without middle-clicking.
    **Expect:** none of them gets the seen tick, and they stay in the endless queue.

5.11 **Keys and wheel stay the page's.** With the preview up, press PageDown.
    **Expect:** the page scrolls (and the preview closes, per 5.5).

---

## 6. Idle work

6.1 **Counts read to their end only when idle, last of all.** Leave a page alone until 3.1's two passes (and
    3.1b, if you previewed) have reached the end of the page.
    - **Expect:** `loading ahead: idle, reading a count to its end {href}`, one gallery at a time, and
      that gallery's chip goes from `N+` to its true `N` (e.g. `19+` → `40`).
    - **Fail:** this line appears while thumbnails are still loading, or a chip stays at `N+` forever
      after the page has been idle for minutes.

---

## 7. Opening a gallery (endless on, the default)

7.0 **Load all on (the default): every original at once** (v0.397.0, `G14`). Middle-click a cover (or click its gallery button)
    and don't hover anything.
    - **Expect** (v0.438.0, `docs/PRELOAD.md` M6): the main page's loading stops at once, counts included. No
      original starts until the page's thumbnails (and the next page's) are in; then `orig galp` for the page on
      screen, `orig galo` for the rest of the gallery (`gallery originals: done {pictures, found}` at the end), and
      only then the next galleries' thumbnails (`thumbnails of gallery N of the queue`). `gallery originals:
      restarted` (v0.398.0) is a run replaced by a newer one (layout, hover, page step), not a stop; `cut` is a stop.
    - **No empty page:** open a big gallery and PageDown at once, several times. **Expect:** each page's thumbnails
      fill before any original or next-gallery thumbnail starts (`hover-zoom:ahead-trace`: no `orig` or `thumb gal`
      start while that page's `thumb shown` loads are open, unless one hangs for 3 s).
    - **A hover jumps the queue:** hover a picture far down that hasn't loaded yet. **Expect** (v0.443.0, M8): no
      new `orig` starts between the pointer resting on it and its preview showing; then `a preview; originals around
      picture N`: `orig galh` for the 3 either side, before anything else.
    - **A hover or page step stops downloads mid-way** (v0.444.0): with Load all running on a big gallery, rest on an
      unloaded picture, then PageDown. **Expect** (debug): `cancelled in flight: N (a hover)`, then `(a page step)`;
      the activity window says `Stopped N downloads mid-way`; under the full-size job those pictures read `⏸ stopped
      mid-way (a hover came first), loads again later` — **never** `✗ no full size found` (v0.445.0); later every
      picture still gets its blue corner. A page step also stops the left page's unfinished thumbnails (`⏸ thumbnail
      stopped`); stepping back to that page draws them.
    - **Saving pauses for a hover** (v0.445.0): ⤓ a big gallery, then rest on an unloaded picture. **Expect:** the
      saving count stops rising until that picture (and its ±3) are in, then goes on; no file is saved twice and none
      is listed as failed for it.
    - **A gallery preview on the results page comes first** (v0.445.0, M3): while the page's rounds load, hover a
      door until its preview opens. **Expect:** activity `M3 – Gallery preview` over `M1`; the round under way ends
      `stopped`, and is done again later; the preview's thumbnails load before any other round or count starts.
    - **Next gallery paints at once** (v0.445.0): with Endless, let the next galleries load, then step past the last
      page. **Expect:** every thumbnail of the new gallery appears in the same moment, not one by one.
    - **Crossing cells is not a hover** (v0.443.0): sweep the pointer across a row and stop on one. **Expect:** one
      `act preview` (the one stopped on), not one per cell crossed; the prediction log shows one `pv`.
    - **Page steps re-queue it:** PageDown. **Expect:** `orig galp` for the new page first, then the next galleries'
      thumbnails, then `orig galo` for the rest (M7). PageUp: the page's originals from its last picture backward (M9).
    - **Next gallery:** step past the last page into the next gallery. **Expect:** its originals start from its
      picture 1.
    - **G: holds it** (v0.434.0, Endless on): press G: on the strip's page row before hovering anything. **Expect:**
      `loading ahead: G: pressed, originals wait for a preview`, and no more `orig galo` starts. G: ▶ into the next
      gallery: still no originals. Hover a picture: originals start from it and then load all. Press P: on a gallery
      not previewed yet: `P: pressed, Load all goes on`.
    - **No more than 5 galleries ahead:** G: ▶ four times. **Expect:** `ahead: 5` in every `thumbnails of gallery N of
      the queue` line, never 10.
    - **Last loads no next gallery:** cycle the Endless box to Last. **Expect:** no new `thumbnails of gallery N of the
      queue` lines; back to off/Endless, they resume.
    - **A browse brings its page's thumbnails:** start a browse on page 1 of a long gallery and let it run
      past page 2, then close it. **Expect:** the page it closed on is full, not filling in.
    - **Nothing moves while loading** (v0.435.0, `G16`): open a big gallery on a slow site and keep the pointer still
      over a thumbnail in the first rows. **Expect:** no thumbnail on screen ever shifts; rows appear whole, one
      after another (or, where the site gives sizes, every place at once and pictures fading into them).
    - **Prediction log:** after a few galleries and page steps, the manager's menu → *Export all collected data*.
      **Expect:** a save dialog for `hover-zoom-data-<date>_<time>.txt`; its Prediction log section has lines with
      `open`, `page`, `ready`, `pv`, `gsum`, `sum`, and no address, site name or file name anywhere.
    - **Collected data** (v0.462.0, Settings → Advanced): five rows, each ☑ · count · Copy / Show /
      Export / Clear. **Expect:** an empty log's buttons are greyed; every Clear and Clear all asks first; Export all
      saves one file with a section per log. Untick Activity and reload: Activity stays `empty` and the activity
      window gets nothing.
    - **Memory full:** on a gallery bigger than the memory cap (Settings → Advanced → *Memory for an open gallery*; set it
      to 64 to try it), **expect** `memory keep: dropped …` and then `gallery originals: memory full`, and no more
      original requests until you page on. Then run the browse on past where the cap filled (fullscreen, a few
      hundred pictures). **Expect:** no `The picture on screen lost its kept copy` warnings in Activity, no picture
      flashing stretched to the next one's shape, and steps marked "already loaded" appear at once (v0.518.0).

7.1 **Load all off (data saver): 2 galleries of thumbnails ahead, no originals.** Untick Load all in the right-click menu, close the
    gallery, then middle-click a cover and don't hover any picture.
    - **Expect:** the main page's loading stops at once. Then
      `loading ahead: thumbnails of gallery N of the queue {href, ahead: 2}` for the next 2 galleries:
      thumbnails of their first 2 pages, and **no originals**. eporner, Chrome: verified (v0.397.0).
    - Tests 7.2–7.7 are data-saver tests unless they say otherwise; tick Load all (right-click menu) again afterwards.

7.2 **A hover loads the 3 either side** (v0.438.0, M8; until v0.437.0 it loaded 2 pages on). Hover picture 8.
    - **Expect:** `loading ahead: a preview; originals around picture 8`, then originals of 9, 7, 10, 6, 11, 5
      (`orig galh`), and nothing more.
    - At the end of the run: `gallery originals: done {pictures, found, bytes}`.

7.3 **Hovering inside what is loaded doesn't restart it.** After 7.2, hover picture 9.
    **Expect:** a new run only for the pictures not loaded yet (12); hovering 8 again: no new `a preview` line.

7.4 **Hovers find the originals ready.** After 7.2 finishes, hover pictures 5–11 one after another.
    **Expect:** each preview shows the full-size picture at once, with no loading ring.

7.5 **The ahead ramp: 2 → 5 → 10.**
    - **Expect:** a forward page step (PageDown or ↓), or reaching the 2nd gallery of the queue, raises
      `ahead` to 5. Reaching the 3rd gallery raises it to 10. Each raise prints `thumbnails of gallery N
      of the queue` lines for the newly covered galleries.

7.6 **A page step loads no originals** (Load all off). After 7.2, press PageDown, then PageUp.
    - **Expect:** no new original requests (in-flight ones finish); the next galleries' thumbnails continue.
    - Hovering a picture on the new page loads its 3 either side (7.2's line again).

7.7 *(retired v0.438.0: a backward page step no longer loads the 5 before it; M9 loads the page on screen from its
    end backward, with Load all on — see 7.0.)*

7.8 **Browse: originals run ahead of it.** In a gallery, start the browse (⛶ on the clicked
    picture's bottom right) and step forward with → or `]`.
    - **Expect:** originals load from the browse's picture through 2 pages on and move along with it.
      Each picture shows at full size at once. Browse steps never trigger the 7.6 "skipped" rule.

7.9 **Browse backward.** In the browse, step back with ← or `[` several times.
    - **Expect:** the 5 pictures behind load first, following you as you keep going back, and forward
      loading resumes when you go forward again.
    - Not verified by Claude.

7.10 **Reaching the end of a gallery.** In the browse, run to within 2 pages of a gallery's end.
     **Expect:** the next gallery's first page of originals starts loading, so the step across galleries
     (`G12`) shows full size at once.
     - eporner, Chrome (v0.405.0): verified. In a 19-picture gallery the next gallery's originals were loading from its
       picture 1, and its picture 1 came from the preload buffer at 1280x1920.

7.11 **Closing the preview doesn't stop originals.** Hover a picture (7.2), then move the pointer between
     pictures so no preview is up. **Expect:** the originals run carries on.

7.12 **Closing the gallery drops its queue.** Press Esc (or the chip's ✕) in the middle of a run.
     - **Expect:** no more original or queue-thumbnail requests start. The main page resumes
       `thumbnails and first originals` from the first gallery on screen.
     - If the browse showed pictures loaded ahead, you'll see
       `loading ahead: originals shown that the browser kept {kept, of}` (test 10.1).

7.12b **Cover border and ready corners** (v0.445.0). Open a gallery from its cover, then let Endless move to the next one.
     - **Expect:** a blue border inside the picture the cover shows (any page it is on, and in each gallery Endless
       moves to), the same size as its row's other pictures; a blue corner bottom-right on each picture whose full
       size has loaded, the cover's too, growing as loading goes on. Hover a blue-cornered one: the full size shows at
       once, no ring. Right-click menu → the two "Mark …" items turn each off and on at once.
     - **Red corner:** a picture whose full size genuinely failed (not one stopped mid-way) gets a red corner, and its
       activity line is red with `thumbnail:`, `its link:`, `tried:` and `on:` lines under it; the job and moment
       headers above it turn red while closed.
     - **Fail:** a border on a picture that is not the cover, a row taller with the cover in it, or a blue-cornered
       picture that still shows the loading ring.

7.12c **↗ on the corner card** (v0.445.0). Hover ↗. **Expect:** its tip names the gallery page's title (once read),
     says click opens / right-click copies, and shows the address. Right-click it: `Copied`, and the address pastes.

7.12d **Activity checklist** (v0.445.0). Open the activity window, open a gallery, step a page, hover a picture,
     close it. **Expect:** one block per moment (`M6 – You opened a gallery`, `M7 …`, `M8 …`, `M14 …`), each with its
     numbered lines: ✓ done, … running, – skipped (with why: Load all off, Endless off, not built), ⏹ interrupted by the
     next moment (named), · not tracked. ▸ on the header shows the jobs that ran in it. Copy / Export include the
     checklist and every open (Copy) or every (Export) box.

7.12e **A hover stops only what it must** (v0.452.0). Open a gallery with Load all on, wait until every original is
     in, open the activity window, hover several pictures. **Expect:** no new `M8` block, no `Stopped N downloads`
     line, nothing ⏹ in the open moment. Hover a door whose gallery preview was shown before: no `Stopped` line.
     A running line the next moment shares shows ↓ (carries on under Mx), not ⏹. **Fail:** each hover adds an
     `M8` block or marks the next galleries' lines interrupted.

7.12f **The count before the list** (v0.453.0). On a site whose gallery pages state their size ("240 photos"), open
     three galleries and let each read to its end (strip loses its `+`). Then in a fresh tab of the results page.
     **Expect:** chips show the full count (no `+`) before any gallery is opened; an opened gallery's strip shows the
     full count and pages at once; with Load all off it reads past its page only when you step past what it holds.
     **Fail:** chips stay `N+`, or a gallery stops short of its stated count.

7.12g **Clips load in full** (v0.457.0). Load all on; open a gallery with clips (cells labelled `clip`). **Expect:** in
     the activity window `Upgrade clips on the page on screen` runs before `HQ, page on screen` and shows `✓ clip loaded
     in full`; each clip then plays muted and looping in its own cell, with the blue corner; hovering one plays at once.
     Load all off: hover a clip, move away without hovering anything else — it finishes loading and plays in its
     cell. **Fail:** a clip cell stays a still with no blue corner, or the line says `not built yet`.

7.12i **Leaving a hover early keeps its download** (v0.458.0). Load all off, open a gallery, rest on a picture
     until the spinner shows, move away before it appears. **Expect:** a moment later the cell turns blue, and hovering
     it again shows it at once. An animated GIF hovered that way starts playing in its cell. **Fail:** the cell stays
     plain, or the next hover downloads it again.

7.12h **The shade's corners** (v0.456.0). Open a gallery on a bright page. **Expect:** around all four rounded corners
     of the corner picture the page is dark like everywhere else. **Fail:** a bright wedge at a corner.

7.12j **A hover loads its neighbours first** (v0.459.0, L10). On a page of single pictures, scroll a few screens down
     (past what loaded on arrival) and hover one in the middle of a row. **Expect:** the pictures beside it turn up in
     full first, nearest first, then the rest of the section on screen; hovering a neighbour shows it at once.
     **Fail:** they fill in from the top of the section down.

7.12k **The next results page's own pictures** (v0.459.0, L8). On a results page with galleries and single pictures,
     scroll to the bottom and wait. **Expect:** in the activity window, under M5, `Next page: full size of the N pictures
     near its top` comes before the next page's gallery rounds; on the next page those pictures preview at once.

7.12l **G: loads the next gallery before this one's next page** (v0.459.0, M10). Endless on, open a gallery, press G:,
     step to the next gallery. **Expect:** `Open gallery: thumbnails of its first page` (not "first 2 pages"), then
     `Next galleries: thumbnails …` for the gallery after it, and only then `more thumbnails` for this gallery's page 2.
     **Fail:** page 2's thumbnails never load, or load before the next gallery's.

7.13 **A missed original is tried again** (v0.395.0). On a site where some originals fail (`found` lower
     than `pictures` in 7.2's `done` line), close the gallery and open it again, then hover.
     - **Expect:** the second run's `found` is equal or higher; the misses were tried again, not skipped
       for good.
     - **Fail:** each hover fetches its own original one at a time (the girlstop report).
     - Not run: on eporner every run found all its originals (5/5, 7/7), so there was nothing to retry.

---

## 8. Endless off

Turn off ☐ Endless at the clicked picture's bottom left (or in Settings), close the gallery, and use a fresh
tab.

8.1 **Main page.**
    - **Expect:** originals only for the first gallery on screen, and thumbnails for the 3 galleries after
      it. Then loading stops (no more `thumbnails…` lines).
    - eporner, Chrome (v0.405.0): verified. Thumbnails for g1–g4, 2 originals for g1, then idle.

8.2 **The 40 % rule.** Open (middle-click) galleries until 40 % of the page's galleries carry the seen
    tick, closing each one.
    - **Expect:** once you're past 40 %, the main page goes on loading thumbnails and 2 originals for
      every gallery below, as in 3.1.
    - eporner, Chrome (v0.405.0): verified. With 11 of 27 seen, thumbnails loaded for g12 with the anchor at g5.

Turn Endless back on afterwards.

---

## 9. Storage readout (v0.394.0) and the memory keep (v0.397.0)

9.1 **Expect:** three lines at the bottom right of the gallery's picture:
    - **RAM:** gallery originals this script holds in memory (exact bytes).
    - **ahead:** an estimate of the pictures loaded ahead, from their pixel counts (over-counts JPEGs about 3×).
    - **disk:** the whole site's storage, as the browser reports it.

    It updates every second while a preview or gallery is open. During 7.0, RAM should climb. It disappears when
    everything closes.

9.2 **Nothing overlaps at the smallest size.** Drag a corner of the clicked picture to make it as small as it goes,
    then hover it. **Expect:** it stops at 160×134 (the picture, without the strip); ⓘ ↗, ⤓ ✕, the R/P/D readout
    (spelled out while hovered), ☐ Endless, ☐ Fullscreen all clear of each other and clickable (no ☐ All since v0.433.0).
    - Without Ctrl the drag snaps, and stopped at 239x157 here; hold Ctrl to reach the minimum.
9.2b **Last page.** Page to the end of the last gallery. **Expect:** no ✕ beside ▶ until then; the totals stay
    normal colour; ▶ shows "No more pages" in red for 2 s and brings up ✕ beside it, which closes the gallery; ◀
    hides ✕ again. Both strip rows are the same height. Unhovered: only ✕ shows on the picture, at 60 % (the R/P/D
    readout hides too).
9.2c **Typing a number blocks previews.** Click the page number ("Page: [n] (n/N)"), then move over thumbnails.
    **Expect:** no preview opens until the box closes.
9.2a **Jump box.** Click the pressed P: on the page row, then click a thumbnail without typing. **Expect:** the box
    closes and nothing else happens. Click G: (it presses), click it again, type 2, click away. **Expect:** gallery 2
    opens and the click does nothing more. Open either number box and click its own row beside the field: the box
    closes and the click does nothing else (v0.432.0).
    - eporner, Chrome (v0.405.0): verified. The frame is 196x130 (picture 190x124 inside the border); each control
      hit-tests as itself, and the gaps are 3 px or more.

9.3 **The whole gallery loads and stays** (v0.593.0). Open a long gallery with Load all on, start the fullscreen browse, skip
    20–30 pictures ahead quickly, then wait. **Expect:** it loads from where you are to the end, then everything behind you;
    after that every picture, both ways, shows at full size, also after 5+ minutes. A picture slow to draw may show its
    thumbnail for a moment, never for good. A gallery bigger than "Memory for an open gallery" keeps the nearest pictures.

## 9b. Same control, same behaviour (v0.426.0)

9b.1 **Every page step closes the preview.** In a gallery of 2+ pages, start the browse (fullscreen too), then
     press ↓ (or PageDown). **Expect:** the preview closes and the next page shows. Again with a typed page number
     (click P, type 3, Enter). On a page with the widget's page row, the same with ↓ and ▶. A typed *picture*
     number still moves the browse instead.
9b.1r **A server that refuses for a while** (v0.585.0). Restart `test-server.py`, open `test-pages/door-flaky.html`, open
     the first card's gallery, press › once, then touch nothing for 40 s. **Expect:** the activity window says "the full
     size did not answer, asked again in 30 s", then "✓ full size" for the same pictures; stepping on shows each one
     sharp at once. The same on `test-pages/page-flaky.html` with the page widget's ›.
9b.1x **Remembered counts** (v0.586.0). On a gallery site let the counts settle, close the tab, open the page in a new one.
     **Expect:** chips and counts at once. Leave it idle: the activity window shows up to 3 "Checking a remembered picture
     count", and no more if none changed; if one did, all of the page's, the old numbers staying until each new one. Middle-click
     a gallery that has grown: its new pictures join it, and after closing it the others are checked. In privacy mode: a new
     tab starts from nothing.
9b.1y **Chips on coming back** (v0.594.0). On a gallery site whose cards had chips, open a gallery's page, press Back (or reload the results).
     **Expect:** each card's ▦ shows as its picture appears, not a second or two later.
9b.1s **Screen-size pictures** (v0.595.0, `E87`). In a gallery of very large pictures, open one and flip with → at your usual speed. **Expect:** each
     shows at once, as sharp as before. Zoom in with the wheel: at some point the ring turns bottom right, then the picture sharpens without
     moving. Zoom out, flip on. Save one: the file is the full size.
9b.1c **Cursor on a preview** (v0.548.0, `E40`). Pin a picture: **Expect** the plain arrow over it, zoomed in or not, and on its status bar; a resize arrow on its edges. Keep the mouse still over it 2 s: **Expect** the cursor disappears; any move brings it back.
9b.1w **Gallery widget look** (v0.552.0). Hover the clicked picture. **Expect:** ↗ and ⤓ are line icons like the preview bar's; ☐ Fullscreen bottom right, ☐ Endless bottom left; hovering one spells it out. Rest on ⤓: its tip names Settings → Saving and goes by itself after a few seconds; the page widget's number tip too.
9b.1m **A closed gallery marks its card** (v0.553.0). Open a gallery, close it with ✕. **Expect:** the picture flies back and its card keeps a border in the edge colour; point at the card: the border goes. A hover look that closes leaves none.
9b.1z **Wheel: zoom over a preview, flip over the widget** (v0.554.0). Gallery open, ☐ Fullscreen ticked. Hover a thumbnail, scroll over its preview: **Expect** it pins in the window (not fullscreen) and zooms; more scrolling zooms, the picture number stays. Scroll over the strip: it flips. Close the preview, scroll over the strip: a preview opens fullscreen and flips; scroll over it: it zooms. Hover a thumbnail and click instead: it pins fullscreen. Untick Fullscreen: click and wheel both pin in the window. Outside a gallery, a fullscreen preview zooms on the wheel too.
9b.1v **Move the widget** (v0.555.0). Drag the page widget: **Expect** it stays put. Right-click it → Move the widget…: the page dims, dashed lines mark the centre, edges, status line and other widgets, a panel explains with Cancel / OK. Drag the widget onto the panel: the panel jumps to the bottom right (or top left). Resize the window: the lines follow, nothing breaks. Esc: the widget goes back. Again, drop it somewhere and press OK (or Enter): it stays there after a reload. No button on the widget acts while moving.
9b.1n **Gallery start memory, Fullscreen box, menu** (v0.559.0). In a gallery, pin a picture past the page's
     first, close it. Within 10 s click the corner picture: **Expect** the browse starts at that picture. Close, wait
     10 s, click: it starts at the page's first. Close, move the pointer onto the bordered cell (the border goes),
     click: the page's first. Hover the corner picture: ☐ Fullscreen sits bottom-left above ☐ Endless, both work.
     Right-click it: no Endless choices, no ↗ / ✕ / ⓘ items; Load all, Move and size…, All settings remain.
9b.1g **Move and size the gallery picture** (v0.556.0). Drag the corner picture more than 10 px: **Expect** it does not move and nothing opens or closes; a press that wanders under 10 px still clicks (and twice, double-clicks) (v0.557.0). Right-click it → Move and size the gallery picture…: dim, dashed row lines, yellow corner dots, panel with Portrait / Landscape. Drag it and drag a corner: it moves along the rows and goes 1 or 2 rows tall; the panel gets out of its way. Press Portrait: it takes the portrait place and size; set that too. OK. **Expect** a landscape gallery and a portrait gallery each open at their own place. Esc instead: everything as it was. The strip cannot be dragged off.
9b.1t **Timing box in a gallery** (v0.547.0). Open a gallery, right-click its ▶, click the box's up/down arrows and type in it, with and without a slideshow running: **Expect** the seconds change and the gallery stays open; a press outside the box only closes the box. With a slideshow running and the pointer on the box (over the page row) (v0.551.0): **Expect** the preview stays in view, the slideshow keeps stepping, and a shorter time shortens the wait already running (its ring jumps ahead).
9b.1a **Two fullscreens** (v0.539.0, `G17`). Open a gallery. Click the clicked picture once: **Expect** after a
     moment the preview opens, flying out of its thumbnail; click again: it closes and flies back. Press the preview's
     ⛶: the picture fullscreen; close it (✕): the gallery is windowed again. Double-click the clicked picture:
     **Expect** the gallery fullscreen and no preview; pin a preview, close it: still fullscreen; ↓ / ▶ on the page
     row: still fullscreen. Double-click: fullscreen ends, the gallery stays open. Tick ☐ Fullscreen (bottom right, v0.552.0): **Expect**
     it ticks; nothing else happens. Pin a picture: it goes fullscreen.
     Click the clicked picture: the preview closes; click again: it opens fullscreen. Double-click the clicked picture
     while it is up: the gallery's fullscreen comes on under it; close the preview: still fullscreen. Untick it:
     the open fullscreen preview goes back to the window (v0.549.0); press it again: that preview goes fullscreen; pins open in the window while unticked. Reload: the switch is as you left it (v0.540.0). Windowed, tick Fullscreen and click the picture: **Expect** the browse fullscreen and the gallery under it
     NOT fullscreen once it closes. With a fullscreen browse up, ✕ on the clicked picture once: **Expect** everything
     closes, back on the page of galleries. `f` does nothing (v0.474.0). Throughout, the thumbnails and the clicked picture
     keep one size windowed and fullscreen (only how many fit changes), and a corner drag resizes it in fullscreen too.
9b.1b **Skip a switching gallery** (v0.470.0, `G18`). Endless on, on a gallery's last page, press ▶ and, before the next
     gallery shows (a gif/video one is slowest), ▶ again. **Expect:** the second press moves straight on to the gallery after
     it, with "Skipped … before it showed" in the activity window, and "Stopped N downloads mid-way: you skipped its gallery" if any were loading.
9b.2 **No more pages, on a page too.** Scroll a page with the widget's page row to its end; press its ▶.
     **Expect:** "No more pages" in red for 2 s, then the page number again.
9b.3 **Zoom box acts like the number boxes.** Pin a preview, click its zoom %, then click the picture without
     typing. **Expect:** the box closes; the picture does not move, zoom or play. Type 150 and click the picture:
     150 %.
9b.4 **No previews while typing in Settings.** Click into a number box in Settings, then move over a thumbnail.
     **Expect:** no preview until you click elsewhere.
9b.5 **One label per setting.** Right-click the widget on a page with galleries: only Endless mode, Load all of a
     gallery's originals when it opens, and All settings… (v0.503.0). The manager's menu reads ☐ Enable debug mode with no
     activity window, exports or Draw where browsing stops; tick it and those four appear below it (v0.512.0).
9b.5b **Privacy mode.** Settings → Privacy → Privacy mode ☑ for 30 minutes. **Expect:** "On until hh:mm";
     Advanced's log ticks greyed out; look through a gallery, reload: no new tick on it. At the end time,
     with the page in view, a note bottom-right counts down 30 s; *Keep it on 30 more minutes* extends it;
     left alone it turns off, with no system notification and nothing in the taskbar. In a private window:
     "On: this is a private window" (Tampermonkey; LibreWolf: shown locked on, user 2026-12-01).
     v0.507.0: manager menu *Turn on privacy mode…* → popup; pick *until I turn it off*, tick Reminder colour →
     menu reads *Turn off privacy mode*, every blue accent mauve (chips and their counts, preview frame, widget,
     settings, the gallery's corner picture), no end note ever. Passed in Chrome 2026-12-01 except the menu.
     Look through a new gallery, go back to the list: its tick is **mauve**, older ticks green; reload: still
     mauve; close the tab and reopen the list: gone. Activity: clear it, hover a few pictures: no new lines;
     its Diagnostics tick shows unticked. Activity window ends with a centred note on what it keeps.
     v0.512.0, Dark Reader on: with the reminder colour on, reload: accents are true mauve (not dark purple);
     turn privacy off: every accent back to blue at once.
9b.5d **A middle-click save shows its progress** (v0.513.0). Convert on save set to PNG. Hover a video on
     pmatehunter.com/sort/videos/, middle-click it. **Expect:** "Saving…" at the pointer; the widget's ⤓ ring
     fills; opened, the Downloads window has a row with the file name, a bar and "x of y MB · speed · time left"; the network carries one download only (no 2-minute silent wait first);
     ✕ stops it ("Stopped"), a second middle-click then starts it again; left alone it turns green "Saved". Pin
     the video: the seek bar is blue where buffered and grey elsewhere (v0.514.0) — played through, all blue; skip
     ahead and it shows blue, grey, then blue again round the playhead.
9b.5f **Downloads window** (v0.515.0). ⤓ a gallery. **Expect:** nothing on the page but a ⤓ ring on the widget and on
     that gallery link's ▦ pill; each opens the window (the widget's closes it again); the manager menu says
     "Downloads (saving)". With a gallery open, its own ⤓ "n / N" opens the window. Drag the window by its title over
     pictures: no preview opens. Make one fail (offline): a note bottom-right with "Open downloads" for 8 s.
     Mid-queue, manager menu → Disable for this site (v0.533.0). **Expect:** the toast ends "· its downloads carry
     on"; the widget goes, the menu still says "Downloads (saving)", and every picture still saves.
9b.5h **Downloads manager** (v0.558.0). Press a gallery picture's ⤓. **Expect:** the Downloads window opens with its
     Download button under the pointer; ticks Gallery images, Gallery videos (on) and Everything else on the page
     (off), remembered after a reload; with no gallery open the two gallery ticks are grey. Untick Gallery videos,
     Download on a gallery with clips: the clips end as "left out". Tick only Everything else on the page on a page
     with pictures and a video: a "Page: …" entry saves them all, banners and the gallery's own left out. Mid-run:
     Pause → Resume holds and goes on (nothing saves while paused); Cancel (no question) strikes the name red,
     Resume goes on. A finished entry says "100 % · N pictures" in green; one with failures: click it to list
     them; right-click a failed one → address, file name (click copies) and gallery page (click opens). A
     middle-click save stays listed after it ends. Newest on top; Clear history empties all but running/paused.
     In privacy mode: entries go when privacy mode ends, and Forget clears them. The widget's ⤓ ring is always
     there and turns once per saved picture.

9b.5i **Downloads manager, entries and the page scroll** (v0.562.0). Start a gallery download. **Expect:** the entry
     reads "site — gallery title", a long one cut in the middle (hover: the whole name); Pause, Cancel and ✕ on the
     right. Click the entry: every file with its name, a bar under the ones downloading, Downloading (blue) /
     Pending (grey) / Saved (green), and Pause, Cancel, ✕. **Pause** the entry: all stop, all say Paused (yellow),
     the button says Resume. **Resume** one file: only it downloads. **Cancel** the entry: everything stops, that one
     too; unsaved files say Cancelled (red), saved ones Saved; Resume on the entry or on one file downloads again.
     Cancel one file, Pause the entry, Resume it: that file is skipped. ✕ two files: they vanish and are never saved.
     ✕ on a running entry asks "stops all pending downloads…" (Confirm / Cancel); on one with failures asks about
     Retry failed; on a clean one goes at once. Right-click a saved file → **Download it again**: a second copy lands
     with a new name. Drag the window's bottom-right corner: it widens. **Clear history**: sits left of ✕ with a border, asks first with the "also take the saved ⤓ marks off"
     box; ticked, the blue ⤓ marks leave this page's pictures (and other sites' after a reload). With a gallery open,
     tick all three and Download: **one** entry, the page you are on does not move; the entry also holds the other
     pictures of the gallery's page. In the open gallery, scroll the Downloads list with the wheel; drag either bottom
     corner: it resizes and stays under the pointer; it opens wholly on screen. Right-click a file: copy its page.
     (v0.565.0) While files download, expand an entry and scroll down its files, by wheel and by dragging the bar:
     it stays where you left it (it jumped back to the top). Make the window taller: the file list fills it.
9b.5j **Move mode** (v0.560.0). Gallery picture → right-click → Move and size. **Expect:** dashed lines at once (no
     drag needed), the picture bright and the rest dim, no flashing while the pointer crosses it. Drag: any edge snaps
     to any line; a corner sizes it freely, snapping to lines; Ctrl held: no snap, and Ctrl never closes the gallery.
     OK, close and reopen: same place and size. Close the gallery during move mode: reopened, the old place is back.
     With Dark Reader on: the panel's buttons are dark, like the rest. Fullscreen / Endless boxes: one word each, no
     wider on hover.

9b.5k **Gallery hover blink** (v0.560.0). In a gallery, hover pictures one after another. **Expect:** each preview
     appears without a blink. Opening a browse or fullscreen preview no longer flies out of the thumbnail; closing
     one still flies back. If it still blinks: debug on, send the `cover kept` / `window shown after decoding` lines.
9b.5l **Close delay** (v0.561.0, 250 ms fixed v0.566.0, `E85`). On a page of thumbnails (Google Images), sweep the
     pointer from one picture to the next. **Expect:** the preview never goes blank between them; it switches straight
     to the next picture (no fade). Into a gap between pictures and resting: it closes about ¼ s later. It closes
     **at once** when the pointer goes above the top row of results (onto the chips or search bar), below the last
     row, near any edge of the window, near the ◀ ▶ widget, or out of the window. In a gallery: from a cell onto the
     clicked picture or its strip, at once. A click on a link right after leaving a picture works (not eaten).
9b.5e **⤓ saves a large video** (v0.514.0). ⤓ a gallery holding a video over 50 MB on pmatehunter (~400 KB/s cap).
     **Expect:** it saves after several minutes, not "no answer in 120 s"; unplug the network mid-file: it fails
     about 2 minutes later with "no bytes arrived for 120 s".
9b.5g **Split video saves** (v0.532.0). On a site with a speed cap per download (pmatehunter), save a large video
     (⤓ or middle-click) and watch its row in the Downloads window. **Expect:** after the first few MB the speed
     roughly triples or quadruples; the file plays. Privacy → *Open…* lists "Sites that take videos saved in pieces"
     with the site as `yes`. If the site refuses (`off`), the save still finishes at the old speed.
9b.5c **Forget and stored data.** Privacy → *Open…* lists each record with its size; View shows it, Delete
     removes it, Close reloads the page. *Forget → Last hour* after looking through a gallery: its tick is gone
     after the reload, older ticks stay.
9b.5d **Run switch.** Sites: add a site, switch Run to "Only on these sites". **Expect:** a question offering
     to save a copy and empty the list (Cancel keeps both as they were); then a note pointing at Privacy.
     A site turned off records nothing: visit a gallery on it, nothing new under Privacy → Open….
9b.5a **Settings tabs.** Open Settings: tabs Preview · Browse · Galleries · Saving · Sites · Privacy · Advanced,
     and ? in the title bar. **Expect:** a row's tip shows over its label's words only, not the empty
     space beside them; Show previews → Only while a hotkey is held shows the key select on the same
     row; Saving → Convert to JPEG shows a row of format ticks with JPEG unticked and greyed out,
     Don't convert hides it; ? shows the help and a second
     press goes back to the tab you were on; reload with the panel open and it comes back on the same tab. The gallery's menu ends with "ⓘ What the buttons and numbers mean", which opens the ⓘ box.
9b.5w **Wikipedia video** (v0.544.0, `E84`): on en.wikipedia.org/wiki/Red_panda hover the bamboo video. **Expect** the poster in the preview, then the video playing (1920×1080); dismiss it and click the page's video: **Expect** Wikipedia's own player opens. Local copy: `test-pages/wiki-video.html`.
9b.6 **◀ ▶ have no tooltips** on either widget; the widget has no ⇅ button (v0.542.0).
9b.7 **Destructive buttons ask.** Settings → Reset to defaults, the request log's Clear, a learned-gallery Forget:
     each asks first; Cancel leaves everything as it was.
9b.8 **Edit as text** on any Settings list. **Expect:** only the text box shows (no entry list or add row); Done
     brings them back. (v0.427.0)
9b.9 **The wheel over the right-click menu** does not scroll the page behind it. (v0.427.0)
9b.10 **Close never vanishes.** Pin a preview and let its bar fade. **Expect:** the corner ✕ stays at 60 %, full and
     red on hover. On a gallery's picture, unhovered: ✕ at 60 %, full while the picture is hovered. (v0.428.0)

## 9c. Last, the P: / G: switch, pictures left (v0.430.0)

9c.1 **Counts.** In Endless, the page row reads "P:2/5 (248)" (this gallery's pages, the queue's in grey) and the
     picture row "41 / 90 (12,574)", centred, totals in grey. Endless off: "41 / 90" alone.
9c.1b **Small pictures are not made taller** (v0.431.0). Shrink the clicked picture as small as it goes (Ctrl), with a
     portrait gallery too. **Expect:** neither strip row is cut off; the box widens with dark bars beside the picture
     instead of the picture growing taller.
9c.2 **P: / G:.** P: is pressed (dark, bold) when a gallery opens. Click G: — it presses; the page row's ▶ ◀ now open
     the next / previous gallery at its first page, closing any preview; ↑ ↓ PageUp PageDown still step pages. At the
     queue's end ▶ shows "No more galleries". Close and reopen: P: is pressed again.
9c.3 **Last.** Click ☑ Endless once: it turns yellow and reads Last, and stays shown when the picture is not hovered;
     the picture count turns yellow. Go to this gallery's last picture (fullscreen too) and press → several times. **Expect:**
     it stays there with "End of this gallery: stopped (Last)"; the next gallery is not opened (no seen tick on its
     card). The page row's ▶ on the last page shows "No more pages". Close the gallery and open another: the box
     reads Endless (blue) again. A third click on the box turns Endless off; a fourth back on.
9c.4 **Right-click menu** with a gallery open: three dots — Endless mode, Endless mode: stop after this gallery
     (Last), Endless mode off — matching the box.
     - Claude, Browser pane, `door-whole.html` (v0.430.0): 9c.1–9c.3 verified (not fullscreen, not the menu).

## 10. Did the files loaded ahead survive in the cache?

10.1 After a browse run over pictures loaded ahead (7.8), close the gallery.
     - **Expect:** the console line `originals shown that the browser kept {kept, of}`, and a request-log
       row `aheadwarm` with `of` requests, `kept` of them OK. "Kept" means the picture showed in under
       500 ms.
     - **Good:** kept close to of. **Bad:** kept far below of, meaning the browser threw the files away
       and fetched them again. That's the LibreWolf cache problem; send the row.
     - Hover previews aren't counted here, only browse steps.

---

## 11. Reload and Back (v0.390.0, v0.391.0)

11.1 **Reload reads no gallery page again.** After a page has finished 2.1 in a tab, reload it in the same
     tab.
     - **Expect:** every chip shows its count at once, and the Network panel shows **0** gallery-page
       `fetch` requests. Claude's fixture: 150 kept, 0 fetched.
     - Thumbnails come from the browser's image cache if it kept them.

11.2 **Back is instant.** Left-click a cover (it follows the link), then press Back.
     - **Expect:** the search page comes back as it was, scrolled where you left it, with no reload.
       That's the back-forward cache; Chrome is confirmed.
     - With downloads queued (⤓), the page warns on leaving and may reload on Back. That's expected.

---

## 11b. The slideshow (v0.527.0)

11b.1 **Start and pace.** On a page of pictures, press ▶ between the widget's count and its ▶.
     - **Expect:** browsing opens at the widget's number, a large faded ▶ flashes, and a new picture comes every
       5 s. The ring round the button fills over each wait; the button shows ❚❚ while playing.
11b.2 **Pause.** Press Space, then Space again; then click the picture.
     - **Expect:** each pause flashes ❚❚ and nothing moves until resumed (Space or the button); a resume flashes ▶.
       A double-click on the picture still goes fullscreen and the slideshow keeps playing.
11b.3 **Waits for the full size.** On a slow site (or a throttled connection), watch the ring.
     - **Expect:** when 5 s is up and the next original is not loaded, the ring spins instead of stepping; the next
       picture appears already sharp. With debug on, `slideshow: the line sets the pace` shows when it slowed.
11b.4 **The end.** Let it run to the last picture of a page with no more to load.
     - **Expect:** "Last picture", the slideshow stops (▶ again), and it does not wrap to the first.
11b.5 **Stops on close.** Start it fullscreen, then press Esc. **Expect:** the window closes and ▶ is back.
     Then start it again and press the bar's ⛶ twice (the corner ⛶ is gone, v0.538.0).
     - **Expect:** fullscreen on, then off, and the slideshow keeps playing through both.
11b.6 **Time box.** Right-click ▶, type 2, then click anywhere outside the box — on a link, too.
     - **Expect:** the box closes, that click does nothing else (the preview stays, the link is not followed), and
       pictures now come every 2 s.
       Settings → Browse → *Slideshow: seconds per picture* shows 2.
11b.7 **A clip.** In a gallery with a clip longer than 5 s, let the slideshow reach it.
     - **Expect:** the clip plays once to its end, then the next picture comes.
11b.8 **The gallery strip.** Open a gallery and press ▶ on its strip (between the picture count and ▶).
     - **Expect:** the preview goes fullscreen and steps the gallery's pictures as in 11b.1. **Not checked by Claude.**
11b.9 **Across galleries.** With Endless on, let it reach a gallery's last picture.
     - **Expect:** "Last picture of this gallery", then one wait later the next gallery opens and it plays on. It stops
       only at the last picture of the last gallery. With Endless off it stops at the gallery's end. **Not checked by Claude.**
11b.10 **Picture change.** Browse a few pictures; then set Settings → Browse → *Picture change* to *Fade through the
     background*, then *None*. **Expect:** a half-second cross-fade; then the old picture fading to the window's
     colour and the new one rising out of it, with no flash and never both at once; then an instant swap. Holding → runs
     through with no fades.
11b.11 **Fullscreen fade.** In a fullscreen gallery with a fullscreen preview, keep the pointer still 2 s off the
     corner picture. **Expect:** the corner picture and strip (and the page widget, outside a gallery) fade out; a
     move brings them back over the preview; resting on them keeps them. With the settings panel open over the
     preview, moving on the panel changes nothing (bar and widgets stay as they were). Moving over the browser while
     another program is the active window wakes them as usual (v0.550.0).
     Set *seconds the widgets take to fade out* to 2 and *come back* to 1. **Expect:** both are slow, visible fades,
     for the corner picture too — never a jump (v0.530.0).
11b.12 **Only a sudden move wakes them** (v0.534.0). Faded as in 11b.11, rest a hand on the mouse, nudge it a few
     pixels, drift it slowly across the screen. **Expect:** nothing comes back. Flick it. **Expect:** they come back.
     Drift slowly onto where the corner picture was. **Expect:** it comes back (v0.550.0).
11b.13 **One hiding rule in fullscreen** (v0.534.0). Fullscreen gallery, preview pinned, widgets awake: point at the
     corner picture and away. **Expect:** it stays over the preview (no hover swap). Click another program, wait 2 s.
     **Expect:** the widgets fade there too; a sudden move over the browser brings them back, focused or not (v0.550.0).
11b.14 **Settings window ✕** (v0.534.0): top right of the title bar, beside ?. **Expect:** closes the window.
11b.15 **Page numbers hide the preview** (v0.534.0, delay v0.538.0). Gallery open, preview pinned, sweep the pointer
     across the strip's page row. **Expect:** no flash. Rest on it: the preview fades out after 1 s over a quarter second, and back in when you leave the row, windowed and fullscreen (v0.551.0).
     Click its ▶: the preview closes at once, no flight back. Settings → Galleries → untick *Pointing at the page numbers hides the preview*:
     the preview stays.
11b.17 **The focusing click acts** (v0.550.0; eaten v0.535.0–v0.549.0). Fullscreen gallery with a preview pinned;
     click another program, then click a button of ours on the browser. **Expect:** the browser comes forward and the
     button acts on that same click.
11b.18 **Only a fullscreen preview fades them** (v0.537.0). Fullscreen gallery, open a preview and make it
     fullscreen, let the widgets fade, close the preview. **Expect:** the corner picture and strip come back and stay
     up however long the pointer rests. With a windowed preview pinned in the fullscreen gallery they never fade.
11b.16 **Browse every picture** (v0.534.0). On a forum thread with replies and a sidebar, note the widget's count;
     Settings → Browse → tick *Browse every picture on the page*. **Expect:** the count grows by the replies' and
     sidebar's pictures, and ▶ steps through them. Off again: pinning a reply's picture and pressing → still browses
     the replies.

11b.19 **Closing flies back** (v0.538.0, v0.539.0, `E83`). Pin a picture, browse a few, close (✕ / Esc / a click
     outside). **Expect:** the picture shrinks into its thumbnail and a dark blue border stays round it, however you
     move, until the pointer is on that thumbnail; hovering another picture, the new preview is over the border, not
     under it. Start a browse from the widget's ▶: it flies out of its thumbnail, opaque all the way (v0.540.0).
     Colours (v0.541.0): point at each colour's name: **Expect** the parts it paints turn red in the samples and go back when the pointer leaves; no blinking. Tick the gallery box and open its tab: **Expect** a gallery picture with its strip instead of the two widgets, the picture one from this page (a wide one if there is one, cropped wide otherwise; colour bands on a page with no pictures); no debug-mode colours listed.
     Change *Frames and rings*: the gallery's picture frame, its ring in the gallery and this border take it; *Corner
     mark* only the corner marks; *Edge* only the widget. Tick *The gallery's widget has its own colours*: a Gallery tab
     appears and its colours change only the gallery's widget. Reset: everything back, the marks one dark blue. The same from fullscreen, and in a gallery (to the gallery's thumbnail). A hover preview that
     closes does not fly.
11b.20 **Closing past the page** (v0.538.0, `E83`). On a paged site, browse past the last picture into the next
     page's pictures, then close. **Expect:** the browser loads that page, scrolls to the picture and borders it;
     Back returns to the first page.

11b.21 **Fullscreen and the gallery grid** (v0.567.0–v0.573.0). girlstop, open a 41-picture gallery (40 + 1 at 5 rows).
     **Expect:** page 1 has fewer, taller rows (4 rows of about 26), page 2 the rest; no placeholders; the clicked picture
     is the same size and place on both pages. On page 2 the middle row sits higher, its last picture above the clicked
     picture, and no picture touches or overlaps the clicked picture on any page (v0.574.0). Right-click the picture → *Move and size…*: page 2 back to the page-1 row size, faint placeholder cells fill
     every empty row; Esc: they go, the picture grows again. A gallery that fits one page: rows grow, the clicked picture does not. Double-click the picture (gallery fullscreen) and start a slideshow: right-click the picture —
     no *Move and size…*; the picture sits on whole rows. Press Page Down (or the strip's page ▶) during the fullscreen
     slideshow: **Expect** the gallery stays fullscreen. Let the slideshow reach a gallery's last picture: **Expect** it
     crosses one delay later, no second stop, no picture shrinking back to the page, and nothing left pinned on the
     page. Close the gallery: the border is round the card's picture at its full size.

11b.22 **Slow line, big files** (v0.589.0; Windows 7 laptop). Open a gallery of 10 MB+ originals and start a slideshow. Stay
   on a picture that shows small: it turns sharp by itself, without a step. The clicked picture is in its final place
   within a few seconds. Full sizes arrive one after another, not in a bunch after a long wait. In fullscreen, move slowly off the clicked picture: it fades after the wait.

11b.23 **The corner play button** (v0.596.0). Pin a picture: ▶ is left of the corner ✕. Click it: ❚❚ on a dark disc, the ring
   fills until the next picture. Click again: paused, and it stays paused. Right-click it: the seconds box opens. Then the same
   from a gallery (it goes fullscreen): the button stays up after the widgets fade, also with the pointer on another screen.

## 11c. Browsing includes (v0.531.0)

11c.1 **Left out, counted.** On a page with pictures and clips, set Settings → Browse → *Browsing includes* to
     *Pictures only*. **Expect:** the widget's count drops by the clips, a small yellow number appears beside it, and
     hovering that number says how many clips and videos were skipped. *Pictures, clips and full videos* → no
     yellow number (unless duplicates).
11c.2 **Hover still plays.** With *Pictures only*, hover a clip and a thumbnail that links to a video page.
     **Expect:** both play. The bar's play button off stops them.
11c.3 **Loading.** Hover a clip or video that has not loaded yet (a slow site). **Expect:** within a moment the window
     opens on its thumbnail with "Loading…" fading in and out at the bottom right; the clip replaces it when it can
     play, and the label goes.
11c.4 **A streak.** Hover three clips or videos on one page, one after another. **Expect:** the next six after the
     last one load in the background (activity window: "Hovering clips in a row"), and hovering them plays at once.

---

## 12. What to send when something fails

- The test number.
- Every console line containing `loading ahead:`, `gallery originals:` or `gallery preload stopped:`,
  from just before the problem until just after it.
- For a gallery problem: run `document.dispatchEvent(new CustomEvent('hover-zoom:gallery-state'))` in the
  console, then copy the single line it prints.
- For loading ahead (v0.396.0+): `document.dispatchEvent(new CustomEvent('hover-zoom:ahead-trace', {detail: '{"max":2000}'}))`
  with debug on, then copy the `ahead trace` line. It lists every load and step with times.
- For traffic or timing: the 0.7 snippet's output, or a description of the Network waterfall: how many
  requests start at once, and what kind they are.
- Browser (LibreWolf or Chrome), window size, site.

---

## Not covered by this plan

- Downloads (⤓, `G11`) and the download queue. Unchanged by loading ahead.
- Gallery layout, flying picture and marks (`G3`–`G10`), except where a test above touches them.
