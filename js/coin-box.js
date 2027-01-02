/* Coins and deck boxes (Zack, 2026-12-31): the coin you flip at the start of a duel and the box your decks sit in. Each one is unlocked by playing. What you
   have is kept with your other items (js/owned.js, kinds coin and box) and follows your account; once unlocked it stays unlocked.
   Pictures: assets/coin/<id>-heads|tails.webp and the coin's own metal <id>-c|n|m.webp; assets/boxes/<id>.webp, <id>-l.webp large. */
import { own, has, earned, equipped } from './owned.js?v=1277&b=1798868486';
import { skillArt, SKILL_IDS, SKILL_NAMES, stepOf } from './skill-rewards.js?v=1277&b=1798868486';
import { skillLevels } from './skills.js?v=1277&b=1798868486';
import { onlineMatches, soloSum, soloDue } from './stats-online.js?v=1277&b=1798868486';
// id: [name, what is counted, how many, the metal of its edge and back]
export const COINS = { gold: ['Time Wizard'],
  blueeyes: ['Blue-Eyes', 'win', 25, 0xd0dcea], magician: ['Dark Magician', 'win', 50, 0xf0b650], girl: ['Dark Magician Girl', 'win', 100, 0xe09688], kuriboh: ['Kuriboh', 'level', 5, 0xc87a48],
  reborn: ['Monster Reborn', 'online', 10, 0xc8d2e0], skull: ['Summoned Skull', 'run', 1, 0xc8b898], sangan: ['Sangan', 'pack', 25, 0xb0804e], marsh: ['Marshmallon', 'sealed', 5, 0xf0a69a],
  goat: ['Scapegoat', 'decks', 5, 0xd6deea], shield: ['Millennium Shield', 'level', 10, 0xf0b650], servant: ['Skull Servant', 'loss', 10, 0xded2b8], mokey: ['Mokey Mokey', 'draft', 5, 0xbcdaf4] };
export const BOXES = { black: ['Plain Black'],
  kuriboh: ['Kuriboh', 'saved', 1], girl: ['Dark Magician Girl', 'pack', 50], jinzo: ['Jinzo', 'online', 25], bls: ['Black Luster Soldier', 'run', 3], jar: ['Morphing Jar', 'sealed', 10],
  toon: ['Toon World', 'decks', 10], sangan: ['Sangan', 'draft', 10], buster: ['Buster Blader', 'saved', 10], stardust: ['Stardust Dragon', 'level', 15], raigeki: ['Raigeki', 'level', 20],
  mirror: ['Mirror Force', 'goat', 50], rose: ['Black Rose Dragon', 'edison', 50], slifer: ['Slifer', 'online', 50], darkhole: ['Dark Hole', 'win', 100], ced: ['Chaos Emperor Dragon', 'win', 200],
  blueeyes: ['Blue-Eyes', 'level', 25], redeyes: ['Red-Eyes', 'level', 30], greed: ['Pot of Greed', 'pack', 100], cyber: ['Cyber Dragon', 'online', 100], marsh: ['Marshmallon', 'sealed', 25],
  skull: ['Summoned Skull', 'run', 10], ring: ['Ring of Destruction', 'win', 300], magician: ['Dark Magician', 'decks', 25], shield: ['Millennium Shield', 'draft', 25], goat: ['Scapegoat', 'goat', 100] };
/* how rare each one is, by how hard it is to unlock (Zack, 2026-12-31: "should do rarities for deck boxes and coins too") */
const tiers = o => Object.fromEntries(Object.entries(o).flatMap(([r, l]) => l.split(' ').map(id => [id, r])));
export const RARE = { coin: tiers({ c: 'gold kuriboh blueeyes goat servant', r: 'marsh mokey shield sangan magician', e: 'reborn skull', l: 'girl' }),
  box: tiers({ c: 'black kuriboh buster', r: 'girl jar toon sangan stardust mirror rose', e: 'jinzo raigeki greed marsh shield', l: 'bls darkhole ced slifer blueeyes goat magician', m: 'skull ring cyber redeyes' }) };
/* one coin and one deck box a skill (Zack, 2026-12-31): counted by the skill's own level, listed once their picture is in the game */
const SK_METAL = { swordplay: 0xd6dee9, demolition: 0x706c76, cunning: 0xb0804e, sorcery: 0xf0b650, conjuring: 0xf0b650, reflexes: 0xe2e8f0, necromancy: 0xded2b8, instinct: 0xec8c5c, fortitude: 0x767e8c };
for (const k of skillArt('coin')) { COINS['sk_' + k] = [SKILL_NAMES[k], 'sk_' + k, stepOf('coin'), SK_METAL[k]]; RARE.coin['sk_' + k] = 'r'; }
for (const k of skillArt('box')) { BOXES['sk_' + k] = [SKILL_NAMES[k], 'sk_' + k, stepOf('box')]; RARE.box['sk_' + k] = 'e'; }
const LIST = { coin: COINS, box: BOXES }, FREE = { coin: 'gold', box: 'black' };
const HOW = { win: n => `Win ${n} duels`, loss: n => `Lose ${n} duels`, online: n => `Win ${n} online duels`, sealed: n => `Win ${n} sealed duels`, draft: n => `Win ${n} draft duels`,
  goat: n => `Win ${n} Goat duels`, edison: n => `Win ${n} Edison duels`, decks: n => `Win with ${n} decks`, level: n => `Reach level ${n}`, pack: n => `Open ${n} packs`,
  run: n => n > 1 ? `Finish ${n} Gauntlet runs` : 'Finish a Gauntlet run', saved: n => n > 1 ? `Save ${n} decks` : 'Save your first deck' };
export const howTo = (kind, id) => { const [, w, n] = LIST[kind][id]; return w ? w.startsWith('sk_') ? `Reach lvl ${n} in ${SKILL_NAMES[w.slice(3)]}` : HOW[w](n) : 'Yours from the start'; };
export const itemName = (kind, id) => LIST[kind][id]?.[0] || '';
export const boxUrl = (id, big) => `assets/boxes/${id}${big === 'xl' ? '-xl' : big ? '-l' : ''}.webp?v=2&b=1798868486`;   // xl: only when it is enlarged
export const coinUrl = (id, tails, xl) => `assets/coin/${id === 'gold' ? 'still' : id}-${tails ? 'tails' : 'heads'}${xl ? '-xl' : ''}.webp?v=2&b=1798868486`;
export const owns = (kind, id) => id === FREE[kind] || (Object.hasOwn(LIST[kind], id) && has(kind, id));
/* what you use everywhere: your main pick, else the one everyone starts with */
export const main = kind => { const id = equipped(kind); return id && owns(kind, id) ? id : FREE[kind]; };
export const myBoxes = () => Object.keys(BOXES).filter(id => owns('box', id)), myCoins = () => Object.keys(COINS).filter(id => owns('coin', id));
/* the coin the toss uses: the deck's own (Deck look, a player's idea, I-3194, 2026-12-31) while that deck is picked or played, else your main one */
let deckCoin = null;
export const useCoin = id => { deckCoin = id || null; }, coinNow = () => deckCoin && owns('coin', deckCoin) ? deckCoin : main('coin');
// another player's pick, as the server passed it on: anything unknown shows the starter
export const known = (kind, id) => typeof id === 'string' && Object.hasOwn(LIST[kind], id) ? id : FREE[kind];

/* ---------- counting ----------
   Computer duels are counted from the saved duels (lrplay:matches, the newest 400). The ones that fall off that list are added up in lrplay:tally first,
   with the time of the newest one in it, so no duel counts twice. gx: each Gauntlet run's id with its duels won and 1 once it is finished. */
const TALLY = 'lrplay:tally', parse = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const blank = () => ({ at: 0, win: 0, loss: 0, sealed: 0, draft: 0, goat: 0, edison: 0, dk: [] });
const modeOf = (m, my) => { if (m.md !== undefined) return m.md; const d = m.yid && my.get(m.yid); return d ? d.kind === 'Sealed' ? 'sealed' : d.draft ? 'draft' : '' : ''; };
const add = (t, m, my) => { if (m.result === 'loss') t.loss++; if (m.result !== 'win') return; t.win++; const md = modeOf(m, my); if (md === 'sealed' || md === 'draft') t[md]++; if (m.fmt === 'goat' || m.fmt === 'edison') t[m.fmt]++;
  const k = m.fmt + '|' + (m.yid || m.you); if (t.dk.length < 40 && !t.dk.includes(k)) t.dk.push(k); };
const savedDecks = () => new Map(parse('lrplay:decks', []).map(d => [d.id, d]));
/* the duels about to fall off the saved list */
export function foldInto(t, gone, my = savedDecks()) { const o = { ...blank(), ...(t || {}) }; o.dk = [...(o.dk || [])]; const from = o.at;
  for (const m of gone) if (m && m.at > from) { add(o, m, my); o.at = Math.max(o.at, m.at); } return o; }
export function fold(gone) { if (!gone.length) return; try { localStorage.setItem(TALLY, JSON.stringify(foldInto(parse(TALLY, null), gone))); } catch (e) {} }
/* two counts of the same duels: the fuller one, never both */
const most = (a = {}, b = {}) => { const o = { dk: [...new Set([...(a.dk || []), ...(b.dk || [])])] }; for (const k of ['win', 'loss', 'goat', 'edison', 'draft']) o[k] = Math.max(a[k] || 0, b[k] || 0); return o; };
/* two copies of the tally (this browser's and the account's): the one that reaches later already holds the other's duels; runs are joined one by one */
export function mergeTally(a, b) { if (!a || !b) return a || b || null; const o = { ...((b.at || 0) > (a.at || 0) ? b : a) }, gx = { ...(a.gx || {}) };
  for (const [id, [w, f]] of Object.entries(b.gx || {})) gx[id] = [Math.max(gx[id]?.[0] || 0, w || 0), gx[id]?.[1] || f ? 1 : 0]; if (Object.keys(gx).length) o.gx = gx; if (a.tn || b.tn) o.tn = most(a.tn, b.tn); return o; }
/* Tournament duels (Zack, 2026-12-31: "all wins should count", after a player saw theirs missing). The account has every one, past ones too (soloSum); tn is this
   browser's own count, for players with no account. Gauntlet wins are the fuller of the two counts as well: the runs here were noted only from the day coins began. */
let ask = 1;   // the account is asked once a visit, and again after a Gauntlet or Tournament duel
export function tourNote(win, fmt, deck, draft) { ask = 1; const t = { ...blank(), ...parse(TALLY, {}) }, n = most(t.tn); if (!win) n.loss++; else { n.win++; if (fmt === 'goat' || fmt === 'edison') n[fmt]++; if (draft) n.draft++; const k = fmt + '|' + deck; if (n.dk.length < 40 && !n.dk.includes(k)) n.dk.push(k); } t.tn = n;
  try { localStorage.setItem(TALLY, JSON.stringify(t)); } catch (e) {} }
/* a Gauntlet duel won, or a run finished */
export function gxNote(id, finished) { if (!id) return; ask = 1; const t = { ...blank(), ...parse(TALLY, {}) }, g = { ...(t.gx || {}) }, was = g[id] || [0, 0]; g[id] = finished ? [was[0], 1] : [was[0] + 1, was[1]]; t.gx = g;
  try { localStorage.setItem(TALLY, JSON.stringify(t)); } catch (e) {} }
let G = {};
export function counts() {
  const my = savedDecks(), t = foldInto(parse(TALLY, null), parse('lrplay:matches', []).filter(Boolean), my), on = G.uid?.() ? onlineMatches(G.uid()) : [];
  let online = 0; for (const m of on) { if (m.result === 'win') online++; add(t, m, my); }
  const gx = Object.values(t.gx || {}), S = soloSum(G.uid?.()), T = most(S.tour, t.tn), name = new Map([...my.values()].map(d => [d.fmt + '|' + d.name, d.fmt + '|' + d.id])), dk = new Set(t.dk); for (const k of T.dk) dk.add(name.get(k) || k);   // a saved deck is one deck, by its id
  const c = { ...t, win: t.win + Math.max(gx.reduce((n, g) => n + (g[0] || 0), 0), S.gx.win) + T.win, loss: t.loss + S.gx.loss + T.loss, goat: t.goat + S.gx.goat + T.goat, edison: t.edison + S.gx.edison + T.edison, draft: t.draft + T.draft, online, decks: dk.size, saved: my.size, level: self.lrMe?.().level || 1, pack: self.lrCards?.opened?.() || 0 };
  skillLevels().forEach((v, i) => { c['sk_' + SKILL_IDS[i]] = v; });
  // runs won before they were counted: at least one for every format's champion badge
  c.run = Math.max(gx.filter(g => g[1]).length, G.champs?.() || 0); return c;
}
/* every coin or box for the Collection, in order */
export function items(kind) { const c = counts(), eq = main(kind);
  return Object.entries(LIST[kind]).map(([id, [name, w, n]]) => { const mine = owns(kind, id), at = w ? Math.min(n, Math.floor(c[w] || 0)) : 0; return { key: id, id, name, own: mine, eq: id === eq, r: RARE[kind][id], how: howTo(kind, id), sub: mine ? 'Unlocked' : `${at} / ${n}`, at, n }; }); }
export const tallyOf = kind => { const ids = Object.keys(LIST[kind]); return [ids.filter(id => owns(kind, id)).length, ids.length]; };
/* gives what has been reached. Returns the new ones: [kind, id] */
export function unlock() { const c = counts(), got = [];
  for (const kind of ['coin', 'box']) for (const [id, [, w, n]] of Object.entries(LIST[kind])) if (w && c[w] >= n && !earned(kind, id) && own(kind, id, 'unlock')) got.push([kind, id]);
  return got; }
/* the notice: up to three of their pictures, and a key that opens the page they are on (js/notice.js) */
const say = got => { const kinds = new Set(got.map(x => x[0])), one = got.length === 1, coin = got[0][0] === 'coin';
  return { pics: got.slice(0, 3).map(([k, id]) => k === 'coin' ? coinUrl(id) : boxUrl(id, 1)), title: one ? coin ? 'New coin' : 'New deck box' : `${got.length} new items`,
    sub: one ? itemName(...got[0]) : kinds.size > 1 ? 'Coins and deck boxes' : coin ? 'Coins' : 'Deck boxes', see: one ? 'See it' : 'See them', go: () => self.lrCollGo?.(kinds.size > 1 ? null : coin ? 'coins' : 'boxes') }; };
/* looked at when a menu opens, never over a duel */
export function checkUnlocks() { let got; try { got = unlock(); } catch (e) { return []; } if (got.length) G.toast?.(say(got), 6000); return got; }
export function initCoinBox(g) { G = g; addEventListener('lr:show', () => { if (!G.busy?.()) setTimeout(() => { if (!G.busy?.()) checkUnlocks(); }, 900);
  if (ask) setTimeout(() => { const u = G.uid?.(); if (ask && u && !G.busy?.() && soloDue(u)) { ask = 0; G.solo?.(() => { if (!G.busy?.()) checkUnlocks(); }); } }, 6000); }); }   // 6 s: the duel just played is saved by then
/* online wins live on the server: asked for when the Collection's coins or boxes open and after an online duel (only rows newer than the last one kept here) */
export const askOnline = done => G.online?.(() => { if (!G.busy?.()) checkUnlocks(); done?.(); });
self.lrCoinBox = { say, items, counts, unlock, checkUnlocks, main, askOnline };
