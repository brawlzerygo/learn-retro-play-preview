window.skC = window.skC || ((e, c, on = true) => { if (e && e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); });   // change a class only when it differs: a same-value change still wakes every observer
window.skLater = window.skLater || (fn => { let on = 0; return () => { if (on) return; on = 1; const run = () => { on = 0; fn(); };
  if (document.querySelector('#s-duel.on')) setTimeout(run, 250); else requestAnimationFrame(run); }; });   // see js/skin.js (the skin files load in any order)
// Learn Retro Play, refreshed look (preview only; see js/skin.js): Pick your deck, the loading screen and the results screen,
// built from the mock-ups (mockups/ui-revamp: deck, load, results). The real screens stay underneath and keep every job: what is
// drawn here either restyles the real buttons (css/skin-deck.css) or passes its click to them (data-c).
(function () {
  const M = () => document.documentElement.classList.contains('m');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  const px = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const CROPS = () => new Set([...(self.TILE_ART || []), ...(self.CUT_ART || [])].map(Number));
  const artBg = id => CROPS().has(+id) ? `background:#000 url(assets/art/${id}.webp) center/cover` : `background:#000 url(img/${id}.webp) 50% 30%/135% auto`;
  // The mock-up's wooden TV with its control strip: at the side on the web (the screen gives up 118px), along the bottom when asked
  // (grow: the set gets taller; else the screen gives up the strip's height). b scales the frame like the mock-up's own factor.
  function tv(x, y, w, h, o) {
    const m = M(), b = o.b || 1, bi = o.bi || 22 * b, si = o.si || 38 * b, side = !m && o.ctl !== 'bottom', P = side ? 118 : (m ? 30 : 60), k = side ? 54 : P * .62;
    let sw = w - 2 * si, sh = h - 2 * si, th = h, bh = h - 2 * bi;
    if (side) sw -= P; else if (o.grow) { th += P; bh += P; } else sh -= P;
    const kn = d => `<div class="kn" style="width:${k}px;height:${k}px;transform:rotate(${d}deg)"></div>`, bt = n => Array.from({ length: n }, () => `<div class="bt" style="width:${side ? 34 : P * .5}px;height:${side ? 12 : P * .22}px"></div>`).join(''), led = `<div class="led" style="width:${m ? 7 : 11}px;height:${m ? 7 : 11}px"></div>`;
    const ctl = side ? `<div class="tvc side" style="${px(si + sw, si + 14, P, sh - 28)}">${kn(0)}${kn(55)}<div class="gr"></div>${bt(1)}${bt(1)}${led}</div>`
      : `<div class="tvc bot" style="${px(si + 8, si + sh + (m ? 3 : 6), sw - 16, P)}">${m ? '' : '<div class="br">LEARN RETRO</div>'}<div class="gr"></div>${bt(m ? 2 : 3)}${kn(0)}${kn(55)}${led}</div>`;
    return `<div class="tv ${o.cls || ''}" style="${px(x, y, w, th)};${o.r ? `border-radius:${o.r}px` : ''}"><div class="bez" style="${px(bi, bi, w - 2 * bi, bh)};${o.br ? `border-radius:${o.br}px` : ''}"></div><div class="scr" style="${px(si, si, sw, sh)};${o.sr ? `border-radius:${o.sr}px;` : ''}${o.bg || ''}">${o.inner || ''}</div>${ctl}</div>`;
  }
  const layer = (s, cls) => { let d = s.querySelector(':scope > .' + cls); if (!d) { d = document.createElement('div'); d.className = 'skh skv ' + cls; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = document.querySelector(k.dataset.c); if (r) r.click(); }); } return d; };

  /* ---------- LOADING (mock-up: load). The game's own words and its coin toss sit on the TV screen. ---------- */
  let tick = 0;
  function load() {
    const s = document.getElementById('s-load'); if (!s) return;
    const m = M(), state = 'v1|' + m; const d = layer(s, 'skl'); skC(s, 'skd2'); skC(s, 'lng', (document.getElementById('loadTxt')?.textContent || '').trim().length > 17);
    if (d.dataset.state !== state) { d.dataset.state = state;
      const b = m ? .42 : 1, inner = `<div class="osd" style="left:${30 * b}px;top:${24 * b}px;font-size:${26 * b}px">REW</div><div class="osd ctr" style="right:${30 * b}px;top:${24 * b}px;font-size:${26 * b}px">0:07:31</div>
        <div style="position:absolute;left:0;right:0;top:36%;z-index:2"><div class="stripes" style="height:${46 * b}px"></div></div>
        <div class="lbar" style="left:20%;right:20%;bottom:${60 * b}px;height:${18 * b}px;border:${3 * b}px solid #fff6e8"><i></i></div>`;
      d.innerHTML = m ? tv(10, 250, 370, 290, { b, r: 22, bg: 'background:#101a3a', inner }) : tv(370, 110, 1180, 800, { b, bg: 'background:#101a3a', inner }); }
    // the tape counter runs back only while the screen is up
    const on = s.classList.contains('on');
    if (on && !tick) { let n = 451; const c = () => d.querySelector('.ctr'); const bar = d.querySelector('.lbar i'); if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      tick = setInterval(() => { if (!s.classList.contains('on') || document.hidden) return; n = n > 0 ? n - 1 : 451; const e = c(); if (e) e.textContent = `0:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; }, 110); }
    else if (!on && tick) { clearInterval(tick); tick = 0; }
  }

  /* ---------- RESULTS (mock-up: results). The result goes on the TV; numbers, review and keys are the real ones, restyled. ---------- */
  function results() {
    const s = document.getElementById('s-results'); if (!s) return; const hero = s.querySelector('#resHero'); if (!hero || !hero.children.length) return;
    const m = M(), cap = (hero.querySelector('.cap')?.textContent || '').trim(), big = (hero.querySelector('.disp')?.textContent || '').trim(), why = (hero.querySelector('p')?.textContent || '').trim(), lose = hero.classList.contains('lose');
    // the picture is the player's deck picture, as the deck screen shows it
    const yd = window.__lr && window.__lr.D && window.__lr.D.youDeck, col = document.querySelector('#dkCols .dcol[data-side=you]'), ci = col && col.querySelector('i[style*=webp]');
    const id = ci && (!yd || (col.querySelector('b')?.textContent || '') === yd.name) ? 'background-color:#000;' + ci.getAttribute('style') : artBg((yd && yd.main && yd.main[0]) || 72989439);
    const xb = document.querySelector('#resXp'), xp = shown(xb) ? (xb.querySelector('.xptot b')?.textContent || '').trim() : '';
    const state = [m, cap, big, why, lose, id, xp].join('|'); const d = layer(s, 'skr'); skC(s, 'skd2');
    if (d.dataset.state === state) return; d.dataset.state = state;
    const b = m ? .4 : 1, inner = `<div class="osd" style="left:${26 * b}px;top:${20 * b}px;font-size:${22 * b}px">${esc(cap.toUpperCase())}</div>${xp ? `<div class="osd" style="right:${26 * b}px;top:${20 * b}px;font-size:${22 * b}px;color:#ffb21f">${esc(/xp/i.test(xp) ? xp : xp + ' XP')}</div>` : ''}
      <div style="position:absolute;left:0;right:0;top:${54 * b}%;z-index:2"><div class="stripes" style="height:${30 * b}px"></div></div>
      <h1 class="${lose ? 'lose' : ''}" style="left:0;right:0;text-align:center;bottom:${150 * b}px;font-size:${(big.length > 8 ? 112 : 150) * b}px;text-shadow:0 ${7 * b}px 0 ${lose ? '#1f4f8a' : '#c2410c'},0 ${14 * b}px 0 ${lose ? '#0b1c33' : '#3a1407'}">${esc(big.toUpperCase())}</h1>
      <p style="left:${m ? 10 : 40}px;right:${m ? 10 : 40}px;text-align:center;bottom:${m ? 37 : 92}px;font-size:${m ? 10 : 24}px">${esc(why)}</p>`;
    d.innerHTML = m ? tv(10, 14, 370, 270, { b, bi: 12, si: 20, r: 22, br: 16, sr: 14, bg: id, inner }) : tv(40, 40, 1100, 810, { b, bg: id, inner });
  }


  /* ---------- PICK YOUR DECK (mock-ups: deckA on the web, deck on phones). The real search, tabs and deck rows stay and are restyled in
     css/skin-deck.css (the rows become tapes on shelves); the header, the TV with the picked deck and the keys under it are drawn here and
     pass their clicks to the real buttons. ---------- */
  const txt = e => ((e && e.textContent) || '').trim();
  function deckIds(key) {
    try { const F = window.FORMATS || {}, sel = (window.__lr && window.__lr.SEL) || JSON.parse(localStorage.getItem('lrplay:sel') || '{}');
      const fs = [sel.fmt, ...Object.keys(F)].filter(f => F[f]);
      for (const f of fs) { const d = (F[f].decks || []).find(x => (x.key || x.name) === key); if (!d) continue;
        let main = d.main; if (Array.isArray(d.versions)) { let pick; try { pick = JSON.parse(localStorage.getItem('lrplay:ver') || '{}')[key]; } catch (e) {} const v = d.versions.find(x => x && (x.id === pick || x.key === pick || x.name === pick)) || d.versions[pick]; if (v && Array.isArray(v.main)) main = v.main; }
        return Array.isArray(main) ? main : []; } } catch (e) {}
    return [];
  }
  function deck() {
    const s = document.getElementById('s-deck'); if (!s || !s.classList.contains('on')) return;
    const m = M(), q = x => s.querySelector(x);
    // each tape's small line: the tier and the card count, from the real row
    s.querySelectorAll('.dk-list .dk[data-deck] > .dkm').forEach(k => { if (k.dataset.sm != null) return; const r = k.parentElement, tier = txt(r.querySelector('.tags .tg')), n = (txt(r.querySelector('.pl')).match(/\d+/) || [''])[0];
      k.dataset.sm = [tier, n && n + ' cards'].filter(Boolean).join(' · '); k.dataset.sp = [tier.toUpperCase(), n].filter(Boolean).join(' · '); });
    let d = s.querySelector(':scope > .skdk');
    if (!d) { d = document.createElement('div'); d.className = 'skh skp skv skdk'; const bg = s.querySelector(':scope > .menubg'); (bg || s.firstChild).after(d);
      d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k || k.classList.contains('off')) return;
        if (k.dataset.c === 'level') { const on = s.querySelector('#mdFoot .lvls button.on'), nx = (on && on.nextElementSibling) || s.querySelector('#mdFoot .lvls button'); if (nx) nx.click(); return; }   // the Level key steps to the next level
        const r = document.querySelector(k.dataset.c); if (r) r.click(); }); }
    skC(s, 'skd3'); skC(d, 'm', m);
    const ready = s.classList.contains(m ? 'mready-on' : 'ready'), lb = q('#lockBar'), lk = lb && !lb.hidden ? lb.querySelector('.lk') : null;
    const lockOff = !lk || lk.disabled || lk.classList.contains('ghost');
    const key = ready ? { t: 'Duel', c: '#duelGo', off: !!q('#duelGo.off') } : { t: !lk || lockOff ? 'Pick a deck' : lk.matches('[data-lock]') ? 'Lock in this deck' : txt(lk).replace(/\s*→$/, ''), c: '#lockBar .lk', off: lockOff };
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => txt(x).toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const sel = q('#deckList .dk.sel[data-deck]'), mys = q('#deckList .mysrow.on');
    const lvl = txt(q('#mdFoot .lvls button.on'));
    let html, state;
    if (m) {
      const opp = !!q('#mdTabs button.op.on'), title = ready ? 'Ready to duel' : opp ? "Pick the opponent's deck" : 'Pick your deck';
      s.querySelectorAll('#mdTabs button').forEach(b => skC(b, 'nopick', txt(b.querySelector('b')) === 'Choose'));
      state = JSON.stringify(['m', title, key, lvl, !!q('#mdList')]);
      html = () => `<div class="mh">${esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div>
        <div class="foot"><div style="display:flex;gap:8px">${q('#mdList') ? `<div class="k sm" data-c="#mdList" style="flex:1;justify-content:center">${ic('list')}Deck list</div>` : ''}${lvl ? `<div class="k sm" data-c="level" style="flex:1;justify-content:center">Level: ${esc(lvl)}</div>` : ''}</div>
        <div class="k o${key.off ? ' off' : ''}" data-c="${key.c}" style="height:56px;justify-content:center;font-size:19px">${esc(key.t)}</div></div>`;
    } else {
      const col = sd => q(`#dkCols .dcol[data-side=${sd}]`), info = sd => { const c = col(sd); return { sd, lab: sd === 'cpu' ? 'Opponent' : 'Your deck', st: !c ? 'idle' : c.classList.contains('locked') ? 'locked' : c.classList.contains('live') ? 'live' : 'idle', name: txt(c && c.querySelector('.seat b')), art: (c && c.querySelector('.seat i[style]') ? c.querySelector('.seat i').getAttribute('style') : ''), meta: txt(c && c.querySelector('.big .mu')), list: !!(c && c.querySelector('[data-list]')) }; };
      const you = info('you'), cpu = info('cpu'), live = you.st === 'live' ? you : cpu.st === 'live' ? cpu : null;
      const title = ready ? 'Ready to duel' : live === cpu ? "Pick the opponent's deck" : 'Pick your deck';
      const head = `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${esc(cr.join(' · '))}</div><div class="ttl">${esc(title)}</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${fs ? `<div class="k" data-c="#fsCorner">${ic('full')}Full screen</div>` : ''}${acct ? `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>`;
      if (ready) {
        state = JSON.stringify(['wr', title, acct, fs, you, cpu]);
        const one = (x, i) => { const c = `#dkCols .dcol[data-side=${x.sd}]`, fz = x.name.length > 22 ? 40 : x.name.length > 14 ? 52 : 64;
          return tv(40 + i * 950, 128, 890, 660, { bg: 'background-color:#000;' + x.art, inner: `<div class="osd" style="left:26px;top:20px;font-size:22px">${esc(x.lab.toUpperCase())}</div><div class="osd" style="right:26px;top:20px;font-size:22px;color:#ffb21f">LOCKED IN</div>
            <h1 style="left:30px;right:30px;bottom:150px;font-size:${fz}px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</h1><p style="left:32px;right:30px;bottom:108px;font-size:20px">${esc(x.meta)}</p>
            <div style="position:absolute;z-index:2;left:30px;bottom:34px;display:flex;gap:12px">${x.list ? `<div class="k sm" data-c="${c} [data-list]">${ic('list')}See list</div>` : ''}<div class="k sm" data-c="${c} [data-chg]">Change deck</div></div>` }); };
        html = () => head + one(you, 0) + one(cpu, 1) + `<div class="vs">VS</div>`;
      } else {
        const lab = live === cpu ? 'OPPONENT' : 'YOUR DECK', dkey = sel ? sel.dataset.deck : '', ids = sel ? deckIds(dkey).slice(0, 40) : [];
        const name = sel ? txt(sel.querySelector('.nm')) : mys ? 'Mystery deck' : 'Pick a deck', tier = sel ? txt(sel.querySelector('.tags .tg')).toUpperCase() : '';
        const line = sel ? (txt(sel.querySelector('.vchip span')) ? txt(sel.querySelector('.vchip span')) + ' · ' : '') + txt(sel.querySelector('.pl')) : mys ? txt(mys.querySelector('.mute')) : 'Pick a tape from the shelf to see its cards here.';
        const art = sel ? sel.querySelector('.strip').getAttribute('style') : mys ? mys.querySelector('.strip').getAttribute('style') + ';background-size:cover;background-position:center' : '', canList = !!(lb && !lb.hidden && lb.querySelector('[data-list]'));
        const seat = x => x === live ? `<div class="k sm o seat">${esc(x.lab)}</div>` : x.st === 'locked' ? `<div class="k sm seat" data-c="#dkCols .dcol[data-side=${x.sd}] [data-chg]" title="Change this deck"><i style="${x.art}"></i><span>${esc(x.lab)}: <b>${esc(x.name)}</b></span><u>Change</u></div>` : `<div class="k sm d seat off">${esc(x.lab)}</div>`;
        state = JSON.stringify(['w', title, acct, fs, you, cpu, lab, dkey, name, tier, line, art, key, canList, ids.length]);
        html = () => head + `<div class="seats">${seat(you)}${seat(cpu)}</div>` + tv(1210, 128, 670, 790, { ctl: 'bottom', grow: 1, bi: 20, si: 34, bg: 'background:#17110d', cls: 'pick', inner: `
          <div class="osd" style="left:22px;top:16px;font-size:17px">${lab}</div><div class="osd" style="right:22px;top:16px;font-size:17px;color:#ffb21f">${esc(tier)}</div>
          <div class="nm" style="position:absolute;left:24px;right:24px;top:52px;z-index:2;font-size:${name.length > 24 ? 28 : 38}px;font-weight:700">${esc(name)}</div>
          ${ids.length ? `<div class="grid"${canList ? ' data-c="#lockBar [data-list]" title="See the full list"' : ''}>${ids.map(id => `<div style="background-image:url(img/${+id}.webp)"></div>`).join('')}</div>` : art ? `<div class="face"${canList ? ' data-c="#lockBar [data-list]"' : ''} style="${art}"></div>` : `<div class="face none">${ic('cards')}</div>`}
          <div class="line">${esc(line)}${canList ? ` <u data-c="#lockBar [data-list]">See the full list</u>` : ''}</div>
          <div class="k o${key.off ? ' off' : ''}" data-c="${key.c}" style="position:absolute;z-index:2;left:24px;right:24px;bottom:24px;height:58px;justify-content:center;font-size:20px">${esc(key.t)}</div>` });
      }
    }
    if (d.dataset.state !== state) { d.dataset.state = state; d.innerHTML = html(); }
  }
  window.__skDeck = deck;

  const go = () => { for (const f of [load, results, window.__skDeck]) try { f && f(); } catch (e) { console.warn('skin deck', e); } };
  window.__skDeckGo = go;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  const later = skLater(go); addEventListener('lr:show', go);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  addEventListener('resize', later);
})();
