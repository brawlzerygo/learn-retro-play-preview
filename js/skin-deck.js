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

  // the faded monsters behind a screen: hide the one that is already the picture on the panel, so it never shows twice (Zack, 2026-12-21)
  function noTwin(s, bg) {
    const id = (String(bg || '').match(/(\d+)\.webp/) || [])[1];
    for (const f of s.querySelectorAll(':scope > .menubg .fm')) { const v = id && f.style.backgroundImage.includes('/' + id + '.webp') ? 'hidden' : ''; if (f.style.visibility !== v) f.style.visibility = v; }
  }

  /* ---------- LOADING (mock-up: load). The game's own words and its coin toss sit on the TV screen. ---------- */
  let tick = 0;
  function load() {
    const s = document.getElementById('s-load'); if (!s) return;
    noTwin(s, document.getElementById('stage').style.getPropertyValue('--duel-cover') || '/72989439.webp');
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
    noTwin(s, id);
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
    /* Practice picks decks on this screen too (duel-simulator, Dec 7): html[data-dkpr] while it does */
    const PRK = document.documentElement.hasAttribute('data-dkpr'), RDY = PRK ? 'Decks picked' : 'Ready to duel';
    const key = ready ? { t: PRK ? 'Use these decks' : 'Duel', c: '#duelGo', off: !!q('#duelGo.off') } : { t: !lk || lockOff ? 'Pick a deck' : lk.matches('[data-rpgo]') ? 'Duel' : lk.matches('[data-lock]') ? 'Lock in this deck' : txt(lk).replace(/\s*→$/, ''), c: '#lockBar .lk', off: lockOff };
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => txt(x).toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const sel = q('#deckList .dk.sel[data-deck]')||q('#deckList')?.preview, mys = q('#deckList .mysrow.on, #deckList .rprow.sel');
    const lvl = document.documentElement.hasAttribute('data-dkon') ? '' : txt(q('#mdFoot .lvls button.on'));   // online room: no computer, so no level key
    let html, state;
    if (m) {
      const opp = !!q('#mdTabs button.op.on'), title = ready ? RDY : opp ? "Pick the opponent's deck" : 'Pick your deck';
      s.querySelectorAll('#mdTabs button').forEach(b => skC(b, 'nopick', txt(b.querySelector('b')) === 'Choose'));
      /* what was picked on Pick a mode and Pick your match, under the title (skin audit r2, 2026-12-06) */
      const SL = (window.__lr || {}).SEL, mb = q('#modeBadge b'), pick = SL && mb ? [({ goat: 'Goat', pc: 'Perfect Circle', edison: 'Edison' })[SL.fmt] || '', ((window.__lr || {}).modeTag && window.__lr.modeTag()) || (SL.bo3 ? 'Best of three' : 'Single duel'), txt(mb)].filter(Boolean).join(' · ') : '';
      state = JSON.stringify(['m', title, key, lvl, !!q('#mdList'), pick]);
      html = () => `<div class="mh${pick ? ' pk' : ''}"><span>${esc(title)}</span>${pick ? `<small class="pkc">${esc(pick)}</small>` : ''}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>
        <div class="foot"><div style="display:flex;gap:8px">${q('#mdList') ? `<div class="k sm" data-c="#mdList" style="flex:1;justify-content:center">${ic('list')}Deck list</div>` : ''}${lvl ? `<div class="k sm" data-c="level" style="flex:1;justify-content:center">Level: ${esc(lvl)}</div>` : ''}</div>
        <div class="k o${key.off ? ' off' : ''}" data-c="${key.c}" style="height:56px;justify-content:center;font-size:19px">${esc(key.t)}</div></div>`;
    } else {
      const col = sd => q(`#dkCols .dcol[data-side=${sd}]`), info = sd => { const c = col(sd); return { sd, lab: sd === 'cpu' ? 'Opponent' : 'Your deck', st: !c ? 'idle' : c.classList.contains('locked') ? 'locked' : c.classList.contains('live') ? 'live' : 'idle', name: txt(c && c.querySelector('.seat b')), art: (c && c.querySelector('.seat i[style]') ? c.querySelector('.seat i').getAttribute('style') : ''), meta: txt(c && c.querySelector('.big .mu')), list: !!(c && c.querySelector('[data-list]')) }; };
      const you = info('you'), cpu = info('cpu'), live = you.st === 'live' ? you : cpu.st === 'live' ? cpu : null;
      const title = ready ? RDY : live === cpu ? "Pick the opponent's deck" : 'Pick your deck';
      /* the mode badge under the title (Rapid Retro spec v3-badge; it went missing in the new look, put back 2026-12-06) */
      const mbE = q('#modeBadge'), mRap = !!(mbE && mbE.classList.contains('q')), mTx = txt(q('#modeBadge b'));
      const mb91 = mTx ? `<div class="mb91" style="display:inline-flex;align-items:center;gap:10px;background:#fbf4e4;color:#2a1c12;border:2px solid #2a1c12;border-radius:9px;padding:5px 12px 5px 6px;box-shadow:0 4px 0 #150d08;font:700 16px 'Space Grotesk'"><span style="display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:${mRap ? '#e3a008' : '#f0500f'};color:#fff7ec;border:2px solid #2a1c12"><svg viewBox="0 0 24 24" width="16" height="16"><use href="#i-${mRap ? 'zap' : 'swords'}"/></svg></span>${esc(mTx)}</div>` : '';
      const head = `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${cr.map((x, i) => !i && x === 'HOME' ? '<span class="skhome" data-home title="Back to the home screen">HOME</span>' : esc(x)).join(' · ')}</div><div style="display:flex;align-items:center;gap:18px"><div class="ttl">${esc(title)}</div>${mb91}<!--seats--></div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${self.skNav(fs)}${acct ? `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>`;
      if (ready) {
        state = JSON.stringify(['wr', mTx, title, acct, fs, you, cpu]);
        const one = (x, i) => { const c = `#dkCols .dcol[data-side=${x.sd}]`, fz = x.name.length > 22 ? 40 : x.name.length > 14 ? 52 : 64;
          return tv(40 + i * 950, 128, 890, 660, { bg: 'background-color:#000;' + x.art, inner: `<div class="osd" style="left:26px;top:20px;font-size:22px">${esc(x.lab.toUpperCase())}</div><div class="osd" style="right:26px;top:20px;font-size:22px;color:#ffb21f">LOCKED IN</div>
            <h1 style="left:30px;right:30px;bottom:150px;font-size:${fz}px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</h1><p style="left:32px;right:30px;bottom:108px;font-size:20px">${esc(x.meta)}</p>
            <div style="position:absolute;z-index:2;left:30px;bottom:34px;display:flex;gap:12px">${x.list ? `<div class="k sm" data-c="${c} [data-list]">${ic('list')}See list</div>` : ''}<div class="k sm" data-c="${c} [data-chg]">Change deck</div></div>` }); };
        html = () => head + one(you, 0) + one(cpu, 1) + `<div class="vs">VS</div>`;
      } else {
        const lab = live === cpu ? 'OPPONENT' : 'YOUR DECK', dkey = sel ? sel.dataset.deck : '', ids = sel ? (q('#deckList').previewCards||deckIds(dkey)).slice(0, 40) : [];
        const rpo = !!(mys && mys.matches('[data-rprow]')), name = sel ? txt(sel.querySelector('.nm')) : mys ? txt(mys.querySelector('.nm')) : 'Pick a deck', tier = sel ? txt(sel.querySelector('.tags .tg')).toUpperCase() : '';
        const line = sel ? (txt(sel.querySelector('.vchip span')) ? txt(sel.querySelector('.vchip span')) + ' · ' : '') + txt(sel.querySelector('.pl')) : rpo ? mys.dataset.line : mys ? txt(mys.querySelector('.mute')) : 'Pick a tape from the shelf to see its cards here.';
        const art = sel ? sel.querySelector('.strip').getAttribute('style') : rpo ? '' : mys ? mys.querySelector('.strip').getAttribute('style') + ';background-size:cover;background-position:center' : '', canList = !!(lb && !lb.hidden && lb.querySelector('[data-list]'));
        const seat = x => x === live ? `<div class="k sm o seat">${esc(x.lab)}</div>` : x.st === 'locked' ? `<div class="k sm seat" data-c="#dkCols .dcol[data-side=${x.sd}] [data-chg]" title="Change this deck"><i style="${x.art}"></i><span>${esc(x.lab)}: <b>${esc(x.name)}</b></span><u>Change</u></div>` : `<div class="k sm d seat off">${esc(x.lab)}</div>`;
        state = JSON.stringify(['w', mTx, title, acct, fs, you, cpu, lab, dkey, name, tier, line, art, key, canList, ids.length]);
        html = () => head.replace('<!--seats-->', `<div class="seats" style="position:static;margin-left:8px">${seat(you)}${document.documentElement.hasAttribute('data-dkon') ? '' : seat(cpu)}</div>`) + tv(1210, 128, 670, 790, { ctl: 'bottom', grow: 1, bi: 20, si: 34, bg: 'background:#17110d', cls: 'pick', inner: `
          <div class="osd" style="left:22px;top:16px;font-size:17px">${lab}</div><div class="osd" style="right:22px;top:16px;font-size:17px;color:#ffb21f">${esc(tier)}</div>
          <div class="nm" style="position:absolute;left:24px;right:24px;top:52px;z-index:2;font-size:${name.length > 24 ? 28 : 38}px;font-weight:700">${esc(name)}</div>
          ${ids.length ? `<div class="grid"${canList ? ' data-c="#lockBar [data-list]" title="See the full list"' : ''}>${ids.map(id => `<div style="background-image:url(img/${+id}.webp)"></div>`).join('')}</div>` : art ? `<div class="face"${canList ? ' data-c="#lockBar [data-list]"' : ''} style="${art}"></div>` : `<div class="face none">${ic(rpo ? 'layers' : 'cards')}</div>`}
          <div class="line"><span>${esc(line)}</span>${canList ? ` <u data-c="#lockBar [data-list]">See the full list</u>` : ''}</div>
          <div class="k o${key.off ? ' off' : ''}" data-c="${key.c}" style="position:absolute;z-index:2;left:24px;right:24px;bottom:24px;height:58px;justify-content:center;font-size:20px">${esc(key.t)}</div>` });
      }
    }
    if (d.dataset.state !== state) {
      /* only the level changed: rename the Level key in place, so the header and footer don't redraw and blink (Zack, 2026-12-08: "screen flickers... when changing difficulties") */
      const lk = d.querySelector('[data-c=level]');
      const was = d.dataset.state ? JSON.parse(d.dataset.state) : null, now = JSON.parse(state);
      if (m && lk && lvl && was && was.length === now.length && was.every((x, i) => i === 3 || JSON.stringify(x) === JSON.stringify(now[i]))) { lk.textContent = 'Level: ' + lvl; d.dataset.state = state; }
      else { d.dataset.state = state; d.innerHTML = html(); } }
  }
  window.__skDeck = deck;

  const go = () => { for (const f of [load, results, window.__skDeck]) try { f && f(); } catch (e) { console.warn('skin deck', e); } };
  window.__skDeckGo = go;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  const later = skLater(go); addEventListener('lr:show', () => { go(); setTimeout(go, 60); });   // again once the game has set the mode badge (it updates after lr:show)
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  addEventListener('resize', later);
})();

// the phone Deck Builder (skin audit r2, Zack's iPhone notes 2026-12-06):
// 1. (removed 2026-12-06, Zack: "just go back to the old fixed one"): the phone deck header is fixed again, made compact in css/skin-pop.css
// 2. phones add and remove by tapping: a + key on every card in Cards, and Your deck as one row per card with its count and - and + keys
//    (tapping a row still opens the card sheet: Read, Remove, Move to Side Deck). Drag stays on computers.
// 3. the deck screen's quick edit sheet gets a Read key
(() => {
  const ph = () => document.documentElement.classList.contains('m'), lr = () => window.__lr || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 2
  const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const MINUS = '<svg viewBox="0 0 24 24"><path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const kind = r => !r ? '' : r.k === 'spell' ? 'Spell' : r.k === 'trap' ? 'Trap' : r.k === 'fusion' ? 'Fusion' : r.k === 'synchro' ? 'Synchro' : 'Monster';
  const pool = () => { if (!ph() || !lr().bAdd) return; const p = document.getElementById('bPool'); if (!p) return;
    p.querySelectorAll('.pc[data-id]').forEach(pc => { if (pc.querySelector(':scope > .skadd')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'skadd'; b.setAttribute('aria-label', 'Add one copy'); b.innerHTML = PLUS; pc.appendChild(b); }); };
  /* Your deck on phones (Discord ask, Dec 7: "being able to see all your cards in one view like before was much better"; Zack picked C):
     the 1.90 grid, every card as art so the whole deck fits on screen. Tapping a card outlines it and opens a short sheet at the
     bottom (- / count / +, Read, To Side), so the grid stays in view. */
  const deckRows = () => { const d = document.getElementById('bDeck'); if (!d || !ph() || !lr().bRec) return; skC(d, 'skq');
    const dm = d.querySelector('.dropme:not(.sm)'); if (dm && !dm.dataset.sk) { dm.dataset.sk = 1; dm.innerHTML = '<b>No cards yet</b><span>Tap + on a card in Cards to add it.</span>'; }
    if (QS.id) qsDraw(); };
  const QS = { id: null, z: '' };
  const qsLimit = c => c.b === 'F' ? 0 : c.b === 'L' ? 1 : c.b === 'S' ? 2 : 3;
  const qsClose = () => { QS.id = null; document.getElementById('skqs')?.remove(); document.querySelectorAll('#bDeck .x.skqon').forEach(x => x.classList.remove('skqon')); };
  const qsDraw = () => { const d = document.getElementById('bDeck'); if (!d || !QS.id) return qsClose();
    const all = [...d.querySelectorAll('.r10 .x[data-id]')].filter(x => x.dataset.id === QS.id);
    const here = all.filter(x => (x.closest('.sidez') || x.dataset.s === 'side' ? 'side' : 'main') === QS.z);
    if (!here.length) return qsClose();
    d.querySelectorAll('.x.skqon').forEach(x => x.classList.remove('skqon')); here[0].classList.add('skqon');
    const c = lr().bRec(QS.id) || {}, lim = qsLimit(c), side = QS.z === 'side', sideN = d.querySelectorAll('.sidez .x[data-id]').length;
    const limTx = c.b === 'L' ? 'Limited: up to 1' : c.b === 'S' ? 'Semi-Limited: up to 2' : 'Up to 3';
    let el = document.getElementById('skqs'); if (!el) { el = document.createElement('div'); el.id = 'skqs'; document.body.appendChild(el); }
    el.innerHTML = `<div class="h"></div><div class="top"><img src="img/${+QS.id}.webp" alt=""><div class="tx"><b>${esc(c.n || '')}</b><span class="ty">${esc(kind(c))}${c.sub && c.sub !== 'Normal' ? ' · ' + esc(c.sub) : ''}${side ? ' · Side Deck' : ''}</span><small>${limTx}</small></div></div>
      <div class="skqr"><button type="button" class="mn" data-qs="-" aria-label="Remove one copy">${MINUS}</button><div class="skqc">${here.length}<small>of ${lim}</small></div><button type="button" class="pl" data-qs="+" aria-label="Add one copy" ${all.length >= lim ? 'disabled' : ''}>${PLUS}</button>
      <button type="button" class="g" data-qs="read">Read</button><button type="button" class="g" data-qs="${side ? 'tomain' : 'toside'}" ${!side && sideN >= 15 ? 'disabled' : ''}>${side ? 'To Main' : 'To Side'}</button></div>`; };
  let qsPass = false;
  document.addEventListener('click', e => { if (!e.target.closest || qsPass) return;
    const q = e.target.closest('#skqs [data-qs]'); if (q) { e.stopPropagation(); e.preventDefault(); const a = q.dataset.qs, id = QS.id, side = QS.z === 'side';
      if (a === 'x') return qsClose();
      if (a === '-') lr().bRemove(id, side ? 'side' : 'main');
      else if (a === '+') lr().bAdd(id, side ? 'side' : undefined);
      else if (a === 'toside') { lr().bRemove(id, 'main'); lr().bAdd(id, 'side'); }
      else if (a === 'tomain') { lr().bRemove(id, 'side'); lr().bAdd(id); }
      else if (a === 'read') { const x = document.querySelector('#bDeck .x.skqon'); qsClose(); if (x) { qsPass = true; try { x.click(); } finally { qsPass = false; } } return; }
      setTimeout(qsDraw, 30); return; }
    const x = ph() && e.target.closest('#bDeck .r10 .x[data-id]');
    if (x) { e.stopPropagation(); e.preventDefault(); const z = x.closest('.sidez') || x.dataset.s === 'side' ? 'side' : 'main';
      if (QS.id === x.dataset.id && QS.z === z) return qsClose(); QS.id = x.dataset.id; QS.z = z; return qsDraw(); }
    if (QS.id && !e.target.closest('#skqs')) qsClose(); }, true);
  addEventListener('lr:show', () => { if (QS.id) qsClose(); });
  document.addEventListener('click', e => { if (!e.target.closest) return;
    const a = e.target.closest('#bPool .skadd'); if (a) { e.stopPropagation(); e.preventDefault(); lr().bAdd(a.closest('[data-id]').dataset.id); return; }
    const k = e.target.closest('#bDeck .skm'); if (k) { e.stopPropagation(); e.preventDefault(); const row = k.closest('.skr'), sd = row.dataset.s === 'side';
      if (k.dataset.q === '+') lr().bAdd(row.dataset.id, sd ? 'side' : undefined); else lr().bRemove(row.dataset.id, sd ? 'side' : 'main'); } }, true);
  // 3
  const qe = () => { const m = document.getElementById('qeMenu'); if (!m || !ph() || m.querySelector('.skread')) return; const row = [...m.querySelectorAll('.qbtns')].pop(); if (!row) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gb sm skread'; b.dataset.q = 'read'; b.innerHTML = 'Read card<span class="shine"></span>'; row.prepend(b); };
  const arm = () => { const p = document.getElementById('bPool'), d = document.getElementById('bDeck');
    if (p) new MutationObserver(pool).observe(p, { childList: true }); if (d) new MutationObserver(deckRows).observe(d, { childList: true, subtree: true });
    new MutationObserver(skLater(qe)).observe(document.getElementById('stage') || document.body, { childList: true, subtree: true });
    pool(); deckRows(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm); else arm();
})();
