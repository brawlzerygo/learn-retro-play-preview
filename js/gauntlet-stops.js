/* Gauntlet stops (v1.96): every stop on the road between duels. Card Shop, Arcade and Trader,
   built from game-design's approved mock-ups (mockups/gauntlet/screens-b) and notes/sessions/game-design/specs/gauntlet-gameplay.md.

   Card Shop merge (game-design's spec section 5, 2026-12-13; Zack: "card shop should be one option where you can buy cards/packs at once",
   "we shouldnt limit players, they can trade/buy/swap etc however much they want if they have the currency"):
     'shop' is the Card Shop: shelf singles, a pack, remove a card, restock and Scout, all on one screen. The first Card Shop visit of a
       run gives one pack free. 'pack', 'cut' (old saves) and 'scout' open the same Card Shop.
     Cut a card is no longer a stop (Zack, 2026-12-13: "that should be able to be done at the card shop"): the shop's Remove a card does it.
     'trader' is its own stop: the first swap of a visit is free, every later one costs TRADE Credits, and his 3 offers change after each swap.
     'arcade' no longer ends with the Trader, and the player can roll again as often as Credits allow.
     Nothing is capped: the only limits are Credits and a legal deck (40 or more cards, copies within the banlist).

   Entry: initStops(env) once (js/game.js), then openStop(kind, run, done).
     kind  'shop' | 'pack' | 'arcade' | 'cut' | 'trader' | 'scout'.
     The stop draws over the stage (its own layer, #s-gstop, above the Gauntlet screen) and calls done(run, finished) when the player leaves.
     When kind is the road's current stop (here(run).s), leaving it calls next(run) before done (finished = true). The Map key leaves the
     same way (since 2026-12-15). Any other kind is a visit on its own and never moves the road.
   env: { R (js/gauntlet-run.js), FM, rec(f, id), name(f, id), art(id), tiers(f), limit(f, rec), zoom(f, id), seeDeck(run),
          deckName(run), fmtName(f), sfx(k), mobile() }.

   True randomness (Zack, 2026-12-12): every random result goes through R.rollOnce(run, '<stop>:<stop index>:<what>', fn), which rolls with
   crypto at that moment and saves it, so a reload never rerolls. What the player has done at a stop (bought, opened, bet) is saved in
   run.pend under 'st:' keys the same way. */
import { person } from './road-cast.js?v=1277&b=1798868486';
import * as K from './kari.js?v=1277&b=1798868486';   // Kari's first-time line for Trade a card
const PACK_ART = { goat: 72989439, edison: 73580471, pc: 47297616, tengu: 15341821, redu: 81122844, hat: 85103922 };   // the picture on a format's pack
let E = null, RUN = null, KIND = '', ROADED = false, DONE = null, V = {}, CSS = false, AT = null;
export function initStops(env) { E = env; const sfx = E.sfx; E.sfx = k => ROAD && RUN?.rn ? ROAD.sound(k) : sfx(k); }
/* a Road to Nationals run draws its stops itself (js/road-stops.js); the rules, the rolls and what is saved stay here */
let ROAD = null; export function roadStops(o) { ROAD = o; }
export const stopApi = { get run() { return RUN; }, get v() { return V; }, get kind() { return KIND; }, at: () => SI(), do(a) {   // the same as pressing the live screen's own button
    const b = { dataset: { a }, disabled: false, isConnected: true, classList: { contains: c => c === 'ar-pu' }, contains: () => false, matches: () => false }; onClick({ target: { isConnected: true, closest: s => s === '[data-a]' ? b : null } }); },
  seen: o => scoutSeen(o), pull: (r, used) => pull(r, used), opp: s => oppAt(nextIdx(), s), sorted: () => sortDeck(RUN.deck.main), rar: id => rarOf(id), rarName: k => RAR[k]?.[0] || 'Power card', shelf: () => shelf(), shop: () => shopSt(), prices: () => shopPrices(), free: () => freeNow(), sideRoom: () => sideRoom(), trCost: c => trCost(c), trade: () => traderOffer(), pack: () => packCards(), packIn: () => packSt().in, packFree: () => !!shopSt().freeOpen,
  offer: () => arcadeOffer(), power: () => powerOffer(), prizes: () => prizes(), lasts: k => duration(k), arc: () => A(), cur: g => cur(g), was: g => RUN.pend[ak(g, A()[g] - 1)] || null, coins: () => COINS(), paid: n => boosted(n), half: n => HALF(n), stakes: () => stakeable(), wiz: r => wizOffer(r), wizSkip: () => WIZ_SKIP(), wizCoins: () => WIZ_COINS(), slot: i => wheelOrder.indexOf(i), good: i => !!SL[i][1], curse: k => curseSay(k), rest: () => restSt(), art: k => AART(k), fx: el => packFx(el), next: () => runSub() };

/* Lucide icons (ISC; the notice is in index.html) */
const P = { x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',   /* Lucide x */
  check: '<path d="M20 6 9 17l-5-5"/>', lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.830 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
  swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4M7 17l-3 3M3 19l2 2"/>',
  deck: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  dice: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M16 16h.01"/><path d="M12 12h.01"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  cut: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  pack: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  leave: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  skull: '<path d=\"m12.5 17-.5-1-.5 1h1z\"/><path d=\"M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z\"/><circle cx=\"15\" cy=\"12\" r=\"1\"/><circle cx=\"9\" cy=\"12\" r=\"1\"/>',
  timer: '<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/>',
  layers: '<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>',
  undo: '<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>',
  magnet: '<path d=\"m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15\"/><path d=\"m5 8 4 4\"/><path d=\"m12 15 4 4\"/>',
  crown: '<path d=\"M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z\"/><path d=\"M5 21h14\"/>',
  again: '<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>',
  info: '<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>',
  back: '<path d=\"m15 18-6-6 6-6\"/>',
  chev: '<path d="m9 18 6-6-6-6"/>', heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'
};
const I = (k, c = '') => `<svg class="gi ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg>`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- data helpers ---------- */
const RAR = { C: ['Common', 'c'], R: ['Rare', 'r'], SR: ['Super Rare', 's'], UR: ['Ultra Rare', 'u'] }, RORD = ['C', 'R', 'SR', 'UR'];
const F = () => RUN.fmt, PH = () => !!E.mobile(), R = () => E.R;
const rc = id => E.rec(F(), id), nm = id => E.name(F(), id) || '?', IMG = id => E.art(id), ART = id => `assets/art/${id}.webp`;
const T = () => E.tiers(F()), rarOf = id => T().tier.get(String(id)) || 'C';
const rar = k => `<span class="sb-rar ${RAR[k][1]}">${RAR[k][0]}</span>`;
const kind = id => { const r = rc(id), k = r && r.k; return k === 'spell' ? 1 : k === 'trap' ? 2 : 0; };
/* a deck as it is shown: Monsters, Spells, Traps, each in the deck's own order with copies side by side */
const sortDeck = ids => { const at = new Map(); ids.forEach((id, i) => { if (!at.has(String(id))) at.set(String(id), i); }); return ids.slice().sort((a, b) => kind(a) - kind(b) || at.get(String(a)) - at.get(String(b))); };
const owned = id => [...RUN.deck.main, ...RUN.side, ...(RUN.binder || [])].filter(x => String(x) === String(id)).length;
/* no Rituals from the stops (Zack, 2026-12-13: "there should not be any rituals in the deck builds"); Relinquished comes only through the draft of a theme whose decks run it */
const ritOk = r => !(r.k === 'ritual' || r.sub === 'Ritual');
const canOwn = id => { const r = rc(id); return !!r && ritOk(r) && owned(id) < E.limit(F(), r); };
const sideRoom = () => R().SIDE_MAX - RUN.side.length;
const st = (k, def) => { const key = 'st:' + k; if (!(key in RUN.pend)) RUN.pend[key] = def; return RUN.pend[key]; };
const keep = () => R().save(RUN);
const SI = () => AT != null ? AT : RUN.stop;   // a revisit (back into a stop already left) keeps that stop's own saved state                                     // the stop index the saved keys carry
const STG = ['Locals', 'Regionals', 'Nationals'], LVN = ['beginner', 'intermediate', 'advanced'], cap = s => s[0].toUpperCase() + s.slice(1);
const duelAt = i => R().way(RUN).slice(0, i + 1).filter(r => r.d != null).length, DUELS = () => R().way(RUN).filter(r => r.d != null).length;
const nextIdx = test => { for (let i = RUN.stop; i < R().way(RUN).length; i++) if (R().way(RUN)[i].d != null && (!test || test(R().way(RUN)[i]))) return i; return -1; };
function oppAt(i, side) {   // the duelist at road index i: cast entry, their deck in this format, the level they play at
  if (i < 0) return null; const rd = R().way(RUN)[i], c = RUN.rn ? person(RUN, i, side) : (self.GAUNTLET_CAST || [])[rd.d]; if (!c) return null;
  const dn = c.deck[F()], sv = RUN.pend && RUN.pend['opp:' + i + (RUN.rn && rd.d === -1 ? '.' + (side ?? 0) : '')], d = sv || E.FM[F()].decks.find(x => x.name === dn), li = Math.max(0, LVN.indexOf(RUN.level)), lv = LVN[rd.boss ? li : Math.max(0, li - 1)];
  const main = d ? d.main.map(String) : [], ace = rc(c.ace) ? String(c.ace) : (main.filter(id => kind(id) === 0).sort((a, b) => main.filter(x => x === b).length - main.filter(x => x === a).length)[0] || main[0]);
  return { i, n: duelAt(i), name: c.name, first: (w => w[0] === 'Dr.' ? w.slice(0, 2).join(' ') : /^(Old|Big|Lil|Little|Young|Mr\.|Ms\.|Mrs\.)$/.test(w[0]) && w.length > 1 ? w[w.length - 1] : w[0])(c.name.split(' ')), title: c.title, quote: c.quote, deck: dn, main, level: cap(lv), ace, boss: !!rd.boss };
}
/* a random card of a rating the run can still take: this rating first, then the nearest ones */
function pull(r, used, test) { const pw = new Set(powerList()); const t = T().main, at = RORD.indexOf(r), order = [at, at - 1, at + 1, at - 2, at + 2, at - 3, at + 3].filter(x => x >= 0 && x < 4);
  for (const o of order) { const c = t[RORD[o]].filter(id => !used.has(String(id)) && !pw.has(String(id)) && canOwn(id) && (!test || test(id)))   /* Power cards are Arcade-only (the engines' lists) */; if (c.length) { const id = String(R().pick(c)); used.add(id); return { id, r: RORD[o] }; } }
  return null; }

/* One card on the Pack Shop shelf answers the next boss. The answers are written per boss deck, from the cards' own text; a card the format's
   pool doesn't have (or the run can't take another copy of) is skipped, and with none left the shelf is 4 plain cards. */
const COUNTERS = {
  goat: {
    'Old Man Tetsu': [['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]],
    'Mirai Kurogane': [['Kycoo the Ghost Destroyer', 'Face-up Kycoo stops her banishing cards from the Graveyard, and her Chaos monsters need that.']],
    'Dr. Yoru Shinsei': [['Nobleman of Crossout', 'Nobleman of Crossout destroys a face-down monster and removes it from play, and his deck leans on Flip monsters.']] },
  edison: {
    'Old Man Tetsu': [['Royal Oppression', 'Royal Oppression lets you pay 800 Life Points to negate a Special Summon, and his Gladiator Beasts swap in by Special Summon.']],
    'Mirai Kurogane': [['Shadow-Imprisoning Mirror', 'Shadow-Imprisoning Mirror negates DARK monster effects that activate on the field or in the Graveyard, and every Blackwing is DARK.']],
    'Dr. Yoru Shinsei': [['Kycoo the Ghost Destroyer', 'Face-up Kycoo stops him banishing cards from the Graveyard, which shuts off Destiny HERO - Malicious.']] },
  pc: {
    'Old Man Tetsu': [['Pulling the Rug', 'Pulling the Rug negates an effect that activates when a monster is Normal Summoned, and that is every Monarch.'], ['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]],
    'Mirai Kurogane': [['Skill Drain', "Skill Drain negates the effects of face-up monsters, and that includes Destiny HERO - Diamond Dude's."]],
    'Dr. Yoru Shinsei': [['Pulling the Rug', 'Pulling the Rug negates an effect that activates when a monster is Normal Summoned, and that is every Monarch.'], ['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]] }
};
const byName = n => { const r = E.FM[F()].cards.find(c => c.n === n); return r ? String(r.id) : null; };
function counterFor(boss) { if (!boss) return null; for (const [n, tip] of (COUNTERS[F()] || {})[boss.name] || []) { const id = byName(n); if (id && canOwn(id)) return { id, tip }; } return null; }

/* ---------- frame (screens-b: the web header and run panel, the phone top bar, strip and button area) ---------- */
const key = (label, icon, cls = '', a = '', dis = false) => `<button class="k ${cls}${dis ? ' dis' : ''}"${a ? ` data-a="${a}"` : ''}${dis ? ' disabled' : ''}>${icon ? I(icon) : ''}${label}</button>`;
const cd = (id, cls = '', extra = '', attr = '') => `<div class="sb-cd ${cls}" style="background-image:url(${IMG(id)})" ${attr || `data-z="${id}"`}>${extra}</div>`;
const silh = (cls = '', face = '') => face ? `<div class="sb-silh face ${cls}" style="background-image:url(${face})"></div>` : `<div class="sb-silh ${cls}">${I('user')}</div>`;
/* faces (visual-design, OK'd by Zack): the duelists' from assets/gauntlet-faces, the Trader's and the Scout's with their stop pictures */
const FACE = n => `assets/gauntlet-faces/${String(n).toLowerCase().replace(/[^a-z]+/g, '-')}.png`, SFACE = n => `assets/gauntlet-art/stops/face-${n}.png`;
/* the stop's picture: web tops the right column, phones open the scroll with it; the Trader and the Scout wear their faces on it */
const STOPS = { shop: ['pack-shop', 'Card Shop'], scout: ['scout', 'Scout', 'scout'], camp: ['scout', 'Between duels', 'scout'], arcade: ['arcade', 'Arcade'], trader: ['trader', 'Trade a card', 'trader'], pack: ['free-pack', 'Free pack'], cut: ['cut-a-card', 'Cut a card'] };
/* the inside of each stop (visual-design, Zack picked option 2 on 2026-12-13: "yeah i like 2"): the room as a dark backdrop and in the picture slot */
const INSIDE = { shop: 'card-shop', pack: 'card-shop', scout: 'card-shop', trader: 'trader', arcade: 'arcade' };
const banner = k => { const b = STOPS[k]; if (!b) return ''; const inn = k !== 'scout' && INSIDE[k]; return `<div class="sb-banner${inn ? ' inside' : ''}" style="background-image:url(${inn ? `assets/gauntlet-art/interiors/in-${inn}-banner.webp` : `assets/gauntlet-art/stops/stop-${b[0]}.png`})">${b[2] ? `<div class="sb-bface" style="background-image:url(${SFACE(b[2])})"></div>` : ''}<span class="sb-bn">${b[1]}</span></div>`; };
const tk = (n, cls = '') => `<span class="sb-tk ${cls}">${I('wallet')}<b>${n}</b></span>`;
const runSub = () => { const i = nextIdx(); if (i < 0) return 'The last stop'; return KIND === 'shop' ? `Before duel ${duelAt(i)}` : `Duel ${duelAt(i)} of ${DUELS()} next`; };
const stageName = () => STG[(R().way(RUN)[Math.min(RUN.stop, R().way(RUN).length - 1)] || {}).stage || 0];
const sideMini = (ids, big = false, fresh = -1) => `<div class="sb-sidepile${big ? ' big' : ''}"><div class="sb-sph">${big ? '<b>Side Deck</b>' : '<span class="gs-cap">Side Deck</span>'}<b>${ids.length} / ${R().SIDE_MAX}</b></div><div class="sb-spr">${ids.map((id, i) => `<i class="${i === fresh ? 'new' : ''}" style="background-image:url(${IMG(id)})" data-z="${id}"></i>`).join('')}${big ? '' : Array.from({ length: Math.max(0, 5 - ids.length) }, () => '<i class="e"></i>').join('')}</div></div>`;
const runPanel = () => `<div class="gstat sb-run">
    <div class="gs-top"><div><div class="gs-cap">Your run</div><div class="sb-stage"><b>${stageName()}</b><span>${runSub()}</span></div></div><div class="gs-pts">${I('wallet')}<b>${RUN.tickets}</b><span>Credits</span></div></div>
    <div class="gs-deck"><div class="gs-dn"><span class="gs-cap">Your deck · ${RUN.deck.main.length} cards</span><b>${esc(E.deckName(RUN))}</b></div><button class="k sm" data-a="deck">${I('deck')}See deck</button></div>
    ${sideMini(RUN.side)}</div>`;
const strip = () => KIND === 'arcade' ? `<div class="gstrip r6strip ar-strip"><div class="gsm"><b>${runSub()}</b><span>${stageName()}</span></div>${bal()}</div>` : `<div class="gstrip r6strip"><div class="gsm"><b>${runSub()}</b><span>${stageName()}</span></div><div class="gsp">${I('wallet')}<b>${RUN.tickets}</b></div><button class="gsd" data-a="deck" aria-label="See your deck">${I('deck')}<b>${RUN.deck.main.length}</b></button></div>`;
const bg = () => !OWN() && INSIDE[KIND] ? '<div class="menubg bc"></div>' : `<div class="gsMap"><i style="background-image:url(assets/gauntlet-art/menus/stage${(R().way(RUN)[RUN.stop]?.stage || 0) + 1}-${PH() ? 'phone' : 'web'}.png?v=1277&b=1798868486)"></i></div>`;   // the Card Shop, Trader and Arcade show their own room (css data-inside); any other stop lies over the city map, as every Gauntlet screen does (Zack, 2026-12-23)
const head = () => self.lrBar({ title: 'Gauntlet', back: 'data-a="map"', cls: 'sbhd' });   // the game's own top bar (Zack, 2026-12-23)

/* ================= screens: each returns { title, crumb, main, side, go } ================= */
const SCR = {};

/* ---- Card Shop ---- */
const shopSt = () => st(`shop:${SI()}`, { n: 0, bought: [], last: null });
/* the run's free pack: at the first Card Shop the player visits (the old Free pack stop), once */
const freeSt = () => st('freepack', { at: null, used: false }), freeNow = () => { const f = freeSt(); return f.at === SI() && !f.used; };
const scoutSeen = o => !!o && st(`scout:${o.i}`, { seen: false }).seen;
function shelf() { const s = shopSt();
  return R().rollOnce(RUN, `shop:${SI()}:shelf:${s.n}`, () => { const used = new Set(), boss = oppAt(nextIdx(r => r.boss)), c = counterFor(boss), out = [], rs = R().shuffle(RUN.rn ? [...RORD, ...RORD] : RORD);   // the Road to Nationals sells 8 cards, two of each rarity (Zack, 2026-12-28)
   
    if (c) { used.add(c.id); const r = rarOf(c.id); out.push({ id: c.id, r, counter: boss.name, tip: c.tip }); const at = rs.indexOf(r); if (at >= 0) rs.splice(at, 1); else rs.pop(); }
    for (const r of rs) { const p = pull(r, used); if (p) out.push(p); }
    return out.sort((a, b) => RORD.indexOf(a.r) - RORD.indexOf(b.r)); }); }
const price = (p, a, bought) => bought ? `<div class="sb-pk done">${I('check')}Bought</div>` : p > RUN.tickets
  ? `<div class="sb-pkw"><div class="sb-pk off">${I('lock')}<b>${p}</b></div><small>Need ${p - RUN.tickets} more</small></div>`
  : `<div class="sb-pkw"><button class="sb-pk" data-a="${a}">${I('wallet')}<b>${p}</b></button></div>`;
const shopPrices = () => Object.fromEntries(Object.entries(R().PRICES).map(([k,n])=>[k,R().price(RUN,n)]));
const boosted = n => R().coinAward(RUN,n);
SCR.shop = () => { const s = shopSt(), sh = shelf(), PR = shopPrices(), boss = oppAt(nextIdx(r => r.boss)), ctr = sh.find(x => x.counter), toastOn = s.last != null && RUN.deck.main.length > R().MAIN;
  const slot = (x, i) => { const bought = s.bought.includes(i);
    return `<div class="sb-slot${bought ? ' bought' : ''}${x.counter ? ' ctr' : ''}">
      ${x.counter ? `<div class="sb-ctr">${I('target')}Counters ${esc(x.counter)}</div>` : ''}
      ${cd(x.id, '', bought ? `<div class="sb-stamp">${I('check')}Bought</div>` : '')}
      <div class="sb-si"><b>${esc(nm(x.id))}</b>${rar(x.r)}</div>${V.arm === i && !bought && PR[x.r] <= RUN.tickets ? `<div class="sb-pkw"><button class="sb-pk arm" data-a="buy:${i}">${I('wallet')}<b>Buy?</b></button><small>Tap again</small></div>` : price(PR[x.r], 'buy:' + i, bought)}</div>`; };
  const free = freeNow(), opp = oppAt(nextIdx()), seen = scoutSeen(opp);
  const SERV = [free ? { ic: 'gift', n: 'Free pack', d: 'Your first Card Shop this run', p: 0, a: 'buypack', free: 1 } : { ic: 'pack', n: 'Buy a pack', d: `5 cards from ${E.fmtName(F())} Core`, p: PR.pack, a: 'buypack' },
    { ic: 'trash', n: 'Remove a card', d: RUN.deck.main.length > R().MAIN ? 'Cut one, no swap' : `Your deck is at ${R().MAIN}`, p: PR.remove, a: 'remove', off: RUN.deck.main.length <= R().MAIN },
    { ic: 'swap', n: 'Trade a card', d: `Take 1 of 3, give 1 back · from ${trCost()}`, p: trCost(), a: 'trade' },   // the Trader lives in the Card Shop now (Zack, 2026-12-13: "trading should be at the card shop for tickets")
    { ic: 'refresh', n: 'Restock the shelf', d: '4 new cards', p: PR.restock, a: 'restock' }];
  if (opp) SERV.push(seen ? { ic: 'eye', n: 'Scout', d: `${opp.first}'s deck, scouted`, p: 0, a: 'scoutsee', see: 1 } : { ic: 'eye', n: 'Scout', d: `See ${opp.first}'s full deck`, p: PR.scout, a: 'scout' });
  if (RUN.mode === 'casual' && RUN.lives < 3) SERV.push({ ic: 'heart', n: 'Second chance', d: 'One life back', p: PR.secondChance, a: 'life' });   // Casual only (spec section 5); shown once a life is lost
  const serv = v => `<div class="sb-serv${!v.free && !v.see && (v.p > RUN.tickets || v.off) ? ' dim' : ''}"><span class="sb-sic">${I(v.ic)}</span><div class="sb-svt"><b>${v.n}</b><small>${v.d}</small></div>${v.free ? `<div class="sb-pkw"><button class="sb-pk free" data-a="${v.a}">${I('gift')}<b>Free</b></button></div>` : v.see ? `<div class="sb-pkw"><button class="sb-pk see" data-a="${v.a}">${I('eye')}<b>See</b></button></div>` : v.off ? `<div class="sb-pkw"><div class="sb-pk off">${I('lock')}<b>${v.p}</b></div></div>` : price(v.p, v.a)}</div>`;
  const toast = toastOn ? `<div class="sb-toast">${I('check')}<div><b>Added ${esc(nm(s.last))}.</b><span>Choose a card to cut next.</span></div>${PH() ? '' : key('Choose a card to cut', 'cut', 'o', 'cutnext')}</div>` : '';
  const top = `<div class="sb-ph"><span class="sb-pic">${I('store')}</span><div><b>Card Shop</b><span>${esc(R().STAGES[(R().way(RUN)[SI()] || {}).stage || 0])} · buy as much as your Credits allow</span></div></div>`;
  return { title: 'Card Shop', crumb: 'CARD SHOP', cls: toastOn ? 'sbs-shop2' : '',
    main: `${top}${toast}<div class="gs-cap sb-cap">On the shelf</div><div class="sb-shelf">${sh.map(slot).join('')}</div>
      <div class="gs-cap sb-cap">Services</div><div class="sb-servs n${SERV.length}">${SERV.map(serv).join('')}</div>
      ${PH() ? '' : `<div class="sb-foot"><span>Credits you don't spend carry to the next shop.</span>${key('Leave the shop', 'leave', '', 'leave')}</div>`}`,
    side: runPanel() + (boss ? `<div class="gnext sb-boss"><div class="gs-cap">Next boss · duel ${boss.n}</div><div class="sb-bossr">${silh('boss', FACE(boss.name))}<div><b>${esc(boss.name)}</b><small>${esc(boss.title)}</small><span>${boss.level}</span></div></div>
      ${ctr ? `<div class="sb-tip">${I('target')}<p>${esc(ctr.tip)}</p></div>` : ''}</div>` : ''),
    go: toastOn ? `<div class="sb-two">${key('Skip', '', '', 'cutskip')}${key('Choose a card to cut', 'cut', 'o', 'cutnext')}</div>` : key('Leave the shop', 'leave', '', 'leave') };
};

/* ---- Your own deck's stop (Zack, 2026-12-15, spec gauntlet-scaling.md 5b: "half is good, these options are fine"): no cards come in, so the
   Card Shop side of each fork becomes this: Side Deck swaps (your own 15), Scout the next list, Rest (one life back, once per stage). ---- */
const OWN = () => RUN && RUN.start === 'own';
const restSt = () => st(`rest:${(R().way(RUN)[SI()] || {}).stage || 0}`, { used: false });
SCR.camp = () => { const PR = shopPrices(), opp = oppAt(nextIdx()), seen = scoutSeen(opp), rs = restSt(), max = RUN.mode === 'hardcore' ? 1 : 3;
  const ROWS = [{ ic: 'swap', n: 'Side Deck', d: RUN.side.length ? `Swap cards with your ${RUN.side.length}-card Side Deck` : 'Your deck has no Side Deck', p: 0, a: 'sidedeck', see: 1, off: !RUN.side.length }];
  if (opp) ROWS.push(seen ? { ic: 'eye', n: 'Scout', d: `${opp.first}'s deck, scouted`, p: 0, a: 'scoutsee', see: 1 } : { ic: 'eye', n: 'Scout', d: `See ${opp.first}'s full deck`, p: PR.scout, a: 'scout' });
  ROWS.push({ ic: 'heart', n: 'Rest', d: rs.used ? 'Used this stage' : RUN.lives >= max ? 'Your lives are full' : 'Get one lost life back, once per stage', p: 0, a: 'rest', see: 1, off: rs.used || RUN.lives >= max });
  const row = v => `<div class="sb-serv${v.off ? ' dim' : ''}"><span class="sb-sic">${I(v.ic)}</span><div class="sb-svt"><b>${v.n}</b><small>${v.d}</small></div>${v.off ? `<div class="sb-pkw"><div class="sb-pk off">${I('lock')}</div></div>` : v.see ? `<div class="sb-pkw"><button class="sb-pk see" data-a="${v.a}">${I(v.ic)}<b>${v.a === 'rest' ? 'Rest' : v.a === 'sidedeck' ? 'Open' : 'See'}</b></button></div>` : price(v.p, v.a)}</div>`;
  const top = `<div class="sb-ph"><span class="sb-pic">${I('swap')}</span><div><b>Between duels</b><span>${esc(R().STAGES[(R().way(RUN)[SI()] || {}).stage || 0])} · your own deck: no new cards this run</span></div></div>`;
  return { title: 'Between duels', crumb: 'YOUR OWN DECK', main: `${top}<div class="gs-cap sb-cap">Before the next duel</div><div class="sb-servs n${ROWS.length}">${ROWS.map(row).join('')}</div>
      ${PH() ? '' : `<div class="sb-foot"><span>Credits stay in this run: spend them here or in the Arcade.</span>${key('Move on', 'leave', '', 'leave')}</div>`}`,
    side: runPanel(), go: key('Move on', 'leave', '', 'leave') }; };
/* ---- Scout (a Card Shop item: the shop's Scout row pays and opens this; Back returns to the shelf) ---- */
SCR.scout = () => { const o = oppAt(nextIdx()), seen = st(`scout:${o ? o.i : 0}`, { seen: false }), PR = shopPrices();
  if (!o) return { title: 'Scout', crumb: 'CARD SHOP', main: `<div class="sb-ph"><span class="sb-pic">${I('eye')}</span><div><b>Scout</b><span>No duel is left to scout.</span></div></div>`, side: runPanel(), go: key('Back to the shop', 'store', '', 'cutback') };
  if (seen.seen) { const grp = (k, t) => { const ids = sortDeck(o.main.filter(i => kind(i) === k)); return ids.length ? `<div class="sb-grp"><div class="sb-gh"><b>${t}</b><span>${ids.length}</span></div><div class="sb-grid g${k}">${ids.map(i => cd(i)).join('')}</div></div>` : ''; };
    const cnt = {}; o.main.forEach(i => cnt[i] = (cnt[i] || 0) + 1); const mx = Math.max(...Object.values(cnt)), most = Object.keys(cnt).filter(i => cnt[i] === mx).slice(0, 4);
    return { title: `${o.first}'s deck`, crumb: 'CARD SHOP',
      main: `<div class="sb-dh">${silh('sm', FACE(o.name))}<div><b>${esc(o.name)}'s deck</b><span>${o.main.length} cards · scouted for ${PR.scout} Credits</span></div>${PH() ? '' : key('Back to the shop', 'store', 'o', 'cutback')}</div>
        ${grp(0, 'Monsters')}${grp(1, 'Spells')}${grp(2, 'Traps')}
        ${mx > 1 ? `<div class="sb-grp sb-watch"><div class="sb-gh"><b>Most copies</b><span>${mx} each</span></div><div class="sb-wl">${most.map(i => `<div class="sb-w">${cd(i)}<b>${esc(nm(i))}</b><span>x${mx}</span></div>`).join('')}</div></div>` : ''}`,
      side: runPanel(), go: key('Back to the shop', 'store', 'o', 'cutback') }; }
  const poor = RUN.tickets < PR.scout, buy = key(`Scout for ${PR.scout}`, 'eye', 'o', 'scout', poor);
  return { title: 'Scout', crumb: 'CARD SHOP',
    main: `<div class="sb-scout"><div class="sb-opp big">${silh('', FACE(o.name))}<div class="sb-oppt"><div class="gs-cap">Next duel · ${o.n} of ${DUELS()}</div><b>${esc(o.name)}</b><small>${esc(o.title)}</small>
        <div class="sb-chips"><span>${o.level}</span></div><q>${esc(o.quote)}</q></div>
        <div class="sb-ace"><span class="gs-cap">Ace</span>${cd(o.ace)}<b class="sb-acen">${esc(nm(o.ace))}</b></div></div>
      <div class="sb-offer"><span class="sb-oic">${I('eye')}</span><b>See ${esc(o.name)}'s deck</b><p>All ${o.main.length} cards, before the duel. Plan your Side Deck swaps around it.</p>
        <div class="sb-price">${tk(PR.scout, 'big')}<span>Credits</span></div>${poor ? `<p class="sb-need">You need ${PR.scout - RUN.tickets} more Credits.</p>` : ''}
        ${PH() ? '' : `<div class="sb-acts">${buy}${key('Back', '', '', 'cutback')}</div>`}</div></div>
      ${PH() ? '' : `<div class="sb-hid"><div class="gs-cap">${esc(o.first)}'s deck · ${o.main.length} cards, hidden until you scout</div><div class="sb-backs">${Array.from({ length: o.main.length }, () => '<i></i>').join('')}</div></div>`}`,
    side: runPanel(), go: `<div class="sb-two">${key('Back', '', '', 'cutback')}${buy}</div>` };
};

/* ---- Arcade (Graceful Dice): bet 25, 50 or 100. 1-2 lose the bet, 3-4 double it, 5 a Super Rare pick (the bet comes back), 6 triple.
   As many rolls as Credits allow: each roll is its own round (a.n), with its own saved die and pick ---- */
/* ---- Arcade (revamp, v1.96; spec section 5 "Arcade revamp", Zack 2026-12-13: "Approve, build it"; mock-up play/mockups/arcade/) ----
   The Arcade opens on "Pick a machine": Graceful Dice, Nightmare Wheel, Time Wizard and the Prize Counter, each on its own screen (V.g).
   Games cost Credits and pay Arcade Coins (run.coins), which only the Prize Counter takes. Every result is rolled once and saved before it
   shows (R().rollOnce), so a reload never rerolls; the streak guard (R().guard) stops 5 losses or 5 wins in a row. */
const BETS = [25, 50, 100],   /* back to the first prices (Zack, 2026-12-13: "we should prob go back to the old prices") */ pips = n => ({ 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n]);
const dieH = (n, cls = '') => `<div class="sb-die ${cls}">${Array.from({ length: 9 }, (_, i) => `<i class="${pips(n).includes(i + 1) ? 'on' : ''}"></i>`).join('')}</div>`;
const A = () => st(`arc:${SI()}`, { dice: 0, wheel: 0, wiz: 0, pk: null, stake: null, bought: [] });
const ak = (g, n = A()[g]) => `arc:${SI()}:${g}:${n}`;           // the saved result of game g's nth play at this stop
const cur = g => RUN.pend[ak(g)] || null;                         // the play on screen, if it has been made
const COINS = () => R().coins(RUN);
const CO = n => `<span class="ar-co">${I('coins')}${n}</span>`;
const WIZ = 25, SPIN = 40, WIZ_COINS = () => boosted(30);   // a win also hands the Credits back (2026-12-13)
/* outcome with the streak guard: good is true for a win */
const fate = (goods, bads) => { const g = R().guard(RUN); return g === 'win' ? R().pick(goods) : g === 'lose' ? R().pick(bads) : R().pick([...goods, ...bads]); };
const curseKey = () => R().pick(Object.keys(R().CURSES).filter(k => k !== 'theypeek'));   // theypeek is the retired Peek curse, never rolled again
const curseSay = k => { const o = esc(oppNext()), O = o[0].toUpperCase() + o.slice(1); return { opplp: `${O} starts your next duel with 1000 extra Life Points.`, opp6: `${O} opens your next duel with 6 cards.`, me4: 'You open your next duel with 4 cards.', theydisc: `Some time in your next duel, ${o} makes you discard a random card.`, theypeek: `Some time in your next duel, ${o} makes you discard a random card.` }[k]; };
const oppNext = () => { const i = nextIdx(), o = oppAt(i); return o && !(RUN.rn && R().way(RUN)[i].d === -1 && !RUN.lock?.[i]) ? o.first : RUN.rn ? 'your opponent' : 'Your opponent'; };

/* the machines (cover art: each host's card art; the Prize Counter fans its three Power cards) */
const MACH = [['dice', 'Graceful Dice', '#e8501a', 'dice', 'Bet Credits and roll. Half the faces lose.', () => `${I('wallet')}${BETS[0]} to ${BETS[BETS.length - 1]}`],
  ['wheel', 'Nightmare Wheel', '#6b3fc4', 'wheel', 'Spin for Coins and power-ups. Or curses.', () => `${I('wallet')}${SPIN} a spin`],
  ['wiz', 'Time Wizard', '#2b6fb5', 'wiz', "Bet a card. Heads it grows up, tails it's dust.", () => `${I('wallet')}${WIZ} a flip`],
  ['prize', 'Prize Counter', '#c99a00', '', 'Power cards and power-ups for Arcade Coins.', () => `${I('coins')}Coins only`]];
const GIC = { dice: 'dice', wheel: 'skull', wiz: 'timer', prize: 'gift' };
const AART = k => `assets/gauntlet-art/arcade/${k}.webp`;

/* the per-format Power card list (spec: lists from goat-engine, edison-engine, perfect-circle-engine; self.GAUNTLET_POWER[fmt] replaces this
   starting list when it lands). Names a format doesn't have are skipped. */
const POWER_START = ['Mirror Force', 'Snatch Steal', 'Brain Control', 'Change of Heart', 'Monster Reborn', 'Heavy Storm', 'Graceful Charity', 'Pot of Greed',
  'Raigeki', 'Dark Hole', 'Painful Choice', "Harpie's Feather Duster", 'Delinquent Duo', 'Torrential Tribute', 'Imperial Order', 'Ring of Destruction', 'Call of the Haunted', 'Premature Burial'];
const powerList = () => ((self.GAUNTLET_POWER || {})[F()] || POWER_START).map(x => x && typeof x === 'object' ? String(x.id) : byName(x)).filter(id => id && rc(id));   // engines' lists are [{ id, name, why }]
/* the Prize Counter's 4 slots (Zack, 2026-12-13: "1 monster, 1 spell, 1 trap every time... the 4th one can be any one of monster, spell, trap. But again... these are all strong cards"):
   one of each kind from the format's Power list, then one more of any kind, rolled per Arcade. A kind the list doesn't have yet falls back to the format's top-rated cards of that kind. */
const PKIND = id => { const k = (rc(id) || {}).k; return k === 'spell' ? 'S' : k === 'trap' ? 'T' : 'M'; };
const PSHUF = 60;   // the one reshuffle per Arcade, in Coins (Zack: "a one-time shuffle on Arcade, where you can spend your Arcade coins")
function rollPower() { const L = R().shuffle(powerList()), used = new Set(), out = [];
  const take = test => { const id = L.find(x => !used.has(x) && test(x)); if (id) { used.add(id); return id; } const p = pull('u', used, x => test(String(x))); return p ? p.id : null; };
  for (const k of ['M', 'S', 'T']) out.push(take(x => PKIND(x) === k));
  out.push(take(() => true));
  return out.filter(Boolean); }
const powerOffer = () => { const a = A(); return R().rollOnce(RUN, `arc:${SI()}:power${a.shuf ? ':2' : ''}`, () => { const o = rollPower(); if (a.shuf) { const old = R().rollOnce(RUN, `arc:${SI()}:power`, rollPower); (a.bought || []).forEach(i => { if (old[i]) o[i] = old[i]; }); } return o; }); };
function prizeShuffle() { const a = A(); if (a.shuf || !R().spendCoins(RUN, PSHUF)) return draw(); a.shuf = 1; keep(); E.sfx('place'); draw(); }
const PU = () => R().POWERUPS, CURSE = k => R().CURSES[k];
const prizes = () => OWN() ? PU() : {...PU(),core:{t:'Core Redraft',s:'Pick one group of five cards when you return to the map.',c:100}};
const duration = k => k==='core'?'After the Arcade':k==='magnet'?'2 wins':R().MATCHES[k]===1?'1 match':R().MATCHES[k]+' matches';
const PUIC = { core:'layers', peek: 'eye', head: 'layers', short: 'deck', lp: 'heart', mull: 'undo', magnet: 'magnet' };

/* ---------- shared pieces ---------- */
const bal = () => { const bt = V.lt != null && V.lt !== RUN.tickets, bc = V.lc != null && V.lc !== COINS(); V.lt = RUN.tickets; V.lc = COINS(); return `<div class="ar-bal"><div class="ar-chip${bt ? ' bump' : ''}">${I('wallet')}<b>${RUN.tickets}</b>${PH() ? '' : '<span>CREDITS</span>'}</div><div class="ar-chip co${bc ? ' bump' : ''}">${I('coins')}<b>${COINS()}</b>${PH() ? '' : '<span>ARCADE<br>COINS</span>'}</div></div>`; };
const gHead = g => { const m = MACH.find(x => x[0] === g); return `<div class="ar-gh">${key(PH() ? '' : 'Arcade', 'back', 'ar-bk', 'arc:lobby')}<h2>${I(GIC[g])} ${m[1]}</h2></div>`; };
const hostWeb = say => `<div class="ar-host"><div class="ar-hart" style="background-image:url(${AART('dice')})"></div><div class="ar-hn">Graceful Dice</div><div class="ar-hr">runs the Arcade</div><div class="ar-bub">${say}</div></div>`;
const hostPh = say => `<div class="ar-phost"><div class="ar-hart" style="background-image:url(${AART('dice')})"></div><div class="ar-bub">${say}</div></div>`;
const bagHtml = () => { const b = RUN.bag || {}, c = RUN.curses || [];
  const items = Object.keys(PU()).filter(k => b[k]).map(k => `<button class="ar-bi" data-a="uinfo:${k}">${I(PUIC[k])}${PU()[k].t}${b[k] > 1 ? ` x${b[k]}` : ''}</button>`)
    .concat(c.map(k => `<div class="ar-curse">${I('skull')}${CURSE(k).t}</div>`));
  return items.length ? items.join('') : '<span class="ar-none">Empty. Power-ups and curses show here.</span>'; };
const arcSide = () => `<div class="ar-run"><div class="ar-k">YOUR RUN</div><div class="ar-v">${stageName()} <span>${runSub()}</span></div>
  <div class="ar-ln"><span>${I('wallet')} Credits</span><b>${RUN.tickets}</b></div>
  <div class="ar-ln co"><span>${I('coins')} Arcade Coins</span><b>${COINS()}</b></div>
  <div class="ar-ln blk"><div class="ar-k">YOUR BAG</div><div class="ar-bag">${bagHtml()}</div></div></div>`;
/* a game screen: web is host | game | its rules, phones stack the host's line, the game and the rules */
const gameScr = (g, say, mid, info, foot, acts, go) => ({ title: 'Arcade', crumb: 'ARCADE', cls: 'arx',
  main: PH() ? `${gHead(g)}${hostPh(say)}${mid}${info}` : `<div class="ar-top">${gHead(g)}${bal()}</div><div class="ar-body">${hostWeb(say)}<div class="ar-mid">${mid}</div><div class="ar-info">${info}</div></div><div class="sb-foot"><span>${foot}</span><div class="sb-acts">${acts}${key('Leave the arcade', 'leave', '', 'leave')}</div></div>`,
  side: arcSide(), go: go || key('Back to the Arcade', 'back', '', 'arc:lobby') });

/* ---------- lobby ---------- */
const cabs = () => `<div class="ar-cabs">${MACH.filter(m => !(OWN() && m[0] === 'wiz')).map(([k, n, col, art, ln, cost]) => `<div class="ar-cab" data-a="arc:${k}">${k === 'wheel' ? '<div class="ar-badge">RISKY</div>' : ''}<div class="ar-mq" style="background:linear-gradient(${col},${col}cc)">${n}</div>
  <div class="ar-cv"${art ? ` style="background-image:url(${AART(art)})"` : ''}>${art ? '' : `<div class="ar-fan">${(OWN() ? [] : powerOffer()).map((id, i) => `<i style="background-image:url(${IMG(id)});transform:translateX(${(i - 1) * 44}%) rotate(${(i - 1) * 10}deg)"></i>`).join('')}</div>`}</div>
  ${PH() ? '' : `<div class="ar-ln2">${ln}</div>`}<div class="ar-ft"><span class="ar-cost${art ? '' : ' co'}">${cost()}</span>${PH() ? '' : `<span class="k o sm">${art ? 'Play' : 'Shop'}</span>`}</div></div>`).join('')}</div>`;
SCR.arcade = () => {
  const say = PH() ? 'Welcome! Bet Credits, win Coins, spend them at the Prize Counter.' : 'Welcome to my Arcade! Bet Credits, win Arcade Coins, spend them at the Prize Counter.';
  const how = `<div class="ar-how"><div>${I('wallet')}<b>Credits</b><span>from your duels</span></div>${I('chev')}<div>${I('dice')}<b>Play a machine</b><span>about a coin flip</span></div>${I('chev')}<div class="co">${I('coins')}<b>Arcade Coins</b><span>if you win</span></div>${I('chev')}<div>${I('gift')}<b>Prize Counter</b><span>Power cards and power-ups</span></div></div>`;
  return { title: 'Arcade', crumb: 'ARCADE', cls: 'arx',
    main: PH() ? `<div class="ar-lobby">${hostPh(say)}${cabs()}</div>` : `<div class="ar-top"><div class="ar-gh"><h2 class="big">Pick a machine</h2></div>${bal()}</div><div class="ar-body two">${hostWeb(say)}<div>${cabs()}${how}</div></div><div class="sb-foot"><span>No limits. Play as long as your Credits last. Lives are never on the line here.</span><div class="sb-acts">${key('Leave the arcade', 'leave', '', 'leave')}</div></div>`,
    side: arcSide(), go: key('Leave the arcade', 'leave', '', 'leave') };
};

/* ---------- Graceful Dice: 1 lose and a curse, 2-3 lose, 4 bet x1 in Coins, 5 x2, 6 x3 or a Ultra Rare pick ---------- */
/* a win hands the Credits back, and Coin prizes are half what they were (Zack, 2026-12-13: "keep tickets on a win, half the coins") */
const HALF = n => Math.round(n / 10) * 5;
const DROWS = [[[1], 'Lose + a curse', 'al', b => `−${b}`, 1], [[2, 3], 'Lose the bet', 'al', b => `−${b}`], [[4], 'Credits back + Coins', 'ac', b => CO(boosted(HALF(b)))], [[5], 'Credits back + more Coins', 'aw', b => CO(boosted(b))], [[6], 'Credits back + Coins or an Ultra Rare', 'aw', b => CO(boosted(HALF(3 * b)))]];
function diceRoll() { if (V.busy) return; const r0 = cur('dice'); if (r0 && r0.d === 6 && (!r0.six || (r0.six === 'pick' && !r0.took))) return draw();
  if (r0) A().dice++;
  const bet = V.bet; if (!bet || bet > RUN.tickets) { if (r0) A().dice--; return draw(); }
  const res = R().rollOnce(RUN, ak('dice'), () => { R().spend(RUN, bet); const d = fate([4, 5, 6], [1, 2, 3]), o = { d, bet, coins: 0, curse: null, six: null };
    if (d === 1) { o.curse = curseKey(); R().addCurse(RUN, o.curse); }
    if (d >= 4) { RUN.tickets += bet; o.back = bet; } if (d >= 4 && d <= 5) { o.coins = boosted(d === 4 ? HALF(bet) : bet); R().addCoins(RUN, o.coins); }
    // Own Deck runs cannot take new cards. Credit their only prize in the same saved roll.
    if (d === 6 && OWN()) { o.six = 'coins'; o.coins = boosted(HALF(3 * bet)); R().addCoins(RUN, o.coins); }
    R().streakAdd(RUN, d >= 4); return o; });
  keep(); animate('dice', res.d >= 4); }
function animate(g, won) { E.sfx(g === 'dice' ? 'dice' : 'click');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { E.sfx(won ? 'win' : 'lose'); V.fresh = g; return draw(); }
  V.busy = g; draw(); if (g === 'dice') tumble(); const my = V;
  const finish = () => {
    if (V !== my || my.finishSpin !== finish && g === 'wheel' || my.busy !== g) return;
    clearTimeout(timer); delete my.finishSpin; V.busy = null; if (RUN.rn) { const live = R().load(RUN.fmt); if (!live || live.over || live.gxId !== RUN.gxId) return; }   // the run ended while it was moving
    E.sfx(won ? 'win' : 'lose'); my.fresh = g; draw(); if (won) burst();
  };
  const timer = setTimeout(finish, g === 'dice' ? RUN.rn ? 1600 : 1750 : g === 'wheel' ? RUN.rn ? 5100 : 5300 : RUN.rn ? 1600 : 1500);
  if (g === 'wheel') my.finishSpin = finish; }
/* the die flips through faces while it rolls, and every win gets a burst (Zack, 2026-12-13: "Dice animation looks really bad", "need some animations for winning too") */
function tumble() { const t = setInterval(() => { const e = document.querySelector('#s-gstop .ar-dice.roll'); if (!e || V.busy !== 'dice') return clearInterval(t);
  const n = 1 + Math.floor(Math.random() * 6); [...e.children].forEach((x, i) => x.classList.toggle('on', pips(n).includes(i + 1))); }, 110); }
function burst() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const f = document.querySelector('#s-gstop .ar-felt'); if (!f) return;
  const b = document.createElement('div'); b.className = 'ar-burst';
  b.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--d:${70 + Math.round(Math.random() * 60)}px;--c:${['#ffd21f', '#ff7a3d', '#fff7e8', '#7fd99a'][i % 4]}"></i>`).join('') + '<b>WIN!</b>';
  f.appendChild(b); setTimeout(() => b.remove(), 1500); }
SCR.dice = () => { const r = V.busy ? null : cur('dice'), b = r ? r.bet : (V.bet || 50), d = r && r.d;
  if (!V.bet || V.bet > RUN.tickets) V.bet = [50, 25, 100].find(x => x <= RUN.tickets) || null;
  const hit = i => r && DROWS[i][0].includes(d), six = r && d === 6 && !r.six;
  const say = V.busy ? 'Here it goes...' : !r ? (V.bet ? 'Pick a bet, then roll. Half my faces lose.' : `You need ${BETS[0]} Credits to roll.`)
    : d === 1 ? `A 1. I keep the bet, and a curse: ${curseSay(r.curse)}` : d <= 3 ? `A ${d}. The house keeps your bet.`
    : d === 4 ? 'A 4! Your Credits back, plus some Coins.' : d === 5 ? 'A 5! Your Credits back, plus Coins to match.' : six && OWN() ? 'A 6! Take your Coins. Your own deck stays unchanged.' : six ? 'A 6! Your Credits back, plus Coins or an Ultra Rare pick. Your call.' : r.six === 'pick' ? 'A 6! Enjoy that Ultra Rare.' : 'A 6! Your Credits back, and a pile of Coins.';
  const resT = !r ? '' : d === 1 ? 'Rolled 1. Lost, and a curse.' : d <= 3 ? `Rolled ${d}. Bet lost.` : d === 4 ? 'Rolled 4. You win!' : d === 5 ? 'Rolled 5. Big win!' : 'Rolled 6. Jackpot roll!';
  const resS = !r ? '' : d === 1 ? `<span class="ar-pill bad">${I('skull')}Curse</span>${esc(CURSE(r.curse).t)}` : d <= 3 ? `<span class="ar-pill bad">−${r.bet}</span>Credits · now ${RUN.tickets}`
    : six ? (OWN() ? 'Claim your Coins below' : 'Pick your prize below') : r.six === 'pick' ? `<span class="ar-pill co">${I('sparkles')}Ultra Rare</span>${r.took ? (r.tookId != null ? `${esc(nm(r.tookId))} is in your deck` : 'in your deck') : 'pick 1 of 3'}` : `${r.back ? `<span class="ar-pill tb">${I('wallet')}+${r.back}</span>` : ''}<span class="ar-pill co">${I('coins')}+${r.coins}</span>Coins`;
  const face = r ? d : V.face || 5, die = dieH(face, `big ar-dice${r ? ' landed' : ''}${V.busy === 'dice' ? ' roll' : ''}`);
  const res = r ? `<div class="ar-res${d <= 3 ? ' bad' : ''}">${I(d <= 3 ? 'skull' : 'sparkles')}<div><b>${resT}</b><div class="ar-sub">${resS}</div></div></div>` : '';
  const poor = !V.bet, sixK = six ? (OWN() ? key(`Take ${boosted(HALF(3 * r.bet))} Coins`, 'coins', 'o', 'six:coins') : `<div class="sb-two">${key(`Take ${boosted(HALF(3 * r.bet))} Coins`, 'coins', 'o', 'six:coins')}${key('Ultra Rare pick', 'sparkles', 'o', 'six:pick')}</div>`)
    : r && r.six === 'pick' && !r.took ? key('Pick your card', 'sparkles', 'o', 'arcpick') : '';
  const goK = sixK || key(r ? `Roll again · ${V.bet || b} Credits` : 'Roll', 'dice', 'o ar-go', 'droll', poor || !!V.busy);
  const mid = PH() ? `<div class="ar-felt ar-pdice">${die}${res}</div>` : `<div class="ar-felt">${die}${res || `<div class="ar-dh">${V.busy ? 'Rolling...' : V.bet ? `Bet ${V.bet} Credits, then roll` : 'Not enough Credits to bet'}</div>`}<div class="ar-gok">${goK}</div></div>`;
  const rows = `<div class="ar-rows">${DROWS.map(([p, t, c, amt, sk], i) => `<div class="ar-row${hit(i) ? ' hit' : ''}"><div class="ar-pips">${p.map(n => `<div class="ar-pip">${n}</div>`).join('')}</div><span class="${c}">${i === 4 && OWN() ? "Credits back + jackpot Coins" : t}</span>${sk ? `<span class="al">${I('skull')}</span>` : ''}<div class="ar-amt ${c === 'al' ? 'al' : 'ac'}">${amt(b)}</div></div>`).join('')}</div>`;
  const info = PH() ? rows : `<div class="ar-cap">THE ROLL</div>${rows}<p class="ar-note">You bet <b>Credits</b> and win <b>Arcade Coins</b>. Amounts are for a ${b} Credit bet. A 1 also curses your next duel.</p>`;
  const bets = BETS.map(x => `<button class="k ar-bet${x === V.bet ? ' sel' : ''}"${x > RUN.tickets || V.busy || six ? ' disabled' : ` data-a="dbet:${x}"`}>${I('wallet')}${x}</button>`).join('');
  return gameScr('dice', say, mid, info, 'Bet Credits, win Arcade Coins. Spend Coins at the Prize Counter.', bets,
    six || (r && r.six === 'pick' && !r.took) ? sixK : `<div class="ar-betrow">${bets}${key('Roll', 'dice', 'o', 'droll', poor || !!V.busy)}</div>`);
};

/* ---------- Nightmare Wheel: 12 slices, 8 good and 4 bad, SPIN Credits a spin. Two curses only, with two Rare picks where the other two were
   (Zack, 2026-12-16: "just make 2 curses on it, but then do like... a mid, like okay power up. So maybe just like a rare pick") ---------- */
const SL = [['JACKPOT', 1, 'jack'], ['NIGHTMARE', 0, 'night'], ['+50', 1, 'c100'], ['+1000 LP', 0, 'opplp'], ['POWER-UP', 1, 'pu'], ['THIEF', 0, 'thief'],
  ['+30', 1, 'c60'], ['RARE PICK', 1, 'rp'], ['+50', 1, 'c100'], ['RARE PICK', 1, 'rp'], ['UR PICK', 1, 'sr'], ['DISCARD', 0, 'theydisc']];
// Clockwise slots reference the original outcome IDs so saved spins and odds stay intact.
const wheelOrder = [0,1,7,2,3,4,6,5,9,8,11,10];
const slotsFor = flag => SL.flatMap(([,good],i)=>good===flag?[i]:[]);
const goodSlots=slotsFor(1), badSlots=slotsFor(0);
function wheelSvg(size, landed) { const r = size / 2, c = r, n = SL.length, a = 2 * Math.PI / n, rot = landed != null ? -wheelOrder.indexOf(landed) * 360 / n : 0; let s = '';
  wheelOrder.forEach((id, i) => {
    const [name, g, key] = SL[id];
    const t = key==='c100'||(OWN()&&key==='sr') ? '+'+boosted(50) : key==='c60'||(OWN()&&key==='rp') ? '+'+boosted(30) : name; const a0 = -Math.PI / 2 - a / 2 + i * a, a1 = a0 + a, x0 = c + r * Math.cos(a0), y0 = c + r * Math.sin(a0), x1 = c + r * Math.cos(a1), y1 = c + r * Math.sin(a1);
    const col = g ? (i === 0 ? '#ffd21f' : id % 4 === 0 ? '#206940' : '#e8a21a') : (id % 4 === 1 ? '#3b2350' : '#8a1f2a');
    s += `<path d="M${c},${c} L${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1} Z" fill="${col}" stroke="#2a1d15" stroke-width="${size / 180}"/>`;
    const am = (a0 + a1) / 2, deg = am * 180 / Math.PI, flip = Math.cos(am + rot * Math.PI / 180) < 0, rx = c + r * .6 * Math.cos(am), ry = c + r * .6 * Math.sin(am);
    s += `<text x="${rx}" y="${ry}" transform="rotate(${flip ? deg + 180 : deg} ${rx} ${ry})" text-anchor="middle" dominant-baseline="central" font-family="Space Grotesk" style="font-weight:500;stroke:none;fill:${g && col !== '#206940' ? '#251708' : '#fff7e8'}" font-size="${size / (t.length >= 9 ? 20 : t.length >= 7 ? 18 : 16)}">${t}</text>`; });
  return `<svg viewBox="-8 -8 ${size + 16} ${size + 16}" width="100%" height="100%"><circle cx="${c}" cy="${c}" r="${r + 6}" fill="#2a1d15"/><g transform="rotate(${rot} ${c} ${c})">${s}</g>${Array.from({ length: 24 }, (_, i) => { const b = i * Math.PI / 12; return `<circle cx="${c + (r + 1) * Math.cos(b)}" cy="${c + (r + 1) * Math.sin(b)}" r="${size / 90}" fill="${i % 2 ? '#ffd21f' : '#fff7e8'}"/>`; }).join('')}<circle cx="${c}" cy="${c}" r="${r * .16}" fill="#2a1d15" stroke="#ffd21f" stroke-width="${size / 90}"/><image href="${AART('wheel')}" x="${c - r * .13}" y="${c - r * .13}" width="${r * .26}" height="${r * .26}" clip-path="circle(50%)" preserveAspectRatio="xMidYMid slice"/></svg>`; }
const ptr = `<svg class="ar-ptr" viewBox="0 0 44 52"><path d="M4 4h36L22 48z" fill="#ffd21f" stroke="#2a1d15" stroke-width="4" stroke-linejoin="round"/></svg>`;
function spin() { if (V.busy || RUN.tickets < SPIN) return draw(); if (cur('wheel')) A().wheel++;
  const res = R().rollOnce(RUN, ak('wheel'), () => { R().spend(RUN, SPIN); const i = fate(goodSlots, badSlots), k = SL[i][2], o = { i, k };
    if (k === 'jack') { o.coins = 125; } else if (k === 'c100') o.coins = 50; else if (k === 'c60') o.coins = 30; if (SL[i][1]) { RUN.tickets += SPIN; o.back = SPIN; }
    if (o.coins) {o.coins=boosted(o.coins); R().addCoins(RUN, o.coins);}
    if (k === 'pu') { o.pu = R().pick(Object.keys(PU())); R().addPowerup(RUN, o.pu); }
    if (R().CURSES[k]) { o.curse = k; R().addCurse(RUN, k); }
    if (k === 'thief') { const b = Object.keys(RUN.bag || {}).filter(x => RUN.bag[x] > 0); if (b.length) { o.lost = R().pick(b); R().addPowerup(RUN, o.lost, -1); } else { o.coins = -Math.min(80, COINS()); R().addCoins(RUN, -80); } }
    if (OWN() && k === 'sr') { o.k = 'c100'; o.coins = boosted(50); R().addCoins(RUN, o.coins); }
    if (OWN() && k === 'rp') { o.k = 'c60'; o.coins = boosted(30); R().addCoins(RUN, o.coins); }   // your own deck: no card picks (spec 5b)
    if (k === 'night' && !OWN()) { const m = RUN.deck.main.filter(id => !R().isPower(RUN, id) && rarOf(id) !== 'C'), out = m.length ? R().pick(m) : null, inn = out && pull('C', new Set([String(out)]));
      if (out && inn) { R().addCard(RUN, inn.id, out); o.out = String(out); o.in = inn.id; } }
    R().streakAdd(RUN, !!SL[i][1]); return o; });
  keep(); V.wfrom = (V.wto || 0); animate('wheel', !!SL[res.i][1]); }
const wheelMsg = r => { const k = r.k;
  if (k === 'jack') return ['JACKPOT!', `${r.back ? `<span class="ar-pill tb">${I('wallet')}+${r.back}</span>` : ''}<span class="ar-pill co">${I('coins')}+${r.coins}</span>Arcade Coins · now ${COINS()}`, `Jackpot! ${r.coins} Coins and your Credits back.`];
  if (k === 'c100' || k === 'c60') return [`+${r.coins} Coins`, `${r.back ? `<span class="ar-pill tb">${I('wallet')}+${r.back}</span>` : ''}<span class="ar-pill co">${I('coins')}+${r.coins}</span>Arcade Coins · now ${COINS()}`, `${r.coins} Coins. The wheel likes you.`];
  if (k === 'pu') return ['Free power-up!', `<button class="ar-pill co" data-a="uinfo:${r.pu}">${I(PUIC[r.pu])}${PU()[r.pu].t}</button>in your bag`, `A free ${PU()[r.pu].t}. It waits in your bag for a duel.`];
  if (k === 'sr') return ['Ultra Rare pick!', r.took ? 'In your deck' : 'Pick 1 of 3 below', 'A Ultra Rare pick. Choose well.'];
  if (k === 'rp') return ['Rare pick!', r.took ? 'In your deck' : 'Pick 1 of 3 below', 'A Rare pick. Not bad at all.'];
  if (k === 'night') return ['Nightmare!', r.out ? `${esc(nm(r.out))} became ${esc(nm(r.in))}` : 'Nothing to spoil this time', r.out ? `Ouch. Your ${esc(nm(r.out))} turned into a Common.` : 'The Nightmare found nothing to spoil.'];
  if (k === 'thief') return ['Thief!', r.lost ? `Lost a ${PU()[r.lost].t}` : `<span class="ar-pill bad">${I('coins')}${r.coins || 0}</span>Arcade Coins · now ${COINS()}`, r.lost ? `The Thief took your ${PU()[r.lost].t}.` : 'The Thief went through your Coins.'];
  return ['Curse!', `<span class="ar-pill bad">${I('skull')}${R().CURSES[k].s}</span>${esc(R().CURSES[k].t)}`, `Ooh, a curse. ${curseSay(k)}`]; };
SCR.wheel = () => { const r = V.busy ? null : cur('wheel'), last = cur('wheel'), landed = last ? last.i : null, m = r && wheelMsg(r), good = r && SL[r.i][1];
  const spinning = V.busy === 'wheel', poor = RUN.tickets < SPIN, pend = r && (r.k === 'sr' || r.k === 'rp') && !r.took;
  const say = spinning ? 'Round and round...' : r ? m[2] : poor ? `You need ${SPIN} Credits to spin.` : 'Eight rewards, four penalties. Spin?';
  const sz = PH() ? 210 : 360, wh = `<div class="ar-wheel${spinning ? ' spin' : ''}" style="--wfrom:${-2520 - 30 * ((A().wheel * 7) % 12)}deg">${wheelSvg(sz, landed)}</div>${ptr}`;
  const res = r ? `<div class="ar-res${good ? '' : ' bad'}">${I(good ? 'sparkles' : 'skull')}<div><b>${m[0]}</b><div class="ar-sub">${m[1]}</div></div></div>` : '';
  const goK = spinning ? key('Skip spin', 'again', 'ar-go', 'skipspin') : pend ? key('Pick your card', 'sparkles', 'o ar-go', 'arcpick') : key(`${r && !PH() ? 'Spin again' : 'Spin'} · ${SPIN} Credits`, 'again', 'o ar-go', 'spin', poor || spinning);
  const rows = `<div class="ar-rows tight">${[['JACKPOT', `+${boosted(125)} Coins`, 'aw', 'jack'], [`+${boosted(50)} Coins`, 'two slices', 'aw', 'c100'], [`+${boosted(30)} Coins`, '', 'aw', 'c60'], ['Power-up', 'a random one, free', 'ap', 'pu'], ['Ultra Rare pick', '1 of 3', 'ap', 'sr'], ['Rare pick', '1 of 3, two slices', 'ap', 'rp']]
    .map(([a, b, c, k]) => `<div class="ar-row${r && r.k === k ? ' hit' : ''}"><span class="${c}">${a}</span><span class="ar-rs">${b}</span></div>`).join('')}
    ${[['Nightmare', 'a deck card turns Common', 'night'], ['Thief', 'lose a Power-up or 80 Coins', 'thief'], ['Curse x2', 'on your next duel', 'curse']].map(([a, b, k]) => `<div class="ar-row${r && (r.k === k || (k === 'curse' && r.curse)) ? ' hit' : ''}"><span class="al">${I('skull')}</span><span class="al">${a}</span><span class="ar-rs">${b}</span></div>`).join('')}</div>`;
  const info = (PH() ? (V.winfo ? rows : '') : `<div class="ar-cap">THE WHEEL · 8 GOOD, 4 BAD</div>${rows}`) + (PH() && !V.winfo ? '' : `<p class="ar-note">Curses: they start at <b>+1000 LP</b>, or some time in the duel you <b>discard a random card</b>. Curses show on the map until that duel ends.</p>`);
  const mid = PH() ? `<div class="ar-felt fwh ar-pwheel">${wh}</div>${res}` : `<div class="ar-felt fwh">${wh}${res}<div class="ar-gok">${goK}</div></div>`;
  return gameScr('wheel', say, mid, info, `${SPIN} Credits a spin. No limit, spin as long as your Credits last.`, '',
    `<div class="ar-betrow">${key(V.winfo ? 'Hide' : "What's on it", 'info', 'ar-wi', 'winfo')}${goK}</div>`); };

/* ---------- Time Wizard: stake a deck card and WIZ Credits, call it; a win ages it up a rarity (UR to a Power card) and pays WIZ_COINS() Coins ---------- */
const NEXTR = { C: 'R', R: 'SR', SR: 'UR', UR: 'P' }, RLAB = { C: 'COMMON', R: 'RARE', SR: 'SUPER RARE', UR: 'ULTRA RARE', P: 'POWER CARD' }, RCL = { C: 'c', R: 'r', SR: 'sr', UR: 'ur', P: 'ur' };
const rtag = r => `<span class="ar-rar r-${RCL[r]}">${RLAB[r]}</span>`;
const stakeable = () => [...new Set(sortDeck(RUN.deck.main).map(String))].filter(id => !R().isPower(RUN, id));
/* every grown-up offer has one card that fits any deck (Zack, 2026-12-16: "there should be one agnostic card in every option, or every set of 3
   that isn't theme specific and it can fit in any deck"): a staple, run by a quarter or more of the format's decks, at the new rarity or higher;
   failing that, a Spell or Trap with no theme in its text. The other two are as before. */
const STAPLES = {};
const staples = () => { const f = F(); if (STAPLES[f]) return STAPLES[f]; const ds = (E.FM[f] && E.FM[f].decks) || [], n = new Map();
  for (const d of ds) for (const id of new Set((d.main || []).map(String))) n.set(id, (n.get(id) || 0) + 1);
  return (STAPLES[f] = new Set([...n].filter(([, c]) => ds.length && c / ds.length >= 0.25).map(([id]) => id))); };
const noTheme = id => { const r = rc(id); return !!r && r.k !== 'monster' && !/"/.test(r.tx || r.ps || ''); };
function anyPick(nr, used) { const t = T().main, at = RORD.indexOf(nr), pw = new Set(powerList()), st = staples();
  const ok = id => !used.has(String(id)) && !pw.has(String(id)) && canOwn(id);
  for (const test of [id => st.has(String(id)), noTheme]) for (let o = at; o < RORD.length; o++) { const c = (t[RORD[o]] || []).filter(id => ok(id) && test(id)); if (c.length) { const id = String(R().pick(c)); used.add(id); return { id, r: RORD[o], any: 1 }; } }
  return null; }
const wizOffer = r => R().rollOnce(RUN, ak('wiz') + ':offer', () => { const nr = NEXTR[rarOf(r.id)];
  if (nr === 'P') return R().shuffle(powerList().filter(id => id !== String(r.id))).slice(0, 3).map(id => ({ id, r: 'P' }));
  const used = new Set([String(r.id)]), a = anyPick(nr, used); return R().shuffle([a, pull(nr, used), pull(nr, used)].filter(Boolean)).concat(a ? [] : [pull(nr, used)].filter(Boolean)).slice(0, 3); });
const WIZ_SKIP = () => boosted(50);   // or skip the card and take Coins (Zack, 2026-12-16: "if you don't want the grown-up form... you can just take more coins... 25 or 50")
function flip(call) { if (V.busy) return; const w = cur('wiz'); if (w && !w.done) return; const id = V.stake || A().stake; if (!id || RUN.tickets < WIZ || !RUN.deck.main.some(x => String(x) === String(id))) return draw();   /* real runs keep ids as numbers (Zack, 2026-12-13: "coin not flipping") */
  if (w) A().wiz++;
  const res = R().rollOnce(RUN, ak('wiz'), () => { R().spend(RUN, WIZ); const side = fate([call], [call === 'h' ? 't' : 'h']), won = side === call, o = { id: String(id), r: rarOf(id), call, side, won };
    if (won) { R().addCoins(RUN, WIZ_COINS()); RUN.tickets += WIZ; o.back = WIZ; } else { const inn = pull('C', new Set([String(id)])); if (inn) { R().addCard(RUN, inn.id, id); o.in = inn.id; } o.done = true; }
    R().streakAdd(RUN, won); return o; });
  A().stake = String(id); keep(); animate('wiz', res.won); }
function stakeDraw() { const el = document.querySelector('#s-gstop .ar-stakes'), x = el ? el.scrollLeft : 0; draw();
  const nw = document.querySelector('#s-gstop .ar-stakes'); if (!nw) return; nw.scrollLeft = x; const on = nw.querySelector('.on'); if (on) { const a = on.offsetLeft, b = a + on.offsetWidth; if (a < nw.scrollLeft || b > nw.scrollLeft + nw.clientWidth) nw.scrollLeft = a - (nw.clientWidth - on.offsetWidth) / 2; } }
/* Left and Right move the pick along the strip on the Time Wizard (Zack, 2026-12-13: "needs to be arrow keys on picking your stake"); Esc closes the full deck */
function stakeKey(e) { if (!RUN || KIND !== 'arcade' || V.g !== 'wiz' || V.busy || !document.querySelector('#s-gstop .ar-felt.fwz') || document.getElementById('kari')) return;
  if (e.key === 'Escape' && V.wall) { V.wall = false; e.preventDefault(); return stakeDraw(); }
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const w = cur('wiz'); if (w && w.won && !w.done) return;
  const list = stakeable(); if (!list.length) return; const i = Math.max(0, list.indexOf(String(V.stake || A().stake)));
  V.stake = list[Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))]; e.preventDefault(); stakeDraw(); }
SCR.wiz = () => { const r = V.busy ? null : cur('wiz'), flipping = V.busy === 'wiz', list = stakeable();
  let id = V.stake || A().stake; if (!id || !list.includes(String(id))) id = V.stake = list[0]; const pend = r && r.won && !r.done, poor = RUN.tickets < WIZ;
  const say = flipping ? 'Heads or tails...' : !r ? (poor ? `You need ${WIZ} Credits to flip.` : 'Heads or tails? Win and your card grows up. Lose and it is dust.')
    : r.won ? (pend ? `It landed ${r.side === 'h' ? 'heads' : 'tails'}! Pick its grown-up form, or take ${WIZ_SKIP()} Coins.` : r.skip ? `${r.skip} Coins it is. Flip again?` : 'There it is. Flip again, or walk away rich.') : `Tails of woe. Your ${esc(nm(r.id))} is a Common now.`;
  const show = r && !r.won ? r.in : r && r.won && r.done ? r.to : id, sr = r && r.won && r.done ? (R().isPower(RUN, r.to) ? 'P' : rarOf(r.to)) : show ? rarOf(show) : 'C';
  const rs = r || (flipping ? cur('wiz') : null);   // the spin lands on the side that was really rolled: the result is hidden while it spins, and the spin used to always land heads, then snap to tails (Zack, 2026-12-16: "whatever it lands on is what it actually is")
  const coin = `<div class="ar-coinx${flipping ? ' flip' : ''}${rs ? ' ' + rs.side : ''}"><div class="ar-cn"><div class="ar-cf"><i style="background-image:url(${AART('wiz')})"></i></div><div class="ar-cf bk"><i></i></div></div></div>`;   // two faces: heads Time Wizard, tails the LR logo
  const stake = show ? `<div class="ar-stake"><div class="ar-card" data-z="${show}" style="background-image:url(${IMG(show)})"></div><div class="ar-lbl">${r && !flipping ? (r.won ? (r.done ? 'YOUR NEW CARD' : 'YOU WON') : 'IT TURNED TO DUST') : 'YOUR STAKE'}</div>${rtag(sr)}</div>` : '';
  const res = r && !flipping ? `<div class="ar-res${r.won ? '' : ' bad'}">${I(r.won ? 'sparkles' : 'skull')}<div><b>${r.side === 'h' ? 'Heads' : 'Tails'}. ${r.won ? 'You win!' : 'You lose.'}</b><div class="ar-sub">${r.won ? `<span class="ar-pill co">${I('coins')}+${WIZ_COINS()}</span>Arcade Coins · now ${COINS()}` : `${esc(nm(r.id))} became ${esc(nm(r.in || r.id))}`}</div></div></div>`
    : `<div class="ar-res ghost" aria-hidden="true">${I('sparkles')}<div><b>Heads.</b><div class="ar-sub">Arcade Coins</div></div></div>`;   // holds the result's room so the stake strip never moves (Zack, 2026-12-13: "stake needs to always stick there")
  const offer = pend ? `<div class="ar-lbl">${V.wp != null && V.wp !== 'c' ? 'TAP AGAIN TO READ' : 'PICK ITS GROWN-UP FORM'}</div><div class="ar-wpick">${wizOffer(r).map((c, i) => `<div class="ar-wof${V.wp === i ? ' on' : ''}" data-a="wpk:${i}"><div class="ar-card sm"${V.wp === i ? ` data-z="${c.id}"` : ''} style="background-image:url(${IMG(c.id)})">${c.any ? `<span class="ar-any">${I('layers')}Any deck</span>` : ''}</div>${rtag(c.r)}</div>`).join('')}<div class="ar-wof ar-wco${V.wp === 'c' ? ' on' : ''}" data-a="wpk:c"><div class="ar-card sm ar-cotile">${I('coins')}<b>+${WIZ_SKIP()}</b><span>Coins</span></div><span class="ar-rar r-co">KEEP YOUR CARD</span></div></div>` : '';
  const picker = !pend ? `<div class="ar-lbh"><div class="ar-lbl">PICK YOUR STAKE</div><button class="ar-full"${flipping ? ' disabled' : ' data-a="wall"'}>${I('layers')}Full deck</button></div><div class="ar-strow"><button class="ar-arr" data-a="wsc:-1" aria-label="Earlier cards">${I('back')}</button><div class="ar-stakes">${list.map(x => `<div class="ar-card xs${x === String(id) ? ' on' : ''}"${flipping ? '' : ` data-a="wst:${x}"`} style="background-image:url(${IMG(x)})"></div>`).join('')}</div><button class="ar-arr r" data-a="wsc:1" aria-label="Later cards">${I('back')}</button></div>` : '';
  const full = V.wall && !pend && !flipping ? `<div class="ar-dl"><div class="ar-dlh"><h3>Pick your stake</h3><span>${list.length} cards you can stake</span><button class="ar-full" data-a="wall">${I('x')}Close</button></div><div class="ar-dlg">${list.map(x => `<div class="ar-dlc${x === String(id) ? ' on' : ''}" data-a="wpk2:${x}"><div class="ar-card" style="background-image:url(${IMG(x)})"></div>${PH() ? '' : `<div class="ar-nm">${esc(nm(x))}</div>`}${rtag(rarOf(x))}</div>`).join('')}</div></div>` : '';
  const hk = pend ? key(V.wp === 'c' ? `Take ${WIZ_SKIP()} Coins` : 'Take this card', V.wp === 'c' ? 'coins' : 'check', 'o ar-go', 'wtake', V.wp == null) : `<div class="ar-ht">${key('Heads', '', 'o', 'flip:h', poor || flipping || !id)}${key('Tails', '', 'o', 'flip:t', poor || flipping || !id)}</div>`;
  const mid = PH() ? `<div class="ar-felt fwz ar-pwiz${pend ? ' pend' : ''}"><div class="ar-wz"><div class="ar-stk">${stake}${coin}</div></div></div>${res}${offer}${picker}${full}`
    : `<div class="ar-felt fwz${pend ? ' pend' : ''}"><div class="ar-wz"><div class="ar-stk">${stake}${coin}</div>${res}${offer}${hk}${picker}</div>${full}</div>`;
  const nr = id ? NEXTR[rarOf(id)] : 'SR';
  const info = PH() ? `<div class="ar-row sm"><span class="aw">${I('sparkles')}</span><div><b class="aw">Win:</b> pick 1 of 3 ${RLAB[nr] === 'POWER CARD' ? 'Power cards' : RLAB[nr].toLowerCase().replace(/\b\w/g, m => m.toUpperCase()) + 's'} + ${CO(WIZ_COINS())}</div></div><div class="ar-row sm"><span class="al">${I('skull')}</span><div><b class="al">Lose:</b> it becomes a random Common</div></div>`
    : `<div class="ar-cap">${WIZ} CREDITS A FLIP</div><div class="ar-rows">
    <div class="ar-row top"><span class="aw big">${I('sparkles')}</span><div><div class="aw">Win: it ages up</div><div class="ar-rd">Pick 1 of 3 ${rtag(nr)} to replace it, plus ${CO(WIZ_COINS())} Coins. Flip again with the new card or walk away.</div></div></div>
    <div class="ar-row top"><span class="al big">${I('skull')}</span><div><div class="al">Lose: it turns to dust</div><div class="ar-rd">${id ? esc(nm(id)) : 'Your card'} becomes a random ${rtag('C')}.</div></div></div>
    <div class="ar-row top"><span class="ap big">${I('crown')}</span><div><div class="ap">Ultra Rares age into Power cards</div><div class="ar-rd">The same cards the Prize Counter sells.</div></div></div></div>`;
  return gameScr('wiz', say, mid, info, 'Pick any card in your deck to stake. Hard to win back a lost Ultra Rare.', '', PH() ? hk : null); };
function wizTake() { const r = cur('wiz'); if (!r || !r.won || r.done || V.wp == null) return;
  if (V.wp === 'c') { R().addCoins(RUN, WIZ_SKIP()); r.skip = WIZ_SKIP(); r.done = true; V.wp = null; keep(); E.sfx('win'); return draw(); }   // the staked card stays as it was
  const c = wizOffer(r)[V.wp]; if (!c) return;
  R().addCard(RUN, c.id, r.id); if (c.r === 'P') R().addPower(RUN, c.id); r.to = c.id; r.done = true; A().stake = c.id; V.stake = c.id; V.wp = null; keep(); E.sfx('win'); draw(); }

/* ---------- Prize Counter: Power cards (no banlist) and power-ups, Coins only ---------- */
SCR.prize = () => { const a = A(), offer = powerOffer(), c = COINS();
  const say = c ? 'Coins only here, friend. Credits stay in your pocket.' : 'No Coins yet? Win some on the machines first.';
  const cards = offer.map((id, i) => { const got = a.bought.includes(i); return `<div class="ar-pc"><div class="ar-card pc" data-z="${id}" style="background-image:url(${IMG(id)})"></div>${PH() ? '' : `<div class="ar-nm">${esc(nm(id))}</div>`}${got ? `<div class="ar-price done">${I('check')}Yours</div>` : `<button class="ar-price${R().POWER_COST > c ? ' no' : ''}"${R().POWER_COST > c ? ' disabled' : ` data-a="pbuy:${i}"`}>${I('coins')}${R().POWER_COST}</button>`}</div>`; }).join('');
  const shufOk = !a.shuf && c >= PSHUF && a.bought.length < offer.length, shufK = `<button class="ar-shuf${shufOk ? '' : ' no'}"${shufOk ? ' data-a="pshuf"' : ' disabled'}>${I('again')}${a.shuf ? 'Reshuffled' : `Reshuffle · ${I('coins')}${PSHUF}`}</button>`;
  const ups = Object.entries(prizes()).map(([k, p]) => `<button class="ar-pu" data-a="uinfo:${k}">
    <span class="ar-ic">${I(PUIC[k])}</span><span class="ar-pulabel"><b>${p.t}</b><span>${duration(k)}</span></span>
    ${RUN.bag?.[k] ? `<em>x${RUN.bag[k]}</em>` : ''}<strong class="ar-price${p.c > c ? ' no' : ''}">${I('coins')}${p.c}</strong></button>`).join('');
  const body = OWN() ? (PH() ? `<div class="ar-pbox"><div class="ar-sec"><h3>Power-ups</h3><span>Your own deck: no new cards this run</span></div><div class="ar-pus">${ups}</div></div>`
      : `<div class="ar-sec"><h3>Power-ups</h3><span>Kept in your bag until you use them. One of each per match. Your own deck takes no new cards this run.</span></div><div class="ar-pus">${ups}</div>`)
    : PH() ? `<div class="ar-pbox"><div class="ar-sec"><h3>Power cards</h3><span>No banlist</span>${shufK}</div><div class="ar-shelf">${cards}</div></div><div class="ar-pbox"><div class="ar-sec"><h3>Power-ups</h3></div><div class="ar-pus">${ups}</div></div>`
    : `<div class="ar-sec"><h3>Power cards</h3><span class="ar-nb">NO BANLIST</span><span>Strong cards the Card Shop never sells. Run as many as you win.</span>${shufK}</div><div class="ar-shelf">${cards}</div>
      <div class="ar-sec" style="margin-top:24px"><h3>Power-ups</h3><span>Kept in your bag until you use them. One of each per match.</span></div><div class="ar-pus">${ups}</div>`;
  return { title: 'Arcade', crumb: 'ARCADE', cls: 'arx',
    main: PH() ? `${gHead('prize')}${hostPh(say)}${body}` : `<div class="ar-top">${gHead('prize')}${bal()}</div><div class="ar-body two">${hostWeb(say)}<div>${body}</div></div><div class="sb-foot"><span>Arcade Coins only. Coins carry over to the next Arcade on your run.</span><div class="sb-acts">${key('Leave the arcade', 'leave', '', 'leave')}</div></div>`,
    side: arcSide(), go: key('Back to the Arcade', 'back', '', 'arc:lobby') }; };
function prizeBuy(i) { const a = A(), id = powerOffer()[i]; if (id == null || a.bought.includes(i) || !R().spendCoins(RUN, R().POWER_COST)) return draw();
  a.bought.push(i); const r = rc(id);
  if (r && (E.isExtraK ? E.isExtraK(r) : ['xyz','synchro','fusion'].includes(r.k))) { RUN.deck.extra = RUN.deck.extra || []; RUN.deck.extra.push(String(id)); }   // a Synchro or Fusion Power card goes to the Extra Deck (Zack, 2026-12-13: "edisons power cards can be synchro staples")
  else R().addCard(RUN, id);
  R().addPower(RUN, id); keep(); E.sfx('win'); draw(); }
function upBuy(k) { const p = prizes()[k]; if (!p || !R().spendCoins(RUN, p.c)) return draw(); if(k==='core') RUN.coreCredit=(RUN.coreCredit||0)+1; else R().addPowerup(RUN, k); keep(); E.sfx('place'); draw(); }

/* the Super Rare pick from a dice 6 or the wheel's SR slice uses the Trader's pick-and-swap screens */
const pickSrc = () => { const d = cur('dice'), w = cur('wheel'); return V.g === 'wheel' ? (w && (w.k === 'sr' || w.k === 'rp') && !w.took ? w : null) : (d && d.six === 'pick' && !d.took ? d : null); };
const arcadeOffer = () => R().rollOnce(RUN, ak(V.g === 'wheel' ? 'wheel' : 'dice') + ':pick', () => { const used = new Set(), w = V.g === 'wheel' && cur('wheel'), rr = w && w.k === 'rp' ? 'R' : 'UR'; return [0, 1, 2].map(() => pull(rr, used)).filter(Boolean); });   // the jackpot draws from the format's strongest cards, never the Power cards (Zack, 2026-12-15: "arcade jackpot cards should be strong")

/* ---- pick 1 of 3 (the Trader's offer, and the Arcade's Ultra Rare pick), then choose the card that leaves ---- */
/* Credits per swap, by the rarity of the card you take (Zack, 2026-12-13: "super rare should be more expensive than rares in trader"); TRADE is the cheapest */
const TRCOST = { C: 30, R: 40, SR: 65, UR: 95, P: 95 }, TRADE = 30;
const trSt = () => st(`trader:${SI()}`, { n: 0 }), trCost = c => R().price(RUN,c ? TRCOST[c.r] || 50 : TRADE);
const traderOffer = () => R().rollOnce(RUN, `trader:${SI()}:offer` + (trSt().n ? ':' + trSt().n : ''), () => { const used = new Set(); return R().shuffle(['SR', 'R', 'R']).map(r => pull(r, used)).filter(Boolean).sort((a, b) => RORD.indexOf(b.r) - RORD.indexOf(a.r)); });
const traderHead = () => `<div class="sb-ph">${silh('sm', SFACE('trader'))}<div><b>Trade a card</b><span>Take 1 of his 3 cards, give 1 back. Rarer cards cost more.</span></div><span class="sb-free">From ${trCost()} Credits</span></div>`;
const arcHead = () => `<div class="sb-ph"><span class="sb-pic">${I('sparkles')}</span><div><b>Ultra Rare pick</b><span>${PH() ? 'Graceful Dice lets you take 1 of 3. It swaps in for one of your cards.' : 'Graceful Dice lets you take 1 of 3.'}</span></div><span class="sb-free">${I('check')}${V.g === 'wheel' ? 'Nightmare Wheel' : 'Rolled a 6'}</span></div>`;
function offerScr(o) { const sel = V.pick;
  return { title: o.title, crumb: o.crumb,
    main: `${o.head()}${o.note ? `<div class="sb-note sb-tnote">${I(o.noteIc || 'check')}<span>${o.note}</span></div>` : ''}<div class="sb-step"><span>1</span>Pick the card you want</div>
      <div class="sb-offers">${o.cards.map((c, i) => `<div class="sb-of${i === sel ? ' on' : ''}" data-a="offer:${i}">${i === sel ? `<div class="sb-pickd">${I('check')}Picked</div>` : ''}${cd(c.id, '', '', 'data-zz="' + c.id + '"')}<div class="sb-si"><b>${esc(nm(c.id))}</b>${rar(c.r)}</div></div>`).join('')}</div>
      ${PH() ? '' : `<div class="sb-foot"><span>${o.next}</span><div class="sb-acts">${key(o.skipLab || 'Skip', '', '', o.skip)}${key('Next: pick your card', 'chev', 'o', 'offernext', sel == null || !!o.block)}</div></div>`}`,
    side: runPanel(), go: `<div class="sb-two">${key(o.skipLab || 'Skip', '', '', o.skip)}${key('Next: your card', 'chev', 'o', 'offernext', sel == null || !!o.block)}</div>` }; }
const deckGrid = (ids, sel, mark) => `<div class="sb-dgrid">${ids.map((id, i) => cd(id, i === sel ? 'sel' : '', i === sel ? `<div class="sb-mk">${I(mark)}</div>` : '', `data-a="dsel:${i}"`)).join('')}</div>`;
/* the swap step (trader2): the card you get, the card that leaves, your deck to choose from */
function swapScr(o) { const ids = sortDeck(RUN.deck.main), sel = V.dsel, out = sel != null ? ids[sel] : null, n = ids.length;
  return { title: o.title, crumb: o.crumb,
    main: `${o.head()}<div class="sb-swap"><div class="sb-sw"><span class="gs-cap">You get</span>${cd(o.get)}<b>${esc(nm(o.get))}</b></div><span class="sb-swi">${I('swap')}</span>
        <div class="sb-sw give"><span class="gs-cap">${o.giveCap}</span>${out != null ? cd(out) : '<div class="sb-cd sb-none"></div>'}<b>${out != null ? esc(nm(out)) : 'Pick a card below'}</b></div>
        ${PH() ? '' : `<div class="sb-acts col">${key(o.ok, 'swap', 'o', 'swapok', out == null)}${key('Back', '', '', 'swapback')}</div>`}</div>
      <div class="sb-step"><span>2</span>${o.step2 || `Pick one of your ${n} cards to ${o.verb}`}</div>${deckGrid(ids, sel, 'swap')}`,
    side: runPanel(), go: `<div class="sb-two">${key('Back', '', '', 'swapback')}${key(o.ok, 'swap', 'o', 'swapok', out == null)}</div>` }; }
SCR.trader = () => { const t = trSt(), cards = traderOffer(), cost = trCost(cards[V.pick]), poor = cost > RUN.tickets;
  /* one screen: his 3 cards on top, your deck below, the swap in between (Zack, 2026-12-13: "the card youre trading and the card youre trading for should be on the same screen") */
  const note = poor ? `A swap costs ${cost} Credits. You need <b>${cost - RUN.tickets} more</b>.` : V.traded ? `Traded. He put out 3 new cards.` : '';
  const ids = sortDeck(RUN.deck.main), sel = V.pick, get = cards[sel] ? cards[sel].id : null, out = V.dsel != null ? ids[V.dsel] : null, can = get != null && out != null && !poor;
  const slot = (cap, id, empty, cls = '') => `<div class="sb-sw${cls}"><span class="gs-cap">${cap}</span>${id != null ? cd(id) : '<div class="sb-cd sb-none"></div>'}<b>${id != null ? esc(nm(id)) : empty}</b></div>`;
  return { title: 'Trade a card', crumb: 'CARD SHOP',
    main: `${traderHead()}${note ? `<div class="sb-note sb-tnote">${I(poor ? 'lock' : 'check')}<span>${note}</span></div>` : ''}
      <div class="sb-trade"><div class="sb-tcol"><div class="sb-step"><span>1</span>Pick the card you want</div>
        <div class="sb-offers">${cards.map((c, i) => `<div class="sb-of${i === sel ? ' on' : ''}" data-a="offer:${i}">${i === sel ? `<div class="sb-pickd">${I('check')}Picked</div>` : ''}${cd(c.id, '', '', 'data-zz="' + c.id + '"')}<div class="sb-si"><b>${esc(nm(c.id))}</b>${rar(c.r)}<span class="sb-tp">${I('wallet')}${trCost(c)}</span></div></div>`).join('')}</div></div>
      <div class="sb-swap">${slot('You get', get, 'Pick his card')}<span class="sb-swi">${I('swap')}</span>${slot('You give', out, 'Pick yours below', ' give')}
        ${PH() ? '' : `<div class="sb-acts col">${key(`Trade · ${cost}`, 'swap', 'o', 'swapok', !can)}${key('Back to the shop', '', '', 'cutback')}</div>`}</div></div>
      <div class="sb-step"><span>2</span>Pick one of your ${ids.length} cards to give</div>${deckGrid(ids, V.dsel, 'swap')}`,
    side: runPanel(), go: `<div class="sb-two">${key('Back to the shop', '', '', 'cutback')}${key(`Trade · ${cost}`, 'swap', 'o', 'swapok', !can)}</div>` }; };

/* ---- a pack from the Card Shop (the run's free one, or bought): 5 cards, swap any in, the rest go to the Side Deck ---- */
const packKey = () => `pack:${SI()}:${shopSt().packs || 0}`;
const packSt = () => st(packKey(), { in: [] });
const packCards = () => R().rollOnce(RUN, packKey() + ':cards', () => { const used = new Set(), foil = R().rint(6) === 0 ? 'UR' : 'SR';
  return ['C', 'C', 'C', 'R', foil].map(r => pull(r, used)).filter(Boolean); });
function packScr() { const cards = packCards(), p = packSt(), left = cards.filter((c, i) => !p.in.includes(i)).length, fit = Math.min(left, Math.max(0, sideRoom())), paid = !shopSt().freeOpen, core = `${E.fmtName(F())} Core`;
  const note = !left ? 'Every card went into your deck.' : fit === left ? `Keep the remaining cards in your Binder or Side Deck: <b>${RUN.side.length} → ${RUN.side.length + fit} of ${R().SIDE_MAX}</b>. Swap them in at any shop.`
    : `Your Side Deck has room for <b>${fit} of these ${left}</b> (${RUN.side.length} of ${R().SIDE_MAX} used). The rest go to your <b>Binder</b>, so you keep every card.`;
  const saveAll = fit > 0 ? key('Save to Binder', 'deck', 'sm', 'packbinder') : '';
  const done = key(left ? (fit===left?'Side Deck':fit?'Side + Binder':'Keep in Binder') : 'Done', 'check', 'o', 'packdone');
  const actions = saveAll ? `<div class="sb-packchoices">${saveAll}${done}</div>` : done;
  return { title: paid ? 'Your pack' : 'Free pack', crumb: 'CARD SHOP',
    main: `<div class="sb-ph"><span class="sb-pic">${I(paid ? 'pack' : 'gift')}</span><div><b>${paid ? 'Your pack' : 'Free pack'}</b><span>${esc(core)} · ${cards.length} cards, all yours</span></div><span class="sb-free">${I('check')}Opened</span></div>
      <div class="sb-packrow">${PH() ? '' : `<div class="sb-foil"><div class="sb-tear"></div><div class="sb-band">LEARN RETRO</div><div class="sb-fart" style="background-image:url(${ART(PACK_ART[F()] || 47297616)})"></div><div class="sb-fname">${esc(core)}</div><div class="sb-fcode">LR-${F().toUpperCase()}-CORE</div></div>`}
        <div class="sb-pulls">${cards.map((c, i) => `<div class="sb-pull ${RAR[c.r][1]}">${cd(c.id)}<div class="sb-si"><b>${esc(nm(c.id))}</b>${rar(c.r)}</div>${p.in.includes(i) ? `<button class="k sm dis" disabled>${I('check')}In your deck</button>` : `<button class="k sm" data-a="swapin:${i}">${I('swap')}Swap in</button>`}</div>`).join('')}</div></div>
      <div class="sb-note">${I('deck')}<span>${note}</span></div>
      ${PH() ? '' : `<div class="sb-foot"><span>Swap in takes you to the cut step for that card.</span>${actions}</div>`}`,
    side: runPanel(), go: actions }; }
/* ---- the pack opening (Zack, 2026-12-13: "need a fun opening animation for packs in card shop"): the pack drops in and wobbles, tap it (or wait)
   and the top tears off, five cards slide out face down and flip one by one; the foil card shakes, glows and flips last with a burst (gold for an
   Ultra Rare). Tap anywhere after to see the pack screen; Skip any time. Once per pack (packSt().fx), off under reduced motion. Transform and opacity only. ---- */
function packFx(el) {
  const p = packSt(), sec = el || document.getElementById('s-gstop'); if (p.fx || !sec || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  p.fx = 1; keep(); const cards = packCards(), core = `${E.fmtName(F())} Core`, ph = PH(), art = ART(PACK_ART[F()] || 47297616);
  const o = document.createElement('div'); o.className = 'sbpo' + (ph ? ' ph' : '');
  o.innerHTML = `<div class="po-dim"></div><button class="po-skip">Skip</button>
    <div class="po-pack"><div class="po-top"><div class="po-crimp"></div></div><div class="po-body"><div class="po-band">LEARN RETRO</div><div class="po-art" style="background-image:url(${art})"></div><div class="po-name">${core}</div><div class="po-code">LR-${F().toUpperCase()}-CORE</div><div class="po-shine"></div></div></div>
    <div class="po-cards">${cards.map((c, i) => `<div class="po-c r-${RAR[c.r][1]}" style="--i:${i}"><div class="po-in"><div class="po-back"></div><div class="po-face" style="background-image:url(${IMG(c.id)})"></div></div><div class="po-glow"></div><div class="po-rt">${RAR[c.r][0]}</div></div>`).join('')}</div>
    <div class="po-hint">Tap the pack to open it</div>`;
  sec.appendChild(o); const T = [], at = (ms, f) => T.push(setTimeout(f, ms)); let stage = 0;
  const end = () => { T.forEach(clearTimeout); o.classList.add('out'); setTimeout(() => o.remove(), 260); };
  const open = () => { if (stage) return; stage = 1; o.classList.add('tear'); E.sfx('flip');
    at(420, () => o.classList.add('spill')); at(1150, () => o.classList.add('fan'));
    let t = 1500; cards.forEach((c, i) => { const big = c.r === 'SR' || c.r === 'UR', el = o.querySelectorAll('.po-c')[i];
      if (big) { at(t, () => el.classList.add('shake')); t += c.r === 'UR' ? 1300 : 800; }
      at(t, () => { el.classList.add('flip'); E.sfx(c.r === 'UR' ? 'win' : big ? 'summon' : 'draw'); if (big) o.classList.add('burst-' + RAR[c.r][1]); }); t += big ? 700 : 330; });
    at(t + 200, () => { stage = 2; o.querySelector('.po-hint').textContent = PH() ? 'Tap to continue' : 'Click anywhere to continue'; o.classList.add('done'); }); };
  o.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.po-skip') || stage === 2) return end(); if (e.target.closest('.po-pack')) open(); });
}
/* ---- Cut a card (the Card Shop's Remove a card, and the cut after a shelf buy) ---- */
function cutScr(o) { const ids = sortDeck(RUN.deck.main), sel = V.dsel, id = sel != null ? ids[sel] : null, n = ids.length, can = n > R().MAIN, room = sideRoom() > 0;
  const copies = id != null ? ids.filter(x => String(x) === String(id)).length : 0;
  const selRow = id != null ? `<div class="sb-selrow">${cd(id)}<div><span class="gs-cap">Cutting</span><b>${esc(nm(id))}</b><small>${copies} ${copies === 1 ? 'copy' : 'copies'} in your deck. ${room ? 'This one goes to your Side Deck.' : 'Your Side Deck is full, so this one leaves the run.'}</small></div></div>` : '';
  const ok = lab => key(lab, 'cut', 'o', 'cutok', id == null || !can), skip = key(o.skipLab || 'Skip', '', '', o.skip);
  const sub = can ? `${o.cost} · your deck goes from ${n} to ${n - 1}` : `Your deck is at ${R().MAIN} cards, the fewest a deck can have`;
  return { title: o.title || 'Cut a card', crumb: o.crumb || 'CUT A CARD', cls: 'sbs-cut',
    main: `<div class="sb-ph"><span class="sb-pic">${I('cut')}</span><div><b>${o.title || 'Cut a card'}</b><span>${sub}</span></div>${PH() ? '' : `<div class="sb-acts">${skip}${ok(id != null ? `Cut ${esc(nm(id))}` : 'Cut a card')}</div>`}</div>
      ${PH() ? selRow : ''}<div class="sb-step"><span>1</span>${can ? 'Pick one card to remove' : 'Nothing to cut this time'}</div>${deckGrid(ids, can ? sel : null, 'cut')}${PH() ? '' : selRow}
      ${PH() && can ? `<div class="sb-note">${I('deck')}<span>${room ? `The cut card goes to your Side Deck: <b>${RUN.side.length} → ${RUN.side.length + 1} of ${R().SIDE_MAX}</b>.` : 'Your Side Deck is full. The cut card goes to your Binder.'}</span></div>` : ''}`,
    side: runPanel() + `<div class="gnext sb-cutside"><div class="gs-cap">After the cut</div>${sideMini(id != null && room ? [...RUN.side, id] : RUN.side, true, id != null && room ? RUN.side.length : -1)}
      <p>${room ? 'The card you cut waits in your Side Deck. Swap it back in at any shop.' : 'Your Side Deck is full, so a card you cut goes to your Binder. Move it back in between duels.'}</p></div>`,
    go: `<div class="sb-two">${skip}${ok('Cut this card')}</div>` }; }

/* which screen is up: a stop's own, or one of its sub-steps */
function view() {
  if (KIND === 'shop' && OWN()) return V.step === 'scout' ? SCR.scout() : SCR.camp();
  if (KIND === 'shop') { if (V.step === 'pack') return packScr();
    if (V.step === 'trade' || V.step === 'tswap') return SCR.trader();
    if (V.step === 'swap') return swapScr(V.swap);
    if (V.step === 'cut') return cutScr(V.cut);
    if (V.step === 'scout') return SCR.scout();
    return SCR.shop(); }
  if (KIND === 'arcade') { if (V.step === 'offer') return offerScr({ title: 'Arcade', crumb: 'ARCADE', head: arcHead, cards: arcadeOffer(), next: 'Next you choose the card it replaces. That card goes to your Side Deck.', skip: 'offerback' });
    if (V.step === 'swap') return swapScr({ title: 'Arcade', crumb: 'ARCADE', head: arcHead, get: arcadeOffer()[V.pick].id, giveCap: sideRoom() > 0 ? 'To your Side Deck' : 'To your Binder', ok: 'Cut and add', verb: 'cut', step2: 'Make room: pick a card to cut' });   // the same words as the prize's Make room screen (2026-12-15 playtest)
    return (SCR[V.g] || SCR.arcade)(); }
  return (SCR[KIND] || SCR.shop)(); }

/* ---------- drawing ---------- */
export function prepareStopStyles() { if (CSS) return; CSS = true; const v = new URL(import.meta.url).search;
  if (!document.querySelector('link[data-gstops]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/gauntlet-stops.css' + v; l.dataset.gstops = '1'; document.head.appendChild(l); } }
function draw() { if (RUN?.rn && ROAD) return ROAD.draw(); const v = view(), stage = document.getElementById('stage'); let sec = document.getElementById('s-gstop');
  const fresh = !sec;
  if (!sec) { sec = document.createElement('section'); sec.id = 's-gstop'; sec.className = 'screen on'; const under = document.getElementById('s-gauntlet'); if (under && under.parentNode === stage) under.after(sec); else stage.appendChild(sec); }
  const keepY = sec.dataset.sbk === KIND + ':' + (V.step || '') ? (sec.querySelector('.pm-scroll,.sb-main') || {}).scrollTop : 0;
  sec.classList.add('skrun', 'gmap'); sec.dataset.step = PH() ? 'pools' : 'map'; sec.dataset.sbk = KIND + ':' + (V.step || ''); sec.dataset.inside = OWN() ? '' : INSIDE[KIND] || '';
  const face = KIND === 'shop' && OWN() ? (V.step === 'scout' ? 'scout' : 'camp') : KIND === 'shop' && V.step === 'scout' ? 'scout' : KIND === 'shop' && (V.step === 'trade' || V.step === 'tswap') ? 'trader' : KIND;   // the Scout's page inside the Card Shop wears the Scout's picture
  const cls = `sbx sbxB sbk-${face} ${v.cls || ''}`, bgs = bg(), pic = banner(face);
  sec.innerHTML = PH()
    ? `${bgs}<div class="skh ${cls} pmx">${self.lrBar({ title: 'Gauntlet', back: 'data-a="hback"', cls: 'sbhd' })}<div class="pm-top"><div class="pm-bar">${strip()}</div></div><div class="pm-scroll sb-ps" id="pmScroll">${pic}${v.main}</div><div class="pm-go">${v.go}</div></div>`
    : `${bgs}${head(v.title, v.crumb)}<div class="skh ${cls}"><div class="sb-main">${v.main}</div><div class="sbx-side">${pic}${v.side}</div></div>`;
  if (keepY) { const sc = sec.querySelector('.pm-scroll,.sb-main'); if (sc) sc.scrollTop = keepY; }
  if (!sec.dataset.sbw) { sec.dataset.sbw = '1'; sec.addEventListener('click', onClick); addEventListener('keydown', stakeKey); }
  self.lrBarSync?.(); fitWiz(sec);
  if (fresh) walkIn(sec); }
/* the Time Wizard's table holds the coin, the result, the next flip and the stake strip; after a win the web layout ran past the table and cut off
   the stake strip (Zack, 2026-12-16: "the pick your stake thing is still cut off at the bottom"). Shrink the table's content to fit when it runs over. */
function fitWiz(sec) { const f = !PH() && sec.querySelector('.ar-felt.fwz'), w = f && f.querySelector('.ar-wz'); if (!w) return; w.style.zoom = '';
  const room = f.clientHeight - 10, h = w.offsetHeight + (parseFloat(getComputedStyle(w).paddingTop) ? 0 : 0); if (h > room) w.style.zoom = Math.max(.72, room / h).toFixed(3); }
/* the walk-in (visual-design's WALK-IN.md, Zack 2026-12-13: "Walk-in only"): a new stop opens on its room at full brightness with a name plate,
   then after about a second the panel and header slide up and the wash fades in. A click, tap or key skips it; reduced motion skips it. */
const PLATE = { 'card-shop': ['Riverside Mall', 'Card Shop'], trader: ['Take 1 of his 3 cards, give 1 back', 'The Trader'], arcade: ['Graceful Dice runs the tables', 'Arcade'] };
function walkIn(sec) {
  const inn = INSIDE[KIND], pl = PLATE[inn]; if (!pl || OWN() || KIND === 'scout' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  /* start hidden with no transition, so the panel never slides down first (Zack, 2026-12-13: "needs to start hidden then slide up") */
  sec.classList.add('wnt', 'walkin'); void sec.offsetHeight; requestAnimationFrame(() => sec.classList.remove('wnt')); const d = document.createElement('div'); d.className = 'sbplate'; d.innerHTML = `<small>${pl[0]}</small><b>${pl[1]}</b>`; sec.appendChild(d);
  let t = 0, ended = false; const go = () => { if (ended) return; ended = true; clearTimeout(t);   /* ends once, always lets taps through again (a redraw that reset the class left the tap blocker on: Zack, 2026-12-13 "cant click any options on arcade screen") */ sec.classList.remove('walkin'); sec.classList.add('walked'); setTimeout(() => sec.classList.remove('walked'), 700); d.classList.add('out');
    setTimeout(() => d.remove(), 400); removeEventListener('keydown', key, true); sec.removeEventListener('pointerdown', tap, true); };
  const key = e => { e.preventDefault(); e.stopPropagation(); go(); }, tap = e => { e.preventDefault(); e.stopPropagation(); go(); };
  addEventListener("keydown", key, true); sec.addEventListener("pointerdown", tap, true); t = setTimeout(go, 2200);   // 2.2 s so the room can be seen (Zack, 2026-12-13: "longer time once entering checkpoint")
}
/* the stop's layer comes off the stage and the caller hears about it: finished is true once the road has moved on */
function close(finished, then) { const run = RUN, d = DONE, sec = document.getElementById('s-gstop'); V = {}; RUN = null; DONE = null; if (sec) sec.remove(); if (d) d(run, !!finished, then); }
/* Home, Friends or Settings pressed in the bar: the layer goes and the run stays at this stop: the Gauntlet opens on its map, with the stop's key still there */
export function dropStop() { const sec = document.getElementById('s-gstop'); if (!sec) return; V = {}; RUN = null; DONE = null; sec.remove(); }
const go = (step, more) => { V = Object.assign({ bet: V.bet, g: V.g, stake: V.stake }, more || {}, { step }); draw(); };

/* ---------- actions ---------- */
/* Leaving the road's current stop moves the road on. A stop opened by name that isn't the road's current stop leaves the road alone.
   (The first build ran the shop on into Scout and the Arcade into the Trader; Scout now lives in the Card Shop and the Trader is its own stop.) */
const norm = k => k === 'pack' || k === 'scout' || k === 'cut' || k === 'trader' ? 'shop' : k;   // 'trader' (old saves): the Card Shop's Trade a card
const roadKind = () => norm((R().here(RUN) || {}).s);   // at a fork, the side the player took
function leave() { const run = RUN, fin = ROADED && roadKind() === KIND; V = {}; if (fin) { if (KIND === 'rest') run.back = null; else run.back = { at: run.stop, kind: KIND }; R().next(run); } close(fin); }   // run.back lets the map offer a way back in until the next duel starts (Zack, 2026-12-16)
function cutCard(id) { if (RUN.deck.main.length <= R().MAIN) return false; if (!R().removeCard(RUN, id)) return false; R().toSide(RUN, id); return true; }   // a full Side Deck sends it to the Binder
/* a new card goes into the Main Deck and the chosen card comes out: to the Side Deck (take and swap), or away for good (the Trader keeps it) */
function swapIn(inId, outId, gone) { R().addCard(RUN, inId, outId); if (!gone) R().toSide(RUN, outId); }
function onClick(e) {
  if (!RUN || !e.target.isConnected) return;
  // Store each synchronous purchase, roll or trade with its result.
  const action=e.target.closest('[data-a]')?.dataset.a?.split(':')[0];
  if (['leave','hback','sidedeck','back','pause'].includes(action)) return stopAction(e);
  return R().batch(RUN,()=>stopAction(e));
}
function stopAction(e) { const z = e.target.closest('[data-z]'), t = e.target.closest('[data-a]'); if (!RUN) return;
  const c = e.target.closest('[data-c]'); if (c) { const x = document.querySelector(c.dataset.c); if (x) x.click(); return; }   // the header's Full screen and Settings keys press the game's own, like every skin header
  if (!t || (z && t.contains(z) && !t.matches('.sb-of'))) { if (z) E.zoom(F(), z.dataset.z); return; }
  if (t.disabled) return; const [a, arg] = t.dataset.a.split(':'), n = +arg, PR = shopPrices();
  /* phone back key (Zack, 2026-12-13: "Clicking back on any of these screens should take you to last screen"): a machine goes back to the
     Arcade, a step inside a stop goes back to that stop, and only the stop's own first screen goes to the map */
  if (a === 'hback') { const sec = document.getElementById('s-gstop'), b = sec && [...sec.querySelectorAll('[data-a]')].find(x => /^(arc:lobby|cutback|offerback|swapback)$/.test(x.dataset.a) && !x.classList.contains('pm-bk'));
    if (b) { b.click(); return; } if (KIND === 'shop' && !OWN()) finishPack(); return leave(); }
  /* the Map key counts the visit the same as Leave (Zack, 2026-12-15: "if you click back out of Card Shop or Arcade, the top left one... it won't count that you were in there") */
  if (a === 'map') { if (KIND === 'shop' && !OWN()) finishPack(); return leave(); }
  if (a === 'deck') {
    const here = RUN;
    const editable = KIND === 'shop' && (!V.step || V.step === 'main' || V.step === 'pack');
    return E.seeDeck(here, editable ? () => { if (RUN === here) close(false, 'edit'); } : null);
  }
  if (a === 'sidedeck') { if (!RUN.side.length) return; return close(false, 'edit'); }   // the run's deck editor swaps Side Deck cards; Back returns here
  if (a === 'rest') { const rs = restSt(), max = RUN.mode === 'hardcore' ? 1 : 3; if (rs.used || RUN.lives >= max) return; rs.used = true; RUN.lives++; keep(); return draw(); }
  if (KIND === 'rest' && !restDone()) {   // the rest stop before a boss: one thing for free, then you walk on
    const s = restAt(); if (a === 'r1' && !OWN()) return go('cards');
    if (a === 'r2') { RUN.ready = R().way(RUN).findIndex((x, i) => i > SI() && x.boss); s.did = 'ready'; keep(); E.sfx('win'); return leave(); }
    if (a === 'r3') { if (RUN.lives >= (RUN.mode === 'hardcore' ? 1 : 3)) return; RUN.lives++; s.did = 'life'; keep(); E.sfx('win'); return leave(); }
    if (a === 'rbuy') { const x = restCards()[n]; if (!x || !canOwn(x.id) || !R().spend(RUN, PR[x.r])) return draw(); s.did = 'card'; s.got = x.id; R().addCard(RUN, x.id); keep(); E.sfx('coin'); return RUN.deck.main.length > R().MAIN ? go('cut', { cut: { title: 'Make room', skip: 'leave', skipLab: 'Keep them all' } }) : leave(); } }
  if (a === 'leave') { if (KIND === 'shop' && !OWN()) finishPack(); return leave(); }
  E.sfx('click');
  /* Card Shop */
  /* buying takes two taps: the first arms the price, the second spends (2026-12-15 playtest: the price sits under the card art, so a player reaching to read a card could buy it) */
  if (a === 'buy' && V.arm !== n) { V.arm = n; return draw(); }
  if (a !== 'buy' && V.arm != null) V.arm = null;
  if (a === 'buy') { V.arm = null; const s = shopSt(), x = shelf()[n]; if (!x || s.bought.includes(n) || !canOwn(x.id) || !R().spend(RUN, PR[x.r])) return draw(); s.bought.push(n); s.last = x.id; R().addCard(RUN, x.id); keep(); return draw(); }
  if (a === 'cutnext') return go('cut', { cut: { title: 'Cut a card', crumb: 'CARD SHOP', cost: 'After your buy', skip: 'cutback', skipLab: 'Back' } });
  if (a === 'cutskip') { shopSt().last = null; keep(); return draw(); }
  if (a === 'cutback') return go('main');
  if (a === 'remove') { if (RUN.tickets < PR.remove || RUN.deck.main.length <= R().MAIN) return; return go('cut', { cut: { title: 'Remove a card', crumb: 'CARD SHOP', cost: `${PR.remove} Credits`, skip: 'cutback', skipLab: 'Back', pay: PR.remove } }); }
  if (a === 'trade') { if (RUN.tickets < trCost()) return draw(); go('trade'); return kariTrade(); }
  if (a === 'restock') { if (!R().spend(RUN, PR.restock)) return draw(); const s = shopSt(); s.n++; s.bought = []; s.last = null; keep(); return draw(); }
  if (a === 'life') { if (RUN.mode !== 'casual' || RUN.lives >= 3 || !R().spend(RUN, PR.secondChance)) return draw(); RUN.lives++; keep(); return draw(); }
  if (a === 'buypack') { const free = freeNow(); if (!free && !R().spend(RUN, PR.pack)) return draw(); if (free) freeSt().used = true;
    const s = shopSt(); s.packs = (s.packs || 0) + 1; s.open = true; s.freeOpen = free; keep(); go('pack'); return RUN.rn && ROAD ? ROAD.fx() : packFx(); }
  /* packs */
  if (a === 'swapin') { return go('swap', { pick: n, swap: { title: 'Your pack', crumb: 'CARD SHOP', head: () => `<div class="sb-ph"><span class="sb-pic">${I('pack')}</span><div><b>Swap it in</b><span>The card you take out goes to your ${sideRoom() > 0 ? 'Side Deck' : 'Binder'}.</span></div></div>`, get: packCards()[n].id, giveCap: 'You cut', ok: 'Confirm swap', verb: 'take out' } }); }
  if (a === 'packdone' || a === 'packbinder') { if (V.step !== 'pack') return; finishPack(a === 'packbinder'); return go('main'); }
  /* Scout */
  if (a === 'scout') { const o = oppAt(nextIdx()); if (!o) return draw(); if (!scoutSeen(o)) { if (!R().spend(RUN, PR.scout)) return draw(); st(`scout:${o.i}`, { seen: false }).seen = true; keep(); } return go('scout'); }
  if (a === 'scoutsee') return go('scout');
  /* Arcade */
  if (a === 'arc') return go('main', { g: arg === 'lobby' ? null : arg });
  if (a === 'dbet') { V.bet = n; return draw(); }
  if (a === 'droll') return diceRoll();
  if (a === 'six' && OWN() && arg !== 'coins') return draw();
  if (a === 'six') { const r = cur('dice'); if (!r || r.d !== 6 || r.six) return draw(); r.six = arg; if (arg === 'coins') { r.coins = boosted(HALF(3 * r.bet)); R().addCoins(RUN, r.coins); } keep(); return arg === 'pick' ? go('offer') : draw(); }
  if (a === 'skipspin') return V.finishSpin?.();
  if (a === 'spin') return spin();
  if (a === 'winfo') { V.winfo = !V.winfo; return draw(); }
  if (a === 'wst') { V.stake = arg; return stakeDraw(); }
  if (a === 'wpk2') { V.stake = arg; V.wall = false; return stakeDraw(); }
  if (a === 'wall') { V.wall = !V.wall; return stakeDraw(); }
  if (a === 'wsc') { const el = document.querySelector('#s-gstop .ar-stakes'); if (el) el.scrollBy({ left: n * el.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (a === 'flip') return flip(arg);
  if (a === 'wpk') { V.wp = arg === 'c' ? 'c' : n; return draw(); }
  if (a === 'wtake') return wizTake();
  if (a === 'pbuy') return prizeBuy(n);
  if (a === 'pshuf') return prizeShuffle();
  if (a === 'uinfo') {
    const p = prizes()[arg], run = RUN, view = V;
    if (!p || document.querySelector('.askd:not([data-leaving])')) return;
    const purchase = t.classList.contains('ar-pu'), enough = COINS() >= p.c;
    const price = purchase && !enough ? ` Need ${p.c - COINS()} more Coins.` : '';
    const buy = purchase && enough;
    E.ask(arg==='core'?`Core Redraft · ${p.s} Main cards go to your Binder. ${RUN.coreCredit||0} pending.${price}`:`${p.t}. ${p.s}. Equip before a duel. Lasts ${duration(arg)}. In bag: ${RUN.bag?.[arg] || 0}.${price}`,
      buy ? `Buy · ${p.c} Coins` : null, buy ? 'Cancel' : 'Close').then(ok => {
      if (ok && buy && RUN === run && V === view && t.isConnected) R().batch(run, () => upBuy(arg));
    });
    return;
  }
  if (a === 'arcpick') return OWN() ? draw() : go('offer');
  if (a === 'offerback') return go('main');
  /* offers and the deck grid */
  if (a === 'offer') { if (e.target.closest('[data-zz]') && V.pick === n) return E.zoom(F(), e.target.closest('[data-zz]').dataset.zz); V.pick = n; return draw(); }
  if (a === 'offernext') { if (V.pick == null) return; return go(KIND === 'shop' ? 'tswap' : 'swap', { pick: V.pick }); }
  if (a === 'dsel') { V.dsel = V.dsel === n ? null : n; return draw(); }
  if (a === 'swapback') { if (KIND === 'shop' && V.step === 'tswap') return go('trade', { pick: V.pick }); if (KIND === 'shop') return go('pack'); return go(KIND === 'arcade' ? 'offer' : 'main', { pick: V.pick }); }
  if (a === 'swapok') { const ids = sortDeck(RUN.deck.main), out = V.dsel != null ? ids[V.dsel] : null; if (out == null) return;
    if (KIND === 'shop' && (V.step === 'trade' || V.step === 'tswap')) { const c = traderOffer()[V.pick], cost = trCost(c); if (!c || !R().spend(RUN, cost)) return go('trade'); swapIn(c.id, out, true); trSt().n++; keep(); return go('trade', { traded: true }); }
    if (KIND === 'arcade') { const c = arcadeOffer()[V.pick], src = pickSrc(); swapIn(c.id, out); if (src) { src.took = true; src.tookId = c.id; } keep(); return go('main'); }
    const c = packCards()[V.pick]; swapIn(c.id, out); packSt().in.push(V.pick); keep(); return go('pack'); }
  if (a === 'cutok') { const ids = sortDeck(RUN.deck.main), id = V.dsel != null ? ids[V.dsel] : null; if (id == null) return;
    const c = V.cut || {}; if (c.pay && !R().spend(RUN, c.pay)) return go('main'); cutCard(id); if (KIND === 'rest') { keep(); return leave(); } shopSt().last = null; keep(); return go('main'); }
}
/* Kari's line the first time a player opens Trade a card (guide-character.md) */
function kariTrade() { try { if (RUN?.rn || !K.kariOn() || K.seen('stop:trade')) return; K.mark('stop:trade');
  setTimeout(() => K.say({ hole: document.querySelector('#s-gstop .sb-offers') || null, w: 640, lines: ['Trade a card swaps one of your cards for one of his three, and one of them is always a <b>Super Rare</b>. Rarer cards cost more: a Super Rare costs <b>' + TRCOST.SR + ' Credits</b>, a Rare <b>' + TRCOST.R + '</b>.'], btns: [{ k: 'ok', t: 'Got it' }] }), 320); } catch (e) {} }
/* a pack's cards that were not swapped in go to the Side Deck while it has room; this runs once per pack */
function finishPack(binderOnly = false) { const k = 'st:' + packKey(); if (!(k in RUN.pend) && !((packKey() + ':cards') in RUN.pend)) return; const p = packSt(); if (p.done) return;
  const cards = RUN.pend[packKey() + ':cards'] || []; cards.forEach((c, i) => { if (!p.in.includes(i)) (!binderOnly && RUN.side.length < R().SIDE_MAX ? RUN.side : RUN.binder).push(String(c.id)); }); p.done = true; shopSt().open = false; keep(); }

const restAt = () => st(`rest:${SI()}:one`, { did: null }), restDone = () => !!restAt().did;
const restCards = () => R().rollOnce(RUN, `rest:${SI()}:cards`, () => { const used = new Set(); return ['R', 'SR', 'UR'].map(r => pull(r, used)).filter(Boolean); });
Object.assign(stopApi, { restAt, restCards, buyUp: k => R().batch(RUN, () => upBuy(k)) });
export function openStop(kind, run, done, o) { if (!E || !run) return null; prepareStopStyles(); RUN = run; DONE = typeof done === 'function' ? done : null; V = {};
  AT = o && o.at != null ? o.at : null;   // o.at: go back into the stop at that road index (Zack, 2026-12-16: "they should still get the option to go back into the checkpoint")
  const rk = AT != null ? '' : roadKind(); KIND = STOP_KINDS.includes(kind) ? norm(kind) : rk || 'shop'; if (run.rn && kind === 'rest') KIND = 'rest'; ROADED = AT == null && KIND === rk;
  if (KIND === 'shop' && !(run.start === 'own')) { const f = freeSt(); if (f.at == null) { f.at = SI(); keep(); }   // the run's first Card Shop carries the free pack
    if (shopSt().open) V.step = 'pack';   // a reload with a pack still open comes back to it
    else if (kind === 'scout') V.step = 'scout';
    else if (kind === 'trader') V.step = 'trade'; }
  if (KIND === 'rest' && run.rn && restAt().did === 'card' && RUN.deck.main.length > R().MAIN) { V.step = 'cut'; V.cut = { title: 'Make room', skip: 'leave', skipLab: 'Keep them all' }; }   // a reload after buying comes back to making room
  draw(); return run.rn && ROAD ? run : document.getElementById('s-gstop'); }
export const STOP_KINDS = ['shop', 'pack', 'arcade', 'cut', 'trader', 'scout'];
