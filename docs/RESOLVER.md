# Finding the original

How a candidate URL is produced, probed, ranked and upgraded. Headings carry the `E` id that owns
them.

## URL rules over-match silently, and that is worse than under-matching

**A wrong candidate that happens to load shows the *wrong image*; a missing candidate just shows
nothing.** So every rule in `UPGRADES` needs negative tests, and they matter more than the positive
ones — see `none()` in `test-resolver.js`.

The worked example: the first cut of the Cloudinary/Imgix transform-segment rule was
`/\/(?:[a-z]{1,3}_[^/,]+)(?:,[a-z]{1,3}_[^/,]+)*\//g`, which ate ordinary path segments like
`/en_US/`, `/v_2/` and `/a_b/` on any host. It now requires every comma-part to be a `key_value`
pair from a known transform-key set **and** the segment to carry a numeric `w_` or `h_`.

**A first run of a new suite that passes 33/33 deserves suspicion, not celebration** — that
over-match was invisible until real URLs were printed and eyeballed.

**`linkParamCandidates()` needs the same discipline.** It pulls any query-param value that is an
absolute http(s) URL passing `looksLikeImage()` out of an ancestor link, which is how
`/imgres?imgurl=…` works without naming Google. Two guards keep it harmless: values must be
**absolute** (a bare path is ambiguous), and **`THUMB_PARAM` names are skipped** so a `?thumb=` never
displaces the original. Everything it returns still faces the ratio gate, so the worst case is a
wasted probe — but only because of those guards.

## An opaque size code on the stem · v0.57.0

The named-vocabulary rule strips suffixes it can read — `_thumb`, `_small`, `_tn`. Sites also use
codes that mean nothing outside that site: `my.evilmilk.com` serves `/p/<id>_t3.jpg`. The rule below
it strips **any** short code and lets the probe decide:

    /^(.*\/[^/]{3,})[_-](?:[a-z]{2}\d{0,2}|[a-z]\d{1,2})(\.[a-z0-9]+)$/i

**Never interpret the suffix — strip it and measure.** The two evilmilk hosts are the proof that its
meaning is not knowable from the string:

| | `_s` is |
|---|---|
| `www.evilmilk.com` | the **thumbnail** (140×140), original at `/pictures/X.jpg` |
| `my.evilmilk.com` | a **larger** copy (600×923), and *still* not the biggest |

Measured live 2026-09-05, `my.evilmilk.com` is a three-rung ladder — `_t3` 340×523, `_s` 600×923,
**bare 720×1108**. So the bare stem is the top rung, which is why stripping beats enumerating a
vocabulary of suffixes to try: one candidate, no guessing at what `_s` or `_b` might mean here.

- **The token must be at least two characters**, which is the whole safety margin. A single letter is
  too ambiguous — it would strip imgur's `_d` (breaking that rule's host-check negative test) and the
  `_a`/`_b` of a numbered series, where the bare stem may be a *different picture*. `_t3` survives as
  one letter plus a digit.
- **Digit-led tokens are excluded** so `_2x` and `_1` are left alone: a bare number is a series index,
  not a size. `-150x150` and `_400x400` belong to the WordPress and Shopify rules above.
- **The remaining stem must be ≥3 characters**, so `ab_t3.jpg` is left alone.
- The accepted residual risk is a bare stem that exists, loads, is bigger, and is a *different*
  picture. `sameShape()` will not catch it — `ASPECT_TOL` is 4, far too loose to distinguish two
  photographs. Nothing else guards it, so the negative tests in `test-resolver.js` are the control.

**`E15` cannot help on this site**, which is why the URL rule had to. The grid item is
`<div class="it go" data-url="...">` with **no `<a href>` anywhere** — clicking opens a JS lightbox
that pushes `/go/<id>.htm` through the History API without leaving the page. There is no link for
`linkedMedia()` to follow and no separate document to fetch.

### The "it previews the same image" report is the gate working

Reported as a bug: hovering shows a preview of the identical URL, and raising *Required upsize* to
1.1 does not stop it. It is not a bug. The masonry layout renders the 340 px file in a box whose
width follows the viewport — measured at 311 px on a 1000 px viewport, and *upscaled* to 400 px on a
1280 px one. At 311 px the file really is 1.09× the displayed size, so `bigEnough()` passes at
`minRatio` 1 and sits on the knife edge at 1.1 (`340 > 342.1` is false, but a 309 px column flips
it). The preview looked identical because it was the same picture, 9 % bigger. Finding the 720 px
original is what actually answers the complaint — **a marginal upsize is a symptom that the real
original has not been found yet, not a reason to raise the threshold.**

## Progressive resolution · `E6` · `E8`

`resolve()` takes an `onHit` callback and fires it for every strictly larger candidate, so the first
match paints immediately and later ones replace it via `upgradeViewer()`. The ring docks into the
frame's lower right (`dockSpinner()`) while the search continues — the only signal that what you are
looking at is not final.

**Do not parallelise the probes into a race.** The candidate list is ordered by *heuristic
confidence*, not measured size — `data-*` attributes, then srcset widest-first, then rewrites, then
the link, then the displayed src last. Selection is "first in list order that clears the gate", so
taking the first *response* instead hands the decision to whichever server answers fastest, which
systematically favours the smallest file. If latency ever needs fixing, the safe shape is: start all
probes at once, then `await` them **in list order** — same result, wall clock drops to the slowest
one actually needed, at the cost of always issuing N requests. A bandwidth decision, not a
correctness one.

**Leaving mid-probe does not abort the in-flight loads.** They finish and populate `probeCache`,
which is why an image "works if you come back to it later" — a cache warming up, not a fixed bug.
That is why the silence needed a UI rather than a code fix.

`place()` deliberately does **not** cancel the in-flight resolve; placing is a reason to keep
looking.

### The loading ring

`.spin` is an SVG ring, **indeterminate** — a fixed arc (`ARC_FRAC`, 28 % of the ring) sweeping a
full track at 400°/s. It says "still working" and deliberately nothing else.

**The determinate version was removed because it could not be honest, and must not come back.** Its
denominator was `candidates.length`, the worst case; the run stops at the first candidate that clears
the ratio gate, usually the first or second of up to eight. So the arc never once finished where it
said it would. No honest denominator exists here: the cost is a network fetch of unknown size and the
stopping point is data-dependent. `CREEP_TAU`, `CREEP_MAX` and `resolve()`'s `onProgress` parameter
went with it.

- **`setInterval`, never `requestAnimationFrame`, and not a CSS animation either.** rAF is starved
  whenever the compositor decides the page is not worth animating — **the Browser pane delivers zero
  animation frames while reporting `visibilityState: "visible"`**, and real browsers do the same for
  occluded windows. A frozen ring is indistinguishable from a hung script. Verify by reading the
  attribute over time (`svg.style.transform` advances 24° every 60 ms), never by screenshot.
- **The disc behind the ring is themed to the BROWSER, not the page** (`applySpinTheme()`, called per
  hover). It is the only part of the overlay sitting on the bare page rather than the frame's own
  dark background. `darkMode()` reads `prefers-color-scheme` — keying off the *page's* computed
  background picks the light palette on a white page and draws a near-white disc on white, which is
  "matching" and invisible. The page reading survives only as the fallback where the media query is
  unsupported; `spinnerTheme` (auto/dark/light) overrides both.
- **`SPIN_SIZE` (24 px, was 34 until v0.69.0) is the only size to change** — the `.spin` CSS reads
  it, and the SVG's `viewBox` stays 36×36, so the disc, strokes and rim scale with it.
- **Contrast is deliberate on both sides:** 4.5 px strokes, a 1.5 px rim at .45 alpha, track
  at .22–.30. **The rim is what separates the disc from arbitrary page content behind it** — at .20
  there is effectively no edge, which is most of why an earlier cut read as a smudge.
- `SPINNER_DELAY` (150 ms) keeps it from flashing on cached hits, but `buildViewer()` runs
  *immediately* in `showSpinner()` so the ring exists before anything can need it. `hideSpinner()` is
  in a `finally`, so the ring stops on every outcome including a throw — a ring still turning after
  the search stopped is a lie.

## Imgur — `.webp` is the trap

Measured live on `i.imgur.com`:

| URL | bytes | pixels | content-type |
|---|---|---|---|
| `T22ZUhZ_d.jpg?maxwidth=520&shape=thumb` — what the grid shows | 15.9 KB | 435×244 | image/jpeg |
| `T22ZUhZ_d.jpg` — the generic query-strip candidate | 1.9 KB | **145×81** | image/jpeg |
| `T22ZUhZ.jpg` — the suffix stripped | 3.1 MB | 800×450 | **image/gif** |

The middle row is the finding: **the generic query-strip rule goes the wrong way on imgur**,
producing something smaller than what is displayed. It is correctly rejected by the ratio gate, so
nothing was visibly broken — there was simply no candidate left, and a GIF post's thumbnail is a
*static frame*. Hence a host-checked rule, placed **first** in `UPGRADES` so the high-confidence
candidate is probed before the generic one.

Two imgur facts, neither guessable:

- **The extension you ask for is ignored, except `.webp`.** `T22ZUhZ.jpg` returns `image/gif` and
  animates in an `<img>`; `KlprxXs.jpg` returns `image/png`. So the rule never has to guess the
  original's format.
- **`.webp` is a transcode at the same pixel size, and for an animated post it is a STILL.**
  `zFAj8eD.webp` is 412×360 and frozen; `zFAj8eD.jpg` is 412×360 and moving. That is why the rule
  rewrites `.webp` → `.jpg` even when the id is already bare.

**There are TWO kinds of animated imgur post and only one has an image form at all:**

| id | `.jpg` | `.mp4` |
|---|---|---|
| `T22ZUhZ` — legacy GIF post | `image/gif`, 3.1 MB, **animated** | 1.8 MB |
| `EDiKb3d` — video post (`og:type` `video.other`) | `image/jpeg`, 36 KB, **a still frame** | 2.6 MB |

For a video post the moving original exists **only** as `.mp4`, so no URL rule can make the preview
animate — and the gate passes the still (480×854 against a 292 px thumbnail) so it looks like it
worked. That is the real limit behind "it is not working for gifs", and lifting it meant the viewer
learning to display video.

**The restraint is the load-bearing part.** Imgur ids are 5 or 7 characters, so `_d` and a single
trailing `[sbtmlhg]` on a 6- or 8-character basename are unambiguous suffixes — but a **bare** 5- or
7-character id must be left alone: `T22ZUh.jpg` (`T22ZUhZ.jpg` with its last character removed) is a
real 90 KB image of something else, **and it loads**. Negative tests are in `test-resolver.js`.

**One caveat before chasing it as a bug:** an imgur original is sometimes barely larger than the
thumbnail (measured `UnCz83E`, 314×228 against a 300 px display = ratio 1.05), and the default
`minRatio` of 1.2 rejects it, so that post stays a still. There is no way to know a candidate is
animated without fetching it — a settings answer (`minRatio` at or below 1), not a code one.

**On an imgur post page there is nothing to fix**: an animated post renders as `<video>` with an
`.mp4` src, and the video gates refuse it correctly. The grid thumbnail is the only place a gif is
an `<img>` at all.

## Going to the next page for the original · `E15`

Every other mechanism here GUESSES a URL from strings on the page and verifies it by loading it. This
one asks the site: fetch the page the thumbnail links to and read the media it declares — and, since
v0.56.0, the media in its own markup. **The media on the item page is by definition the thing the
thumbnail stands for**, so a hit from `linkedMedia()` → `fetchPageMedia()` → `pageMediaFrom()` **ends
the search** — the candidate loop breaks the moment `trusted` is set. It does *not* skip the gates:
`sameShape()` and `bigEnough()` apply to it exactly as they do to a guess (see the upsize note below
— v0.40.0 reversed the original exemption).

- **It runs in PARALLEL with the ordinary probes, not before them.** A document fetch is slow beside
  an image probe, and there is usually a local candidate worth showing meanwhile — so the guesses
  paint something immediately and the authoritative answer replaces it through the existing upgrade
  path. Awaiting it up front turns every hover into a page load before anything appears. `resolve()`
  breaks out of the candidate loop the moment `trusted` is set, and `await`s the lookup before
  returning so the spinner keeps turning while something really is still running.
- **`og:url` MUST name the path that was requested, or nothing on the page is trusted.** This is not
  defensive tidiness — it is the reason the feature is safe. Measured against live imgur: fetching
  one gallery URL returned *another post's document entirely* (same byte count, wrong id), and a
  second attempt returned a generic shell whose `og:image` is the imgur logo. Either would have put a
  confident, completely wrong picture on screen, **and this candidate skips the ratio gate that would
  otherwise have caught a 1200×630 logo.** Test case 26 is that page; the correct outcome is no
  preview at all.
- **`og:video` before `og:image`**, because on a post that has both, the video IS the post and the
  image is its poster frame. `isVideoUrl()` gates it: `og:video` is frequently a player *page* (an
  embed URL), which would never load.
- **A page's one main video counts as declared** (`pageMainVideo`, v0.495.0, pmatehunter `-video/` pages: no `og:`
  at all, one `<video>` with a `source` on `cdn.` of the same site, the rest of the page a related-galleries slider).
  Only its one `<video>` whose file is on the page's own site (last two host labels; an ad's is elsewhere). It plays
  on every hover since v0.531.0 (v0.496.0 had it play only under `'all'` or on gallery sites); with the bar's ▶ off
  its `poster` is declared instead.
  A link already read as a video page (`doorIsVideo`) whose video would play (`videoPagePlays`) is never skipped by a
  `linkAreas` rule (v0.497.0: pmatehunter's home had learned "links here never hold the original", so the page was
  never read and the guessed `_masonry_800` still showed). Its video counts as `named` (passes `sameShape`: a 16:9
  video behind a 3:2 card).
- **When `og:` is the share card, the page's own markup is the answer · v0.56.0.** A site may point
  `og:image` at the *thumbnail* — the share card wants a small square, not the original. evilmilk.com
  does exactly this: `/pictures/X.htm` declares `og:image` = `/thumbs/X_s.jpg`, the 140×140 already on
  screen, while the 1001px original is only in `<img id="mainpic">`. The og answer then fails the
  upsize gate and the site previewed nothing at all. So `pageMediaFrom()` returns **both** what the
  page declares and `pageBodyMedia()` — its `<img>`/`<video>` srcs and `<a href>`s to media files, any
  host (v0.200.0; the filename match below is the guard, not the host) — and `resolve()` tries
  them together, capped at `LINKED_TRIES` (4).
  - **A body image is only tried when `sameStem()` says it names the same picture** as the thumbnail:
    identical filename stems, or one stem plus a short separator-led tail (`_s`, `-150x150`,
    `_thumbnail`), or a short size head carrying a digit (`250px-`, MediaWiki). Without that filter this path would happily pick a banner ad off the item page —
    and it is the one path that gets called authoritative. The tail is capped at 10 characters so
    `X_The_Sequel` is not read as a size variant of `X`.
  - **Resolve against the FETCHED page, not this one.** The document comes from `DOMParser`, so
    `node.src` would resolve relative paths against the listing page. `pageBodyMedia()` reads
    `getAttribute('src')` and resolves against `pageUrl` itself.
  - **The largest qualifying answer wins, not the first, and never the URL already on screen.** `og:`
    is not automatically better than the markup — it can be a mid-size share crop that passes the
    upsize gate while the real original sits in the body.

### Areas whose linked page never helps are skipped · v0.212.0

The learned-areas pattern (`../CLAUDE.md`), store `cfg.linkAreas`. In `resolve()`: a fetched linked
page (`lfetched` — a failed or non-HTML fetch is no evidence) that yields no `trusted` hit is a
sample, id = the link, so one link re-hovered counts once; three in an area make a skip rule. Under
a rule the fetch is skipped except on `LINK_RECHECK` (10 %) of resolves. **A fetch that yields
`trusted` is `areaDrop`: the rule and that area's samples go at once** — a skip that hides originals
costs a worse picture, so it must not wait for strikes, and an area that yields even sometimes never
forms a rule. Speculative resolves (the widget's preload) count too: their fetches are real, so a
page can learn before any hover. Only elements of this document learn (`ownerDocument`), never the
browse's harvest from other pages. `test-pages/linked.html`.

### Card link · v0.292.0

A picture with no link of its own (nsfw.xxx profiles: the card is a `div.post`, the post link is a
small round button beside the picture) follows its **card link**: `cardLinks(el)` climbs ≤ 4
ancestors, stops at one holding another `<img>` of the same class (the next card), and returns the
page links of the first that has any; `cardLink` uses it only when there is exactly one. `resolve()`
fetches it like an own link, but **door learning stays on own links only** (`ownLink`): a card's
comments or poster link would otherwise teach a door and stop previews. The gallery picks among
several by path shape (`galLinksPick`, GALLERY.md).

**Slider cards (v0.368.0).** A multi-picture post's card holds all its slides as `<img>`s of one
class; that used to read as "the next card", so only the slide with an extra state class (`active`)
got the link. Now state classes (`active`, `loaded`, `lazy*`, …) are ignored when comparing, and
pictures like it in a *linkless* box below the card are its slides: the climb stops only when the
count grows. A slider box whose card has > 3 links gives none (a grid, not a card).

**Paired lists (v0.368.0).** A slide's thumbnail and its original share no file name (nsfw.xxx:
`gallery/300/<a>.jpg` vs `gallery/<b>.jpg`), and `og:image` is slide 1's original, so it is wrong
for every other slide. `pageUrlLists()` reads every quoted list of picture URLs from the linked
page's text (Nuxt data included); `pairedUrl()` finds the thumbnail's index in one list and takes
the same index of the nearest list of equal length. When a pair exists, og is tried only if it IS
the pair. Shape test still applies (`named: false`). Verified live on nsfw.xxx /post/45225471.
A link wrapping another picture (the poster's avatar) is left out (v0.371.0), so such a card has one
link; card pictures are doors too — GATES.md P17 "Card pictures are doors too".

### A matching filename outranks the shape test · v0.58.0

`angryduck.cc` is a grid of clips where **some posts previewed and some did not, with byte-identical
markup on both the listing and the item pages**. The difference was never in the markup — it was the
thumbnail's shape. Measured live 2026-09-06:

| post | thumbnail | clip | apart | |
|---|---|---|---|---|
| beach-day | 160×70 (2.29) | 270×480 (0.56) | **4.06×** | refused |
| whooooopsies | 160×70 (2.29) | 270×480 (0.56) | **4.06×** | refused |
| yeah-no537146 | 160×144 (1.11) | 480×480 (1.00) | 1.11× | previewed |
| what-are-you986075 | 160×104 (1.54) | 338×480 (0.70) | 2.19× | previewed |

`ASPECT_TOL` is 4. The site letterboxes portrait clips into a fixed-shape thumbnail, so the two
portrait posts land at 4.06× — over by a hair — and `sameShape()` vetoed them. Raising the tolerance
would be fitting the constant to one site and would weaken it everywhere else.

**So a body candidate matched by `sameStem()` skips `sameShape()`.** The gate is a *heuristic for
identity*: same shape, probably the same picture. A matching filename on the page the thumbnail links
to is *evidence* of identity, and when the evidence is present the heuristic has nothing left to add
— a thumbnail's shape describes the site's crop, not the media behind it.

- **`bigEnough()` still applies**, to this and to every other candidate. Identity and worth are
  different questions: the page is authoritative about *what* the thumbnail stands for, never about
  whether it is worth a window. That is the same line v0.40.0 drew.
- **The exemption does not extend to `og:` candidates**, which keep the shape test — an `og:image`
  is not filename-matched, and the banner-links-to-its-section case in [`GATES.md`](GATES.md) is
  exactly that shape of mistake.
- This page declares **no `og:` of any kind**, so the media comes only from `pageBodyMedia()` reading
  `video source[src]` — the `<video>` carries no `src` of its own. Case 42 is the fixture.
- **Same origin only, and that is a design choice rather than a limitation.** A listing and its item
  pages are on one site essentially by definition; a cross-origin href is an outbound link, not "the
  page for this thumbnail". The payoff is large: plain `fetch` with the user's own cookies, so the
  HTML is what they would actually see — **no `GM_xmlhttpRequest`, no new `@grant`, no `@connect`
  prompt, and no ability to pull arbitrary third-party documents.** A cross-origin case reopens that
  trade; it is not a small addition.
- **Bounded elsewhere too:** one fetch per URL, cached in `pageCache` for the tab; only after
  `hoverDelay` has elapsed; never for a link that is already a media URL; HTML content-types only, so
  a link to a PDF is not pulled in full to be thrown away; and `blocked()` still applies to the
  result.
- **The cost is a real page request per link hovered, and the site sees it.** Hovering now touches the
  server, where before it only touched the image CDN. It was behind `followLinks` and is unconditional
  now — the linked page is the site itself saying what the thumbnail stands for, so there was never a
  case for preferring a guess over it. Said plainly in the panel's **How it works** text.

Cases 24–26 all hang off `icon.png`, which has **no upgrade candidates of any kind** — so if a
preview appears at all, the page was fetched and read. 24 gets a video the URL could never have
produced; 25 gets an image *no bigger than the thumbnail* and 26 gets nothing.

**The required upsize applies to the declared candidate too, since v0.40.0**, and since v0.42.0 the
test is `>` rather than `>=` — so `minRatio` 1 means "anything bigger at all" without asking anyone
to type 1.000001, and 25 (declared image exactly the size of the thumbnail) fails it at every
value **of 1 or more**; since v0.43.0 the floor is 0.1, and anything below 1 shows it. It used to
bypass the gate on the grounds that the page is authoritative, and
that is still true about *what* the thumbnail stands for; it is not an answer to *is this worth a
window*. Reported as "I set Required upsize to 100× and everything still previews", which is exactly
what a link-following site did.

**gifwow is carried by the URL rule, not by its own `/go/` page** — that page declares `og:url` =
`https://gifpit.com/gifs/…`, a different host and path from the one requested, so the `og:url` guard
correctly trusts nothing on it.

### A shared file id, and the thumbnail under another name · v0.516.0

eporner: a gallery thumbnail `43626465-anal-dp-…-berl-003_296x1000.jpg` links to `/photo/…/003/`, whose `og:image` is
the same 296×197 thumbnail under another slug (`…-anal-amp-dp-…-anita-003_296x1000.jpg`) and whose markup links the
2592×1728 original under that slug. `sameStem` missed the original, so og was the only answer; `trusted` outranks size,
so it replaced the URL rule's 2592×1728 hit, and `doorVerdict` (trusted not bigger than displayed) called every photo
link a door — the "gallery that links to itself".
- **`bodyMatches`** (`resolve` and the door scan's `doorProbe`): body files sharing the thumbnail's 6+ digit id (`sameFileId`) are tried too, shape test kept
  (`named` only for a stem match). More than 3 files sharing the id = a gallery's id, none taken.
- **A linked-page answer no bigger than the thumbnail's own file** (`native`, not `scaled`) is emitted untrusted, so
  it ranks by size. `betterHit`'s trusted-over-size is unchanged.

### The anchor's own query outranks the page behind it · `E48` · v0.79.0

When the ancestor link already names a media URL in its query, `linkedMedia()` is **not** run at all
and that URL is added with `keep: true`. Two independent reasons, and the first is a live bug:

- **An internal result page answers `og:image` with the site's generic share card.** Measured on Bing
  image search: every result thumbnail links to `bing.com/images/search?view=detailV2&…`, whose
  `og:image` is `www.bing.com/sa/simg/facebook_sharing_5.png` — 988×525, the same card on every page
  of the site. It became `trusted`, and `betterHit()` puts `trusted` above size unconditionally, so a
  988×525 logo beat a 4000×2666 original that was named in the same anchor's own `mediaurl=`.
  `sameShape()` cannot catch this: `ASPECT_TOL` is **4**, a "wildly different picture" detector, and
  1.88 against 1.33 is nowhere near it. Yandex has the identical shape (`img_url=`) and the same trap.
- **The fetch is redundant.** The anchor already declared the answer; going to the page can only
  confirm it or, as above, contradict it with furniture.

Measured after the change on four live Bing results: 4/4 declared, resolving to 4000×2666, 2560×1440
and 3072×1728 — the fourth's original is genuinely dead, and falling back to the thumbnail is right.

#### The anchor must own the image · v0.80.0

Fixing the above made a second bug visible, because the wrong URL was now *kept*: a card links once
but holds a **strip of extra thumbnails inside the same anchor**, so `closest('a')` hands all of them
the card's `mediaurl` and every strip thumb previewed its neighbour's picture. Measured on one Bing
page: **18 of 73** linked images, every one an 89×89 strip thumb in an anchor holding three images,
and in 18/18 the wrong ones were *not the largest image in that anchor* while the right ones always
were. So `anchorOwns()` gates the whole anchor branch — its query, the link itself, and
`linkedMedia()` — on being the biggest `<img>` the anchor contains.

- **A tie leaves everyone an owner.** `>` not `>=`, so `<a>` with a front image and an equal-sized
  hover-swap keeps working. A grid of equal images under one anchor would therefore all claim its
  declared URL; no measured layout does this, and refusing on a tie would cost the swap case.
#### The parameter's NAME can declare an image · v0.81.0

`looksLikeImage()` wanted an extension, and Bing's `mediaurl` is often an extensionless resize
endpoint (`…/wp-content/uploads/2022/09/resize/1280x720!/quality/90/`). The candidate was dropped,
`skipLinkedPage()` therefore said no, and the share card came back by the long way round. A parameter
literally called `mediaurl` / `imgurl` / `img_url` / `piurl` **has already said its value is an
image**; requiring the extension as well is asking for the same proof twice. `IMAGE_PARAM` accepts
those names without one — `THUMB_PARAM` is still tested first, and a bare `?url=` still needs an
extension because on a link that usually means a redirect target.

#### A share card the current page also declares is furniture · v0.82.0

The remaining case has no media URL on the anchor at all — Bing's cluster and related-search tiles
link to another `bing.com/images/search` page — so `linkedMedia()` runs and gets the card again.
The free guard: **this page declares `og:image` = `…/facebook_sharing_5.png` for itself**, and so does
every page it links to. `pageMediaFrom()` now rejects a linked page's `og:image` when it equals
`ownOgImage()`. One cached `querySelector`, no request, no site knowledge.

Audited over one live Bing page, 164 linked images: **82 resolve** from the anchor's declared URL
(4 of them only because of the `IMAGE_PARAM` rule), **45 decline** as not the anchor's owner, and the
**37** that would otherwise have shown the share card are now refused by this guard.

- **A declined strip thumb now previews nothing at all**, which is correct but incomplete: its own
  `th.bing.com/th/id/OIP.<id>?w=89&h=89&…` gives an honest 474×711 once the size parameters are
  dropped. **Done in v0.83.0** — see `E50` below.

## Size parameters on an extensionless CDN path · `E50` · v0.83.0

The param-drop rule required `MEDIA_RE` on the pathname, which excludes every extensionless image
CDN. A second rule now covers those, gated so it cannot repeat the `/rotate.php` mistake — there the
query **is** the request, and stripping it asks a different question and returns an unrelated
picture, consistently enough that no later check catches it.

Two guards, both necessary:

- **No script endpoint** — `.php`, `.aspx`, `.jsp`, `.cgi` and friends.
- **The last path segment must be an opaque id**: 12+ characters with at least one letter and one
  digit. `OIP.XwOEWPBVs8clfI8jAokcPwHaLH` passes; `rotate`, `image_proxy` and `_next/image` do not.
  The point is that such a URL's identity lives in the **path**, so the query can only be a rendering
  instruction.

Measured on `th.bing.com`: dropping just `w` and `h` takes 89×89 to **474×711** — the full uncropped
frame. The other parameters (`c`, `rs`, `qlt`, `pid`, `rm`) make no difference, so the rule stays on
the shared `SIZE_PARAMS` list and needs no CDN-specific knowledge.

**Raising a size parameter would have been wrong.** The same CDN answers `?w=3000&h=3000` with a real
3000×3000 upscale of a 474×315 file, which the size gate cannot tell from detail. Drop, never raise.

`linkParamCandidates()` now also runs on the **displayed src**, because an image proxy carries its
source in its own query rather than on a link (`?url=`, `?piurl=`, `?imgurl=`, `?u=`). The value must
still be an absolute `http(s)` URL that `looksLikeImage()` accepts, so a proxy pointing at another
extensionless proxy — which is what the Bing-backed engines below do — adds nothing.

### The page's CSP can forbid the probe outright · `E49`

**`img-src` applies to the userscript's `new Image()`.** Measured end-to-end with the installed
script, not assumed: `test-pages/csp-img-src.html` serves one fixture twice, and under
`img-src 'self'` a cross-origin original behind a link is refused while the same-origin one on the
same page still resolves. The failure is silent and ~1 ms, identical to a 404.

This is the whole story on the privacy search engines, and no URL rule can be written around it.
Measured 2026-09-07, headers read directly with `curl` where a browser was challenged:

| Engine | off-site probe | `blob:` | `data:` | Today |
|---|---|---|---|---|
| Bing | allowed (no CSP) | — | — | originals, since v0.79.0–v0.82.0 |
| Yandex (`img-src 'self' * blob: data:`) | allowed | — | — | originals via `img_url=`; 2560×1405 verified |
| Ecosia | allowed | — | — | **already worked** — 4000×2666 verified |
| Google | allowed | — | — | thumbnail only, and not fixable generically (above) |
| Brave, DuckDuckGo, Startpage, Qwant | **blocked** | yes | yes | thumbnail only |
| Mojeek, `searx.be` (SearXNG) | **blocked** | **no** | yes | thumbnail only |

Two consequences:

- **A blocked probe is identifiable for free.** `securitypolicyviolation` on `document` carries
  `blockedURI` and `violatedDirective`, needs no network request, and fires before any timeout. It is
  the one failure kind that can be named exactly, and it must not be spent as a retry.
**Built in v0.83.0.** `probeImage()` treats a refusal as a redirection, not a failure: on `error` it
asks `cspRefused()` — the exact URL from a recorded violation, or any off-site URL once the page has
refused one — and if so hands off to `bytesFor()`, which fetches through `GM_xmlhttpRequest` and
measures the result. A hit may then carry a **`display`** URL separate from its real `url`, and
`setMedia()` writes `res.display || res.url`. The caption keeps the real name, so the status bar says
`scene.jpg`, never a blob UUID.

Four things this needed that are easy to get wrong:

- **`@connect *` in the header.** Tampermonkey still prompts per host with it; what `*` adds is the
  dialog's "Always allow all domains" button, which the user clicks once. A pending prompt
  means GM_xhr **never calls back at all** — not an error, not a timeout. That parks the candidate
  loop on that URL and the whole hover produces nothing, on every site. `fetchBlob()` therefore also
  carries its own wall-clock `setTimeout`, because GM_xhr's `timeout` option does not cover a dialog.
- **`onerror` is deferred one tick** before deciding why a probe failed, so the violation event has
  landed and `cspRefused()` can see it.
- **Blob URLs are revoked**, oldest first, past `BYTES_MAX` (12) — enough for a tour's window. Never the one on
  screen (`revokeSoon` waits, `revokeFlush` from `setMedia`/`clearMedia`): Chromium drops a hidden tab's decoded
  pictures and re-reads the `src` on return, so a revoked one became the broken-image icon (v0.419.0). A stale
  `display` reaching the window anyway (a kept `hit`) falls back to `view.url` (`imgBytesGone`, logged).
- **The bytes are never fetched speculatively.** Only a refusal triggers the path, so the ordinary
  case still costs one image load and "probing is preloading" survives.

- **`data:` is the universal escape hatch, not `blob:`.** `GM_xmlhttpRequest` is not subject to page
  CSP, so the bytes can always be fetched; the question is only what may then be *displayed*. Four of
  the six blocked engines allow `blob:`, but SearXNG (`img-src 'self' data:
  https://*.tile.openstreetmap.org`) and Mojeek (`img-src 'self' data: *.mojeek.com`) do not — and
  every one of the six allows `data:`. **So the fallback must try `blob:` first and fall back to
  `data:`**, paying ~33% base64 bloat and the memory only where it must. An earlier note here said
  every blocked engine allowed `blob:`; that was true of the four measured in a browser and false in
  general. Built in v0.83.0 — `probeBytes()` tries `blob:` and falls back to `data:` — which is what
  unblocked the Brave rule in [`TOUR.md`](TOUR.md) §14, verified end to end 2026-09-07.
- **A Cloudflare or Anubis interstitial is not a CSP answer.** Ecosia and `searx.be` both refuse the
  in-app browser (a throwaway profile that cannot hold `cf_clearance`) and both are fine in a real
  one; `curl` reads the header either way and needs no browser at all. Ecosia turned out to need no
  work, which the interstitial had hidden.

## The preview can BE a video · `E14`

"Images only" is retired deliberately. For an imgur video post there is no image answer at all, so
the frame grew a second face.

- **`mediaEl` is the whole of the design.** `imgEl` and `vidEl` both live in the box, exactly one is
  visible, and `mediaEl` points at it. `layout()` writes geometry to `mediaEl` and nothing else, so
  the "`view` + `reflow()` + `layout()` own all geometry" invariant survives intact — what changes is
  what it writes *to*, not who writes.
- **`setMedia()` is the only place either `src` is set**, and it clears the one being put away. Both
  halves matter for different reasons: a `<video>` left with a src goes on buffering behind `hidden`,
  and an `<img>` left with one holds its decoded bitmap for the life of the tab. The same pair is
  cleared in `cancel()`'s teardown via `clearMedia()`.
- **`img[hidden],video[hidden]{display:none}` is required**, because the rule above sets
  `display:block` on both and outranks the UA's `[hidden]` rule. Without it the idle face keeps its
  box and sits under the live one.
- **No native `controls`, on purpose — but there ARE controls since v0.63.0.** The element still
  never gets the `controls` attribute: a click on the native strip retargets to `vidEl`, the same
  target as dragging the picture, so `isBoxControl()` cannot separate them. The script draws its
  own floating strip instead — see [`VIEWER.md`](VIEWER.md) `E36`. It opens `muted` + `loop` +
  `autoplay` because it stands in for an animated picture, which is also what keeps the autoplay
  policy from blocking it; `playVideo()` owns the one case where sound takes that permission away.
- **`probeVideo()` measures with `loadedmetadata` → `videoWidth`/`videoHeight`, `preload: 'metadata'`,
  and a 6 s timeout.** The timeout is load-bearing, not caution: imgur ignores the extension you ask
  for, so `<id>.mp4` on a *static* post answers 200 with `image/jpeg` — neither playable nor an error
  the element must report promptly. Probes are sequential, so one that never settles stalls every
  candidate behind it. **Read every measurement BEFORE clearing `src` and calling `load()`**; that
  teardown resets `videoWidth` to 0 and `duration` to `NaN`.
- **An upgrade may not trade motion for a bigger still** (`if (best && best.video && !dim.video)
  continue`). "Bigger wins" is right between two pictures and wrong here — a 1600×1200 frozen frame is
  not an improvement on a 640×480 clip of the same post. A bigger video still replaces a smaller one.
  Test case 23 is built to fail if this regresses.
- **The video candidate is offered FIRST** (the imgur mp4 rule is `UPGRADES[0]`) — with identical
  dimensions, first probed is what shows.
- **`videoPreviewsOn()` is checked in `collectCandidates`' `add()`**, so a video candidate is not
  merely unusable but never *probed*; it would otherwise spend one of `MAX_PROBES`. It is
  `playVideos` — the bar's play button (v0.531.0: `videoMode` no longer takes part; it scopes the browse).
- **Our own `<video>` cannot poison the video gates.** `videoSurfaces()` uses
  `document.getElementsByTagName('video')`, which does not cross a shadow boundary. It would read as
  `gifLike` anyway — a second, independent reason it is harmless.

### A playing clip is a hoverable picture · `E16`

On imgur's gallery and gifwow's grid **the animation IS a `<video>` element**, so the thing under the
pointer was never an `<img>` and `eligible()`'s `NEVER` test refused it outright. No preview, no
spinner, nothing, while every still beside it worked.

So `E14` taught the frame to *display* video and `E15` taught the resolver to *ask the linked page*,
and neither could be reached from the one element that needed them. **The lesson is the shape of the
mistake, not the line: a capability was added at the end of a pipeline whose entrance still rejected
the input that capability existed for.** It was even written down as a known limitation and then not
revisited — a limitation recorded in the docs is not a limitation the user agreed to.

`eligible()` takes a `VIDEO` branch **before** the `NEVER` test:

- **Only a `gifLike()` clip**, so a real player is still refused and a watch page is unaffected.
- **`videoPreviewsOn()` gates it** — a clip the frame cannot display is not worth hovering.
- **Only the LINK gate applies** (`videoLinkReason()`, split out of `videoReason()` for this). The
  other three video tests cannot be used on a video: it is trivially "inside a `<video>`", its own
  ancestor walk finds it, and it sits inside its own rectangle — **all three self-match and would
  refuse every clip on every page.** The link is the one signal that still means something, and it is
  what keeps case 28 (the same clip under a `/watch?` link) refused.
- **`shownUrl()` reads `currentSrc` for a video**, not `src`: a clip is often given `<source>`
  children, and then `src` is the empty string.

For an imgur grid clip the resolution path is the *linked page*, not a URL rule — its `_lq`-style
basename does not match `imgurId()`, but the `/gallery/…` link resolves.

**Known cost:** on a *static* imgur post the mp4 candidate is probed and cannot succeed, spending one
request per hover. Nothing in a thumbnail URL says whether the post behind it moves, so the choice is
that or no gifs.

**Not verified, and worth measuring on the real site:** whether imgur's grid serves a *truncated* clip
differing from the post page's. `<id>.mp4` and `<id>_lq.mp4` measured identical durations (`_lq` is
lower resolution, not shorter), and imgur's grid never mounted a `<video>` in the in-app browser.

## Google Images cannot be fixed generically — measured, not assumed

Reported that HZ+ returns full-size originals there and this script returns 500–700 px. Inspected
live on `google.com/search?udm=2` in real Chrome (the in-app browser gets `/sorry/index` bot
detection). What a result thumbnail offers:

| Source | What Google gives |
|---|---|
| `src` | `encrypted-tbn0.gstatic.com/images?q=tbn:<opaque token>` — no extension, no size params |
| `srcset` | **absent** |
| `data-*` on the img | `data-csiid`, `data-atf` only — no URL |
| `data-*` on 6 levels of ancestors | `data-ved`, `data-eqld`, `data-preview-id` (empty) — no URL |
| ancestor `<a href>` | **the anchor has no `href` attribute at all** |

Natural sizes measured 678×452, 245×205, 503×397 — which *is* the reported 500–700 px. **Nothing is
malfunctioning:** the thumbnail is the only candidate that exists, it clears the ratio gate against a
240 px display, and it gets shown. The original URL is present only inside ~0.94 MB of inline script
JSON, as `["<url>",h,w]` triples near the thumbnail's `tbn:` token. (HZ+'s own `a[href*="imgurl="]`
selector is stale for this layout; its Google support must ride on the script-JSON path.)

A prototype extractor run against the live page: **15/15 resolved on the initial payload** (median
1.9× gain, max 13×), **39/226 after "More results"** — everything past that arrives by XHR and its
originals are not in the DOM at all. Cost 0.2–0.3 ms per lookup.

**The invariant question, stated properly.** "No DOM scanning" is worded more broadly than the thing
it protects. Every bug it exists to prevent — lazy-loaded src, images added after load, SPA
navigation, scan races — comes from **deciding eligibility ahead of time and binding to elements**. A
hover-time `querySelectorAll('script')` binds nothing, caches nothing, and re-reads live every time.
**Do not reject it by quoting the rule; the rule is about pre-passes.** The real objections are:

1. **It is the first site-specific rule**, reading Google's private JSON shape, which can change with
   no warning and no error — the preview would quietly go back to thumbnails.
2. **`UPGRADES` cannot host it.** Every rule there is a pure URL→URL function, which is the only
   reason `test-resolver.js` can test them offline with no DOM. This needs a new extension point
   taking the element, plus a saved-page fixture.
3. **It is a partial fix** — the 17 % above. Completing it means hooking XHR on Google, which is a
   permanent network interception plus a cache, and a site plugin in everything but name.

So: (a) do nothing and keep HZ+ for Google; (b) hover-time lookup, host-gated, accepting
first-batch-only coverage and silent breakage; (c) (b) plus XHR hooking, which is the thing this
project exists not to be. **Not decided — ask before building any of it.**

**Update 2026-09-23:** a hover already gets the original, because Google writes the result's
`<a href="/imgres?imgurl=…">` on `mouseover` (synchronously; a synthetic event does it too), which
`linkParamCandidates` reads. The browse never hovers, so it now primes the link (TOUR.md §6,
`primeLink`). The script-JSON options above are not needed.

What was added for this and is still worth having, just not for Google: `linkParamCandidates()` (the
generic `?imgurl=`-style rule) and the `/s0/` path-segment form of the googleusercontent size token.


## Sites surveyed 2026-09-07 · v0.85.0

Sixteen image-heavy pages — search engines, image hosts, boorus, forums, wikis — fetched and their
thumbnail/anchor shapes read. **Every transform below was confirmed with `curl` before a rule was
written for it**, which is cheap and stops a plausible-looking rewrite becoming a rule that 404s.

What already worked and needed nothing:

- **4chan** — the thumbnail `i.4cdn.org/<b>/<id>s.jpg` sits inside `<a href=".../<id>.jpg">`, so the
  ancestor-link path has it. The `s` size suffix would not be strippable by any rule here (no
  separator before it), which is exactly why the link matters.
- **imgur** — `_d.webp` is already handled; **Ecosia** — see the CSP table above.
- **Reddit and Pinterest are CSP-permissive** (`img-src … https:` and `img-src blob: data: *`), so
  `E49` never fires there.

Rules added, each measured:

| Site | Was | Now |
|---|---|---|
| Reddit | `preview.redd.it/<slug>-<id>.jpg`; the old rule wanted a path of *only* alphanumerics and the modern slug form never matched | `i.redd.it/<id>.jpg` — 529×706 → **3024×4032** |
| Flickr | `…/<id>_<secret>_n.jpg`, 320 px | `_b` (1024) by rule; bigger sizes via `flickrSizes` (see siteLookup below) — 240×177 → **1023×759** |
| Gelbooru family (safebooru, rule34, konachan) | `/thumbnails/<dir>/thumbnail_<sha1>.jpg?<post>` | `/images/<dir>/<sha1>.jpg` — 455 KB original |
| anywhere | a thumbnail marker was only stripped as a *suffix* | `thumbnail_<name>.jpg` → `<name>.jpg`; a marker leads as often as it trails |

Two that were looked at and deliberately left alone:

- **DeviantArt** carries a 4-entry `srcset`, which the srcset path mines, but no rule reached the file itself
  (measured 2026-11-26: the srcset top was 827 px, the file 1600). `DeviantArt original` (v0.403.0) drops the
  `/v1/…` transform and keeps `?token=`; the token refuses it for some pictures (3 of 8), hence optional.
- **Wikimedia** exposes `data-file-width`/`data-file-height` on the thumbnail — the original's true
  size, free and site-agnostic. Not used: nothing in the resolver wants a declared size it has not
  measured, and trusting one would weaken `samePicture()`. Noted because it looks useful and is not.
- **Wikimedia's thumbnail host moved** to `thumb.wikimedia.org` (seen 2026-09-28), which 404s every
  original. The MediaWiki rule swaps it to `upload.wikimedia.org` and drops the `utm_` query. Since
  v0.200.0 the linked `File:` page also rescues it without the rule: its "Original file" `<a href>`
  matches by `250px-` size head (case 43). Its og:image cannot — for the lead image that is the
  article's own share card, which E48 rejects.

Danbooru, Unsplash, Pexels, ArtStation, Fandom and phpbb.com all answered **403** to a plain fetch;
they need a real browser session, and are unsurveyed rather than uninteresting.

## What HZ+'s 398 plugins actually contain · surveyed 2026-09-07 · v0.86.0

The whole `plugins/` directory was downloaded and classified mechanically, because "399 plugins"
had been cited in `../CLAUDE.md` as per-site knowledge we lose without ever being opened.

**Licence: MIT** (Oleg Anashkin 2014-2025, Romain Vallet 2012). Reuse is permitted with the notice
retained — there is no legal reason not to take from it, only architectural ones.

| | Plugins | What it means for us |
|---|---|---|
| Purely declarative — `hoverZoom.urlReplace()` only, no DOM or network | **173** | Harvestable. Each call is `(selector, search, replace)` where search/replace is a plain URL transform, the same shape as an `UPGRADES` rule. |
| Mixed | **81** | Partly harvestable. |
| No `urlReplace` at all — fully imperative | **144** | Not transferable at any price; see below. |

523 `urlReplace` calls in total.

### The imperative half cannot be ported, and the reason is architectural, not effort

Those plugins are jQuery running against a pre-scanned page: `$('.Post').one('mouseover', …)`,
`hoverZoom.prepareLink(el, src)`, and `chrome.runtime.sendMessage({action:'ajaxRequest'})` for a
background-page fetch. Every one of those is a thing this script does not have and has decided not
to have — the `.one('mouseover')` binding *is* the pre-scan our design invariant exists to reject.
Porting one means porting their architecture with it.

The two biggest, `facebook.js` (47 KB) and `instagram.js` (45 KB), go further: they **hook
`XMLHttpRequest.prototype.open` and `window.fetch`** to capture the site's own API traffic, and
issue authenticated GraphQL calls carrying `fb_dtsg` and hardcoded `doc_id` constants.
`tiktok_a.js` reads `document.cookie` and calls the private item API. That is the same
"permanent network interception plus a cache" that the Google Images section above refuses.

### What was taken

- **The marker vocabulary.** Their searches are dominated by the same token family ours uses —
  `thumb` ×70, `small` ×63, `medium` ×37, `thumbnail` ×22. The tokens that recur in theirs and were
  missing from ours are `square` ×15, `tiny` ×15, `mini` ×8 and `micro` ×6, so all four were added
  to both the path-segment and filename-suffix rules in v0.86.0. `_sq`, `_th` and `_md` were already
  covered by the opaque-size-code rule, which is why they are not in the list.

### What was looked at and deliberately not taken

- **`/sample/`, `/crop/`, `/cache/` as strippable segments** (~15 plugins each). `sample` on the
  booru family is a real intermediate size whose parent directory differs per site; `crop` and
  `cache` are structural directories that usually have no sibling original. Deleting them produces
  a plausible URL that 404s, which is the over-match failure this file opens with.
- **ytimg `hqdefault.jpg` → `maxresdefault.jpg`.** Correct as a transform, near-useless here: an
  embedded YouTube thumbnail sits inside a link to a video page, so `videoLinkReason()` refuses it
  before the resolver ran unless `videoMode` was `all`. Since v0.531.0 that gate is open on every hover: worth a look.

### The inline-JSON scan was measured before building it, and it does not pay · v0.87.0

**Measured live 2026-09-07 in a logged-in Chrome.** The rule below was going to be built on the
strength of `facebook.js`'s design. Four pages were checked first — count image URLs in the DOM,
count them in every inline `<script>`, and see how many DOM thumbnails have a *bigger* sibling
under the same id.

| Page | Inline script | Image URLs in it | DOM thumbs with a bigger sibling |
|---|---|---|---|
| Instagram `/explore/` (logged in) | 788 KB | 109 | **0** — all 24 matched, every match the *same* URL |
| Pinterest search | 524 KB | **0** | 0 |
| Flickr search | 421 KB | 352 | 0 — Flickr's bigger sizes come from the photo page (`flickrSizes`, v0.400.0) |
| Facebook feed | 277 KB | 2 | inconclusive: only one fbcdn `<img>` had rendered, and FB also paints into SVG `<image>`, which `document.images` does not return |

**Instagram is the case that killed it.** Every grid thumbnail *does* appear in the inline JSON,
which looks like a hit until you compare the two URLs: they are byte-identical, same `stp=` size
token. The larger `image_versions2` candidates arrive by XHR when a post is opened — which is
exactly why `instagram.js` hooks `window.fetch` instead of reading the document.

So the mechanism is real but the payload usually is not there. **Do not build it as a general
rule.** If it is ever revisited, the only remaining candidate is Facebook, and the first thing to
check is whether a *rendered* feed carries `viewer_image.uri` in a script tag — this run could not
establish that.

Two things that came out of the run and are worth keeping:

- **`document.images` is not enough on these sites.** Facebook draws into SVG `<image>` elements,
  which that collection excludes. Any future page-wide read needs `querySelectorAll('img, image')`.
- **A URL rule beat the clever mechanism on every page where either could work.** Pinterest,
  Flickr and DeviantArt all wanted one line of `UPGRADES`, not a JSON scan.

### Pinterest · v0.87.0

The first path segment on `i.pinimg.com` is the size, and the grid serves `60x60`. Measured on
three pins: `60x60` 1.3 KB, `236x` 18 KB, `474x` 56 KB, `736x` 103 KB, `1200x` 170 KB.

**`/originals/` is not reliably the answer** — it 403'd on one of the three pins and was
byte-identical to `1200x` on the other two. Both are offered as candidates and the size gate picks
the winner, which costs one extra probe and cannot be wrong. Do not "simplify" this to `originals`
alone.

### The idea this replaced · not built

`facebook.js` does **not** rewrite the thumbnail URL — it extracts a stable id from it
(`120042242_3034295103343234_…` out of `/v/t45.5328-4/<id>_n.jpg`) and then searches the page's own
inline `<script>` JSON for that id, taking the `viewer_image.uri` it finds next to it.

That is a **broad** mechanism wearing a site plugin's clothes, and it generalises: take a stable
token from the displayed URL, scan the document's inline JSON for the same token, collect any URLs
found near it. It would cover Facebook, Instagram, and every `__NEXT_DATA__` / Nuxt / Redux-state
SPA that ships its full-size URLs in the page it already sent us. It fits our invariant — a read at
hover time, caching nothing — and it needs no API keys, no XHR hook and no cookies.

Cost to weigh before building it: inline JSON on a feed page is megabytes, so it needs a size cap
and a cheap `indexOf` pre-filter before any `JSON.parse`, and the "URLs found near the token" step
needs a rule for which one is the picture rather than an avatar or a preview.

## The five that needed a browser but no account · v0.90.0

Surveyed 2026-09-07 in a real Chrome, because all five answer a plain `curl` with 401/403. For each
one the thumbnail URL was read off the live page and every candidate transform was confirmed with
`curl` before a rule was written — two of the five turned out to need no rule at all.

| Site | Thumbnail | Verdict |
|---|---|---|
| **Unsplash** | `images.unsplash.com/photo-<id>?w=400&q=60&fit=crop&…` | **Already worked.** `E50` drops `w`/`q`/`fit` from the extensionless path; the survivor `?auto=format&ixlib=…` serves the **10.9 MB** original against the thumbnail's 29 KB. Verified live: 5563×3622 previewed. |
| **Pexels** | `images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?auto=compress&w=400` | **Already worked.** The media-path query strip leaves `?auto=compress`, which is compression not size: 1.15 MB against 16.6 KB. |
| **Etsy** | `i.etsystatic.com/…/il_510x638.<id>_<code>.jpg` | **Rule added.** The size is a *prefix* on the filename, which no existing rule reads. `il_fullxfull` measured 323 KB against 70 KB, and beats `il_1140xN` (223 KB). Verified live: 1080×1153 previewed. |
| **ArtStation** | `cdn*.artstation.com/p/assets/…/<date>/smaller_square/<name>.jpg` | **Fixed with two generic changes, no site rule** — 762×1047 verified. See below. |
| **Vimeo** | `i.vimeocdn.com/video/<id>-<hash>?r=…&region=…` | **Out of scope, correctly.** A video site: the thumbnail links to a player page, so `videoLinkReason()` refuses it before the resolver runs, exactly as on TikTok. The URL carries no size token to raise anyway — 640×360 is what is served. |

### ArtStation is why the filename rule now covers `og:image` · v0.90.0

Its thumbnail is a **400×400 square crop** of a **762×1047** original, and the URL ladder is a dead
end: `/large/`, `/original/`, `/4k/` and `/medium/` all answered **403** in place of
`/smaller_square/`, because the large sizes also drop the `<date>` path segment the thumbnail
carries. Guessing that is not a rule anyone should write.

The linked artwork page declares the right file in `og:image` and always has — but `resolve()`
refused it, because a 1:1 thumbnail against a 0.73 original fails `sameShape()`, and that test was
being applied to the declared candidate. The **filename is identical on both sides**
(`tiago-kogi-red-panda-2.jpg`), and "a matching filename already proves identity" is a rule this
file has held since v0.58.0 — it was simply never wired to the `og:image` candidate, only to the
page-body ones. It is now: `named` is set from `sameStem(declared, shown)`.

**This is the better fix and it is not about ArtStation.** A square-cropped thumbnail over a
portrait original is one of the most common shapes on the web, and every site that names its files
consistently now gets the linked page's answer instead of a shape rejection.

**It also needed a second, unrelated fix, and that one was the reason nothing happened at all.**
ArtStation's grid tile carries an overlay and a 40×40 artist avatar inside the same anchor, and the
`E18` cover walk bailed on the avatar — so the resolver never ran. See `GATES.md`, "count PEERS,
not pictures" (v0.92.0). With both changes the hover previews 762×1047 on an untouched page,
verified 2026-09-07.

The lesson is worth keeping: **the og:image fix alone looked correct and changed nothing visible.**
A URL-level fix cannot be called done until a real hover has been watched, because a gate upstream
can make it unreachable.

### The logged-in walled gardens are entirely unsurveyed · asked about 2026-09-07

Facebook, Instagram, TikTok, and the two photo-album services (Google Photos, iCloud Photos) have
**never been tested here, in any version.** Nothing below is a measurement; it is what to go and
check, so the next session does not repeat a guess as a finding.

- **They cannot be surveyed by fetch.** Every one requires a session cookie, so the only route is a
  logged-in browser — the user's own Chrome, hovering by hand or through the extension.
- **The URL is signed, and no rule in `UPGRADES` can win against that.** `scontent.*.fbcdn.net` and
  `*.cdninstagram.com` carry `_nc_ohc`, `oh=` and `oe=` — a signature over the whole URL. The
  strongest available evidence is that **HZ+'s own `facebook.js`, 47 KB of dedicated site
  knowledge, never attempts a rewrite**; it goes to the page's inline JSON for a second, separately
  signed URL instead. Treat editing an fbcdn size token as known-not-to-work rather than untested.
  It also means the `E50` size-parameter rule is not merely useless there but actively wrong.
- **Google Photos: measured and now works · v0.94.0.** The grid renders every thumbnail as a **CSS
  background on a `<div>`**, not an `<img>`, from
  `photos.fife.usercontent.google.com/pw/<opaque>=w384-h216-p-k-rw-no`. That is the same size-token
  syntax the googleusercontent rule already handles — on a host it did not list, because
  `usercontent.google.com` is not `googleusercontent.com`. Adding the host was the whole fix; the
  regex needed no change. Verified live: `=s0` returns the 1024×768 original against a 384×216
  thumbnail, and the hover previews it. Nothing else about the page needed work — the tile div is
  the topmost element at the pointer, so no cover walk is involved.
- **TikTok is a video site**, so `GATES.md`'s player rule governs before the resolver ever runs. The
  question there is not "which URL" but "does `gifLike()` classify a feed tile as a gif or a
  player" — a gates question, answered on that page, not this one.

Nothing should be written into `UPGRADES` for any of these until a real hover has been logged.

## Nothing may downgrade the frame · `E33`

`resolve()` runs two paths at once — the linked-page lookup and the candidate loop — and each
called `onHit()` on its own. The caller does `upgradeViewer(hit)` unconditionally and throws the
return value away, so **whichever path emitted last owned the display.**

That is fine cold and wrong warm. On the first hover the page fetch is slow, so the loop's still
lands first and the video replaces it; on the second hover `pageCache` and `probeCache` are warm,
the interleaving flips, and a *bigger still from the same page* lands after the video and replaces
it. Reported as "the first hover plays the video, the second shows an enlarged jpg" — the same
element, the same settings, a different answer.

Both paths now go through one `emit()`, guarded by **`betterHit(cur, next)`**, which ranks
`trusted` (the linked page's own answer) over `video` over area. The candidate loop's local
`best && best.video && !dim.video` guard only ever covered loop-versus-loop; this covers the pair.
`betterHit()` is pure and lives in the sliceable section, so `test-resolver.js` asserts the
ordering directly — the race itself is environmental and cannot be asserted, the rule can.

## Animated images, when the setting says none · `E32`

`videoMode: 'none'` used to gate video *files*, which is not what it says. On gifwow the grid is
30 animated `.webp` and no `<video>` at all, and each item page declares `og:video` → `.mp4`
**and** `og:image` → an animated `.gif`; at `none` the resolver skipped the mp4 and fell straight
through to the GIF. Half the tiles still moved.

`sniffAnimated()` reads a candidate's first 4 KB and answers from the container:

- **WebP** — a `VP8X` chunk with bit `0x02` of its flags byte set, or an `ANMF` chunk present.
- **GIF** — the `NETSCAPE2.0` application extension. Not a frame count: counting image
  descriptors means walking LZW block chains, and the loop extension is on essentially every
  animated GIF in the wild.
- **APNG** — an `acTL` chunk before `IDAT`.

Verified against gifwow's real tiles: 6 of 6 animated, the static logo not.

- **It needs `GM_xmlhttpRequest`, and that is why the grant was added.** A plain `fetch` of the
  file is blocked — measured: `gifpit.com` sends no CORS headers, and the media is nearly always
  on a different origin from the page. `mode: 'no-cors'` returns an opaque body, and the canvas
  route taints. There is no same-origin-only version of this that fixes the reported case.
- **Only with the bar's ▶ off (`videoMode: 'none'` until v0.531.0), and only for `.gif`/`.webp`/`.png`/`.apng`.** It
  is one extra request per candidate, paid only when stillness was asked for. The panel hint says so.
- **A missing grant degrades to "not animated"**, so the test page — whose GM shim has no
  `GM_xmlhttpRequest` — cannot exercise this. `sniffAnimated()` is pure and asserted over
  synthetic headers instead.
- **A false positive costs one refused preview in one mode.** That is why the GIF test is the
  loop extension rather than something stricter.
- **`headBytes()` keeps only the first `ANIM_HEAD` bytes of whatever came back.** A server that
  ignores `Range` (Python's `SimpleHTTPRequestHandler`, so the test server) returns the whole
  file, and `sniffAnimated()` would otherwise walk it byte by byte.
- **It reads `videoPreviewsOn()`, not the stored setting.** The ▶ in the bar is the same switch
  per tab (`E27`); until v0.78.0 the sniff ignored it and animated GIFs kept moving after ▶.

## The probe budget keeps the sure things · `E46`

`MAX_PROBES` (8) bounds the requests one hover may cost. It is spent on the **guesses** — data
attributes, srcset entries, URL rewrites — and never on the two candidates that are not guesses:
the ancestor link when it names a media file, and the displayed src, which is the fallback. Both
carry `keep: true` out of `collectCandidates()` (a duplicate arriving with `keep` upgrades the
earlier entry) and `resolve()` filters with `c.keep || budget-- > 0`, so order is preserved and only
guesses are dropped.

**A srcset list contributes its two widest entries** (`SRCSET_KEEP`), whatever its length. The rest
are strictly smaller derivatives of the same picture, which can never beat the widest and cost a
download each to be rejected. Two rather than one so a widest entry that 404s still has a
fallback.

Measured before the fix: an 8-entry srcset inside `<a href="photo.jpg">` — eight probes, all
srcset, seven downloaded only to be rejected, the link never tried, no preview. Seven entries:
the link was candidate eight and hit.

### Image probes time out, and a miss is not for life

`probeVideo()` has always had its 6 s. Without a timeout at all, a stalled candidate parked the
resolver on that URL for every later hover of the element, since the never-settling promise was
cached. A probe that answers `null` is forgotten after `PROBE_RETRY_MS` (30 s) so a rate-limited
burst is not a dead URL for the page's life. A hit is cached for the page's life.

## Waiting, diagnosing, retrying · `E52` · v0.88.0–v0.89.0

The flat 20 s wait is gone. One number could not serve both a dead host and an 8 MB original on a
slow link, so the budget is now derived per URL.

1. `imageAttempt()` starts a plain `Image` — **still a plain `Image`, so probing is still
   preloading**, and the browser cache holds what it fetched. Do not swap this for GM_xhr.
2. **At `LIVENESS_MS` (3 s) of silence, one ranged GET fires** (`diagnose()`, 4 KB, GM_xhr so CORS
   and the page's CSP do not apply). It is the only paid step, it fires only when already waiting,
   and it is cached per URL so retries do not re-pay it.
3. The verdict routes: `gone` (4xx) and `busy` (429, or `Retry-After` on 403/503) are **definitive
   and never retried**; `dead` aborts; `alive` sets the budget from the file's own size,
   `max(5 s, size / 100 KB/s)` capped at `ATTEMPT_CEIL_MS` (20 s).
4. Up to `IMAGE_TRIES` (3) attempts, under a `PROBE_TOTAL_MS` (30 s) wall clock.
5. **A download still arriving is never cut by 3 or 4** (v0.588.0). When a cap runs out and the `Image` already has a
   `naturalWidth` (its header is in), or the diagnosis found it alive and over 2 MB, the attempt gets `SLOW_SHARE` (3) × its
   size at `IMG_RATE`, 20 s to `SLOW_MAX_MS` (5 min). A cut throws away every byte: six 14 MB originals on a 2 MB/s
   line each needed ~40 s, so all were cut at 30 s and started again, for ever, on a full line (user's Windows 7 exports,
   2026-12-30). `fetchBlob` likewise times silence (20 s since the last `onprogress`), not length; a stall
   (`bytesStall`) does not mark the host as refusing bytes.

### Three things here are load-bearing and non-obvious

- **A diagnostic that times out means SLOW, never dead.** This was measured wrong first: with a 4 s
  diagnostic against an 8 s server, the ranged request timed out and the picture was declared dead
  — the exact case the design existed to rescue. `DIAG_MS` is now 10 s, and only an explicit
  `onerror` (a refused connection) is fatal. `ontimeout` yields `unknown`, which keeps waiting.
  Test case B in `test-pages/failure-and-timeout.html` is that regression.
- **`unknown` also covers "GM_xhr never worked here".** If the grant is missing or a permission
  dialog is pending, every request answers nothing — and reading that as death would fail every
  picture on the page in three seconds. `gmXhrWorks` is set by the first response of any kind, and
  nothing is called dead before it is true.
- **An error arrives in milliseconds, before the liveness deadline can fire.** So a 404 would spend
  all three attempts un-diagnosed. `probeImage()` diagnoses after an error too, before deciding to
  try again.

### A user gesture always retries · `probe(url, fresh)`

A hover is a gesture, so `onOver` sets `token.fresh` and a **settled** miss is evicted — the URL,
its diagnosis, and its cached verdict. A probe still in flight is never evicted (that would double
the request). `PROBE_RETRY_MS` stays as the automatic path for everything that is not a gesture.

## What a failed picture shows · `E53` · v0.88.0

Nothing loaded **and something actually failed**: the frame shows the page's own picture with the
reason on the caption's meta line — `JPEG · 200 × 150 · 4 KB · not found (404)`.

**The condition is narrower than `TOUR.md` §8 asks for, deliberately.** §8 says "never blank, never
skipped", but that is written for a tour, where an entry the user is stepping through must exist
even when it is broken. On an ordinary hover the same rule would pop a blurry thumbnail over every
picture on the page that simply has no bigger version — which is the size gate working, not a
failure. So `resolve()` sets `token.failure` only when a candidate was *probed and failed*, never
when candidates were merely rejected for being too small or the wrong shape. Restore the wider
behaviour when the tour is built, gated on tour mode.

`view.reason` carries the text; `upgradeViewer()` clears it, because an upgrade landing means the
failure has been superseded.

**`showFallback()` sizes the picture from `probe(url)`, never from `nativeSize(el)`.** The
displayed src is always a candidate, so the probe is already cached and costs nothing. Sizing it
from the element is `E45`: a `srcset` `<img>` reports `naturalWidth` divided by the chosen
candidate's density, `verifyMedia()` then sees the file's real pixels on `load`, marks the URL
unstable for the tab and calls `cancel()` — the window opens and closes in one frame, and the
picture is refused for the rest of the tab. Shipped that way in v0.88.0, reported as "the preview
flashes and goes away" (the pre-v0.10.0 symptom, back through a different door), fixed in
v0.103.0. Case D in `test-pages/failure-and-timeout.html` is the regression: A with a 2× `srcset`.

## Rule health · v0.201.0

Every `UPGRADES` entry is wrapped in `rule(name, report, fn)`. `ruleOutcome()` tallies, per
`name|image host` in GM key `ruleHealth`, whether the rule's guess loaded (`h`) or got a 4xx
(`f` = 4xx in a row, `since` = first of them). Timeouts, 5xx, 429 and "no GM_xhr" are **not
counted** — only a `diagValue` of `gone` is proof the guess is wrong. The tour's speculative
resolves count too.

- **Skip** (`ruleSkipped()`): a rule with `h === 0` and `f >= 10` on a host is left out of the
  candidates, except every 10th time (`s`). Never skipped once it has worked there — Flickr 2048 and
  imgur's `.mp4` fail for many pictures on hosts where they also succeed, and skipping them would
  lose real upgrades.
- **Report** (`brokenRules()`, a list under *Diagnostics* in the settings panel since v0.218.0 —
  it was a yellow box at the top, which read to users as an error they had caused and could do
  nothing about): only rules with `report: true`, at `f >= 10`, whatever `h` is. `h === 0` is
  worded "has never worked here, so it is skipped" — a rule matching a site it was not written for
  (booru thumbnail on nexusmods' `/thumbnails/`), not a site change; `h > 0` is "the site may have
  changed". `report` means "a 404 here is abnormal": site rules
  whose target always exists. Generic rules (size suffixes, path markers, size code) and optional
  sizes (Flickr 2048, Pinterest originals, imgur clip) are `false`, or the box fills with noise.
  The flag is read from the current `UPGRADES`, not stored, so changing it takes effect at once.
- Capped at 300 entries, oldest-touched evicted. Clear in the panel deletes the listed entries.
- It detects, it does not repair. The repairs are the linked-page fallback (v0.200.0, case 43) and
  taught patterns (below).

## Taught patterns · `E75` · v0.218.0

The ground truth the shared learning rules call "the user teaching". The bar's magnifier
(`teachShown()`: placed, not a clip, `view.url === activeShown`) opens a popover; the user pastes or
drops the original's address. `teachSubmit()` probes it — must load and be larger in pixels than
what is showing — then `upgradeViewer()`s to it and stores `taughtRuleFrom(thumb, original)` in
`cfg.taughtRules[thumb host]` (kept across Reset). `collectCandidates()` tries
`taughtCandidates()` first, ahead of data attributes. Case 44 on the test page.

`taughtRuleFrom` (pure, asserted in `test-resolver.js`):
- Tokens are alternating `[A-Za-z0-9]+` words and separator runs. The changed middle is what is
  left after the common token prefix and suffix.
- Context around the middle is chosen by **cost**: fewest plain words on the left (100 each), then
  on the right (60 each), then fewest tokens — among windows whose rule **reproduces the example
  exactly**. Plain words are the picture-specific risk: v0.218.0's first cut used a fixed two-token
  window and learned `teach/sm/one → teach/lg/one`, which never carried to `two`. Right is cheaper
  so an insertion before the extension anchors on `.jpg`, not on the file name.
- Context words with a digit are ids → `([A-Za-z0-9]+)`; middle words with a digit keep their
  letters (`w400` → `(w\d+)`). A middle word in the original equal to a thumbnail word is a
  back-reference, and the window widens to capture it wherever it sits.
- The pattern needs at least one word with letters, and gets `(?<![A-Za-z0-9])` / `(?![A-Za-z0-9])`
  at word ends so `small` never matches inside `Xsmallx`.
- An original carrying a digit word of 5+ chars that the thumbnail lacks (a hash) cannot be
  derived: the rule is `one: true`, an exact match for that one picture. A new word shaped like a
  replaced one (`w400` → `w2048`, same letters) is a size, not an id.
- Taught rules are never dropped by learning (user-made); a wrong generalisation costs one failed
  probe per hover on that host until removed in the panel. Not counted in rule health.

---

## Why this exists

Hover Zoom+ (extesy/hoverzoom) zooms some images on a page and silently ignores others. That is
not a settings problem. Its generic fallback, `prepareDownscaledImages()` in `js/hoverzoom.js`,
gates every bare `<img>` behind five hardcoded rules, none of them user-configurable:

1. `src.toLowerCase().lastIndexOf('.jpg') != src.length - 4` — **only `.jpg`, and only when the
   extension is the final 4 characters.** Rejects `.jpeg`, `.png`, `.webp`, `.avif`, `.gif`, and
   any URL with a query string (`photo.jpg?w=400`).
2. not `document.body.firstChild`
3. must carry an explicit width/height/max-width/max-height
4. `if (widthAttr > 300 || heightAttr > 300) return;` — thumbnails displayed over 300px are dropped
5. natural size must be `> displayed * 1.8`

Plus two defects in the same block:

- **Global single-slot lock.** `if (document.body.querySelector('#hzDownscaled') !== null) return;`
  — only one image can be measured at a time, and the handler is `.one('mouseover')`, so an image
  hovered while another probe is in flight is skipped permanently. Added by the maintainer in
  commit `b47d17a` (2021-07-29) as a performance fix.
- **No `error` handler on the probe element.** If a probe's src fails to load, `#hzDownscaled` is
  never removed and the guard above blocks *every* remaining image on the page for good.

Reported upstream and still open: [#395](https://github.com/extesy/hoverzoom/issues/395)
(query strings, 2018, zero comments), [#888](https://github.com/extesy/hoverzoom/issues/888)
(`.jpg` only, 2022), [#779](https://github.com/extesy/hoverzoom/issues/779) (generic zoom, 2021).
The repo is active but effort goes to per-site plugins — 399 of them in `plugins/`; the generic
path has been touched twice ever, both times in 2021.

## A site's own viewer lookup · `siteLookup` · v0.375.0

sxypix.com gallery thumbnails (`x.sxypix.com/pixi/<token>/<exp>/s/…/<stem>.jpg`) have no link, and every
size has its own signed token, so no URL rewrite can reach the `/n/` (800 px jpg) or `/o/` original
(`pixiw`, `.webp`, measured 1600–2008 px). The site's click handler POSTs `x, pid, aid, ghash, width` (from
`.gallgrid`'s data attributes; `width` changes nothing) to `/php/gall.php`; the JSON's `r` holds every
picture's `data-src` for both, keyed by the thumbnail's stem. `siteLookup` runs it once per gallery
(`pageCache`) and hands the URLs to the linked-page branch of `resolve()` as `page.body` (same stem =
named, largest wins). Gallery-mode cells never reach `resolve()`: `galResolve` calls `siteLookup(img, thumb,
item.base)`, which reads the ids from the fetched gallery page (`pageText`), then `galPageBest` (v0.376.0–
v0.377.0). `data-ow` under-reports (525 for a 1600 file): never trust it over the probe.
pemsrv.com on that site is an ad network (`popunder1000.js`), not an image host.

**Flickr (v0.400.0, `flickrSizes`):** `_h`, `_k`, `_3k`–`_6k` and `_o` each carry their own secret, so the
`Flickr 2048` rule (same secret, `_k`) never hits on current photos; `_b` (1024) is the largest guessable size.
On flickr.com `siteLookup` reads `/photo.gne?id=<id>` (same-origin) and declares its largest listed size
(`o` > `6k` … `k` > `h` > `b`); it runs even when the thumbnail has a link, because the photo page's `og:image`
is `_b`. Measured 2026-11-26 on Explore: 9 of 10 photos list `_k` or larger; one owner allows only up to `_b`.

**wallhaven (v0.404.0, `wallFull`):** thumbnails (`th.wallhaven.cc/small|lg/<xx>/<id>.jpg`) are fixed 3:2 crops and the
file is `w.wallhaven.cc/full/<xx>/wallhaven-<id>.jpg|png` (extension unknown without the page), so the shape test and
`sameStem` both refuse it. `siteLookup` reads `/w/<id>` and returns it with `same: true`, which marks the declared
URL as named (no shape test) in `resolve()` and `galPageBest()`.

## Known limits

- HZ+'s 398 plugins were classified in v0.86.0 — **173 are pure URL rewrites, 144 are jQuery
  against a pre-scanned page, and the two biggest hook `XMLHttpRequest` to read Facebook's and
  Instagram's own API traffic.** The vocabulary worth harvesting has been harvested. Do not re-open
  the directory expecting more without reading
  [`docs/RESOLVER.md`](docs/RESOLVER.md)'s survey first — it says what was taken, what was refused
  and why, and names the one mechanism still worth building. The generic resolver wins on the long
  tail and loses on hostile sites. Add narrowly-scoped rules to `UPGRADES` only with host checks and
  negative tests.
- The resolver keeps probing past the first hit and upgrades the preview in place each time
  something strictly bigger turns up. It costs up to `MAX_PROBES` (8) requests per hover instead of
  usually one. This was `keepSearching` (before that `preferLargest`, off) and is unconditional
  since v0.39.0: the whole point is to end up with the best size, so stop-at-first-hit was a switch
  for turning the feature off.
