// Stats page, Online side: the signed-in player's own finished online duels, kept in this browser so each visit asks only for new ones.
const KEY = uid => 'lrplay:olduels:' + uid, USE = 'lrplay:oluse', KEEP = 1000, WAIT = 30000;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full: this visit still shows them */ } };
let S = { uid: null, rows: [], state: 'idle', at: 0 };

function load(uid) { if (S.uid !== uid) { const c = uid ? read(KEY(uid), null) : null; S = { uid, rows: Array.isArray(c) ? c : [], state: Array.isArray(c) ? 'ok' : 'idle', at: 0 }; } return S; }
export const onlineState = uid => (uid ? load(uid).state : 'ok');

// ask for the duels after the newest one kept here; done() runs only when something on the page can change
export async function onlineFetch(acct, done, force) {
  const uid = acct && acct.uid(); if (!uid) return; const s = load(uid);
  if (s.state === 'busy' || (!force && Date.now() - s.at < WAIT)) return;
  const had = s.state; s.state = s.rows.length ? 'ok' : 'busy'; s.at = Date.now();
  try {
    const tok = await acct.token(), after = s.rows.length ? s.rows[0].id : 0;
    const r = await fetch(acct.API + '/duels/online', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ after }) });
    if (!r.ok) throw Error(r.status); const { duels } = await r.json(); if (!Array.isArray(duels)) throw Error('bad answer');
    if (S !== s) return;
    const first = had !== 'ok'; s.state = 'ok';
    if (duels.length) { const seen = new Set(s.rows.map(d => d.id)); s.rows = [...duels.filter(d => !seen.has(d.id)), ...s.rows].slice(0, KEEP); }
    if (duels.length || first) { write(KEY(uid), s.rows); done(); }
  } catch (e) { if (S === s) { if (!s.rows.length) { s.state = 'error'; done(); } } }
}

// the cards drawn and played in an online duel, from this browser (the server doesn't keep them): Stats > By deck > Cards
export function onlineUse(room, game, cu) { if (!room || !cu || !Object.keys(cu).length) return;
  write(USE, [{ r: room, g: game || 1, at: Date.now(), cu }, ...read(USE, [])].slice(0, 200)); }

/* the saved rows as the Stats page's own duel records, newest first. The games of one best of three share a mid and the match score; a
   room can play several matches, so a new one starts when the game number stops going down or an earlier game already decided a match. */
export function onlineMatches(uid, name = (f, n) => n) {
  if (!uid) return []; const use = read(USE, []), out = []; let g = null;
  const close = () => { if (!g) return; let w = 0, l = 0; for (const m of g) { if (m.result === 'win') w++; else if (m.result === 'loss') l++; }
    const mo = g[0].mo; if (mo === 'win') { w = Math.max(2, w); l = Math.min(1, l); } else if (mo === 'loss') { l = Math.max(2, l); w = Math.min(1, w); }
    for (const m of g) { m.mid = 'o' + g[0].id; m.mscore = [w, l]; } g = null; };
  for (const d of load(uid).rows) {
    const at = Date.parse(d.at), cu = use.find(u => u.r === d.room && u.g === (d.game || 1) && Math.abs(u.at - at) < 6e5);
    const m = { id: 'o' + d.id, at, fmt: d.fmt, you: name(d.fmt, d.you || 'Deck'), cpu: d.cpu || 'Deck', level: d.mm ? 'quick' : 'friend', result: d.result, gaveUp: d.why === 'gave up', turns: d.turns || 0, first: !d.second, room: d.room, game: d.game || 1, mo: d.mo || null, ...(d.rapid ? { lp0: 4000 } : {}), ...(cu ? { cu: cu.cu } : {}) };
    if (d.bo !== 3) { close(); out.push(m); continue; }
    const last = g && g[g.length - 1]; if (last && (last.room !== m.room || m.game >= last.game || m.mo)) close();
    (g || (g = [])).push(m); out.push(m);
  }
  close(); return out;
}

/* the Online page's own panel: the record as Profile counts it (a best of three is one result, one still being played is left out) and the last few duels */
export function onlineRecord(ms, n = 3) {
  const U = []; for (const m of ms) { const last = U[U.length - 1]; if (m.mid && last && last.mid === m.mid) { last.games.push(m); continue; } U.push({ mid: m.mid || null, games: [m] }); }
  const rows = U.map(u => { const g = u.games[0], sc = u.mid ? g.mscore || [0, 0] : null, result = !sc ? g.result : Math.max(...sc) < 2 ? 'open' : sc[0] > sc[1] ? 'win' : 'loss';
    return { result, you: g.you, cpu: g.cpu, at: u.games[u.games.length - 1].at, turns: g.turns, quick: g.level === 'quick', score: sc && sc.join('-') }; });
  const D = rows.filter(r => r.result !== 'open'), w = D.filter(r => r.result === 'win').length, l = D.filter(r => r.result === 'loss').length, first = D.length && D[0].result !== 'draw' ? D[0].result : null;
  let run = 0; for (const r of D) { if (r.result !== first) break; run++; }
  return { n: rows.length, w, l, d: D.length - w - l, rate: D.length ? Math.round(w / D.length * 100) : null, run, runWon: first === 'win', rows: rows.slice(0, n) };
}
