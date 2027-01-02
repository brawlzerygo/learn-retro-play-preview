/* Learn Retro Play: online rooms, the client side of the room server (play/server/room/room.js). 1.93.
   makeNet(G) -> the object the room screens use (js/online.js, as G.net): create, join, the lobby, ready, phrases, rewind, rematch, leave.
   RoomHost: a stand-in for the duel host (js/worker.js) during an online duel. game.js talks to it exactly as to the Worker
   (postMessage / onmessage); it turns the room's state and update messages into the Worker's 'update' messages, seen from your seat.
   The room sends views indexed by real seat (p[0] is seat 0); the game always draws itself as player 0, so seat 1 flips every player number.
   Reconnects: a dropped socket comes back with its seat token, every 1, 2, 4... s, while the room holds the seat (99 s).
   No keys or secrets here; the seat token lives in sessionStorage so a reload rejoins the same seat. */

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const RPORT = LOCAL ? ((/[?&]roomport=(\d{4,5})\b/.exec(location.search) || [])[1] || '8791') : '';   // localhost only: ?roomport=8793 points a test at a second local room server
export const ROOM_API = LOCAL ? 'http://127.0.0.1:' + RPORT : /^preview-play\.learnretro\.com$/.test(location.hostname) ? 'https://preview-rooms.learnretro.com' : 'https://rooms.learnretro.com';   // the preview's own rooms (2026-12-15)
const WS_API = ROOM_API.replace(/^http/, 'ws');
const KEEP = 'lrplay:room';
const PNUM = new Set(['p', 'owner', 'ctrl', 'prevCtrl', 'tp', 'winner', 'from', 'seat', 'on']);

// seat 1 sees itself as player 0: swap 0 and 1 in every player number, and the order of view.p
export function flipSeat(o, seat) {
  if (seat !== 1 || o == null) return o;
  const f = x => {
    if (Array.isArray(x)) return x.map(f);
    if (!x || typeof x !== 'object') return x;
    const r = {};
    for (const k in x) {
      const v = x[k];
      if (PNUM.has(k) && (v === 0 || v === 1)) r[k] = 1 - v;
      else if (k === 'p' && Array.isArray(v) && v.length === 2 && v[0] && typeof v[0] === 'object' && 'lp' in v[0]) r[k] = [f(v[1]), f(v[0])];
      else if ((k === 'bank' || k === 'drop' || k === 'score' || k === 'slv' || k === 'xslv' || k === 'brd') && Array.isArray(v) && v.length === 2) r[k] = [v[1], v[0]];
      else r[k] = f(v);
    }
    return r;
  };
  return f(o);
}

export function makeNet(G) {
  const L = new Map();
  const N = { ws: null, code: null, seat: null, token: null, fmt: null, want: false, tries: 0, last: null, lobby: null, host: null, sent: null };   // sent: the deck the room holds for this seat, kept through a reload. Siding checks its own copy against it
  const emit = (t, d) => { for (const fn of L.get(t) || []) { try { fn(d); } catch (e) { console.error('net', t, e); } } };
  let outAt = 0;   // when the room last heard anything but a ping from us (a ping is answered by Cloudflare and never wakes the room)
  const send = o => { try { if (N.ws && N.ws.readyState === 1) { N.ws.send(JSON.stringify(o)); if (o.t !== 'ping') outAt = Date.now(); return true; } } catch (e) {} return false; };
  /* the seat is also kept in localStorage with a heartbeat (a player's report R-1844, Dec 15): Safari crashed mid duel, the reopened page was a new
     tab with no sessionStorage, so it couldn't take its seat back and the duel was lost. A new tab takes the seat only once the old tab's heartbeat
     has stopped (KEEP_LIVE), and only while the room still holds a dropped seat (KEEP_MAX, the room's 180 s away limit). */
  const KEEP_X = KEEP + ':x', KEEP_LIVE = 10000, KEEP_MAX = 180000;
  const keepX = () => { try { if (N.code && N.token) localStorage.setItem(KEEP_X, JSON.stringify({ code: N.code, token: N.token, fmt: N.fmt, lobby: N.lobby || null, sent: N.sent || null, at: Date.now() })); else localStorage.removeItem(KEEP_X); } catch (e) {} };
  const keep = () => { try { if (N.code && N.token) sessionStorage.setItem(KEEP, JSON.stringify({ code: N.code, token: N.token, fmt: N.fmt, lobby: N.lobby || null, sent: N.sent || null })); else sessionStorage.removeItem(KEEP); } catch (e) {} keepX(); };
  setInterval(() => { if (N.code && N.token && N.ws && !document.hidden) keepX(); }, 4000);
  /* a player's report (Dec 23, 2026): a page closed by accident and opened again in a new tab within KEEP_LIVE was turned away and never tried
     again, so the duel was lost. A page that closes now says its seat is free (gone), and a new tab that finds no such note (a crash) waits
     for the old heartbeat to stop. Null when there is no seat, or when another tab is still playing it. */
  if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (!N.code || !N.token || !N.ws) return;
    try { const x = JSON.parse(localStorage.getItem(KEEP_X) || 'null'); if (x && x.token === N.token) localStorage.setItem(KEEP_X, JSON.stringify({ ...x, at: Date.now(), gone: 1 })); } catch (e) {} });
  const nap = ms => new Promise(r => setTimeout(r, ms));
  let LEFT = null;   // the seat this tab last left, in case the room never heard it
  const hello = () => { send({ t: 'hello', ...me() }); Promise.resolve(G.token ? G.token() : null).catch(() => null).then(tok => { if (tok) send({ t: 'hello', ...me(), tok }); }); };   // signed in: the account, so the game counts XP
  let seatRun = 0;   // a newer room, or leaving, calls off a return still being tried
  const freeSeat = async (live, onWait) => { let first = null;
    for (let i = 0; i < 16 && live(); i++) {
      let x = null; try { x = JSON.parse(localStorage.getItem(KEEP_X) || 'null'); } catch (e) {}
      const age = x ? Date.now() - (+x.at || 0) : -1; if (!x || !x.code || !x.token || age < 0 || age >= KEEP_MAX) return null;
      if (x.gone || age > KEEP_LIVE) return x;
      if (first == null) first = x.at; else if (x.at !== first) return null;
      if (i === 5 && onWait) onWait();   // past one heartbeat with no beat: the old tab is gone
      await nap(1000);
    } return null; };
  /* this browser's random id (the one its computer duels carry) and the game's version, so the room can save the duel for the computer to
     learn from (2026-12-13). A browser that had turned off the old Link my duels switch sends no id, the same as computer duels. */
  const pidOf = () => { try { const st = JSON.parse(localStorage.getItem('lrplay:set') || '{}'); if (st.share === false) return null;
    let id = localStorage.getItem('lrplay:pid'); if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); localStorage.setItem('lrplay:pid', id); } return id; } catch (e) { return null; } };
  const VER = (() => { try { return +new URL(import.meta.url).searchParams.get('v') || null; } catch (e) { return null; } })();
  const me = () => { const u = G.me ? G.me() : {}; return { pid: pidOf(), v: VER, name: u.name || 'Player', pfp: u.pfp ? String(u.pfp) : null, level: u.level || null, rank: u.rank || null, tname: u.tname || null, tc: u.tc || null }; };
  let pingT = 0, backT = 0, dropAt = 0, seenAt = 0, wakeT = 0, ansT = 0;
  // a phone that switches apps can come back to a dead socket that still says open: no close event, every answer silently lost, and
  // no way to move or give up (a player's Discord test, Dec 11). Any message counts as a sign of life; a quiet socket is checked with a
  // ping when the game is shown again and every 15 s, and dropped and reopened when nothing comes back
  const kick = () => { const w = N.ws; if (!w) return; N.ws = null; try { w.close(4001, 'no answer'); } catch (e) {} lost(); };
  const check = wait => { if (!N.ws || !N.want) return; const t0 = Date.now(); send({ t: 'ping' }); clearTimeout(wakeT); wakeT = setTimeout(() => { if (seenAt < t0) kick(); }, wait); };
  /* waiting on the other player, a dead socket also loses the word that it's your move: the board stood still for up to 50 s while your own clock ran
     (R-2765, 2026-12-28). So a wait is checked every few seconds. Guard: tools/online-dead-socket-e2e.mjs [outdir] phone wait */
  const waits = () => { const m = N.last; return !!(m && m.view && !m.prompt && !m.over) && !(typeof document !== 'undefined' && document.hidden); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden || !N.want || !N.token) return;
    if (N.taken) { N.taken = false; dropAt = 0; clearTimeout(backT); N.tries = 0; return lost(); }   // the seat went to another tab: the one being looked at takes it
    if (N.ws) return check(4000);
    if (dropAt && Date.now() - dropAt <= 99000) { clearTimeout(backT); N.tries = 0; lost(); } });   // closed while away: try again now, not after the backoff
  if (typeof addEventListener === 'function') addEventListener('online', () => { if (N.want && N.token && !N.ws && !N.taken) { clearTimeout(backT); N.tries = 0; lost(); } });

  function open(qs, live) {
    return new Promise((res, rej) => {
      const ws = new WebSocket(`${WS_API}/ws?${qs}`); let joined = false;
      ws.onmessage = ev => { if (joined && N.ws !== ws) return; seenAt = Date.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'joined' && live && !live()) { try { ws.close(1000, 'called off'); } catch (e) {} return; }
        if (m.t === 'joined') { N.taken = false; N.synced = false; joined = true; N.ws = ws; N.seat = m.seat; N.token = m.token; N.code = m.code; N.fmt = m.fmt; N.tries = 0; keep();
          clearInterval(pingT); let asked = 0; pingT = setInterval(() => { const q = Date.now() - seenAt, w = waits(); if (w ? q > 8000 : q > 25000 && Date.now() - asked > 14000) { asked = Date.now(); check(w ? 5000 : 10000); } }, 6000);   // only a quiet socket is pinged (Cloudflare answers it; the room sleeps on)
          if (dropAt) { dropAt = 0; emit('back', { seat: 0 }); }
          res(m); }
        onMsg(m); };
      ws.onclose = e => { if (!joined) return rej(new Error("Couldn't join that room.")); if (N.ws !== ws) return;
        // 4000: this seat was opened in another tab. Taking it straight back made the two tabs throw each other out for the rest of the duel
        if (e && e.code === 4000) { clearInterval(pingT); N.ws = null; N.taken = true; return emit('taken', {}); }
        lost(); };
      ws.onerror = () => {};
    });
  }
  function lost() {
    clearInterval(pingT); N.ws = null;
    if (!N.want || !N.token) return;
    if (!dropAt) { dropAt = Date.now(); emit('selfDropped', { back: 99 }); }
    if (Date.now() - dropAt > 99000) { N.want = false; keep(); return emit('error', { message: 'Lost the connection to the room.' }); }
    clearTimeout(backT); backT = setTimeout(() => open(new URLSearchParams({ room: N.code, token: N.token })).then(() => send({ t: 'sync' })).catch(lost), Math.min(8000, 1000 * 2 ** N.tries++));
  }
  /* friends can watch (1.98): with Settings > Who can watch my duels not Nobody, a friend room gives this seat a watch pass, which goes out only to
     friends with the online status (js/friends.js). wt on 'joined' says the room knows watching. Quick match rooms give one too since 1.98.1. */
  const watchOk = () => { try { return !!self.LR_198 && JSON.parse(localStorage.getItem('lrplay:set') || '{}').watch !== false; } catch (e) { return true; } };
  // Hand hidden: a room from before it (wt 1) would show the hand, so nobody watches there
  const watchHide = () => { try { return JSON.parse(localStorage.getItem('lrplay:set') || '{}').watch === 'board'; } catch (e) { return false; } };
  // Who can watch my duels: Everyone puts this seat's Quick match and ranked duels in Live duels, when the other player's setting says so too
  const watchPub = () => { try { const s = JSON.parse(localStorage.getItem('lrplay:set') || '{}'); return (s.watchBy || (s.watch === false ? 'none' : 'all')) === 'all'; } catch (e) { return false; } };
  /* Chain: Bluff (I-3022): the room holds the chances this player has nothing for, so it has to know. Sent on joining and when the setting changes, only to a
     room that says it knows it (bf) */
  const bluffTell = () => { let on = false; try { on = JSON.parse(localStorage.getItem('lrplay:set') || '{}').chain === 'bluff'; } catch (e) {} if (!N.bf || on === N.bfOn) return; N.bfOn = on; send({ t: 'bluff', on }); };
  const watchAllow = again => { const hide = watchHide(), on = watchOk() && !(hide && N.wt < 2), pub = on && watchPub(), k = on + ':' + hide + ':' + pub; if (!N.wt || (!again && k === N.won)) return; N.won = k; send({ t: 'watchSet', on, hide, pub }); };
  function onMsg(m) {
    const s = N.seat;
    if (m.t === 'joined') { N.bf = m.bf; N.bfOn = null; bluffTell(); N.wt = m.wt; N.wp = null; N.wl = null; if (m.wt) watchAllow(true); return; }
    if (m.t === 'watchpass') { N.wp = m.pass || null; return emit('watchpass'); }
    if (m.t === 'watchers') { N.wl = { n: m.n, max: m.max || 8, list: (m.list || []).map(x => ({ name: x.name, mine: x.seat === s, ...(x.hid ? { hid: 1 } : {}), ...(x.live ? { live: 1 } : {}) })) }; emit('watchers', N.wl); return emit('watchpass'); }
    if (m.t === 'closed' && m.mm) { N.want = false; N.token = null; N.mm = null; keep(); return emit('mmclosed', { why: m.why || '' }); }   // a Quick match that never started: the game puts you back in line
    if (m.t === 'closed') { N.want = false; N.token = null; keep(); return emit('closed', { msg: typeof m.msg === 'string' ? m.msg : '' }); }   // the host closed the room before the duel
    if (m.t === 'lobby') { const P = m.players || [null, null];
      if (m.fmt) N.fmt = m.fmt;   // the host changed the format: follow it (Zack, 2026-12-10, room rules)
      N.lobby = { rep: !!m.rep, ch: !!m.ch /* duel chat */, sx: !!m.sx /* the room takes Extra Deck siding (R-1746) */, mm: !!N.mm, rk: !!m.rk, fmt: m.fmt, seats: m.seats, you: m.you, host: P[0], guest: P[1], players: P, rules: m.rules, code: m.code, ready: m.ready, score: m.score, game: m.game, lim: m.lim || null }; keep();
      return emit('lobby', N.lobby); }
    if (m.t === 'state' || m.t === 'update') {
      if (m.t === 'state') N.synced = true;
      const first = m.t === 'state' && !N.last; N.last = m;
      /* A reconnect after a game gets that finished game again. It isn't a new start: the board, the end screen and its level up would play over each time the connection
         came back, and siding never got a turn (a player's Discord report, 2026-12-31: "continuously display the level up rewards"). Guard: CASE=level tools/test_side_return.mjs */
      const end = m.over ? [N.code, m.over.game, m.over.rid].join(':') : null, again = !!end && end === N.ended && !N.started && !first; N.ended = end;
      if (again) return;
      if (first || (m.t === 'state' && !N.started)) { N.started = true; emit('start', { seat: s, view: flipSeat(m.view, s), game: N.lobby ? N.lobby.game : 1 }); }
      if (m.over) { N.started = false; emit('over', overOf(m.over)); }   // before the board gets it: the duel's end reads this result (how it ended, the score)
      if (N.host) N.host.feed(m);
      if (m.clock) emit('clock', flipSeat({ bank: m.clock.bank, win: m.clock.window || null, on: m.clock.on, still: m.clock.still || null }, s));
      if (N.oppDrop && m.clock && m.clock.drop && m.clock.drop[1 - s] === false) { N.oppDrop = false; emit('back', { seat: 1 }); }   // the room says they're back
      return;
    }
    if (m.t === 'over') { N.started = false; return emit('over', overOf(m)); }
    if (m.t === 'clock') return m.clock && emit('clock', flipSeat({ bank: m.clock.bank, win: m.clock.window || null, on: m.clock.on, still: m.clock.still || null }, s));   // "Still there?" came up or was answered (the matchmaking clock, 2026-12-30)
    if (m.t === 'dropped') { if (m.seat !== s) N.oppDrop = true; return emit('dropped', { seat: s === m.seat ? 0 : 1, back: Math.round((m.back || 99000) / 1000) }); }
    if (m.t === 'back') { if (m.seat !== s && N.oppDrop) { N.oppDrop = false; emit('back', { seat: 1 }); } return; }   // your opponent reconnected: the Duel paused banner ends (2026-12-12)
    if (m.t === 'phrase') return emit('phrase', { seat: m.seat === s ? 0 : 1, id: m.id });
    if (m.t === 'emote') return emit('emote', { seat: m.seat === s ? 0 : 1, id: m.id });   // the emote wheel (Dec 13): ids 0..7
    if (m.t === 'emoteWait') return emit('emoteWait', { ms: m.ms || 0 });
    // duel chat (js/duel-chat.js)
    if (m.t === 'chatSt') return emit('chatSt', { ...m, log: (m.log || []).map(x => ({ me: x.seat === s, text: x.text })) });
    if (m.t === 'chat') return emit('chat', { me: m.seat === s, text: m.text });
    if (m.t === 'chatNo' || m.t === 'chatReported') return emit(m.t, m);
    // Sealed and Draft with a friend (1.95.1): the other seat's progress, the build timer running out, Shared packs picks (seat 0 = you), both decks after the match
    if (m.t === 'limpeer') return emit('limpeer', { st: m.st, n: m.n, of: m.of });
    if (m.t === 'limauto') return emit('limauto', {});
    if (m.t === 'dpick') return emit('dpick', { j: m.j, i: m.i, seat: m.seat === s ? 0 : 1 });
    if (m.t === 'dpickBad') return emit('dpickBad', { j: m.j });
    if (m.t === 'limreveal') return emit('limreveal', { seats: s === 1 ? [m.seats[1], m.seats[0]] : m.seats });
    if (m.t === 'rewindAsk') return emit('rewindAsk', { from: 1, n: m.n, why: m.why });
    if (m.t === 'rewindAnswer') return emit('rewindAnswer', m);
    if (['drawAsk', 'drawSent', 'drawAnswer', 'drawOff'].includes(m.t)) return emit(m.t, m);   // a draw offer
    if (m.t === 'reported') return emit('reported', m);   // the room's answer to Report player (2026-12-13)
    if (m.t === 'rematch') return emit('rematch', { seat: m.seat === s ? 0 : 1 });
    // who goes first (Dec 13): the coin toss or the last game's loser picks; the room starts the duel after the pick or 15 s
    if (m.t === 'ranked') return emit('ranked', m);   // what the match did to your rank
    if (m.t === 'toss') return emit('toss', { mine: m.chooser === s, left: m.left || 0, coin: !!m.coin, game: m.game || 1, them: (m.names || [])[1 - s] || 'Your opponent' });
    if (m.t === 'tossoff') return emit('tossoff', {});
    // best of three siding clock (2026-12-12): time left, your idle line, who is done ([you, them])
    if (m.t === 'siding') return emit('siding', { left: m.left, idle: m.idle, done: [!!(m.done || [])[s], !!(m.done || [])[1 - s]] });
    if (m.t === 'sideout') return emit('sideout', { won: m.winner == null ? null : m.winner === s, why: m.why || '', score: m.score ? (s === 1 ? [m.score[1], m.score[0]] : m.score) : null });
    if (m.t === 'deckBad') N.sent = null;
    if (m.t === 'deckBad') return emit('error', { message: "That deck can't be used here: " + m.why + '.' });
    if (m.t === 'bad') { if (N.host) N.host.bad(m); return emit('bad', m); }
  }
  const overOf = o => { const s = N.seat, w = o.winner == null ? null : o.winner === s ? 0 : 1;
    return { winner: w, you: 0, how: o.how, why: o.why, score: o.score ? (s === 1 ? [o.score[1], o.score[0]] : o.score) : null, matchOver: !!o.matchOver, game: o.game || 1, turn: o.turn || null, ...(o.wr ? { wr: o.wr } : {}), xp: o.xp ? o.xp[s] || null : null, ...(o.rid ? { rid: o.rid, seat: s } : {}) }; };   // rid: the saved duel, for Watch replay (Rewatch, 2026-12-16)   // xp: this seat's XP from the accounts Worker (null for a guest)   // turn: the result rows show "Turn N" (mock-up)

  /* still in another room? Going to a new one tells the old room you left. It was dropped without a word, so the old room kept your seat: the friend
     in it could start a duel against nobody and counted as in a duel, so they couldn't be invited (a player's report R-3060, 2026-12-30). Guard tools/test_online_rejoin.mjs */
  const elsewhere = code => !!(N.code && N.token && N.code !== code);
  let MM = null, busyOn = false;
  // a duel you can't be called away from: the queue holds its offers. Sent when it changes, and again once a new search is in line
  const busyTell = () => { try { if (MM && MM.live && MM.ws.readyState === 1 && MM.inl && MM.busy !== busyOn) { MM.busy = busyOn; MM.ws.send(JSON.stringify({ t: 'busy', on: busyOn })); } } catch (e) {} };
  // the queue matched us: take the reserved seat, then deck and Ready (the room starts the duel once both are ready)
  async function mmJoin(m, deck, tok) {
    api.leave(!elsewhere(m.code)); N.want = true; N.last = null; N.started = false; N.code = m.code; N.token = m.token; N.mm = { bo: m.bo };
    try { await open(new URLSearchParams({ room: m.code, token: m.token })); }
    catch (e) { N.want = false; N.token = null; N.mm = null; keep(); return emit('mmgone', { why: 'error', msg: "Couldn't start the duel. Try again." }); }
    // The queue has already obtained this token. Verify the room seat
    // before Ready, even when both players accept at the same instant.
    send({ t: 'hello', ...me(), tok });
    api.ready(deck?.src ? (typeof deck.src==="string" ? deck.src : {...deck.src,key:deck.key}) : deck);
  }
  const api = {
    on(t, fn) { if (!L.has(t)) L.set(t, []); L.get(t).push(fn); return () => L.set(t, L.get(t).filter(x => x !== fn)); },
    watchAllow: () => { bluffTell(); watchAllow(); }, get watchInfo() { return N.code && N.wp && !(N.wl && N.wl.n >= N.wl.max) ? { c: N.code, p: N.wp } : null; },   // full: friends see no Watch key
    pid: pidOf, me, get seat() { return N.seat; }, get code() { return N.code; }, get fmt() { return N.fmt; }, get lobby() { return N.lobby; }, get last() { return N.last; }, get sent() { return N.sent; },
    async create({ fmt, rules }) {
      const r = await fetch(ROOM_API + '/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fmt, rules }) }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {}; if (!r || !r.ok || !j.code) throw new Error(j.error ? 'The room server said: ' + j.error : "Can't reach the room server right now.");
      await api.join(j.code); return { code: j.code };
    },
    async join(code, deck) {
      code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) throw new Error('Room codes are 6 letters and numbers.');
      const i = await fetch(`${ROOM_API}/info?room=${code}`).then(r => r.ok ? r.json() : null).catch(() => undefined);
      if (i === undefined) throw new Error("Can't reach the room server right now.");
      if (!i) throw new Error('No room with that code. Check it and try again.');
      if (i.seats[0] && i.seats[1]) {
        /* one of the two seats can be your own: a Leave that never reached the room keeps it (a player's report R-2615, 2026-12-26: "room is full" seconds
           after leaving a friend's room). Never from under another tab that is still playing it. */
        let x = LEFT && LEFT.code === code ? LEFT : null;
        if (!x) try { const k = JSON.parse(localStorage.getItem(KEEP_X) || 'null'); if (k && k.code === code && k.token && (k.gone || Date.now() - (+k.at || 0) > KEEP_LIVE)) x = k; } catch (e) {}
        if (!x) throw new Error('That room is full.');
        api.leave(!elsewhere(code)); N.last = null; N.started = false;
        try { await open(new URLSearchParams({ room: code, token: x.token })); } catch (e) { api.leave(true); LEFT = null; throw new Error('That room is full.'); }
        N.want = true; hello(); return;
      }
      api.leave(!elsewhere(code)); N.want = true; N.last = null; N.started = false;
      await open(new URLSearchParams({ room: code, lobby: '1' }));
      hello();   // the deck goes with Ready
    },
    /* after a reload or a reopened page: the same seat, tried for as long as the room can hold it (99 s). One failed connection used to throw the
       seat away. It stops when the room is gone, or answers but refuses the seat twice. onWait: called once if this takes more than a moment. */
    async resume({ onWait } = {}) {
      const run = ++seatRun, live = () => run === seatRun; let told = false; const wait = () => { if (!told && onWait) { told = true; onWait(); } };
      let k = null; try { k = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); } catch (e) {}
      if (!k) k = await freeSeat(live, wait);   // a new tab: after a close or a crash (R-1844)
      if (!k || !live()) return false;
      for (let n = 0, no = 0, end = Date.now() + 99000; ; n++) {
        if (k.sent && !N.sent) N.sent = k.sent;
        /* a match from Find a match stays one after a reload: the next lobby message (the other player's Ready) made it a friend room, so Ready after siding
           was dropped, the screen still said Waiting, and the match was lost on time (a player's report R-3130, 2026-12-31). Guard: RELOAD=1 tools/mm-bo3-e2e.mjs */
        if (k.lobby && k.lobby.mm && !N.mm) N.mm = { bo: k.lobby.rules && k.lobby.rules.match };
        if (k.lobby && !N.lobby) N.lobby = k.lobby;   // the room sends only the board to a seat back mid-duel: who's in it comes from this tab's copy
        try { await open(new URLSearchParams({ room: k.code, token: k.token }), live); N.want = true; return true; } catch (e) {}
        if (!live()) return false;
        const i = await fetch(`${ROOM_API}/info?room=${k.code}`).then(r => r.ok ? 1 : r.status === 404 || r.status === 410 ? 0 : 2).catch(() => 2);   // 1 there, 0 gone, 2 can't tell
        if (!live()) return false; if (i === 1) no++;
        if (!i || no > 1 || Date.now() > end) { N.want = false; N.code = N.token = null; N.lobby = null; keep(); return false; }
        if (i === 2) wait(); await nap(Math.min(8000, 1000 * 2 ** n)); if (!live()) return false;
      }
    },
    relobby() { if (N.lobby) emit('lobby', N.lobby); },
    setRules(rules) { send({ t: 'rules', rules }); },
    deck(d, pulls, dg) { N.sent = d && Array.isArray(d.main) ? { name: d.name, ...(d.key ? { key: d.key } : {}), main: d.main, extra: d.extra || [], side: d.side || [] } : null; keep(); send({ t: 'deck', ...(typeof dg === 'string' && dg ? { dg: dg.slice(0, 60) } : {}), ...(globalThis.lrPrints ? {cards:true, cardKey:d?.key?.startsWith('my:') ? d.key.slice(3) : String(d?.id ?? ''), ...(api.sleeveOf ? { sleeve: api.sleeveOf(d) || '', ...(x => x == null ? {} : { xsleeve: x || '-' })(api.xsleeveOf?.(d)) } : {})} : {}), ...(api.boardOf ? { board: api.boardOf(d) || '' } : {}), deck: typeof d === 'string' ? d : { name: d.name, main: d.main, extra: d.extra || [], ...(Array.isArray(d.side) ? { side: d.side } : {}) }, ...(Array.isArray(pulls) ? { pulls } : {}) }); },
    ready(deck, on = true, o = {}) { if (deck) api.deck(deck, o.pulls, o.dg); return send({ t: 'ready', on, ...(o.keep ? { keep: true } : {}) }); },
    lim(st, n, of) { send({ t: 'lim', st, n, of }); }, dpick(j, i) { send({ t: 'dpick', j, i }); }, limReveal() { send({ t: 'limreveal' }); },
    leave(quiet) { seatRun++; if (N.code && N.token) LEFT = { code: N.code, token: N.token }; if (!quiet) send({ t: 'leave' }); N.want = false; N.taken = false; N.wp = null; if (N.wl) { N.wl = null; emit('watchers', null); } clearInterval(pingT); clearTimeout(backT); dropAt = 0;
      const w = N.ws; N.ws = null; if (w) try { w.close(1000, 'left'); } catch (e) {} N.code = N.token = null; N.seat = null; N.lobby = null; N.mm = null; N.last = null; N.started = false; N.sent = null; keep(); },
    phrase(id) { send({ t: 'phrase', id }); },
    emote(id) { send({ t: 'emote', id }); }, chatSend(m) { return send(m); },
    askRewind(n, why) { send({ t: 'rewindAsk', n, why }); },
    answerRewind(yes) { send({ t: 'rewindAnswer', yes: !!yes }); },
    offerDraw() { return send({ t: 'drawAsk' }); },
    answerDraw(yes) { return send({ t: 'drawAnswer', yes: !!yes }); },
    report(reason, note) { send({ t: 'report', reason, note: String(note || '').slice(0, 200) }); },   // Report player (AFK or stalling); the room vouches for both seats
    rematch() { send({ t: 'rematch' }); },
    still() { return send({ t: 'still' }); },   // "I'm here" on Still there?
    here() { return send({ t: 'here' }); },   // still here, while siding
    /* a tap or key in an online duel after 8 s of quiet wakes the room while the player is still choosing: a room asleep 10 s or more
       rebuilds the whole duel on the next message (up to 0.5 s late in a duel, more when the server starts cold), and players felt it as
       a 2 to 3 s wait before a Synchro's materials could be picked (R-1729, 2026-12-13). 'here' loads the room and gets no answer. */
    warm() { if (N.ws && N.ws.readyState === 1 && N.code && Date.now() - outAt > 8000) send({ t: 'here' }); },
    concede() { return send({ t: 'concede' }); },
    back() { send({ t: 'back' }); },
    readyForChoice() { return !!(N.synced && N.ws && N.ws.readyState === 1); },
    act(n, keys, pz) { const sent = send({ t: 'act', n, keys, ...(pz && Number.isInteger(pz.zi) ? { pz: { zi: pz.zi } } : {}) });
      if (!sent && N.ws) kick(); // resync through reconnect, never replay a failed answer
      /* a choice always gets an answer. None within 4 s: ask for a sign of life now, not at the next quiet check, which took 48 s while the player's
         clock ran (a player's report, 2026-12-26). Cloudflare answers the ping itself, so a slow room is never dropped */
      else if (sent) { const w = N.ws, t0 = Date.now(); clearTimeout(ansT); ansT = setTimeout(() => { if (N.ws === w && seenAt < t0) check(4000); }, 4000); }
      return sent;
    },
    sync() { if (send({ t: 'sync' })) N.synced = false; },
    async recent() { const F = G.friends; const d = F && F.recent ? await F.recent() : []; return d || []; },
    invite(uid) { return G.friends && G.friends.sendInvite ? G.friends.sendInvite(uid, N.code) : false; },
    /* Quick match (v1.94, notes/sessions/duel-simulator/mm-contract.md): its own socket to the queue; on a match both games join the room
       the queue opened with their seat token, send the locked deck and Ready by themselves, so the duel starts with no room screen */
    // live duels: { n, duels } or, for the number alone, { n }; null when it can't be reached
    async live(n) { const r = await fetch(`${ROOM_API}/live${n ? '?n=1' : ''}`).catch(() => null); return r && r.ok ? await r.json().catch(() => null) : null; },
    async mmCounts(fmt) { const r = await fetch(`${ROOM_API}/mm/counts?fmt=${encodeURIComponent(fmt)}`).catch(() => null); const j = r && r.ok ? await r.json().catch(() => null) : null; return j || { online: null, searching: null }; },
    async mmFind({ fmt, fmts = [fmt], bo = 1, deck, decks = {}, nb = false, ranked = false }, again) {   // fmts: every format to search in, with a deck for each
      api.mmCancel(true);
      const tok = LOCAL && /[?&]guestroom\b/.test(location.search) ? 'test:' + Math.random().toString(36).slice(2, 10)   // local two-player tests only (the dev queue takes test: ids)
        : await Promise.resolve(G.token ? G.token() : null).catch(() => null); if (!tok) return { error: 'Sign in to find a match.' };
      const u = G.me ? G.me() : {}, ws = new WebSocket(`${WS_API}/mm`); MM = { ws, fmt, fmts, bo, deck, decks, live: true };
      const me0 = MM; let opened = false;
      ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (MM !== me0) return;
        if (m.t === 'mmstart') { MM.live = false; MM.start = m; emit('mmstart', m); return mmJoin(m, me0.decks[m.fmt] || me0.deck, tok); }
        if (m.t === 'mmgone') MM.live = false;
        if ((m.t === 'mm' || m.t === 'mmfound') && !MM.inl) { MM.inl = true; MM.busy = false; busyTell(); }   // in line now (or matched at once)
        if (m.t === 'mmback') { MM.busy = m.why === 'busy'; busyTell(); }
        if (m.t === 'mm' || m.t === 'mmfound' || m.t === 'mmback' || m.t === 'mmgone') emit(m.t, m); };
      /* a connection that fails before it opens is tried once more, quietly, after a moment (a player's report, Discord 2026-12-13: four
         "Can't reach the server" in a row on a phone while the queue was up and other duels were starting); a second failure says what to try */
      const NOREACH = "Can't reach the match server. Check your connection (try switching between Wi-Fi and mobile data), then try again.";
      let retry = null;
      ws.onclose = () => { if (MM === me0 && MM.live) { MM.live = false;
        if (!opened && !again) { retry = new Promise(r => setTimeout(() => r(MM === me0 ? api.mmFind({ fmt, fmts, bo, deck, decks, nb, ranked }, true) : { error: 'cancelled' }), 1200)); return; }
        emit('mmgone', { why: 'error', msg: opened ? 'Lost the connection to the queue.' : NOREACH }); } };
      ws.onerror = () => {};
      return new Promise(res => { ws.onopen = () => { opened = true; ws.send(JSON.stringify({ t: 'find', fmt, fmts: me0.fmts, bo, nb: !!nb, ...(ranked ? { ranked: true } : {}), tok, pid: pidOf(), prof: { name: u.name || 'Player', title: u.tname || null, tc: u.tc || null, rank: u.rank || null, level: u.level || null, wins: Number.isInteger(u.wins) ? u.wins : null, pfp: u.pfp ? String(u.pfp) : null, box: self.lrCoinBox?.main('box') || null, coin: self.lrCoinBox?.main('coin') || null } })); res(true); };
        const oc = ws.onclose; ws.onclose = e => { oc(e); if (!opened) { if (retry) retry.then(res); else if (MM === me0) res({ error: NOREACH }); } };   // a search replaced or cancelled meanwhile isn't this one's failure
        setTimeout(() => { if (!opened && !retry) { if (MM === me0) { MM.live = false; try { ws.close(); } catch (e) {} } res({ error: NOREACH }); } }, 8000); });
    },
    mmCancel(quiet) { const m = MM; MM = null; if (!m) return; m.live = false; try { if (m.ws.readyState === 1) m.ws.send('{"t":"cancel"}'); m.ws.close(1000, 'cancel'); } catch (e) {} if (!quiet) emit('mmgone', { why: 'cancelled' }); },
    // search in more formats without losing your place in line
    mmFormats(fmts, decks) { if (!MM || !MM.live) return; MM.fmts = fmts; MM.decks = decks; try { if (MM.ws.readyState === 1) MM.ws.send(JSON.stringify({ t: 'formats', fmts })); } catch (e) {} },
    mmAccept() { try { MM && MM.ws.readyState === 1 && MM.ws.send('{"t":"accept"}'); } catch (e) {} },
    mmDecline() { try { MM && MM.ws.readyState === 1 && MM.ws.send('{"t":"decline"}'); } catch (e) {} },
    first(go) { send({ t: 'first', go: go ? 1 : 0 }); },   // who goes first: the toss winner (game 1) or the last game's loser picks (0 go first, 1 go second)
    mmBusy(on) { busyOn = !!on; busyTell(); },   // true: no match offers now (js/game.js duelLive)
    get mm() { return MM ? { fmt: MM.fmt, bo: MM.bo, live: MM.live } : null; },
    host() { return (N.host = new RoomHost(api, () => N.seat)); },
    dropHost() { N.host = null; },
  };
  return api;
}

/* The duel host stand-in. Messages from game.js: act, giveup, and the helpers (hint, why, moments, costpeek, ruling...) which online
   duels answer with nothing; the game's own timeouts take care of those. */
// the tokens on the field, from the room's view, so online duels draw them with their name and stats: the room sends no token facts, so an
// Ojama Token showed as a blank tile named by its number (a player's report R-1697, 2026-12-13)
// Attribute, Type and Level come from data/token-facts.js (a player's report, 2026-12-25: a Token's card view left them out online)
const tokFacts = id => { const f = (self.TOKEN_FACTS || {})[id.slice(4)]; return f ? { a: f[0], r: f[1], lv: f[2] } : {}; };
export const tokOf = v => { const o = {}; for (const P of (v && v.p) || []) for (const c of [...(P.m || []), ...(P.st || [])]) if (c && typeof c.id === 'string' && c.id.startsWith('tok-') && c.name) o[c.id] = { n: c.name, k: 'token', ...tokFacts(c.id), atk: String(c.atk != null ? c.atk : '?'), def: String(c.def != null ? c.def : '?'), tx: 'A token made by a card effect.' }; return o; };
export class RoomHost {
  constructor(net, seat) { this.net = net; this.seat = seat; this.onmessage = null; this.n = 0; this.listeners = []; this.plays = []; }
  addEventListener(t, fn) { if (t === 'message') this.listeners.push(fn); }
  removeEventListener() {}
  terminate() {}
  out(data) { const e = { data }; if (this.onmessage) this.onmessage(e); for (const fn of this.listeners) fn(e); }
  accepts(pr) { return !!pr && pr === this.question && this.net.readyForChoice(); }
  feed(m) {
    if (this.held) { this.held.push(m); return; }   // the entrance is still playing (startOnline)
    const s = this.seat();
    // the rewind list: each answer's log lines, with the question number it answered (newest first, 12 kept)
    const dk = v => v && v.p ? v.p.map(P => P.deck).join(',') : null;   // both Deck sizes: a play before the last draw can't be rewound (the room refuses it), so the list leaves it out (Zack, 2026-12-10)
    if (m.t === 'update' && m.n > this.n && (m.log || []).length) { this.plays.unshift({ n: this.n, turn: m.view ? m.view.turn : null, text: String(m.log[0]).slice(0, 90), dk: this.dk }); this.plays.length = Math.min(this.plays.length, 12); }
    if (m.view) { this.dk = dk(m.view); this.plays = this.plays.filter(p => p.dk == null || p.dk === this.dk); }
    if (m.t === 'state') this.plays = this.plays.filter(p => p.n < m.n);
    this.n = m.n;
    const v = flipSeat(m.view, s), pr = m.prompt ? { ...flipSeat(m.prompt, s), p: 0 } : null, ev = flipSeat(m.events || [], s);
    this.question = pr; // identical option keys can occur in consecutive windows, even after a rewind
    const over = m.over ? { winner: m.over.winner == null ? -1 : m.over.winner === s ? 0 : 1, why: m.over.why, how: m.over.how, ...(m.over.wr ? { wr: m.over.wr } : {}) } : null;
    const full = m.t === 'state';   // a full state (start, reconnect, sync, rewind) redraws the board from the view; replaying its events doubled the hand
    // the duel's first board: deal both opening hands from the Decks like a duel against the computer (startOnline sets dealNext on a fresh table;
    // Zack, 2026-12-10: "we both spawned in with cards, no draw animations"). Only on turn 1 with nothing played yet, so a reload mid-duel still redraws at once.
    let deal = null;
    if (full && this.dealNext && v && v.turn <= 1 && v.p.every(P => !P.m.some(Boolean) && !P.st.some(Boolean) && !P.fz && !P.gy.length)) {
      deal = []; const order = [v.tp === 1 ? 1 : 0, v.tp === 1 ? 0 : 1], most = Math.max(...v.p.map(P => P.hand.length));
      for (let i = 0; i < most; i++) for (const p of order) { const c = v.p[p].hand[i]; if (c) deal.push({ type: 'move', u: c.u, id: c.id != null ? c.id : null, owner: p, ctrl: p, from: 'deck', to: 'hand', reason: 'deal' }); }
    }
    if (full) this.dealNext = false;
    this.out({ type: 'update', events: deal || (full ? [] : ev), reset: full && !deal, rewound: full && !deal, view: v, prompt: over ? null : pr, over, log: (m.log || []).map(x => typeof x === 'string' ? x : x), undo: false, endWin: false, toks: tokOf(v), online: true });
  }
  bad(m) { if (m.n != null && this.net.last) this.net.sync(); }   // a stale or refused answer: ask for the full state again so the duel never freezes
  postMessage(m) {
    if (!m) return;
    if (m.type === 'act') { this.net.act(this.n, m.keys, m.pz); return; }
    // no connection: the room can't hear a give-up, so the duel ends here and the room scores the drop (it was a dead button, Dec 11)
    if (m.type === 'giveup') { if (!this.net.concede()) this.out({ type: 'update', events: [], view: null, prompt: null, over: { winner: 1, why: 'You left the duel' }, log: [], undo: false, online: true }); return; }
    if (m.type === 'undo' && m.back) { this.net.back(); return; }   // Cancel on a pick that can back out (the room takes the play back)
    if (m.type === 'hint') { this.out({ type: 'hint', none: true }); return; }
    /* does this play ask for a cost first? The room has no such check and never answered, so every online Special Summon waited out the
       game's 4-second limit before its zones lit, and a Synchro Summon waited again after its materials (a player's ask, Hotfix v832:
       "special summons somehow always take a while after you click the button"). Answered at once with what the limit used to give */
    if (m.type === 'costpeek') { this.out({ type: 'costpeek', id: m.id, cost: false }); return; }
    if (m.type === 'init' || m.type === 'start') return;
  }
}
