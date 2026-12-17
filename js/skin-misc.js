window.skC = window.skC || ((e, c, on = true) => { if (e && e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); });   // change a class only when it differs: a same-value change still wakes every observer
window.skLater = window.skLater || (fn => { let on = 0; return () => { if (on) return; on = 1; const run = () => { on = 0; fn(); };
  if (document.querySelector('#s-duel.on')) setTimeout(run, 250); else requestAnimationFrame(run); }; });   // see js/skin.js (the skin files load in any order)
// Learn Retro Play, refreshed look (preview only; see js/skin.js): Settings, Stats, Ranks, Profile, What's new, Roadmap and the Duel menu,
// built from their mock-ups (mockups/ui-revamp: settings, stats, ranks, news, pause). The real screens stay underneath and keep every job:
// the real rows, tables and buttons are restyled in css/skin-misc.css; this file only draws the header, the TV frame and the cream sheets
// the real markup has no element for, and passes their clicks to the real buttons (data-c).
(function () {
  const M = () => document.documentElement.classList.contains('m');
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  const px = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  // the mock-up's header: Back, the crumb line and title, Full screen and Sign in (web); a centered title and a Back key (phones)
  function head(s, m) {
    const title = (s.querySelector(':scope > .htitle')?.textContent || '').trim().replace(/\bStats\b/, 'stats');
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => x.textContent.trim().toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    return { key: [title, acct, fs].join('|'), html: m ? `<div class="mh">${esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${cr.map((x, i) => !i && x === 'HOME' ? '<span class="skhome" data-home title="Back to the home screen">HOME</span>' : esc(x)).join(' · ')}</div><div class="ttl">${esc(title)}</div></div>
        <div class="mz-hr" style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${self.skNav(fs)}${acct ? `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>` };
  }
  // one overlay per screen, redrawn only when what it shows changes
  function layer(s, state, html) {
    let d = s.querySelector(':scope > .mz');
    if (!d) { d = document.createElement('div'); d.className = 'skh skp mz'; const bg = s.querySelector(':scope > .menubg'); (bg || s.firstChild).after(d);
      d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = document.querySelector(k.dataset.c); if (r) r.click(); }); }
    skC(s, 'skd'); skC(s, 'mzd'); skC(d, 'm', M());
    if (d.dataset.state !== state) { d.dataset.state = state; d.innerHTML = html(); return d; }
    return null;
  }
  // the TV's side or bottom controls (the mock-up's .tvc)
  const tvc = (side, x, y, w, h, m) => { const P = side ? 118 : h, k = side ? 54 : P * .62, kn = d => `<div class="kn" style="width:${k}px;height:${k}px;transform:rotate(${d}deg)"></div>`,
    bt = n => Array.from({ length: n }, () => `<div class="bt" style="width:${side ? 34 : P * .5}px;height:${side ? 12 : P * .22}px"></div>`).join(''), led = `<div class="led" style="width:${m ? 7 : 11}px;height:${m ? 7 : 11}px"></div>`;
    return `<div class="tvc ${side ? 'side' : 'bot'}" style="${px(x, y, w, h)}">${side ? kn(0) + kn(55) + '<div class="gr"></div>' + bt(1) + bt(1) + led : (m ? '' : '<div class="br">LEARN RETRO</div>') + '<div class="gr"></div>' + bt(m ? 2 : 3) + kn(0) + kn(55) + led}</div>`; };

  /* ---------- Settings: the rows play on the TV, the chosen row's description sits on a cream sheet ---------- */
  function settings() {
    const s = document.getElementById('s-settings'), L = s && s.querySelector('#setList'); if (!L || !L.children.length) return;
    const m = M(), h = head(s, m); if(s.id==="s-settings" && document.documentElement.classList.contains("hybrid")){layer(s,"flat"+h.key,()=>h.html);return;}
    /* phones: fit the TV and its description sheet between the header and the tab bar, whatever the safe areas (skin audit r2, 2026-12-06) */
    let H = s.clientHeight || 844; if (m) { const sr = s.getBoundingClientRect(), tb = document.querySelector('#mTabs'), ly = s.querySelector(':scope > .mz');
      const bot = tb && tb.offsetParent ? tb.getBoundingClientRect().top - sr.top : sr.height - 68, top = ly ? ly.offsetTop : 0; H = Math.round(bot - top + 58); }
    const _h = h, on = L.querySelector('.vrow.on'), nameEl = on && on.firstElementChild;
    let name = ''; if (nameEl) { const c = nameEl.cloneNode(true); c.querySelectorAll('.vtip').forEach(x => x.remove()); name = c.textContent.trim(); }
    const desc = s.querySelector('#setDesc')?.innerHTML || '', th = L.querySelector('.bthumb'), img = th ? th.style.backgroundImage.replace(/-s(\.jpg)/, '$1') : '';
    const tk = s.querySelector('.ticker .tk'), note = tk ? ([...tk.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).pop()?.textContent.trim() || '') : '';
    /* 1.92 (mockups/home-192): inside Profile on computers, the TV and its cards move into Profile's pane, the TV a little shorter so nothing is cut off */
    const inp = !m && s.classList.contains('inpf'), X = inp ? 382 : 40, Y = inp ? 200 : 140, TH = inp ? 838 : 880, SX = inp ? 1642 : 1320;
    const d = layer(s, [m, m ? H : 0, h.key, name, desc, img, inp].join('~'), () => {
      if (m) { const th2 = Math.max(340, H - 142), sh = th2 - 40 - 30;   /* phones: no description sheet under the TV; the description is a line under the picked row (round 8) */
        return h.html + `<div class="tv" style="${px(10, 72, 370, th2)};border-radius:22px"><div class="bez" style="${px(12, 12, 346, th2 - 24)};border-radius:16px"></div><div class="scr" style="${px(20, 20, 330, sh)};background:#17110d;border-radius:14px"><div class="osd" style="left:16px;top:12px;font-size:13px">MENU</div></div>${tvc(0, 28, 20 + sh + 3, 314, 30, 1)}</div>`; }
      return h.html + `<div class="tv" style="${px(X, Y, 1240, TH)}"><div class="bez" style="${px(22, 22, 1196, TH - 44)}"></div><div class="scr" style="${px(38, 38, 1046, TH - 76)};background:#17110d"><div class="osd" style="left:40px;top:30px">MENU</div><div class="osd pg" style="right:40px;top:30px;color:#ffb21f">SETTINGS</div></div>${tvc(1, 1084, 52, 118, TH - 104, 0)}</div>
        <div class="mzside" style="position:absolute;left:${SX}px;right:40px;top:${Y}px;display:grid;gap:24px"><div class="sheet"><h3>${esc(name)}</h3><p>${desc}</p></div>
          ${img ? `<div class="sheet"><h3>Table</h3><div style='height:230px;border-radius:8px;border:2px solid #2a1c12;background:${img} center/cover;margin-bottom:14px'></div><div class="k o" data-c="#setList .bchg">Change the board</div></div>` : ''}
          <div class="sheet"><div class="sm" style="font-weight:700;line-height:1.7">ARROWS · move and change<br>ENTER · open<br>ESC · back</div>${note ? `<div class="sm" style="margin-top:8px;line-height:1.5">${esc(note)}</div>` : ''}</div></div>`;
    });
    const lay = s.querySelector(':scope > .mz');
    if (m) Object.assign(L.style, { height: (Math.max(340, H - 142) - 115) + 'px' }); else L.style.height = '';
    /* phones (Zack's iPhone, round 8): the picked row's description sits inside the TV, right under that row, so nothing depends on the screen's height */
    { let dl = L.querySelector(':scope > .skdesc'); if (m && on && desc) { if (!dl) { dl = document.createElement('div'); dl.className = 'skdesc'; } if (dl.innerHTML !== desc) dl.innerHTML = desc; if (on.nextElementSibling !== dl) on.after(dl); } else if (dl) dl.remove(); }
    const pg = lay.querySelector('.pg'); if (pg) { const n = Math.max(1, Math.ceil((L.scrollHeight - 4) / L.clientHeight)), c = Math.min(n, Math.floor((L.scrollTop + L.clientHeight / 2) / L.clientHeight) + 1); const tx = L.clientHeight ? `SETTINGS ${c}/${n}` : 'SETTINGS'; if (pg.textContent !== tx) pg.textContent = tx; }
    if (!L.dataset.mz) { L.dataset.mz = 1; L.addEventListener('scroll', () => settings(), { passive: true }); }
  }

  /* ---------- Stats: header with the format keys; the real boxes are tagged so the sheets sit in the mock-up's order ---------- */
  const RELABEL = { 'By your deck': 'By deck', 'Insights': 'What stands out', 'Played': 'Duels', 'W–L': 'Won–lost', 'Win %': 'Win rate', 'Deck': 'Your deck', 'Wins–losses': 'Won–lost', 'Best win streak': 'Best streak', 'Avg turns to win': 'Turns to win', 'Avg moves to win': 'Moves to win', 'Clear mistakes a duel': 'Mistakes a duel' };
  const BOXKIND = { 'By your deck': 'deck', 'By deck': 'deck', 'By computer level': 'level', 'Recent duels': 'recent', 'Insights': 'ins', 'What stands out': 'ins' };
  function stats() {   // the format keys: picked is cream, the rest dark (one key style, round 7, 2026-12-06)
    const s = document.getElementById('s-stats'), B = s && s.querySelector('#stBody'), F = s && s.querySelector('#stFmt'); if (!B || !F) return;
    const m = M(), h = head(s, m), keys = [...F.querySelectorAll('button')].map(b => ({ t: (b.querySelector('.lbl') || b).textContent.trim(), on: b.classList.contains('pri'), sel: b.dataset.f ? `#stFmt [data-f=${b.dataset.f}]` : '#stFmt .stbx', box: !b.dataset.f }));
    const kh = sm => keys.map(k => `<div class="k ${sm ? 'sm ' : ''}${k.on ? 'cr' : 'd'}${k.box && sm ? ' ic' : ''}" data-c="${k.sel}"${k.box ? ' style="margin-left:auto" data-boxes aria-label="Choose the stat boxes"' : ''}>${k.box ? ic('filter') + (sm ? '' : esc(k.t)) : esc(k.t)}</div>`).join('');
    /* 1.92 (mockups/home-192, settled with game-design Dec 7): inside Profile the format keys and Boxes sit in a slim row at the pane's top right */
    const inp = !m && s.classList.contains('inpf');
    const d = layer(s, [m, h.key, JSON.stringify(keys), inp].join('~'), () => m ? h.html + `<div class="stkrow" style="position:absolute;left:16px;right:16px;top:70px;display:flex;gap:6px">${kh(1)}</div>` : h.html + (inp ? `<div class="stkrow" style="position:absolute;right:40px;top:203px;display:flex;gap:10px">${kh(1).replace(' style="margin-left:auto"', '')}</div>` : ''));
    if (d && !m && !inp) { const hr = d.querySelector('.mz-hr'); if (hr) hr.insertAdjacentHTML('afterbegin', kh(0).replace(' style="margin-left:auto"', '')); }
    B.querySelectorAll('.stbox').forEach(b => { const ph = b.querySelector('.ph'), tn = ph && [...ph.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (!tn) return; const t = tn.textContent.trim();
      if (BOXKIND[t] && b.dataset.mz !== BOXKIND[t]) b.dataset.mz = BOXKIND[t]; if (RELABEL[t]) tn.textContent = RELABEL[t]; });
    B.querySelectorAll('.sttab th, .sttiles .l').forEach(e => { if (e.children.length) return; const t = e.textContent.trim(); if (RELABEL[t]) e.textContent = RELABEL[t]; });
  }

  /* ---------- Ranks and Profile: only the header is drawn; css/skin-misc.css restyles the real card, boxes and rows ---------- */
  const plain = id => () => { const s = document.getElementById(id); if (!s || !s.classList.contains('on')) return; const m = M(), h = head(s, m); if(s.id==="s-settings" && document.documentElement.classList.contains("hybrid")){layer(s,"flat"+h.key,()=>h.html);return;} layer(s, [m, h.key].join('~'), () => h.html); };

  /* ---------- Duel menu: the mock-up's small line under the keys (turn and phase, read from the board) ---------- */
  function pause() {
    const p = document.getElementById('pauseMenu'); if (!p || !p.querySelector(':scope > .opts') || p.querySelector('.mzft')) return;
    const t = (document.getElementById('turnNo')?.textContent || '').trim(), ph = (document.getElementById('phaseTxt')?.textContent || '').trim();
    if (!t && !ph) return; const d = document.createElement('div'); d.className = 'mzft'; d.textContent = [t && 'Turn ' + t, ph && ph.charAt(0).toUpperCase() + ph.slice(1).toLowerCase()].filter(Boolean).join(' · '); p.append(d);
  }

  // web Profile wears the same header as Ranks (Zack, 2026-12-09: "what is this top nav bar?? nothing like the rest of the game"); phones keep their own
  const profile = () => { if (!M()) plain('s-profile')(); };
  const SCREENS = { settings, stats, ranks: plain('s-ranks'), profile, pause };
  const go = () => { if (document.querySelector('#s-duel.on')) { try { pause(); } catch (e) {} return; }   // in a duel only the menu's small line is ours
    for (const k in SCREENS) try { SCREENS[k](); } catch (e) { console.warn('skin misc', k, e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  const later = skLater(go);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  addEventListener('resize', later);
  addEventListener('lr:show', () => { go(); for (const ms of [160, 500, 1200]) setTimeout(go, ms); });
  window.__skinMisc = { SCREENS, head, layer, tvc, M, ic, esc, shown, px, later };
})();
