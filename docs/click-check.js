// Console check for a dead control in the preview (E86): paste, pin a preview, press the control, wait 2 s, copy the report.
(() => {
  const t0 = performance.now(), log = [], at = () => Math.round(performance.now() - t0) + 'ms ';
  const add = s => { if (log.length < 400) log.push(at() + s); };
  const name = n => !n ? 'none' : n === window ? 'window' : n === document ? 'document' : n instanceof ShadowRoot ? '#shadow' :
    (n.tagName || '?').toLowerCase() + (n.id ? '#' + n.id : '') + (n.getAttribute && n.getAttribute('class') ? '.' + n.getAttribute('class').trim().split(/\s+/).join('.') : '');
  const box = () => { for (const h of document.querySelectorAll('[data-hz-top]')) { const b = h.shadowRoot && h.shadowRoot.querySelector('.box'); if (b && h.shadowRoot.querySelector('.cx')) return b; } return null; };
  const state = () => { const b = box(); return b ? 'preview[' + b.className + ']' : 'no preview'; };
  const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'pointercancel', 'dragstart'];
  let timer = 0, watched = null;
  const report = () => console.log('---- HOVER ZOOM CLICK CHECK ----\n' + navigator.userAgent + '\n' + log.join('\n') + '\n---- END ----');
  const watch = () => {
    const b = box();
    if (!b || b === watched) return;
    watched = b;
    const r = b.getRootNode();
    types.forEach(t => r.addEventListener(t, e => add('   reached our root: ' + t + (e.isTrusted ? '' : ' (delivered again)')), true));
    new MutationObserver(() => add('   ' + state())).observe(b, { attributes: true, attributeFilter: ['class'] });
    add('watching ' + state());
  };
  types.forEach(t => {
    window.addEventListener(t, e => {
      watch();
      add(t + ' button ' + e.button + ' at ' + e.clientX + ',' + e.clientY + ' on ' + e.composedPath().slice(0, 5).map(name).join(' < ') + ' | ' + state());
      if (t === 'click' || t === 'mouseup') { clearTimeout(timer); timer = setTimeout(report, 1500); }
    }, true);
    document.addEventListener(t, () => add('   reached document: ' + t), true);
  });
  ['stopPropagation', 'stopImmediatePropagation', 'preventDefault'].forEach(m => {
    const was = Event.prototype[m];
    Event.prototype[m] = function () {
      if (types.includes(this.type)) add('   ' + m + ' on ' + this.type + ' by ' + String(new Error().stack).split('\n').slice(1, 4).map(s => s.trim()).join(' / '));
      return was.apply(this, arguments);
    };
  });
  setInterval(watch, 300);
  console.log('Click check is on: pin the preview, press the X, wait 2 seconds.');
})();
