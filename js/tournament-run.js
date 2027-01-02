/* The rules of a computer tournament, without any screen (js/tournament.js draws it): who plays whom, the other matches' results, and the
   save. You are always entrant 0. Opponents get a rival's name and portrait (one is a Gauntlet duelist), a random sleeve that says nothing about the deck, and a deck of their own. */
import { profileKey } from './gauntlet-run.js?v=1277&b=1798868486';
/* The switch: on everywhere since 2.00. ?live shows the game without it (tools/test_tourney_ui.mjs) */
export const TOURNEY_ON = typeof location !== 'undefined' && !new URLSearchParams(location.search).has('live');
// the Retro City rivals (their portraits: assets/rivals/<place in this list>.png). The order is permanent: the picture goes by it
export const NAMES = ['Nico Vale', 'Aya North', 'Eli Banks', 'Pia Moss', 'Sable Reed', 'Miki Snow', 'June Han', 'Sol Pike', 'Iris Bell', 'Rui Watts', 'Imani West', 'Finn Day', 'Kit Vega', 'Noa Lake', 'Emi Park', 'Wren Ito', 'Zara Quinn', 'Len Hart', 'Mara Cole', 'Lex Volt', 'Bea Lin', 'Renzo Ash', 'Liv Crane', 'Tess Rowe', 'Axel Fox', 'Mae Finch', 'Theo Clay', 'Otis Hill', 'Kai Drake', 'Rue Moon', 'Dante Ray', 'Jae Rivers', 'Luna Birch', 'Cleo Stone', 'Ash Gale', 'Vera Night'];
// one Gauntlet duelist sits in as a guest each time, with their own portrait (assets/gauntlet-faces) and the deck they play in the Gauntlet (Zack, 2026-12-26)
export const CAST = ['Blaze Kagari', 'Coach Ikazuchi', 'Doc Kenzo', 'Dr. Yoru Shinsei', 'Dusk Amari', 'Jinx Morita', 'Kazuki Kuroi', 'Madame Midori', 'Mirai Kurogane', 'Neko Nana', 'Old Man Tetsu', 'Ren Takeda', 'Rocky Tanabe', 'Turbo Jin'];
export const SLEEVES = ['fav-kuriboh', 'boss-jinzo', 'plain-green', 'monarch-mobius', 'attr-fire', 'fav-marshmallon', 'cd', 'fav-greed', 'moonlit-sea', 'plain-red', 'glass', 'played', 'boss-dmg', 'tape', 'attr-water', 'attr-dark', 'fav-sangan', 'plain-blue', 'boss-bls', 'fav-goats', 'attr-light', 'plain-purple', 'monarch-raiza', 'shell'];
const POWER = { 'Top Tier': 1.6, 'High Tier': 1.35, 'Mid Tier': 1.15, 'Top 5': 1.6, 'Top 10': 1.6, A: 1.6, T: 1.35, Competitive: 1.35, B: 1.3, C: 1.1, Rogue: 1, Community: 1, D: .9, Casual: .8 };
export const roundsOf = size => Math.log2(size);
const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const slim = d => ({ name: d.name, main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])] });
/* decks: the format's decks the computer may bring (no Starter decks, none twice). null when there aren't enough */
// guests: [[name, deck name], ...], the Gauntlet duelists and what each plays in this format. One comes in, unless you play all their decks
// every match is best of three (Zack, 2026-12-26); only Star Chips passes bo: 1
export function newRun({ fmt, size, bo = 3, level, you, decks, guests = [] }, rnd = Math.random) {
  const used = new Set([you.name]), field = shuffle(decks, rnd).filter(d => !used.has(d.name) && used.add(d.name)).slice(0, size - 1);
  if (field.length < size - 1) return null;
  const [guest, theirs] = shuffle(guests, rnd).map(([n, d]) => [n, d === you.name ? null : decks.find(x => x.name === d)]).find(x => x[1]) || [], at = guest ? Math.floor(rnd() * field.length) : -1;
  if (guest) { const was = field.indexOf(theirs); if (was < 0) field[at] = theirs; else [field[at], field[was]] = [field[was], field[at]]; }
  const nm = shuffle(NAMES, rnd), sl = shuffle(SLEEVES, rnd);
  return { v: 1, id: String(Date.now()), fmt, size, bo, level, you: { ...you, versions: undefined }, r: 0, draw: [[...Array(size).keys()]], res: [], duels: [], m: null, over: null,
    ppl: [null, ...field.map((d, i) => ({ n: i === at ? guest : nm[i], sl: sl[i % sl.length], p: POWER[d.tier] || 1, deck: slim(d) }))] };
}
export const oppOf = run => inTable(run) ? run.sw.pairs.find(p => p.includes(0)).find(i => i !== 0) : run.draw[run.r][run.draw[run.r].indexOf(0) ^ 1];
// one game of your match. Returns null while a best of three goes on, else 'won' | 'lost'
export function game(run, win) {
  const m = run.m || (run.m = { w: 0, l: 0, last: null, base: { main: [...run.you.main], extra: [...(run.you.extra || [])], side: [...(run.you.side || [])] } });
  m[win ? 'w' : 'l']++; m.last = win ? 0 : 1; delete run.seed;
  const need = run.bo === 3 ? 2 : 1; return m.w >= need ? 'won' : m.l >= need ? 'lost' : null;
}
function match(run, a, b, rnd) {   // two computers: the better deck wins more often, never always
  const A = run.ppl[a].p, B = run.ppl[b].p, one = () => rnd() < A / (A + B); if (run.bo !== 3) return one() ? [1, 0] : [0, 1];
  let x = 0, y = 0; while (x < 2 && y < 2) one() ? x++ : y++; return [x, y];
}
function playRound(run, mine, rnd) {
  const d = run.draw[run.r], res = []; for (let i = 0; i < d.length; i += 2) res.push(mine && (d[i] === 0 || d[i + 1] === 0) ? (d[i] === 0 ? mine : [mine[1], mine[0]]) : match(run, d[i], d[i + 1], rnd));
  run.res.push(res); const next = res.map(([x, y], i) => d[i * 2 + (x > y ? 0 : 1)]); if (next.length > 1) { run.draw.push(next); run.r++; } else run.champ = next[0];
}
/* your match is over: every other match of the round gets its result, and when you are out the rest of the bracket plays on to its winner */
export function finish(run, rnd = Math.random) {
  const m = run.m, won = m.w > m.l, o = oppOf(run), at = run.r; run.ppl[o].met = 1; Object.assign(run.you, m.base); run.m = null;   // siding ends with the match
  playRound(run, [m.w, m.l], rnd);
  if (!won) { run.over = 'out'; run.lostTo = o; run.lostAt = at; while (run.champ == null) playRound(run, null, rnd); } else if (run.champ === 0) run.over = 'won';
  return won;
}
/* Star Chips (approved pictures: game-design's tournaments-2 chips-*). No bracket at first: you start with 2 chips among eight computer duelists who hold
   21 between them, pick one, bet, duel, and the winner takes the bet. They bet against each other between your duels. 0 chips: out. 10: you and
   the three duelists with the most chips play a semifinal and a final, which is a bracket of four like any other. */
export const GOAL = 10, inRoom = run => run.kind === 'chips' && !run.draw.length;
export const alive = run => run.ppl.map((p, i) => p && p.c > 0 ? i : 0).filter(Boolean);
export const maxBet = (run, i) => Math.max(0, Math.min(run.chips, run.ppl[i].c));
export function newChips({ fmt, level, you, decks, guests }, rnd = Math.random) {
  const run = newRun({ fmt, size: 9, bo: 1, level, you, decks, guests }, rnd); if (!run) return null;
  const c = shuffle([1, 1, 2, 2, 3, 3, 4, 5], rnd); run.ppl.forEach((p, i) => { if (p) p.c = c[i - 1]; });
  return Object.assign(run, { kind: 'chips', size: 4, chips: 2, n: 0, sel: 1, bet: 1, live: null, news: null, draw: [] });
}
// the bet is down: who and how much stay fixed until the duel is over, so nobody can look at a deck and walk away
export function sit(run) { if (!run.live) run.live = { o: run.sel, bet: Math.min(Math.max(1, run.bet), maxBet(run, run.sel)) }; return run.live; }
export function settle(run, win, rnd = Math.random) {
  const { o, bet } = run.live, p = run.ppl[o]; p.met = 1; run.chips += win ? bet : -bet; p.c -= win ? bet : -bet; unsit(run);
  if (run.chips <= 0) { run.chips = 0; run.over = 'out'; run.lostTo = o; run.lostBet = bet; return 'out'; }
  if (run.chips >= GOAL) {
    const top = run.ppl.map((x, i) => [i, x ? x.c + rnd() / 2 : -1]).slice(1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    run.draw = [[0, ...shuffle(top, rnd)]]; run.r = 0; run.res = []; run.news = null; return 'finals'; }
  // two of the others duel for a chip or two. While few are left nobody else is knocked out, so the finals always have players
  const L = shuffle(alive(run), rnd), few = L.length <= 4, [a, b] = L.filter(i => !few || run.ppl[i].c > 1); run.news = null;
  if (a && b) { const x = 1 + Math.floor(rnd() * Math.min(2, run.ppl[a].c - (few ? 1 : 0), run.ppl[b].c - (few ? 1 : 0))), A = run.ppl[a].p, w = rnd() < A / (A + run.ppl[b].p) ? a : b, l = w === a ? b : a; run.ppl[w].c += x; run.ppl[l].c -= x; run.news = { w, l, x }; }
  if (!run.ppl[run.sel].c) run.sel = alive(run)[0]; run.bet = Math.min(run.bet, maxBet(run, run.sel)); return 'room';
}
export function unsit(run) { run.live = null; run.n++; delete run.seed; delete run.coin; }
/* Points (a player's idea, 2026-12-27; Zack picked the pictures): 16 duelists play 4 rounds of single duels, 32 play 5 (Zack, 2026-12-27), win or lose. A win is 3
   points and you always meet someone with the same record, so at the end one player has won them all and four (32: five) lost once. The top 4 play a best of three semifinal and
   final, a bracket of four like any other. With 32 players it is the top 8, from the quarterfinals (a player's idea, I-3001, 2026-12-30); one saved before that keeps its top 4. A tie in points goes to whoever's opponents won more duels. */
export const roundsIn = run => run.sw.n || 4, WIN_PTS = 3, cutOf = run => run.sw.cut || 4, inTable = run => run.kind === 'points' && !run.draw.length;
export function newPoints(o, rnd = Math.random) {
  const run = newRun({ ...o, size: o.size === 32 ? 32 : 16, bo: 1 }, rnd); if (!run) return null;
  Object.assign(run, { kind: 'points', draw: [], sw: { r: 0, n: roundsOf(run.size), cut: run.size === 32 ? 8 : 4, rec: run.ppl.map(() => [0, 0]), met: run.ppl.map(() => []), tie: shuffle([...run.ppl.keys()], rnd), pairs: [], mine: [] } });
  run.sw.pairs = pairUp(run, rnd); return run;
}
function pairUp(run, rnd) {   // same record against same record, nobody twice when it can be helped
  const s = run.sw, by = {}; s.rec.forEach(([w], i) => { (by[w] ||= []).push(i); }); const out = [];
  for (const g of Object.values(by)) { let best = null, low = 99; for (let t = 0; t < 60 && low; t++) { const a = shuffle(g, rnd), P = []; for (let i = 0; i < a.length; i += 2) P.push([a[i], a[i + 1]]); const again = P.filter(([x, y]) => s.met[x].includes(y)).length; if (again < low) { low = again; best = P; } } out.push(...best); }
  return out;
}
export const strength = (run, i) => run.sw.met[i].reduce((n, o) => n + run.sw.rec[o][0], 0);
export const table = run => { const s = run.sw; return [...s.rec.keys()].sort((a, b) => s.rec[b][0] - s.rec[a][0] || s.rec[a][1] - s.rec[b][1] || strength(run, b) - strength(run, a) || s.tie.indexOf(a) - s.tie.indexOf(b)); };
/* your duel of the round is over: the others get their results, then the next round is drawn. After the last one: 'finals' or 'out' */
export function finishPoints(run, rnd = Math.random) {
  const s = run.sw, m = run.m, won = m.w > m.l, o = oppOf(run); run.ppl[o].met = 1; Object.assign(run.you, m.base); run.m = null; s.mine.push([o, won ? 1 : 0]);
  for (const [a, b] of s.pairs) { const mine = a === 0 || b === 0, aw = mine ? (a === 0) === won : match(run, a, b, rnd)[0] > 0; s.rec[aw ? a : b][0]++; s.rec[aw ? b : a][1]++; s.met[a].push(b); s.met[b].push(a); }
  if (++s.r < roundsIn(run)) { s.pairs = pairUp(run, rnd); return 'next'; }
  const L = table(run), at = L.indexOf(0) + 1, C = cutOf(run); s.pairs = []; s.place = at; run.draw = [(C === 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : [0, 3, 1, 2]).map(i => L[i])]; run.r = 0; run.res = []; run.size = C; run.bo = 3;
  if (at <= C) return 'finals'; run.over = 'out'; while (run.champ == null) playRound(run, null, rnd); return 'out';
}
/* Draft: you draft a deck, then play a bracket of 8, 16 or 32 in single duels. drafted(i): a deck the computer drafted from the same cards */
export function newDraft({ fmt, pool, wk, size = 8, level, you, drafted }, rnd = Math.random) {
  const own = Array.from({ length: size - 1 }, (_, i) => drafted(i)), run = newRun({ fmt, size, bo: 1, level, you, decks: own.map((d, i) => ({ ...d, name: 'draft ' + i })) }, rnd); if (!run) return null;
  for (const p of run.ppl) if (p) p.deck.name = own[+p.deck.name.slice(6)].name;   // two of them may have drafted the same kind of deck
  return Object.assign(run, { kind: 'draft', pool, wk });
}
// where a tournament is kept: by its format, a draft by its card pool
export const at = run => run.pool || run.fmt;
const K = k => ['chips', 'points', 'draft'].includes(k) ? k + ':' : '', KEY = (f, k) => profileKey('lrplay:tourney:' + K(k) + f), DUEL = (f, k) => profileKey('lrplay:tourney:duel:' + K(k) + f);   // one open tournament of each kind per format
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
export const load = (f, k) => { const r = get(KEY(f, k)); return r && r.v === 1 && Array.isArray(r.draw) ? r : null; };
export const save = run => put(KEY(at(run), run.kind), { ...run, at: Date.now() });
export const drop = (f, k) => { try { localStorage.removeItem(KEY(f, k)); localStorage.removeItem(DUEL(f, k)); } catch (e) {} };
/* a duel closed halfway: its position, for this tournament, round and game only */
const tag = run => inRoom(run) ? `${run.id}:c${run.n}` : inTable(run) ? `${run.id}:p${run.sw.r}` : `${run.id}:${run.r}:${run.m ? run.m.w + run.m.l : 0}`;
export const saveDuel = (run, snap) => put(DUEL(at(run), run.kind), { tag: tag(run), snap });
export const openDuel = run => { const x = get(DUEL(at(run), run.kind)); return x && x.tag === tag(run) && x.snap && x.snap.data ? x.snap : null; };
export const closeDuel = run => { try { localStorage.removeItem(DUEL(at(run), run.kind)); } catch (e) {} };
