// Paste into a page running Hover Zoom (javascript_tool): opens Settings → Privacy → "Everything Hover Zoom keeps",
// views every record, returns {name: "length:hash"} and closes. Compare two snapshots to prove nothing was written.
(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const roots = () => [...document.querySelectorAll('*')].filter((e) => e.shadowRoot).map((e) => e.shadowRoot);
    const panelRoot = () => roots().find((sr) => sr.querySelector('.panel'));
    if (!panelRoot()) {
        const t = document.getElementById('hover-zoom-tour');
        if (!t) return 'no widget: open settings by hand first';
        const r = t.getBoundingClientRect();
        t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, composed: true, clientX: r.left + 5, clientY: r.top + 5 }));
        await wait(300);
        let it = null;
        roots().forEach((sr) => sr.querySelectorAll('.it').forEach((x) => { if (/All settings/.test(x.textContent)) it = x; }));
        if (!it) return 'no settings item';
        it.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0 }));
        await wait(500);
    }
    const sr = panelRoot();
    [...sr.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Privacy').click();
    await wait(200);
    const open = [...sr.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Open…' && /Everything Hover Zoom keeps/.test(b.closest('.row') ? b.closest('.row').textContent : ''));
    open.click();
    await wait(300);
    const h = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(16); };
    const out = {};
    sr.querySelectorAll('.sdrow').forEach((r) => {
        const nm = r.querySelector('.nm').textContent;
        const vw = [...r.querySelectorAll('button')].find((b) => b.textContent === 'View');
        if (vw) vw.click();
        const ta = r.querySelector('textarea') || (r.nextElementSibling && r.nextElementSibling.tagName === 'TEXTAREA' ? r.nextElementSibling : null);
        const v = ta ? ta.value : '';
        out[nm] = v.length + ':' + h(v);
        if (vw) vw.click();
    });
    if (!Object.keys(out).length) out._ = (sr.querySelector('.sdlist') || {}).textContent;
    const close = [...sr.querySelectorAll('.wc button')].find((b) => b.textContent.trim() === 'Close');
    if (close) close.click();
    await wait(200);
    const done = [...sr.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Close');
    if (done) done.click();
    return out;
})();
