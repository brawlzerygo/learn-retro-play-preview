/* The Shadow Realm's cards: the core and the draft, the monsters' decks, the cards you win, buy and find, and which cards to trade out. Every roll happens once and is saved
   on the run under the place it belongs to (rollOnce), so going back and forth or reloading never changes it. C: the Gauntlet's own card helpers. */
import * as A from './adventure.js?v=1277&b=1798868486';
import { rollOnce, rnd, shuffle, levelOf } from './gauntlet-run.js?v=1277&b=1798868486';
import { poolOf } from './adventure-pools.js?v=1277&b=1798868486';
import { deckOf, summonable, tierOf, TUNERS, ANY_TUNERS } from './adventure-decks.js?v=1277&b=1798868486';

let C = null; export const setCards = c => { C = c; };
const low = r => (+r.lv || 0) <= 4;
const S = String, uniq = a => [...new Set(a.map(S))];
const kind = (f, id) => { const r = C.rec(f, id) || {}; return C.mon(r) ? 'm' : r.k === 'trap' ? 't' : 's'; };
const counts = a => { const m = new Map(); for (const id of a) m.set(S(id), (m.get(S(id)) || 0) + 1); return m; };
const limit = (f, id) => Math.min(poolOf(f).rare.has(S(id)) ? 1 : 3, C.G.LIMIT(C.rec(f, id)) || 0);
/* whole: every Main Deck card of the pool's format that our engine plays. plain: the ones in the card pool */
const plain = f => { const k = 'q:' + f; if (CACHE.has(k)) return CACHE.get(k); const a = poolOf(f).all, l = whole(f).filter(r => a.has(S(r.id))); if (C.G.cardsReady()) CACHE.set(k, l); return l; };
const whole = f => { const k = 'p:' + f; if (CACHE.has(k)) return CACHE.get(k); const l = C.G.FM[f].cards.filter(r => r && !r.cl && r.k !== 'token' && !C.isRit(r) && !C.G.isExtraK(r) && C.G.LIMIT(r) > 0 && C.G.playable(f, r.id)); if (C.G.cardsReady()) CACHE.set(k, l); return l; };
const CACHE = new Map();
const byName = (f, n) => { const l = whole(f), r = l.find(r => r.n === n) || l.find(r => r.n === n + ' (Archfiend)'); return r ? S(r.id) : null; };
/* a monster's own list may hold a Ritual Monster and its Ritual Spell, or a Fusion Monster (which goes to the Extra Deck): nothing else in this file deals them */
const ownCard = (f, n) => byName(f, n) || (r => r ? S(r.id) : null)(C.G.FM[f].cards.find(r => r && r.n === n && !r.cl && C.G.LIMIT(r) > 0 && C.G.playable(f, r.id)));
const weigh = (list, w) => list.map(x => [x, Math.pow(rnd(), 1 / Math.max(.05, w(x)))]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
/* the Spells and Traps real decks of the format play that fit any deck, never the ones that lock a player out */
const staples = f => plain(f).filter(r => !C.mon(r) && C.anyDeck(r) && !poolOf(f).rare.has(S(r.id)) && !C.isLock(f, r.id) && C.useOf(f).has(S(r.id)));

/* Harpie Lady 1, 2, 3 and Cyber Harpie Lady all count as Harpie Lady, so a deck holds 3 of them between them */
/* ---------- a monster's deck: as many cards as the realm plays with (20, 30, 40), built around its own, matched to the strength of the deck you drafted ---------- */
const POWER = [.92, 1.02, 1.15];   // by realm stage; Hardcore adds .08
const HARD_UP = [.1, .22, .3, .3];   // what a Hard house adds, by realm of the run (2026-12-27: a new deck won only 3 in 10 against an early Hard house at .3)
const TILT = { sogen: -.35, sky: .15, pande: .25, dragon: .12 };   // realms whose own cards make a deck better or worse than its strength says (781 measured duels, 2026-12-27: Sogen 32% won, Sanctuary 75%, Pandemonium 72%, Dragon Ravine 67%, all realms 56%; after: 57, 62, 65 and 68%)
export function opponent(run, stop) {
  const st = run.road[stop], m = A.monsters[st.d]; if (!m?.deck) return null;
  return rollOnce(run, `opp:${stop}:${st.d}`, () => {
    const f = run.fmt, R = A.realms[st.realm], main = [], n = id => main.filter(x => x === id).length, lady = id => /^(Harpie Lady( [123])?|Cyber Harpie Lady)$/.test(C.rec(f, id)?.n || ''), high = id => !!C.mon(C.rec(f, id) || {}) && !low(C.rec(f, id)), room = id => n(id) < limit(f, id) && !(high(id) && id !== S(m.id) && main.filter(high).length >= Math.round(A.sizeOf(run) / 5)) && !(lady(id) && main.filter(lady).length >= 3), cnt = k => main.filter(id => kind(f, id) === k).length;
    const D = deckOf(st.d, m.deck, st.realm, f, Math.min(3, run.adventure.leg || 0), st.boss), all0 = D.names.map(x => ownCard(f, x)).filter(Boolean), tuner = id => !!C.rec(f, id)?.tu, isX = id => C.G.isExtraK(C.rec(f, id)),  own = all0.filter(id => !isX(id)), keep = new Set(own), heart = new Set(own.slice(0, 7)), N = A.sizeOf(run), GOAL = N === 40 ? { m: 20, s: 11, t: 9 } : N === 30 ? { m: 16, s: 8, t: 6 } : { m: 12, s: 5, t: 3 };
    own.forEach((id, i) => { const c = Math.min(limit(f, id), S(m.id) === id ? (N < 40 ? 2 : 3) : N < 30 ? 1 : i < 5 || tuner(id) ? 2 : kind(f, id) === 'm' ? 1 : 2); for (let k = 0; k < c && room(id) && cnt(kind(f, id)) < GOAL[kind(f, id)]; k++) main.push(id); });
    const use = r => C.useOf(f).get(S(r.id)) || 0, mons = weigh(plain(f).filter(r => C.mon(r) && !poolOf(f).loose.has(S(r.id)) && (R.fill || R.cards)(r)), r => (low(r) ? 2 : .4) * (1 + use(r)) * (.5 + (+r.atk || 0) / 1500)), st1 = weigh(staples(f), r => 1 + use(r));
    const add = (list, k) => { for (let pass = 0; pass < 3 && cnt(k) < GOAL[k]; pass++) for (const r of list) { const id = S(r.id); if (cnt(k) >= GOAL[k]) break; if (kind(f, id) === k && n(id) <= pass && room(id)) main.push(id); } };
    add(mons, 'm'); add(st1, 's'); add(st1, 't'); for (const k of ['s', 't', 'm']) for (const r of st1.concat(mons)) { if (main.length >= N) break; const id = S(r.id); if (kind(f, id) === k && room(id)) main.push(id); }
    /* the filler moves toward the power target first; in a small deck the strongest of its own cards can go too, never the monster itself */
    if (run.p0 == null) run.p0 = (pow(f, run.deck.main) || 30) / (run.deck.main.length || 20);   // the strength of one card of the deck you drafted
    const tgt = run.p0 * N * (1 + .25 * (run.adventure.leg || 0)) * (POWER[st.stage] + (st.elite ? HARD_UP[Math.min(3, run.adventure.leg || 0)] : 0) + (TILT[st.realm] || 0) + (run.mode === 'hardcore' ? .08 : 0)), all = st1.concat(mons);
    for (let g = 0; g < 60; g++) { const d = tgt - pow(f, main); if (Math.abs(d) < tgt * .03) break;
      const out = main.filter(id => !keep.has(id) || (N < 40 && d < 0 || TILT[st.realm]) && !heart.has(id) && !tuner(id) && id !== S(m.id)).sort((a, b) => keep.has(a) - keep.has(b) || (C.cardPow(f, a) - C.cardPow(f, b)) * (d > 0 ? 1 : -1)); let done = 0;
      for (const o of out) { const to = all.find(r => { const id = S(r.id); return kind(f, id) === kind(f, o) && room(id) && n(id) < 2 && (d > 0 ? C.cardPow(f, id) > C.cardPow(f, o) : C.cardPow(f, id) < C.cardPow(f, o)); }); if (to) { main[main.indexOf(o)] = S(to.id); done = 1; break; } }
      if (!done) break; }
    /* only what this deck can really summon goes in the Extra Deck */
    const recs = main.slice(0, N).map(id => C.rec(f, id)), extra = [...all0.filter(isX).flatMap(id => [id, id]), ...D.extra.map(x => ownCard(f, x)).filter(id => id && summonable(C.rec(f, id), recs)).slice(0, D.size)];
    return { name: m.name, main: main.slice(0, N), extra };
  });
}
const pow = (f, main) => main.reduce((a, id) => a + C.cardPow(f, id), 0);
export const level = (run, stop) => levelOf(run, stop);

/* ---------- cards you can win: two that fit your deck and one from the realm ---------- */
const have = run => counts([...run.deck.main, ...run.side, ...run.binder]);
export const limitOf = (run, id) => limit(run.fmt, id) + (run.adventure?.limit === S(id) ? 1 : 0);
/* what this run can offer: the cards of the deck type you chose, a second type's where yours is small, and the ones any deck plays */
const mine = (run, r) => { const t = typeOf(run.fmt, run.theme); return !t || t.own.has(S(r.id)) || t.more.has(S(r.id)); }, offered = (run, r) => mine(run, r) || poolOf(run.fmt).any.has(S(r.id)) && (!C.mon(r) || low(r));
function pool(run, cap, skip) { const f = run.fmt, h = have(run); return plain(f).filter(r => { const id = S(r.id); return !skip.includes(id) && !C.isLock(f, id) && C.RORD[C.rarityOf(f, id)] <= cap && (h.get(id) || 0) < limitOf(run, id); }); }
const better = (f, r) => C.cardPow(f, r.id) * 2 + Math.min(8, C.useOf(f).get(S(r.id)) || 0) + (C.mon(r) ? (+r.atk || 0) / 900 : 0) - (C.mon(r) && (+r.lv || 0) > 6 ? 3 : 0);
const draw = (f, list) => { const top = list.slice().sort((a, b) => better(f, b) - better(f, a)).slice(0, Math.max(6, Math.ceil(list.length / 2))), r = weigh(top, r => Math.max(.2, better(f, r)))[0]; return r ? S(r.id) : null; };
/* a Spell or Trap is only offered to a deck it does something in: one that names an Attribute needs 5 monsters of it, Terraforming a Field Spell, and so on.
   Cards of the deck type you chose are left alone (2026-12-27: Salvage, Solidarity and Terraforming filled decks that couldn't use them) */
const ATTR = /\b(WATER|FIRE|WIND|EARTH|DARK|LIGHT)\b/g;
export function works(run, r) {
  if (!r || C.mon(r) || typeOf(run.fmt, run.theme)?.own.has(S(r.id))) return true;
  const l = run.deck.main.map(id => C.rec(run.fmt, id)).filter(Boolean), ms = l.filter(q => C.mon(q)), most = Math.max(0, ...counts(ms.map(q => q.r)).values());
  if (r.n === 'Terraforming') return l.some(q => q.sub === 'Field');
  if (r.n === 'Solidarity') return most >= ms.length * .8;
  if (r.n === 'One for One') return ms.some(q => +q.lv === 1);
  if (r.n === 'Future Fusion' || r.n === 'Burial from a Different Dimension') return false;
  const said = [...(r.tx || '').matchAll(/"([^"]+)"/g)].map(m => m[1]).filter(q => q !== r.n); if (said.length && l.filter(q => said.some(w => q.n.includes(w))).length < 2) return false;   // it works with named cards, and this deck has none
  const at = (r.tx || '').match(ATTR); return !at || ms.filter(q => at.includes(q.a)).length >= 5;
}
function fits(run, n, cap, skip = []) {
  const f = run.fmt, out = [], want = ['m', 'st', 'm'];
  for (let i = 0; i < n; i++) { const p = pool(run, cap, [...skip, ...out]).filter(r => offered(run, r) && !DULL.has(r.n) && works(run, r)), ms = p.filter(r => C.mon(r) && mine(run, r)), sp = p.filter(r => !C.mon(r)), id = draw(f, want[i % 3] === 'm' && ms.length ? ms : sp.length ? sp : p); if (id) out.push(id); }
  return out;
}
/* a realm's Spell or Trap: about the realm's monsters, and any card it names belongs to the realm too (Madolche Ticket says Fairy, but it isn't a Sanctuary card) */
const ofRealm = (R, r) => R.words.test(r.tx || '') && ([...(r.tx || '').matchAll(/"([^"]+)"/g)].map(m => m[1]).filter(q => q !== r.n).every(q => R.words.test(q)));
function realmCard(run, stop, cap, skip) {
  const f = run.fmt, st = run.road[stop], R = A.realms[st.realm], d = st.d && A.monsters[st.d]?.deck ? opponent(run, stop) : null, own = d ? uniq(d.main) : [], p = pool(run, 3, skip), of = r => C.mon(r) ? R.cards(r) : ofRealm(R, r);
  const mine = st.d && p.find(r => S(r.id) === S(A.monsters[st.d].id)); if (mine && (st.boss || rnd() < .5)) return S(mine.id);   // now and then, and always for a boss: the monster itself
  const deck = p.filter(r => own.includes(S(r.id)) && of(r)), any = p.filter(r => of(r) && C.RORD[C.rarityOf(f, r.id)] <= cap); return draw(f, deck.length ? deck : any.length ? any : p);
}
const cap = st => st.boss ? 3 : st.stage + 1;
const item = (f, id, from) => ({ id, r: C.rarityOf(f, id), from });
/* the famous cards the format bans: one is found in each run, among what the boss of the first, second or third realm holds. Only one that works in your deck */
const NEVER = new Set(['Metamorphosis', 'Tsukuyomi']), LD = new Set(['Black Luster Soldier - Envoy of the Beginning', 'Chaos Emperor Dragon - Envoy of the End']);
export const finds = run => { const f = run.fmt, P = poolOf(f); return C.G.FM[f].cards.filter(r => r && !r.cl && P.rare.has(S(r.id)) && C.G.LIMIT(r) === 0 && !C.G.isExtraK(r) && !NEVER.has(r.n) && C.G.playable(f, r.id) && (LD.has(r.n) ? run.theme === 'Chaos' : !C.mon(r) || low(r) && !/HERO/.test(r.n) || mine(run, r))); };
function once(run, st) { if (!st.boss) return null; const leg = rollOnce(run, 'once', () => Math.floor(rnd() * 3)); if (run.adventure.leg !== leg) return null; return rollOnce(run, 'once:card', () => { const r = shuffle(finds(run))[0]; return r ? S(r.id) : null; }); }
export const prizes = run => { const stop = run.stop, st = run.road[stop], f = run.fmt; return rollOnce(run, `prize:${stop}:${A.atOf(run)}`, () => {
  const a = fits(run, 2 + (A.has(run, 'eye') ? 1 : 0), cap(st)), b = realmCard(run, stop, cap(st), a), x = once(run, st); if (x) a.shift(); return [...(x ? [item(f, x, 'once')] : []), ...a.map(id => item(f, id, 'deck')), ...(b ? [item(f, b, A.monsters[st.d]?.deck && uniq(opponent(run, stop).main).includes(b) ? 'them' : 'realm')] : [])]; }); };
/* the shop, and the one at the stop before a boss, which has better cards */
export const shop = run => { const stop = run.stop, f = run.fmt; return rollOnce(run, 'shop:' + stop, () => { const c = run.road[stop].rest ? 3 : 2, a = fits(run, 2, c), b = realmCard(run, stop, c, a); return [...a.map(id => item(f, id, 'deck')), ...(b ? [item(f, b, 'realm')] : [])].map(x => ({ ...x, cost: A.costOf(run, x.r) })).concat(run.road[stop].rest ? [] : shuffle(extraFor(run, Math.min(3, run.adventure.leg + 1))).slice(0, 1).map(r => ({ id: S(r.id), from: 'extra', ex: 1, cost: A.exCost(run, tierOf(f, r.n)) }))); }); };
/* ---------- your Extra Deck: one of three after the draft and after each boss, and one in every shop. Only cards your deck can Summon as it is, never one you have, and none stronger than the run allows (see TIERS) ---------- */
/* a Tuner that only works for some Synchro Monsters doesn't count */
const free = r => !(r.tu && /used as a Synchro Material|Synchro Material Monsters must/i.test(r.tx || '')), bodies = run => run.deck.main.map(id => C.rec(run.fmt, id)).filter(r => C.mon(r) && free(r));
/* how many pairs of cards in this deck make it: the offers lean to the ones that come up often */
const ways = (main, e) => { let n = 0; for (const t of main) if (t.tu) for (const r of main) if (!r.tu && +t.lv + +r.lv === +e.lv && summonable(e, [t, r])) n++; return n; };
const extraFor = (run, cap) => { const f = run.fmt, main = bodies(run), got = new Set(run.deck.extra.map(S)); const l = C.G.FM[f].cards.filter(r => r && !r.cl && !got.has(S(r.id)) && tierOf(f, r.n) > 0 && tierOf(f, r.n) <= cap && C.G.LIMIT(r) > 0 && C.G.playable(f, r.id) && summonable(r, main)); if (f !== 'edison') return l; const n = new Map(l.map(r => [r, ways(main, r)])), top = t => Math.max(0, ...l.filter(r => !t || tierOf(f, r.n) === t).map(r => n.get(r))), all = top(0), by = [0, 1, 2, 3].map(t => t && top(t)), good = l.filter(r => n.get(r) >= Math.max(by[tierOf(f, r.n)] / 2, all / 4));   // the ones that come up often, of each strength
  return good.length > 2 ? good : l; };
export const extras = run => { const a = run.adventure, f = run.fmt, cap = a.realm ? Math.min(3, a.leg + 2) : 1; return rollOnce(run, `extra:${a.realm ? run.stop : 'first'}`, () => {
  const l = shuffle(extraFor(run, cap)), out = [], fresh = r => !out.some(q => q.lv === r.lv && q.k === 'synchro'), add = l => { const r = l.find(r => !out.includes(r) && fresh(r)) || l.find(r => !out.includes(r)); if (r) out.push(r); };
  for (const t of [cap, cap, Math.max(1, cap - 1)]) add(l.filter(r => tierOf(f, r.n) === t)); while (out.length < 3 && out.length < l.length) add([...l].sort((x, y) => tierOf(f, y.n) - tierOf(f, x.n))); return out.map(r => S(r.id)); }); };
/* how this deck Summons it, in one line: the pair you have most copies of */
export const howTo = (run, id) => { const f = run.fmt, e = C.rec(f, id); if (e.k === 'xyz') return (e.tx || '').split(/\r?\n/)[0]; const ms = bodies(run); let best = null;
  for (const t of ms.filter(r => r.tu)) for (const r of ms) if (!r.tu && +t.lv + +r.lv === +e.lv && summonable(e, [t, r])) { const n = ms.filter(q => !q.tu && +q.lv === +r.lv).length; if (!best || n > best[2]) best = [t.lv, r.lv, n]; }
  return best ? `Level ${best[0]} Tuner + a Level ${best[1]} monster` : (e.tx || '').split(/\r?\n/)[0]; };
/* what the object in the room holds */
export function found(run) {
  const h = A.placeOf(run)?.hot, f = run.fmt, st = run.road[run.stop], R = A.realms[st.realm]; if (!h || ['perk', 'hand', 'lp'].includes(h.kind)) return null;
  return rollOnce(run, `hot:${run.stop}:${A.atOf(run)}`, () => { const p = pool(run, 3, []), pick = l => l.length ? draw(f, l) : null;
    return h.kind === 'equip' ? pick(p.filter(r => r.k === 'spell' && (/equip/i.test(r.sub || r.st || '') || /^Equip only|equipped monster/i.test(r.tx || '')))) || fits(run, 1, 2)[0]
      : h.kind === 'realm' ? pick(p.filter(r => C.mon(r) && R.cards(r))) : h.kind === 'rare' ? pick(p.filter(r => C.RORD[C.rarityOf(f, r.id)] >= 2 && offered(run, r))) || fits(run, 1, 3)[0] : fits(run, 1, 2)[0]; });
}
/* the three cards of your deck to trade first: same kind as the new one, weakest first, never your Signature card */
export function weakest(run, card) {
  const f = run.fmt, a = run.adventure, m = C.mon(C.rec(f, card) || {}), val = id => { const r = C.rec(f, id) || {}; return better(f, r) + (mine(run, r) ? 1.5 : 0); };
  const l = uniq(run.deck.main).filter(id => id !== S(card) && id !== S(a.sig)), same = l.filter(id => C.mon(C.rec(f, id) || {}) === m); return (same.length >= 3 ? same : l).sort((x, y) => val(x) - val(y)).slice(0, 3);
}
export const perkCards = (run, k) => uniq(run.deck.main).filter(id => { const n = C.G.LIMIT(C.rec(run.fmt, id)); return k === 'limit' ? n > 0 && n < 3 : n === 3; });

/* ---------- the deck you start with (Zack, 2026-12-25: "we don't want to give a strong core to start"): 6 plain monsters and 2 basic Traps of the type
   you choose, then 12 picks of 1 out of 3. No Limited cards, no board wipes, no cards the draft can't support, Commons and Rares only ---------- */
/* every deck type has its own modeled icon, never a card's art (Zack, 2026-12-25). The types, their lines and their cards come with the card pool */
export const types = f => poolOf(f).types;
const typeOf = (f, n) => poolOf(f).types.find(t => t.name === n), BASIC = ['Trap Hole', 'Reinforcements', 'Castle Walls', 'Jar of Greed', 'Shadow Spell', 'Raigeki Break'];
/* the Type and Attribute most of a deck type's monsters share, so its plain starters look the part even when no real deck plays them */
const look = (f, t) => { const l = whole(f).filter(r => C.mon(r) && t.own.has(S(r.id))), top = k => { const m = new Map(); for (const r of l) m.set(r[k], (m.get(r[k]) || 0) + 1); const [v, n] = [...m].sort((a, b) => b[1] - a[1])[0] || []; return n >= l.length * .6 ? v : null; }; const T = top('r'), Q = top('a'); return r => T ? r.r === T : Q ? r.a === Q : t.name === 'Chaos' ? r.a === 'LIGHT' || r.a === 'DARK' : false; };
const vanilla = r => r.k === 'normal';
const tuners = (f, name) => [...(TUNERS[name] || '').split('; '), ...ANY_TUNERS].map(n => n && byName(f, n)).filter(Boolean).slice(0, 2);
export const isTuner = (f, id) => !!C.rec(f, id)?.tu, tunersIn = run => run.deck.main.filter(id => isTuner(run.fmt, id)).length;
/* one Tuner in every ten cards keeps a Synchro deck working as it grows */
const short = run => run.fmt === 'edison' && tunersIn(run) < Math.round((run.deck.main.length + 9) / 10);
export function core(f, name) {
  const t = typeOf(f, name), suits = look(f, t), all = whole(f).filter(r => C.mon(r) && !r.tu && vanilla(r) && low(r) && C.G.LIMIT(r) === 3 && +r.atk >= 1200 && +r.atk <= 1800);
  const own = weigh(all.filter(r => t.own.has(S(r.id)) || suits(r)), r => (+r.atk || 0) / 400), rest = weigh(all.filter(r => !t.own.has(S(r.id)) && !suits(r)), r => (+r.atk || 0) / 400), out = [];
  for (const l of [own, rest]) for (let c = 0; c < 2; c++) for (const r of l) if (out.length < 6 && out.filter(x => x === S(r.id)).length <= c) out.push(S(r.id));
  const tr = shuffle(BASIC.map(n => byName(f, n)).filter(Boolean)), tu = f === 'edison' ? tuners(f, name) : []; if (tu.length) out.length = 6 - tu.length;   // in Synchro two of the six monsters are Tuners (Zack, 2026-12-27)
  return [...out.sort(), ...tu, ...tr.slice(0, 2)];
}
/* what a card is for, the word under it in the draft. A monster attacks, holds the line or helps with its effect; the rest protects you or is a trick */
const HOLD = /declares an attack|attacking monster|attack is declared|negate the attack|Battle Damage.{0,40}(?:0|zero)|not destroyed by battle|cannot be destroyed|(?:Normal|Flip|Special) Summon(?:s|ed).{0,80}destroy/i;
export const job = (f, id) => { const r = C.rec(f, id) || {}; return C.mon(r) ? (+r.def || 0) >= 1500 && (+r.def || 0) > (+r.atk || 0) || /not destroyed by battle|cannot be destroyed by battle/i.test(r.tx || '') ? 'Defender' : (+r.atk || 0) >= 1400 ? 'Attacker' : 'Helper' : r.sub !== 'Equip' && HOLD.test(r.tx || '') ? 'Protection' : 'Trick'; };
const NEEDS = /Fusion|Synchro|Xyz|Ritual|Extra Deck|cannot be Normal Summoned/i, WIPE = /destroy all|destroys all/i;
/* cards that do nothing in a small drafted deck: they need a deck built around them */
const DULL = new Set(['Reasoning', 'Monster Gate', 'Spell Reproduction', 'Spell Economics', 'Return from the Different Dimension', 'Return of the Different Dimension', 'A Feather of the Phoenix', 'Magician\'s Circle', 'Cold Wave', 'Tsukuyomi', 'Bazoo the Soul-Eater', 'Skull Servant', 'Amazoness Archer', 'Blast Held by a Tribute', 'Peten the Dark Clown', 'Iron Blacksmith Kotetsu', 'Magical Stone Excavation', 'Dimension Fusion', 'Poison Fangs', 'Primal Seed', 'Emergency Provisions', 'Archlord Kristya', 'Light of Intervention', 'Sogen', 'Last Turn', 'Monster Egg', 'Reload', 'Lightning Blade',
  'Gemini Spark', 'Magic Planter', 'Trade-In', 'Mausoleum of the Emperor', 'Accumulated Fortune', 'Symbols of Duty', 'Fiend Comedian', 'Hidden Armory', 'Scrubbed Raid', 'Future Visions', 'Summoner\'s Art', 'Hand Destruction', 'Magical Mallet', 'Super Rejuvenation', 'Hero Spirit',
  'Toon World', 'Archfiend\'s Oath', 'Reversal Quiz', 'Self-Destruct Button', 'Convulsion of Nature', 'Heavy Slump', 'Serial Spell', 'Soul Release', 'Share the Pain', 'Smoke Grenade of the Thief', 'Gravekeeper\'s Servant', 'Skull Lair', 'Card of Safe Return', 'Fake Trap', 'Miraculous Rebirth', 'Desert Sunlight', 'Mass Driver', 'The Regulation of Tribe', 'Magical Labyrinth', 'System Down']);
/* cards that are only good in one deck type */
const ONLY = { Skyscraper: 'HEROs', 'Miracle Fertilizer': 'Plants', Necrovalley: 'Gravekeepers' };
/* simple removal any deck can use. Real Edison decks don't play most of it, so without this list Edison's draft offered almost nothing but cards that stall */
const SIMPLE = new Set(['Sakuretsu Armor', 'Widespread Ruin', 'Trap Hole', 'Raigeki Break', 'Smashing Ground', 'Fissure', 'Hammer Shot', 'Soul Taker', 'Shield Crush', 'Tribute to the Doomed', 'Offerings to the Doomed', 'Enemy Controller', 'Dust Tornado', 'Compulsory Evacuation Device']);
const STALL = new Set(['Scrap-Iron Scarecrow', 'Defense Draw', 'Dimension Wall', 'Waboku']);
const NAMES = /(?:named|called) "|include[sd]? "|"[A-Z][^"]+" (?:monster|card)/;   // it only works with other named cards
function draftable(run) { const f = run.fmt, t = typeOf(f, run.theme), P = poolOf(f), h = counts(run.deck.main), more = whole(f).filter(r => SIMPLE.has(r.n) && C.G.LIMIT(r) === 3 && C.RORD[C.rarityOf(f, r.id)] <= 1).map(r => S(r.id));
  const ok = plain(f).filter(r => (t.own.has(S(r.id)) || t.more.has(S(r.id)) || P.any.has(S(r.id))) && !P.rare.has(S(r.id)) && C.G.LIMIT(r) === 3 && C.RORD[C.rarityOf(f, r.id)] <= 1).map(r => S(r.id));
  return uniq([...ok, ...more]).map(id => C.rec(f, id)).filter(r => r && !(ONLY[r.n] && ONLY[r.n] !== run.theme) && !NEEDS.test(r.tx || '') && !WIPE.test(r.tx || '') && !DULL.has(r.n) && (C.mon(r) || !NAMES.test(r.tx || '') || t.word && (r.tx || '').includes(t.word)) && !C.isLock(f, r.id) && works(run, r) && (h.get(S(r.id)) || 0) < Math.min(2, limit(f, r.id))); }
/* the three cards of this pick. At least 10 of the 20 cards are monsters: when the picks left are only just enough, all three are */
export const NEED = 10;
export const picks = run => rollOnce(run, 'draft:' + run.adventure.picks + (run.adventure.turn ? '.' + run.adventure.turn : ''), () => {
  const f = run.fmt, firm = typeOf(f, run.theme).own, all = draftable(run), main = run.deck.main, m = main.filter(id => C.mon(C.rec(f, id))).length, big = main.filter(id => (+C.rec(f, id)?.lv || 0) > 4).length, left = A.PICKS - run.adventure.picks;
  /* what the Extra Deck needs: Levels that go with your Tuners (or, in Xyz, with each other), and no more than one Tuner on top of the two you start with */
  const lv = main.map(id => C.rec(f, id)).filter(r => C.mon(r)), tl = lv.filter(r => r.tu).map(r => +r.lv), top = f === 'hat' ? [3, 4].sort((x, y) => lv.filter(r => +r.lv === y).length - lv.filter(r => +r.lv === x).length)[0] : 0;
  const goes = r => !C.mon(r) ? 0 : f === 'edison' ? r.tu ? (tl.length > 2 ? -99 : 0) : 3 * tl.filter(t => t + +r.lv >= 5 && t + +r.lv <= 8).length : f === 'hat' && +r.lv === top ? 6 : 0;
  const w = r => goes(r) + 1 + (SIMPLE.has(r.n) ? 5 : STALL.has(r.n) ? 1 : Math.min(6, C.useOf(f).get(S(r.id)) || 0)) + (firm.has(S(r.id)) ? 10 : 0) + (C.mon(r) && low(r) ? (+r.atk || 0) / 600 : 0), of = j => all.filter(r => job(f, r.id) === j && (!C.mon(r) || low(r) || big < 3)), out = [];
  const add = l => { const r = weigh(l.filter(r => !out.includes(S(r.id))), w)[0]; if (r) out.push(S(r.id)); return !!r; }, mons = () => all.filter(r => C.mon(r) && (low(r) || big < 3));
  if (NEED - m >= left) { for (const j of ['Attacker', 'Defender', 'Helper']) add(of(j).filter(r => firm.has(S(r.id)))) || add(of(j)) || add(mons()); }
  else { const ms = [...of('Attacker'), ...of('Defender'), ...of('Helper')]; add(ms.filter(r => firm.has(S(r.id)))) || add(ms); add(of('Protection')) || add(mons()); add(of('Trick')) || add(mons()); }
  const n = A.drafts(run), seen = run.adventure.turn ? Object.entries(run.pend).filter(([k]) => k.startsWith('draft:' + run.adventure.picks)).flatMap(([, l]) => l) : [];
  while (out.length < n && add(NEED - m >= left ? mons() : all)); return seen.length ? out.map(id => { if (!seen.includes(id)) return id; const j = job(f, id), m0 = C.mon(C.rec(f, id)), left2 = all.filter(r => !seen.includes(S(r.id)) && !out.includes(S(r.id)) && (!C.mon(r) || low(r) || big < 3)), r = [q => job(f, q.id) === j, q => C.mon(q) === m0, q => NEED - m < left || C.mon(q)].map(t => weigh(left2.filter(t), w)[0]).find(Boolean); if (r) { out[out.indexOf(id)] = S(r.id); return S(r.id); } return id; }) : out;
});
/* Rare find: a Super or Ultra Rare of the deck type you chose, one you can play from the start. It takes the place of a plain starter of its kind */
export function rareFor(f, name, core) {
  const t = typeOf(f, name), good = r => r && C.RORD[C.rarityOf(f, r.id)] >= 2 && !C.isLock(f, r.id) && C.G.LIMIT(r) > 0 && !NEEDS.test(r.tx || '') && !WIPE.test(r.tx || '') && !DULL.has(r.n);
  const own = plain(f).filter(r => t.own.has(S(r.id)) && good(r) && C.mon(r) && low(r) && (+r.atk || 0) >= 1000), any = plain(f).filter(r => good(r) && C.mon(r) && low(r) && (+r.atk || 0) >= 1500 && !NAMES.test(r.tx || '')), r = weigh(own.length ? own : any, r => Math.max(.2, better(f, r)))[0];
  return r ? { id: S(r.id), at: Math.max(0, core.map(id => C.mon(C.rec(f, id) || {}) && !isTuner(f, id)).lastIndexOf(true)) } : null;
}
/* what a boss leaves: three sets of three cards that belong together, and you take one. Rolled again for each of the three times */
export const sets = run => { const stop = run.stop; return rollOnce(run, `sets:${stop}:${run.adventure.sets}`, () => {
  const f = run.fmt, st = run.road[stop], R = A.realms[st.realm], used = [], p = () => pool(run, 2, used).filter(r => !NEEDS.test(r.tx || '') && !DULL.has(r.n) && (works(run, r) || ofRealm(R, r))), take = l => { const id = l.length ? draw(f, l) : null; if (id) used.push(id); return id; };
  const tun = short(run) ? r => !!r.tu && low(r) : null, body = r => C.mon(r) && low(r) && mine(run, r), make = (n, line, ...want) => ({ n, line, ids: want.map(fn => { const l = p(); return take(l.filter(fn)) || take(l.filter(r => C.anyDeck(r) && C.useOf(f).has(S(r.id)))); }).filter(Boolean) });
  return [make('Hit harder', 'Big attackers and a push.', r => body(r) && +r.atk >= 1600, tun || (r => body(r) && +r.atk >= 1500), r => r.k === 'spell' && C.anyDeck(r) && /ATK|attack/.test(r.tx || '') && !HOLD.test(r.tx || '')),
    make('Hold the line', 'Protect what you have.', tun || (r => body(r) && job(f, r.id) === 'Defender'), r => r.k === 'trap' && HOLD.test(r.tx || '') && C.anyDeck(r), r => !C.mon(r) && HOLD.test(r.tx || '') && C.anyDeck(r)),
    make(R.from || 'From the realm', `${R.win} cards and their support.`, r => C.mon(r) && low(r) && R.cards(r), r => C.mon(r) && R.cards(r), r => !C.mon(r) && ofRealm(R, r))];
}); };
export { shuffle };
