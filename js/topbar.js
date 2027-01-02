// The top bar on every menu screen (2026-12-21; drawing: mockups/top-bar). One piece of markup, used by each screen's own template, so Back keeps
// doing what that screen's Back does and pop-ups still open above it. Loaded before the skin files; js/game.js fills in the doing (self.lrTop).
// 1.98 (trading and watching friends' duels) is held for its own release (2026-12-21): on for local work and the preview only, and ?live shows what players get.
self.LR_198 = ['localhost', '127.0.0.1', 'preview-play.learnretro.com', 'play.learnretro.com'].includes(location.hostname) && !new URLSearchParams(location.search).has('live');
(function () {
  const phone = () => !!document.getElementById('stage')?.classList.contains('m'), $ = q => document.querySelector(q);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const u = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const ticket = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M14 5v2m0 4v2m0 4v2"/></svg>';
  const big = n => n < 100000 ? n.toLocaleString('en-US') : Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  // phones: 123,456 / 234,567 XP has no room beside the packs and tickets
  const xp = d => { const f = n => phone() && d.need >= 10000 ? Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : n.toLocaleString('en-US'); return `${f(d.into)} / ${f(d.need)} XP`; };
  const get = (f, or) => { try { return f() ?? or; } catch (e) { return or; } };
  const off = e => !e || e.hidden;
  // everything the bar shows, read fresh each time
  function now() {
    const me = get(() => self.lrMe(), {}), w = get(() => self.lrCards.wallet(), null), f = get(() => self.lrFriends.counts(), { n: 0, r: 0 });
    const fs = $('#fsCorner'), k = fs?.querySelector('kbd')?.textContent || 'F';
    return { s: !!me.s, name: me.s ? me.name || 'You' : 'Guest', level: me.level || 1, into: me.into || 0, need: me.need || 1, pic: me.pic || '', fdr: me.fdr ? 1 : 0, nc: me.nc || '', packs: w ? w.packs : 0, tickets: w ? big(w.tickets) : '…',
      on: f.n, req: f.r, ch: f.c || 0, co: !!f.co, mail: get(() => self.lrRep.n(), 0), fs: !!fs && !document.fullscreenElement, fk: k, inst: !off($('#instTop')), tu: !!$('#s-pick #tuChip'), set: !!$('#s-settings.on') };
  }
  const key = (id, icon, name, more = '') => `<button type="button" class="tbk ic" data-tb="${id}" title="${name}" aria-label="${name}"${more}>${u(icon)}</button>`;
  const hid = x => x ? '' : ' hidden';
  const packs = (d, word) => `<button type="button" class="tbk" data-tb="packs" title="Packs" aria-label="${packLab(d)}"><span class="tbPack"></span>${word ? 'Packs' : ''}<b class="tbn" translate="no" data-n="packs"${hid(d.packs)}>${d.packs > 99 ? '99+' : d.packs}</b></button>`;
  const packLab = d => d.packs ? `Packs, ${d.packs} to open` : 'Packs';
  const tix = d => `<button type="button" class="tbk tbTix" data-wallet title="Cards tickets" aria-haspopup="dialog" aria-label="${d.tickets} Cards tickets. How to earn tickets">${ticket}<b translate="no" data-n="tickets">${d.tickets}</b></button>`;
  // phones, Home and Profile: packs and tickets are one key that opens Packs, where the tickets have their own key (Zack, 2026-12-30: the bar was cramped)
  const both = d => `<button type="button" class="tbk tbBoth" data-tb="packs" title="Packs" aria-label="${bothLab(d)}"><span class="tbPack"></span><b class="tbn" translate="no" data-n="packs"${hid(d.packs)}>${d.packs > 99 ? '99+' : d.packs}</b>${ticket}<b translate="no" data-n="tickets">${d.tickets}</b></button>`;
  const bothLab = d => `${packLab(d)}. ${d.tickets} Cards tickets`;
  const friends = (d, word) => `<button type="button" class="tbk${word ? '' : ' ic'} tbFr" data-frk title="Friends" aria-label="${frLab(d)}">${u('users')}${word ? 'Friends' : ''}<b class="tbn on" translate="no" data-n="on"${hid(d.on)}>${d.on}</b><b class="tbn rq" translate="no" data-n="req"${hid(d.req)}>${d.req}</b></button>`;
  // friends chat (Zack, 2026-12-30), beside Friends on every menu screen
  const chat = (d, word) => `<button type="button" class="tbk${word ? '' : ' ic'} tbCh${d.co ? ' on' : ''}" data-fchat title="Chat with friends" aria-label="${chLab(d)}" aria-expanded="${d.co}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>${word ? 'Chat' : ''}<b class="tbn" translate="no" data-n="chat"${hid(d.ch)}>${d.ch > 9 ? '9+' : d.ch}</b></button>`;
  const chLab = d => 'Chat with friends' + (d.ch ? `, ${d.ch} new` : '');
  self.lrBarChat = () => chat(now());   // the phone deck builder has its own header
  const frLab = d => 'Friends' + (d.on ? `, ${d.on} online` : '') + (d.req ? `, ${d.req} request${d.req > 1 ? 's' : ''}` : '');
  const nameH = d => lrFdr.name(d, esc(d.name));
  const face = d => d.fdr ? `<span class="tbAv" ${lrFdr.ring(phone() ? 50 : 60)}>${lrFdr.pic(d.pic)}</span>` : `<span class="tbAv"${d.pic ? ` style="${d.pic}"` : ''}></span>`;
  const info = d => `<span class="tbInfo"><span class="tbName"><span translate="no" data-n="name">${nameH(d)}</span><b translate="no" data-n="level">LV ${d.level}</b></span><i class="tbXp"><i style="width:${Math.min(100, 100 * d.into / d.need)}%"></i></i><small translate="no" data-n="xp">${xp(d)}</small></span>`;
  const mail = d => `<b class="tbMail" translate="no" data-n="mail"${hid(d.mail)}>${d.mail}</b>`;
  const rep = () => key('rep', 'bug', 'Report a problem');   // on every Gauntlet screen (a player's report, Dec 23, 2026: no way to report before a duel)
  const tools = (d, r) => `<span class="tbg">${r ? rep() : ''}${key('inst', 'mdown', 'Download', hid(d.inst))}${key('fs', 'full', `Full screen (${esc(d.fk)})`, hid(d.fs))}${key('set', 'cog', 'Settings', d.set ? ' aria-current="page"' : '')}</span>`;
  /* o.title: always in the center; o.mid: tabs or keys, on their own row under the title (Zack, 2026-12-23: "should be centered and lp change under it"); o.back / o.home: that screen's own attributes for those keys; o.key (phones): cap, tickets or
     ready-made markup; o.sub (phones): a small line under the title */
  /* page names read like the logo on Home (Zack, 2026-12-23): the mark, then capitals. Two words run together, the second in orange; longer names keep their
     spaces with the last part in orange; one word stays cream. o.raw: a name that isn't a page (a pack, a player's binder) stays as written */
  const brand = t => { const eng = String(t || '').trim(); t = self.lrTr ? self.lrTr(eng) : eng;   /* another language: the whole name first, then the split */ if (!t) return ''; const w = t.split(/\s+/), at = w.indexOf('·'), cut = at > 0 ? at + 1 : w.length - 1, a = w.slice(0, cut).join(' '), z = w.slice(cut).join(' ');
    return `<img src="assets/logo-t4.png" alt=""><span class="tbW${w.length === 2 && t === eng ? ' two' : ''}" aria-label="${esc(t)}"${t === eng ? '' : ' data-noi18n'} data-lgw="${esc(eng)}">${a ? `${esc(a)}<s> </s><em>${esc(z)}</em>` : esc(z)}</span>`; };
  self.lrBar = (o = {}) => {
    const d = now(), gx = o.title === 'Gauntlet', back = `<button type="button" class="tbk ic" title="Back" aria-label="Back" ${o.hm ? 'disabled' : o.back || 'data-tb="back"'}>${u('back')}</button>`, home = `<button type="button" class="tbk ic" title="Home" aria-label="Home" ${o.hm === 2 ? 'disabled' : o.hm ? 'aria-current="page"' : o.home || 'data-tb="home"'}>${u('home')}</button>`;
    const long = phone() && o.key === 'tickets' && String(o.title || '').length > 13;   // a long title beside the tickets is drawn a little smaller, so it never cuts off
    const ttl = `<span class="tbTtl${long ? ' lng' : ''}" role="heading" aria-level="1">${o.raw ? esc(o.title || '') : o.plain ? `<img src="assets/logo-t4.png" alt=""><span class="tbW">${esc(o.title)}</span>` : brand(o.title)}</span>`;
    if (phone()) { const k = o.key || '';
      return `<div class="tbar tbph${o.cls ? ' ' + o.cls : ''}"><span class="tbL">${back}${home}</span><span class="tbMid">${ttl}${o.sub ? `<small>${String(o.sub).length > 28 ? esc(o.sub).replace(/ · (?!.* · )/, '<br>') : esc(o.sub)}</small>` : ''}</span><span class="tbR">${gx ? rep() : ''}${chat(d)}${k === 'cap' ? key('cap', 'cap', 'Tutorial duel') : k === 'tickets' ? `<span class="tbg">${tix(d)}</span>` : k || ''}</span></div>`; }
    return `<div class="tbar${o.cls ? ' ' + o.cls : ''}${o.hm ? ' tbhm' : ''}"><span class="tbL">${back}${home}<button type="button" class="tbLv" data-tb="me" title="${esc(d.name)}" aria-label="${esc(d.name)}, level ${d.level}">${face(d)}<b translate="no" data-n="lv">${d.level}</b>${mail(d)}</button><button type="button" class="tbk or" data-tb="me" data-n="sign"${hid(!d.s)}>Sign in</button><span class="tbg">${packs(d)}${tix(d)}</span></span>
      <span class="tbMid">${o.hm ? '<button type="button" class="tbLogo" data-tb="logo" title="Back to learnretro.com" aria-label="Learn Retro"><img src="assets/logo-t4.png" alt=""><span>LEARN<em>RETRO</em></span></button>' : ttl}${o.mid ? `<span class="tbUn">${o.mid}</span>` : ''}</span><span class="tbR">${chat(d, 1)}${friends(d, 1)}${tools(d, gx)}</span></div>`; };
  // screens that prefix their class names (Friends, Online, player pages): a marker in their markup becomes the bar, outside their zoomed frame on the web
  self.lrBarIn = (h, web) => { let bar = ''; h = h.replace(/<!--bar(.*?)-->/, (m, o) => { bar = self.lrBar(JSON.parse(decodeURIComponent(o))); return web ? '' : bar; }); return web && bar ? h.replace(/<div class="[fo]-wz"/, m => bar + m) : h; };
  // Pick a mode's tutorial keys (js/game.js tutChip): shown while that chip is, hidden for good by its ×
  self.lrBarTut = () => `<span class="tbg tbTu"${hid(now().tu)}><button type="button" class="tbk" data-tb="cap">${u('cap')}Try the tutorial</button>${key('tux', 'x', 'Hide this')}</span>`;
  // Home has the same bar as every other screen, so nothing moves from page to page (Zack, 2027-01-01: "we can't have the nav bar change every time"). Back is dimmed there: nothing is behind it
  self.lrBarHome = off => self.lrBar({ hm: off ? 2 : 1 });   // off: over the picture after a duel, where neither key goes anywhere
  // phones: Home's row, which Profile shows too (js/skin.js tnBar)
  self.lrBarRow = open => { const d = now(); self.lrBarSync(); return `<div class="tbar tbph tbhm"><button type="button" class="tbMe" data-lvm aria-label="Open profile menu" aria-expanded="${!!open}">${face(d)}<b class="tbLb" translate="no" data-n="lvb"${d.level > 999 ? ' data-w' : ''} aria-hidden="true">${d.level}</b>${info(d)}${mail(d)}</button><span class="tbg">${both(d)}${chat(d)}${friends(d)}</span></div>`; };
  // phones: a username that has no room beside the packs and tickets (Zack, 2026-12-23: never cut off). The level moves onto the picture, the packs and
  // tickets close up (12,345 reads 12.3K), then the name is drawn just small enough to show in full
  const short = t => { const n = +String(t).replace(/,/g, ''); return n >= 10000 ? Math.floor(n / 100) / 10 + 'K' : t; };   // rounded down: never more than you have
  function fit(b, d) { const me = b.matches('.tbph') && b.querySelector('.tbMe'), e = me && me.querySelector('[data-n="name"]'); if (!e) return;
    const k = [e.innerHTML.length, e.textContent, d.level, d.tickets, d.packs, b.offsetWidth, document.fonts?.status].join(); if (b.dataset.fit === k) return; b.dataset.fit = k;
    const row = e.parentElement, tk = b.querySelector('[data-n="tickets"]'); b.classList.remove('long'); e.style.fontSize = ''; text(tk, d.tickets);
    b.classList.add('sizing'); const w = e.offsetWidth + 1, lv = row.querySelector('b').offsetWidth + 6; b.classList.remove('sizing'); if (w + lv <= row.clientWidth) return;
    b.classList.add('long'); text(tk, short(d.tickets)); const room = row.clientWidth; if (w > room) e.style.fontSize = Math.floor(150 * room / w) / 10 + 'px'; }
  // a long page name is drawn just small enough to show in full
  function fitT(b) { const w = b.querySelector('.tbTtl .tbW'), t = w && w.closest('.tbTtl'); /* no :has() here: browsers before 2022 throw on it, which stopped the bar before its Install key (R-2998, 2026-12-30) */ if (!t || !t.clientWidth) return; const k = [t.textContent, b.offsetWidth, t.parentElement.clientWidth, document.fonts?.status].join(); if (t.dataset.fit === k) return;
    t.style.fontSize = ''; for (let f = parseFloat(getComputedStyle(t).fontSize); f > 13 && t.scrollWidth > t.clientWidth + 1; f--) t.style.fontSize = f - 1 + 'px'; t.dataset.fit = k; }
  // numbers and names change without a redraw
  // names and counts are marked translate="no": Chrome's page translation changed them and the bar changed them back, about 270 times a second
  // (found checking a player's report of an Android phone freezing, 2026-12-28). Guard: tools/test_translate_loop.mjs
  const text = (e, t) => { t = String(t); if (e && e.textContent !== t) e.textContent = t; }, hide = (e, h) => { if (e && e.hidden !== h) e.hidden = h; }, attr = (e, a, v) => { if (e && e.getAttribute(a) !== v) e.setAttribute(a, v); };
  let queued = 0;
  function sync() {
    queued = 0; const chs = document.querySelectorAll('[data-fchat]'); if (chs.length) { const d = now(); for (const e of chs) { const b = e.querySelector('b'); text(b, d.ch > 9 ? '9+' : d.ch); hide(b, !d.ch); attr(e, 'aria-label', chLab(d)); attr(e, 'aria-expanded', String(d.co)); if (e.classList.contains('on') !== d.co) e.classList.toggle('on', d.co); } }
    const bars = [...document.querySelectorAll('.tbar')].filter(e => e.offsetWidth); if (!bars.length) return; const d = now();
    for (const b of bars) { rowIn(b); const q = x => b.querySelector(x), n = x => q(`[data-n="${x}"]`);
      text(n('packs'), d.packs > 99 ? '99+' : String(d.packs)); hide(n('packs'), !d.packs); { const e = q('[data-tb="packs"]'); attr(e, 'aria-label', e && e.matches('.tbBoth') ? bothLab(d) : packLab(d)); }
      if (!b.matches('.long')) text(n('tickets'), d.tickets); attr(q('[data-wallet]'), 'aria-label', d.tickets + ' Cards tickets. How to earn tickets');
      text(n('on'), String(d.on)); hide(n('on'), !d.on); text(n('req'), String(d.req)); hide(n('req'), !d.req); attr(q('[data-frk]'), 'aria-label', frLab(d));
      { const e = n('name'); if (e && (e.textContent !== d.name || !!e.querySelector('[data-fdn]') !== !!d.fdr || (e.querySelector('[data-rkn]')?.dataset.rkn || '') !== (d.fdr ? '' : d.nc))) e.innerHTML = nameH(d); } text(n('level'), 'LV ' + d.level); text(n('lv'), String(d.level)); text(n('lvb'), String(d.level)); { const e = n('lvb'); if (e && e.hasAttribute('data-w') !== d.level > 999) e.toggleAttribute('data-w', d.level > 999); } text(n('xp'), xp(d)); 
      const x = q('.tbXp>i'), w = Math.min(100, 100 * d.into / d.need) + '%'; if (x && x.style.width !== w) x.style.width = w;
      let a = q('.tbAv'); if (a && a.hasAttribute('data-fda') !== !!d.fdr) { a.outerHTML = face(d); a = null; } if (a && d.fdr) a = a.firstElementChild; if (a && (a.dataset.p ?? a.getAttribute('style') ?? '') !== d.pic) { a.style.cssText = d.pic; a.dataset.p = d.pic; }
      const l = q('.tbLv'); if (l) { attr(l, 'title', d.name); attr(l, 'aria-label', d.name + ', level ' + d.level); }
      fit(b, d); fitT(b);
      hide(n('sign'), d.s); text(n('mail'), String(d.mail)); hide(n('mail'), !d.mail);
      hide(q('[data-tb="inst"]'), !d.inst); hide(q('[data-tb="fs"]'), !d.fs); hide(q('.tbTu'), !d.tu);
       } }
  // Draft, Sealed, Random: the Life Points and level keys are the screen's own, set under its name
  function rowIn(b) { if (!b.closest('.screen')) return;   /* the bar over the picture after a duel has no row beside it */ const rows = [...b.closest('.screen').querySelectorAll('.r2row:not(.r2ban):not(.r2lv)')].filter(e => e.offsetWidth), row = rows[0], mid = b.querySelector('.tbMid'); if (!mid || phone()) return; let g = mid.querySelector('.tbGap'), un = mid.querySelector('.tbUn');
    if (!row) return g && g.remove(); if (!g) { g = document.createElement('span'); g.className = 'tbGap'; if (!un) { un = document.createElement('span'); un.className = 'tbUn'; mid.append(un); } un.prepend(g); }
    const w = row.offsetWidth + 'px'; if (g.style.width !== w) g.style.width = w; let x = 0; for (let e = g; e && !e.classList.contains('screen'); e = e.offsetParent) x += e.offsetLeft;
    for (const r of rows) for (const [k, v] of [['left', x + 'px'], ['right', 'auto'], ['top', '72px']]) if (r.style.getPropertyValue(k) !== v) r.style.setProperty(k, v, 'important'); }
  self.lrBarSync = () => { if (!queued) queued = requestAnimationFrame(sync); };
  addEventListener('lr:show', () => { self.lrBarSync(); setTimeout(self.lrBarSync, 400); });
  document.fonts?.ready.then(() => self.lrBarSync());
  addEventListener('resize', () => self.lrBarSync());
  addEventListener('load', () => { for (const e of [$('#fsCorner'), $('#instTop')]) if (e) new MutationObserver(self.lrBarSync).observe(e, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(self.lrBarSync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); self.lrBarSync(); });
  document.addEventListener('fullscreenchange', () => self.lrBarSync());
  // a picture over the duel keeps its clicks from the board under it, so its own bar passes them on here (a player's report, 2026-12-22: Packs did nothing after a duel).
  // True when the click was on the bar. leave: runs first for the keys that go somewhere else
  self.lrBarTap = (e, leave) => { if (!e.target.closest?.('.tbar')) return false; const k = e.target.closest('[data-tb],[data-lvm]'), id = k && (k.dataset.tb || 'me');
    if (id) { const r = k.getBoundingClientRect(); if (!['fs', 'inst'].includes(id)) leave?.(id); self.lrTop?.(id, k.isConnected ? k : { getBoundingClientRect: () => r }); } return true; };
  document.addEventListener('click', e => { const k = e.target.closest?.('[data-tb]'); if (k && k.dataset.tb !== 'home') self.lrTop?.(k.dataset.tb, k); });
})();
