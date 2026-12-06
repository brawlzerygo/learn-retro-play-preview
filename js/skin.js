// Learn Retro Play: the refreshed look's background (visual-design, 2026-12-06). Loaded only with css/skin.css (see index.html).
// Swaps each menu's faded monsters for the "TV tube" background: the same monsters, as art, behind scanlines.
(function () {
  const build = () => document.querySelectorAll('.menubg').forEach(m => {
    const ids = [...m.querySelectorAll('.rwm img')].map(i => (i.getAttribute('src') || '').match(/(\d+)\.webp/)?.[1]).filter(Boolean).slice(0, 3);
    const old = m.querySelector('.xbg'); if (old && old.dataset.ids === ids.join()) return; if (old) old.remove();
    const d = document.createElement('div'); d.className = 'xbg' + (document.documentElement.classList.contains('m') ? ' mm' : '');
    d.dataset.ids = ids.join(); d.innerHTML = ids.map((a, i) => `<div class="fm fm${i}" style="background-image:url(assets/art/${a}.webp)"></div>`).join('') + '<div class="ov"></div><div class="vg"></div>';
    m.prepend(d);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  new MutationObserver(build).observe(document.documentElement, { childList: true, subtree: true });
})();

// HOME, built from the mock-up (mockups/ui-revamp homeA). The real home stays underneath and keeps every job: each piece drawn here
// passes its click to the real button (data-c), so nothing about how the game works changes.
(function () {
  const M = () => document.documentElement.classList.contains('m');
  const HEROES = [89631139, 46986414, 72989439, 44508094, 73580471, 74677422, 70781052, 38033121];
  const T = { decks: 46986414, site: 38033121, practice: 73915051, online: 72989439 };
  const art = id => `assets/art/${id}.webp`, px = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  function tvHero(x, y, w, h, big) {
    const sw = w * .74, sh = h - 76 * big, kx = 38 * big + sw + (w - sw - 76 * big) / 2 - 42 * big + 19 * big;
    return `<div class="tv" style="${px(x, y, w, h)}"><div class="bez" style="${px(22 * big, 22 * big, w - 44 * big, h - 44 * big)}"></div>
      <div class="scr" data-c=".mplay" style="${px(38 * big, 38 * big, sw, sh)}"><div class="pic a" style="background-image:url(${art(HEROES[0])})"></div><div class="pic b" style="opacity:0"></div><canvas width="96" height="72"></canvas><i class="fl"></i><i class="band"></i>
        <div class="osd" style="left:${26 * big}px;top:${20 * big}px;font-size:${22 * big}px">PLAY <svg viewBox="0 0 24 24" style="display:inline-block;vertical-align:-8%;width:.8em;height:.8em;fill:currentColor;stroke:none"><path d="M6 3l14 9-14 9z"/></svg></div><div class="osd ch" style="right:${26 * big}px;top:${20 * big}px;font-size:${22 * big}px">CH 01</div>
        <h1 style="left:${40 * big}px;bottom:${150 * big}px;font-size:${(big < 1 ? 62 : 118)}px">DUEL</h1><p style="left:${44 * big}px;bottom:${112 * big}px;font-size:${24 * big}px">Goat or Edison, against the computer</p>
        <div class="k o" style="position:absolute;z-index:2;left:${42 * big}px;bottom:${34 * big}px;height:${58 * big}px;font-size:${20 * big}px;padding:0 ${30 * big}px">PLAY NOW</div></div>
      <div class="knob" style="${px(kx, 70 * big, 84 * big, 84 * big)}"></div><div class="knob" style="${px(kx, 190 * big, 84 * big, 84 * big)};transform:rotate(55deg)"></div>
      <div class="grille" style="${px(38 * big + sw + 30 * big, 330 * big, w - sw - 76 * big - 22 * big, h - 330 * big - 110 * big)}"></div>
      <div style="position:absolute;right:${46 * big}px;bottom:${50 * big}px;width:${12 * big}px;height:${12 * big}px;border-radius:2px;background:#ff4a2e;box-shadow:0 0 12px #ff4a2e"></div></div>`;
  }
  const caseEl = (x, y, w, h, id, col, icon, t, sub, c, extra = '', cls = '') => `<div class="case ${cls}" ${c ? `data-c='${c}'` : ''} style="${px(x, y, w, h)}"><div class="sp" style="background:${col}"></div><div class="art" style="background-image:url(${art(id)})"></div>${extra}<div class="lab"><span style="color:${col}">${ic(icon)}</span><span><b${t.length > 10 && M() ? ' style="font-size:15px"' : ''}>${t}</b><small>${sub}</small></span></div></div>`;
  function draw() {
    const s = document.querySelector('#s-title'); if (!s) return;
    const q = x => s.querySelector(x), acct = (q('.acctk')?.textContent || '').trim() || 'Sign in', ver = (q('#verNum')?.textContent || '').trim();
    const state = [M(), shown(q('#fsTop')), shown(q('.hk[data-go=ranks]')), acct, ver, shown(q('#a2hs'))].join('|');
    let d = s.querySelector('.skh'); if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh'; s.appendChild(d); d.addEventListener('click', e => { const t = e.target.closest('[data-c]'); if (!t) return; const r = document.querySelector(t.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state;
    const links = [['book', 'learnretro.com'], ['yt', 'YouTube'], ['ig', 'Instagram'], ['tt', 'TikTok'], ['fb', 'Facebook'], ['xlogo', 'X'], ['dc', 'Discord']];
    const legal = `Fan-made and free. Yu-Gi-Oh! is a trademark of Shueisha and Konami; card names, text and art are Konami's. Not affiliated with Konami or 4K Media. <u data-c="#cfLegal">Full legal</u> · <u data-c="#s-title .cf-fine a.cf-l">Privacy</u><br>Your decks, stats and settings are saved in this browser; clearing site data deletes them.`;
    if (M()) d.innerHTML = `<div class="sign" data-c="#s-title .ttl-logo" style="position:absolute;left:16px;top:16px;padding:6px 14px 11px"><img src="assets/logo-t4.png" style="width:30px;height:30px"><b style="font-size:25px">LEARN<i>RETRO</i></b></div>
      <div class="k ic" data-c="#s-title .mgear" style="position:absolute;right:16px;top:20px">${ic('cog')}</div>
      ${tvHero(14, 84, 362, 286, .5)}
      ${caseEl(16, 392, 172, 118, T.site, '#3f8f88', 'book', 'learnretro.com', 'Lessons, guides', '#s-title .wtile[data-href]')}
      ${caseEl(202, 392, 172, 118, T.decks, '#7a4ea3', 'cards', 'Decks', 'Build, browse', '#s-title .wtile[data-go=build]')}
      ${caseEl(16, 528, 172, 118, T.practice, '#e3a008', 'target', 'Practice', 'Set up any board', '#s-title .wtile[data-go=practice]', '<div class="stk" style="width:44px;height:44px;font-size:11px;right:8px;top:8px">NEW</div>')}
      ${caseEl(202, 528, 172, 118, T.online, '#c9382e', 'globe', 'Online', 'Duel other players', '', '<div class="tape" style="top:18px;right:-62px;font-size:10px">COMING SOON</div>', 'soon')}
      <div class="shelf" style="top:650px;height:14px"></div>
      <div style="position:absolute;left:16px;right:16px;top:684px;display:flex;flex-direction:column;gap:14px;padding-bottom:20px">
        ${state.endsWith('true') ? `<div class="k o" data-c="#a2hs" style="height:64px;justify-content:flex-start;gap:14px"><span style="background:#fff7ec;color:#f0500f;border-radius:7px;padding:6px">${ic('addhome')}</span><span style="text-align:left;line-height:1.15">Add to home screen<small class="mono" style="display:block;font-size:10px;font-weight:400;opacity:.9">Full screen, opens like an app</small></span></div>` : ''}
        <div style="display:flex;gap:10px"><div class="k sm o" data-c="#cfReport" style="flex:1;justify-content:center">${ic('bug')}Report a problem</div><div class="k sm y" data-c="#cfIdea" style="flex:1;justify-content:center">${ic('bulb')}Suggest a feature</div></div>
        <div style="display:flex;gap:8px;justify-content:space-between">${links.map(([i], n) => `<div class="k sm d ic" data-c="#s-title .cf-links a:nth-child(${n + 1})">${ic(i)}</div>`).join('')}</div>
        <div class="ver" style="position:static">${ver}<b data-c="#verNotes">WHAT'S NEW</b><b data-c="#verRoad">ROADMAP</b></div>
        <div class="legal" style="position:static;font-size:10px">${legal}</div></div>`;
    else d.innerHTML = `<div class="sign" data-c="#s-title .ttl-logo" style="position:absolute;left:40px;top:26px"><img src="assets/logo-t4.png"><b>LEARN<i>RETRO</i></b><span class="mono" style="font-size:11px;letter-spacing:.2em;opacity:.7;align-self:flex-end;margin-bottom:6px">PLAY</span></div>
      <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${shown(q('#fsTop')) ? `<div class="k" data-c="#fsTop">${ic('full')}Full screen<kbd>F</kbd></div>` : ''}${shown(q('.hk[data-go=ranks]')) ? `<div class="k" data-c="#s-title .hk[data-go=ranks]">${ic('star')}Ranks</div>` : ''}<div class="k" data-c="#s-title .hk[data-go=stats]">${ic('chart')}Stats</div><div class="k" data-c="#s-title .hk[data-go=settings]">${ic('cog')}Settings</div><div class="k o" data-c="#s-title .hk.acctk">${acct}</div></div>
      ${tvHero(40, 128, 1190, 760, 1)}
      ${caseEl(1270, 128, 296, 362, T.decks, '#7a4ea3', 'cards', 'Decks', 'Build, browse, favorite', '#s-title .wtile[data-go=build]')}
      ${caseEl(1584, 128, 296, 362, T.site, '#3f8f88', 'book', 'learnretro.com', 'Lessons and deck guides', '#s-title .wtile[data-href]')}
      ${caseEl(1270, 512, 296, 362, T.practice, '#e3a008', 'target', 'Practice', 'Set up any board', '#s-title .wtile[data-go=practice]', '<div class="stk">NEW</div>')}
      ${caseEl(1584, 512, 296, 362, T.online, '#c9382e', 'globe', 'Online', 'Duel other players', '', '<div class="tape">COMING SOON</div>', 'soon')}
      <div class="shelf" style="top:884px;left:1250px;right:20px"></div>
      <div class="foot" style="left:40px;bottom:66px"><span class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f;margin-right:8px">JOIN THE COMMUNITY</span>${links.map(([i, t], n) => `<div class="k sm d" data-c="#s-title .cf-links a:nth-child(${n + 1})">${ic(i)}${t}</div>`).join('')}</div>
      <div class="foot" style="right:40px;bottom:66px"><div class="k sm o" data-c="#cfReport">${ic('bug')}Report a problem</div><div class="k sm y" data-c="#cfIdea">${ic('bulb')}Suggest a feature</div></div>
      <div class="legal" style="left:44px;bottom:16px">${legal}</div>
      <div class="ver" style="right:44px;bottom:26px">${ver}<b data-c="#verNotes">WHAT'S NEW</b><b data-c="#verRoad">ROADMAP</b></div>`;
    tune(d);
  }
  // The TV changes channel every 10 to 15 seconds: a burst of static, a flash, the next monster (like the welcome screen's TV).
  // Lean: one small canvas drawn only during the half-second change, and nothing runs while the home screen or the tab is hidden.
  let timer = 0, n = 0;
  function tune(d) {
    clearTimeout(timer);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = () => { timer = setTimeout(change, 10000 + Math.random() * 5000); };
    function change() {
      const scr = d.querySelector('.scr'), home = document.querySelector('#s-title');
      if (!scr || !d.isConnected) return;
      if (document.hidden || !home.classList.contains('on') || document.querySelector('#welcome')) return next();
      n = (n + 1) % HEROES.length;
      const a = scr.querySelector('.pic.a'), b = scr.querySelector('.pic.b'), img = new Image();
      img.onload = () => {
        b.style.backgroundImage = `url(${img.src})`;
        if (!reduced) { scr.classList.add('chg'); const cv = scr.querySelector('canvas'), cx = cv.getContext('2d'), im = cx.createImageData(96, 72); let f = 0;
          (function st() { for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } cx.putImageData(im, 0, 0); if (++f < 9) setTimeout(st, 45); else scr.classList.remove('chg'); })(); }
        setTimeout(() => { a.style.backgroundImage = b.style.backgroundImage; const ch = scr.querySelector('.ch'); if (ch) ch.textContent = 'CH ' + String(n + 1).padStart(2, '0'); }, reduced ? 0 : 200);
        next();
      };
      img.onerror = next; img.src = art(HEROES[n]);
    }
    next();
  }
  const go = () => { try { draw(); } catch (e) { console.warn('skin home', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(go, 120); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
})();

// MODE, FORMAT, MATCH and RANDOM & JANK (step 1), built from the mock-up's pickTiles(): one shelf of tall tape cases under the mock's
// header. The real screen stays underneath: each case and key passes its click to the real tile or button (data-c).
(function () {
  const M = () => document.documentElement.classList.contains('m');
  const COLS = ['#c9382e', '#2f6fb0', '#3f8f88', '#7a4ea3', '#e3a008'];
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  const SCREENS = { 's-mode': '#modeRow', 's-format': '.fmt-row', 's-match': '#matchRow', 's-random': '#rndBody .fmt-row' };
  function draw(id) {
    const s = document.getElementById(id); if (!s) return;
    let d = s.querySelector(':scope > .skp');
    const row = s.querySelector(SCREENS[id]), ok = row && !row.hidden && (id !== 's-random' || s.dataset.step === 'fmt');
    const tiles = ok ? [...row.querySelectorAll(':scope > .fmt')] : [];
    if (!tiles.length) { if (d) d.remove(); s.classList.remove('skd'); return; }
    const m = M(), n = tiles.length, H = s.clientHeight || 844;
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? acctEl.textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const list = tiles.map((t, i) => { const tg = (t.querySelector('.tg')?.textContent || '').trim(), soon = t.classList.contains('lock');
      return { t: t.querySelector('h3')?.textContent || '', sub: t.querySelector('p')?.textContent || '', art: t.querySelector('.art')?.style.backgroundImage || '', soon, pill: soon || /^\d*$/.test(tg) ? '' : tg.toUpperCase(), on: t.classList.contains('sel'), i: id === 's-match' && i === 1 ? 3 : i }; });
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => x.textContent.trim().toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const title = s.querySelector(':scope > .htitle')?.textContent || '';
    const state = JSON.stringify([m, m ? H : 0, acct, fs, title, list]);
    if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh skp'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = k.dataset.c[0] === '>' ? [...s.querySelectorAll(SCREENS[id] + ' > .fmt')][+k.dataset.c.slice(1)] : document.querySelector(k.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state; s.classList.add('skd'); d.classList.toggle('m', m);
    const w = m ? 358 : Math.min(620, Math.floor((1840 - 40 - (n - 1) * 28) / n)), h = m ? Math.min(250, Math.floor((H - 204 - (n - 1) * 12) / n)) : (n > 3 ? 520 : 620), fz = m ? 20 : n > 3 ? 28 : 40;
    const cases = list.map((t, i) => `<div class="case rel${t.soon ? ' soon' : ''}${t.on ? ' on' : ''}" data-c=">${i}" style="width:${w}px;height:${h}px"><div class="sp" style="background:${COLS[t.i % 5]}"></div><div class="art" style='background-image:${t.art}'></div>${t.pill ? `<div class="pill">${esc(t.pill)}</div>` : ''}${t.soon ? '<div class="tape">COMING SOON</div>' : ''}
      <div class="lab"><span><b style="font-size:${fz}px">${esc(t.t)}</b>${t.sub ? `<small style="white-space:normal;line-height:1.35">${esc(t.sub)}</small>` : ''}</span></div></div>`).join('');
    d.innerHTML = m ? `<div class="mh">${esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><div class="col">${cases}</div>`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${esc(cr.join(' · '))}</div><div class="ttl">${esc(title)}</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${fs ? `<div class="k" data-c="#fsCorner">${ic('full')}Full screen</div>` : ''}${acct ? `<div class="k o" data-c=".acctk.cnr">${esc(acct)}</div>` : ''}</div>
        <div class="body" style="top:170px"><div class="srow" style="justify-content:center">${cases}</div></div>`;
  }
  const go = () => { for (const id in SCREENS) try { draw(id); } catch (e) { console.warn('skin tiles', id, e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(go, 80); };
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-step'] });
  addEventListener('resize', later);
})();

// PRACTICE HOME: the mock-up's header (Back, crumb, title, Full screen, Sign in) over the real screen; the body is the real DOM, restyled in css/skin.css.
(function () {
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  function draw() {
    const s = document.querySelector('#s-practice'); if (!s) return;
    const m = document.documentElement.classList.contains('m'), acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? acctEl.textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const home = !s.classList.contains('pedit'); s.classList.toggle('skd', home);
    let d = s.querySelector(':scope > .skhd'); const state = [m, acct, fs].join('|');
    if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh skp skhd'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); const r = k && document.querySelector(k.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state; d.classList.toggle('m', m);
    d.innerHTML = m ? `<div class="mh">Practice</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div>`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">HOME · PRACTICE</div><div class="ttl">Practice</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${fs ? `<div class="k" data-c="#fsCorner">${ic('full')}Full screen</div>` : ''}${acct ? `<div class="k o" data-c=".acctk.cnr">${acct.replace(/[&<>]/g, '')}</div>` : ''}</div>`;
  }
  const go = () => { try { draw(); } catch (e) { console.warn('skin practice', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(go, 80); };
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-scr'] });
  addEventListener('lr:show', () => { later(); setTimeout(go, 400); });
})();
