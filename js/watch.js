/* Learn Retro Play: watching a friend's duel (1.98; Zack picked "Friend's hand too", 2026-12-21). Spec: spectating.md; the room's side is in
   play/server/room/room.js (watchOpen, watchMsg, watchCut).
   A watcher sees the duel from one player's seat, with that player's hand, and never a question, so nothing here can make a move. The way in is a
   room code and a watch pass, which only that player's friends get, with their online status (js/friends.js). The board is the game's own online board:
   the room's messages go through a RoomHost (js/net.js) exactly like a player's, with a stand-in for the connection that sends nothing.
   Also here: the players' eye key (who is watching, whose side they see). Sizes follow the approved mock-ups (mockups/spectating/src.js). */
import { isFmt, fmtName, fmtShort } from './formats.js?v=1277&b=1798868486';
import { RoomHost, flipSeat, ROOM_API } from './net.js?v=1277&b=1798868486';

const ic = (p, s) => `<svg viewBox="0 0 24 24" style="width:${s}px;height:${s}px">${p}</svg>`;
const EYE = '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>', OUT = '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>', PPL = '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', CLK = '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>';   // Lucide (ISC)
const NO = { full: 'This duel is full.', signin: 'Sign in to watch.', self: "You're playing in this duel.", ended: 'That duel is over.', gone: 'Your friend left that duel, or lost their connection.', off: "This duel can't be watched right now.", server: "Can't reach the server right now. Try again in a moment." };
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* G: { net, token(), pid(), hud, start(o), stop(to), cur(), duel(), toast, esc, play, MOBILE } from game.js */
export function initWatch(G) {
  const M = () => !!G.MOBILE, q = s => document.querySelector(s), esc = G.esc;
  let W = null;   // the duel being watched: { name, code, pass, ws, seat, head, last, host, game, n, done, side, over, tries, from }

  /* ---------- the connection ---------- */
  async function watch(p, w) {   // p: { name }, w: { c, p } from the friend's status, or { ask: their id } for a computer duel nobody watches yet
    if (W) return; if (!w) return G.toast(NO.off);
    if (G.net.code) return G.toast('Leave your room first, then you can watch.');
    W = { name: p.name || 'your friend', code: w.c, pass: w.p, n: 1, tries: 0, from: G.cur(), first: true };
    const me = W; G.play('click'); G.toast(`Joining ${W.name}'s duel…`, 1500);
    setTimeout(() => { if (W === me && !W.last) out("Can't reach that duel right now. Try again in a moment."); }, 12000);
    me.live = !!w.live; if (w.ask) { me.ask = w.ask; return asking(me); }   // their game opens a room for it, and the way in comes with their status (got)
    open(me);
  }
  /* One missed connection isn't a duel that can't be watched (a player's Discord report, 2026-12-31: "this duel can't be watched right now", "can't reach the server right now").
     The friends server may be between connections, the room may not reach the accounts server for a second, and a phone drops a first try: each is tried again for a few
     seconds before anything is said, and a duel that has ended says so. Guard: tools/test_watch_retry.mjs */
  function asking(me, n = 0) { if (W !== me || me.code) return; if (G.ask(me.ask)) return; if (n >= 6) return out(NO.server); setTimeout(() => asking(me, n + 1), 1000); }
  const again = me => { if ((me.again = (me.again || 0) + 1) > 2) return false; setTimeout(() => { if (W === me && !me.ws) open(me); }, 1200 * me.again); return true; };
  async function refused(me) {   // the room wouldn't open the door: is the duel still there?
    let over = false;
    if (me.live) { const l = await Promise.resolve(G.net.live && G.net.live()).catch(() => null); if (W !== me) return; const row = l && (l.duels || []).find(x => x.code === me.code); if (l && !row && (l.n || 0) <= (l.duels || []).length) over = true; else if (row) me.pass = row.pass; }
    else { const i = await fetch(`${ROOM_API}/info?room=${me.code}`).then(async x => x.status === 410 || (x.status === 404 && (await x.json().catch(() => ({}))).error === 'no such room')).catch(() => false); if (W !== me) return; over = i; }
    if (over) return out(NO.ended); if (!again(me)) out(NO.off); }
  function got(id, w) { if (W && W.ask === id && !W.code) { W.code = w.c; W.pass = w.p; open(W); } }
  function lost(id) { if (W && W.ask === id && !W.code) out(NO.gone); }   // the friends hub says their duel ended or their game stopped answering
  async function open(me) {
    const tok = await Promise.resolve(G.token()).catch(() => null); if (W !== me) return;
    if (!tok) return out(NO.signin);
    let ws; try { ws = new WebSocket(`${ROOM_API.replace(/^http/, 'ws')}/ws?${new URLSearchParams({ room: me.code, watch: me.pass })}`); } catch (e) { return out(NO.off); }
    me.ws = ws; let opened = false;
    ws.onopen = () => { opened = true; ws.send(JSON.stringify({ t: 'watch', tok, pid: G.pid() })); };
    ws.onmessage = ev => { if (W !== me || me.ws !== ws) return; me.seen = Date.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
    ws.onerror = () => {};
    ws.onclose = e => { if (W !== me || me.ws !== ws) return; me.ws = null;
      if (e.code === 4000) return out('You opened this duel somewhere else, so it closed here.');
      if (!me.last && !opened) return refused(me);   // no connection, or the pass no longer works
      if (me.tries >= 6) return out('Lost the connection to that duel.');
      setTimeout(() => { if (W === me && !me.ws) open(me); }, Math.min(8000, 1000 * 2 ** me.tries++)); };
  }
  const send = o => { try { if (W && W.ws && W.ws.readyState === 1) W.ws.send(JSON.stringify(o)); } catch (e) {} };
  // back from another app or tab: catch up from the room in one go, and reopen a connection that died without saying so
  let hidAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hidAt = Date.now(); return; } if (!W || !W.last) return; const me = W;
    if (W.ws && Date.now() - hidAt > 5000) { const D = G.duel(); if (D && D.q) D.q.length = 0; const t = Date.now(); sync(); setTimeout(() => { if (W === me && me.ws && (me.seen || 0) < t) { const w = me.ws; me.ws = null; try { w.close(); } catch (e) {} me.tries = 0; open(me); } }, 5000); } });

  function onMsg(m) {
    if (m.t === 'wno') { if (m.why === 'server' && !W.last) { const me = W, w = W.ws; W.ws = null; try { w.close(); } catch (e) {} if (again(me)) return; } return out(NO[m.why] || NO.off); }
    if (m.t === 'wclosed') return out(m.why === 'off' ? `${W.name} turned off watching.` : 'The duel ended.');
    if (m.t === 'watching') { W.head = m; W.seat = m.seat; W.tries = 0; const p = m.players[m.seat]; if (p && p.name) W.name = p.name; return; }
    if (!W.head) return;
    if (m.t === 'watchn') { W.n = m.n; return barPaint(); }
    if (m.t === 'dropped') return G.hud().dropped({ seat: m.seat === W.seat ? 0 : 1, back: Math.round((m.back || 99000) / 1000) });
    if (m.t === 'back') return G.hud().back();
    if (m.t === 'siding') { W.side = { at: Date.now() + (m.left || 0), score: m.score }; if (W.done) panel(); return; }
    if (m.t === 'sideout') { W.over = { winner: m.winner, score: m.score, matchOver: true, why: m.why }; W.side = null; if (W.done) panel(); return; }
    if (m.t !== 'state' && m.t !== 'update') return;
    const next = !W.last || (m.game || 1) !== W.game || (W.done && !m.over);
    W.last = m; if (m.over) W.over = m.over;
    if (next) { W.game = m.game || 1; W.done = false; if (!m.over) { W.over = null; W.side = null; } return begin(); }
    if (W.starting || W.done) return;   // still loading the table: begin() draws the newest board; between games there is nothing to draw
    W.host.feed(m); clock(m);
  }
  const clock = m => { const c = m.clock; if (!c || !c.bank) return; const f = flipSeat({ bank: c.bank, on: c.on }, W.seat);
    G.hud().clock({ bank: f.bank.map(x => x / 1000), win: c.window != null ? c.window / 1000 : null, turnSeat: f.on === 0 || f.on === 1 ? f.on : null }); };
  function sync() { send({ t: 'sync' }); }

  /* ---------- the board ---------- */
  const people = () => { const P = W.head.players.map(p => ({ name: 'Player', ...(p || {}) })); return W.seat === 1 ? [P[1], P[0]] : P; };
  async function begin() {
    const me = W; panelOff(); W.starting = true;
    if (!W.host) W.host = new RoomHost({ readyForChoice: () => false, act: () => false, concede: () => true, back() {}, sync, get last() { return W && W.last; } }, () => me.seat);
    const [a, b] = people(), f = W.head.fmt;
    await G.start({ fmt: f, watch: W.name, me: a, opp: b, view: flipSeat(W.last.view, W.seat), host: W.host, deal: W.last.t === 'state', gone: () => W !== me });
    if (W !== me) return;
    W.starting = false; W.host.dealNext = true;
    // whatever came in meanwhile is in the newest message's board: draw that whole, never as a move on an empty table
    W.host.feed({ ...W.last, t: 'state' }); clock(W.last); barPaint(); leaveKey();
  }
  function barPaint() {
    if (!W || G.cur() !== 'duel') return; let e = q('#spBar'); if (!e) { e = document.createElement('div'); e.id = 'spBar'; e.className = 'sp sp-bar'; q('#s-duel').append(e); }
    e.innerHTML = `${ic(EYE, M() ? 20 : 24)}<b>Watching ${lrFdr.name(people()[0], esc(W.name))}</b>${isFmt(W.head.fmt) ? `<span class="sp-f" title="${fmtName(W.head.fmt)}">${fmtShort(W.head.fmt)}</span>` : ''}<span class="sp-n" title="Watching now">${ic(PPL, M() ? 15 : 17)}${W.n}</span>`; barFit();
  }
  // short phones (375x553, 360x640) have no room above the field: the bar sits in the gap between the keys and the hand
  function barFit() { const e = q('#spBar'), st = q('#stage'), dl = q('#dial'); if (!e || !dl) return; e.style.top = ''; if (!M() || !st.classList.contains('mline')) return;
    const r = st.getBoundingClientRect(), k = r.width / (st.offsetWidth || r.width); e.style.top = Math.round((dl.getBoundingClientRect().bottom - r.top) / k + 5) + 'px'; }
  addEventListener('resize', () => { if (W) setTimeout(barFit, 350); });
  function leaveKey() { if (q('#spLeave')) return; const b = document.createElement('button'); b.id = 'spLeave'; b.type = 'button'; b.className = 'gb'; b.innerHTML = `${ic(OUT, 19)}Leave<span class="shine"></span>`; b.onclick = () => { G.play('click'); out(); }; q('#s-duel .tools').append(b); }

  /* ---------- between games and after the match: the room sends the score and the clock, never a deck ---------- */
  let panT = 0;
  function ended() { if (!W) return; W.done = true; panel(); }
  function panel() {
    const host = q('#s-duel'); if (!W || !host) return; panelOff();
    const bo3 = W.head.rules.match !== 1, o = W.over || {}, side = W.side && !o.matchOver, sc = (side && W.side.score) || o.score || [0, 0], [x, y] = W.seat === 1 ? [sc[1], sc[0]] : sc, [a, b] = people();
    const won = o.winner === 0 || o.winner === 1 ? (o.winner === W.seat ? a : b).name : null, more = bo3 && !o.matchOver;
    const d = document.createElement('div'); d.id = 'spPanel'; d.innerHTML = `<div class="sp-dim"></div><div class="sp sp-pop sp-side"><div class="sp-cap">${more ? `Best of 3 · Game ${(W.game || 1) + 1} is next` : bo3 ? 'Best of 3 · Match over' : 'Duel over'}</div>
      <div class="sp-ttl">${more ? 'Players are siding' : won ? esc(won) + ' won' : "It's a draw"}</div>
      <div class="sp-sc"><span>${lrFdr.name(a, esc(a.name))}</span>${bo3 ? `<b>${x} - ${y}</b>` : '<i>vs</i>'}<span>${lrFdr.name(b, esc(b.name))}</span></div>
      ${side ? `<div class="sp-clk">${ic(CLK, 18)}<b></b></div>` : ''}<div class="sp-note">${more ? 'The next game opens here by itself.' : 'If they rematch, it opens here by itself.'}</div>
      <button type="button" class="sp-lv">${ic(OUT, 18)}Leave</button></div>`;
    host.append(d); q('#stage').classList.add('spw-end'); d.querySelector('.sp-lv').onclick = () => { G.play('click'); out(); };
    const tick = () => { const c = d.querySelector('.sp-clk b'); if (c && W && W.side) c.textContent = mmss(W.side.at - Date.now()); }; tick(); clearInterval(panT); panT = setInterval(tick, 500);
  }
  function panelOff() { clearInterval(panT); const e = q('#spPanel'); if (e) e.remove(); q('#stage').classList.remove('spw-end'); }

  function out(msg) {   // leave: nothing in the duel changes, so nothing is asked
    const me = W; if (!me) return; send({ t: 'leave' }); W = null; try { me.ws && me.ws.close(1000, 'left'); } catch (e) {}
    panelOff(); for (const s of ['#spBar', '#spLeave']) q(s)?.remove();
    if (me.last) G.stop(me.from && !['duel', 'load'].includes(me.from) ? me.from : 'title');
    if (msg) G.toast(msg, 4500);
  }

  /* ---------- the players' side: an eye key with how many friends are watching; it opens their names and whose side each one sees ---------- */
  let L = { n: 0, list: [] }, open2 = false;
  function eye(l) {
    if (l !== undefined) L = l || { n: 0, list: [] };
    const D = G.duel(), host = q('#s-duel'), on = L.n > 0 && host && D && !D.watch; if (!on) open2 = false;
    let k = q('#spEye'), p = q('#spNames'); if (!on || !open2) { if (p) p.remove(); p = null; } if (!on) { if (k) k.remove(); return; }
    if (!k) { k = document.createElement('button'); k.id = 'spEye'; k.type = 'button'; k.onclick = e => { e.stopPropagation(); G.play('click'); open2 = !open2; eye(); }; host.append(k); }
    k.className = 'sp sp-eye' + (open2 ? ' on' : ''); k.innerHTML = ic(EYE, M() ? 20 : 23) + L.n; k.setAttribute('aria-label', `${L.n} watching. Show who`); k.setAttribute('aria-expanded', open2);
    if (!open2) return;
    if (!p) { p = document.createElement('div'); p.id = 'spNames'; p.className = 'sp sp-pop'; host.append(p); }
    p.innerHTML = `<div class="sp-cap">Watching · ${L.n}</div><div class="sp-list">${L.list.map(x => `<div class="sp-row"><span class="sp-av">${ic(PPL, 20)}</span><div><b>${esc(x.name)}</b><small>${x.live ? 'From Live duels. Sees no hands or Set cards' : x.mine ? (G.hide() ? 'Sees your side, not your hand' : 'Sees your side and your hand') : `Sees ${esc(self.__lrOpp || 'your opponent')}'s side${x.hid ? ', not their hand' : ' and hand'}`}</small></div></div>`).join('')}</div>`;
  }
  document.addEventListener('pointerdown', e => { if (open2 && !e.target.closest('#spNames, #spEye')) { open2 = false; eye(); } }, true);
  G.net.on('watchers', eye);
  return { watch, got, lost, leave: out, ended, sync, eye, get on() { return W ? W.name : null; }, get state() { return W; } };
}
