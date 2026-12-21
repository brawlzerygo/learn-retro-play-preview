window.skC = window.skC || ((e, c, on = true) => { if (e && e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); });   // change a class only when it differs: a same-value change still wakes every observer
window.skLater = window.skLater || (fn => { let on = 0; return () => { if (on) return; on = 1; const run = () => { on = 0; fn(); };
  if (document.querySelector('#s-duel.on')) setTimeout(run, 250); else requestAnimationFrame(run); }; });   // see js/skin.js (the skin files load in any order)
// Learn Retro Play, refreshed look (preview only; see js/skin.js): Draft, Sealed and Random & Jank (after its first step).
// Built from the mock-ups draft / sealed / pick / packs (mockups/ui-revamp). The real screens keep every job: this file draws the
// mock-up's header over each one (its keys pass their clicks to the real buttons), marks tiles with their spine color and adds
// the "Your picks" and "Your pulls so far" sheets, which read the run the game already saves in this browser.
(function () {
  const M = () => document.documentElement.classList.contains('m');
  const COLS = ['#c9382e', '#2f6fb0', '#3f8f88', '#7a4ea3', '#e3a008'];
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  const load = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const img = id => self.tenguFace?.(id) || `img/${id}.webp`;
  const grid = (ids, cols) => `<div class="skcg" style="grid-template-columns:repeat(${cols},1fr)">${ids.map(id => `<i style="background-image:url(${img(id)})"></i>`).join('')}</div>`;
  const IDS = ['s-draft', 's-sealed', 's-random'];
  function draw(id) {
    const s = document.getElementById(id); if (!s) return;
    let d = s.querySelector(':scope > .skr'); const step = s.dataset.step || '';
    if (id === 's-random' && (step === 'fmt' || !step)) { if (d) d.remove(); skC(s, 'skrun', false); return; }
    const m = M(), body = s.querySelector(':scope > .draft'); if (!body) return;
    // spine colors, counted the way the mock-up does (two apart from group to group)
    body.querySelectorAll('.dgrp').forEach((g, k) => g.querySelectorAll('.fmt').forEach((t, i) => { const c = COLS[(i + k * 2) % 5]; if (t.style.getPropertyValue('--sp') !== c) t.style.setProperty('--sp', c); }));
    body.querySelectorAll(':scope > .tscroll > .fmt-row > .fmt, :scope > .fmt-row > .fmt').forEach((t, i) => { const c = COLS[i % 5]; if (t.style.getPropertyValue('--sp') !== c) t.style.setProperty('--sp', c); });
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const rs = s.querySelector(':scope > .restart'), over = rs && !rs.hidden;
    let title = s.querySelector(':scope > .htitle')?.textContent || '';
    const pool = (body.querySelector('.dsub .dpool')?.textContent || '').trim();
    // a pick or a pack: the mock-up's header names the run ("Draft · Goat All-Stars") and the line under it counts ("PICK 12 OF 48 · MAIN DECK")
    const sub = body.querySelector(':scope > .dsub');
    if (id === 's-draft' && step === 'pick' && sub) {
      const part = (sub.querySelector('.tg')?.textContent || '').replace(/ pick$/i, '').trim(), line = `${title} · ${part}`.toUpperCase();
      if (sub.dataset.line !== line) sub.dataset.line = line; title = 'Draft · ' + pool.replace(/ draft\b/i, '');
    }
    if (id === 's-sealed' && step === 'open' && sub) {
      const line = /^Pack /.test(title) ? title.toUpperCase() : '';
      if ((sub.dataset.line || '') !== line) sub.dataset.line = line; const nm = pool.split(' · ')[0].replace(/ sealed$/i, ''); if (nm) title = 'Sealed · ' + nm;
    }
    // the sheets: your picks (draft) and your pulls so far (sealed)
    let extra = '';
    if (id === 's-draft' && step === 'pick') { const x = load('lrplay:draft'), st = body.querySelector(':scope > .dstat');
      if (x && st) { const key = JSON.stringify([m, x.main, x.extra]); let g = st.querySelector('.skpk');
        if (!g || g.dataset.k !== key) { if (g) g.remove(); g = document.createElement('div'); g.className = 'skpk'; g.dataset.k = key;
          const n = x.main.length + x.extra.length;
          g.innerHTML = m ? `<div class="sklbl">YOUR PICKS · ${n}</div>${grid([...x.main, ...x.extra], 11)}` : (c => `${grid(x.main, c)}${x.extra.length ? `<div class="sksm">EXTRA / FUSION</div>${grid(x.extra, c)}` : ''}`)(n <= 18 ? 6 : n <= 32 ? 8 : 10);
          st.appendChild(g); } extra = key; } }
    if (id === 's-sealed' && step === 'open') { const x = load('lrplay:sealed'), st = body.querySelector(':scope > .packstage');
      if (x && st && x.packs) { const pr = body.querySelector('#sPull'); if (pr && pr.children.length && pr.dataset.n !== String(pr.children.length)) pr.dataset.n = pr.children.length; const got = x.packs.slice(0, x.opened).flat(), key = JSON.stringify([m, got.length]); let g = body.querySelector(':scope > .skpl');
        if (!m && got.length) { if (!g || g.dataset.k !== key) { if (g) g.remove(); g = document.createElement('div'); g.className = 'skpl'; g.dataset.k = key; g.innerHTML = `<h3>Your pulls so far · ${got.length} cards</h3>${grid(got.slice(-54), 18)}`; body.appendChild(g); } }
        else if (g) g.remove(); extra = key; } }
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => x.textContent.trim().toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const lh = !m && self.limHdrH ? self.limHdrH() : '';   // a friend room's run: the friend's progress and Leave room (mock-up sealed-friends open-web)
    const state = JSON.stringify([m, acct, fs, over, title, cr, rs ? rs.textContent.trim() : '', lh]);
    skC(s, 'skrun');
    if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh skp skr'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = k.dataset.c === '>rs' ? s.querySelector(':scope > .restart') : document.querySelector(k.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state; skC(d, 'm', m);
    const so = over ? esc(rs.textContent.trim() || 'Start over') : '';
    d.innerHTML = m ? `<div class="mh${so ? ' rs' : ''}">${so ? `<span>${esc(title)}</span>` : esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>${so ? `<div class="k sm" data-c=">rs" style="position:absolute;right:14px;top:10px">${so}</div>` : ''}`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${cr.map((x, i) => !i && x === 'HOME' ? '<span class="skhome" data-home title="Back to the home screen">HOME</span>' : esc(x)).join(' · ')}</div><div class="ttl">${esc(title)}</div></div>
        <div style="position:absolute;right:40px;top:${lh ? 22 : 34}px;display:flex;align-items:center;gap:14px">${lh ? `${lh}<div class="k d" data-c=">rs"><svg viewBox="0 0 24 24"><use href="#i-logout"></use></svg>Leave room</div>` : `${so ? `<div class="k d" data-c=">rs">${so}</div>` : ''}${self.skNav(fs)}${acct ? `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}`}</div>`;
    // phones: with the Start over key showing, the title sits between Back and that key and shrinks to fit, so it is never cut off
    // (a tester's report, Dec 13: "Draft · Perfect Circle" ran under the key). Below 14px it ends in "…".
    if (m && so) { const mh = d.querySelector('.mh.rs'), sp = mh && mh.firstElementChild, k = d.querySelector('[data-c=">rs"]'), kw = k ? k.offsetWidth : 0;
      if (sp && kw) { mh.style.left = '66px'; mh.style.right = kw + 14 + 8 + 'px';   // centred in the space between the two keys
        for (let f = 21; f >= 14 && (sp.style.fontSize = f + 'px', sp.scrollWidth > sp.clientWidth); f--); } }
  }
  const go = () => { for (const id of IDS) try { draw(id); } catch (e) { console.warn('skin run', id, e); } };
  // clean screen changes (Zack, 2026-12-07): Draft and Sealed wear the look from the first frame, and a click or a screen change redraws at once instead of 60 ms later
  const pre = () => { for (const id of ['s-draft', 's-sealed']) { const e = document.getElementById(id); if (e && !e.classList.contains('skrun')) e.classList.add('skrun'); } go(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pre); else pre();
  addEventListener('lr:show', go); document.addEventListener('click', () => { setTimeout(go, 0); requestAnimationFrame(go); }, true);
  const later = skLater(go);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-step'] });
})();
