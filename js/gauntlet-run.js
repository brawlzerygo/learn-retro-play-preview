/* Gauntlet run state (v1.96; spec notes/sessions/game-design/specs/gauntlet-gameplay.md, which wins over gauntlet.md).
   The one shared contract between the run's screens (duel-simulator: setup, map, intros, duels, prizes, run end) and its stops
   (sim-builder: Pack Shop, Scout, Arcade, Trader, Free pack, Cut a card). Plain data, saved after every change, one run per format.

   Run = {
     v: 1, fmt: 'goat'|'pc'|'edison', mode: 'casual'|'hardcore', bo: 1|3, level: 'beginner'|'intermediate'|'advanced'|'tournament',
     theme: '<theme key>', start: 'draft'|'quick'|'pure'|'starter'|'sealed', heat: 0,
     deck: { main: [id...], extra: [id...] },      // always 40 Main once the start is built
     side: [id...],                                // the swap pile, up to 10
     stop: <index into ROAD>, lives: 3 (casual) | 1 (hardcore), tickets: 0,
     done: { <stop index>: { won: bool, turns, hints } },
     pend: { <key>: <saved random result> },       // every random result, saved the moment it is rolled (no rerolls on reload)
     inDuel: <stop index> | null,                  // set when a duel starts; a reload resumes the interrupted game
     log: [ ... ]                                  // short history for the run end screen
   }
   Random: rnd()/rint()/pick() use crypto at the moment of the roll. A stop that rolls calls rollOnce(run, key, fn): the first call
   rolls and saves, every later call (a reload) returns the saved result. */

import { ROAD_ON } from './road-on.js?v=1277&b=1798868486';
export const TICKETS = { win: 60, twist: 90, boss: 130, fast: 20, noHints: 10, hardcore: 1.5 };
export const PRICES = { C: 25, R: 45, SR: 80, UR: 120, pack: 60, remove: 30, restock: 20, scout: 20, secondChance: 150 };
export const SIDE_MAX = 15, MAIN = 40;   // a real Side Deck size (Zack, 2026-12-13: "side deck should be 15 cards too")

// the road, exactly as the map draws it (round7, 2026-12-12): 10 duels over 3 stages. d is the cast index in data/gauntlet-cast.js.
// A reward stop with alt is a fork (Zack, 2026-12-13: "they have to choose between one or the other"): s and alt stand side by side,
// the player takes one (run.pick[stop]) and here() reports that one. Every fork is Card Shop or Arcade; trading is the Card Shop's Trade a card (Zack, 2026-12-13).
export const LEVELS = ['beginner', 'intermediate', 'advanced', 'tournament'];
// Heat and Hardcore affect deck strength independently of the selected AI.
export function levelOf(run, stop) {
  const base = Math.max(0, LEVELS.indexOf(run.level));
  return LEVELS[Math.min(LEVELS.length - 1, base + (road(run)[stop].boss || road(run)[stop].elite || (tough(run) && road(run)[stop].stage > 0) ? 1 : 0))];
}
// Advanced runs started since 2026-12-25 (pw 2): stronger opponent decks, and the best computer from the second city on. Older runs finish as they began.
export const tough = run => run.pw === 2 && LEVELS.indexOf(run.level) >= 2;

export const ROAD = [
  { stage: 0, d: 0, n: 1 }, { stage: 0, s: 'shop', alt: 'arcade' }, { stage: 0, d: 1, n: 2 }, { stage: 0, d: 2, n: 3, boss: true },
  { stage: 1, d: 3, n: 4 }, { stage: 1, s: 'shop', alt: 'arcade' }, { stage: 1, d: 5, n: 5 }, { stage: 1, d: 6, n: 6, twist: 'oppLp' }, { stage: 1, s: 'shop', alt: 'arcade' }, { stage: 1, d: 7, n: 7, boss: true },
  { stage: 2, d: 8, n: 8 }, { stage: 2, s: 'shop', alt: 'arcade' }, { stage: 2, d: 10, n: 9, twist: 'hand4' }, { stage: 2, d: 11, n: 10, boss: true, final: true },
];
/* The Road to Nationals (Zack, 2026-12-28), for runs marked rn. Each duel before a boss is a choice of two people, one of them hard; one stop a stage after
   its first duel; one free pick at a rest stop before each boss; bosses at duels 3, 6 and 10 are best of 3. Prices, prizes and pay are the Gauntlet's own. */
export const RN_ROAD = [
  { stage: 0, d: -1, n: 1 }, { stage: 0, s: 'shop', alt: 'arcade' }, { stage: 0, d: -1, n: 2 }, { stage: 0, s: 'rest' }, { stage: 0, d: 2, n: 3, boss: true },
  { stage: 1, d: -1, n: 4 }, { stage: 1, s: 'shop', alt: 'arcade' }, { stage: 1, d: -1, n: 5 }, { stage: 1, s: 'rest' }, { stage: 1, d: 7, n: 6, boss: true },
  { stage: 2, d: -1, n: 7 }, { stage: 2, s: 'shop', alt: 'arcade' }, { stage: 2, d: -1, n: 8 }, { stage: 2, d: -1, n: 9 }, { stage: 2, s: 'rest' }, { stage: 2, d: 11, n: 10, boss: true, final: true },
];
export const way = run => run?.rn ? RN_ROAD : ROAD;
export const pairOf = (run, i) => run?.rn && run.pend?.['pair:' + i] || null, sideAt = (run, i) => run?.foe?.[i] ?? null;   // the two people at a stop, and the one the player went to
export function meetSide(run, i, side) { const p = pairOf(run, i); if (!p || run.lock?.[i]) return false;
  const was = sideAt(run, i), P = run.pend, k = 'prize:' + i; if (was != null && was !== side) { if (P[k]) P[k + '.' + was] = P[k]; if (P[k + '.' + side]) P[k] = P[k + '.' + side]; else delete P[k]; }   // each of the two has prizes of their own, and going back and forth never rolls them again
  (run.foe ||= {})[i] = side; const tw = run.tw ||= {}; if (p.hard === side) tw[i] = p.tw; else delete tw[i]; save(run); return true; }
export const hardAt = (run, i) => { const p = pairOf(run, i); return !!p && p.hard === sideAt(run, i); };
export const boAt = (run, i = run.stop) => run.bo === 3 || run.rn && way(run)[i]?.boss ? 3 : 1;
export const oldStop = (run, i) => run?.rn && way(run)[i]?.boss ? [3, 9, 13][way(run)[i].stage] : i;   // what a boss is called on the account server and in the reward tables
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

// Runs are local. Keep the original guest keys and separate signed-in profiles.
// A save loaded by one profile must never be written under another profile.
let profileId=()=>'', warn=()=>{};
export function configureStorage(profile,toast) {
  profileId=profile || (()=>'');
  warn=toast || (()=>{});
}
export function profileKey(base) {
  const id=profileId();
  return id ? base+':user:'+encodeURIComponent(id) : base;
}
export const road=run=>run?.road || way(run);
// Classic keeps one run per format. The Shadow Realm keeps three save slots, whatever their card pool (Zack, 2026-12-27).
export const SLOTS=[1,2,3], slotOf=x=>SLOTS.includes(+x)?+x:1;
const KEY=(f,adv)=>profileKey(adv?'lrplay:adventure:slot'+slotOf(f):'lrplay:gauntlet:'+f), keyOf=run=>KEY(run.adventure?run.slot:run.fmt,run.adventure);
// the preview shows only the new Gauntlet: a run kept from before Road to Nationals is skipped there (Zack, 2026-12-30). On the live game old runs still finish
const NEW_ONLY = ROAD_ON && /^preview-/.test(globalThis.location?.hostname || '');
const owners=new WeakMap(), pending=new Map(), batches=new WeakMap();
export function load(fmt,adv=false) {
  const key=KEY(fmt,adv);
  try {
    const r=JSON.parse(pending.get(key) || localStorage.getItem(key) || 'null');
    if (!r || r.v!==1 || !adv && r.fmt!==fmt || r.rn && !ROAD_ON || !adv && !r.rn && NEW_ONLY) return null;
    if (!Array.isArray(r.binder)) r.binder=[];
    owners.set(r,key);
    return r;
  } catch { return null; }
}
export function persist(run) {
  const key=keyOf(run);
  if (owners.has(run) && owners.get(run)!==key) return false;
  owners.set(run,key);
  try {
    localStorage.setItem(key,JSON.stringify(run));
    pending.delete(key);
    return true;
  } catch { return false; }
}
// Nested synchronous updates, e.g. spending tickets and storing a pack, share
// one write. UI transitions that load the next screen happen after the batch.
export function batch(run,fn) {
  if (batches.has(run)) return fn();
  const tx={dirty:false};
  batches.set(run,tx);
  let result;
  try { result=fn(); } finally { batches.delete(run); }
  if (tx.dirty) save(run);
  return result;
}
export function save(run) {
  const tx=batches.get(run);
  if(tx){tx.dirty=true;return run;}
  if (!persist(run)) {
    const key=keyOf(run);
    if (owners.get(run)!==key) {
      warn('The active account changed. Reopen the game before continuing.');
      return run;
    }
    const first=!pending.has(key);
    pending.set(key,JSON.stringify(run));
    if(first) warn('Run saved in this tab only. Free browser storage before closing.',8000);
  }
  return run;
}
export function clear(fmt,adv=false) {
  const key=KEY(fmt,adv);
  try { localStorage.removeItem(key); pending.delete(key); }
  catch { warn('Could not remove this run from browser storage.'); }
}

/* forks (Zack, 2026-12-13): every fork is Card Shop or Arcade (Zack, 2026-12-13: "didnt we decide it would always be card shop and arcade? trading should be at the card shop for tickets").
   Cut a card is gone: removing a card is done in the Card Shop. */
/* which side of the map the Card Shop sits on at each fork, rolled per run (Zack, 2026-12-13: "we can randomize which one is the left one each run") */
function rollFlip() { const f = {}; ROAD.forEach((x, i) => { if (x.alt) f[i] = rint(2); }); return f; }
export const flipped = (run, i) => !!(run && run.flip && run.flip[i]);
export const forkOpts = x => x ? [x.s, x.alt, x.alt2].filter(Boolean) : [];
export function newRun(o) {
  return save({ v: 1, fmt: o.fmt, mode: o.mode === 'hardcore' ? 'hardcore' : 'casual', bo: +o.bo === 3 ? 3 : 1, level: o.level || 'beginner',
    theme: o.theme, start: ['quick', 'pure', 'starter', 'sealed', 'own'].includes(o.start) ? o.start : 'draft', heat: o.heat || 0, pw: 2, deck: { main: [], extra: [] }, side: [], binder: [],
    stop: 0, lives: o.mode === 'hardcore' ? 1 : 3, tickets: 0, done: {}, pend: {}, inDuel: null, log: [], ...(o.slot ? {slot: slotOf(o.slot)} : {}), ...(o.expedition || (o.rn ? { rn: 1, tw: {}, foe: {} } : { tw: rollTwists(), flip: rollFlip() })) });
}

// true randomness (Zack, 2026-12-12: "anything that has RNG needs to be true RNG"): crypto at the moment of the roll, never a seed
export const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
export const rint = n => { const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim); return x % n; };   // no modulo bias
export const pick = arr => arr[rint(arr.length)];
export function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const die = () => rint(6) + 1;
export const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];   // a duel's shuffle seed (the engine needs one for replays and Undo)
export function rollOnce(run, key, fn) { if (!(key in run.pend)) batch(run,()=>{ run.pend[key]=fn(); save(run); }); return run.pend[key]; }

export function earn(run, n) { run.tickets += Math.round(n * (run.mode === 'hardcore' ? TICKETS.hardcore : 1)); save(run); return run.tickets; }
export function spend(run, n) { if (run.tickets < n) return false; run.tickets -= n; save(run); return true; }
export function next(run) { run.stop++; save(run); return road(run)[run.stop] || null; }   // a stop's screen calls this when the player leaves it
export const here = run => { const x = road(run)[run.stop]; if (!x) return null; const p = run.pick && run.pick[run.stop]; return p && x.alt ? { ...x, s: p } : x; };
export function choose(run, kind) { const x = road(run)[run.stop]; if (!x || !x.s || !forkOpts(x).includes(kind)) return false; (run.pick = run.pick || {})[run.stop] = kind; save(run); return true; }   // the player takes one side of a fork

// deck edits every stop uses: add a card (cut one or send it to the Side Deck), remove, swap from the Side Deck
export function addCard(run, id, cut) { const m = run.deck.main; if (cut != null) { const i = m.findIndex(x => String(x) === String(cut)); if (i >= 0) m.splice(i, 1); } m.push(String(id)); save(run); }
/* the Binder (Zack, 2026-12-16): the Side Deck stays at 15, and every card past that goes to the Binder, which has no limit, so nothing a player
   collects is ever lost. Between duels cards move freely between the deck, the Side Deck and the Binder; a match's own siding uses the Side Deck only. */
export function toSide(run, id) { if (run.side.length >= SIDE_MAX) return toBinder(run, id); run.side.push(String(id)); save(run); return true; }
export function toBinder(run, id) { (run.binder = run.binder || []).push(String(id)); save(run); return true; }
export function removeCard(run, id) { const m = run.deck.main; if (m.length <= MAIN) return false; const i = m.findIndex(x => String(x) === String(id)); if (i < 0) return false; m.splice(i, 1); save(run); return true; }
export function swapSide(run, inId, outId) { const s = run.side.indexOf(String(inId)), m = run.deck.main.findIndex(x => String(x) === String(outId)); if (s < 0 || m < 0) return false; run.side[s] = String(outId); run.deck.main[m] = String(inId); save(run); return true; }

/* ---------- Arcade revamp (v1.96; spec gauntlet-gameplay.md section 5, Zack approved 2026-12-13) ----------
   The shared contract between the Arcade screens (duel-simulator, js/gauntlet-arcade.js) and the duel side (sim-builder: using power-ups,
   curses at duel start, curse badges on the map and the duel intro, Credit magnet, Power cards past the banlist).
   run.coins: Arcade Coins. Games pay them, only the Prize Counter takes them, gone at run end, never bought with Credits.
   run.bag: power-up counts { peek, head, short, lp, mull, magnet }. One of each kind may be used per duel.
   run.curses: curses on the NEXT duel only (cleared when that duel ends), from CURSES. A curse can stack once per kind.
   run.power: card ids that skip the banlist (bought at the Prize Counter or aged from an Ultra Rare by the Time Wizard).
   run.streak: the Arcade streak guard, + wins / - losses in a row across every Arcade game. */
export const POWERUPS = { peek: { t: 'Peek', s: "See your opponent's hand throughout the match", c: 75, i: 'eye' }, head: { t: 'Head start', s: 'Open with 6 cards', c: 60, i: 'layers' },
  short: { t: 'Short hand', s: 'Your opponent opens with 4', c: 75, i: 'layers' }, lp: { t: '+1000 LP', s: 'Start each game with 1000 extra LP', c: 40, i: 'heart' },
  mull: { t: 'Mulligan', s: 'Redraw your opening hand once', c: 30, i: 'rotate' }, magnet: { t: 'Credit magnet', s: 'Double Credits on your next two wins', c: 50, i: 'magnet' } };
export const CURSES = { opplp: { t: 'Opponent starts with +1000 LP', s: '+1000 LP' }, opp6: { t: 'Opponent opens with 6', s: '6 cards' },
  me4: { t: 'You open with 4', s: '4 cards' }, theydisc: { t: 'Random discard', s: 'Lose a random card' },
  theypeek: { t: 'Random discard', s: 'Lose a random card' } };   // theypeek is the old Peek curse, kept so a run that rolled it still loads; it now plays as the discard (Zack, 2026-12-16)
export const POWER_COST = 150;   // was 300 (Zack, 2026-12-13: "300 is too much in arcade")
export const coins = run => run.coins || 0;
export function addCoins(run, n) { run.coins = Math.max(0, coins(run) + n); save(run); return run.coins; }
export function spendCoins(run, n) { if (coins(run) < n) return false; run.coins -= n; save(run); return true; }
export function addPowerup(run, k, n = 1) { const b = run.bag = run.bag || {}; b[k] = Math.max(0, (b[k] || 0) + n); if (!b[k]) delete b[k]; save(run); return b[k] || 0; }
export function addCurse(run, k) { const c = run.curses = run.curses || []; if (!c.includes(k)) c.push(k); save(run); }
export function clearCurses(run) { run.curses = []; save(run); }
export function addPower(run, id) { const p = run.power = run.power || []; if (!p.includes(String(id))) p.push(String(id)); save(run); }
export const isPower = (run, id) => !!(run && run.power && run.power.includes(String(id)));
/* streak guard (Zack: "not win, lose, win, lose", but no long wipeouts): after 4 losses in a row the next play can't lose, after 4 wins it can't win */
export const guard = run => { const s = run.streak || 0; return s <= -4 ? 'win' : s >= 4 ? 'lose' : null; };
export function streakAdd(run, won) { const s = run.streak || 0; run.streak = won ? Math.max(0, s) + 1 : Math.min(0, s) - 1; save(run); }

// One starter line per Edison run. Preserve opened/saved lists and leave Arcade power cards as prizes.
export function edisonExtra(run, { playable, LIMIT, rec }) {
  if (!['edison','tengu','redu','hat'].includes(run.fmt) || run.start === 'own' || run.cut || run.match || run.inDuel != null || run.deck.main.length < MAIN) return false;
  const extra = run.deck.extra || (run.deck.extra = []);
  if (extra.length && !run.extraKit && ['starter','sealed'].includes(run.start)) return false;
  const held = new Set([...run.deck.main, ...extra, ...run.side, ...run.binder].map(String));
  const monsters = [...held].map(id => rec(run.fmt,id)).filter(Boolean);
  const available = id => playable(run.fmt,id) && !held.has(String(id)) && LIMIT(rec(run.fmt,id)) > 0;
  // Armory Arm, Magical Android, Gaia Knight, X-Saber Urbellum. Levels 4–7, generic materials.
  const picks = run.extraKit ? [] : [29071332,43385557,97204936,80108118];
  // Count physical copies, including a second material with the same name.
  const materials = [...run.deck.main,...run.side,...run.binder].map(id => rec(run.fmt,id)).filter(Boolean);
  if(['tengu','redu','hat'].includes(run.fmt)) for(const [lv,id] of [[2,10002346],[3,69610924],[4,84013237]])
    if(materials.filter(c=>+c.lv===lv).length>=2)picks.unshift(id);
  const glads = materials.filter(r => r.n.startsWith('Gladiator Beast '));
  if (glads.length >= 2 && glads.some(r => r.n === 'Gladiator Beast Bestiari')) picks.unshift(48156348);
  if (glads.length >= 3 && glads.some(r => r.n === 'Gladiator Beast Laquari')) picks.push(27346636);
  if (monsters.some(r => r.tu && r.n.startsWith('Blackwing -'))) {
    picks.push(76913983,69031175);
    if (materials.filter(r => !r.tu && r.lv).length >= 2) picks.push(33236860);
  }
  const added = picks.filter(available).slice(0,Math.max(0,15-extra.length));
  if (!added.length) return false;
  extra.push(...added.map(String));
  if (run.extraKit) { run.extraKit.count += added.length; return true; }
  // An optional Level 2 Tuner for builds without one. No forced Main or Side changes.
  const tuner = !monsters.some(r => r.tu) && available(60410769);
  if (tuner) run.binder.push('60410769');
  run.extraKit = { count: added.length, tuner };
  return true;
}

// Additive run fields keep pre-upgrade saves playable. Count a best-of-three
// once. A paused duel uses its existing fx and never spends a second copy.
export const MATCHES = { peek: 1, head: 2, short: 1, lp: 3, mull: 3, magnet: 2 };
export const UPGRADES = {
  shop: ['Frequent Shopper', 'Save 15% on Card Shop purchases.', 'store'],
  lucky: ['Lucky Streak', 'Earn 20% more Arcade Coins.', 'coins'],
  collector: ['Collector', 'Each win offers one more card to pick from. You still take one.', 'deck'],
  specialist: ['Deck Specialist', 'Each win offers one extra Deck fit card. You still take one.', 'layers'],
  chance: ['Second Chance', 'Recover one life on elimination, once per run.', 'heart'],
  extra: ['Extra Credit', 'Get a matching Extra Deck card at each boss before the final.', 'star']
};
export const hasUpgrade = (run,k) => !!run.upgrades?.includes(k);
export const price = (run,n) => hasUpgrade(run,'shop') ? Math.round(n * .85) : n;
export const coinAward = (run,n) => hasUpgrade(run,'lucky') && n > 0 ? Math.round(n * 1.2) : n;
export const remaining = (run,k) => run.active?.[k] || (k === 'magnet' && run.magnet ? 1 : 0);
export function equip(run,keys) {
  const active = run.active ||= {};
  if (run.magnet && !active.magnet) active.magnet = 1;
  for (const k of new Set(keys)) {
    if (!POWERUPS[k] || active[k] || !(run.bag?.[k] > 0)) continue;
    if (!--run.bag[k]) delete run.bag[k];
    active[k] = MATCHES[k];
  }
  run.magnet = !!active.magnet;
  delete run.use;
  return Object.keys(active);
}
export function finishMatch(run,won) {
  if (run.magnet && !run.active?.magnet) (run.active ||= {}).magnet = 1;
  for (const k of Object.keys(run.active || {})) {
    if (k === 'magnet' && !won) continue;
    if (--run.active[k] <= 0) delete run.active[k];
  }
  run.magnet = !!run.active?.magnet;
}
