/* Learn Retro Play: friends watching your duel against the computer (1.98.1; Zack: "It should be online and CPU"). That duel runs in this browser, so
   there is no room to watch until a friend asks: then this opens a small one (play/server/room/relay.js) and sends your own view of the duel to it,
   only while someone is watching. Nothing is polled. What goes out is the board as you see it, never a question, a card you were shown in your Deck,
   or the computer's hand and face-down cards. The friend's side is js/watch.js, the same as for an online duel. */
import { ROOM_API } from './net.js?v=1277&b=1798868486';
const REMATCH = 180000;   // after a duel ends, watchers wait this long for the next one

export const down = c => c && c.pos === 'set' ? { u: c.u, pos: 'set', up: false, ctrl: c.ctrl, owner: c.owner, ...(c.fdAtk ? { fdAtk: true } : {}) } : c;
export function watchView(v) {
  const [a, b] = v.p; return { ...v, p: [a, { ...b, hand: b.hand.map(c => c && c.pub ? c : { u: c && c.u }), extra: b.extra.map(c => ({ u: c && c.u })), m: b.m.map(down), st: b.st.map(down), fz: down(b.fz) }] };
}
/* Settings > What friends see > Only the board (a player's ask, I-2297): your own hand, Extra Deck and Set cards never leave this browser,
   and a card moving where nobody else may see it goes out without its name */
export const shut = v => ({ ...v, p: [{ ...v.p[0], hand: v.p[0].hand.map(c => ({ u: c && c.u })), extra: v.p[0].extra.map(c => ({ u: c && c.u })), m: v.p[0].m.map(down), st: v.p[0].st.map(down), fz: down(v.p[0].fz) }, v.p[1]] });
const open = k => k === 'gy' || k === 'ban';
export const shutEv = e => e.id == null ? e : e.type === 'move' ? (e.shown || open(e.from) || open(e.to) || (['m', 'st', 'fz'].includes(e.to) && e.pos !== 'set') ? e : { ...e, id: null }) : e.type === 'pos' && e.pos === 'set' ? { ...e, id: null } : e;
/* G: { duel(): the live duel or null, can(D), on(): the setting, hide(): friends don't see your hand, token(), pid(), head(D), restatus(), eye(list) } from game.js */
export function makeRelay(G) {
  const lines = l => { const n = G.head(G.duel()).players[0].name; return l.map(x => typeof x === 'string' ? x.replace(/\byour\b/g, 'their').replace(/\bYour\b/g, n + '’s').replace(/\bYou\b/g, n) : x); };   // the log says You: a watcher reads the player's name
  let R = null, opening = false, said = '';
  const can = () => G.on() && !!G.duel() && !(R && R.n >= R.max);
  const send = o => { try { if (R && R.ws && R.ws.readyState === 1) { R.ws.send(JSON.stringify(o)); return true; } } catch (e) {} return false; };
  const tell = force => { const k = JSON.stringify([api.info, can()]); if (force || k !== said) { said = k; G.restatus(); } };
  async function ask() {   // a friend tapped Watch (from the friends hub)
    if (!can()) return; if (R) return tell(true); if (opening) return; opening = true;
    try {
      const tok = await Promise.resolve(G.token()).catch(() => null); if (!tok || !can()) return;
      const r = await fetch(ROOM_API + '/relay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tok, pid: G.pid() }) }), j = await r.json().catch(() => ({}));
      if (!r.ok || !j.code || !can()) return;
      R = { code: j.code, token: j.token, pass: j.pass, n: 0, max: 8, seq: 0, game: 0, D: null, at: 0, tries: 0 }; connect(R);
    } catch (e) { /* no connection: the friend is told by their own game */ } finally { opening = false; }
  }
  function connect(me) {
    const ws = me.ws = new WebSocket(`${ROOM_API.replace(/^http/, 'ws')}/ws?${new URLSearchParams({ room: me.code, token: me.token })}`);
    ws.onmessage = e => { if (R !== me || me.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'joined') { me.at = 0; me.tries = 0; me.up = true; me.D = null; next(); return tell(true); }
      if (m.t === 'watchers') { me.n = m.n; me.max = m.max || 8; G.eye({ n: m.n, max: me.max, list: (m.list || []).map(x => ({ name: x.name, mine: true })) }); return tell(); }
      if (m.t === 'want') return state(m.id); };
    ws.onclose = e => { if (R !== me || me.ws !== ws) return; me.ws = null; me.up = false; me.at ||= Date.now();
      if (e.code === 1000 || e.code === 4000 || Date.now() - me.at > 55000) return drop(); setTimeout(() => { if (R === me && !me.ws) connect(me); }, Math.min(8000, 1000 * 2 ** me.tries++)); };
  }
  function drop() { const me = R; if (!me) return; R = null; clearTimeout(me.wait); try { me.ws && me.ws.close(1000, 'ended'); } catch (e) {} G.eye(null); tell(); }
  function end(why) { if (!R) return; send({ t: 'end', why }); drop(); }
  // a new duel in the same sitting (the next game, a rematch): its names and score go first
  function next() { const D = G.duel(); if (!R || !D || D === R.D) return false; clearTimeout(R.wait); R.D = D; R.done = false; R.game++; send({ t: 'head', ...G.head(D), game: R.game }); return true; }
  const hid = () => !!(G.hide && G.hide());
  const seen = v => ({ ...(hid() ? shut(watchView(v)) : watchView(v)), slv: [G.sleeve ? G.sleeve() : null, null], xslv: [G.xsleeve ? G.xsleeve() : null, null], brd: [G.board ? G.board() : null, null] });   // friends see the sleeves and the board you play with (a player's idea, 2026-12-31)
  function state(to) { const D = G.duel(); if (!R || !D || !D.newView) return; next(); send({ t: 'feed', ...(to ? { to } : {}), k: 'state', n: ++R.seq, view: seen(D.newView), events: [], log: lines((D.log || []).slice(-60)), over: R.done || null }); }
  const api = {
    ask, end, get can() { return can(); }, get info() { return R && R.up && R.n < R.max && G.duel() ? { c: R.code, p: R.pass } : null; }, get state() { return R; },
    // every update of the duel, as the board gets it
    feed(m) {
      if (!R || !m.view || !G.duel()) return; const fresh = next(), D = R.D; if (!D) return;
      if (m.over) { R.done = { winner: m.over.winner, why: m.over.why, wr: Number.isInteger(m.over.wr) ? m.over.wr : undefined, matchOver: G.head(D).match !== 3 }; clearTimeout(R.wait); R.wait = setTimeout(() => end('ended'), REMATCH); }
      else if (R.done) { R.done = false; clearTimeout(R.wait); }   // the ending was taken back
      if (!R.n) return;
      const full = fresh || m.reset || m.rewound || m.resumed || m.fullLog;
      send({ t: 'feed', k: full ? 'state' : 'update', n: ++R.seq, view: seen(m.view), events: full ? [] : (m.events || []).filter(e => e.type !== 'look').map(e => hid() ? shutEv(e) : e), log: lines(m.log || []), over: R.done || null });
    },
    // an ending the duel host doesn't send: giving up
    over(o) { const D = G.duel(); if (R && D && D.newView && !R.done) api.feed({ view: D.newView, over: o, log: [] }); },
    // the screen changed, or the setting did
    check() { if (R && !G.on()) return end('off'); if (R && R.hid !== undefined && R.hid !== hid() && R.n) state(); if (R) R.hid = hid(); if (R && !R.done && !G.duel()) end('ended'); },
  };
  return api;
}
