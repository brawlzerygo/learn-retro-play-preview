/* Duel chat (Zack, 2026-12-30; built to mockups/duel-chat). On by default. The key sits with the other duel keys, counts new messages, and is crossed out
   while chat is off. Turn off is one tap: this duel, or every duel (lrplay:chatoff). The room decides what is delivered (server/room/chat.js); this file
   only draws. After the duel it goes on over the results picture (js/post-duel.js) for as long as both players are there: mountEnd. A = { stage, mob, esc, play, net, them, code } from online.js */
const IC = { msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>', off: '<path d="M20.5 14.9A9 9 0 0 0 9.1 3.5"/><path d="m2 2 20 20"/><path d="M5.6 5.6C3 8.3 2.2 12.5 4 16l-2 6 6-2c3.4 1.8 7.6 1.1 10.3-1.7"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', add: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>', send: '<path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4Z"/>' };   // Lucide (ISC)
const ic = (k, s) => `<svg class="dc-i" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${IC[k]}</svg>`;
export const WHY = [['hate', 'Hate or slurs'], ['threat', 'Threats'], ['sexual', 'Sexual messages'], ['harass', 'Harassment']];
/* the two tabs over either chat in an online duel, for a player with friends (Zack, 2026-12-31). sel: 0 the opponent, 1 friends; a, b: new messages in each */
export const chatTabs = (name, sel, a, b) => `<div class="dc-tabs" role="tablist">${[[name, a, 'data-dc="opp" data-fc="opp" translate="no"'], ['Friends', b, 'data-dc="friends"']].map(([t, n, x], i) => `<button type="button" role="tab" aria-selected="${i === sel}" ${i === sel ? '' : x}><span>${t}</span>${n ? `<u translate="no">${n > 9 ? '9+' : n}</u>` : ''}</button>`).join('')}</div>`;
const SHOW = 5000;
const get = (o, k) => { try { return o.getItem(k); } catch (e) { return null; } }, set = (o, k, v) => { try { v == null ? o.removeItem(k) : o.setItem(k, v); } catch (e) { /* private window */ } };
export function duelChat(A) {
  const C = { el: null, key: null, open: false, me: null, them: null, until: 0, log: [], un: 0, bub: null, bubT: 0, note: '', rep: null, sent: false, draft: '', end: '' };   // end: the opponent's name while the results picture is up
  const every = () => get(localStorage, 'lrplay:chatoff') === '1', once = () => 'lrplay:chatoff:' + (A.code() || ''), off = () => every() || get(sessionStorage, once()) === '1';
  const name = () => C.end || A.them() || 'Your opponent';
  const send = m => { const N = A.net(); if (N && N.chatSend) N.chatSend(m); };
  const tell = () => send({ t: 'chatSet', on: !off(), ...(C.end ? { end: 1 } : {}) });
  const fr = () => !C.end && A.fr && A.fr() || null, tabs = () => { const f = fr(); return f ? chatTabs(A.esc(name()), 0, 0, f.n) : ''; };
  const rowH = x => `<div class="dc-x${x.me ? ' me' : ''}">${x.me ? '' : `<i>${A.esc(name())}</i>`}<p>${A.esc(x.text)}</p></div>`;
  function stateLine() {   // why you can't type right now, or null
    if (C.me === 'signin') return 'Sign in to chat.';
    if (C.me === 'paused') return 'Your chat is off until ' + new Date(C.until).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '.';
    if (C.them === 'gone') return `${name()} isn’t on this screen.`;
    if (C.them === 'off') return `${name()}’s chat is off.`;
    if (C.them === 'old') return `${name()}’s game is an older version without chat.`;
    return null;
  }
  const btn = (a, icon, s, t, x = '') => `<button type="button" class="dc-b ${x}" data-dc="${a}"${t ? '' : ' aria-label="Close"'}>${ic(icon, s)}${t}</button>`;
  function panelH() {
    if (off()) return `<div class="dc-p dc-off" role="dialog" aria-label="Chat is off">${tabs()}<div class="dc-h"><b>Chat is off</b><span></span>${btn('close', 'x', 19, '', 'sq')}</div><div class="dc-ob"><div class="dc-ot">You won’t see messages from ${A.esc(name())}. They see that your chat is off.</div>
      ${[['once', 'Just this duel', !every()], ['every', 'Every duel, until I turn it on', every()]].map(([k, t, o]) => `<button type="button" class="dc-o${o ? ' on' : ''}" role="radio" aria-checked="${o}" data-dc="${k}">${t}</button>`).join('')}${btn('on', 'msg', 18, 'Turn chat on', 'pri')}</div></div>`;
    const l = stateLine(), fr = C.end && A.friend && A.friend(), fh = fr && fr.label !== 'Friends' ? `<div class="dc-fr"><span>${fr.label ? A.esc(name()) : `Play ${A.esc(name())} again?`}</span>${fr.label ? `<em role="status">${A.esc(fr.label)}</em>` : `<button type="button" class="dc-b" data-dc="friend"${fr.busy ? ' disabled' : ''}>${ic('add', 18)}${fr.busy ? 'Checking…' : 'Add friend'}</button>`}</div>` : '';
    return `<div class="dc-p" role="dialog" aria-label="Chat">${tabs()}<div class="dc-h"><b>Chat</b><span></span>${btn('off', 'off', 18, 'Turn off')}${btn('report', 'flag', 17, 'Report')}${btn('close', 'x', 19, '', 'sq')}</div>${fh}
      <div class="dc-m" aria-live="polite"><div class="dc-mi">${C.log.length ? C.log.map(rowH).join('') : `<div class="dc-n">Say hello to ${A.esc(name())}.</div>`}</div></div>${C.note ? `<div class="dc-n dc-note" role="status">${A.esc(C.note)}</div>` : ''}
      ${l ? `<div class="dc-f"><div class="dc-n">${A.esc(l)}</div></div>` : `<form class="dc-f"><input class="dc-in" type="text" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Message ${A.esc(name())}" aria-label="Message ${A.esc(name())}" value="${A.esc(C.draft)}"><button type="submit" class="dc-go" aria-label="Send">${ic('send', 19)}</button></form>`}</div>`;
  }
  function repH() {
    const r = C.rep; if (!r) return ''; const n = A.esc(name());
    if (r.done) return `<div class="dc-dim" data-dc="rclose"></div><div class="dc-r" role="dialog" aria-label="Report sent"><h2>Report sent</h2><div class="dc-t">Thanks. A person will read it. ${n} isn’t told.</div><div class="dc-two"><button type="button" class="o" data-dc="rclose">Done</button></div></div>`;
    return `<div class="dc-dim" data-dc="rclose"></div><div class="dc-r" role="dialog" aria-label="Report"><h2>Report ${n}’s chat</h2><div class="dc-t">What happened?</div>${WHY.map(([k, t]) => `<button type="button" class="dc-o${r.why === k ? ' on' : ''}" role="radio" aria-checked="${r.why === k}" data-dc="why" data-k="${k}">${t}</button>`).join('')}
      <div class="dc-s">The chat from this duel is sent with your report. A person reads every report. Losing or rude play isn’t a reason to report.</div>${r.err ? `<div class="dc-err" role="alert">${A.esc(r.err)}</div>` : ''}
      <div class="dc-two"><button type="button" data-dc="rclose">Cancel</button><button type="button" class="o" data-dc="rsend"${!r.why || r.busy ? ' disabled' : ''}>${r.busy ? 'Sending…' : 'Send report'}</button></div></div>`;
  }
  function keyPaint() {
    const k = C.key; if (!k) return; if (C.end && A.mob()) return stripPaint(k); const o = off(), f = fr(), un = (o ? 0 : C.un) + (f ? f.n : 0), t = un ? `Chat, ${un} new` : o ? 'Chat is off' : 'Chat', on = C.open || !!(f && f.shown); k.classList.toggle('on', on); k.classList.toggle('dcoff', o); k.setAttribute('aria-label', t); k.title = t; k.setAttribute('aria-expanded', on);
    k.innerHTML = ic(o ? 'off' : 'msg', A.mob() ? 22 : 25) + (un ? `<u>${un > 9 ? '9+' : un}</u>` : '');
  }
  // phones, results screen: the last thing they wrote and a Chat key, on one line over the game's own keys (approved picture 4-end-closed)
  function stripPaint(k) { const o = off(), l = C.log[C.log.length - 1], b = k.classList.contains('dc-sm'); k.classList.toggle('on', C.open); k.setAttribute('aria-expanded', C.open); k.setAttribute('aria-label', o ? 'Chat is off' : C.un ? `Chat, ${C.un} new` : 'Chat');
    k.innerHTML = ic(o ? 'off' : 'msg', b ? 22 : 20) + (b ? '' : `<span>${o ? 'Chat is off' : l ? `<i>${l.me ? 'You' : A.esc(name())}</i>${A.esc(l.text)}` : `Chat with ${A.esc(name())}`}</span><em>Chat</em>`) + (C.un && !o ? `<u>${C.un > 9 ? '9+' : C.un}</u>` : ''); }
  /* where the key, the bubble and the strip stand on the results screen: beside the picture's own keys, and clear of the XP bar and the prizes. A phone with
     no free line (small, or a duel with prizes) gets a round key at the side of the picture instead of the strip */
  function place() {
    const pd = C.end && document.getElementById('pd'), k = C.key; if (!pd || !k) return; const s = A.stage().getBoundingClientRect(), z = s.width / (A.stage().offsetWidth || 1) || 1, H = A.stage().offsetHeight, W = A.stage().offsetWidth;
    const box = q => { const e = pd.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { l: (r.left - s.left) / z, t: (r.top - s.top) / z, b: (r.bottom - s.top) / z } : null; }, top = q => { const b = box(q); return b ? b.t : H; };
    if (A.mob()) { const line = pd.querySelector('.pd-blow'), under = line ? (line.getBoundingClientRect().bottom - s.top) / z : 0, low = Math.min(top('.pd-keys') - 32, top('.pd-xp') - 10, top('.pd-row') - 10, top('.pd-ask') - 10), fits = low - 52 >= under + 6;
      k.classList.toggle('dc-sm', !fits); k.style.top = (fits ? low - 52 : box('.pd-blow') ? box('.pd-blow').t - 62 : 120) + 'px'; stripPaint(k); }
    else { const first = box('.pd-keys .pd-ic'), keys = box('.pd-keys'); k.style.left = (first ? first.l : W - 56) - 76 + 'px'; k.style.top = (keys ? keys.t : H - 98) + 'px';
      const b = C.el.querySelector('.dc-bub'); if (b) b.style.bottom = H - Math.min(top('.pd-keys') - 34, top('.pd-xp') - 14, top('.pd-note') - 14, H) + 'px'; }
  }
  function paint() {
    const el = C.el; if (!el || !el.isConnected) return; const old = el.querySelector('.dc-in'), foc = old && document.activeElement === old, at = foc ? old.selectionStart : 0; if (old) C.draft = old.value;
    el.className = 'dcx' + (A.mob() ? ' dcm' : '') + (C.end ? ' dc-end' : ''); const b = !C.open && !off() && !(C.end && A.mob()) && C.bub;
    if (!C.open) self.lrChatSlide?.down(el, '.dc-p');
    el.innerHTML = (C.open ? panelH() : '') + (b ? `<button type="button" class="dc-bub" data-dc="open"><i>${A.esc(name())}</i><span>${A.esc(b)}</span></button>` : '') + repH(); keyPaint();
    if (C.open && A.mob()) { const p = el.querySelector('.dc-p'); p.insertAdjacentHTML('afterbegin', '<div class="grab" aria-hidden="true"></div>'); self.lrChatSlide?.up(p, C.t0 || 0, () => toggle(false, 1)); }
    const m = el.querySelector('.dc-m'); if (m) m.scrollTop = m.scrollHeight;
    const n = el.querySelector('.dc-in'); if (n) { n.oninput = () => { C.draft = n.value; }; n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') toggle(false); }; n.onkeyup = e => e.stopPropagation(); if (foc) { n.focus({ preventScroll: true }); try { n.setSelectionRange(at, at); } catch (e) { /* fine */ } } }
    fit(); place();
  }
  function toggle(on, still) { const was = C.open; C.open = on === undefined ? !C.open : on; if (C.open && !was) C.t0 = self.lrChatSlide?.swap ? 0 : performance.now(); if (C.open) { C.un = 0; C.bub = null; } else { const a = document.activeElement; if (a && C.el && C.el.contains(a)) a.blur(); C.note = ''; } if (!still) A.play('click'); /* a swipe has played it */ paint(); watch(); if (C.open && !A.mob()) { const n = C.el.querySelector('.dc-in'); if (n) n.focus({ preventScroll: true }); } }
  // phones: the panel stands on the keyboard while it's up
  function fit() { const p = C.el && C.el.querySelector('.dc-p:not(.dc-off)'); if (!p || !A.mob() || !self.visualViewport) return; const v = visualViewport, s = A.stage().getBoundingClientRect(), k = s.width / (A.stage().offsetWidth || 1) || 1, typing = p.contains(document.activeElement);
    const under = typing ? Math.max(0, (s.bottom - (v.offsetTop + v.height)) / k) : 0; p.style.bottom = under > 60 ? under + 6 + 'px' : ''; p.style.top = under > 60 ? Math.max(8, Math.min(410, (v.offsetTop - s.top) / k + 60)) + 'px' : ''; const m = p.querySelector('.dc-m'); if (m) m.scrollTop = m.scrollHeight; }
  const say = () => { const n = C.el.querySelector('.dc-in'), t = ((n && n.value) || '').trim(); if (!t) return; C.draft = ''; n.value = ''; C.note = ''; send({ t: 'chat', text: t }); n.focus({ preventScroll: true }); };
  function act(a, b) {
    if (a === 'open') return toggle(true); if (a === 'close') return toggle(false); if (a === 'rclose') { C.rep = null; return paint(); }
    A.play('click'); if (a === 'friends') { const f = fr(), s = self.lrChatSlide || {}; s.swap = true; try { toggle(false); return f && void f.open(); } finally { s.swap = false; } }
    if (a === 'off') { set(sessionStorage, once(), '1'); C.un = 0; C.bub = null; tell(); return paint(); }
    if (a === 'on') { set(sessionStorage, once(), null); set(localStorage, 'lrplay:chatoff', null); tell(); return paint(); }
    if (a === 'every') { set(localStorage, 'lrplay:chatoff', '1'); return paint(); }
    if (a === 'once') { set(localStorage, 'lrplay:chatoff', null); set(sessionStorage, once(), '1'); return paint(); }
    if (a === 'friend') { A.addFriend(); return paint(); }
    if (a === 'report') { C.rep = { why: '', done: C.sent }; return paint(); }
    if (a === 'why') { C.rep.why = b.dataset.k; C.rep.err = ''; return paint(); }
    if (a === 'rsend' && C.rep && C.rep.why) { const r = C.rep; r.busy = true; r.err = ''; send({ t: 'chatReport', reason: r.why }); paint(); setTimeout(() => { if (C.rep === r && r.busy) { r.busy = false; r.err = 'The room didn’t answer. Try again in a moment.'; paint(); } }, 8000); }
  }
  /* phones: the game's own question (a response, a choice) closes the chat, so it is never hidden while your clock runs; what you typed is kept. One that is fading out (.out) was already answered */
  const ASKS = '#layer .amenu.respond:not(.out), #layer > .dlg:not(.out)', asks = new MutationObserver(() => { if (C.open && document.querySelector(ASKS)) toggle(false); });
  const watch = () => { asks.disconnect(); const l = C.open && A.mob() && document.getElementById('layer'); if (l) asks.observe(l, { childList: true, subtree: true }); };
  const late = new MutationObserver(() => { place(); clearTimeout(C.lateT); C.lateT = setTimeout(place, 1400); });   // the XP bar, prizes and a rematch ask can come in after the picture
  const vv = () => fit(), rs = () => setTimeout(place, 180);
  return {
    mount(host, end) {
      const un = C.un; this.unmount(); const N = A.net(); if (!host || !A.on()) return; C.end = end || ''; if (end) { C.un = un; C.them = C.them === 'off' ? 'off' : 'gone'; addEventListener('resize', rs); }   // until the room says they're here too
      const el = document.createElement('div'); C.el = el; host.appendChild(el); const k = document.createElement('button'); k.type = 'button'; k.id = 'tChat'; C.key = k;
      if (end) { k.className = 'dc-key ' + (A.mob() ? 'dc-strip' : 'dc-web dc-pd'); host.appendChild(k); }
      else if (A.mob()) { k.className = 'gb ico dc-key'; const e = host.querySelector('#tEmote'); if (e) e.after(k); else host.appendChild(k); }
      else { k.className = 'dc-key dc-web'; host.appendChild(k); }   // css/online.css puts it after the Full screen key, or in its place while that key is hidden
      k.addEventListener('click', e => { e.stopPropagation(); k.blur(); const f = fr(); if (f && f.shown) return f.close(); if (f && f.n && !C.un && !C.open) return f.open(); toggle(); });
      el.addEventListener('click', e => { const b = e.target.closest('[data-dc]'); if (!b) return; e.stopPropagation(); act(b.dataset.dc, b); });
      el.addEventListener('submit', e => { e.preventDefault(); say(); }); el.addEventListener('focusin', () => setTimeout(fit, 60)); el.addEventListener('focusout', () => setTimeout(fit, 60));
      if (self.visualViewport) { visualViewport.addEventListener('resize', vv); visualViewport.addEventListener('scroll', vv); }
      paint(); if (N) tell(); { const pd = end && document.getElementById('pd'); if (pd) C.lateT = setTimeout(place, 1400); if (pd) late.observe(pd, { childList: true, subtree: true }); }
    },
    // the results picture is up (them = the opponent's name), and it's gone again
    mountEnd(host, them) { this.mount(host, them || 'Your opponent'); }, leaveEnd() { if (!C.end) return; send({ t: 'chatSet', on: !off(), end: 0 }); this.unmount(); }, place, gone() { if (C.end) { C.them = 'gone'; paint(); } },
    unmount() { asks.disconnect(); late.disconnect(); clearTimeout(C.lateT); C.end = ''; removeEventListener('resize', rs); clearTimeout(C.bubT); if (C.el) C.el.remove(); if (C.key) C.key.remove(); C.el = C.key = C.bub = C.rep = null; C.open = false; C.un = 0; C.note = ''; if (self.visualViewport) { visualViewport.removeEventListener('resize', vv); visualViewport.removeEventListener('scroll', vv); } },
    close() { if (C.open) toggle(false); }, repaint: () => paint(),
    // for the friends' chat, which stands in the same place: null while there is no opponent to write to
    seen: () => C.key && !C.end ? { name: name(), n: off() ? 0 : C.un, open: () => toggle(true), close: () => { if (C.open) toggle(false); }, paint: () => { const f = fr(), h = f ? f.n + '|' + f.shown : ''; if (h === C.frWas) return; C.frWas = h; C.open ? paint() : keyPaint(); } } : null,
    st(m) { C.me = m.me; C.them = m.them; C.until = m.until || 0; C.sent = !!m.sent; if (m.log) C.log = m.log; paint(); },
    msg(m) { C.log.push(m); if (C.log.length > 30) C.log.shift(); C.note = '';
      if (!m.me && !off() && !C.open) { fr()?.repaint(); C.un++; C.bub = m.text; clearTimeout(C.bubT); C.bubT = setTimeout(() => { C.bub = null; paint(); }, SHOW); A.play('click'); } paint(); },
    no(m) { C.note = m.why === 'filter' ? (m.kind === 'link' || m.kind === 'private' ? 'Not sent. Links and contact details aren’t allowed.' : 'Not sent. That message isn’t allowed.') : m.why === 'fast' ? `Slow down. You can write again in ${Math.max(1, Math.ceil((m.ms || 1000) / 1000))} seconds.` : ''; paint(); },
    reported(m) { if (m.ok) C.sent = true; if (!C.rep) return; C.rep.busy = false; if (m.ok) C.rep.done = true; else C.rep.err = m.why === 'no messages' ? `${name()} hasn’t sent you a message in this duel.` : m.why === 'sign in to report' ? 'Sign in to report.' : 'The report wasn’t sent. Try again in a moment.'; paint(); },
  };
}
