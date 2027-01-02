/* Friends chat (Zack, 2026-12-30: "across the top makes the most sense next to friends"; approved picture 11-chat-anywhere-A). A Chat key beside Friends in
   the top bar of every menu screen opens it: a panel under the key on computers, a sheet on phones. Messages stay between visits (server/friend-chat.js).
   Friends only. In a duel (Zack, 2026-12-31: "lets add friend chat during duels") it stands where the duel chat does and never covers the board: a second tab beside
   the opponent's chat online (js/duel-chat.js chatTabs), and a Chat key of its own against the computer and while watching a friend.
   A = { G, FR, send, signed, pic, stOf, statS, need, open, test } from friends.js */
import { WHY, chatTabs } from './duel-chat.js?v=1277&b=1798868486';
const P = { flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', send: '<path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4Z"/>', msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>' };   // Lucide (ISC)
const ic = (k, s) => `<svg class="dc-i" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${P[k]}</svg>`;
export function friendChat(A) {
  const C = { el: null, id: null, p: null, list: new Map(), log: null, until: 0, note: '', rep: null, draft: {}, last: '', duel: false, key: null, bub: null, bubT: 0, opp: null };   // duel: the panel that is open stands in a duel. opp: the duel chat, while there is one
  const esc = s => A.G.esc(String(s == null ? '' : s)), M = () => A.G.MOBILE, stage = () => document.querySelector('#stage'), busy = () => ['duel', 'load'].includes(A.G.cur && A.G.cur());
  const friends = () => (A.FR.data && A.FR.data.friends) || [], of = id => friends().find(f => f.id === id), un = id => (C.list.get(id) || {}).n || 0, q = s => C.el && C.el.querySelector(s);
  const inDuel = () => !!(A.G.chatDuel && A.G.chatDuel()), able = () => A.signed() && (A.FR.data ? friends().length : C.list.size) > 0, quiet = () => { try { return localStorage.getItem('lrplay:chatoff') === '1'; } catch (e) { return false; } };
  const order = () => [...friends()].sort((a, b) => ((C.list.get(b.id) || {}).at || 0) - ((C.list.get(a.id) || {}).at || 0) || (A.stOf(a) === 'off' ? 1 : 0) - (A.stOf(b) === 'off' ? 1 : 0));
  const total = () => { let n = 0; for (const [id, x] of C.list) if (!A.FR.data || of(id)) n += x.n || 0; return n; };
  const say = o => { if (!A.test()) return A.send(o); fake(o); return true; };
  function fake(o) {   // testing only (__lr.friends.test): answers as the server would
    const t = A.test(), L = ((t.chat ||= {})[o.id || o.to] ||= []); if (o.t === 'copen' && o.id) on({ t: 'chat', id: o.id, log: [...L] });
    if (o.t === 'msg') { const x = { me: 1, x: o.text, at: Date.now() }; L.push(x); on({ t: 'msg', id: o.to, ...x }); } if (o.t === 'crep') on({ t: 'creped', id: o.id, ok: true }); }
  const day = t => { const d = new Date(t), n = new Date(), y = new Date(n - 864e5), at = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); return (d.toDateString() === n.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + ', ' + at; };
  const logH = () => { if (!C.p) return ''; if (!C.log) return '<div class="fc-t">Loading…</div>'; if (!C.log.length) return `<div class="fc-t">Say hello to ${esc(C.p.name)}.</div>`;
    let was = 0; return C.log.map(m => { const cut = m.at - was > 36e5; was = m.at; return `${cut ? `<div class="fc-t">${day(m.at)}</div>` : ''}<div class="fc-m${m.me ? ' me' : ''}">${esc(m.x)}</div>`; }).join(''); };
  const face = (p, s) => `<span class="fc-p${A.stOf(p) === 'off' ? '' : A.stOf(p) === 'duel' ? ' on du' : ' on'}">${A.pic(p, s)}</span>`;
  const stop = () => C.until > Date.now() ? 'Your chat is off until ' + new Date(C.until).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '.' : C.p && A.FR.data && !of(C.p.id) ? `You and ${C.p.name} aren’t friends any more.` : '';
  const headH = () => `${C.p ? `<span class="pz fc-hp">${face(C.p, 40)}</span><div class="fc-w"><b>${A.name(C.p)}</b><span class="${A.stOf(C.p)}">${A.statS(C.p)}</span></div>` : '<div class="fc-w"><b>Chat</b></div>'}${C.p && C.log && C.log.some(m => !m.me) ? `<button type="button" class="fc-b" data-fc="report" aria-label="Report ${esc(C.p.name)}" title="Report">${ic('flag', 19)}</button>` : ''}<button type="button" class="fc-b" data-fc="close" aria-label="Close chat">${ic('x', 20)}</button>`;
  const rowH = () => order().map(f => `<button type="button" class="fc-f${C.p && C.p.id === f.id ? ' sel' : ''}" data-fc="who" data-id="${esc(f.id)}" title="${esc(f.name)}" aria-label="Chat with ${esc(f.name)}${un(f.id) ? `, ${un(f.id)} new` : ''}"${C.p && C.p.id === f.id ? ' aria-current="true"' : ''}>${face(f, 42)}<b class="fc-nm" translate="no">${esc(f.name)}</b>${un(f.id) ? `<u translate="no">${un(f.id) > 9 ? '9+' : un(f.id)}</u>` : ''}</button>`).join('');
  const footH = () => { const s = stop(); return !C.p ? '' : s ? `<div class="fc-t">${esc(s)}</div>` : `<form><input class="fc-in" type="text" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Message ${esc(C.p.name)}" aria-label="Message ${esc(C.p.name)}"><button type="submit" class="fc-b go" aria-label="Send">${ic('send', 19)}</button></form>`; };
  const emptyH = () => !A.FR.data ? '<div class="fc-t">Loading your friends…</div>' : A.FR.err && !friends().length ? `<div class="fc-t">${esc(A.FR.err)}</div>` : '<div class="fc-t">Add a friend to start a chat. You can write to each other from any menu, and messages stay here.</div><button type="button" class="fc-add" data-fc="add">Add friend</button>';
  function repH() { const r = C.rep; if (!r) return ''; const n = esc(C.p.name), two = b => `<div class="dc-two">${b}</div>`;
    if (r.done) return `<div class="dc-dim" data-fc="rclose"></div><div class="dc-r" role="dialog" aria-label="Report sent"><h2>${r.done === 2 ? 'Already reported' : 'Report sent'}</h2><div class="dc-t">${r.done === 2 ? `You reported ${n} today. A person will read it.` : `Thanks. A person will read it. ${n} isn’t told.`} You can also block them in Friends.</div>${two('<button type="button" class="o" data-fc="rclose">Done</button>')}</div>`;
    return `<div class="dc-dim" data-fc="rclose"></div><div class="dc-r" role="dialog" aria-label="Report"><h2>Report ${n}’s chat</h2><div class="dc-t">What happened?</div>${WHY.map(([k, t]) => `<button type="button" class="dc-o${r.why === k ? ' on' : ''}" role="radio" aria-checked="${r.why === k}" data-fc="why" data-k="${k}">${t}</button>`).join('')}
      <div class="dc-s">Your last messages with ${n} are sent with your report. A person reads every report.</div>${r.err ? `<div class="dc-err" role="alert">${esc(r.err)}</div>` : ''}${two(`<button type="button" data-fc="rclose">Cancel</button><button type="button" class="o" data-fc="rsend"${!r.why || r.busy ? ' disabled' : ''}>${r.busy ? 'Sending…' : 'Send report'}</button>`)}</div>`; }
  // only what changed is redrawn, so the text box (and a phone's keyboard) stays as it is while messages come in
  const put = (s, h) => { const e = q(s); if (!e || e._h === h) return false; e._h = h; e.innerHTML = h; return true; };
  function paint() {
    self.lrBarSync?.(); keySync(); if (!C.el) return; if (C.p) C.p = of(C.p.id) || C.p; else pick();
    if (C.duel) { const o = C.opp && C.opp(); put('.fc-tabs', o ? chatTabs(esc(o.name), 1, o.n, 0) : ''); q('.fc-tabs').hidden = !o; }
    const row = q('.fc-r'), x = row.scrollLeft; put('.fc-h', headH()); if (put('.fc-r', rowH())) { row.scrollLeft = x; const s = row.querySelector('.sel'), at = s ? C.id + '|' + [...row.children].indexOf(s) : ''; if (s && at !== C.at) { const l = s.offsetLeft - row.offsetLeft; if (l < row.scrollLeft + 8 || l + s.offsetWidth > row.scrollLeft + row.clientWidth - 8) row.scrollLeft = Math.max(0, l - 12); } C.at = at; }   // newest chats come first: the row follows the one you're in row.hidden = !friends().length;
    if (put('.fc-l', C.p ? logH() : emptyH())) { const l = q('.fc-ls'); l.scrollTop = l.scrollHeight; } put('.fc-n', esc(C.note)); q('.fc-n').hidden = !C.note;
    if (put('.fc-bt', footH())) { const i = q('.fc-in'); if (i) { i.value = C.draft[C.id] || ''; i.oninput = () => { C.draft[C.id] = i.value; }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); }; i.onkeyup = i.onkeypress = e => e.stopPropagation(); } } q('.fc-bt').hidden = !C.p;
    put('.fc-rep', repH());
  }
  function pick() { if (C.el && !C.p) { const L = order(), f = of(C.last) && !L.some(x => un(x.id)) ? of(C.last) : L.find(x => un(x.id)) || L[0]; if (f) go(f.id, 1); } }
  function go(id, quiet) { const f = of(id); if (!f) return; C.id = C.last = id; C.p = f; C.log = null; C.note = ''; const x = C.list.get(id); if (x) x.n = 0; if (!document.hidden) say({ t: 'copen', id }); if (!quiet) { paint(); focus(); } }
  const focus = () => { if (!M()) q('.fc-in')?.focus({ preventScroll: true }); };
  async function open(id) {
    const duel = inDuel(); if (!A.signed()) return duel ? undefined : A.open(); if (busy() && !duel) return; bubble(); if (C.el) { if (id && id !== C.id) go(id); return; }
    const el = document.createElement('div'); el.id = 'frChat'; el.className = 'dcx fcx' + (M() ? ' dcm' : '') + (duel ? ' fc-duel' : ''); C.duel = duel; el.innerHTML = `${M() && !duel ? '<div class="fc-bg" data-fc="close"></div>' : ''}<div class="fc-pan" role="dialog" aria-label="Chat with friends">${M() ? '<div class="grab"></div>' : ''}${duel ? '<div class="fc-tabs" hidden></div>' : ''}<div class="fc-h"></div><div class="fc-r pz"></div><div class="fc-ls"><div class="fc-l" aria-live="polite"></div></div><div class="fc-n" role="status"></div><div class="fc-bt"></div></div><div class="fc-rep"></div>`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-fc]'); if (b) { e.stopPropagation(); act(b.dataset.fc, b); } }); el.addEventListener('submit', e => { e.preventDefault(); write(); });
    for (const k of ['focusin', 'focusout']) el.addEventListener(k, () => setTimeout(fit, 60));
    C.el = el; stage().appendChild(el); if (id && of(id)) go(id, 1); paint(); self.lrChatSlide?.up(q('.fc-pan'), self.lrChatSlide.swap ? 0 : performance.now(), close); if (duel && M()) { const l = document.getElementById('layer'); if (l) asks.observe(l, { childList: true, subtree: true }); } focus();
    if (!A.FR.data || A.FR.err) { await A.need(); paint(); }
  }
  function close() { asks.disconnect(); if (!C.el) return; C.el.contains(document.activeElement) && document.activeElement.blur(); self.lrChatSlide?.down(C.el, '.fc-pan'); C.el.remove(); C.el = C.p = C.id = C.log = C.rep = null; C.note = ''; C.duel = false; say({ t: 'copen' }); self.lrBarSync?.(); keySync(); }
  const down = 'Can’t reach the server right now. Try again in a moment.';
  function write() { const i = q('.fc-in'), t = (i && i.value || '').trim(); if (!t) return; if (!say({ t: 'msg', to: C.id, text: t })) { C.note = down; return paint(); } C.sent = t; i.value = C.draft[C.id] = ''; C.note = ''; paint(); i.focus({ preventScroll: true }); }
  function act(a, b) { const r = C.rep; A.G.S && A.G.S.play && A.G.S.play('click');
    if (a === 'close') return close(); if (a === 'opp') { const s = self.lrChatSlide || {}; s.swap = true; try { close(); return C.opp && C.opp().open(); } finally { s.swap = false; } } if (a === 'who') return go(b.dataset.id); if (a === 'add') { close(); return A.open('add'); }
    if (a === 'report') C.rep = { why: '' }; if (a === 'rclose') C.rep = null; if (a === 'why') { r.why = b.dataset.k; r.err = ''; }
    if (a === 'rsend' && r && r.why) { r.busy = true; r.err = ''; if (!say({ t: 'crep', id: C.id, reason: r.why })) { r.busy = false; r.err = down; } setTimeout(() => { if (C.rep === r && r.busy) { r.busy = false; r.err = down; paint(); } }, 8000); }
    paint(); }
  // phones: the sheet stands on the keyboard while it's up
  function fit() { const p = q('.fc-pan'); if (!p || !M() || !self.visualViewport) return; const v = visualViewport, s = stage().getBoundingClientRect(), k = s.width / (stage().offsetWidth || 1) || 1, under = p.contains(document.activeElement) ? Math.max(0, (s.bottom - (v.offsetTop + v.height)) / k) : 0, up = under > 60;
    if (C.duel) { p.style.bottom = up ? under + 6 + 'px' : ''; p.style.top = up ? Math.max(8, Math.min(410, (v.offsetTop - s.top) / k + 60)) + 'px' : ''; const l = q('.fc-ls'); l.scrollTop = l.scrollHeight; return; }
    p.style.bottom = up ? under + 'px' : ''; p.style.top = up ? Math.max(8, (v.offsetTop - s.top) / k + 8) + 'px' : ''; const l = q('.fc-ls'); l.scrollTop = l.scrollHeight; }
  function on(m) {
    if (m.t === 'chats') { C.until = m.until || 0; C.list = new Map(m.list.map(x => [x.id, x])); if (C.id) { const x = C.list.get(C.id); if (x) x.n = 0; if (!document.hidden) say({ t: 'copen', id: C.id }); } }
    if (m.t === 'chat' && m.id === C.id) C.log = m.log;
    if (m.t === 'cread') { const x = C.list.get(m.id); if (x) x.n = 0; }
    if (m.t === 'msg') { const here = m.id === C.id && !document.hidden, x = C.list.get(m.id) || { id: m.id, n: 0 }; x.at = m.at; x.last = { me: m.me, x: m.x }; if (!m.me) x.n = here ? 0 : m.n || x.n + 1; C.list.set(m.id, x);
      if (m.id === C.id && C.log) { C.log.push({ me: m.me, x: m.x, at: m.at }); if (C.log.length > 60) C.log.shift(); if (!m.me) C.note = ''; } if (!m.me && !here && !(busy() && quiet()) && A.G.S && A.G.S.play) A.G.S.play('click'); if (!m.me && !here && inDuel() && !C.el && !quiet()) bubble(m.id, m.x); }
    if (m.t === 'msgno' && m.to === C.id) { C.note = m.why === 'filter' ? (m.kind === 'link' || m.kind === 'private' ? 'Not sent. Links and contact details aren’t allowed.' : 'Not sent. That message isn’t allowed.') : m.why === 'fast' ? `Slow down. You can write again in ${Math.max(1, Math.ceil((m.ms || 1000) / 1000))} seconds.` : m.why === 'friend' ? 'Not sent. You can only write to friends.' : m.why === 'down' ? down : '';
      if (m.why === 'paused') C.until = m.until; const i = q('.fc-in'); if (['fast', 'down'].includes(m.why) && C.sent && i && !i.value) i.value = C.draft[C.id] = C.sent; }
    if (m.t === 'creped' && C.rep && m.id === C.id) { C.rep.busy = false; if (m.ok) C.rep.done = m.already ? 2 : 1; else C.rep.err = 'The report wasn’t sent. Try again in a moment.'; }
    paint();
  }
  /* in a duel: the key, and a friend's new message for a few seconds. With an opponent's chat on screen that one's key counts for both */
  const asks = new MutationObserver(() => { if (C.duel && document.querySelector('#layer .amenu.respond:not(.out), #layer > .dlg:not(.out)')) close(); });   // phones: the game's own question closes it, as it does the duel chat
  function bubble(id, text) { clearTimeout(C.bubT); if (C.bub) C.bub.remove(); C.bub = null; const f = id && of(id); if (!f) return;
    const b = C.bub = document.createElement('div'); b.className = 'dcx fc-bubs' + (M() ? ' dcm' : ''); b.innerHTML = `<button type="button" class="dc-bub"><i>${esc(f.name)}</i><span>${esc(text)}</span></button>`; b.firstChild.onclick = e => { e.stopPropagation(); C.opp?.()?.close(); open(id); }; stage().appendChild(b); C.bubT = setTimeout(() => bubble(), 5000); }
  function keySync() {
    const own = C.opp && C.opp(), want = inDuel() && able(); if (!want) { if (C.duel && C.el) close(); if (C.bub) bubble(); } if (own) own.paint();
    if (!want || own || (A.G.chatRoom && !A.G.chatRoom())) { if (C.key) { C.key.remove(); C.key = null; } return; }
    if (!C.key || !C.key.isConnected) { const k = C.key = document.createElement('button'), t = M() && document.querySelector('#s-duel .tools'); k.type = 'button'; k.id = 'tChat'; k.className = t ? 'gb ico dc-key' : 'dc-key dc-web'; k.onclick = e => { e.stopPropagation(); k.blur(); A.G.S?.play?.('click'); C.el ? close() : open(); }; if (t) { const l = t.querySelector('#spLeave'); l ? l.before(k) : t.appendChild(k); } else stage().appendChild(k); }
    const n = total(), t = n ? `Chat, ${n} new` : 'Chat with friends', k = C.key; k.classList.toggle('fc-key', !stage().classList.contains('spw')); /* the full row of your own duel; a watcher's has only Log, Chat and Leave */ k.classList.toggle('on', !!C.el); k.setAttribute('aria-expanded', !!C.el); if (k.title !== t) { k.title = t; k.setAttribute('aria-label', t); } const h = ic('msg', M() ? 22 : 25) + (n ? `<u translate="no">${n > 9 ? '9+' : n}</u>` : ''); if (k._h !== h) { k._h = h; k.innerHTML = h; }
  }
  setInterval(() => { if (C.key || C.duel || C.bub || inDuel()) keySync(); }, 1000);   // a duel that ends, a new game, a room that connects again
  addEventListener('lr:show', e => { if (['duel', 'load'].includes(e.detail) || M() || C.duel) close(); if (e.detail === 'duel' && A.signed() && !A.FR.data) A.need(); setTimeout(keySync, 0); }); addEventListener('lr:friends', paint);
  document.addEventListener('visibilitychange', () => { if (C.id) say(document.hidden ? { t: 'copen' } : { t: 'copen', id: C.id }); });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !C.el) return; e.stopImmediatePropagation(); e.preventDefault(); if (C.rep) { C.rep = null; paint(); } else close(); }, true);
  if (self.visualViewport) for (const k of ['resize', 'scroll']) visualViewport.addEventListener(k, () => { if (C.el) fit(); });
  return { on, open, close, able, sync: () => C.el ? paint() : keySync(), duelWith: f => { C.opp = f; }, toggle: () => C.el ? close() : open(), count: total, shown: () => !!C.el, reset() { close(); C.list = new Map(); C.until = 0; C.draft = {}; C.last = ''; self.lrBarSync?.(); } };
}
