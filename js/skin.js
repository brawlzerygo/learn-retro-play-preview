// the home screen's nav keys on every screen's header (Zack, 2026-12-07: "needs to match the home screen nav bar"): Full screen, Install app, Dark
self.skNav = () => { const fc = document.querySelector('#fsCorner'), fs = !!fc && !fc.hidden, I = n => `<svg viewBox="0 0 24 24"><use href="#i-${n}"/></svg>`, ins = document.querySelector('#instTop');
  return `${fs ? `<div class="k" data-c="#fsCorner">${I('full')}Full screen<kbd>F</kbd></div>` : ''}${ins && !ins.hidden ? `<div class="k inst" data-c="#instTop">${I('mdown')}Download</div>` : ''}<div class="k dkk" data-c="#dkTgl"><span class="dk0">${I('moon')}Dark</span><span class="dk1">${I('sun')}Light</span></div>${document.querySelector("#s-settings.on") ? "" : `<div class="k" data-c="#s-title .hk[data-go=settings]">${I("cog")}Settings</div>`}`; };
window.skC = window.skC || ((e, c, on = true) => { if (e && e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); });   // change a class only when it differs: a same-value change still wakes every observer
// redraw scheduler for the skin's screen overlays (skin audit, 2026-12-06): on menus a change is redrawn before the next paint, so a new
// screen never shows a frame of the game's own Back key or a missing tab bar; in a duel (where nothing of ours shows) a slow throttle keeps phones cool
window.skLater = window.skLater || (fn => { let on = 0; return () => { if (on) return; on = 1; const run = () => { on = 0; fn(); };
  if (document.querySelector('#s-duel.on')) setTimeout(run, 250); else requestAnimationFrame(run); }; });
// the Friends key, right beside the profile key on web headers (Zack, 2026-12-10: "lets get friends tab right next to profile tab on web"); js/friends.js draws it
window.skFr = ph => (self.lrFriends && self.lrFriends.keyHtml && (ph || !document.documentElement.classList.contains('m')) ? self.lrFriends.keyHtml() : '');   // ph: the phone home's header draws it too (Zack, 2026-12-10: "Yes, add on phone")
// the account key on every screen: signed in, a cream key with the player's picture and username (Zack, 2026-12-07); signed out, the orange Sign in key
window.skAk = name => { const f = document.querySelector('.acctk.in .abadge.xvring'), n = f && document.querySelector('.acctk.in .anm'); if (f && n) return { c: 'k ak akx', h: f.outerHTML + n.outerHTML };   // rank frame + level (Zack, Dec 7)
  const b = document.querySelector('.acctk.in .abadge'); return b ? { c: 'k ak', h: b.outerHTML + '<span>' + name + '</span>' } : { c: 'k o', h: name }; };
// the account key toggles its menu (Zack, 2026-12-07): the menu closes on any press outside it and the game only spares its own key,
// so a press on our copy of the key closed the menu and the click opened it again; keep that press from the outside check
if (!window.skAkT) { window.skAkT = 1; addEventListener('pointerdown', e => { if (document.querySelector('.acmenu') && e.target.closest && e.target.closest('[data-c*="acctk"]')) e.stopPropagation(); }, true); }
// Learn Retro Play: the refreshed look's background (visual-design, 2026-12-06). Loaded only with css/skin.css (see index.html).
// Swaps each menu's faded monsters for the "TV tube" background: the same monsters, as art, behind scanlines.
(function () {
  const build = m => {
    const ids = [...m.querySelectorAll('.rwm img')].map(i => (i.getAttribute('src') || '').match(/(\d+)\.webp/)?.[1]).filter(Boolean).slice(0, 3);
    const old = m.querySelector('.xbg'); if (old && old.dataset.ids === ids.join()) return; if (old) old.remove();
    const d = document.createElement('div'); d.className = 'xbg' + (document.documentElement.classList.contains('m') ? ' mm' : '');
    d.dataset.ids = ids.join(); d.innerHTML = ids.map((a, i) => `<div class="fm fm${i}" style="background-image:url(assets/art/${a}.webp)"></div>`).join('') + '<div class="ov"></div><div class="vg"></div>';
    m.prepend(d);
  };
  // The menu containers are part of index.html. Only their picture lists
  // change at startup or midnight. Card and HUD changes are unrelated.
  const init = () => document.querySelectorAll('.menubg').forEach(m => {
    build(m);
    new MutationObserver(() => build(m)).observe(m, { childList: true, subtree: true });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// Home keeps the shared header and footer. The game supplies the active deck and navigation.
(function () {
  const M = () => document.documentElement.classList.contains('m');
  // 1.92 home (Zack, 2026-12-07: "Yeah, I love it"; mockups/home-192/): Ranks takes learnretro.com's tile, the header keeps Full screen, Install app, Dark and the profile key
  const N = () => document.documentElement.classList.contains('h192');
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  // Dark mode for the menus (a player's suggestion, 2026-12-07): the moon / sun key on the home screen
  const DK = () => document.documentElement.classList.contains('skdark');
  const setDK = on => { document.documentElement.classList.toggle('skdark', on); try { localStorage.setItem('lrplay:dark', on ? '1' : '0'); } catch (e) {} draw(); };
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  // Add to home screen: the skin's CSS hides the old #a2hs row, so read its hidden flag (game.js sets it: phones only, not installed) (Zack, 2026-12-13: "need that to be on the browser version again, and disappear once added to home screen")
  const a2On = () => { const e = document.querySelector('#a2hs'); return !!e && !e.hidden; };
  // the phone home's top bar, option C (Zack, 2026-12-10: "yes love it, build it"; play/mockups/topnav, shots c2-*): logo, Welcome back and the
  // name, the level chip (tap: a menu with your XP, Profile, Settings and a Dark mode switch), Friends (signed in), the bell (My reports replies), an XP bar
  const TN = { open: false, leave: null };
  function closeProfile() {
    if (TN.leave) return TN.leave();
    TN.open = false;
    draw();
  }
  addEventListener('keydown', e => {
    if (TN.open && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeProfile(); }
  }, true);
  const tnMe = () => { try { return self.lrMe ? self.lrMe() : null; } catch (e) { return null; } };
  const tnFr = () => { const h = skFr(1); if (!h) return null; const n = +((h.match(/<b>(\d+)<\/b>/) || [])[1] || 0), r = +((h.match(/class="frrq"[^>]*>(\d*)</) || [])[1] || 0); return { n, r }; };
  const tnRep = () => { try { return self.lrRep ? self.lrRep.n() : 0; } catch (e) { return 0; } };
  const tnState = () => JSON.stringify([TN.open, tnMe(), tnFr(), tnRep(), DK()]);
  function tnBar() {
    const me = tnMe() || { s: false, level: 1, into: 0, need: 1, name: '', pic: '' }, fr = tnFr(), rep = tnRep(), pct = Math.max(0, Math.min(100, Math.round(100 * me.into / (me.need || 1))));
    const e = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])), num = n => Number(n).toLocaleString('en-US');
    const ring = `<span class="tnpf" style="--p:${pct}%"><i${me.pic ? ` class="pic" style="${me.pic}"` : ''}>${me.pic ? '' : ic('user')}</i></span>`;
    const pic = `<span class="tnme" style="--p:${pct}%"><i${me.pic ? ` class="pic" style="${me.pic}"` : ''}>${me.pic ? '' : ic('user')}</i></span>`;
    const menu = !TN.open ? '' : `<div class="tnscrim" data-tnx></div><div class="tnmn"><div class="tnmh">${pic}<div style="min-width:0"><b>${me.s ? e(me.name || 'You') : 'Guest'}</b><small>Level ${me.level} · ${num(me.into)} / ${num(me.need)} XP</small><span class="tnmx"><i style="width:${pct}%"></i></span></div></div>
      <a data-tnm="profile">${ic('user')}<span>${me.s ? 'Profile' : 'Sign in'}</span>${ic('chev')}</a>${self.lrRep ? `<a data-bell>${ic('bell')}<span>My reports</span>${rep ? `<span class="tnmd">${rep}</span>` : ''}${ic('chev')}</a>` : ''}<a data-tnm="settings">${ic('cog')}<span>Settings</span>${ic('chev')}</a><a data-mode>${ic('moon')}<span>Dark mode</span><span class="tnsw${DK() ? ' on' : ''}"><i></i></span></a></div>`;
    return `<div class="mhd tnc"><div class="tnrow"><span class="tnlogo" data-c="#s-title .ttl-logo"><img src="assets/logo-t4.png"></span><div class="tnhi"><div class="s">${me.s ? 'Welcome back' : 'Welcome'}</div><div class="n">${me.s ? e(me.name || 'Duelist') : 'Guest'}</div></div>
      <button type="button" class="tnchip ic2" data-frk aria-label="Friends">${ic('users')}${fr?.r ? `<span class="tndot">${fr.r}</span>` : fr?.n ? `<span class="tndot gr">${fr.n}</span>` : ''}</button>
      <span class="tnchip pf${TN.open ? ' on' : ''}" data-lvm role="button" aria-label="Your profile, level and menu">${ring}<b>Lv ${me.level}</b>${rep ? `<span class="tndot">${rep}</span>` : ''}</span></div><div class="tnxp"><i style="width:${pct}%"></i></div>${menu}</div>`;
  }
  const contOf = () => { const c = document.querySelector('#mCont'); return c && !c.hidden ? (c.querySelector('b')?.textContent || '').replace(/^Continue:\s*/, '').trim() + '|' + (c.querySelector('i')?.textContent || '').trim() : ''; };
  const resOf = () => { const h = document.querySelector('#mHero.resume'); return h ? (h.querySelector('.s')?.textContent || '').trim() : null; };
  // 1.92 web header keys, left to right: Full screen, Install app, Dark, profile (Full screen first, so nothing leaves a gap when it hides)
  function webKeys(q, acct) {
    return `${shown(q('#fsTop')) ? `<div class="k" data-c="#fsTop">${ic('full')}Full screen<kbd>F</kbd></div>` : ''}${shown(q('#instTop')) ? `<div class="k inst" data-c="#instTop">${ic('mdown')}Download</div>` : ''}<div class="k" data-mode>${ic(DK() ? 'sun' : 'moon')}${DK() ? 'Light' : 'Dark'}</div><div class="k" data-c="#s-title .hk[data-go=settings]">${ic('cog')}Settings</div>${skFr()}<div class="${skAk(acct).c}" data-c="#s-title .hk.acctk">${skAk(acct).h}</div>`;
  }
  function draw() {
    if (!self.drawHybrid) return;
    const s = document.querySelector('#s-title'); if (!s) return;
    const q = x => s.querySelector(x), acct = (q('.acctk .anm')?.textContent || q('.acctk')?.textContent || '').trim() || 'Sign in', ver = (q('#verNum')?.textContent || '').trim();
    const state = [N(), M(), DK(), shown(q('#instTop')), shown(q('#fsTop')), shown(q('.hk[data-go=ranks]')), acct, ver, a2On(), contOf(), resOf(), !!skFr(1), M() ? tnState() : ''].join('|');
    let d = s.querySelector('.skh'); if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh'; s.appendChild(d); d.addEventListener('click', e => { if (e.target.closest('[data-mode]')) { setDK(!DK()); return; }
      if (e.target.closest('[data-lvm]')) { if (TN.open) closeProfile(); else { TN.open = true; draw(); } return; } if (e.target.closest('[data-tnx]')) { closeProfile(); return; }
      const tm = e.target.closest('[data-tnm]'); if (tm) { TN.open = false; draw(); const k = tm.dataset.tnm; if (k === 'settings') document.querySelector('#s-title .mgear')?.click(); else document.querySelector('#mTabs [data-tab=profile]')?.click(); return; }
      if (e.target.closest('[data-bell]')) { TN.open = false; draw(); if (self.lrRep) self.lrRep.open(); else document.querySelector('#mTabs [data-tab=profile]')?.click(); return; } const t = e.target.closest('[data-c]'); if (!t) return; const r = document.querySelector(t.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state;
    const links = [['book', 'learnretro.com'], ['yt', 'YouTube'], ['ig', 'Instagram'], ['tt', 'TikTok'], ['fb', 'Facebook'], ['xlogo', 'X'], ['dc', 'Discord']];
    const legal = `Fan-made and free. Yu-Gi-Oh! is a trademark of Shueisha and Konami; card names, text and art are Konami's. Not affiliated with Konami or 4K Media. <u data-c="#cfLegal">Full legal</u> · <u data-c="#s-title .cf-fine a.cf-l">Privacy</u>`;
    if (M()) d.innerHTML = `${tnBar()}
      <div style="position:absolute;left:16px;right:16px;top:600px;display:flex;flex-direction:column;gap:12px;padding-bottom:20px">
        ${a2On() ? `<div class="k o" data-c="#a2hs" style="height:64px;justify-content:flex-start;gap:14px"><span style="background:#fff7ec;color:#f0500f;border-radius:7px;padding:6px">${ic('addhome')}</span><span style="text-align:left;line-height:1.15">Add to home screen<small class="mono" style="display:block;font-size:10px;font-weight:400;opacity:.9">Full screen, opens like an app</small></span></div>` : ''}
        <div class="k d" data-c="#cfInvite" style="height:52px;justify-content:flex-start;gap:12px;padding:0 16px"><span style="display:grid;place-items:center">${ic('share2')}</span><span style="flex:1;text-align:left">Invite a friend</span><span style="display:grid;place-items:center;opacity:.7;transform:rotate(-90deg)">${ic('chev')}</span></div>   <!-- Invite a friend under the grid, a dark secondary row (share-the-game spec, v1.95) -->
        <div style="display:flex;gap:10px"><div class="k sm o" data-c="#cfReport" style="flex:1;justify-content:center">${ic('bug')}Report a problem</div><div class="k sm y" data-c="#cfIdea" style="flex:1;justify-content:center">${ic('bulb')}Suggest a feature</div></div>
        <div style="display:flex;gap:8px;justify-content:space-between">${links.map(([i], n) => `<div class="k sm d ic" data-c="#s-title .cf-links a:nth-child(${n + 1})">${ic(i)}</div>`).join('')}</div>
        <div class="ver" style="position:static">${ver}<b data-c="#verNotes">WHAT'S NEW</b><b data-c="#verRoad">ROADMAP</b><b data-c="#supOpen">SUPPORT LR</b></div>
        <div class="legal" style="position:static;font-size:10px">${legal}</div></div>`;
    else d.innerHTML = `<div class="sign" data-c="#s-title .ttl-logo" style="position:absolute;left:40px;top:26px"><img src="assets/logo-t4.png"><b>LEARN<i>RETRO</i></b><span class="mono" style="font-size:11px;letter-spacing:.2em;opacity:.7;align-self:flex-end;margin-bottom:6px">PLAY</span></div>
      <div class="gx" style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${webKeys(q, acct)}</div>
      <div class="fcon"></div>
      <span class="flbl" style="left:42px;top:934px">JOIN THE COMMUNITY</span>
      <div class="foot feq" style="left:40px;top:962px;width:1262px">${links.slice(N() ? 0 : 1).map(([i, t], n) => `<div class="k d" data-c="#s-title .cf-links a:nth-child(${n + (N() ? 1 : 2)})">${ic(i)}${t}</div>`).join('')}</div>
      <div class="foot fact" style="right:40px;top:960px"><div class="k o" data-c="#cfReport">${ic('bug')}Report a problem</div><div class="k y" data-c="#cfIdea">${ic('bulb')}Suggest a feature</div><div class="k" data-c="#cfInvite">${ic('share2')}Invite a friend</div></div>
      <div class="foot fbot" style="left:44px;right:44px;top:1046px"><div class="legal">${legal.split('<br>')[0]}</div><div class="ver">${ver}<b data-c="#verNotes">WHAT'S NEW</b><b data-c="#verRoad">ROADMAP</b><b data-c="#supOpen">SUPPORT LR</b></div>`;
    d.id = 'four';
    self.drawHybrid(d);
    if (self.supRe) self.supRe(d);
    TN.leave = null;
    const panel = d.querySelector('.tnmn');
    if (panel && self.lrHomePanel) TN.leave = self.lrHomePanel(panel, d.querySelector('.tnscrim'), () => {
      if (!panel.isConnected) return;
      TN.open = false;
      draw();
      if (document.activeElement !== document.body) return;
      d.querySelector('#hp .identity')?.focus({preventScroll:true});
    });
  }
  const go = () => { try { draw(); } catch (e) { console.warn('skin home', e); } };
  addEventListener('lr:home-ready', go, { once: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  new MutationObserver(skLater(go)).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  addEventListener('lr:show', go);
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
    let d = s.querySelector(':scope > .skp:not(.skr)');   // never the run screens' own overlay (skin-run.js): the two were removing each other's header on Random
    if (id === 's-mode' || id === 's-match') { const alt = s.querySelector(id === 's-mode' ? '#modeAlt' : '#matchAlt'); if (alt && !alt.hidden && alt.children.length) return draw91(id, s, alt, d); }
    const row = s.querySelector(SCREENS[id]), ok = row && !row.hidden && (id !== 's-random' || s.dataset.step === 'fmt');
    const tiles = ok ? [...row.querySelectorAll(':scope > .fmt')] : [];
    if (!tiles.length) { if (d) d.remove(); skC(s, 'skd', false); return; }
    const m = M(), n = tiles.length, H = s.clientHeight || 844;
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const list = tiles.map((t, i) => { const tg = (t.querySelector('.tg')?.textContent || '').trim(), soon = t.classList.contains('lock');
      return { t: t.querySelector('h3')?.textContent || '', sub: t.querySelector('p')?.textContent || '', art: t.querySelector('.art')?.style.backgroundImage || '', soon, pill: soon || /^\d*$/.test(tg) ? '' : tg.toUpperCase(), on: t.classList.contains('sel'), i: id === 's-match' && i === 1 ? 3 : i }; });
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => x.textContent.trim().toUpperCase()); if (cr[0] !== 'HOME') cr.unshift('HOME');
    const title = s.querySelector(':scope > .htitle')?.textContent || '';
    /* Random & Jank: its intro and Play as keys sit on a dark panel above the tiles, like Draft and Sealed (skin audit r3, 2026-12-06) */
    const rin = id === 's-random' ? s.querySelector('#rndBody > .dintro') : null, rpa = id === 's-random' ? s.querySelector('#rndBody > .r2row') : null;
    const compact = m && id==='s-random' && s.querySelector('#rndBody > .modeTop');
    const intro = compact ? '<div class="skintro slim">'+compact.outerHTML+'</div>' : rin || rpa ? `<div class="skintro">${rin ? `<p class="dintro">${esc(rin.textContent.trim())}</p>` : ''}${rpa ? rpa.outerHTML.replace(/data-pa="(\d+)"/g, `data-c='#rndBody .r2k[data-pa="$1"]'`) : ''}</div>` : '';
    const state = JSON.stringify([m, m ? H : 0, acct, fs, title, list, intro, !!skFr()]);
    if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh skp'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = k.dataset.c[0] === '>' ? [...s.querySelectorAll(SCREENS[id] + ' > .fmt')][+k.dataset.c.slice(1)] : document.querySelector(k.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state; skC(s, 'skd'); skC(d, 'm', m);
    const ih = intro ? (m ? 150 : 150) : 0;
    const w = m ? 358 : Math.min(620, Math.floor((1840 - 40 - (n - 1) * 28) / n)), h = m ? Math.min(250, Math.floor((H - 204 - ih - (n - 1) * 12) / n)) : (n > 3 ? 520 : 620) - ih, fz = m ? 20 : n > 3 ? 28 : 40;
    const cases = list.map((t, i) => `<div class="case rel${t.soon ? ' soon' : ''}${t.on ? ' on' : ''}" data-c=">${i}" style="width:${w}px;height:${h}px"><div class="sp" style="background:${COLS[t.i % 5]}"></div><div class="art" style='background-image:${t.art}'></div>${t.pill ? `<div class="pill">${esc(t.pill)}</div>` : ''}${t.soon ? '<div class="tape">COMING SOON</div>' : ''}
      <div class="lab"><span><b style="font-size:${fz}px">${esc(t.t)}</b>${t.sub ? `<small style="white-space:normal;line-height:1.35">${esc(t.sub)}</small>` : ''}</span></div></div>`).join('');
    d.innerHTML = m ? `<div class="mh">${esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div class="col">${intro}${cases}</div>`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${cr.map((x, i) => !i && x === 'HOME' ? '<span class="skhome" data-home title="Back to the home screen">HOME</span>' : esc(x)).join(' · ')}</div><div class="ttl">${esc(title)}</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${self.skNav(fs)}${acct ? skFr() + `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>
        <div class="body" style="top:170px">${intro}<div class="srow" style="justify-content:center">${cases}</div></div>`;
  }
  // v1.91 Pick a mode and Pick your match, from the approved round 3 mock-up (mockups/ui-revamp ?s=mode91, match91): art fills each tape, big text over it
  const POS = { 89631139: '50% 21%', 20932152: '50% 22%', 46986414: '50% 6%', 70781052: '50% 4%', 27288416: '50% 62%', 73580471: '50% 22%', 73915051: '50% 12%', 44508094: '50% 14%' };
  const STD = '#f0500f', RAP = '#e3a008', sv = (id, z) => `<svg viewBox="0 0 24 24" width="${z}" height="${z}"><use href="#i-${id}"/></svg>`;
  const ART91 = { 8000: 89631139, 4000: 20932152, draft: 46986414, sealed: 70781052, random: 27288416, tourney: 73580471 };   // the mock-up's art, always the full-bleed art file
  const bgOf = e => { const k = e?.dataset.lp || e?.dataset.mode; return ART91[k] ? `url(assets/art/${ART91[k]}.webp)` : (e?.querySelector('.art')?.style.backgroundImage || ''); }, posOf = b => POS[(b.match(/(\d{5,})\.webp/) || [])[1]] || '50% 20%';
  const over = (m, w, h, bgi, col, inner, o = {}) => { const sp = m ? 16 : 26; return `<div class="case rel${o.soon ? ' soon' : ''}" ${o.c ? `data-c='${o.c}'` : ''} style="width:${w}px;height:${h}px"><div class="sp" style="background:${col}"></div><div class="art" style='background-image:${bgi};background-position:${o.pos || posOf(bgi)}'></div><div class="gr" style="left:${sp}px;height:${o.gh || 62}%"></div>${o.pill ? `<div class="pill">${esc(o.pill)}</div>` : ''}${o.isNew ? `<div class="stk" ${m ? 'style="width:38px;height:38px;font-size:9px;right:8px;top:8px"' : ''}>NEW</div>` : ''}${o.soon ? '<div class="tape">COMING SOON</div>' : ''}
      <div class="ov91" style="left:${sp + (m ? 10 : (o.px || 26))}px;right:${m ? 8 : 20}px;bottom:${m ? 8 : (o.py || 22)}px">${inner}</div></div>`; };
  function draw91(id, s, alt, d) {
    if (!d) { d = document.createElement('div'); d.className = 'skh skp'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = k.dataset.c[0] === '>' ? [...s.querySelectorAll(SCREENS[id] + ' > .fmt')][+k.dataset.c.slice(1)] : document.querySelector(k.dataset.c); if (r) r.click(); }); }
    /* phones: H is the overlay's own height, between the safe area and the tab bar, so every tile fits without scrolling (skin audit r2, 2026-12-06) */
    const m = M(), H = m ? (d.clientHeight || 600) + 86 : s.clientHeight || 844, txt = (e, q) => (e.querySelector(q)?.textContent || '').trim();
    const acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const cr = [...s.querySelectorAll(':scope > .crumbs span')].map(x => x.textContent.trim().toUpperCase()); if (id === 's-mode' && cr[0] !== 'HOME') cr.unshift('HOME');
    if (id === 's-mode' && window.__lrOnline && self.__lr1931 && !cr.includes('COMPUTER')) cr.push('COMPUTER');   // the Duel step comes first (option A, Zack 2026-12-11)
    const title = id === 's-mode' ? (m && window.__lrOnline && self.__lr1931 ? 'Computer' : 'Pick a mode') : 'Pick your match', chipEl = s.querySelector('#modeChip');
    const state = JSON.stringify([m, m ? H : 0, acct, fs, !!skFr(), alt.innerHTML.length, alt.textContent, chipEl ? chipEl.textContent + chipEl.className : '']);
    if (d.dataset.state === state) return;
    d.dataset.state = state; skC(s, 'skd'); skC(d, 'm', m);
    let body = '', right = '';
    if (id === 's-mode') {
      const big = [...alt.querySelectorAll('.hm')].map(h => { const q = h.classList.contains('q'), tag = txt(h, '.hm-tag').toUpperCase(), col = q ? RAP : STD;
        const inner = `<div style="display:flex;align-items:center;gap:${m ? 8 : 16}px"><span style="flex:none;display:grid;place-items:center;width:${m ? 30 : 58}px;height:${m ? 30 : 58}px;border-radius:${m ? 7 : 9}px;background:${col};color:#fff7ec;border:2px solid #2a1c12;text-shadow:none">${sv(q ? 'zap' : 'swords', m ? 18 : 34)}</span><b style="font-size:${m ? 25 : 60}px;line-height:1">${esc(txt(h, '.hm-n'))}</b></div>
          <div style="display:flex;align-items:baseline;gap:${m ? 8 : 16}px;margin-top:${m ? 4 : 10}px"><span style="font:700 ${m ? 12 : 20}px 'Space Mono';letter-spacing:.12em;color:${q ? '#ffc94a' : '#ff8a4d'}">${esc(txt(h, '.hm-lp'))}</span><span style="font:700 ${m ? 8 : 12}px 'Space Mono';letter-spacing:.1em;opacity:.85">SINGLE DUEL | BEST OF THREE</span></div>
          <div style="font-size:${m ? 11.5 : 19}px;line-height:1.3;margin-top:${m ? 2 : 6}px">${esc(txt(h, '.hm-d'))}</div>`;
        return [h, col, inner, { pill: tag === 'LAST USED' ? tag : '', isNew: tag === 'NEW', c: `#modeAlt .hm[data-lp="${h.dataset.lp}"]` }]; });
      const more = [...alt.querySelectorAll('.al-m')].map((t, i) => [t, COLS[(i + 1) % 5], `<b style="display:block;font-size:${m ? 17 : 32}px;line-height:1.05">${esc(txt(t, 'b'))}</b><div style="font-size:${m ? 10.5 : 16}px;line-height:1.3;margin-top:${m ? 1 : 4}px;opacity:.95">${esc(txt(t, 'small'))}</div>`, { soon: t.classList.contains('soon'), c: `#modeAlt .al-m[data-mode="${t.dataset.mode}"]` }]);
      const colH = H - 86 - 78 - 16 /* room for the bottom row's rounded corners and shadow (skin r8) */, sh = Math.max(88, Math.min(112, Math.round(colH * .18))), bh = m ? Math.max(110, Math.min(196, Math.floor((colH - 62 - 2 * sh) / 2))) : 430;
      body = m ? `<div class="col" style="gap:12px">${big.map(b => over(m, 358, bh, bgOf(b[0]), b[1], b[2], { ...b[3], gh: 58 })).join('')}<div class="lbl" style="margin:4px 0 -6px 2px">MORE WAYS TO DUEL</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 10px">${more.map(t => over(m, 174, sh, bgOf(t[0]), t[1], t[2], { ...t[3], gh: 62 })).join('')}</div></div>`
        : `<div class="body" style="top:150px"><div class="srow" style="justify-content:center;gap:36px;margin-bottom:64px">${big.map(b => over(m, 884, 430, bgOf(b[0]), b[1], b[2], { ...b[3], gh: 56 })).join('')}</div><div class="lbl" style="margin-left:24px">MORE WAYS TO DUEL</div><div class="srow" style="justify-content:center;gap:28px">${more.map(t => over(m, more.length > 4 ? 340 : 430, 250, bgOf(t[0]), t[1], t[2], { ...t[3], gh: 55, px: 18, py: 16 })).join('')}</div></div>`;
    } else {
      const q = chipEl && chipEl.classList.contains('q');
      const chip = chipEl ? `<div class="chip91" style="display:inline-flex;align-items:center;gap:${m ? 8 : 12}px;background:#fbf4e4;color:#2a1c12;border:2px solid #2a1c12;border-radius:9px;padding:${m ? '5px 6px 5px 8px' : '7px 8px 7px 12px'};box-shadow:0 5px 0 #150d08;text-align:left"><span style="display:grid;place-items:center;width:${m ? 28 : 34}px;height:${m ? 28 : 34}px;border-radius:7px;background:${q ? RAP : STD};color:#fff7ec;border:2px solid #2a1c12">${sv(q ? 'zap' : 'swords', m ? 16 : 20)}</span><span><small style="display:block;font:700 ${m ? 8 : 10}px 'Space Mono';letter-spacing:.16em;opacity:.7">MODE</small><b style="font-size:${m ? 13 : 17}px">${esc(txt(chipEl, '.nc-t b'))}</b></span><div class="k sm" data-c="#modeChip [data-chg]" style="height:${m ? 32 : 38}px;font-size:${m ? 12 : 14}px;margin-left:${m ? 4 : 10}px">Change</div></div>` : '';
      const key = k => { const on = false /* never shown as picked: the player chooses each time (Zack, 2026-12-06) */, tr = k.dataset.m === 'bo3'; return `<div class="k ${m ? 'sm' : ''} ${on ? 'o' : ''}" data-c='#matchAlt .gg-k[data-f="${k.dataset.f}"][data-m="${k.dataset.m}"]' style="flex:1;justify-content:center;text-shadow:none;${m ? '' : 'height:58px;font-size:19px'}">${sv(tr ? 'trophy' : 'swords', m ? 16 : 20)}${esc(txt(k, '.gg-kt b'))}${on ? sv('check', m ? 14 : 18) : ''}</div>`; };
      const tiles = [...alt.querySelectorAll('.gg-t')].map(t => [t, t.style.getPropertyValue('--fc') || '#c2410c', `<b style="display:block;font-size:${m ? 30 : 64}px;line-height:1">${esc(txt(t, '.gg-n'))}</b><div style="font-size:${m ? 11.5 : 19}px;line-height:1.3;margin-top:${m ? 2 : 8}px">${esc(txt(t, '.gg-e'))}</div><div style="display:flex;gap:${m ? 8 : 14}px;margin-top:${m ? 8 : 16}px">${[...t.querySelectorAll('.gg-k')].map(key).join('')}</div>`, { pill: txt(t, '.gg-rdy').toUpperCase() }]);
      if (!tiles.length) { d.remove(); skC(s, 'skd', false); return; }
      const nT = tiles.length, tw = nT > 2 ? Math.floor((1800 - 36 * (nT - 1)) / nT) : 884;   // three formats since Perfect Circle (v1.95): 576 px each from x 60, as drawn
      const th = m ? Math.max(170, Math.min(290, Math.floor((H - 86 - 78 - 44 - 28 - 16) / 2))) : 680;
      body = m ? `<div class="col" style="gap:14px"><div style="text-align:center">${chip}</div>${tiles.map(t => over(m, 358, th, bgOf(t[0]), t[1], t[2], { ...t[3], gh: 60 })).join('')}</div>`
        : `<div class="body" style="top:180px"><div class="srow" style="justify-content:center;gap:36px">${tiles.map(t => over(m, tw, 680, bgOf(t[0]), t[1], t[2], { ...t[3], gh: 50 })).join('')}</div></div>`;
      right = chip;
    }
    d.innerHTML = m ? `<div class="mh">${esc(title)}</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>${body}`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">${cr.map((x, i) => !i && x === 'HOME' ? '<span class="skhome" data-home title="Back to the home screen">HOME</span>' : esc(x)).join(' · ')}</div><div class="ttl">${esc(title)}</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px;align-items:center">${right}${self.skNav(fs)}${acct ? skFr() + `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>${body}`;
    self.styleDuelMenu?.(d,id.slice(2));
  }
  /* The Duel step (Zack, 2026-12-11, option A of mockups/duel-split/): Duel and Play now open two big tiles, Computer (today's Pick a mode)
     and Online (today's Online screen). Drawn like Pick a mode, from the approved mock-up's markup. */
  const PICK_CHIPS = { cpu: ['Standard', 'Rapid', 'Draft', 'Sealed', 'Random & Jank', 'No Banlist'], on: [['Matchmaking'], ['Duel a friend'], ['Ranked · soon', 1]] };
  function drawPick() {
    const s = document.getElementById('s-pick'); if (!s) return; let d = s.querySelector(':scope > .skp');
    // Hidden phone pickers measure zero. Retrying there rebuilt every tile
    // on every frame, including during duels. lr:show refreshes on return.
    if (!s.classList.contains('on')) return;
    const m = M(), H0 = m && d ? d.clientHeight : 0, H = m ? H0 || 640 : 0, acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const fm = ((m && (self.__lrFmts || []).length > 2 ? self.__lrFmtsShort : self.__lrFmts) || ['Goat', 'Edison']).map(x => x.toUpperCase())   /* phones: GOAT, PC OR EDISON keeps it on one line */, fl = fm.length > 1 ? fm.slice(0, -1).join(', ') + ' OR ' + fm[fm.length - 1] : fm[0];
    const n = +(self.__lrOnCount || 0), last = (() => { try { const l = localStorage.getItem('lrplay:lastduel'); return l === 'online' || (l === 'gauntlet' && self.__lrGx) ? l : 'cpu'; } catch (e) { return 'cpu'; } })();
    const gx = !!self.__lrGx, state = JSON.stringify([m, H, acct, fs, !!skFr(), fl, self.__lrOnCount ?? null, last, gx]);
    if (!d) { d = document.createElement('div'); d.className = 'skh skp'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); if (!k) return; const r = document.querySelector(k.dataset.c); if (r) r.click(); }); }
    if (d.dataset.state === state) return; d.dataset.state = state; skC(s, 'skd'); skC(d, 'm', m);
    const badge = (col, svg, z) => `<span style="flex:none;display:grid;place-items:center;width:${z}px;height:${z}px;border-radius:${m ? 7 : 9}px;background:${col};color:#fff7ec;border:2px solid #2a1c12;text-shadow:none">${svg.replace('<svg', `<svg width="${Math.round(z * .6)}" height="${Math.round(z * .6)}"`)}</span>`;
    const head = (col, svg, name) => `<div style="display:flex;align-items:center;gap:${m ? 8 : 16}px">${badge(col, svg, m ? 32 : 62)}<b style="font-size:${m ? 34 : 76}px;line-height:1">${name}</b></div>`;
    const line = t => `<div style="font-size:${m ? 12 : 20}px;line-height:1.3;margin-top:${m ? 4 : 8}px">${t}</div>`;
    const chips = l => `<div class="pkChips" style="margin-top:${m ? 8 : 16}px">${l.map(x => Array.isArray(x) ? `<i${x[1] ? ' class="off"' : ''}>${esc(x[0])}</i>` : `<i>${esc(x)}</i>`).join('')}</div>`;
    const PC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
    const GL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><use href="#i-globe"/></svg>';
    const w = m ? 358 : gx ? 584 : 884, h = m ? Math.floor((H - 96 - (gx ? 28 : 14)) / (gx ? 3 : 2)) : 720, short = m && h < (gx ? 200 : 300);   /* three tiles with the Gauntlet (Zack, 2026-12-13: a third option next to Online) */
    const cpu = over(m, w, h, 'url(assets/art/44508094.webp)', '#f0500f', `${head('#f0500f', PC, 'Computer')}<div style="font:700 ${m ? 12 : 20}px 'Space Mono';letter-spacing:.12em;color:#ff8a4d;margin-top:${m ? 4 : 10}px">4 LEVELS · ${esc(fl)}</div>${short ? '' : line('Play the computer at your level, any time. Every mode you know is here.')}${chips(PICK_CHIPS.cpu)}`, { c: '#pkCpu', gh: 66, pos: '50% 22%', pill: last === 'cpu' ? 'LAST USED' : '' });
    const on = over(m, w, h, 'url(assets/art/72989439.webp)', '#2f6fb0', `${head('#2f6fb0', GL, 'Online')}${n > 0 ? `<div style="margin-top:${m ? 4 : 10}px"><span class="pkLive">${n.toLocaleString('en-US')} ONLINE NOW</span></div>` : ''}${short ? '' : line('Duel real players. A quick match with anyone in your format, or a private room with a friend.')}${chips(PICK_CHIPS.on)}`, { c: '#pkOn', gh: 66, pos: '50% 18%', pill: last === 'online' ? 'LAST USED' : '' });
    const TR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><use href="#i-trophy"/></svg>';
    const gxt = gx ? over(m, w, h, 'url(assets/art/67284908.webp)', '#c98a1b', `${head('#c98a1b', TR, 'Gauntlet')}<div style="font:700 ${m ? 12 : 20}px 'Space Mono';letter-spacing:.12em;color:#ffc04d;margin-top:${m ? 4 : 10}px">10 DUELS · 3 BOSSES</div>${short ? '' : line('Start with a starter deck, beat 10 duelists across Retro City and win cards, boards and sleeves on the way.')}${short || m ? '' : chips(['Win cards', 'Boss boards', 'Own leaderboard'])}`, { c: '#pkGx', gh: 66, isNew: true, pill: last === 'gauntlet' ? 'LAST USED' : '' }) : '';
    const body = m ? `<div class="col" style="gap:14px">${cpu}${on}${gxt}</div>` : `<div class="body" style="top:160px"><div class="srow" style="justify-content:center;gap:${gx ? 30 : 36}px">${cpu}${on}${gxt}</div></div>`;
    d.innerHTML = m ? `<div class="mh">Duel</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>${body}`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f"><span class="skhome" data-home title="Back to the home screen">HOME</span> · DUEL</div><div class="ttl">Duel</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px;align-items:center">${self.skNav(fs)}${acct ? skFr() + `<div class="${skAk(esc(acct)).c}" data-c=".acctk.cnr">${skAk(esc(acct)).h}</div>` : ''}</div>${body}`;
    self.styleDuelMenu?.(d,"pick");
    if (m && !H0) requestAnimationFrame(() => { if (s.classList.contains('on') && d.clientHeight) drawPick(); });   // phones: the tiles split the overlay's own height, measured once it's on screen
  }
  const go = () => { for (const id in SCREENS) try { draw(id); } catch (e) { console.warn('skin tiles', id, e); } try { drawPick(); } catch (e) { console.warn('skin pick', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  const later = skLater(go);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-step'] });
  addEventListener('resize', later); addEventListener('lr:show', go); addEventListener('lr:oncount', go);   // drawn in the same frame the screen appears
})();

// PRACTICE HOME: the mock-up's header (Back, crumb, title, Full screen, Sign in) over the real screen; the body is the real DOM, restyled in css/skin.css.
(function () {
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const shown = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  function draw() {
    const s = document.querySelector('#s-practice'); if (!s) return;
    const m = document.documentElement.classList.contains('m'), acctEl = document.querySelector('.acctk.cnr'), acct = shown(acctEl) ? (acctEl.querySelector('.anm') || acctEl).textContent.trim() : '', fs = shown(document.querySelector('#fsCorner'));
    const home = !s.classList.contains('pedit'); skC(s, 'skd', home);
    let d = s.querySelector(':scope > .skhd'); const state = [m, acct, fs, !!skFr()].join('|');
    if (d && d.dataset.state === state) return;
    if (!d) { d = document.createElement('div'); d.className = 'skh skp skhd'; s.appendChild(d); d.addEventListener('click', e => { const k = e.target.closest('[data-c]'); const r = k && document.querySelector(k.dataset.c); if (r) r.click(); }); }
    d.dataset.state = state; skC(d, 'm', m);
    d.innerHTML = m ? `<div class="mh">Practice</div><div class="k sm ic" data-c="#gBack" style="position:absolute;left:14px;top:10px">${ic('back')}</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button>`
      : `<div class="k" data-c="#gBack" style="position:absolute;left:40px;top:34px">${ic('back')}Back</div><button type="button" class="k homeKey" data-home aria-label="Home" title="Home"><svg><use href="#i-home"/></svg></button><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">HOME · PRACTICE</div><div class="ttl">Practice</div></div>
        <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${self.skNav(fs)}${acct ? skFr() + `<div class="${skAk(acct.replace(/[&<>]/g, '')).c}" data-c=".acctk.cnr">${skAk(acct.replace(/[&<>]/g, '')).h}</div>` : ''}</div>`;
  }
  const go = () => { try { draw(); } catch (e) { console.warn('skin practice', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  const later = skLater(go);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-scr'] });
  addEventListener('lr:show', () => { go(); setTimeout(go, 400); });
})();

// the home screen's community bar (links, Report a problem, Suggest a feature) under the duel mode screens on computers, until the deck pick (Zack, 2026-12-07)
(() => {
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const links = [['book', 'learnretro.com'], ['yt', 'YouTube'], ['ig', 'Instagram'], ['tt', 'TikTok'], ['fb', 'Facebook'], ['xlogo', 'X'], ['dc', 'Discord']];
  const make = () => { const st = document.querySelector('#stage'); if (!st || document.querySelector('#skFoot')) return;
    const d = document.createElement('div'); d.id = 'skFoot'; d.className = 'skh';
    d.innerHTML = `<i class="fd"></i><div class="foot" style="left:40px;bottom:22px"><span class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f;margin-right:8px">JOIN THE COMMUNITY</span>${links.map(([i, t], n) => `<div class="k sm d" data-c="#s-title .cf-links a:nth-child(${n + 1})">${ic(i)}${t}</div>`).join('')}</div>
      <div class="foot" style="right:40px;bottom:22px"><div class="k sm o" data-c="#cfReport">${ic('bug')}Report a problem</div><div class="k sm y" data-c="#cfIdea">${ic('bulb')}Suggest a feature</div></div>`;
    d.addEventListener('click', e => { const t = e.target.closest('[data-c]'); if (!t) return; const r = document.querySelector(t.dataset.c); if (r) r.click(); });
    st.appendChild(d); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
})();

// smooth tab and step changes (Zack, 2026-12-07): the content under a tab bar, and a Draft, Sealed or Random step, fades in
(() => {
  const fade = e => { if (!e || e.classList.contains('skh') && !e.classList.contains('skp')) return; e.classList.remove('skfade'); void e.offsetWidth; e.classList.add('skfade'); setTimeout(() => e.classList.remove('skfade'), 420); };
  let pfAt = 0;
  const TABS = '#mTabs,#mbTabs,#mdTabs,#tierTabs,.seg-tabs,.rntabs,.ltabs,.pftabs,.ptabs,#bType';
  document.addEventListener('click', e => { const bar = e.target.closest && e.target.closest(TABS); if (!bar) return; const scr = bar.closest('.screen,.pn.dlg'); if (!scr) return;
    /* Profile redraws its whole page on a tab change: fade only the tab's sheet, the card and the tabs stay put (skin audit r2, 2026-12-06) */
    if (bar.matches('.ptabs')) { pfAt = performance.now(); const pb = scr.querySelector('#pfBody'); if (pb && !pb.dataset.skf) { pb.dataset.skf = 1; /* fades the new sheet before it is painted */
      new MutationObserver(() => { if (performance.now() - pfAt < 600) { pfAt = 0; fade(pb.querySelector('.ptab')); } }).observe(pb, { childList: true }); } return; }
    setTimeout(() => { const walk = (p, n) => { for (const c of p.children) { if (c === bar || c.classList.contains('skh') || c.matches('.board,.menubg,.htitle,.crumbs,.keybar,.gbackbar')) continue; /* the header and background stay put; only the tab's content fades */ if (c.contains(bar)) { if (n) walk(c, n - 1); } else fade(c); } }; walk(scr, 3); if (bar.id === 'mdTabs' || bar.id === 'tierTabs') fade(document.querySelector('#deckList')); }, 0); }, true);   // the deck pick's list sits beside its tabs
  const mo = new MutationObserver(ms => { for (const m of ms) [...m.target.children].forEach(c => { if (!c.matches('.crumbs,.htitle,.keybar,.restart')) fade(c); }); });
  const arm = () => ['s-draft', 's-sealed', 's-random'].forEach(id => { const e = document.getElementById(id); if (e) mo.observe(e, { attributes: true, attributeFilter: ['data-step'] }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm); else arm();
})();

// reduced motion: game.js skips .leaving, so hold the old screen solid under the fade-in (skin audit, 2026-12-06)
(() => {
  let last = document.querySelector('#stage .screen.on');
  addEventListener('lr:show', () => {
    const now = document.querySelector('#stage .screen.on'), prev = last; last = now;
    if (!prev || prev === now || !matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    prev.classList.add('skleave'); setTimeout(() => prev.classList.remove('skleave'), 260);
  });
})();

// Support LR (Zack, 2026-12-12: "change the tile on Home Screen from build and buy to 'Support LR' that has addtl tiles for build and buy/future
// support options, and has feature/bug buttons"; "yes do coming soon for merch too"). The home tile opens this panel, drawn as in
// mockups/support-lr/ (game-design): Build & buy, Merch and More ways (coming soon), then Report a problem, Suggest a feature, Join our Discord.
// Dec 13 (Zack: "put support LR on the bottom of the page next to the roadmap link, remove the merch/other ways to support option, just make
// build and buy on there and put a 1-2 liner about how its about building real decks with real cards"): opened from SUPPORT LR beside ROADMAP.
(() => {
  if (self.supRe) return;
  let open = false;
  const ic = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const M = () => !!document.querySelector('#stage.m');
  const lab = (col, icon, t, sub) => `<div class="lab"><span style="color:${col}">${ic(icon)}</span><span><b>${t}</b><small>${sub}</small></span></div>`;
  const tile = (st, id, col, icon, t, sub, extra = '', cls = '', c = '') => `<div class="case ${cls}" ${c ? `data-c='${c}'` : ''} style="${st}"><div class="sp" style="background:${col}"></div><div class="art" style="background-image:url(assets/art/${id}.webp)"></div>${extra}${lab(col, icon, t, sub)}</div>`;
  const DC = 'a[href*="discord.gg"]';
  function html() {
    const m = M();
    if (!m) return `<div class="supx"><div class="scrim" data-supx></div><div class="pan" style="left:400px;top:120px;width:1120px;height:840px">
      <div style="position:absolute;left:48px;top:40px;right:140px"><div class="lbl">SUPPORT LEARN RETRO</div><h2>Learn Retro is free to play</h2><p>Build &amp; buy helps keep it that way.</p></div>
      <div class="k sm ic" data-supx style="position:absolute;right:40px;top:40px">${ic('x')}</div>
      ${tile('left:48px;top:210px;width:420px;height:340px', 70095154, '#c9382e', 'cart', 'Build &amp; buy', 'Retro decks in one tap', '<div class="rnew"><b>NEW</b></div>', '', '#goBuy')}
      <div style="position:absolute;left:510px;right:48px;top:250px"><h2 style="font-size:34px">Build real decks with real cards</h2><p style="margin-top:14px">Like a deck you play here? Build &amp; buy puts every card in it in a TCGplayer cart in one tap, so you can play it at your table.</p>
        <div class="k o" data-c="#goBuy" style="display:inline-flex;margin-top:26px;gap:10px">${ic('cart')}Open Build &amp; buy</div></div>
      <div class="div" style="left:48px;right:48px;top:600px"></div>
      <div style="position:absolute;left:48px;top:630px"><div class="lbl">HELP SHAPE THE GAME</div><p style="margin-top:8px">Found a bug or have an idea? Tell us here. We read every one.</p></div>
      <div style="position:absolute;left:48px;right:48px;top:722px;display:flex;gap:16px">
        <div class="k o" data-c="#cfReport" style="flex:1;justify-content:center">${ic('bug')}Report a problem</div>
        <div class="k y" data-c="#cfIdea" style="flex:1;justify-content:center">${ic('bulb')}Suggest a feature</div>
        <div class="k d" data-c='${DC}' style="flex:1;justify-content:center">${ic('dc')}Join our Discord</div></div>
    </div></div>`;
    const skh = document.querySelector('#s-title .skh'), H = Math.max(skh ? skh.scrollHeight : 0, 844);
    return `<div class="supx" style="height:${H}px;bottom:auto"><div class="scrim" data-supx></div><div class="pan" style="left:0;right:0;top:56px;bottom:0;border-radius:18px 18px 0 0">
      <div style="position:absolute;left:50%;top:10px;width:44px;height:5px;margin-left:-22px;border-radius:3px;background:#6a5442"></div>
      <div style="position:absolute;left:18px;right:70px;top:30px"><div class="lbl">SUPPORT LEARN RETRO</div><h2>Learn Retro is free to play</h2><p>Build &amp; buy helps keep it that way.</p></div>
      <div class="k sm ic" data-supx style="position:absolute;right:16px;top:28px">${ic('x')}</div>
      ${tile('left:16px;top:160px;width:358px;height:150px', 70095154, '#c9382e', 'cart', 'Build &amp; buy', 'Decks in one tap', '<div class="rnew sm"><b>NEW</b></div>', '', '#goBuy')}
      <div style="position:absolute;left:18px;right:18px;top:326px"><b style="font-size:17px">Build real decks with real cards</b><p style="margin-top:6px">Like a deck you play here? Build &amp; buy puts every card in a TCGplayer cart in one tap.</p></div>
      <div class="div" style="left:16px;right:16px;top:450px"></div>
      <div style="position:absolute;left:18px;right:18px;top:468px"><div class="lbl">HELP SHAPE THE GAME</div><p style="margin-top:6px">Found a bug or have an idea? Tell us here.</p></div>
      <div style="position:absolute;left:16px;right:16px;top:540px;display:flex;flex-direction:column;gap:14px">
        <div style="display:flex;gap:10px"><div class="k sm o" data-c="#cfReport" style="flex:1;justify-content:center">${ic('bug')}Report a problem</div><div class="k sm y" data-c="#cfIdea" style="flex:1;justify-content:center">${ic('bulb')}Suggest a feature</div></div>
        <div class="k sm d" data-c='${DC}' style="justify-content:center">${ic('dc')}Join our Discord</div></div>
    </div></div>`;
  }
  function close() { open = false; document.querySelectorAll('#s-title .supx').forEach(x => x.remove()); }
  function put(d) {
    d.querySelectorAll('.supx').forEach(x => x.remove()); if (!open) return;
    d.insertAdjacentHTML('beforeend', html()); const p = d.querySelector('.supx');
    // a tap on the scrim or the X closes it; a tile or key closes it and then does its job (the home layer passes data-c clicks on)
    p.addEventListener('click', e => { if (e.target.closest('[data-supx]')) { e.stopPropagation(); close(); } else if (e.target.closest('[data-c]')) close(); else e.stopPropagation(); });
  }
  function openIt() { const d = document.querySelector('#s-title .skh'); if (!d) return; open = true; if (M()) d.scrollTop = 0; put(d); }
  self.supRe = d => { if (open) put(d); };
  /* this file can run before <body> exists (iPhones load it early), so the hidden button waits for the page (Zack, 2026-12-13: "the support lr link doesnt work on mobile") */
  const mk = () => { if (document.getElementById('supOpen')) return; const b = document.createElement('button'); b.id = 'supOpen'; b.hidden = true; b.onclick = openIt; document.body.appendChild(b); };
  if (document.body) mk(); else addEventListener('DOMContentLoaded', mk);
  addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);
  // leaving the home screen closes it
  const watch = () => new MutationObserver(() => { if (open && !document.querySelector('#s-title.on')) close(); }).observe(document.getElementById('stage') || document.body, { attributes: true, attributeFilter: ['data-scr'] });
  if (document.body) watch(); else addEventListener('DOMContentLoaded', watch);
})();
