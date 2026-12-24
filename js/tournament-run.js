/* The rules of a computer tournament, without any screen (js/tournament.js draws it): who plays whom, the other matches' results, and the
   save. You are always entrant 0. Opponents get a made-up name, a random sleeve that says nothing about the deck, and a deck of their own. */
import { profileKey } from './gauntlet-run.js?v=1017&b=1798102276';
/* The switch: on localhost and the preview, off on the live game until Zack says go (like Ranked). ?live shows the live game anywhere */
export const TOURNEY_ON = typeof location !== 'undefined' && ['localhost', '127.0.0.1', 'preview-play.learnretro.com'].includes(location.hostname) && !new URLSearchParams(location.search).has('live');
export const NAMES = ['Rosa', 'Milo', 'Dex', 'Nadia', 'Theo', 'June', 'Omar', 'Kit', 'Lena', 'Cole', 'Priya', 'Vince', 'Tess', 'Hugo', 'Ana', 'Felix', 'Mina', 'Reed', 'Iris', 'Jonah', 'Sana', 'Beck', 'Lola', 'Ravi', 'Nell', 'Otis', 'Yuki', 'Gabe', 'Faye', 'Marco'];
export const SLEEVES = ['fav-kuriboh', 'boss-jinzo', 'plain-green', 'monarch-mobius', 'attr-fire', 'fav-marshmallon', 'cd', 'fav-greed', 'moonlit-sea', 'plain-red', 'glass', 'played', 'boss-dmg', 'tape', 'attr-water', 'attr-dark', 'fav-sangan', 'plain-blue', 'boss-bls', 'fav-goats', 'attr-light', 'plain-purple', 'monarch-raiza', 'shell'];
const POWER = { 'Top Tier': 1.6, 'High Tier': 1.35, 'Mid Tier': 1.15, 'Top 5': 1.6, 'Top 10': 1.6, A: 1.6, T: 1.35, Competitive: 1.35, B: 1.3, C: 1.1, Rogue: 1, Community: 1, D: .9, Casual: .8 };
export const roundsOf = size => Math.log2(size);
const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const slim = d => ({ name: d.name, main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])] });
/* decks: the format's decks the computer may bring (no Starter decks, none twice). null when there aren't enough */
export function newRun({ fmt, size, bo, level, you, decks }, rnd = Math.random) {
  const used = new Set([you.name]), field = shuffle(decks, rnd).filter(d => !used.has(d.name) && used.add(d.name)).slice(0, size - 1);
  if (field.length < size - 1) return null;
  const nm = shuffle(NAMES, rnd), sl = shuffle(SLEEVES, rnd);
  return { v: 1, id: String(Date.now()), fmt, size, bo, level, you: { ...you, versions: undefined }, r: 0, draw: [[...Array(size).keys()]], res: [], duels: [], m: null, over: null,
    ppl: [null, ...field.map((d, i) => ({ n: nm[i], sl: sl[i], p: POWER[d.tier] || 1, deck: slim(d) }))] };
}
export const oppOf = run => run.draw[run.r][run.draw[run.r].indexOf(0) ^ 1];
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
const KEY = f => profileKey('lrplay:tourney:' + f), DUEL = f => profileKey('lrplay:tourney:duel:' + f);   // one open tournament per format
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
export const load = f => { const r = get(KEY(f)); return r && r.v === 1 && Array.isArray(r.draw) ? r : null; };
export const save = run => put(KEY(run.fmt), { ...run, at: Date.now() });
export const drop = f => { try { localStorage.removeItem(KEY(f)); localStorage.removeItem(DUEL(f)); } catch (e) {} };
/* a duel closed halfway: its position, for this tournament, round and game only */
const tag = run => `${run.id}:${run.r}:${run.m ? run.m.w + run.m.l : 0}`;
export const saveDuel = (run, snap) => put(DUEL(run.fmt), { tag: tag(run), snap });
export const openDuel = run => { const x = get(DUEL(run.fmt)); return x && x.tag === tag(run) && x.snap && x.snap.data ? x.snap : null; };
export const closeDuel = f => { try { localStorage.removeItem(DUEL(f)); } catch (e) {} };
