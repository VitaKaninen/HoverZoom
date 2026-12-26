// door-cats.html and cat-page.html: the GM stand-ins, learned door areas, and what the tiles show.
if (!localStorage.getItem('hoverZoomSettings'))
  localStorage.setItem('hoverZoomSettings', JSON.stringify({ debug: true, galleryHosts: { localhost: { user: true } },
    doorAreas: { localhost: { samples: [], rules: [{ dom: 'img.to-slug>a>div.result', path: '/test-pages' }, { dom: 'img.to-test-pages>a>div.cat', path: '/test-pages' }] } } }));
var GM_getValue = function (key, dflt) { var v = localStorage.getItem(key); return v === null ? dflt : v; };
var GM_setValue = function (key, val) { localStorage.setItem(key, val); };
var GM_addValueChangeListener = function () {};
var GM_listValues = function () { return Object.keys(localStorage); };
var GM_deleteValue = function (key) { localStorage.removeItem(key); };
var GM_registerMenuCommand = function () { return 'x'; };
var GM_unregisterMenuCommand = function () {};
// Per tile: C = chip, 1 = seen tick, 2 = visited tick.
window.__marks = function () {
  var out = {};
  document.querySelectorAll('[data-hz-marks]').forEach(function (p) {
    var a = p.closest('a') || p.parentElement, r = p.shadowRoot, t = r.querySelector('[data-hz-seen]');
    out[a.id] = (r.querySelector('[data-hz-door]') ? 'C' : '') + (t ? t.getAttribute('data-hz-seen') : '');
  });
  return out;
};
window.__stored = function () { return { visited: localStorage.getItem('hoverZoomGalleryVisited'), seen: localStorage.getItem('hoverZoomGallerySeen') }; };
