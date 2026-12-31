// Standalone checks for the pure URL logic in Hover-Zoom.user.js.
// Slices the pure section out of the userscript and evaluates it with a stub
// location, so the rules under test are the shipped ones, not a copy.
//   node test-resolver.js

const fs = require('fs');

const src = fs.readFileSync(require('path').join(__dirname, 'Hover-Zoom.user.js'), 'utf8');
const start = src.indexOf('    function parseSrcset');
const end = src.indexOf('    const DATA_ATTRS');
if (start < 0 || end < 0) { console.error('markers not found'); process.exit(1); }

// The video-link heuristic lives further down the file, outside the pure-URL slice.
const vStart = src.indexOf('    const VIDEO_LINK_RE');
const vEnd = src.indexOf('    const PLAYER_UP');
if (vStart < 0 || vEnd < 0) { console.error('video markers not found'); process.exit(1); }
const VIDEO_LINK_RE = new Function(
    src.slice(vStart, vEnd) + '\nreturn VIDEO_LINK_RE;')();

// The banner gate's first three conditions need only the picture's own rectangle, so they
// slice out and run with no DOM at all. That is what lets `banner-test-sites.md` -- ~40 live
// pages measured in two browsers on 2026-09-04 -- be asserted here instead of merely written
// down, which is how the old gate's thresholds drifted onto real sites' geometry unnoticed.
const bStart = src.indexOf('    const BANNER_TOP');
const bEnd = src.indexOf('    // Returns WHICH condition decided');
if (bStart < 0 || bEnd < 0) { console.error('banner markers not found'); process.exit(1); }
const bannerShape = new Function(
    src.slice(bStart, bEnd) + '\nreturn bannerShape;')();

// gifLike() is the whole animated-image/player distinction and it reads only element
// properties, so it slices out and runs against plain objects with no DOM at all.
const gStart = src.indexOf('    const GIF_MAX_SECS');
const gEnd = src.indexOf('    // The first non-gif');
if (gStart < 0 || gEnd < 0) { console.error('gifLike markers not found'); process.exit(1); }
const gifLike = new Function(src.slice(gStart, gEnd) + '\nreturn gifLike;')();

// sizeFromHeaders() reads raw header text and nothing else. It is asserted here because the
// 206 trap is invisible at runtime: reading Content-Length on a partial response gives 4096
// for a 9 MB file, and the only symptom is a waiting budget that is far too short.
const szStart = src.indexOf('    function sizeFromHeaders');
const szEnd = src.indexOf('    // A silent GM_xhr means');
if (szStart < 0 || szEnd < 0) { console.error('sizeFromHeaders markers not found'); process.exit(1); }
const sizeFromHeaders = new Function(
    src.slice(szStart, szEnd) + String.fromCharCode(10) + 'return sizeFromHeaders;')();

const location = { href: 'https://example.com/page/index.html' };
const body = src.slice(start, end);
const exported = new Function('location', body +
    '\nreturn {parseSrcset, looksLikeImage, isVideoUrl, upgradeCandidates, upgradeRules, linkParamCandidates, blockMatch, sameStem, sameFileId, bodyMatches, urlStem, betterHit, sniffAnimated, sniffFormat, gifFrames, taughtRuleFrom, taughtApply};')(location);
const { parseSrcset, looksLikeImage, isVideoUrl, upgradeCandidates, upgradeRules, linkParamCandidates, blockMatch, sameStem, sameFileId, bodyMatches, urlStem, betterHit, sniffAnimated, sniffFormat, gifFrames, taughtRuleFrom, taughtApply } = exported;

let pass = 0, fail = 0;
const NL = String.fromCharCode(10);
function eq(label, got, want) {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (ok) { pass++; } else { fail++; console.log('FAIL ' + label + '\n  got  ' + JSON.stringify(got) + '\n  want ' + JSON.stringify(want)); }
}
function has(label, list, wanted) {
    const ok = list.includes(wanted);
    if (ok) { pass++; } else { fail++; console.log('FAIL ' + label + '\n  wanted ' + wanted + '\n  in    ' + JSON.stringify(list, null, 1)); }
}

// ---- srcset parsing
eq('srcset w-descriptors sort widest first',
    parseSrcset('a-320.jpg 320w, a-1280.jpg 1280w, a-640.jpg 640w'),
    ['a-1280.jpg', 'a-640.jpg', 'a-320.jpg']);

eq('srcset x-descriptors outrank bare w',
    parseSrcset('a.jpg 1x, b.jpg 2x'),
    ['b.jpg', 'a.jpg']);

eq('srcset tolerates commas inside CDN transform paths',
    parseSrcset('https://cdn.x/img/w_100,h_100/a.jpg 100w, https://cdn.x/img/w_900,h_900/a.jpg 900w'),
    ['https://cdn.x/img/w_900,h_900/a.jpg', 'https://cdn.x/img/w_100,h_100/a.jpg']);

// ---- format detection: every case HZ+'s `.jpg`-only check rejects
['a.jpg', 'a.jpeg', 'a.png', 'a.webp', 'a.avif', 'a.gif', 'a.JPG', 'a.svg', 'a.jxl'].forEach(function (n) {
    const u = 'https://example.com/' + n;
    if (looksLikeImage(u)) pass++; else { fail++; console.log('FAIL format ' + n); }
});
eq('query string does not defeat detection', looksLikeImage('https://example.com/a.jpg?w=400'), true);
eq('fragment does not defeat detection', looksLikeImage('https://example.com/a.png#x'), true);
eq('extensionless with format param', looksLikeImage('https://cdn.example.com/i/abc?format=webp'), true);
eq('html page is not an image', looksLikeImage('https://example.com/photo/12345'), false);
eq('trailing slash after the extension (porntrex get_image)', looksLikeImage('https://www.porntrex.com/get_image/14/d0d7/sources/0/768/34901.jpg/'), true);
eq('extension mid-path is not an image', looksLikeImage('https://example.com/a.jpg/comments/'), false);

// ---- upgrade rules
has('strips resize query params',
    upgradeCandidates('https://cdn.example.com/a.jpg?w=400&h=300&quality=70'),
    'https://cdn.example.com/a.jpg');

// The query on a media path is decoration over a file that exists either way, so
// dropping it asks for the same picture bigger. The query on a SCRIPT path is the
// request itself — a rotating forum banner answers `/banner.php` with an unrelated
// picture, and probe and frame then agree on it perfectly. Reported 2026-09-03.
none('no query strip on a path with no media extension',
    'https://forum.example.com/banner.php?loc=header&w=1200');
none('no query strip on an extensionless endpoint',
    'https://forum.example.com/images/random?section=4&size=large');
has('query strip still applies to a media path',
    upgradeCandidates('https://cdn.example.com/b.png?width=200&thumb=1'),
    'https://cdn.example.com/b.png');

has('twitter name=small -> orig',
    upgradeCandidates('https://pbs.twimg.com/media/ABC.jpg?format=jpg&name=small'),
    'https://pbs.twimg.com/media/ABC.jpg?format=jpg&name=orig');

has('girl-atlas !sml -> !lrg',
    upgradeCandidates('https://girl-atlas.com/static/albums/2026-11-05/6aec028f4a0b3fea2a199eab/000-mzujs.jpg!sml'),
    'https://girl-atlas.com/static/albums/2026-11-05/6aec028f4a0b3fea2a199eab/000-mzujs.jpg!lrg');
none('girl-atlas !lrg stays',
    'https://girl-atlas.com/static/albums/2026-11-05/6aec028f4a0b3fea2a199eab/000-mzujs.jpg!lrg');

has('wordpress -150x150 suffix',
    upgradeCandidates('https://site.com/wp-content/uploads/2024/03/pic-150x150.jpg'),
    'https://site.com/wp-content/uploads/2024/03/pic.jpg');

has('shopify _400x400 suffix',
    upgradeCandidates('https://cdn.shopify.com/s/files/1/x/pic_400x400.jpg'),
    'https://cdn.shopify.com/s/files/1/x/pic.jpg');

has('cloudinary transform segment',
    upgradeCandidates('https://res.cloudinary.com/demo/image/upload/w_400,h_300,c_fill/sample.jpg'),
    'https://res.cloudinary.com/demo/image/upload/sample.jpg');

has('googleusercontent =s400 -> =s0',
    upgradeCandidates('https://lh3.googleusercontent.com/abc=s400-c'),
    'https://lh3.googleusercontent.com/abc=s0');

// Google Photos serves every grid thumbnail as a CSS background on photos.fife.usercontent.
// google.com — the same size-token syntax, a host the rule did not list. Measured live
// 2026-09-07: =w384-h216-p-k-rw-no is 384x216, =s0 is the 1024x768 original.
has('google photos host uses the same size token',
    upgradeCandidates('https://photos.fife.usercontent.google.com/pw/AP1GczABCxyz=w384-h216-p-k-rw-no'),
    'https://photos.fife.usercontent.google.com/pw/AP1GczABCxyz=s0');

has('mediawiki thumb path',
    upgradeCandidates('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Cat.jpg/220px-Cat.jpg'),
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Cat.jpg');

has('mediawiki thumb host moves to the upload host',
    upgradeCandidates('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Cat.jpg/250px-Cat.jpg?utm_source=en.wikipedia.org&utm_content=thumbnail'),
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Cat.jpg');

{
    const rs = upgradeRules('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Cat.jpg/250px-Cat.jpg');
    const mw = rs.find(r => r.url === 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Cat.jpg');
    eq('a rule candidate names its rule, report flag and source host',
        mw && [mw.rule.ruleName, mw.rule.report, mw.host], ['MediaWiki thumbnail', true, 'thumb.wikimedia.org']);
    eq('every rule candidate is named', rs.every(r => typeof r.rule.ruleName === 'string'), true);
}

has('squarespace format bump',
    upgradeCandidates('https://images.squarespace-cdn.com/content/x/pic?format=500w'),
    'https://images.squarespace-cdn.com/content/x/pic?format=2500w');

has('generic /thumb/ path segment',
    upgradeCandidates('https://site.com/images/thumb/pic.png'),
    'https://site.com/images/pic.png');

has('generic _thumb filename suffix',
    upgradeCandidates('https://site.com/images/pic_thumb.png'),
    'https://site.com/images/pic.png');

// ---- Etsy. Measured live 2026-09-07: il_510x638 is 70 KB, il_1140xN 223 KB, il_fullxfull 323 KB.
has('etsy size prefix to fullxfull',
    upgradeCandidates('https://i.etsystatic.com/19619146/r/il/ee675c/6642205685/il_510x638.6642205685_jhs0.jpg'),
    'https://i.etsystatic.com/19619146/r/il/ee675c/6642205685/il_fullxfull.6642205685_jhs0.jpg');
has('etsy handles the xN form the ladder also uses',
    upgradeCandidates('https://i.etsystatic.com/1/r/il/aa/22/il_794xN.123_abc.jpg'),
    'https://i.etsystatic.com/1/r/il/aa/22/il_fullxfull.123_abc.jpg');
none('the etsy rule is host-scoped', 'https://cdn.other.com/il_510x638.123_abc.jpg');

// ArtStation's thumbnail is a 400x400 square crop of a 762x1047 original, so the shape test
// refuses the og:image the linked page declares — and the filename is identical either side.
// That match is what overrides it; see the `named` flag in resolve(). Measured 2026-09-07.
eq('artstation thumbnail and original share a stem across different size segments',
    sameStem('https://cdna.artstation.com/p/assets/images/images/001/936/185/large/tiago-kogi-red-panda-2.jpg',
             'https://cdna.artstation.com/p/assets/images/images/001/936/185/20160207045143/smaller_square/tiago-kogi-red-panda-2.jpg'),
    true);

// ---- Pinterest. Sizes measured live 2026-09-07 on three pins: 60x60 1.3KB, 236x 18KB,
// 474x 56KB, 736x 103KB, 1200x 170KB. /originals/ was 403 on one of the three and identical to
// 1200x on the other two, so both are offered rather than either alone.
has('pinterest size segment to originals',
    upgradeCandidates('https://i.pinimg.com/60x60/fa/de/85/fade85201d3af07f0c74573447544e67.jpg'),
    'https://i.pinimg.com/originals/fa/de/85/fade85201d3af07f0c74573447544e67.jpg');
has('pinterest size segment to 1200x, the fallback when originals 403s',
    upgradeCandidates('https://i.pinimg.com/236x/fa/de/85/fade85201d3af07f0c74573447544e67.jpg'),
    'https://i.pinimg.com/1200x/fa/de/85/fade85201d3af07f0c74573447544e67.jpg');
has('pinterest already at originals still offers 1200x',
    upgradeCandidates('https://i.pinimg.com/originals/fa/de/85/fade85201d3af07f0c74573447544e67.jpg'),
    'https://i.pinimg.com/1200x/fa/de/85/fade85201d3af07f0c74573447544e67.jpg');

// The marker vocabulary was widened from HZ+'s 398 plugins, where these four are the tokens
// that recur outside our list. See RESOLVER.md "What HZ+'s plugins actually contain".
has('generic /tiny/ path segment',
    upgradeCandidates('https://site.com/gallery/tiny/pic.jpg'),
    'https://site.com/gallery/pic.jpg');
has('generic /square/ path segment',
    upgradeCandidates('https://site.com/gallery/square/pic.jpg'),
    'https://site.com/gallery/pic.jpg');
has('generic _mini filename suffix',
    upgradeCandidates('https://site.com/images/pic_mini.png'),
    'https://site.com/images/pic.png');
has('generic -micro filename suffix',
    upgradeCandidates('https://site.com/images/pic-micro.png'),
    'https://site.com/images/pic.png');

// ---- an OPAQUE size code on the stem, where no vocabulary names it.
// my.evilmilk.com serves the same picture at _t3 (340px), _s (600px) and bare (720px), so the
// bare stem is the top of the ladder. Measured live 2026-09-05.
has('opaque _t3 size code is stripped to the bare stem',
    upgradeCandidates('https://my.evilmilk.com/p/5bq-4evr26_t3.jpg'),
    'https://my.evilmilk.com/p/5bq-4evr26.jpg');

has('a tilde in the stem does not stop it',
    upgradeCandidates('https://my.evilmilk.com/p/5bq-4evq~p_t3.jpg'),
    'https://my.evilmilk.com/p/5bq-4evq~p.jpg');

has('two-letter size codes are stripped', upgradeCandidates('https://site.com/i/pic_xl.jpg'),
    'https://site.com/i/pic.jpg');

has('a hyphen separator works the same', upgradeCandidates('https://site.com/i/pic-v2.jpg'),
    'https://site.com/i/pic.jpg');

// The token is capped at two characters MINIMUM and four maximum, which is what keeps this rule
// off single-letter suffixes -- imgur's _d, and the _a/_b of a numbered series.
none('a single-letter suffix is too ambiguous to strip', 'https://site.com/i/diagram_a.jpg');
none('so is _s, which is a THUMBNAIL on one evilmilk host and the ORIGINAL on the other',
    'https://site.com/i/picture_s.jpg');
none('a digit-only suffix is a series number, not a size',
    'https://site.com/i/photo_1.jpg');
none('a digit-led token is not a size code here', 'https://site.com/i/logo_2x.png');
none('a real word is left to the named-vocabulary rule above',
    'https://site.com/i/picture_large.jpg');
none('the remaining stem must be at least three characters',
    'https://site.com/i/ab_t3.jpg');

// ---- imgur thumbnail suffixes. The positive cases are all measured against the live host
// (2026-09-03); the negative ones are the point of the rule, because a bare id with its last
// character removed is a REAL image of something else and would load without complaint.
has('imgur _d thumbnail suffix, query dropped with it',
    upgradeCandidates('https://i.imgur.com/T22ZUhZ_d.jpg?maxwidth=520&shape=thumb&fidelity=high'),
    'https://i.imgur.com/T22ZUhZ.jpg');

// .webp is imgur's transcode and is STILL for an animated post, so it is rewritten to .jpg,
// which returns the stored original bytes whatever the real format is.
has('imgur _d on a webp thumbnail, rewritten away from webp',
    upgradeCandidates('https://i.imgur.com/KlprxXs_d.webp'),
    'https://i.imgur.com/KlprxXs.jpg');

has('imgur single-letter suffix on an 8-char basename',
    upgradeCandidates('https://i.imgur.com/KlprxXsm.webp'),
    'https://i.imgur.com/KlprxXs.jpg');

has('imgur single-letter suffix on a 6-char basename (5-char id)',
    upgradeCandidates('https://i.imgur.com/T22ZUh.jpg'),
    'https://i.imgur.com/T22ZU.jpg');

has('imgur ?tb animated thumbnail on a bare id',
    upgradeCandidates('https://i.imgur.com/zFAj8eD.webp?tb'),
    'https://i.imgur.com/zFAj8eD.jpg');

has('imgur bare webp is still worth rewriting — it is the de-animated transcode',
    upgradeCandidates('https://i.imgur.com/zFAj8eD.webp'),
    'https://i.imgur.com/zFAj8eD.jpg');

// Every imgur URL now also yields the moving original, so "left alone" no longer means
// "no candidates" — it means THE ID WAS NOT TRUNCATED. That is the bound whose failure
// shows the wrong picture (T22ZUh.jpg is a real image of something else entirely), so it
// is asserted directly rather than inferred from an empty list.
onlyVideo('imgur bare 7-char id is left alone',
    'https://i.imgur.com/T22ZUhZ.jpg', 'https://i.imgur.com/T22ZUhZ.mp4');
onlyVideo('imgur bare 5-char id is left alone',
    'https://i.imgur.com/T22ZU.jpg', 'https://i.imgur.com/T22ZU.mp4');
onlyVideo('imgur bare 7-char png id is left alone',
    'https://i.imgur.com/KlprxXs.png', 'https://i.imgur.com/KlprxXs.mp4');
none('the imgur rule is host-checked', 'https://notimgur.com/T22ZUhZ_d.jpg');
none('imgur nested paths are not ids', 'https://i.imgur.com/a/b/T22ZUhZ_d.jpg');

// ---- the moving original. Measured 2026-09-03: EDiKb3d.jpg is image/jpeg and a single
// frozen frame, EDiKb3d.mp4 is 10.85 s of the actual post at the same 480×854. For that
// kind of imgur post the animated form does not exist as an image at all.
eq('the video candidate is offered FIRST, ahead of the still',
    upgradeCandidates('https://i.imgur.com/EDiKb3d_d.jpg?maxwidth=520&shape=thumb')[0],
    'https://i.imgur.com/EDiKb3d.mp4');
has('imgur thumbnail still also yields the image original',
    upgradeCandidates('https://i.imgur.com/EDiKb3d_d.jpg?maxwidth=520&shape=thumb'),
    'https://i.imgur.com/EDiKb3d.jpg');
has('an imgur webp thumbnail yields the moving original too',
    upgradeCandidates('https://i.imgur.com/KlprxXsm.webp'),
    'https://i.imgur.com/KlprxXs.mp4');
none('the imgur video rule is host-checked too', 'https://imgur.com.evil.test/T22ZUhZ.jpg');

// gifwow: /gifs/<id>.jpg is the grid poster, /gifs/<id>.mp4 is the post page's player.
has('gifwow poster to player',
    upgradeCandidates('https://gifwow.com/gifs/gp-1tnq3g.jpg'),
    'https://gifwow.com/gifs/gp-1tnq3g.mp4');
has('gifwow webp animation to player',
    upgradeCandidates('https://gifwow.com/gifs/gp-1tnq3g.webp'),
    'https://gifwow.com/gifs/gp-1tnq3g.mp4');
none('the gifwow rule is host-checked', 'https://notgifwow.com/gifs/gp-1tnq3g.jpg');
none('the gifwow rule is anchored to /gifs/', 'https://gifwow.com/img/gp-1tnq3g.jpg');
none('the gifwow rule does not touch its own mp4', 'https://gifwow.com/gifs/gp-1tnq3g.mp4');

// ---- which face of the viewer a candidate needs
['a.mp4', 'a.webm', 'a.m4v', 'a.mov', 'a.ogv', 'a.MP4'].forEach(function (n) {
    if (isVideoUrl('https://example.com/' + n)) pass++; else { fail++; console.log('FAIL video ext ' + n); }
});
eq('a query string does not hide the extension', isVideoUrl('https://x.com/a.mp4?t=1'), true);
eq('an image is not a video', isVideoUrl('https://x.com/a.jpg'), false);
eq('mp4 in the QUERY is not a video url', isVideoUrl('https://x.com/page?file=a.mp4'), false);
eq('mp4 mid-path is not the extension', isVideoUrl('https://x.com/a.mp4.jpg'), false);

// ---- the transform-segment rule must not eat ordinary path segments
// Produces exactly one candidate, the moving original, and no image rewrite at all.
function onlyVideo(label, url, wanted) {
    const out = upgradeCandidates(url);
    if (JSON.stringify(out) === JSON.stringify([wanted])) { pass++; return; }
    fail++; console.log('FAIL ' + label + NL + '  got  ' + JSON.stringify(out) + NL + '  want ' + JSON.stringify([wanted]));
}

function none(label, url) {
    const out = upgradeCandidates(url);
    if (out.length === 0) { pass++; return; }
    fail++; console.log('FAIL ' + label + ' should produce no candidates\n  got ' + JSON.stringify(out));
}
none('locale segment /en_US/ is not a transform', 'https://site.com/en_US/images/pic.jpg');
none('version segment /v_2/ is not a transform', 'https://site.com/v_2/assets/photo.png');
none('arbitrary /a_b/c_d/ is not a transform', 'https://cdn.site.com/a_b/c_d/pic.jpg');
none('underscored filename is not a transform', 'https://site.com/img/my_photo.jpg');

has('multiple transform segments all stripped',
    upgradeCandidates('https://cdn.site.com/w_100,h_100/c_fill,w_50/pic.jpg'),
    'https://cdn.site.com/pic.jpg');

has('transform segment without w_/h_ digits is left alone, others still work',
    upgradeCandidates('https://res.cloudinary.com/demo/image/upload/c_fill,w_400/sample.jpg'),
    'https://res.cloudinary.com/demo/image/upload/sample.jpg');

// ---- google size tokens, both the '=' and the path-segment form
has('googleusercontent /s400/ segment -> /s0/',
    upgradeCandidates('https://lh3.googleusercontent.com/x/s400/photo.jpg'),
    'https://lh3.googleusercontent.com/x/s0/photo.jpg');
has('googleusercontent =w1200-h800 -> =s0',
    upgradeCandidates('https://lh3.googleusercontent.com/abc=w1200-h800-no'),
    'https://lh3.googleusercontent.com/abc=s0');
none('a /s400/ segment on any other host is just a path',
    'https://cdn.example.com/x/s400/photo.jpg');
none('googleusercontent already at s0 is left alone',
    'https://lh3.googleusercontent.com/x/s0/photo.jpg');

// ---- image URLs carried as a query parameter of a viewer/redirect link
eq('imgurl= parameter is extracted and decoded',
    linkParamCandidates('https://www.google.com/imgres?imgurl=https%3A%2F%2Fsite.com%2Fbig.jpg&imgrefurl=x'),
    ['https://site.com/big.jpg']);
eq('proxy style ?url= is extracted',
    linkParamCandidates('https://proxy.example/resize?url=https://cdn.site/photo.png&w=200'),
    ['https://cdn.site/photo.png']);
// Negative cases: over-matching here shows the WRONG image, which is worse than showing none.
eq('non-image parameters are ignored',
    linkParamCandidates('https://site.com/go?next=https://site.com/article.html&ref=abc'),
    []);
eq('relative parameter values are ignored',
    linkParamCandidates('https://site.com/view?src=/images/photo.jpg'),
    []);
eq('thumbnail-named parameters are skipped even when they are images',
    linkParamCandidates('https://site.com/v?thumb=https://cdn/small.jpg&preview_url=https://cdn/p.jpg'),
    []);
// An extension is not the only proof: the parameter's NAME can declare the value is an image.
// Bing's mediaurl is an extensionless resize endpoint, and requiring an extension sent the
// resolver to the linked page instead, which answers og:image with Bing's own share card. See E48.
eq('mediaurl= is taken even with no extension on the path',
    linkParamCandidates('https://www.bing.com/images/search?view=detailV2&mediaurl=https%3A%2F%2Fhost.com%2Fup%2Fresize%2F1280x720!%2Fquality%2F90%2F'),
    ['https://host.com/up/resize/1280x720!/quality/90/']);
eq('img_url= and piurl= are image-declaring names too',
    linkParamCandidates('https://yandex.com/images/search?img_url=https%3A%2F%2Fa.com%2Fx&piurl=https%3A%2F%2Fb.com%2Fy'),
    ['https://a.com/x', 'https://b.com/y']);
eq('an image-declaring name still loses to a thumbnail name',
    linkParamCandidates('https://site.com/v?thumb_url=https://cdn/small'), []);
eq('a bare ?url= still needs an extension, so a redirect target is not an image',
    linkParamCandidates('https://site.com/go?url=https://site.com/article'), []);
eq('a link with no query yields nothing',
    linkParamCandidates('https://site.com/gallery/item'), []);
eq('a malformed href yields nothing rather than throwing',
    linkParamCandidates('::::not a url::::'), []);

// ---- sites surveyed 2026-09-07; each transform confirmed live before the rule was written
has('reddit preview slug form yields the direct host',
    upgradeCandidates('https://preview.redd.it/met-these-two-cuties-at-jardin-des-plantes-in-paris-v0-sw0xl9lxexnh1.jpg?width=640'),
    'https://i.redd.it/sw0xl9lxexnh1.jpg');
has('reddit bare form still works',
    upgradeCandidates('https://preview.redd.it/abc123def.png'),
    'https://i.redd.it/abc123def.png');
eq('i.redd.it is already the direct host',
    upgradeCandidates('https://i.redd.it/sw0xl9lxexnh1.jpg').filter(u => /redd\.it/.test(u)), []);
has('deviantart wixmp offers the file without its /v1/ transform, token kept (v0.403.0)',
    upgradeCandidates('https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/f/ae8620e9-ca02-45f5-826d-4b77f48bf2b5/dfqcp84-08c8afb4-a401-4827-88e9-d4c79f42e5b4.jpg/v1/fit/w_414,h_276,q_70,strp/dissolve_by_unkopierbar_dfqcp84-414w.jpg?token=abc'),
    'https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/f/ae8620e9-ca02-45f5-826d-4b77f48bf2b5/dfqcp84-08c8afb4-a401-4827-88e9-d4c79f42e5b4.jpg?token=abc');
has('artstation large offers 4k (v0.402.0)',
    upgradeCandidates('https://cdna.artstation.com/p/assets/images/images/104/358/364/large/biikhan-aibashev-untitled-019-2.jpg?1795681441'),
    'https://cdna.artstation.com/p/assets/images/images/104/358/364/4k/biikhan-aibashev-untitled-019-2.jpg');
has('artstation timestamped square thumb offers 4k',
    upgradeCandidates('https://cdna.artstation.com/p/assets/images/images/001/936/185/20160207045143/smaller_square/tiago-kogi-red-panda-2.jpg'),
    'https://cdna.artstation.com/p/assets/images/images/001/936/185/4k/tiago-kogi-red-panda-2.jpg');
eq('artstation covers get no 4k',
    upgradeCandidates('https://cdna.artstation.com/p/assets/covers/images/104/358/640/small_square/x.jpg').filter(function (u) { return /\/4k\//.test(u); }), []);
has('flickr _n upgrades to _b',
    upgradeCandidates('https://live.staticflickr.com/4120/4820124455_f657d22a9c_n.jpg'),
    'https://live.staticflickr.com/4120/4820124455_f657d22a9c_b.jpg');
has('flickr also offers _k, which 410s where it does not exist',
    upgradeCandidates('https://live.staticflickr.com/4120/4820124455_f657d22a9c_n.jpg'),
    'https://live.staticflickr.com/4120/4820124455_f657d22a9c_k.jpg');
has('a flickr url with no size suffix still gets one',
    upgradeCandidates('https://live.staticflickr.com/4120/4820124455_f657d22a9c.jpg'),
    'https://live.staticflickr.com/4120/4820124455_f657d22a9c_b.jpg');
has('a leading thumbnail marker is stripped from the filename',
    upgradeCandidates('https://cdn.example/img/thumbnail_b3e903d8d23eaeff.jpg'),
    'https://cdn.example/img/b3e903d8d23eaeff.jpg');
has('the gelbooru family maps /thumbnails/ to /images/ and drops the prefix',
    upgradeCandidates('https://safebooru.org/thumbnails/1358/thumbnail_b3e903d8d23eaeff3821e1094b8e444e6c270b54.jpg?7124806'),
    'https://safebooru.org/images/1358/b3e903d8d23eaeff3821e1094b8e444e6c270b54.jpg');

// ---- a source URL base64url-encoded in the path (E51)
has('brave/imgproxy base64 path decodes to the source',
    upgradeCandidates('https://imgs.search.brave.com/GTjfXXbCnK5MJOjQSivz5qLFeRU73hL_-ccBZb9zk2g/rs:fit:500:0:1:0/g:ce/aHR0cHM6Ly93d3cu/bHB6b28ub3JnL3dw/LWNvbnRlbnQvdXBs/b2Fkcy8yMDIyLzEy/L2ZfcnAuanBn'),
    'https://www.lpzoo.org/wp-content/uploads/2022/12/f_rp.jpg');
has('a decoded source keeps its own query for the later rules to chew on',
    upgradeCandidates('https://imgs.search.brave.com/piBq5qA1HSHU1Ws444HaWlWykU7mldkRgWcFLCRR__Y/rs:fit:0:180:1:0/g:ce/aHR0cHM6Ly9mYXVu/YWZvY3VzLmNvbS93/cC1jb250ZW50L3Vw/bG9hZHMvMjAxNy8w/OS9jcm9wcGVkLTM1/NzYwNTQ4MjM0XzZl/OWU0MGNmZjRfby5q/cGc_dz03MDA'),
    'https://faunafocus.com/wp-content/uploads/2017/09/cropped-35760548234_6e9e40cff4_o.jpg?w=700');
eq('ordinary path segments do not decode to anything',
    upgradeCandidates('https://cdn.example/photos/2024/january/holiday/beach.jpg')
        .filter(u => /^https?:\/\//.test(u) && u.indexOf('cdn.example') === -1), []);
eq('a long hex id is not mistaken for an encoded url',
    upgradeCandidates('https://cdn.example/i/0a1b2c3d4e5f60718293a4b5c6d7e8f9')
        .filter(u => u.indexOf('cdn.example') === -1), []);

// ---- size parameters on an extensionless CDN path (E50)
has('extensionless CDN id path drops w/h',
    upgradeCandidates('https://th.bing.com/th/id/OIP.XwOEWPBVs8clfI8jAokcPwHaLH?w=89&h=89&c=1&pid=InlineBlock'),
    'https://th.bing.com/th/id/OIP.XwOEWPBVs8clfI8jAokcPwHaLH?c=1&pid=InlineBlock');
eq('an Akamai Image Manager query marks an extensionless path as a picture (Steam og:image)',
    looksLikeImage('https://images.steamusercontent.com/ugc/125/8C0700E32A71C647E1167872FD6F03C0A27AAE19/?imw=512&imh=288&ima=fit&impolicy=Letterbox'), true);
eq('the same path with no query is not judged a picture by its URL alone',
    looksLikeImage('https://images.steamusercontent.com/ugc/125/8C0700E32A71C647E1167872FD6F03C0A27AAE19/'), false);
has('Steam ugc drops its Image Manager size query (the bare URL is the original)',
    upgradeCandidates('https://images.steamusercontent.com/ugc/12545077009581382836/8C0700E32A71C647E1167872FD6F03C0A27AAE19/?imw=200&imh=200&ima=fit&impolicy=Letterbox&imcolor=%23000&letterbox=false'),
    'https://images.steamusercontent.com/ugc/12545077009581382836/8C0700E32A71C647E1167872FD6F03C0A27AAE19/');
// The guards. Each of these would be an unrelated picture, not a bigger one.
eq('a script endpoint keeps its query, whatever it looks like',
    upgradeCandidates('https://forum.example/rotate.php?loc=header&w=200')
        .filter(u => u.indexOf('rotate.php') >= 0 && u.indexOf('loc=header') === -1), []);
eq('a short generic last segment is not an opaque id',
    upgradeCandidates('https://searx.be/image_proxy?w=200&h=100')
        .filter(u => u.indexOf('image_proxy') >= 0), []);
eq('a next/image style endpoint is left to the proxy rule',
    upgradeCandidates('https://site.com/_next/image?w=640&q=75')
        .filter(u => u.indexOf('_next/image') >= 0), []);
eq('an id with no digits is not opaque enough',
    upgradeCandidates('https://cdn.example/assets/somethinglong?w=200')
        .filter(u => u.indexOf('somethinglong') >= 0), []);

// ---- upgrades must never return the input unchanged, and never throw
const noisy = ['https://a.com/x.jpg', 'not a url at all', '/relative/p.png', 'data:image/png;base64,AAA',
    'https://a.com/', 'https://a.com/x.jpg?w=1', 'https://lh3.googleusercontent.com/abc'];
noisy.forEach(function (u) {
    let out;
    try { out = upgradeCandidates(u); } catch (e) { fail++; console.log('FAIL threw on ' + u + ': ' + e.message); return; }
    if (!Array.isArray(out)) { fail++; console.log('FAIL non-array for ' + u); return; }
    if (out.some(function (r) { return r === u; })) { fail++; console.log('FAIL echoed input for ' + u); return; }
    pass++;
});

// ---- the video-link heuristic: what it must catch, and what it must leave alone.
// Over-matching here is silent — the image simply never previews — so the negatives are
// the half that matters, same as for UPGRADES.
[
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/abc123',
    'https://player.vimeo.com/video/12345',
    'https://www.twitch.tv/videos/987654',
    'https://site.com/embed/xyz',
    'https://cdn.com/media/clip.mp4',
    'https://cdn.com/media/stream.m3u8?token=1',
].forEach(function (u) {
    if (VIDEO_LINK_RE.test(u)) pass++;
    else { fail++; console.log('FAIL video link not caught: ' + u); }
});

[
    'https://site.com/photos/2024/beach.jpg',
    'https://site.com/gallery/item?id=5',
    'https://news.com/article/watch-out-for-scams',
    'https://shop.com/products/movado-watch',
    'https://site.com/embedded/thing',
    'https://site.com/videography/portfolio.jpg',
    'https://cdn.com/img/movies/poster.jpg',
    'https://site.com/v/12345',
    'https://site.com/watchmen-review',
].forEach(function (u) {
    if (!VIDEO_LINK_RE.test(u)) pass++;
    else { fail++; console.log('FAIL video link over-matched: ' + u); }
});

// ---- gifLike(): which <video> is an animated image and which is a player.
// The four properties are ANDed and each alone has a false positive, so every case below
// turns exactly one of them off. `duration` carries the argument; an unknown one reads as a
// player, which is the safe direction and is what keeps an empty <video> refused.
function vid(o) {
    const v = { controls: false, muted: true, loop: true, autoplay: false, duration: 4 };
    Object.keys(o).forEach(function (k) { v[k] = o[k]; });
    v.hasAttribute = function (a) { return a === 'controls' && !!v.controls; };
    return v;
}
eq('a muted looping controls-less short clip is an animated image', gifLike(vid({})), true);
eq('autoplay alone satisfies the loop-or-autoplay half',
    gifLike(vid({ loop: false, autoplay: true })), true);
eq('neither loop nor autoplay is not a clip',
    gifLike(vid({ loop: false, autoplay: false })), false);
eq('controls make it a player', gifLike(vid({ controls: true })), false);
eq('sound makes it a player', gifLike(vid({ muted: false })), false);
eq('over a minute is a player', gifLike(vid({ duration: 61 })), false);
eq('exactly a minute is still a clip', gifLike(vid({ duration: 60 })), true);
eq('an unknown duration reads as a player', gifLike(vid({ duration: NaN })), false);
eq('an empty <video> reads as a player', gifLike(vid({ duration: 0 })), false);
eq('an endless stream reads as a player', gifLike(vid({ duration: Infinity })), false);
// A site that draws its own chrome leaves `controls` false, and an autoplay policy leaves it
// muted: duration is the only test still standing, and it is the one that must hold.
eq('a custom-chrome player is caught by duration alone',
    gifLike(vid({ autoplay: true, loop: false, duration: 212 })), false);

// ---- betterHit(): the two resolver paths emit independently and warm caches reorder them,
// so this is what stops a later hit downgrading the frame. Order is trusted > video > area.
const still = function (w) { return { w: w, h: w, video: false }; };
const movie = function (w) { return { w: w, h: w, video: true }; };
eq('anything beats an empty frame', betterHit(null, still(100)), true);
eq('nothing is not an upgrade', betterHit(still(100), null), false);
eq('a bigger still replaces a smaller one', betterHit(still(100), still(200)), true);
eq('a smaller still does not replace a bigger one', betterHit(still(200), still(100)), false);
eq('the same size is not an improvement', betterHit(still(200), still(200)), false);
eq('a video replaces a still, even a much bigger still',
    betterHit(still(4000), movie(100)), true);
eq('a still NEVER replaces a video, however big',
    betterHit(movie(100), still(4000)), false);
eq('a bigger video replaces a smaller video', betterHit(movie(100), movie(200)), true);
// The linked page's own answer outranks a URL guess regardless of size -- that is `trusted`.
eq('the linked page beats a bigger guess',
    betterHit(still(4000), { w: 100, h: 100, trusted: true }), true);
eq('a guess never displaces the linked page',
    betterHit({ w: 100, h: 100, trusted: true }, still(4000)), false);

// ---- sniffAnimated(): the animated-image filter, over real container headers.
// Only consulted at videoMode 'none', and a wrong `true` there costs one refused preview.
function bytes(str, pad) {
    const a = new Uint8Array(str.length + (pad || 0));
    for (let i = 0; i < str.length; i++) a[i] = str.charCodeAt(i);
    return a;
}
function webp(fourcc, flags, tail) {
    const a = bytes('RIFF____WEBP' + fourcc + '____', 200);
    a[20] = flags;
    if (tail) for (let i = 0; i < tail.length; i++) a[40 + i] = tail.charCodeAt(i);
    return a;
}
eq('an animated webp is caught by the VP8X animation flag', sniffAnimated(webp('VP8X', 0x12)), true);
eq('a still webp with a VP8X chunk is not', sniffAnimated(webp('VP8X', 0x10)), false);
eq('a plain lossy webp is not', sniffAnimated(webp('VP8 ', 0)), false);
eq('an ANMF chunk alone is enough', sniffAnimated(webp('VP8 ', 0, 'ANMF')), true);
eq('an animated gif is caught by its loop extension',
    sniffAnimated(bytes('GIF89a' + 'x'.repeat(20) + 'NETSCAPE2.0', 40)), true);
eq('a still gif is not', sniffAnimated(bytes('GIF89a', 40)), false);
const APNG = bytes('QPNG', 100); APNG[0] = 0x89;
'acTL'.split('').forEach(function (c, i) { APNG[40 + i] = c.charCodeAt(0); });
eq('an APNG is caught by its acTL chunk', sniffAnimated(APNG), true);
const PNG = bytes('QPNG', 100); PNG[0] = 0x89;
eq('a plain png is not', sniffAnimated(PNG), false);
eq('a truncated read is never called animated', sniffAnimated(new Uint8Array(8)), false);
eq('no bytes at all is not animated', sniffAnimated(null), false);

// ---- the never-preview list
// A wrong match here is SILENT — the image just stops previewing, with nothing on screen to
// say why — so the negative cases matter more than the positive ones, same as UPGRADES.
const TILE = 'https://site.com/img/tile.png';
eq('exact url matches', blockMatch(TILE, [TILE]), true);
eq('empty list matches nothing', blockMatch(TILE, []), false);
eq('no url matches nothing', blockMatch(null, [TILE]), false);
eq('blank entries are ignored', blockMatch(TILE, ['', '   ']), false);
eq('entries are trimmed', blockMatch(TILE, ['  ' + TILE + '  ']), true);
eq('exact entry is not a prefix match', blockMatch(TILE + '?v=2', [TILE]), false);
eq('a different image is not blocked', blockMatch('https://site.com/img/photo.png', [TILE]), false);

eq('trailing * covers a cache-busted query', blockMatch(TILE + '?v=99', [TILE + '*']), true);
eq('leading * covers a changing host', blockMatch(TILE, ['*/img/tile.png']), true);
eq('* in the middle spans a path segment', blockMatch(TILE, ['https://site.com/*/tile.png']), true);
eq('a glob still has to match the whole url',
    blockMatch('https://other.com/img/tile.png.jpg', [TILE + '*']), false);

// Regex metacharacters in a URL are literal, not syntax. Without escaping, a '?' would make
// the preceding character optional and a '.' would match anything.
eq('a dot is literal, not any-character',
    blockMatch('https://site.com/imgXtile.png', [TILE]), false);
eq('a query string in the entry is literal',
    blockMatch('https://site.com/a?b=1', ['https://site.com/a?b=1']), true);
eq('parentheses and brackets do not throw',
    blockMatch('https://site.com/a(1)[2].png', ['https://site.com/a(1)[2].png']), true);

// ---- the banner gate's shape test, against the measured corpus
//
// Every row below is a real page from `banner-test-sites.md`, probed 2026-09-04 with the
// page scrolled to the top: displayed width, displayed height, and pixels from the top of
// the DOCUMENT. `true` means "band-shaped and high enough to be page furniture" — the one
// remaining condition (a row-mate beside it) needs the DOM, and cases 39–41 on the test
// page exercise that instead.
//
// A wrong answer here is SILENT in the wild: the picture simply stops previewing, with
// nothing on screen to say why. That is the whole reason these are assertions rather than
// a table in a document — which is what they were, while the thresholds drifted onto real
// sites' geometry unnoticed.
function band(label, w, h, top, want) {
    const got = bannerShape(w, h, top);
    if (got.band === want) { pass++; return; }
    fail++;
    console.log('FAIL banner ' + label + NL + '  got ' + got.band + ', want ' + want +
        NL + '  ' + got.why);
}

// Banners the OLD gate let through, every one of them rescued by a coincidence of widths.
band('homedepot.com promo banner',        1376, 107, 197, true);
band('avsforum.com masthead',             1280, 307,   8, true);
band('xkcd.com store-news banner',         540, 100, 113, true);
band('4chan.org rotating board banner',    300, 100,  39, true);
band('4chan.org house ad',                 468,  60, 300, true);
band('furaffinity.net leaderboard ad',     728,  90,  66, true);
band('furaffinity.net skyscraper ad',      320,  50,  61, true);
band('linustechtips.com masthead',         304,  58,  13, true);
band('forums.macrumors.com masthead',      250,  71,  10, true);
band('spacebattles.com masthead',          340,  58, 294, true);

// Content the OLD gate refused. Silent failures, and the larger group.
band('unsplash.com photo page',           1082, 721, 124, false);
band('flickr.com photo page',             1050, 656,  98, false);
band('pexels.com photo page',             1013, 675, 168, false);
band('wallhaven.cc wallpaper page',        950, 633, 158, false);
band('safebooru.org post page',            850, 850, 176, false);
band('furaffinity.net artwork',           1136, 1136, 175, false);
band('tumblr.com first post in feed',      580, 326,  34, false);
band('newgrounds.com featured tile',       624, 374, 192, false);
band('nasa.gov editorial hero',           1556, 640,  86, false);
band('itch.io game key art',               960, 540,   0, false);
band('allbirds.com storefront hero',      1536, 810,  42, false);

// Controls: refusals that were already right and must stay right.
band('youtube.com channel banner',        1284, 207,  56, true);
band('bandcamp.com artist header',         975, 180,   1, true);
band('city-data.com forum masthead',       683,  52,   0, true);
band('store.steampowered.com bg strip',   1557,  46, 104, true);
band('questionablecontent.net header',     815,  60, 107, true);
band('newegg.com hero band',              1280, 315, 140, true);
band('aliexpress.us promo strip',          539,  38, 182, true);
band('soundcloud.com profile banner (bg)', 1208, 254, 110, true);
band('nationalgeographic.com hero (bg)',  1712, 437,  48, true);
band('phpbb.com header (bg)',             1152, 129,  42, true);

// Controls: content that previewed before and must keep previewing. The first two used to
// survive on luck — artstation on a sidebar thumbnail happening to sit beside the artwork,
// 500px on 276/1104 = 0.250000 against a `>= 0.25` test — and now pass on their own shape.
band('artstation.com artwork',             548, 846, 104, false);
// Re-measured 2026-09-04 on a different artwork, and this one has NO peer at all — its nearest
// sidebar thumbnail is at 504px down, outside the band. The old gate would have refused it, so
// the corpus's "correct, but by luck" note was not hypothetical. At 2.2:1 it is also the second
// closest content row to BANNER_BAND, after nasa.gov's 2.4.
band('artstation.com artwork, no peer',   1084, 484, 104, false);
band('500px.com photo',                   1104, 736,  84, false);
band('imgur.com gallery item',             480, 741, 221, false);
band('alrincon.com first post',           1000, 557,  60, false);
band('pixiv.net artwork (below the band)', 911, 643, 302, false);

// The two pieces of band-shaped CONTENT in the corpus, and position is the only thing that
// saves them. This pair is why BANNER_TOP does not go above 300.
band('xkcd.com comic itself',              740, 239, 388, false);
band('questionablecontent.net comic',      800, 250, 333, false);

// Boundary rows, spelled out so a nudge to any threshold fails loudly rather than silently.
band('exactly BANNER_BAND is a band',      300, 100,  10, true);
band('a hair under BANNER_BAND is not',    299, 100,  10, false);
band('exactly BANNER_MIN is wide enough',  240,  40,  10, true);
band('a hair under BANNER_MIN is not',     239,  40,  10, false);
band('exactly BANNER_TOP is high enough', 1000,  60, 300, true);
band('a hair below BANNER_TOP is not',    1000,  60, 301, false);
band('a zero-height rect is never a band', 1000,   0,  10, false);


// ---- the linked page's own markup: does a body image name the same picture as the thumbnail?
// evilmilk.com sets og:image to the share thumbnail, so the full picture is only in the markup.
const EM_THUMB = 'https://www.evilmilk.com/thumbs/I_Am_An_Expert_s.jpg';
eq('evilmilk thumb and its full picture are the same stem',
    sameStem(EM_THUMB, 'https://www.evilmilk.com/pictures/I_Am_An_Expert.jpg'), true);

eq('evilmilk og:image is the thumbnail itself, so a different post never matches',
    sameStem(EM_THUMB, 'https://www.evilmilk.com/pictures/Prepare_Yourself.jpg'), false);

eq('a different directory does not break the stem match',
    sameStem('/thumbs/cat_s.jpg', '/pictures/cat.jpg'), true);

eq('a different extension does not break the stem match',
    sameStem('/thumbs/cat.webp', '/pictures/cat.jpg'), true);

eq('wordpress -150x150 crops match their original',
    sameStem('/wp/2024/cat-150x150.jpg', '/wp/2024/cat.jpg'), true);

eq('_thumbnail is inside the tail budget',
    sameStem('/a/cat_thumbnail.jpg', '/a/cat.jpg'), true);

// eporner: the gallery's list drops the apostrophe, the photo page spells it -039-; the id is the match (v0.405.0).
eq('a shared 6+ digit id is the same picture',
    sameFileId('https://x/37096555-standing-dp-039-s-23225164-014-bba9-nude_880x660.jpg', 'https://x/37096555-standing-dp-s-23225164-014-bba9-nude_296x1000.jpg'), true);
eq('different ids are different pictures',
    sameFileId('https://x/19155703-casey-0002_296x1000.jpg', 'https://x/37096555-standing-dp-s_296x1000.jpg'), false);
eq('a shared date is not a shared id',
    sameFileId('/a/IMG_20231105_1201.jpg', '/a/IMG_20231105_1830.jpg'), false);

// eporner's /photo/ page names the original under another slug than the gallery's thumbnail (v0.516.0).
const epThumb = 'https://c/g/43626465-anal-dp-slutty-teen-anita-bellini-aka-anita-berl-003_296x1000.jpg';
eq('the linked page\'s file under another slug is the thumbnail\'s picture (shape test kept)',
    JSON.stringify(bodyMatches(['https://c/g/43626465-anal-amp-dp-slutty-teen-anita-bellini-aka-anita-003.jpg',
        'https://c/g/43626465-anal-amp-dp-slutty-teen-anita-bellini-aka-anita-003_880x660.jpg', epThumb,
        'https://c/g/43499593-vixen-welcome-surprise-040_296x1000.jpg'], epThumb).map(function (m) { return m.named; })), '[false,false]');
eq('an id shared by many of the page\'s files is a gallery\'s, not one picture\'s',
    bodyMatches(['/g/1234567_01.jpg', '/g/1234567_02.jpg', '/g/1234567_03.jpg', '/g/1234567_04.jpg'], '/g/1234567_05_t.jpg').length, 0);
eq('a same-stem file is named',
    JSON.stringify(bodyMatches(['/a/cat.jpg', '/a/dog.jpg'], '/a/cat_thumbnail.jpg')), '[{"url":"/a/cat.jpg","named":true}]');

// The tail must be separator-led and short, or the rule starts matching neighbouring pictures.
eq('a digit with no separator is a different picture, not a size',
    sameStem('/a/photo1.jpg', '/a/photo.jpg'), false);

eq('a long word tail is a different picture',
    sameStem('/a/I_Am_An_Expert_The_Sequel.jpg', '/a/I_Am_An_Expert.jpg'), false);

eq('a site logo never matches the thumbnail it sits beside',
    sameStem(EM_THUMB, 'https://www.evilmilk.com/img/mymilk-logo.png'), false);

eq('unrelated names do not match', sameStem('/a/dog.jpg', '/a/cat.jpg'), false);

eq('a bare directory url has no stem to match', sameStem('/a/', '/a/cat.jpg'), false);
eq('a word directory is no stem: two /thumb/ folders are not one picture', sameStem('/x/thumb/', '/y/thumb/'), false);
eq('Steam ugc: the hash folder is the stem, whatever size the query asks for',
    sameStem('https://images.steamusercontent.com/ugc/125/8C0700E32A71C647E1167872FD6F03C0A27AAE19/?imw=200&imh=200',
        'https://images.steamusercontent.com/ugc/125/8C0700E32A71C647E1167872FD6F03C0A27AAE19/?imw=512'), true);
eq('Steam ugc: two hashes are two pictures',
    sameStem('https://images.steamusercontent.com/ugc/125/8C0700E32A71C647E1167872FD6F03C0A27AAE19/',
        'https://images.steamusercontent.com/ugc/125/571E700BA6E463B8312B2759D53380BD1E4855E0/'), false);

eq('a MediaWiki size head names the same picture',
    sameStem('https://thumb.wikimedia.org/w/c/thumb/3/3e/Raccoon_%2835264%29.jpg/250px-Raccoon_%2835264%29.jpg?utm_source=x',
        'https://upload.wikimedia.org/w/c/3/3e/Raccoon_%2835264%29.jpg?utm_content=original'), true);

eq('two different size heads are not matched to each other',
    sameStem('/t/960px-Cat.jpg', '/t/250px-Cat.jpg'), false);

eq('a word head with no digit is a different picture',
    sameStem('/a/black-cat.jpg', '/a/cat.jpg'), false);

eq('a long head is a different picture',
    sameStem('/a/2024summer-cat.jpg', '/a/cat.jpg'), false);

eq('urlStem strips the directory and the extension',
    urlStem('https://www.evilmilk.com/pictures/I_Am_An_Expert.jpg'), 'I_Am_An_Expert');

// ---- the waiting budget's input. The 206 trap is invisible at runtime: the wrong header gives
// 4096 for a 9 MB file and the only symptom is a budget far too short. See TOUR.md §7 and §14.
const CRLF = String.fromCharCode(13) + String.fromCharCode(10);
eq('a 206 reports the whole file from Content-Range, never the slice',
    sizeFromHeaders('content-range: bytes 0-4095/8388608' + CRLF + 'content-length: 4096' + CRLF, 206),
    8388608);
eq('a 200 falls back to Content-Length',
    sizeFromHeaders('content-type: image/jpeg' + CRLF + 'content-length: 34494' + CRLF, 200),
    34494);
eq('Content-Length is ignored on a 206 that sent no Content-Range',
    sizeFromHeaders('content-length: 4096' + CRLF, 206), 0);
eq('header names match case-insensitively',
    sizeFromHeaders('Content-Range: bytes 0-4095/12345' + CRLF, 206), 12345);
eq('no size header at all is zero, so the floor applies',
    sizeFromHeaders('content-type: image/png' + CRLF, 200), 0);

// ---- the cross-page walk. A wrong answer here is silent: the tour simply walks into the wrong
// pages. nextPageIn() (the shared us-next block; its own suite is shared/test-next.js) reads only
// anchors, so it slices out and runs against plain objects. See TOUR.md §10.
const npStart = src.indexOf('    // ==== us-next begin ====');
const npEnd = src.indexOf('    // DOMParser gives');
if (npStart < 0 || npEnd < 0) { console.error('nextPageIn markers not found'); process.exit(1); }
const nextPage = new Function('location', 'looksLikeImage', 'isVideoUrl',
    src.slice(npStart, npEnd) + NL + 'return {nextPageIn, pageNumOf: usNext.pageNumOf};')(
    { href: 'https://ex.com/g/pager-2.html', origin: 'https://ex.com' },
    looksLikeImage, isVideoUrl);
const { nextPageIn, pageNumOf } = nextPage;

// A stand-in for the two selectors nextPageIn() actually asks for.
function pagerDoc(links) {
    const nodes = links.map(function (l) {
        return {
            tagName: (l.tag || 'a').toUpperCase(),
            textContent: l.text === undefined ? '' : l.text,
            getAttribute: function (k) {
                if (k === 'href') return l.href;
                if (k === 'rel') return l.rel || null;
                if (k === 'aria-label') return l.aria || null;
                if (k === 'title') return l.title || null;
                return null;
            },
        };
    });
    return {
        querySelectorAll: function (sel) {
            if (sel.indexOf('rel~="next"') !== -1) {
                return nodes.filter(function (n) {
                    return /(^|\s)next(\s|$)/i.test(n.getAttribute('rel') || '');
                });
            }
            return nodes.filter(function (n) { return n.tagName === 'A'; });
        },
    };
}

const HERE = 'https://ex.com/g/pager-2.html';

eq('a declared rel=next wins outright',
    nextPageIn(pagerDoc([
        { href: 'pager-3.html', text: 'continue', rel: 'next' },
        { href: 'pager-1.html', text: 'Newer' },
    ]), HERE), 'https://ex.com/g/pager-3.html');

eq('two rel=next links pointing at the same page are not ambiguous',
    nextPageIn(pagerDoc([
        { href: 'pager-3.html', text: 'next', rel: 'next' },
        { href: 'pager-3.html', text: 'next', rel: 'next' },
    ]), HERE), 'https://ex.com/g/pager-3.html');

eq('two rel=next links disagreeing are refused, not guessed',
    nextPageIn(pagerDoc([
        { href: 'pager-3.html', text: 'next', rel: 'next' },
        { href: 'other.html', text: 'next', rel: 'next' },
    ]), HERE), null);

// The pager's own shape says which page we are on: the hole in its range. Most pagers put the
// number nowhere a regex can find it, which is why this rung exists at all.
eq('a numbered pager with one hole gives the link after the hole',
    nextPageIn(pagerDoc([
        { href: 'pager-1.html', text: '1' },
        { href: 'pager-3.html', text: '3' },
        { href: 'pager-4.html', text: '4' },
    ]), HERE), 'https://ex.com/g/pager-3.html');

eq('a pager that starts above 1 means we are on page 1',
    nextPageIn(pagerDoc([
        { href: 'p2.html', text: '2' },
        { href: 'p3.html', text: '3' },
    ]), 'https://ex.com/g/'), 'https://ex.com/g/p2.html');

eq('a pager linking every page including this one is refused',
    nextPageIn(pagerDoc([
        { href: 'p1.html', text: '1' },
        { href: 'p2.html', text: '2' },
        { href: 'p3.html', text: '3' },
    ]), 'https://ex.com/g/'), null);

eq('the URL says which page we are on when it can',
    nextPageIn(pagerDoc([
        { href: '?page=1', text: '1' },
        { href: '?page=2', text: '2' },
        { href: '?page=3', text: '3' },
    ]), 'https://ex.com/g/?page=2'), 'https://ex.com/g/?page=3');

eq('older is forward and newer is backward',
    nextPageIn(pagerDoc([
        { href: 'newer.html', text: 'Newer posts' },
        { href: 'older.html', text: 'Older posts →' },
    ]), HERE), 'https://ex.com/g/older.html');

eq('sort controls are not a direction',
    nextPageIn(pagerDoc([
        { href: '?sort=top', text: 'Top' },
        { href: '?sort=best', text: 'Best' },
        { href: '?sort=new', text: 'New' },
    ]), HERE), null);

eq('an off-site next is refused',
    nextPageIn(pagerDoc([{ href: 'https://elsewhere.example/next', text: 'next' }]), HERE), null);

eq('a link to an image is not a page',
    nextPageIn(pagerDoc([{ href: 'photo-2.jpg', text: 'next' }]), HERE), null);

eq('a link back to this very page is refused',
    nextPageIn(pagerDoc([{ href: 'pager-2.html', text: 'next' }]), HERE), null);

eq('a paragraph mentioning next is not a pager control',
    nextPageIn(pagerDoc([{ href: 'x.html',
        text: 'Read the next instalment of our long running series here' }]), HERE), null);

eq('two different forward-worded links are refused',
    nextPageIn(pagerDoc([
        { href: 'a.html', text: 'Next' },
        { href: 'b.html', text: 'More' },
    ]), HERE), null);

eq('the same forward link twice, top and bottom of the page, is not ambiguous',
    nextPageIn(pagerDoc([
        { href: 'a.html', text: 'Next »' },
        { href: 'a.html', text: 'Next »' },
    ]), HERE), 'https://ex.com/g/a.html');

eq('aria-label carries the direction when the text is an arrow glyph',
    nextPageIn(pagerDoc([{ href: 'a.html', text: '›', aria: 'Next page' }]), HERE),
    'https://ex.com/g/a.html');

eq('pageNumOf reads a query page number', pageNumOf(new URL('https://ex.com/g/?page=7')), 7);
eq('pageNumOf reads a /page/N path', pageNumOf(new URL('https://ex.com/g/page/7/')), 7);
eq('pageNumOf reads a /pN path', pageNumOf(new URL('https://ex.com/g/p7')), 7);
eq('pageNumOf refuses a bare filename number',
    pageNumOf(new URL('https://ex.com/g/pager-2.html')), 0);

// ---- settings file: export and import are pure over DEFAULTS and CFG_LEARN.
const sfCut = function (from, to) { const i = src.indexOf(from), j = src.indexOf(to, i); if (i < 0 || j < 0) { console.error('settings file markers not found: ' + from); process.exit(1); } return src.slice(i, j); };
const sf = new Function(
    'const DEFAULTS = { hoverDelay: 50, siteList: [], blockOffered: [], sizeGate: false, widgetColors: {}, galleryHosts: {}, doorAreas: {}, videoDelays: {}, areasAgedOn: 0 };' + NL +
    'const CFG_LEARN = ["galleryHosts", "doorAreas", "videoDelays"];' + NL + 'function migrate(o) { return o; }' + NL +
    sfCut('    const SETTINGS_FILE', '    function settingsExport') + NL + 'return { settingsText, settingsFrom };')();
const sfMine = { hoverDelay: 200, siteList: ['a.com'], sizeGate: true, widgetColors: { x: '#fff' }, galleryHosts: { 'g.com': { user: true }, 'h.com': { on: 5 } }, doorAreas: { 'd.com': { rules: [1] } }, videoDelays: {}, areasAgedOn: 9 };
const sfText = sf.settingsText(sfMine, 'v1', 'now');
eq('settings file: holds nothing learned', /h\.com|d\.com|areasAgedOn/.test(sfText), false);
const sfNow = { hoverDelay: 1, siteList: ['z.com'], sizeGate: false, widgetColors: {}, galleryHosts: { 'k.com': { on: 3 } }, doorAreas: { 'q.com': {} }, videoDelays: {}, areasAgedOn: 4, other: 7 };
const sfGot = sf.settingsFrom('\uFEFF' + sfText, sfNow).cfg;
eq('settings file: options and lists come back', JSON.stringify([sfGot.hoverDelay, sfGot.siteList, sfGot.sizeGate, sfGot.widgetColors]), JSON.stringify([200, ['a.com'], true, { x: '#fff' }]));
eq('settings file: what was learned stays, the user\'s own site choices join', JSON.stringify([sfGot.galleryHosts, sfGot.doorAreas, sfGot.areasAgedOn, sfGot.other]), JSON.stringify([{ 'k.com': { on: 3 }, 'g.com': { user: true } }, { 'q.com': {} }, 4, 7]));
const sfBad = sf.settingsFrom(JSON.stringify({ file: 'Hover Zoom settings', settings: { hoverDelay: 'x', siteList: {} } }), sfNow);
eq('settings file: a wrong type takes the default and is named', JSON.stringify([sfBad.cfg.hoverDelay, sfBad.cfg.siteList, sfBad.bad]), JSON.stringify([50, [], ['hoverDelay', 'siteList']]));
eq('settings file: another file is refused', !!sf.settingsFrom('{"a":1}', sfNow).error && !!sf.settingsFrom('hello', sfNow).error, true);

// ---- the learned wait for a late player (E62). Everything up to `vdEntryFor` is arithmetic on a
// stored entry and reads no DOM, so every transition the panel can show is asserted here.
const vdStart = src.indexOf('    const VDELAY_SAMPLES');
const vdEnd = src.indexOf('    // The entry for a host');
if (vdStart < 0 || vdEnd < 0) { console.error('vdLearn markers not found'); process.exit(1); }
const vd = new Function(src.slice(vdStart, vdEnd) +
    NL + 'return {vdLearn, vdRound, vdRuleFor, chainPrefix, pathPrefix, chainMatches, pathMatches, sharedHead, vdWaitOf, vdForget, vdWorked, areaLearn, areaLearnSure, areaTouch, areaAge, areaDrop, doorVerdict, doorKindVerdict, areaKind, linksToSiblings, doorScanPick, doorChainOf, galChoose, chainsAlike, VDELAY_SAMPLES, VDELAY_FORGET};')();

eq('vdRound rounds up to 50 ms', vd.vdRound(1001), 1050);
eq('vdRound never goes under one step', vd.vdRound(10), 250);
eq('vdRound is capped', vd.vdRound(99999), 10000);

// Chains as domChain() writes them: the picture's tag alone, then tag.classes outward.
const C1 = 'img>a.thumb>div.card.item-#>div.grid>main>div.page';
const C2 = 'img>a.thumb>div.card.item-#.watched>div.grid>main>div.page';   // a row with a state class
const C3 = 'img>a.thumb>div.card.item-#>div.grid>main.narrow>div.page';    // deeper variation
const SIDE = 'img>a>li.related>ul.sidebar>aside>div.page';
eq('the shared head of one area, capped at 4 levels', vd.chainPrefix([C1, C3]), 'img>a.thumb>div.card.item-#>div.grid');
eq('a state class on the card is dropped, not a stop', vd.chainPrefix([C1, C2]), 'img>a.thumb>div.card.item-#>div.grid');
eq('a bare tag against a classed one is not shared', vd.chainPrefix(['img>a>div.x', 'img>a.thumb>div.x']), '');
eq('  two bare tags are', vd.chainPrefix(['img>a>div.x', 'img>a>div.x']), 'img>a>div.x');
eq('too little in common is no area', vd.chainPrefix([C1, SIDE]), '');
eq('a prefix matches a chain that starts with it', vd.chainMatches(C3, 'img>a.thumb>div.card.item-#>div.grid'), true);
eq('  and not one that merely shares a tag', vd.chainMatches(SIDE, 'img>a.thumb'), false);
eq('  extra classes on the picture side do not matter', vd.chainMatches('img>a.fade.fadeUp.thumb>div.card', 'img>a.thumb>div.card'), true);
eq('  a class the rule names must be there', vd.chainMatches('img>a.fade>div.card', 'img>a.thumb>div.card'), false);
eq('  an empty prefix matches nothing — no rule is site-wide', vd.chainMatches(SIDE, ''), false);
eq('paths share their head', vd.pathPrefix(['/videos/page/2', '/videos/page/3', '/videos']), '/videos');
eq('  nothing in common is the root', vd.pathPrefix(['/videos', '/photos']), '/');
eq('  the root alone is the root', vd.pathPrefix(['/', '/']), '/');
eq('a path prefix matches by segment', vd.pathMatches('/videos/page/7', '/videos'), true);
eq('  not by string', vd.pathMatches('/videos-of-cats', '/videos'), false);
eq('  the root matches everything', vd.pathMatches('/photos', '/'), true);

let e = vd.vdLearn(null, 800, C1, '/videos');
eq('first flash starts sampling', e.change, 'sampled');
e = vd.vdLearn(e.entry, 1000, C2, '/videos/page/2');
eq('second flash, same area, other row', e.change, 'sampled');
e = vd.vdLearn(e.entry, 900, C3, '/videos/page/3');
eq('third flash writes the rule', e.change, 'learned');
eq('  the shared head of the three, on the shared path, slowest × 1.25', e.entry,
    { rules: [{ dom: 'img>a.thumb>div.card.item-#>div.grid', path: '/videos' }], ms: 1250 });
eq('  a fourth row on page 9 is covered', !!vd.vdRuleFor(e.entry, C1, '/videos/page/9'), true);
eq('  the same markup on the photos page is NOT', !!vd.vdRuleFor(e.entry, C1, '/photos'), false);

let side = vd.vdLearn(vd.vdLearn(vd.vdLearn(e.entry, 600, SIDE, '/watch/1').entry, 650, SIDE, '/watch/2').entry, 700, SIDE, '/watch/3');
eq('three flashes elsewhere are another area, never the whole site', side.change, 'another area');
eq('  the site now holds two rules and the longer wait', side.entry,
    { rules: [{ dom: 'img>a.thumb>div.card.item-#>div.grid', path: '/videos' }, { dom: 'img>a>li.related>ul.sidebar', path: '/watch' }], ms: 1250 });

let noise = vd.vdLearn(vd.vdLearn(null, 800, C1, '/v').entry, 700, SIDE, '/v');
eq('a sample from a different area keeps the earlier one', noise.entry.samples.length, 2);

// Each of two older samples shares a head with the newest, but the three share none jointly.
let joint = vd.vdLearn(vd.vdLearn(vd.vdLearn(null, 700, 'img>a.x>div.p', '/v').entry, 700, 'img>a.y>div.p', '/v').entry, 700, 'img>a.x.y>div.p', '/v');
eq('three samples with no joint head do not write a rule', joint.entry.rules, undefined);
eq('  all three are kept and sampling goes on', joint.entry.samples.length, 3);
eq('  a fourth matching two of them makes the rule', vd.vdLearn(joint.entry, 700, 'img>a.x>div.p', '/v').entry.rules[0].dom, 'img>a.x>div.p');
let sev = { ms: 500, rules: [] };
for (let i = 0; i < 8; i++) sev.rules.push({ dom: 'img>a.area' + i + '>div.x', path: '/' });
sev = vd.vdLearn(vd.vdLearn(vd.vdLearn(sev, 700, C1, '/v').entry, 700, C2, '/v').entry, 700, C3, '/v');
eq('a site holds more than six waiting areas', sev.entry.rules.length, 9);
eq('a new waiting area carries its day', vd.vdLearn(vd.vdLearn(vd.vdLearn(null, 700, C1, '/v', 20000).entry, 700, C2, '/v', 20000).entry, 700, C3, '/v', 20000).entry.rules[0].seen, 20000);

let late = vd.vdLearn(e.entry, 1400, C1, '/videos/page/4');
eq('a flash under a rule starts an update', late.change, 'resampled');
eq('  the first sample is kept', late.entry.fixes, [{ ms: 1400 }]);
eq('  the wait is off while it samples, so the next flashes come fast', vd.vdWaitOf(late.entry, C1, '/videos'), 0);
eq('  a covered hover waits the full figure otherwise', vd.vdWaitOf(e.entry, C1, '/videos'), 1250);
eq('  an uncovered one never waits', vd.vdWaitOf(e.entry, SIDE, '/videos'), 0);
eq('  a user entry always waits', vd.vdWaitOf({ ms: 500, user: true, fixes: [{ ms: 1 }] }, SIDE, '/x'), 500);
late = vd.vdLearn(vd.vdLearn(late.entry, 1300, C2, '/videos').entry, 1350, C3, '/videos');
eq('the third makes it longer', late.change, 'longer');
eq('  by a step, or to the slowest × 1.25, whichever is more', late.entry, { rules: [{ dom: 'img>a.thumb>div.card.item-#>div.grid', path: '/videos' }], ms: 1750 });

// The grid seen 2026-09-18: the card's <a> carries scroll-in state, and three same-row samples
// all had it, so the rule named it and the next row was 'another area'.
const R1 = 'img>a.fade.fadeUp.latestThumb.videoPreviewBg>div.phimage>div.flexibleHeight.wrap>li.pcVideoListItem.videoBox>ul.col-#.videos';
const R2 = 'img>a.fade.latestThumb.videoPreviewBg>div.phimage>div.flexibleHeight.wrap>li.pcVideoListItem.videoBox>ul.col-#.videos';
let grid = vd.vdLearn(vd.vdLearn(vd.vdLearn(null, 300, R1, '/video/search').entry, 320, R1, '/video/search').entry, 310, R1, '/video/search');
eq('three same-row samples learn the row state into the rule', grid.entry.rules[0].dom, 'img>a.fade.fadeUp.latestThumb.videoPreviewBg>div.phimage>div.flexibleHeight.wrap');
eq('  a sample from the next row keeps the earlier one', vd.vdLearn(vd.vdLearn(null, 300, R1, '/v').entry, 300, R2, '/v').entry.samples.length, 2);
let wide = vd.vdLearn(grid.entry, 330, R2, '/video/search');
eq('a flash in the next row widens the rule instead of starting another area', wide.change, 'widened');
eq('  to what the two share', wide.entry.rules[0].dom, 'img>a.fade.latestThumb.videoPreviewBg>div.phimage>div.flexibleHeight.wrap');
eq('  and does not count towards a longer wait', wide.entry.fixes, undefined);
eq('  the wait stands', wide.entry.ms, grid.entry.ms);
eq('  both rows are now covered', !!vd.vdRuleFor(wide.entry, R1, '/video/search') && !!vd.vdRuleFor(wide.entry, R2, '/video/search'), true);
eq('  the same card on another path is not', !!vd.vdRuleFor(wide.entry, R2, '/photo/search'), false);
eq('a different structure is still another area', vd.vdLearn(wide.entry, 330, SIDE, '/video/search').change, 'sampled');
let zero = vd.vdLearn(vd.vdLearn(vd.vdLearn({ ms: 0, rules: [{ dom: 'img>a.thumb', path: '/' }] }, 700, C1, '/x').entry, 700, C1, '/x').entry, 700, C1, '/x');
eq('a learned wait the user set to 0 is still adjusted', zero.entry.ms, 900);

eq('a user entry covers the whole site', !!vd.vdRuleFor({ ms: 500, user: true }, SIDE, '/anything'), true);
eq('a user entry is never touched', vd.vdLearn({ ms: 0, user: true }, 700, C1, '/v').change, null);
eq('  whatever its wait', vd.vdLearn({ ms: 2000, user: true }, 3000, C1, '/v').change, null);

// Forgetting: a covered wait that runs out with no player is a strike; three in a row drop the rule.
const ONE = { ms: 900, rules: [{ dom: 'img>a.thumb>div.card.item-#>div.grid', path: '/videos' }] };
let f = vd.vdForget(ONE, C1, '/videos');
eq('a wait that ran out is one strike', f.change + ' ' + f.entry.rules[0].idle, 'waited for nothing 1');
f = vd.vdForget(vd.vdForget(f.entry, C1, '/videos').entry, C1, '/videos');
eq('the third drops the only rule, and the entry with it', f.change + ' ' + f.entry, 'forgot the site null');
eq('  the stored entry is not modified in place', ONE.rules[0].idle, undefined);
let w = vd.vdWorked(vd.vdForget(vd.vdForget(ONE, C1, '/videos').entry, C1, '/videos').entry, C1, '/videos');
eq('a player inside the wait clears the strikes', w.change + ' ' + w.entry.rules[0].idle, 'a player came undefined');
eq('  so two more strikes do not drop it', vd.vdForget(vd.vdForget(w.entry, C1, '/videos').entry, C1, '/videos').change, 'waited for nothing');
let lf = vd.vdLearn(vd.vdForget(ONE, C1, '/videos').entry, 1200, C1, '/videos');
eq('a flash under the rule clears the strikes too', lf.entry.rules[0].idle, undefined);
const TWO = { ms: 900, rules: [ONE.rules[0], { dom: 'img>a>li.related>ul.sidebar', path: '/watch' }] };
f = vd.vdForget(vd.vdForget(vd.vdForget(TWO, C1, '/videos').entry, C1, '/videos').entry, C1, '/videos');
eq('with another area left, only that rule goes', f.change + ' ' + f.entry.rules.length, 'forgot an area 1');
eq('an uncovered hover is no strike', vd.vdForget(ONE, SIDE, '/videos').change, null);
eq('a user entry is never forgotten', vd.vdForget({ ms: 900, user: true }, C1, '/v').change, null);

// ---- learned avatar areas (P16): the same areas, with no wait attached.
const AV1 = 'img>yt-img-shadow.avatar.style-scope>a.author-thumb>div.comment-#>div.thread';
const AV2 = 'img>yt-img-shadow.avatar.style-scope.loaded>a.author-thumb>div.comment-#>div.thread';
const AV3 = 'img>yt-img-shadow.avatar.style-scope>a.author-thumb>div.comment-#.reply>div.thread';
let av = vd.areaLearn(null, AV1, '/watch');
eq('one avatar is a sample', av.change, 'sampled');
av = vd.areaLearn(vd.areaLearn(av.entry, AV2, '/watch').entry, AV3, '/watch');
eq('three in one area make a rule', av.change, 'learned');
eq('  on the structure they share', av.entry.rules[0].dom, 'img>yt-img-shadow.avatar.style-scope>a.author-thumb>div.comment-#');
eq('  with no wait', av.entry.ms, undefined);
eq('a covered avatar the same day changes nothing', vd.areaLearn(av.entry, AV1, '/watch', undefined).change, null);
let avf = vd.vdForget(vd.vdForget(av.entry, AV1, '/watch').entry, AV1, '/watch');
eq('two misses are strikes', avf.entry.rules[0].idle, 2);
eq('  a confirmed avatar clears them', vd.areaLearn(avf.entry, AV2, '/watch').entry.rules[0].idle, undefined);
eq('  a third removes the area and the site', vd.vdForget(avf.entry, AV1, '/watch').change, 'forgot the site');
eq('an avatar elsewhere is not covered', vd.vdRuleFor(av.entry, SIDE, '/watch'), null);

// ---- door areas (P17): the verdict, then the same area learning.
const DV = function (o) { return vd.doorVerdict(Object.assign({ linked: 'fetched', trusted: null,
    displayed: { w: 200, h: 150 }, failed: false }, o)); };
eq('door: linked page fetched, nothing bigger', DV({}), 'door');
eq('door: the linked page holds the same small file', DV({ trusted: { w: 240, h: 180 } }), 'door');
eq('leaf: the linked page declares a bigger copy', DV({ trusted: { w: 1600, h: 1200 } }), 'leaf');
eq('door: the thumbnail\'s own file is big but the linked page has no copy', DV({ best: { w: 683, h: 1024 } }), 'door');
eq('no verdict: no linked copy because one failed to load', DV({ failed: true, best: { w: 1600, h: 1200 } }), null);
eq('no verdict: no linked page', DV({ linked: null }), null);
eq('no verdict: nothing found because something failed', DV({ failed: true }), null);
eq('door from a learned skip of the linked page', DV({ linked: 'skipped' }), 'door');
const DK = function (o) { return vd.doorKindVerdict(Object.assign({ pics: 24, linked: 24, images: 0, checked: 0, leaves: 0 }, o)); };
eq('gallery: its pictures link to image files', DK({ images: 24 }), 'gallery');
eq('gallery: its pictures are not linked', DK({ linked: 3 }), 'gallery');
eq('undecided: its pictures link to pages not yet checked', DK({}), null);
eq('gallery: a checked page holds a bigger copy', DK({ checked: 1, leaves: 1 }), 'gallery');
eq('results: two checked pages hold no bigger copy', DK({ checked: 2 }), 'results');
eq('undecided: no pictures on the linked page', DK({ pics: 0, linked: 0 }), null);
const SCAN = function (chain, n) { const o = []; for (let i = 0; i < n; i++) o.push({ chain: chain, href: '/g/' + i }); return o; };
let scan = vd.doorScanPick(SCAN('A', 10).concat(SCAN('B', 5), [{ chain: 'A', href: '/g/0' }]), 6, 3);
eq('door scan: only grids of 6 distinct links', scan.map(function (g) { return g.chain; }).join(), 'A');
eq('door scan: first, middle and last of the grid', scan[0].hrefs.join(), '/g/0,/g/5,/g/9');
eq('door scan: a repeated link counts once', scan[0].n, 10);
scan = vd.doorScanPick(SCAN('C', 6).concat(SCAN('D', 8)), 6, 3);
eq('door scan: the bigger grid first', scan.map(function (g) { return g.chain; }).join(), 'D,C');
const EP = 'img>a>div.mbphoto#>div.photosgrid>main';
eq('door chain: the link segment on the picture level', vd.doorChainOf(EP, 'https://e.com/gallery/abc/Name/'), 'img.to-gallery>a>div.mbphoto#>div.photosgrid>main');
eq('door chain: a numbered segment is #', vd.doorChainOf('img>a', 'https://e.com/12345-title'), 'img.to-#>a');
eq('door chain: the site root', vd.doorChainOf('img>a', 'https://e.com/?id=4'), 'img.to-root>a');
eq('door chain: one-word category links share an area', vd.doorChainOf('img>a', 'https://e.com/maid/') === vd.doorChainOf('img>a', 'https://e.com/strapon/'), true);
eq('door chain: a title slug ending in an id is a slug', vd.doorChainOf('img>a', 'https://e.com/german-hottie-tanned-69315/'), 'img.to-slug>a');
eq('door chain: a one-word link is a slug',vd.doorChainOf('img>a', 'https://e.com/lingerie'), 'img.to-slug>a');
eq('door chain: a one-part script keeps its name', vd.doorChainOf('img>a', 'https://e.com/psto.php?id=4'), 'img.to-pstophp>a');
eq('door chain: a two-part path keeps its first part', vd.doorChainOf('img>a', 'https://e.com/galleries/name-49941678/'), 'img.to-galleries>a');
const CAT = vd.doorChainOf('img>a.cat>div.item>div.grid>main', 'https://e.com/maid/');
let sure = vd.areaLearnSure(null, CAT, '/', 9, 'https://e.com/maid/');
eq('one-read door: a rule at once', sure.change, 'learned in one read');
eq('one-read door: it covers the next category', !!vd.vdRuleFor(sure.entry, vd.doorChainOf('img>a.cat>div.item>div.grid>main', 'https://e.com/anal-gape/'), '/'), true);
eq('one-read door: under a rule it only confirms', vd.areaLearnSure(sure.entry, CAT, '/', 9, 'x').change, null);
let sure2 = vd.areaLearn(null, CAT, '/', 9, 'https://e.com/a/');
sure2 = vd.areaLearnSure(sure2.entry, CAT, '/', 9, 'https://e.com/b/');
eq('one-read door: samples it covers are spent', !!(sure2.entry.samples && sure2.entry.samples.length), false);
eq('one-read door: a chain too short for a rule falls back to sampling', vd.areaLearnSure(null, 'img', '/', 9, 'x').change, 'sampled');
const GP = 'https://e.com/gallery/abc/Name/';
const gl = function (seg, n) { const o = []; for (let i = 0; i < n; i++) o.push('https://e.com/' + seg + '/x' + i + '/'); return o; };
eq('gallery group: 16 own photos beat a 20-card related-galleries strip', vd.galChoose([gl('gallery', 20), gl('photo', 16)], GP), 1);
eq('gallery group: the biggest when it is the page\'s own', vd.galChoose([gl('gallery', 20), gl('photo', 62)], GP), 1);
eq('gallery group: a results page keeps its gallery cards', vd.galChoose([gl('gallery', 40), gl('photo', 5)], 'https://e.com/search-photos/x/'), 0);
eq('gallery group: too few own pictures leaves the strip', vd.galChoose([gl('gallery', 20), gl('photo', 3)], GP), 0);
eq('gallery group: unlinked pictures count as own', vd.galChoose([gl('gallery', 20), ['', '', '', '', '']], GP), 1);
eq('gallery group: none', vd.galChoose([], GP), -1);
eq('area kind: one gallery settles it', vd.areaKind(['small', 'gallery'], false), 'gallery');
eq('area kind: one results page asks another door', vd.areaKind(['results'], false), undefined);
eq('area kind: two results pages settle it', vd.areaKind(['results', 'small', 'results'], false), 'results');
eq('area kind: small galleries ask on', vd.areaKind(['small', 'small', 'small'], false), undefined);
eq('area kind: small galleries only, nothing left', vd.areaKind(['small', 'small'], true), 'results');
eq('area kind: one results page, nothing left', vd.areaKind(['results', null], true), 'results');
eq('area kind: a video page leaves it open', vd.areaKind(['results', 'video'], true), null);
eq('area kind: nothing could be read', vd.areaKind([null, null], true), null);
eq('siblings: a gallery page and its related strip', vd.linksToSiblings(['https://e.com/gallery/a/b/', 'https://e.com/gallery/c/d/'], 'https://e.com/gallery/x/y/'), true);
eq('siblings: a gallery page and its photos', vd.linksToSiblings(['https://e.com/photo/a/b/', 'https://e.com/photo/c/d/'], 'https://e.com/gallery/x/y/'), false);
eq('siblings: a results page and its galleries', vd.linksToSiblings(['https://e.com/gallery/a/b/', 'https://e.com/gallery/c/d/'], 'https://e.com/search-photos/x/'), false);
eq('siblings: slug pages', vd.linksToSiblings(['https://e.com/one-two/', 'https://e.com/three/'], 'https://e.com/four/'), true);
const SP = 'https://s.com/sophie-in-backstage/';
const slugs = function (n) { const o = []; for (let i = 0; i < n; i++) o.push('https://s.com/other-set-' + i + '/'); return o; };
const files = function (n) { const o = []; for (let i = 0; i < n; i++) o.push('https://cdn.s.com/content/1/p-' + i + '.jpg'); return o; };
eq('gallery group: slug site, own pictures beat a related strip of slug pages', vd.galChoose([files(20), slugs(46)], SP), 0);
eq('gallery group: slug site, an off-site strip is never the own group', vd.galChoose([slugs(40), ['https://a.com/', 'https://b.com/', 'https://c.com/', 'https://d.com/', 'https://e.com/', 'https://f.com/']], 'https://s.com/blondes/'), 0);
eq('gallery group: slug site, a slug results page keeps its cards', vd.galChoose([slugs(40), files(3)], 'https://s.com/blondes/'), 0);
const PS = 'div.thumb-nav>div>div>main';   // pictoa's strip: selected and lazy cells carry extra classes
eq('chains alike: a state class added', vd.chainsAlike('img>a>div.thumb-nav-img>' + PS, 'img>a.img-sel>div.lasy.thumb-nav-img>' + PS), true);
eq('chains alike: other classes are another shape', vd.chainsAlike('img>a>div.thumb-nav-img>' + PS, 'img>a.gallery-link>div.cover-box>' + PS), false);
eq('chains alike: other tags', vd.chainsAlike('img>a>div', 'img>a>li'), false);
eq('chains alike: other depth', vd.chainsAlike('img>a>div', 'img>a'), false);
let dmix = null;
['a', 'b', 'c'].forEach(function (x) { dmix = vd.areaLearn(dmix && dmix.entry, vd.doorChainOf(EP, 'https://e.com/gallery/' + x + '/'), '/pics', 7, 'https://e.com/gallery/' + x + '/'); });
eq('door chain: three gallery cards make an area', dmix.change, 'learned');
eq('door chain: a photo card in the same grid is not in it', !!vd.vdRuleFor(dmix.entry, vd.doorChainOf(EP, 'https://e.com/photo/z/'), '/pics'), false);
eq('door chain: a photo card leaf leaves the gallery area', vd.areaDrop(dmix.entry, vd.doorChainOf(EP, 'https://e.com/photo/z/'), '/pics').change, null);
eq('door chain: an older rule without it still covers', !!vd.vdRuleFor({ rules: [{ dom: 'img>a>div.mbphoto#>div.photosgrid', path: '/pics' }] }, vd.doorChainOf(EP, 'https://e.com/gallery/q/'), '/pics'), true);
const DR1 = 'img>a.card>div.item-#>div.grid', DR2 = 'img>a.card>div.item-#.hot>div.grid', DR3 = 'img>a.card.new>div.item-#>div.grid';
let door = vd.areaLearn(null, DR1, '/search', 7, 'https://x.com/g/1');
door = vd.areaLearn(door.entry, DR1, '/search', 7, 'https://x.com/g/1');
eq('door: one result hovered twice is one sample', door.change, null);
door = vd.areaLearn(vd.areaLearn(door.entry, DR2, '/search', 7, 'https://x.com/g/2').entry, DR3, '/search', 7, 'https://x.com/g/3');
eq('door: three results make an area', door.change, 'learned');
eq('door: a leaf in it drops the area at once', vd.areaDrop(door.entry, DR1, '/search').change, 'forgot the site');
const SB1 = 'img>span.chan-icon>a.channel>div.sidebar-item-#>div.sidebar';
const SB2 = 'img>span.chan-icon>a.channel>div.sidebar-item-#.watched>div.sidebar';
let mix = null;
[AV1, SB1, AV2, SB2, AV3].forEach(function (c) { mix = vd.areaLearn(mix && mix.entry, c, '/watch'); });
eq('interleaved areas: the third comment avatar makes its rule', mix.change, 'learned');
eq('  the sidebar samples survive it', mix.entry.samples.length, 2);
mix = vd.areaLearn(mix.entry, SB1, '/watch');
eq('  and the third sidebar avatar makes a second area', mix.change + ' ' + mix.entry.rules.length, 'another area 2');
eq('  leaving no samples behind', mix.entry.samples, undefined);
let many = { rules: [] };
for (let i = 0; i < 20; i++) many.rules.push({ dom: 'img>a.area' + i + '>div.x', path: '/' });
many = vd.areaLearn(vd.areaLearn(vd.areaLearn(many, SB1, '/w').entry, SB2, '/w').entry, SB1, '/w');
eq('a site holds more than six avatar areas', many.entry.rules.length, 21);
const SH = 'img>yt-img-shadow.avatar>a.channel>div.sidebar-item-#>div.sidebar';
let one = vd.areaLearn(vd.areaLearn(vd.areaLearn(null, AV1, '/watch').entry, SH, '/watch').entry, AV2, '/watch');
eq('two areas sharing the avatar wrapper become one rule on it', one.entry.rules[0].dom, 'img>yt-img-shadow.avatar');

// ---- ageing: unused areas are marked, not deleted; a marked area used again lengthens the site's span.
const D = 20000;
let ag = vd.areaLearn(vd.areaLearn(vd.areaLearn(null, AV1, '/watch', D).entry, AV2, '/watch', D).entry, AV3, '/watch', D);
eq('a new area carries the day it was learned', ag.entry.rules[0].seen, D);
eq('a second use the same day writes nothing', vd.areaTouch(ag.entry, AV1, '/watch', D).change, null);
eq('a use on a later day stamps it', vd.areaTouch(ag.entry, AV1, '/watch', D + 5).entry.rules[0].seen, D + 5);
eq('within the span nothing ages', vd.areaAge(ag.entry, D + 90).change, null);
let st = vd.areaAge(ag.entry, D + 91);
eq('past the span it is marked, not removed', st.entry.rules.length + ' ' + st.entry.rules[0].stale, '1 true');
eq('  and still covers its avatars', !!vd.vdRuleFor(st.entry, AV1, '/watch'), true);
let back = vd.areaTouch(st.entry, AV1, '/watch', D + 120);
eq('used again after 120 days: the span becomes 180', back.entry.idleDays, 180);
eq('  and the mark is gone', back.entry.rules[0].stale, undefined);
const TWO_AV = { idleDays: 90, rules: [{ dom: 'img>a.x', path: '/', seen: D, stale: true }, { dom: 'img>a.y', path: '/', seen: D + 10 }] };
eq('a longer span unmarks what it now covers', vd.areaAge(Object.assign({}, TWO_AV, { idleDays: 180 }), D + 150).entry.rules[0].stale, undefined);
eq('marked and unused a year past the span: deleted', vd.areaAge(TWO_AV, D + 10 + 90 + 365 + 1).change, 'deleted');
eq('  the older goes first', vd.areaAge(TWO_AV, D + 90 + 365 + 1).entry.rules.map(function (r) { return r.dom; }), ['img>a.y']);
eq('an area from before ageing gets today', vd.areaAge({ rules: [{ dom: 'img>a.x', path: '/' }] }, D).entry.rules[0].seen, D);
eq('a user entry never ages', vd.areaAge({ ms: 900, user: true }, D).change, null);
eq('a wait whose last area ages out goes with it', vd.areaAge({ ms: 900, rules: [{ dom: 'img>a.x', path: '/', seen: D }] }, D + 900).change, 'deleted');
let dr = vd.areaDrop({ rules: [{ dom: 'img>a.thumb>div.card.item-#', path: '/' }], samples: [{ chain: C1, path: '/' }, { chain: SIDE, path: '/' }] }, C1, '/v');
eq('a drop removes the covering rule and its area\'s samples', dr.change + ' ' + dr.entry.rules.length + ' ' + dr.entry.samples.length, 'dropped an area 0 1');
eq('  and with nothing left, the site', vd.areaDrop({ rules: [{ dom: 'img>a.thumb', path: '/' }] }, C1, '/v').change, 'forgot the site');
eq('  uncovered with no samples, nothing', vd.areaDrop({ rules: [] }, C1, '/v').change, null);
let cf = vd.areaLearn({ rules: [{ dom: 'img>a.thumb', path: '/', seen: D, idle: 2 }] }, C1, '/v', D);
eq('a verdict under a struck rule clears its strikes', cf.change + ' ' + cf.entry.rules[0].idle, 'confirmed undefined');
let dup = vd.areaLearn(vd.areaLearn(null, AV1, '/watch', D, 'u1').entry, AV2, '/watch', D, 'u1');
eq('the same item twice is one sample', dup.change + ' ' + dup.entry.samples.length, 'null 1');
dup = vd.areaLearn(vd.areaLearn(dup.entry, AV2, '/watch', D, 'u2').entry, AV3, '/watch', D, 'u3');
eq('  three different items make the rule', dup.change, 'learned');

// ---- the captcha gate reads only the frame's own URL and whether it is the top frame.
const cStart = src.indexOf('    const CAPTCHA_HERE');
const cEnd = src.indexOf('    let menuIds');
if (cStart < 0 || cEnd < 0) { console.error('captcha markers not found'); process.exit(1); }
const captchaAt = new Function('location', 'isTopFrame', src.slice(cStart, cEnd) + NL + 'return CAPTCHA_HERE;');
function cap(url, top) { const u = new URL(url); return captchaAt({ hostname: u.hostname, pathname: u.pathname }, top); }
eq('reCAPTCHA frame', cap('https://www.google.com/recaptcha/api2/bframe?hl=en', false), true);
eq('Google sorry page, top frame', cap('https://www.google.com/sorry/index?continue=x', true), true);
eq('hCaptcha frame', cap('https://newassets.hcaptcha.com/captcha/v1/abc/static/hcaptcha.html', false), true);
eq('Cloudflare challenge frame', cap('https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/b/turnstile/if/ov2/av0/x', false), true);
eq('any frame with captcha in the path', cap('https://cdn.example.com/widgets/captcha/frame.html', false), true);
eq('a top-level article about captchas is NOT one', cap('https://example.com/blog/how-captcha-works', true), false);
eq('Google Images itself is not one', cap('https://www.google.com/search?tbm=isch&q=x', true), false);
eq('an ordinary iframe is not one', cap('https://ads.example.com/frame.html', false), false);


// ---- the shipped block entries: each hits its icons, none hits a real picture
const dbStart = src.indexOf('    const DEFAULT_BLOCKS');
const dbEnd = src.indexOf('    const DEFAULTS = {');
if (dbStart < 0 || dbEnd < 0) { console.error('DEFAULT_BLOCKS markers not found'); process.exit(1); }
const { DEFAULT_BLOCKS, withDefaultBlocks, EMOJI_HOSTS } = new Function(src.slice(dbStart, dbEnd) +
    '\nreturn {DEFAULT_BLOCKS, withDefaultBlocks, EMOJI_HOSTS};')();
[
    'https://ssl.gstatic.com/ui/v1/icons/mail/gm3/2x/double_arrow_baseline_nv700_20dp.png',
    'https://www.gstatic.com/images/icons/material/system_gm/2x/launch_gm_grey_18dp.png',
].forEach(function (u) { eq('shipped block hits ' + u, blockMatch(u, DEFAULT_BLOCKS), true); });
[
    'https://fonts.gstatic.com/s/e/notoemoji/17.0/2194_fe0f/72.png',
    'https://abs-0.twimg.com/emoji/v2/svg/1f600.svg',
    'https://static.xx.fbcdn.net/images/emoji.php/v9/t4c/1/16/1f600.png',
    'https://github.githubassets.com/images/icons/emoji/unicode/1f600.png?v8',
    'https://s.w.org/images/core/emoji/15.0.3/72x72/1f600.png',
    'https://cdn.discordapp.com/emojis/123456789012345678.webp?size=48',
    'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0',
    'https://community.fastly.steamstatic.com/economy/emoticon/steamhappy',
].forEach(function (u) {
    eq('emoji host ' + u, blockMatch(u, EMOJI_HOSTS), true);
    eq('emoji is not blocked ' + u, blockMatch(u, DEFAULT_BLOCKS), false);
});
[
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ&s',
    'https://yt3.ggpht.com/ytc/AIdro_abc=s88-c-k-c0x00ffffff-no-rj',
    'https://cdn.discordapp.com/avatars/1/abc.webp?size=80',
    'https://avatars.steamstatic.com/abc_medium.jpg',
].forEach(function (u) { eq('not an emoji host ' + u, blockMatch(u, EMOJI_HOSTS), false); });

// ---- which alt text and class names make a small picture an emoji
const emStart = src.indexOf('    const EMOJI_ALT_RE');
const emEnd = src.indexOf('    const EMOJI_CLASS_RE');
if (emStart < 0 || emEnd < 0) { console.error('emoji markers not found'); process.exit(1); }
const { EMOJI_ALT_RE, EMOJI_CODE_RE } = new Function(src.slice(emStart, emEnd) +
    '\nreturn {EMOJI_ALT_RE, EMOJI_CODE_RE};')();
['😀', '👍🏽', '🇫🇮', '❤️', '👨‍👩‍👧'].forEach(function (a) { eq('emoji alt ' + a, EMOJI_ALT_RE.test(a), true); });
['Reply', 'avatar', 'A', '1', 'Close ✕', '😀 Like'].forEach(function (a) { eq('not an emoji alt ' + a, EMOJI_ALT_RE.test(a), false); });
[':steamhappy:', ':face-blue-smiling:', ':+1:'].forEach(function (a) { eq('shortcode ' + a, EMOJI_CODE_RE.test(a), true); });
['steamhappy', ':two words:', 'http://x.test/a:b:'].forEach(function (a) { eq('not a shortcode ' + a, EMOJI_CODE_RE.test(a), false); });
[
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ&s',
    'https://lh3.googleusercontent.com/a/photo=s96-c',
    'https://pbs.twimg.com/media/AbCdEf.jpg?name=small',
    'https://scontent.xx.fbcdn.net/v/t39.30808-6/123_n.jpg',
    'https://i.imgur.com/abc123.jpg',
    'https://example.com/wp-content/uploads/2024/01/photo.jpg',
].forEach(function (u) { eq('shipped block spares ' + u, blockMatch(u, DEFAULT_BLOCKS), false); });
eq('missing shipped entries go on top, the rest keeps its order',
    withDefaultBlocks(['a', DEFAULT_BLOCKS[1], 'b']).join('|'),
    DEFAULT_BLOCKS.filter(function (e, i) { return i !== 1; }).concat(['a', DEFAULT_BLOCKS[1], 'b']).join('|'));
eq('an entry already offered is not added back',
    withDefaultBlocks(['a'], [DEFAULT_BLOCKS[0]]).indexOf(DEFAULT_BLOCKS[0]), -1);
// Site-list entries: bare = host suffix, "quoted" = one page (v0.217.0).
const seStart = src.indexOf('    // Does an entry cover this hostname');
const seEnd = src.indexOf('    const isTopFrame');
const siteEntryMatches = new Function(src.slice(seStart, seEnd) + NL + 'return siteEntryMatches;')();
const P = 'https://www.site.com/home?sort=new&t=week';
eq('bare host covers every page', siteEntryMatches('site.com', 'https://site.com/x/y'), true);
eq('bare host covers subdomains', siteEntryMatches('site.com', 'https://a.site.com/'), true);
eq('quoted page matches itself', siteEntryMatches('"site.com/home?sort=new&t=week"', P), true);
eq('quoted page ignores param order', siteEntryMatches('"site.com/home?t=week&sort=new"', P), true);
eq('quoted page ignores extra params', siteEntryMatches('"site.com/home?sort=new&t=week"', P + '&page=2'), true);
eq('quoted page tolerates www and scheme', siteEntryMatches('"http://site.com/home?sort=new&t=week"', P), true);
eq('quoted page tolerates trailing slash', siteEntryMatches('"site.com/home/"', P), true);
eq('smart quotes count', siteEntryMatches('“site.com/home?sort=new”', P), true);
eq('quoted page misses a different value', siteEntryMatches('"site.com/home?sort=new&t=month"', P), false);
eq('quoted page misses a missing param', siteEntryMatches('"site.com/home?sort=new&t=week"', 'https://site.com/home?sort=new'), false);
eq('quoted page misses another path', siteEntryMatches('"site.com/home"', 'https://site.com/somepage'), false);
eq('quoted page misses a deeper path', siteEntryMatches('"site.com/home"', 'https://site.com/home/more'), false);
eq('quoted root misses subpages', siteEntryMatches('"site.com"', 'https://site.com/somepage'), false);
eq('quoted root matches root', siteEntryMatches('"site.com/"', 'https://site.com/'), true);
eq('quoted page misses subdomains', siteEntryMatches('"site.com/home"', 'https://a.site.com/home'), false);
// Bare with a path = that path and below; a trailing * = any path starting with it (v0.227.0).
const O = 'https://www.site.com/otherthing';
['site.com/otherthing', 'site.com/otherthing/', 'site.com/otherthing/*', 'site.com/otherthing*',
 '"site.com/otherthing/*"', '"site.com/otherthing*"'].forEach(function (e) {
    eq(e + ' covers the page', siteEntryMatches(e, O), true);
    eq(e + ' covers below it', siteEntryMatches(e, O + '/123/x?y=1'), true);
    eq(e + ' spares the root', siteEntryMatches(e, 'https://site.com/'), false);
    eq(e + ' spares a sibling', siteEntryMatches(e, 'https://site.com/thisthing'), false);
});
eq('bare path keeps segment boundaries', siteEntryMatches('site.com/otherthing', O + 's'), false);
eq('bare path covers subdomains', siteEntryMatches('site.com/otherthing', 'https://m.site.com/otherthing/1'), true);
eq('trailing slash star keeps the boundary', siteEntryMatches('site.com/otherthing/*', O + 's'), false);
eq('bare star crosses the boundary', siteEntryMatches('site.com/otherthing*', O + 's'), true);
eq('bare path misses another host', siteEntryMatches('site.com/otherthing', 'https://other.com/otherthing'), false);
eq('bare path with params needs them', siteEntryMatches('site.com/list?sort=new', 'https://site.com/list/2'), false);
eq('bare path with params matches them', siteEntryMatches('site.com/list?sort=new', 'https://site.com/list/2?sort=new'), true);

// ---- taught patterns: one pair from the user, generalised to the rest of the host
function teach(thumb, orig) { return taughtRuleFrom(thumb, orig); }
const NX = teach('https://staticdelivery.nexusmods.com/mods/110/images/thumbnails/12345/12345-1690000000-123456789.jpeg',
    'https://staticdelivery.nexusmods.com/mods/110/images/12345/12345-1690000000-123456789.jpeg');
eq('taught: a removed folder learns as a rule', !!NX && !NX.one, true);
eq('taught: it reproduces its own example', taughtApply(NX, 'https://staticdelivery.nexusmods.com/mods/110/images/thumbnails/12345/12345-1690000000-123456789.jpeg'),
    'https://staticdelivery.nexusmods.com/mods/110/images/12345/12345-1690000000-123456789.jpeg');
eq('taught: another mod and picture follow', taughtApply(NX, 'https://staticdelivery.nexusmods.com/mods/2531/images/thumbnails/777/777-1700000000-42.png'),
    'https://staticdelivery.nexusmods.com/mods/2531/images/777/777-1700000000-42.png');
eq('taught: an address without the folder is left alone', taughtApply(NX, 'https://staticdelivery.nexusmods.com/mods/110/images/12345/x.jpeg'), null);
const TW = teach('https://pbs.twimg.com/media/GaBcD3eXk?format=jpg&name=small', 'https://pbs.twimg.com/media/GaBcD3eXk?format=jpg&name=orig');
eq('taught: a changed parameter value', taughtApply(TW, 'https://pbs.twimg.com/media/Zz9Yy8?format=png&name=small'), 'https://pbs.twimg.com/media/Zz9Yy8?format=png&name=orig');
const SZ = teach('https://cdn.example.com/p/88123_w400.jpg', 'https://cdn.example.com/p/88123_w2048.jpg');
eq('taught: a size swap carries to other ids', taughtApply(SZ, 'https://cdn.example.com/p/99001_w400.jpg'), 'https://cdn.example.com/p/99001_w2048.jpg');
const MV = teach('https://img.example.com/t/5521/small.jpg', 'https://img.example.com/full/5521.jpg');
eq('taught: an id moved from a folder to the name', taughtApply(MV, 'https://img.example.com/t/6000/small.jpg'), 'https://img.example.com/full/6000.jpg');
const HX = teach('https://x.example.com/thumbs/a1.jpg', 'https://x.example.com/o/9f8e7d6c5b4a.jpg');
eq('taught: an unrelated hash is one picture only', HX.one, true);
eq('  and it still answers for that picture', taughtApply(HX, 'https://x.example.com/thumbs/a1.jpg'), 'https://x.example.com/o/9f8e7d6c5b4a.jpg');
eq('  and nothing else', taughtApply(HX, 'https://x.example.com/thumbs/a2.jpg'), null);
const SL = teach('http://localhost:8899/test-images/teach/sm/one.jpg', 'http://localhost:8899/test-images/teach/lg/one.jpg');
eq('taught: a sibling folder carries to another file name', taughtApply(SL, 'http://localhost:8899/test-images/teach/sm/two.jpg'), 'http://localhost:8899/test-images/teach/lg/two.jpg');
const IN = teach('https://a.com/u/alice/pic.jpg', 'https://a.com/u/alice/pic_orig.jpg');
eq('taught: an insertion anchors on the extension, not the name', taughtApply(IN, 'https://a.com/u/bob/cat.jpg'), 'https://a.com/u/bob/cat_orig.jpg');
eq('taught: a word inside another word is not matched', taughtApply(TW, 'https://pbs.twimg.com/media/Xsmallx?format=jpg&name=large'), null);
eq('taught: identical addresses teach nothing', teach('https://a.com/x.jpg', 'https://a.com/x.jpg'), null);
const DL = teach('https://a.com/i/1.jpg?v=$2', 'https://a.com/i/1-big.jpg?v=$2');
eq('taught: a dollar sign in the address survives', taughtApply(DL, 'https://a.com/i/1.jpg?v=$2'), 'https://a.com/i/1-big.jpg?v=$2');
// ---- sniffFormat(): converting on save goes by the bytes, never the name.
function ftyp(brand) { return bytes('____ftyp' + brand + '____', 40); }
eq('format: a still AVIF', sniffFormat(ftyp('avif')), { fmt: 'avif', animated: false });
eq('format: an AVIF sequence is animated', sniffFormat(ftyp('avis')), { fmt: 'avif', animated: true });
eq('format: HEIC', sniffFormat(ftyp('heic')).fmt, 'heic');
eq('format: an mp4 is no picture', sniffFormat(ftyp('isom')), null);
eq('format: a still webp', sniffFormat(webp('VP8X', 0x10)), { fmt: 'webp', animated: false });
eq('format: an animated webp', sniffFormat(webp('VP8X', 0x12)), { fmt: 'webp', animated: true });
const jpgB = bytes('xx', 30); jpgB[0] = 0xFF; jpgB[1] = 0xD8;
eq('format: a JPEG', sniffFormat(jpgB).fmt, 'jpg');
const jxlB = bytes('xx', 30); jxlB[0] = 0xFF; jxlB[1] = 0x0A;
eq('format: a bare JPEG XL codestream', sniffFormat(jxlB).fmt, 'jxl');
eq('format: a GIF never converts', sniffFormat(bytes('GIF89a', 30)).animated, true);
// gifFrames(): a still GIF may convert on save, an animated one or one that cannot be read to the end never does.
const gifOf = function (frames, end) {
    const a = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
    for (let f = 0; f < frames; f++) a.push(0x21, 0xF9, 4, 0, 10, 0, 0, 0, 0x2C, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0);
    if (end) a.push(0x3B);
    return new Uint8Array(a);
};
eq('gif: one frame', gifFrames(gifOf(1, true)), 1);
eq('gif: three frames', gifFrames(gifOf(3, true)), 3);
eq('gif: cut short reads as unknown', gifFrames(gifOf(1, false)), 0);
// ---- save names: which names are meaningless, the title split, the template.
const nStart = src.indexOf('    // ---- save names (pure)');
const nEnd = src.indexOf('    // ---- save names end');
if (nStart < 0 || nEnd < 0) { console.error('save-name markers not found'); process.exit(1); }
const N = new Function(src.slice(nStart, nEnd) + '\nreturn { meaninglessName, titleParts, pageIdOf, fillNameTemplate };')();
['0001', '12', 'image', 'img_3', 'large', 'IMG-0007', '', '01 (1)'].forEach(function (x) { eq('meaningless: ' + x, N.meaninglessName(x), true); });
['0oGHQ8DWEab_004', 'OIP-3500992138', 'red_panda', 'DSC_0042x', 'sunset-beach-2'].forEach(function (x) { eq('meaningful: ' + x, N.meaninglessName(x), false); });
eq('title: site from og:site_name', N.titleParts('Red panda - Wikipedia', 'Wikipedia', 'en.wikipedia.org'), { site: 'Wikipedia', title: 'Red panda', full: 'Red panda - Wikipedia' });
eq('title: site from the host when no meta', N.titleParts('Red panda - Wikipedia', '', 'en.wikipedia.org').site, 'Wikipedia');
eq('title: site first, pipe', N.titleParts('Imgur | Cats on boxes', '', 'imgur.com').title, 'Cats on boxes');
eq('title: no site part kept whole', N.titleParts('Cats on boxes', '', 'example.com'), { site: 'Example', title: 'Cats on boxes', full: 'Cats on boxes' });
eq('title: a co.uk host', N.titleParts('News - BBC', '', 'www.bbc.co.uk').title, 'News');
eq('title: a title that is only the site', N.titleParts('Wikipedia', 'Wikipedia', 'wikipedia.org').title, '');
eq('page id: the longest number', N.pageIdOf('https://x.com/g/12/48213/p'), '48213');
eq('page id: no number gives a code', N.pageIdOf('https://x.com/gallery/cats').length, 5);
eq('page id: stable', N.pageIdOf('https://x.com/gallery/cats'), N.pageIdOf('https://x.com/gallery/cats'));
const NOW = new Date(2026, 10, 10, 7, 48, 36);
eq('template: the user\'s example', N.fillNameTemplate('[site] - ([page_title]) - [date]_[time]-###', { site: 'Wikipedia', title: 'Red Panda', now: NOW }),
    'Wikipedia - (Red Panda) - 2026-11-10_074836-###');
eq('template: an empty title drops its brackets and one dash', N.fillNameTemplate('[site] - ([page_title]) - [date]_[time]-###', { site: 'Wikipedia', title: '', now: NOW }),
    'Wikipedia - 2026-11-10_074836-###');
eq('template: hh mm ss', N.fillNameTemplate('[hh][mm][ss]', { now: NOW }), '074836');
eq('template: forbidden characters go', N.fillNameTemplate('[page_title]', { title: 'A/B: "c"?', now: NOW }), 'A B c');
eq('template: an unknown token stays', N.fillNameTemplate('[nope] [num]', { num: '7', now: NOW }), '[nope] 7');
eq('template: the original name', N.fillNameTemplate('[site] - [page_title] - [orig_name]', { site: 'Wikipedia', title: 'Red panda', name: '0001', now: NOW }), 'Wikipedia - Red panda - 0001');
eq('template: all empty', N.fillNameTemplate('[site] - ([page_title])', { now: NOW }), '');
// ---- gallery pages: rows never under the minimum (60 % of a full-screen row); past that the set is laid out as pages, rows grown to fill.
const galPHs = function (screenH, rows) {
    const a = src.indexOf('    function galMinH('), b = src.indexOf('    // The row lines of a paged gallery');
    return new Function('cfg', 'GAL_GAP', 'GAL_MIN_H', 'screen', src.slice(a, b) + NL + 'return { galPagedH, galMinH };')({ galleryRows: rows || 99 }, 12, 120, { availHeight: screenH });
};
const galPH = function (min, rows) { return galPHs(min * (rows || 99) / 0.6, rows).galPagedH; };      // a screen whose floor is `min`
eq('row minimum: a 1040 px screen at 5 rows', galPHs(1040, 5).galMinH(), 125);
eq('row minimum: a 700 px screen at 5 rows', galPHs(700, 5).galMinH(), 84);
eq('rows per page: 5 rows fill a 1080 window', galPH(120, 5)(1080), { n: 5, h: 201.6 });
eq('rows per page: a shorter window, 5 smaller rows', galPH(120, 5)(800).n, 5);
eq('rows per page: rows never under the smallest; fewer of them instead', galPH(120, 5)(600), { n: 4, h: 120 });
eq('rows per page: unset is 5', new Function('cfg', 'GAL_GAP', 'GAL_MIN_H', src.slice(src.indexOf('    function galMinH('), src.indexOf('    // The row lines of a paged gallery')) + NL + 'return galPagedH;')({ galleryRowMin: 120 }, 12, 120)(1080).n, 5);
{
    const a = src.indexOf('    function galRows('), b = src.indexOf('    // The shading: the page dark');
    const rows = new Function('vpW', 'vpH', 'GAL_GAP', 'galMinH', 'galPagedH', 'GAL_PG_TOP', src.slice(a, b) + NL + 'return galRows;')
        (function () { return 1920; }, function () { return 1080; }, 12, function () { return 120; }, galPH(120), 30);
    const hole = { x: 100, y: 100, w: 160, h: 120 }, four3 = function (n) { return Array(n).fill(4 / 3); };
    const small = rows(four3(20), hole, 0);
    eq('gallery: 20 pictures fit on one page', small.pages.length, 1);
    eq('  every one placed', small.out.filter(Boolean).length, 20);
    eq('  rows taller than the floor', small.out[0].h >= 120, true);
    const big = rows(four3(683), hole, 0);
    eq('gallery: 683 pictures make pages', big.pages.length > 1, true);
    eq('  the pages cover every picture once', big.pages.reduce(function (n, p) { return n + p[1] - p[0]; }, 0), 683);
    const bh = big.out[big.pages[0][0]].h;
    eq('  rows at the set height, whatever the window (user: one size in all modes)', bh, 120);
    eq('row height: 200 px gives fewer rows of 200', galPH(200)(1080), { n: 5, h: 200 });
    eq('row height: the same in a shorter window', galPH(120)(932).h, galPH(120)(1080).h);
    eq('row minimum: under 48 is held at 48', galPH(10)(400).h >= 48, true);
    eq('  page 1 places only its own', big.out.filter(Boolean).length, big.pages[0][1] - big.pages[0][0]);
    const last = rows(four3(683), hole, 999), lp = big.pages[big.pages.length - 1];
    eq('  a page past the end is the last', last.page, big.pages.length - 1);
    eq('  the last page places its own', last.out.filter(Boolean).length, lp[1] - lp[0]);
    const per = big.pages[0][1], short = four3(per + 1), p2 = rows(short, hole, 1, false, 0, true), p2f = rows(short, hole, 1, false, 0, false);
    eq("gallery: a whole gallery's last page grows its rows into its spare rows", p2.out[per].h > p2f.out[per].h, true);
    const g1 = rows(short, hole, 0, false, 0, true);
    eq('gallery: one picture over a page spreads over both pages, rows taller', g1.out[0].h > 120, true);
    eq('  still 2 pages', g1.pages.length, 2);
    eq('  page 1 holds fewer', g1.pages[0][1] < per, true);
    eq('  every picture on one page', g1.pages.reduce(function (n, q) { return n + q[1] - q[0]; }, 0), per + 1);
    eq('  not grown: page 1 packed tight at the set height', rows(short, hole, 0, false, 0, false).out[0].h, 120);
    {   // sliding rows: random shapes and corner pictures never overlap, never leave the window, keep the gap
        const H957 = new Function('vpW', 'vpH', 'GAL_GAP', 'galMinH', 'galPagedH', 'GAL_PG_TOP', src.slice(a, b) + NL + 'return galRows;')
            (function () { return 1920; }, function () { return 957; }, 12, function () { return 120; }, galPH(177), 30);
        let seed = 7, bad = 0, slid = 0;
        const rnd = function () { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
        const shapes = [0.67, 0.75, 1, 1.33, 1.5, 1.78];
        for (let t = 0; t < 60; t++) {
            const n = 5 + Math.floor(rnd() * 70), asp = [];
            for (let q = 0; q < n; q++) asp.push(shapes[Math.floor(rnd() * shapes.length)]);
            const hw = 150 + Math.floor(rnd() * 250), hh = 150 + Math.floor(rnd() * 400);
            const hb = { x: Math.floor(rnd() * (1920 - hw - 24)) + 12, y: Math.floor(rnd() * (957 - hh - 24)) + 12, w: hw, h: hh };
            const grow = rnd() < 0.5, R0 = H957(asp, hb, 0, false, 0, grow);
            for (let pg = 0; pg < R0.pages.length; pg++) {
                const R = H957(asp, hb, pg, false, 0, grow), cs = R.out.filter(Boolean);
                const tops = {};
                cs.forEach(function (c) { tops[Math.round(c.y)] = 1; });
                const ys = Object.keys(tops).map(Number).sort(function (x, y) { return x - y; });
                ys.forEach(function (y, k) { if (k && y - ys[k - 1] - R.h < 12 - 0.5) bad++; if (Math.abs(y - (12 + k * R.pitch)) > 0.5) slid++; });
                cs.forEach(function (c, k) {
                    if (c.x < 11.5 || c.y < 11.5 || c.x + c.w > 1908.5 || c.y + c.h > 945.5) bad++;
                    if (c.x < hb.x + hb.w + 11.5 && c.x + c.w > hb.x - 11.5 && c.y < hb.y + hb.h - 0.5 && c.y + c.h > hb.y + 0.5) bad++;
                    cs.forEach(function (d, m) { if (m > k && c.x < d.x + d.w + 11.5 && c.x + c.w > d.x - 11.5 && c.y < d.y + d.h && c.y + c.h > d.y) bad++; });
                });
            }
        }
        eq('gallery: 60 random galleries, every page: no overlap, inside the window, rows a gap apart', bad, 0);
        eq('  and some rows did slide', slid > 0, true);
        const L = 1.5, Pt = 2 / 3, pg2 = [L, L, L, L, L, L, L, L, Pt, Pt, Pt, Pt, Pt, L, L];
        const s2 = H957(pg2, { x: 1690, y: 579, w: 203, h: 366 }, 0, true, 0, false);
        const last = s2.out.filter(function (r) { return r && Math.abs(r.y - s2.out[14].y) < 0.5; });
        eq('  its nearly full last row spreads to the margin (user v0.575.0)', Math.round(last[last.length - 1].x + last[last.length - 1].w), 1690 - 12);
        const few = H957([1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], [], 0, true, 0, false), f1 = few.out.filter(function (r) { return r && Math.abs(r.y - few.out[6].y) < 0.5; });
        eq('  a short last row keeps left', f1.length < 2 || Math.round(f1[1].x - f1[0].x - f1[0].w) === 12, true);
        eq('  girlstop page 2: the portrait goes above the corner picture, row 2 slid up', [Math.round(s2.out[8].x) > 1690 - 12, Math.round(s2.out[8].y) < Math.round(s2.out[0].y + s2.pitch)], [true, true]);
    }
    const g9 = rows(four3(683), hole, 0, false, 0, true);
    eq('  683 pictures: the page count kept', g9.pages.length, big.pages.length);
    eq('  the grown picture stays inside the window', p2.out[per].y + p2.out[per].h <= 1080 - 12 + 0.5, true);
    // Stable layout (v0.435.0): a later picture never moves a shown one.
    const open = new Function('vpW', 'vpH', 'GAL_GAP', 'galMinH', 'galPagedH', 'GAL_PG_TOP', src.slice(a, b) + NL + 'return galOpenRow;')
        (function () { return 1920; }, function () { return 1080; }, 12, function () { return 120; }, galPH(120), 30);
    eq('gallery: fill off keeps 20 pictures at the paged row height', rows(four3(20), hole, 0, false).out[0].h, big.out[big.pages[0][0]].h);
    eq('  fill on reports it', [!!small.fill, !!big.fill], [true, false]);
    const gh = rows(four3(20), hole, 0, false, 7), ghRows = new Set(gh.out.concat(gh.ghosts).filter(Boolean).map(function (r) { return Math.round(r.y); }));
    eq('gallery: a short page gets placeholders on every row (user v0.567.0)', [gh.ghosts.length > 0, ghRows.size, gh.n], [true, gh.n, gh.n]);
    eq('  the pictures stay where they were', gh.out.map(function (r) { return r && Math.round(r.y); }).slice(0, 5), rows(four3(20), hole, 0, false).out.map(function (r) { return r && Math.round(r.y); }).slice(0, 5));
    eq('  the same placeholders for the same seed', JSON.stringify(rows(four3(20), hole, 0, false, 7).ghosts), JSON.stringify(gh.ghosts));
    eq('  landscape and portrait both', [gh.ghosts.some(function (r) { return r.w > r.h; }), gh.ghosts.some(function (r) { return r.w < r.h; })], [true, true]);
    eq('  none on a page before the last', rows(four3(683), hole, 0, false, 7).ghosts.length, 0);
    const wide = rows(Array(12).fill(0.71).concat([20]), [], 0);
    eq('gallery: a picture wider than the window is placed, cropped to it (pmatehunter banner, v0.490.0)', [wide.pages.length, wide.out.filter(Boolean).length, !!wide.fill], [1, 13, true]);
    eq('  at the window width less the margins', wide.out[12].w, 1920 - 24);
    const shapes = [1.5, 0.7, 1.3, 1, 0.8, 1.6, 1.2, 0.75, 1.4, 1, 1.1, 0.9, 1.3, 0.6, 1.5, 1.2, 0.8, 1, 1.4, 0.7];
    const p40 = rows(shapes.concat(shapes, shapes, shapes, shapes, shapes, shapes, shapes, shapes, shapes), hole, 0, false);
    let stable = true;
    for (let n = 30; n <= 120; n++) {
        const A = rows(shapes.concat(shapes, shapes, shapes, shapes, shapes, shapes).slice(0, n), hole, 0, false), w = open(A.out, A.pages[A.pages.length - 1]);
        A.out.forEach(function (r, k) {
            if (!r || w.has(k)) return;
            const q = p40.out[k];
            if (q && (Math.abs(q.x - r.x) > 0.01 || Math.abs(q.y - r.y) > 0.01 || Math.abs(q.w - r.w) > 0.01)) stable = false;
        });
    }
    eq('  every slot outside the open row is where it ends up', stable, true);
    const one = rows(four3(3), hole, 0, false);
    eq('  the open row is the last run', Array.from(open(one.out, one.pages[0])).sort(), [0, 1, 2]);
    eq('  no cell overlaps the hole', last.out.filter(Boolean).every(function (r) {
        return r.x + r.w <= hole.x || r.x >= hole.x + hole.w || r.y + r.h <= hole.y || r.y >= hole.y + hole.h; }), true);
    const touch = rows(four3(683), { x: 1700, y: 133, w: 200, h: 200 }, 0).out.filter(function (r) { return r && r.y < 20; });
    eq('gallery: a bar whose top is on a row bottom leaves that row whole', touch.some(function (r) { return r.x + r.w > 1700; }), true);
    const y0 = Math.min.apply(null, big.out.filter(function (r) { return r && r.y >= hole.y + hole.h; }).map(function (r) { return r.y; }));
    const row0 = big.out.filter(function (r) { return r && r.y === y0; }).sort(function (a, b) { return a.x - b.x; });
    eq('gallery: a full row starts and ends at the margin', [Math.round(row0[0].x), Math.round(row0[row0.length - 1].x + row0[row0.length - 1].w)], [12, 1908]);
    const nextTo = big.out.filter(function (r) { return r && r.y > hole.y && r.y < hole.y + hole.h && r.x > hole.x; }).sort(function (a, b) { return a.x - b.x; });
    eq('  the picture right of the hole sits one gap from it', Math.round(nextTo[0].x), hole.x + hole.w + 12);
    console.log('  (683 pictures: ' + big.pages.length + ' pages of about ' + (big.pages[0][1] - big.pages[0][0]) + ')');
}
// ---- resizing the clicked picture: snaps to row edges, gap middles and the window's centre lines; Alt (not here) is free.
{
    const cut = function (from, to) { const a = src.indexOf(from), b = src.indexOf(to, a); return src.slice(a, b); };
    const S = new Function('const GAL_GAP = 12, GAL_MIN_H = 120, GAL_FLY_FRAC = 0.2, POS_SNAP_EDGE = 16, POS_SNAP_CENTRE = 40, GAL_STRIP_H = 60, GAL_PIC_MIN_W = 196, GAL_PIC_MIN_H = 130, cfg = { galleryRows: 99 }, galCur = null;' + NL +
        cut('    function posPt(', '    // The window placed by a spec') +
        cut('    function galRowLines(', '    // The strip\'s box') + cut('    // The clicked picture\'s box on the rows', '    // Which row a box\'s top sits on') +
        cut('    // Which row a box\'s top sits on', '    // The strip\'s width for its widest') +
        NL + 'return {galRowLines, galGridBox, galGridRow, galPagedRows, galLines, galEdgeOn, galEdgeAt, galPlace, galBoxSnap};')();
    const r768 = S.galPagedRows(768), r900 = S.galPagedRows(900);
    eq('anchor: paged row lines come from the window height alone', r768, [12, 132, 150, 168, 288, 306, 324, 444, 462, 480, 600, 618, 636, 756]);
    eq('anchor: an edge on the margin is the margin, not the row line under it', S.galEdgeOn(756, S.galLines(768, r768)), { k: 'w', e: 'e', o: 12 });
    const onRow = S.galEdgeOn(618, S.galLines(768, r768));
    eq('anchor: an edge on a low row line counts from the bottom', onRow, { k: 'r', e: 'e', i: 2 });
    eq('anchor: that line in a taller window', S.galEdgeAt(onRow, 900, r900), 753);
    eq('anchor: a line past the rows is gone', S.galEdgeAt({ k: 'r', e: 's', i: 40 }, 900, r900), null);
    const rec = { ey: { t: onRow, b: { k: 'w', e: 'e', o: 12 } }, ex: { r: { k: 'w', e: 'e', o: 12 } } };
    eq('anchor: both y edges on lines set the height, the strip included; narrower than the controls floor it widens, never taller (bars at the sides)', S.galPlace(rec, 0.75, 60, 1400, 900, r900), { x: 1192, y: 698, w: 196, h: 190 });
    eq('anchor: a remembered height is kept in any window; the width is the picture\'s; the bottom stays on the margin, not a row line', S.galPlace(Object.assign({ h: 343 }, rec), 4 / 3, 62, 1100, 950, S.galPagedRows(950)), { x: 713, y: 595, w: 375, h: 343 });
    eq('anchor: both y edges on lines set the height when above the floor', S.galPlace({ ey: { t: { k: 'w', e: 's', o: 12 }, b: { k: 'w', e: 'e', o: 12 } }, ex: { r: { k: 'w', e: 'e', o: 12 } } }, 0.75, 60, 1400, 900, r900).h, 876);
    eq('anchor: a fixed box follows its edge line', S.galPlace({ ex: { l: { k: 'c' } }, y: { m: 's', o: 20 } }, 1, 0, 1000, 800, [], { w: 190, h: 60 }), { x: 500, y: 20, w: 190, h: 60 });
    eq('anchor: nothing on a line falls back to the remembered third and size', S.galPlace({ x: { m: 'e', o: -12 }, y: { m: 'e', o: -12 }, hf: 0.2 }, 1, 60, 1000, 800, []), { x: 792, y: 568, w: 196, h: 220 });     // 160 wide widens to GAL_PIC_MIN_W, same height
    eq('move snap: the right edge goes to the margin', S.galBoxSnap(1205, 300, 180, 100, 1400, 900, r900).x, 1208);
    const L = [{ x: 0, y: 12, w: 160, h: 120 }, { x: 170, y: 12, w: 160, h: 120 }, { x: 0, y: 150, w: 160, h: 120 }, null];
    eq('snap: row lines are tops, bottoms and the gap middle', S.galRowLines(L), [12, 132, 141, 150, 270]);
    const O = { W: 1400, h: 160, pitch: 172, n: 5, cap: 332, sh: 60, over: true, minW: 196 }, BR = { x: { m: 'e', o: -12 }, y: { m: 'e', o: -12 } };
    eq('grid box: a portrait picture is 2 rows by default, bottom-right, the strip inside', S.galGridBox(BR, 0.75, O), { x: 1184, y: 528, w: 204, h: 332, k: 2 });
    eq('grid box: a landscape picture is 1 row by default', S.galGridBox(BR, 1.5, O).k, 1);
    eq('grid box: each shape keeps its own rows', [S.galGridBox(Object.assign({ kp: 1, kl: 2 }, BR), 0.75, O).k, S.galGridBox(Object.assign({ kp: 1, kl: 2 }, BR), 1.5, O).k], [1, 2]);
    eq('grid box: 1 row, the strip over the picture, never narrower than its controls', S.galGridBox(Object.assign({ kp: 1 }, BR), 0.75, O), { x: 1192, y: 700, w: 196, h: 160, k: 1 });
    eq('grid box: grown rows past two full-page rows drop it to 1 row', S.galGridBox(Object.assign({ kp: 2 }, BR), 0.75, Object.assign({}, O, { h: 300, pitch: 312, n: 3 })).k, 1);
    eq('grid box: grown rows under the cap keep 2', S.galGridBox(Object.assign({ kp: 2 }, BR), 0.75, Object.assign({}, O, { h: 165, pitch: 167 })).k, 2);
    eq('grid box: a remembered row from the top', S.galGridBox({ kl: 1, gy: { e: 's', i: 1 }, x: { m: 's', o: 12 } }, 1, O).y, 184);
    eq('grid box: a one-row window holds 1 row', S.galGridBox({ kl: 2, x: { m: 's', o: 12 } }, 1, Object.assign({}, O, { n: 1 })).k, 1);
    eq('grid row: a box at the bottom counts from the bottom', S.galGridRow(528, 2, { n: 5, pitch: 172 }), { e: 'e', i: 0 });
    eq('grid row: the second row counts from the top', S.galGridRow(190, 1, { n: 5, pitch: 172 }), { e: 's', i: 1 });
}
// ---- mark corners: clear of the page's badges, beside each other when one corner is left (nsfw.xxx card, measured).
{
    const a = src.indexOf('    const GAL_TICK_ORDER'), b = src.indexOf('    // The page\'s own elements over the picture');
    const M = new Function(src.slice(a, b) + NL + 'return {galCorners, GAL_TICK_ORDER, GAL_SAVED_ORDER, GAL_HINT_ORDER};')();
    const R = function (l, t, w, h) { return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h }; };
    const ir = R(12, 175, 448, 233), badge = R(384, 185, 65, 32), info = R(12, 338, 448, 70);
    const tick = { w: 24, h: 24, order: M.GAL_TICK_ORDER }, disc = { w: 22, h: 22, order: M.GAL_SAVED_ORDER };
    const one = M.galCorners(ir, [badge, info], [tick])[0];
    eq('marks: a tick avoids the count badge and the name bar', [one.left, one.top], [16, 179]);
    eq('marks: no badges, the tick goes top-right', M.galCorners(ir, [], [tick])[0].left, 432);
    const two = M.galCorners(ir, [badge, info], [disc, tick]);
    eq('marks: the saved disc takes top-left', [two[0].left, two[0].top], [16, 179]);
    eq('marks: the tick sits beside it, not on the badge', [two[1].left, two[1].top], [42, 179]);
    const wide = M.galCorners(R(0, 0, 100, 100), [], [{ w: 300, h: 22, order: M.GAL_HINT_ORDER }], 6)[0];
    eq('marks: a chip wider than the card stays top-left', [wide.left, wide.top], [6, 6]);
    const chip = M.galCorners(ir, [badge, info], [{ w: 30, h: 22, order: M.GAL_HINT_ORDER }], 6, two)[0];
    eq('marks: the chip sits beside the disc and tick', [chip.left, chip.top], [72, 179]);
    const door = M.galCorners(ir, [badge, info], [{ w: 22, h: 22, order: M.GAL_HINT_ORDER },
        { w: 24, h: 24, order: M.GAL_TICK_ORDER, rel: { i: 0, side: 'right' } }, { w: 22, h: 22, order: M.GAL_SAVED_ORDER, rel: { i: 0, side: 'below' } }]);
    eq('marks: a door\'s chip takes top-left', [door[0].left, door[0].top], [16, 179]);
    eq('marks: the tick sits right of the chip', [door[1].left, door[1].top], [42, 179]);
    eq('marks: the saved disc sits below the chip', [door[2].left, door[2].top], [16, 205]);
    const low = M.galCorners(R(0, 0, 100, 40), [], [{ w: 22, h: 22, order: M.GAL_HINT_ORDER },
        { w: 22, h: 22, order: M.GAL_SAVED_ORDER, rel: { i: 0, side: 'below' } }]);
    eq('marks: no room below the chip, the disc takes a free corner', [low[1].left, low[1].top], [74, 14]);
}
// The slideshow's line-speed model: per format, a fixed cost per file plus a cost per megapixel.
{
    const a = src.indexOf('    function spFmt(url)');
    const b = src.indexOf('    function spLoad()');
    if (a < 0 || b < 0) { console.error('spFmt/spLoad markers not found'); process.exit(1); }
    const S = new Function(src.slice(a, b) + '\nreturn {spFmt, spAdd, spPredict};')();
    eq('speed: format from the extension', [S.spFmt('https://x/a.JPEG?w=1'), S.spFmt('/b.webp'), S.spFmt('/c'), S.spFmt('blob:https://x/1.png')], ['jpg', 'webp', 'other', 'other']);
    eq('speed: unlearned under 3 samples', S.spPredict(S.spAdd(null, 1, 100, 300), 1), -1);
    let s = null;
    for (let i = 0; i < 40; i++) { const x = 0.5 + (i % 8) * 0.5; s = S.spAdd(s, x, 200 + 300 * x, 300); }
    eq('speed: 200 ms a file + 300 ms a megapixel is recovered', Math.round(S.spPredict(s, 4)), 1400);
    let o = null;
    for (let i = 0; i < 10; i++) o = S.spAdd(o, 2, 600, 300);
    eq('speed: one size only falls back to ms per megapixel', Math.round(S.spPredict(o, 3)), 900);
    let d = null;
    for (let i = 0; i < 600; i++) d = S.spAdd(d, 1, i < 300 ? 100 : 1000, 50);
    eq('speed: old samples fade (n = 50)', S.spPredict(d, 1) > 990, true);
}
// The widget's pages: screens of whole pictures, and whether the page row is worth showing.
{
    const a = src.indexOf('    // Pure: entries {y, h} in reading order');
    const b = src.indexOf('    // The browse\'s list cut into pages');
    if (a < 0 || b < 0) { console.error('pageSplit markers not found'); process.exit(1); }
    const P = new Function('const TW_PAGE_TOP = 8, TW_WALL_PAGES = 3, TW_WALL_COVER = 0.5, TW_WALL_GAP = 80;' + src.slice(a, b) +
        '\nreturn {pageSplit, pageOfIndex, pagesWorth};')();
    const pw = function (list) { return P.pagesWorth({ list: list, starts: P.pageSplit(list, 1000) }, 1600, 1000); };
    const col = [0, 900, 1800, 2700].map(function (y) { return { x: 200, y: y, w: 1200, h: 700 }; });
    eq('pages: a column of big pictures is a page each', P.pageSplit(col, 1000), [0, 1, 2, 3]);
    eq('pages: a column of big pictures (a forum post) is not a wall', pw(col), false);
    const grid = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) grid.push({ x: 20 + c * 395, y: 100 + r * 260, w: 380, h: 240 });
    const gs = P.pageSplit(grid, 1000);
    eq('pages: a grid of 4 across, 3 rows a screen', gs, [0, 12, 24]);
    eq('pages: the grid is a wall worth a row', pw(grid), true);
    eq('pages: two screens of grid are too few', pw(grid.slice(0, 24)), false);
    const sparse = grid.map(function (r, i) { return { x: r.x, y: 100 + Math.floor(i / 4) * 560, w: 380, h: 240 }; });
    eq('pages: text bands between the rows (300 px) break the wall', pw(sparse), false);
    const small = grid.map(function (r) { return { x: r.x, y: r.y, w: 120, h: 240 }; });
    eq('pages: pictures filling under half the screen are not a wall (Wikipedia)', pw(small), false);
    eq('pages: a picture cut by the screen\'s bottom starts the next page', P.pageSplit([{ y: 0, h: 500 }, { y: 600, h: 500 }], 1000), [0, 1]);
    eq('pages: page of index', [P.pageOfIndex(gs, 0), P.pageOfIndex(gs, 13), P.pageOfIndex(gs, 35)], [0, 1, 2]);
    eq('pages: a single page is never worth a row', pw(grid.slice(0, 8)), false);
}
{   // nsfw.xxx multi-picture post: thumbnails[i] pairs with urls[i]; the file names share nothing
    const s = src.indexOf('    // Every list of 2+ picture URLs'), e = src.indexOf('    // The same-origin page this picture links to');
    const L = new Function('looksLikeImage', 'sameStem', src.slice(s, e) + '\nreturn {pageUrlLists, pairedUrl};')(looksLikeImage, sameStem);
    const B = 'https:' + '\\u002F\\u002Fcdn31.nsfw.xxx\\u002Fgallery\\u002F';
    const text = 'post:{data:{urls:["' + B + 'AAA1.jpg","' + B + 'BBB2.jpg","' + B + 'CCC3.jpg"],thumbnails:["' + B + '300' + '\\u002F' + 'xx1.jpg","' + B + '300' + '\\u002F' + 'yy2.jpg","' + B + '300' + '\\u002F' + 'zz3.jpg"]}},related:{urls:["' + B + 'R1.jpg","' + B + 'R2.jpg","' + B + 'R3.jpg"]}';
    const page = { lists: L.pageUrlLists(text, 'https://nsfw.xxx/post/1') };
    eq('paired lists: three lists read from script data', page.lists.length, 3);
    eq('paired lists: the 2nd thumbnail (480 copy) pairs with the 2nd original', L.pairedUrl(page, 'https://cdn31.nsfw.xxx/gallery/480/yy2.jpg'), 'https://cdn31.nsfw.xxx/gallery/BBB2.jpg');
    eq('paired lists: a picture in no list pairs with nothing', L.pairedUrl(page, 'https://cdn31.nsfw.xxx/gallery/480/qq.jpg'), '');
}
{   // a second top-level function of one name silently replaces the first (v0.365.0's galKept broke kept gallery lists)
    const seen = {}, dup = [];
    for (const m of src.matchAll(/^    (?:async )?function (\w+)\(/gm)) { if (seen[m[1]]) dup.push(m[1]); seen[m[1]] = 1; }
    eq('no two top-level functions share a name', dup, []);
}
// Loading ahead (GALLERY.md "Loading ahead"): the gallery ramp and the gate's order.
{
    const aS = src.indexOf('    // Galleries kept loaded ahead'), aE = src.indexOf('    // Endless: the next galleries');
    const ahAheadN = new Function(src.slice(aS, aE) + '\nreturn ahAheadN;')();
    eq('ahead: just opened = 2', ahAheadN(0, 0), 2);
    eq('ahead: paging forward in the first = 5', ahAheadN(0, 1), 5);
    eq('ahead: second gallery = 5', ahAheadN(1, 0), 5);
    eq('ahead: third on stays 5 (user: never more)', [ahAheadN(2, 0), ahAheadN(7, 3)], [5, 5]);
    const pS = src.indexOf('    function ahPri'), pE = src.indexOf('    // A start slot');
    const ahPri = new Function(src.slice(pS, pE) + '\nreturn ahPri;')();
    eq('gate: open gallery before counts before the main page', [ahPri('gal'), ahPri('galo'), ahPri('galn'), ahPri('count'), ahPri('main')], [0, 0, 0.5, 1, 2]);
    eq('gate: L13 (grow) ranks after every gallery line, in every moment', ['', 'open', 'fwd', 'slide'].map(function (m) { return ahPri('grow', m) > Math.max(ahPri('galn', m), ahPri('gal', m), ahPri('galo', m)); }), [true, true, true, true]);
    const gS = src.indexOf('    function ahGate'), gE = src.indexOf('    // A start slot');
    const ctx = { ahG: null, galCur: null }, testPlQueue = [], testPlL1 = { live: 0, at: 0 };
    const mkGate = new Function('document', 'performance', 'setTimeout', 'clearTimeout', 'ctx', 'tour', 'galLook', 'galShownAt', 'AH_THUMB_STALL_MS', 'galEarlyLeft', 'plQueue', 'plL1', 'galCnt', 'AH_PV_HOLD_MS',
        'var ahG, galCur, galPvWait, hoverHold = null; function hoverResumeCheck() {} function sync() { ahG = ctx.ahG; galCur = ctx.galCur; galPvWait = ctx.galPvWait; }\n' + src.slice(gS, gE).replace('const m = ahMoment()', 'sync(); const m = ahMoment()') + '\nreturn ahGate;');
    const ahGate = mkGate({ visibilityState: 'visible' }, { now: function () { return 1e9; } }, function () {}, function () {}, ctx, null, null, function () { return -1; }, 3000, new Map(), testPlQueue, testPlL1, 0, 8000);
    const gt = ahGate([0, 0], 1), order = [];
    ['gal', 'gal', 'gal', 'galo', 'galo', 'main', 'gal'].forEach(function (t) { gt.wait.push({ tag: t, resolve: function (free) { order.push(t); free(); } }); });
    gt.pump();
    eq('gate: equal priority takes turns, main last (v0.399.0)', order, ['gal', 'galo', 'gal', 'galo', 'gal', 'gal', 'main']);
    const gs = ahGate([0, 0], 1), got = [], old = { stop: true }, cur = {};
    [['galo', old], ['galo', old], ['galn', null], ['galo', cur]].forEach(function (w) { gs.wait.push({ tag: w[0], tok: w[1], resolve: function (free) { got.push(free ? w[0] + (w[1] === cur ? '+' : '') : 'dropped'); if (free) free(); } }); });
    gs.pump();
    eq('gate: a stopped run\'s waiters leave the line; the open gallery before the next one (v0.414.0)', got, ['dropped', 'dropped', 'galo+', 'galn']);
    // PRELOAD.md M6-M9 (v0.438.0): the moment's order, counts paused in a gallery, the thumbnails hold the rest.
    const run = function (m, cur, tags) {
        ctx.ahG = { m: m }; ctx.galCur = cur;
        const g = ahGate([0, 0], 1), seen = [];
        tags.forEach(function (t) { g.wait.push({ tag: t, resolve: function (free) { seen.push(t); if (free) free(); } }); });
        g.pump();
        return { g: g, seen: seen };
    };
    const all5 = ['count', 'galn', 'galo', 'gal', 'galp', 'galh'];
    eq('gate M7/M9: L22, L23, L17, L14, L18; counts paused', run('fwd', { inflight: 0 }, all5).seen, ['galh', 'galp', 'gal', 'galo', 'galn']);
    eq('gate M6: this gallery (L14) before the next ones (L17)', run('open', { inflight: 0 }, all5).seen, ['galh', 'galp', 'galo', 'gal', 'galn']);
    eq('gate M7: L17\'s next gallery p1 (gal1) before L23 (v0.464.0)', run('fwd', { inflight: 0 }, ['gal', 'galp', 'gal1', 'galh']).seen, ['galh', 'gal1', 'galp', 'gal']);
    eq('gate M6 click-open: gal1 keeps L17\'s place', run('open', { inflight: 0 }, ['gal1', 'galo', 'galp']).seen, ['galp', 'galo', 'gal1']);
    const swRun = function (tags) { ctx.ahG = { m: 'open', sw: true }; ctx.galCur = { inflight: 0 }; const g = ahGate([0, 0], 1), seen = []; tags.forEach(function (t) { g.wait.push({ tag: t, resolve: function (free) { seen.push(t); if (free) free(); } }); }); g.pump(); return seen; };
    eq('gate M11 Endless arrival: gal1 before L23 and L14', swRun(['galo', 'galp', 'gal1', 'gal']), ['gal1', 'galp', 'galo', 'gal']);
    const held = run('fwd', { inflight: 4, thumbAt: 1e9 }, all5);
    eq('gate: thumbnails arriving hold all but L22', held.seen, ['galh']);
    held.g.wait.length && (ctx.galCur.inflight = 0, held.g.pump());
    eq('gate: thumbnails in, the rest goes in order', held.seen, ['galh', 'galp', 'gal', 'galo', 'galn']);
    eq('gate: a thumbnail stalled past AH_THUMB_STALL_MS stops holding', run('fwd', { inflight: 4, thumbAt: 1e9 - 5000 }, ['galo', 'galh']).seen, ['galh', 'galo']);
    ctx.galPvWait = { at: 1e9 - 1000 };
    eq('gate M8 line 1: a rested hover\'s own original holds every line (v0.443.0)', run('fwd', { inflight: 0 }, all5).seen, []);
    ctx.galPvWait = { at: 1e9 - 9000 };
    eq('gate: the hover hold lets go after AH_PV_HOLD_MS', run('fwd', { inflight: 0 }, ['galo', 'galh']).seen, ['galh', 'galo']);
    ctx.galPvWait = null;
    const walkRun = function (m) { const r = run(m, { inflight: 0 }, []); ctx.ahG.walk = 1; ['galo', 'gal'].forEach(function (t) { r.g.wait.push({ tag: t, resolve: function (free) { r.seen.push(t); if (free) free(); } }); }); r.g.pump(); return r.seen; };
    eq('gate M7: L14 waits for the L17 walk', walkRun('fwd'), ['gal']);
    eq('gate M6: L14 does not wait for the walk', walkRun('open'), ['galo', 'gal']);
    testPlQueue.push({ l1: true }); testPlL1.at = 1e9;
    const l1 = run('', null, ['main', 'count', 'next']);
    eq('gate M1: counts, rounds and the next page wait for L1', l1.seen, []);
    testPlQueue.length = 0; l1.g.pump();
    eq('gate M1: L1 done, counts then the rest', l1.seen, ['count', 'main', 'next']);
    eq('gate: no gallery on screen, counts go again', run('', null, ['main', 'count']).seen, ['count', 'main']);
    ctx.ahG = null; ctx.galCur = null;
}
// ---- the open gallery's thumbnail ramp: 1 page ahead on page 1, GAL_AHEAD_ON once the user steps on, then the page's number.
const srcLf = src.split(String.fromCharCode(13)).join('');     // the checkout may be CRLF
{
    const at = srcLf.indexOf('    function galAhead(at)'), k = srcLf.indexOf('const GAL_AHEAD_ON');
    const body = srcLf.slice(at, srcLf.indexOf('\n    }\n', at) + 7), c = srcLf.slice(k, srcLf.indexOf(';', k) + 1);
    const ga = new Function(c + NL + body + NL + 'return galAhead;')();
    eq('gallery ramp: page 1 keeps 1 page ahead', ga(1), 1);
    eq('gallery ramp: after a forward step, 5 ahead', [2, 3, 4, 5].map(ga), [5, 5, 5, 5]);
    eq('gallery ramp: page 6 on, as many as its number', [6, 9].map(ga), [6, 9]);
}
// ---- arrival check: what a pressed link was taken for against the page it opened.
{
    const at = srcLf.indexOf('    function arrivalFix(');
    const af = new Function(srcLf.slice(at, srcLf.indexOf('\n    }\n', at) + 7) + NL + 'return arrivalFix;')();
    eq('arrival: an unrecognised gallery link teaches a door', af('none', 'gallery'), 'learn door');
    eq('arrival: an unrecognised results link teaches a door', af('none', 'results'), 'learn door');
    eq('arrival: a previewed photo link that is a photo page agrees', af('none', 'leaf'), null);
    eq('arrival: a gallery link that opens a photo page drops the door', af('gallery', 'leaf'), 'drop door');
    eq('arrival: a results verdict that opens a photo page drops the door', af('results', 'leaf'), 'drop door');
    eq('arrival: a gallery that is a results page unkeeps it', af('gallery', 'results'), 'unkeep gallery');
    eq('arrival: a results verdict that is a gallery keeps it', af('results', 'gallery'), 'keep gallery');
    eq('arrival: agreement and unknown change nothing', [af('gallery', 'gallery'), af('results', 'results'), af('none', null)], [null, null, null]);
}
// ---- stored ticks: when a link's may be dropped (v0.587.0).
{
    const at = srcLf.indexOf('    function tickDrop(');
    const td = new Function(srcLf.slice(at, srcLf.indexOf('\n    }\n', at) + 7) + NL + 'return tickDrop;')();
    eq('ticks: the live page is results or a video page: dropped', [td('results', '', true, false), td('video', '', true, false)], [true, true]);
    eq('ticks: the live page is a gallery or unknown: kept', [td('gallery', '', true, false), td(null, '', true, false)], [false, false]);
    eq('ticks: read from afar, its own read and its area must agree', [td('results', 'results', false, false), td('results', 'gallery', false, false), td(undefined, 'results', false, false)], [true, false, false]);
    eq('ticks: a link pictures were saved from is never dropped', [td('results', '', true, true), td('results', 'results', false, true)], [false, false]);
}
// ---- the memory keep: distance from the user, and the horizon a run stops at (v0.420.0).
{
    const fn = function (name) { const at = srcLf.indexOf('    function ' + name + '('); return srcLf.slice(at, srcLf.indexOf('\n    }\n', at) + 7); };
    const k = srcLf.indexOf('const KEEP_BEHIND_W'), c = srcLf.slice(k, srcLf.indexOf(';', k) + 1);
    const kd = new Function(c + NL + fn('keepDist') + NL + 'return keepDist;')();
    eq('keep: ahead counts its distance, behind twice, the user\'s own 0', [kd(15, 10), kd(5, 10), kd(10, 10)], [5, 10, 0]);
    eq('keep: not in the queue (or no gallery) is farthest', [kd(null, 10), kd(3, null)], [Infinity, Infinity]);
    const MB = 1048576;
    // kept: {thumb: [lin, MB]}; the user at 10, cap 40 MB
    const room = function (kept, lin) {
        const at = new Map(), list = [];
        let b = 0;
        Object.keys(kept).forEach(function (t) { if (kept[t][0] != null) at.set(t, kept[t][0]); list.push({ b: kept[t][1] * MB, d: kd(kept[t][0], 10) }); b += kept[t][1] * MB; });
        at.set('new', lin);
        const r = new Function('keepPlaces', 'keepGal', 'keepCaps', 'KEEP_EST_BYTES', c + NL + fn('keepDist') + NL + fn('keepRoomFor') + NL + 'return keepRoomFor;')(
            function () { return { at: at, now: 10 }; }, function () { return { list: list, bytes: b }; }, function () { return { gal: 40 * MB }; }, 4 * MB);
        return r({ thumb: 'new' });
    };
    eq('keep: room while under the cap', room({ a: [11, 10], b: [12, 10] }, 13), true);
    eq('keep: full of nearer pictures = the horizon', room({ a: [11, 10], b: [12, 10], c: [13, 10], d: [14, 10] }, 15), false);
    eq('keep: full, but a farther one ahead can go', room({ a: [11, 10], b: [12, 10], c: [13, 10], d: [20, 10] }, 14), true);
    eq('keep: full, but one 3 behind (counts 6) makes way for 5 ahead', room({ a: [11, 10], b: [12, 10], c: [13, 10], d: [7, 10] }, 15), true);
    eq('keep: full, one 2 behind (counts 4) does not make way for 5 ahead', room({ a: [11, 10], b: [12, 10], c: [13, 10], d: [8, 10] }, 15), false);
    eq('keep: another gallery\'s pictures always make way', room({ a: [11, 10], b: [12, 10], c: [13, 10], x: [null, 10] }, 30), true);
    // the whole open gallery stays (v0.593.0): places 100-299 are open, the user at 250, 40 a page
    const past = new Function('keepPlaces', 'const KEEP_BACK_PAGES = 2;' + NL + fn('keepPastBehind') + NL + 'return keepPastBehind;')();
    const PL = { at: new Map([['first', 100], ['near', 60], ['far', 20]]), now: 250, per: 40, lo: 100 };
    eq('keep: the open gallery\'s own first picture is never past the keep', past({ thumb: 'first' }, PL), false);
    eq('keep: a gallery behind the open one is dropped past 2 pages', [past({ thumb: 'near' }, Object.assign({}, PL, { now: 110 })), past({ thumb: 'far' }, PL)], [false, true]);
}
// ---- a slow picture's stand-in thumbnail must not make the full size stale (v0.593.0): commitSwap bumps swapSeq
{
    const at = srcLf.indexOf('    function swapViewer('), body = srcLf.slice(at, srcLf.indexOf('\n    }\n', at));
    eq('swap: the slow thumbnail takes the new swapSeq along', /commitSwap\(r\); seq = swapSeq;/.test(body), true);
}
// ---- gifFrameEnd(): L24's cut after a GIF's first frame (a ranged read, then the trailer)
{
    const srcN = src.replace(/\r\n/g, '\n'), at = srcN.indexOf('    function gifFrameEnd(');
    const gifFrameEnd = new Function(srcN.slice(at, srcN.indexOf('\n    }\n', at) + 7) + '\nreturn gifFrameEnd;')();
    const hdr = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 2, 0, 2, 0, 0x80, 0, 0].concat([0, 0, 0, 255, 255, 255]);     // 2x2, 2-colour global table
    const gce = [0x21, 0xF9, 4, 0, 10, 0, 0, 0];
    const img = [0x2C, 0, 0, 0, 0, 2, 0, 2, 0, 0, 2, 2, 0x44, 0x01, 0];
    const two = hdr.concat([0x21, 0xFF, 11], Array.from('NETSCAPE2.0').map(function (c) { return c.charCodeAt(0); }), [3, 1, 0, 0, 0], gce, img, gce, img, [0x3B]);
    const end1 = hdr.length + 3 + 11 + 5 + gce.length + img.length;
    eq('gif: the first frame ends after its image data', gifFrameEnd(new Uint8Array(two)), end1);
    eq('gif: a read that stops inside frame 1 asks for more', gifFrameEnd(new Uint8Array(two.slice(0, end1 - 2))), -1);
    eq('gif: not a GIF', gifFrameEnd(new Uint8Array([0xFF, 0xD8, 0xFF, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), -2);
    eq('gif: one frame then the trailer', gifFrameEnd(new Uint8Array(hdr.concat(img, [0x3B]))), hdr.length + img.length);
}
// ---- cheap count (L13 split): stated labels, pager links, verdicts; learned through the shared area rules
{
    const srcN = src.replace(/\r\n/g, '\n'), a = srcN.indexOf('    const COUNT_AFTER'), b = srcN.indexOf('    // ---- cheap count: the page');
    const cc = new Function('URL', srcN.slice(a, b) + '\nreturn {countStated, countBadge, pagerNum, pagerRange, countVerdict};')(URL);
    eq('count: "240 photos"', cc.countStated('240 photos'), 240);
    eq('count: "Pictures: 1,234"', cc.countStated('Pictures: 1,234'), 1234);
    eq('count: "(36 pics)" in a title', cc.countStated('Kate on the beach (36 pics) - Site'), 36);
    eq('count: "Photos (12)"', cc.countStated('Photos (12)'), 12);
    eq('count: views are not pictures', cc.countStated('1,234 views'), null);
    eq('count: prose is not a label', cc.countStated('This gallery has 240 photos that were taken on a long trip along the coast last year'), null);
    eq('count: zero is nothing', cc.countStated('0 photos'), null);
    eq('badge: eporner "48"', cc.countBadge('48'), 48);
    eq('badge: an icon then a number', cc.countBadge('📷 189'), 189);
    eq('badge: "24 photos"', cc.countBadge('24 photos'), 24);
    eq('badge: "1,234"', cc.countBadge('1,234'), 1234);
    eq('badge: a duration is not a count', cc.countBadge('16:16'), null);
    eq('badge: a rating is not a count', cc.countBadge('96%'), null);
    eq('badge: a title is not a badge', cc.countBadge('Top 10 beaches'), null);
    eq('badge: "720p" is a resolution, not a count', cc.countBadge('720p'), null);
    const G = 'https://e.com/gallery/kate-36/';
    eq('pager: ?page=4', cc.pagerNum(G, '/gallery/kate-36/?page=4'), 4);
    eq('pager: /gallery/x/3', cc.pagerNum(G, 'https://e.com/gallery/kate-36/3/'), 3);
    eq('pager: /page/5', cc.pagerNum(G, '/gallery/kate-36/page/5'), 5);
    eq('pager: another gallery is not this pager', cc.pagerNum(G, '/gallery/other-9/?page=4'), null);
    eq('pager: page 1 says nothing', cc.pagerNum(G, '?page=1'), null);
    eq('pager: another site', cc.pagerNum(G, 'https://x.com/gallery/kate-36/?page=4'), null);
    eq('pager: last page 4 at 30 a page', cc.pagerRange(4, 30), { lo: 91, hi: 120 });
    eq('verdict: stated agrees', cc.countVerdict({ k: 'stated', n: 36 }, 36), true);
    eq('verdict: stated off by one disagrees', cc.countVerdict({ k: 'stated', n: 36 }, 35), false);
    eq('verdict: pager range holds it', cc.countVerdict({ k: 'pager', lo: 91, hi: 120 }, 100), true);
    eq('verdict: pager range misses', cc.countVerdict({ k: 'pager', lo: 91, hi: 120 }, 60), false);
    const CH = 'span>div.info>div.head>div.wrap';
    let e = null;
    ['a', 'b', 'c'].forEach(function (x) { e = vd.areaLearn(e && e.entry, CH, '/gallery/' + x, 9, 'https://e.com/gallery/' + x); });
    eq('count area: three galleries agreeing in one place make a rule', e.change, 'learned');
    eq('count area: the rule covers a new gallery there', !!vd.vdRuleFor(e.entry, CH, '/gallery/d'), true);
    let s = e;
    for (let i = 0; i < vd.VDELAY_FORGET; i++) s = vd.vdForget(s.entry, CH, '/gallery/d');
    eq('count area: three disagreements in a row drop it', s.change, 'forgot the site');
    eq('count area: a disagreement that lost pictures drops it at once', vd.areaDrop(e.entry, CH, '/gallery/d').change, 'forgot the site');
}
{   // hover patterns (v0.464.0): places previewed in half the last 20 galleries load first.
    const hS = src.indexOf('    const HP_KEY'), hE = src.indexOf('    // A key in words');
    const hp = new Function('GM_getValue', src.slice(hS, hE) + '\nreturn { hpPick: hpPick, hpResolve: hpResolve, hpPage: hpPage };')(function () { return ''; });
    const V = function (n, h, k) { return { n: n, h: h, k: k || [] }; };
    const pick = function (vs, n, whole) { return hp.hpResolve(hp.hpPick(vs), n, whole, 0, 0, null); };
    eq('pattern: under 5 galleries, nothing', pick([V(30, [0]), V(30, [0]), V(30, [0]), V(30, [0])], 40, true), []);
    eq('pattern: first and last in every gallery', pick([V(30, [0, 29]), V(50, [0, 49]), V(12, [0, 11]), V(40, [0, 39]), V(20, [0, 19])], 60, true), [0, 59]);
    eq('pattern: last unknown while the list is not whole', pick([V(30, [0, 29]), V(50, [0, 49]), V(12, [0, 11]), V(40, [0, 39]), V(20, [0, 19])], 60, false), [0]);
    eq('pattern: 5th in 3 of 5 counts, 20th from the start does not', pick([V(30, [4, 20]), V(50, [4]), V(60, [4, 25]), V(40, [8]), V(70, [2])], 80, true), [4]);
    eq('pattern: the middle, whatever the length', pick([V(31, [15]), V(51, [25]), V(41, [20]), V(61, [30]), V(21, [10])], 101, true), [50]);
    eq('pattern: no-hover visits are left out', pick([V(30, []), V(30, []), V(30, [1]), V(30, [1]), V(30, [1]), V(30, [1]), V(30, [1])], 40, true), [1]);
    const many = []; for (let i = 0; i < 30; i++) many.push(V(30, i < 10 ? [3] : [6]));
    eq('pattern: only the last 20 galleries count', pick(many, 40, true), [6]);
    // a page of 3 rows: 4, 4, 2 cells (indices 10-19), laid out left to right
    const L = []; [[10, 0, 0], [11, 1, 0], [12, 2, 0], [13, 3, 0], [14, 0, 1], [15, 1, 1], [16, 2, 1], [17, 3, 1], [18, 0, 2], [19, 1, 2]].forEach(function (c) { L[c[0]] = { x: c[1] * 100, y: c[2] * 100 }; });
    eq('page keys: row 2 col 1, end of row 2', hp.hpPage(17, 10, 20, L), ['p7', 'q2', 'rc1.3', 're1']);
    eq('page keys: last cell is last on page, end of last row', hp.hpPage(19, 10, 20, L), ['p9', 'q0', 'rc2.1', 're2', 'lr1']);
    const ends = [V(80, [3, 13], ['re0', 're1']), V(90, [5], ['re0']), V(70, [7], ['re0', 'p3']), V(60, [2], ['re0']), V(50, [9], ['re0'])];
    eq('pattern: the end of the first row on the page on screen', hp.hpResolve(hp.hpPick(ends), 100, true, 10, 20, L), [13]);
    const asp = [0.7, 0.7, 1.5, 0.7, 1, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.4, 0.7, 2.2, 0.7, 0.5, 0.7, 0.7, 0.7];
    eq('shape keys: the gallery\'s first landscape', hp.hpPage(2, 10, 20, null, asp), ['fL']);
    eq('shape keys: first landscape on the page', hp.hpPage(12, 10, 20, null, asp), ['gL', 'p2', 'q7']);
    eq('shape keys: widest and tallest on the page', [hp.hpPage(14, 10, 20, null, asp), hp.hpPage(16, 10, 20, null, asp)], [['wide', 'p4', 'q5'], ['tall', 'p6', 'q3']]);
    const firstWide = [V(40, [6], ['gL']), V(40, [3], ['gL']), V(40, [9], ['gL']), V(40, [1], ['gL']), V(40, [8], ['gL'])];
    eq('pattern: the first landscape on each page, found on this page', hp.hpResolve(hp.hpPick(firstWide), 20, true, 10, 20, null, asp), [12]);
    const busy = []; for (let i = 0; i < 6; i++) busy.push(V(20, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]));
    eq('pattern: a visit that previews half the gallery proves nothing', pick(busy, 20, true), []);
    const gS = src.indexOf('    function hpWords'), gE = src.indexOf('    // A gallery preview (not a browse step)');
    const hpWords = new Function(src.slice(gS, gE) + '\nreturn hpWords;')();
    eq('pattern words', ['s0', 'e0', 'e2', 'q0', 'rc1.3', 're0', 'gL', 'mid'].map(hpWords), ['the 1st', 'the last', 'the 3rd from the end', 'the last on each page', 'row 2, column 4 of each page', 'the end of row 1', 'the first landscape one on each page', 'the middle one']);
}
{   // anonymised export (v0.464.0): names replaced as the file is written, one numbering across it.
    const aS = src.indexOf('    function dataAnon'), aE = src.indexOf('    // Every log in one file');
    const dataAnon = new Function(src.slice(aS, aE) + '\nreturn dataAnon;')();
    const ctx = {};
    eq('anon: titles, files, addresses', dataAnon('gallery 3 “Some Title” — pic-01_big.jpg from https://www.site.com/gallery/x?y=1', 'uthf', ctx), 'gallery 3 “title 1” — file 1.jpg from site1/…');
    eq('anon: same host, same number across logs; www dropped', dataAnon('  site.com: 2 / 1  cdn2.other.xxx', 'h', ctx), '  site1: 2 / 1  site2');
    eq('anon: a DOM chain and a version are not hosts', dataAnon('img.to-photo>a.gallery-photo>div  v0.464.0  docs/PREDICT.md', 'h', ctx), 'img.to-photo>a.gallery-photo>div  v0.464.0  docs/PREDICT.md');
    eq('anon: an unquoted read line', dataAnon('ok  read The Name 5 → a gallery', 't', ctx), 'ok  read “title 2” → a gallery');
    eq('anon: rule names survive a hosts-only pass', dataAnon('“booru thumbnail” on cdn.nsfw.xxx', 'h', ctx), '“booru thumbnail” on site3');
}

// ---- the storage gate (privacy mode, off sites, record kinds) and Forget recent. docs/PRIVACY.md.
{
    const gStart = src.indexOf('    // ---- the one door to storage');
    const gEnd = src.indexOf('    const RETIRED = [');
    if (gStart < 0 || gEnd < 0) { console.error('storage gate markers not found'); process.exit(1); }
    const mk = function (opts) {
        const disk = new Map(Object.entries(opts.disk || {}));
        const cfg = Object.assign({ galleryTicks: true, learnSites: true }, opts.cfg || {});
        const api = new Function('GM_getValue', 'GM_setValue', 'GM_deleteValue', 'GM_listValues', 'GM_addValueChangeListener',
            'GM_info', 'siteEnabled', 'cfg', 'KEY', 'DEFAULTS',
            src.slice(gStart, gEnd) + '\nreturn { hzGet, hzSet, hzDel, privSet, privacyOn, recording, forgetSince, storeHeld };')(
            function (k, d) { return disk.has(k) ? disk.get(k) : d; },
            function (k, v) { disk.set(k, v); },
            function (k) { disk.delete(k); },
            function () { return Array.from(disk.keys()); },
            undefined, { isIncognito: !!opts.incognito },
            function () { return opts.site !== false; }, cfg, 'hoverZoomSettings', { doorAreas: {} });
        return { api: api, disk: disk, cfg: cfg };
    };
    let t = mk({});
    t.api.hzSet('hoverZoomGallerySeen', '["a"]');
    eq('gate: recording, a mark list reaches the disk', t.disk.get('hoverZoomGallerySeen'), '["a"]');
    t.api.privSet(Date.now() + 60000);
    t.api.hzSet('hoverZoomGallerySeen', '["a","b"]');
    eq('gate: privacy mode keeps a write in the page', t.disk.get('hoverZoomGallerySeen'), '["a"]');
    eq('gate: ... and the page reads its own copy', t.api.hzGet('hoverZoomGallerySeen', ''), '["a","b"]');
    t.api.hzSet('hoverZoomReqLog', '');
    eq('gate: a clear still reaches the disk', t.disk.get('hoverZoomReqLog'), '');
    t.api.privSet(0);
    eq('gate: a page that saw privacy mode keeps nothing until reloaded', t.api.recording(''), false);
    t.api.hzSet('hzDlJob:1', '{}');
    eq('gate: the download queue always reaches the disk', t.disk.get('hzDlJob:1'), '{}');
    t = mk({ incognito: true });
    eq('gate: a private window records nothing', t.api.recording(''), false);
    t = mk({ site: false });
    t.api.hzSet('hoverZoomGalleryVisited', '["x"]');
    eq('gate: a site Hover Zoom is off on records nothing', t.disk.has('hoverZoomGalleryVisited'), false);
    t = mk({ cfg: { learnSites: false } });
    t.api.hzSet('hoverZoomHoverPattern', '{"a.com":1}');
    t.api.hzSet('hoverZoomGallerySeen', '["a"]');
    eq('gate: learning off keeps learned stores in the page', t.disk.has('hoverZoomHoverPattern'), false);
    eq('gate: ... but marks still record', t.disk.get('hoverZoomGallerySeen'), '["a"]');
    t = mk({ cfg: { galleryTicks: false } });
    t.api.hzSet('hoverZoomGallerySeen', '["a"]');
    eq('gate: marks off keeps the seen list in the page', t.disk.has('hoverZoomGallerySeen'), false);
    // Forget recent: a list cut back to its last entry before; a plain value put back; an untouched store left alone.
    t = mk({ disk: { hoverZoomGallerySeen: '["old"]', hoverZoomPos: '"before"', hoverZoomDock: '"keep"' } });
    const realNow = Date.now;
    Date.now = function () { return realNow() - 5 * 3600000; };
    t.api.hzSet('hoverZoomDock', '"early"');
    Date.now = realNow;
    t.api.hzSet('hoverZoomGallerySeen', '["old","new"]');
    t.api.hzSet('hoverZoomPos', '"after"');
    t.api.forgetSince(Date.now() - 3600000);
    eq('forget: the list loses what was added since', t.disk.get('hoverZoomGallerySeen'), '["old"]');
    eq('forget: a value goes back to before', t.disk.get('hoverZoomPos'), '"before"');
    eq('forget: a store written hours before stays', t.disk.get('hoverZoomDock'), '"early"');
    t.api.forgetSince(0);
    eq('forget everything: the stores go', t.disk.has('hoverZoomDock') || t.disk.has('hoverZoomGallerySeen'), false);
}
// Fullscreen: only a sudden move wakes the widgets; a tremor or a slow drift does not.
{
    const a = src.indexOf('    const FS_WAKE_PX'), b = src.indexOf('    function fsWake');
    if (a < 0 || b < 0) { console.error('fsDeliberate markers not found'); process.exit(1); }
    let now = 0;
    const fsDeliberate = new Function('Date', src.slice(a, b) + '\nreturn fsDeliberate;')({ now: function () { return now; } });
    let x = 500, woke = false;
    for (let i = 0; i < 40; i++) { now += 16; x += (i % 2 ? 3 : -3); if (fsDeliberate(x, 300)) woke = true; }
    eq('fullscreen wake: a tremor never wakes', woke, false);
    woke = false;
    for (let i = 0; i < 200; i++) { now += 16; x += 1; if (fsDeliberate(x, 300)) woke = true; }
    eq('fullscreen wake: a slow drift (60 px/s) never wakes', woke, false);
    woke = false;
    for (let i = 0; i < 6; i++) { now += 16; x += 15; if (fsDeliberate(x, 300)) woke = true; }
    eq('fullscreen wake: a flick of 90 px in 0.1 s wakes', woke, true);
}
// A lookup that ended on the thumbnail because the server did not answer is asked again, a bounded number of times; a real "nothing bigger" stands.
{
    const a0 = src.indexOf('    const GAL_ASK_MAX'), a1 = src.indexOf('    let galAskT = 0;');
    if (a0 < 0 || a1 < 0) { console.error('galAskAgain markers not found'); process.exit(1); }
    let soon = 0;
    const A = new Function('PROBE_RETRY_MS', 'dbg', 'galAskSoon', src.slice(a0, a1) + NL + 'return { galAskAgain, askWait, GAL_ASK_MAX };')(30000, function () {}, function () { soon++; });
    const it = {}, bad = { hiccup: true };
    const got = [];
    for (let i = 0; i < A.GAL_ASK_MAX; i++) got.push(A.galAskAgain(it, bad));
    eq('no answer: asked again, then its answer stands', got, [true, true, true, false]);
    eq('no answer: one timer request per ask', soon, 3);
    eq('nothing bigger: never asked again', A.galAskAgain({}, {}), false);
    eq('found: never asked again', A.galAskAgain({ hit: {} }, bad), false);
    eq('nothing waiting: no timer', A.askWait([0, Date.now() - 5]), 0);
    eq('waiting: the first due plus 2 s', Math.round(A.askWait([Date.now() + 9000, Date.now() + 4000, 0]) / 100), 60);
}
// How many originals share the line (GALLERY.md "How many at once").
{
    const a = src.indexOf('    var ahLine,'), b = src.indexOf("    // A waiting load's rank");
    if (a < 0 || b < 0) { console.error('ahOrigPar markers not found'); process.exit(1); }
    const par = function (line, n, front) { return new Function('l', 'n', 'f', src.slice(a, b) + NL + 'ahLine = l; ahLineN = n; ahFront = f; return ahOrigPar();')(line, n, front); };
    eq('originals at once (user: all within 15 s): untimed 1, untimable 6, 1 s 10, 2 s 7, 7 s 2, 10 s 1, 40 s 1; the one waited on is one of them',
        [par(null, 0, null), par(null, 1, null), par(1000, 0, null), par(2000, 0, null), par(7000, 0, null), par(10000, 0, null), par(40000, 0, null), par(2000, 0, {}), par(10000, 0, {}), par(2000, 0, { cancelled: true })], [1, 6, 10, 7, 2, 1, 1, 6, 0, 7]);
}
// Ad blockers drop click listeners whose source names this method (E86): only noDefault() and the synced dock may.
{
    const word = 'prevent' + 'Default', dock0 = src.indexOf('// ==== us-dock begin'), dock1 = src.indexOf('// ==== us-dock end');
    const own = src.slice(src.indexOf('(function () {'), dock0) + src.slice(dock1);
    eq('E86: handlers call noDefault(e), never the method by name', own.split(word).length - 1, 1);
}
// Screen-size pictures (VIEWER.md "Screen size"): which of the site's sizes is taken, and which JPEGs are stored turned.
{
    const a = src.indexOf('    // A srcset\'s entries that state their width'), b = src.indexOf('    // Is `next` worth replacing what the frame');
    if (a < 0 || b < 0) { console.error('screen size markers not found'); process.exit(1); }
    const S = new Function(src.slice(a, b) + NL + 'return { srcsetWidths, screenFit, screenPick, exifTurned };')();
    const set = S.srcsetWidths('/a-300.jpg 300w,/w_1200,h_800/a.jpg 1200w, /a-2000.jpg 2000w ,/a-8000.jpg 8000w, /b.jpg 2x');
    eq('srcset widths: narrowest first, commas inside an address kept, densities ignored', set.map(function (x) { return x.u + ' ' + x.w; }),
        ['/a-300.jpg 300', '/w_1200,h_800/a.jpg 1200', '/a-2000.jpg 2000', '/a-8000.jpg 8000']);
    const pick = function (w, h, url) { const v = S.screenPick(set, url || '/orig.jpg', w, h, 1920, 1080); return v && v.w; };
    eq('screen pick: a landscape needs 1620 px, a portrait 720', [pick(8190, 5460), pick(5460, 8190)], [2000, 1200]);
    eq('screen pick: no bigger than the screen, or too little saved: the full file', [pick(1600, 1000), pick(2400, 1600)], [null, null]);
    eq('screen pick: the asked file itself is no smaller file', S.screenPick([{ u: '/orig.jpg', w: 2000 }], '/orig.jpg', 8190, 5460, 1920, 1080), null);
    eq('screen fit', [S.screenFit(8190, 5460, 1920, 1080), S.screenFit(800, 600, 1920, 1080)], [{ w: 1620, h: 1080 }, null]);
    const exif = function (o, le) {
        const n16 = function (v) { return le ? [v & 255, v >> 8] : [v >> 8, v & 255]; }, n32 = function (v) { return le ? [v, 0, 0, 0] : [0, 0, 0, v]; };
        const t = [].concat(le ? [0x49, 0x49] : [0x4D, 0x4D], n16(42), n32(8), n16(2), n16(0x010F), n16(2), n32(1), [65, 0, 0, 0], n16(0x0112), n16(3), n32(1), n16(o), [0, 0], n32(0));
        const app = [0x45, 0x78, 0x69, 0x66, 0, 0].concat(t);
        return new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xE1, 0, app.length + 2].concat(app, [0xFF, 0xDA, 0, 2]));
    };
    eq('turned JPEG: orientation 6 in either byte order; 1 and none are not',
        [S.exifTurned(exif(6, true)), S.exifTurned(exif(6, false)), S.exifTurned(exif(1, true)), S.exifTurned(new Uint8Array([0xFF, 0xD8, 0xFF, 0xDA, 0, 2]))], [true, true, false, false]);
}
// Remembered gallery counts: what counts as a change, the per-site cap, and Forget.
{
    const c0 = src.indexOf('    function galInfoTrim('), c1 = src.indexOf('    // Forget: a site\'s galleries first seen');
    const s0 = src.indexOf('    function galInfoSince('), s1 = src.indexOf('    // ---- remembered counts checked:');
    if (c0 < 0 || c1 < 0 || s0 < 0 || s1 < 0) { console.error('galInfo markers not found'); process.exit(1); }
    const G = new Function(src.slice(c0, c1) + src.slice(s0, s1) + NL + 'return { galInfoTrim, galInfoSince, galCountDiffers };')();
    const D = G.galCountDiffers;
    eq('count: whole, the same', D([86, 1, 0, 0, 20], [86, true], 20), false);
    eq('count: whole, grown', D([86, 1, 0, 0, 20], [90, true], 20), true);
    eq('count: whole, shrunk', D([86, 1, 0, 0, 0], [80, true], 0), true);
    eq('count: a partial read of a whole one cannot tell', D([86, 1, 0, 0, 20], [20, false], 20), null);
    eq('count: a partial read past a whole one', D([86, 1, 0, 0, 0], [87, false], 0), true);
    eq('count: the page itself holds another number', D([86, 1, 0, 0, 20], [24, false], 24), true);
    eq('count: N+ read to its end is not a change', D([20, 0, 0, 0, 20], [86, true], 20), false);
    eq('count: N+ the same', D([20, 0, 0, 0, 20], [20, false], 20), false);
    eq('count: N+ from another kind of read cannot tell', D([20, 0, 0, 0, 0], [40, false], 0), null);
    eq('known galleries: over the cap, the longest unchecked goes', Object.keys(G.galInfoTrim({ a: [1, 1, 1, 5], b: [1, 1, 1, 2], c: [1, 1, 1, 9] }, 2)), ['a', 'c']);
    eq('known galleries: Forget drops those first seen since, and the trace of a later check', G.galInfoSince({ a: [5, 1, 100, 900, 5], b: [6, 1, 600, 700, 6] }, 500), { a: [5, 1, 100, 500, 5] });
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
