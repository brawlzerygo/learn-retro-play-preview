// Stats page, Online side: the signed-in player's own finished online duels, kept in this browser so each visit asks only for new ones.
const KEY = uid => 'lrplay:olduels:' + uid, USE = 'lrplay:oluse', KEEP = 1000, WAIT = 30000;
const RKT = uid => 'lrplay:olrk:' + uid;   // the ranked matches played before rows were marked Ranked were asked for
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full: this visit still shows them */ } };
let S = { uid: null, rows: [], state: 'idle', at: 0 };

function load(uid) { if (S.uid !== uid) { const c = uid ? read(KEY(uid), null) : null; S = { uid, rows: Array.isArray(c) ? c : [], state: Array.isArray(c) ? 'ok' : 'idle', at: 0 }; } return S; }
export const onlineState = uid => (uid ? load(uid).state : 'ok');

/* A best of three can end between games: the opponent leaves while siding, and the server writes the match result on the last game's row afterwards.
   That row was often kept here already and never asked for again, so the match said "Match in progress" for good and the win wasn't counted (a
   player's report, R-2668, 2026-12-26). The last game of a match with no result is asked for again on each visit while it may still be going, then
   once more after OPEN_FOR; `ck` marks a row that had its last look. Older than OPEN_MAX: left alone, the server saves these results since v899. */
const OPEN_FOR = 90 * 6e4, OPEN_MAX = 3 * 864e5;
const openRow = (rows, d, i) => d.bo === 3 && !d.mo && !d.ck && Date.now() - Date.parse(d.at) < OPEN_MAX && !(i && rows[i - 1].room === d.room && rows[i - 1].game > d.game);
// ask for the duels after the newest one kept here, or after the last settled one; done() runs only when something on the page can change
export async function onlineFetch(acct, done, force) {
  const uid = acct && acct.uid(); if (!uid) return; const s = load(uid);
  if (s.state === 'busy' || (!force && Date.now() - s.at < WAIT)) return;
  const had = s.state; s.state = s.rows.length ? 'ok' : 'busy'; s.at = Date.now();
  try {
    const tok = await acct.token(), open = s.rows.filter((d, i) => openRow(s.rows, d, i)), after = open.length ? open[open.length - 1].id - 1 : s.rows.length ? s.rows[0].id : 0;
    const r = await fetch(acct.API + '/duels/online', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ after, ...(read(RKT(uid), 0) ? {} : { rk: 1 }) }) });
    if (!r.ok) throw Error(r.status); const { duels, ranked } = await r.json(); if (!Array.isArray(duels)) throw Error('bad answer');
    if (S !== s) return;
    const first = had !== 'ok'; s.state = 'ok';
    let news = false;
    if (duels.length) { const had = new Map(s.rows.map(d => [d.id, d])), add = duels.filter(d => !had.has(d.id)); news = add.length > 0;
      for (const d of duels) { const k = had.get(d.id); if (k && d.mo && !k.mo) { k.mo = d.mo; news = true; } }
      for (const d of open) if (!d.mo && Date.now() - Date.parse(d.at) > OPEN_FOR) { d.ck = 1; news = true; }
      s.rows = [...add, ...s.rows].slice(0, KEEP); }
    if (Array.isArray(ranked)) { for (const d of s.rows) { const t = Date.parse(d.at) / 1000; if (d.mm && !d.rk && ranked.some(([room, a, z]) => room === d.room && t >= a - 60 && t <= z + 120)) { d.rk = 1; news = true; } } write(RKT(uid), 1); }
    if (news || first) { write(KEY(uid), s.rows); done(); }
  } catch (e) { if (S === s) { if (!s.rows.length) { s.state = 'error'; done(); } } }
}

/* Gauntlet and Tournament duels come from the account too (Zack, 2026-12-31): this browser's own list never had them, and the account keeps both decks, the result and the turns */
/* sum: the ones past KEEP, added up before they are dropped, so every win still counts toward coins and deck boxes. solo2: the first copy (v941) could miss older duels */
const SOLO = uid => 'lrplay:solo2:' + uid; let G = { uid: null, rows: [], sum: null, at: 0 };
const solo = uid => { if (G.uid !== uid) { const c = uid ? read(SOLO(uid), null) : null; G = { uid, rows: Array.isArray(c?.rows) ? c.rows : [], sum: c?.sum || null, at: 0 }; } return G; };
const soloAdd = (s, d) => { const t = s[d.gx === 'tour' ? 'tour' : 'gx']; if (d.result === 'loss') t.loss++; if (d.result !== 'win') return; t.win++; if (d.fmt === 'goat' || d.fmt === 'edison') t[d.fmt]++;
  if (d.gx !== 'tour') return; if (/ draft$/.test(d.you || '')) t.draft++; const k = d.fmt + '|' + d.you; if (t.dk.length < 40 && !t.dk.includes(k)) t.dk.push(k); };
const soloBlank = () => { const n = () => ({ win: 0, loss: 0, goat: 0, edison: 0, draft: 0, dk: [] }); return { gx: n(), tour: n() }; };
/* every Gauntlet and Tournament duel on the account, added up: js/coin-box.js */
export function soloSum(uid) { const o = soloBlank(); if (!uid) return o; const g = solo(uid); if (g.sum) for (const k of ['gx', 'tour']) o[k] = { ...o[k], ...g.sum[k], dk: [...(g.sum[k]?.dk || [])] }; for (const d of g.rows) soloAdd(o, d); return o; }
export const soloDue = uid => !!uid && Date.now() - solo(uid).at >= WAIT;
export async function soloFetch(acct, done) {
  const uid = acct && acct.uid(); if (!soloDue(uid)) return; const g = solo(uid); g.at = Date.now();
  try {
    const r = await fetch(acct.API + '/duels/solo', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await acct.token() }, body: JSON.stringify({ since: g.rows[0] ? g.rows[0].c : '' }) });
    if (!r.ok) return; const { duels } = await r.json(); if (!Array.isArray(duels) || G !== g) return;
    const had = new Set(g.rows.map(d => d.id)), last = g.sum && g.rows[g.rows.length - 1], add = duels.filter(d => !had.has(d.id) && !(last && d.c <= last.c)); if (!add.length) return;
    const all = [...add, ...g.rows].sort((a, b) => a.c < b.c ? 1 : a.c > b.c ? -1 : b.id - a.id); g.rows = all.slice(0, KEEP);
    if (all.length > KEEP) { g.sum = g.sum || soloBlank(); for (const d of all.slice(KEEP)) soloAdd(g.sum, d); }
    try { localStorage.removeItem('lrplay:solo:' + uid); } catch (e) {} write(SOLO(uid), { rows: g.rows, sum: g.sum }); done();
  } catch (e) { /* offline: the ones kept here still show, and the next visit asks again */ }
}
export const soloMatches = (uid, name = (f, n) => n) => uid ? solo(uid).rows.map(d => ({ id: 'g' + d.id, at: Date.parse(d.at), fmt: d.fmt, you: name(d.fmt, d.you || 'Deck'), cpu: d.cpu || 'Deck', level: d.gx, result: d.result, gaveUp: /gave up/i.test(d.why || ''), turns: d.turns || 0, first: !d.second, solo: true })) : [];

// the cards drawn and played in an online duel, from this browser (the server doesn't keep them): Stats > By deck > Cards
export function onlineUse(room, game, cu) { if (!room || !cu || !Object.keys(cu).length) return;
  write(USE, [{ r: room, g: game || 1, at: Date.now(), cu }, ...read(USE, [])].slice(0, 200)); }

/* the saved rows as the Stats page's own duel records, newest first. The games of one best of three share a mid and the match score; a
   room can play several matches, so a new one starts when the game number stops going down or an earlier game already decided a match. */
export function onlineMatches(uid, name = (f, n) => n) {
  if (!uid) return []; const use = read(USE, []), out = []; let g = null;
  const close = () => { if (!g) return; let w = 0, l = 0; for (const m of g) { if (m.result === 'win') w++; else if (m.result === 'loss') l++; }
    const mo = g[0].mo; if (mo === 'win') { w = Math.max(2, w); l = Math.min(1, l); } else if (mo === 'loss') { l = Math.max(2, l); w = Math.min(1, w); }
    if (g.some(m => m.level === 'ranked')) for (const m of g) m.level = 'ranked';
    for (const m of g) { m.mid = 'o' + g[0].id; m.mscore = [w, l]; } g = null; };
  for (const d of load(uid).rows) {
    const at = Date.parse(d.at), cu = use.find(u => u.r === d.room && u.g === (d.game || 1) && Math.abs(u.at - at) < 6e5);
    const m = { id: 'o' + d.id, at, fmt: d.fmt, you: name(d.fmt, d.you || 'Deck'), cpu: d.cpu || 'Deck', level: d.rk ? 'ranked' : d.mm ? 'quick' : 'friend', result: d.result, gaveUp: d.why === 'gave up', turns: d.turns || 0, first: !d.second, room: d.room, game: d.game || 1, mo: d.mo || null, ...(d.rapid ? { lp0: 4000 } : {}), ...(cu ? { cu: cu.cu } : {}) };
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
    return { result, you: g.you, cpu: g.cpu, at: u.games[u.games.length - 1].at, turns: g.turns, quick: g.level === 'quick' || g.level === 'ranked', score: sc && sc.join('-') }; });
  const D = rows.filter(r => r.result !== 'open'), w = D.filter(r => r.result === 'win').length, l = D.filter(r => r.result === 'loss').length, first = D.length && D[0].result !== 'draw' ? D[0].result : null;
  let run = 0; for (const r of D) { if (r.result !== first) break; run++; }
  return { n: rows.length, w, l, d: D.length - w - l, rate: D.length ? Math.round(w / D.length * 100) : null, run, runWon: first === 'win', rows: rows.slice(0, n) };
}
