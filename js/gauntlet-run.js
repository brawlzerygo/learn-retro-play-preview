/* Gauntlet run state (v1.96; spec notes/sessions/game-design/specs/gauntlet-gameplay.md, which wins over gauntlet.md).
   The one shared contract between the run's screens (duel-simulator: setup, map, intros, duels, prizes, run end) and its stops
   (sim-builder: Pack Shop, Scout, Arcade, Trader, Free pack, Cut a card). Plain data, saved after every change, one run per format.

   Run = {
     v: 1, fmt: 'goat'|'pc'|'edison', mode: 'casual'|'hardcore', bo: 1|3, level: 'beginner'|'intermediate'|'advanced',
     theme: '<theme key>', start: 'draft'|'quick'|'pure'|'starter'|'sealed', heat: 0,
     deck: { main: [id...], extra: [id...] },      // always 40 Main once the start is built
     side: [id...],                                // the swap pile, up to 10
     stop: <index into ROAD>, lives: 3 (casual) | 1 (hardcore), tickets: 0,
     done: { <stop index>: { won: bool, turns, hints } },
     pend: { <key>: <saved random result> },       // every random result, saved the moment it is rolled (no rerolls on reload)
     inDuel: <stop index> | null,                  // set when a duel starts; a reload with it set counts as a loss
     log: [ ... ]                                  // short history for the run end screen
   }
   Random: rnd()/rint()/pick() use crypto at the moment of the roll. A stop that rolls calls rollOnce(run, key, fn): the first call
   rolls and saves, every later call (a reload) returns the saved result. */

export const TICKETS = { win: 50, twist: 80, boss: 120, fast: 20, noHints: 10, hardcore: 1.5 };
export const PRICES = { C: 30, R: 60, SR: 100, UR: 160, pack: 100, remove: 40, restock: 25, scout: 30, secondChance: 150 };
export const SIDE_MAX = 15, MAIN = 40;   // a real Side Deck size (Zack, 2026-12-13: "side deck should be 15 cards too")

// the road, exactly as the map draws it (round7, 2026-12-12): 10 duels over 3 stages. d is the cast index in data/gauntlet-cast.js.
// A reward stop with alt is a fork (Zack, 2026-12-13: "they have to choose between one or the other"): s and alt stand side by side,
// the player takes one (run.pick[stop]) and here() reports that one. A shop visit ends with Scout, the Arcade with the Trader (screens-b).
export const ROAD = [
  { stage: 0, d: 0, n: 1 }, { stage: 0, s: 'shop', alt: 'trader' }, { stage: 0, d: 1, n: 2 }, { stage: 0, d: 2, n: 3, boss: true },
  { stage: 1, d: 3, n: 4 }, { stage: 1, s: 'shop', alt: 'arcade' }, { stage: 1, d: 5, n: 5 }, { stage: 1, d: 6, n: 6, twist: 'oppLp' }, { stage: 1, s: 'shop', alt: 'trader' }, { stage: 1, d: 7, n: 7, boss: true },
  { stage: 2, d: 8, n: 8 }, { stage: 2, s: 'shop', alt: 'arcade' }, { stage: 2, d: 10, n: 9, twist: 'hand4' }, { stage: 2, d: 11, n: 10, boss: true, final: true },
];
export const TWISTS = { oppLp: { lpp: [8000, 10000], who: 1, t: 'starts at 10000 Life Points', s: 'You still start at 8000.' }, hand4: { hand0: [4, 5], t: 'You start with 4 cards', s: 'Your opponent draws a normal 5.' },
  oppHand6: { hand0: [5, 6], who: 1, t: 'starts with 6 cards', s: 'You draw a normal 5.' }, lowLp: { lpp: [4000, 4000], t: 'Both players start at 4000 Life Points', s: 'A short duel. Every hit counts.' } };
/* twist duels change every run (Zack, 2026-12-13: "an element of the twist duels being randomized each run"): one non-boss duel in Regionals and one in Nationals,
   each with a different twist. Runs started before this keep the road's fixed twists. */
export const twistOf = (run, i) => run && run.tw ? run.tw[i] || null : (ROAD[i] || {}).twist || null;
function rollTwists() {
  const keys = Object.keys(TWISTS), tw = {};
  for (const stg of [1, 2]) { const ds = ROAD.map((x, i) => x.stage === stg && x.d != null && !x.boss ? i : -1).filter(i => i >= 0), left = keys.filter(k => !Object.values(tw).includes(k));
    tw[ds[rint(ds.length)]] = left[rint(left.length)]; }
  return tw;
}
export const STAGES = ['The Locals', 'Riverside Mall', 'Convention Center'];

const KEY = f => `lrplay:gauntlet:${f}`;
export function load(fmt) { try { const r = JSON.parse(localStorage.getItem(KEY(fmt)) || 'null'); return r && r.v === 1 ? r : null; } catch (e) { return null; } }
/* forks (Zack, 2026-12-13): every fork is Card Shop on one road and, on the other, Trader, Arcade, Trader, Arcade in road order, the same every run.
   Cut a card is gone: removing a card is done in the Card Shop. */
/* which side of the map the Card Shop sits on at each fork, rolled per run (Zack, 2026-12-13: "we can randomize which one is the left one each run") */
function rollFlip() { const f = {}; ROAD.forEach((x, i) => { if (x.alt) f[i] = rint(2); }); return f; }
export const flipped = (run, i) => !!(run && run.flip && run.flip[i]);
export const forkOpts = x => x ? [x.s, x.alt, x.alt2].filter(Boolean) : [];
export function save(run) { try { localStorage.setItem(KEY(run.fmt), JSON.stringify(run)); } catch (e) {} return run; }
export function clear(fmt) { try { localStorage.removeItem(KEY(fmt)); } catch (e) {} }

export function newRun(o) {
  return save({ v: 1, fmt: o.fmt, mode: o.mode === 'hardcore' ? 'hardcore' : 'casual', bo: +o.bo === 3 ? 3 : 1, level: o.level || 'beginner',
    theme: o.theme, start: ['quick', 'pure', 'starter', 'sealed'].includes(o.start) ? o.start : 'draft', heat: o.heat || 0, deck: { main: [], extra: [] }, side: [],
    stop: 0, lives: o.mode === 'hardcore' ? 1 : 3, tickets: 0, done: {}, pend: {}, inDuel: null, log: [], tw: rollTwists(), flip: rollFlip() });
}

// true randomness (Zack, 2026-12-12: "anything that has RNG needs to be true RNG"): crypto at the moment of the roll, never a seed
export const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
export const rint = n => { const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim); return x % n; };   // no modulo bias
export const pick = arr => arr[rint(arr.length)];
export function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const die = () => rint(6) + 1;
export const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];   // a duel's shuffle seed (the engine needs one for replays and Undo)
export function rollOnce(run, key, fn) { if (!(key in run.pend)) { run.pend[key] = fn(); save(run); } return run.pend[key]; }

export function earn(run, n) { run.tickets += Math.round(n * (run.mode === 'hardcore' ? TICKETS.hardcore : 1)); save(run); return run.tickets; }
export function spend(run, n) { if (run.tickets < n) return false; run.tickets -= n; save(run); return true; }
export function next(run) { run.stop++; save(run); return ROAD[run.stop] || null; }   // a stop's screen calls this when the player leaves it
export const here = run => { const x = ROAD[run.stop]; if (!x) return null; const p = run.pick && run.pick[run.stop]; return p && x.alt ? { ...x, s: p } : x; };
export function choose(run, kind) { const x = ROAD[run.stop]; if (!x || !x.s || !forkOpts(x).includes(kind)) return false; (run.pick = run.pick || {})[run.stop] = kind; save(run); return true; }   // the player takes one side of a fork

// deck edits every stop uses: add a card (cut one or send it to the Side Deck), remove, swap from the Side Deck
export function addCard(run, id, cut) { const m = run.deck.main; if (cut != null) { const i = m.findIndex(x => String(x) === String(cut)); if (i >= 0) m.splice(i, 1); } m.push(String(id)); save(run); }
export function toSide(run, id) { if (run.side.length >= SIDE_MAX) return false; run.side.push(String(id)); save(run); return true; }
export function removeCard(run, id) { const m = run.deck.main; if (m.length <= MAIN) return false; const i = m.findIndex(x => String(x) === String(id)); if (i < 0) return false; m.splice(i, 1); save(run); return true; }
export function swapSide(run, inId, outId) { const s = run.side.indexOf(String(inId)), m = run.deck.main.findIndex(x => String(x) === String(outId)); if (s < 0 || m < 0) return false; run.side[s] = String(outId); run.deck.main[m] = String(inId); save(run); return true; }
