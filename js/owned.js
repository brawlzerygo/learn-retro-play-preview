/* Owned items (1.95; Zack, 2026-12-12: "the wiring will be in place already" for Gauntlet and challenges; spec
   notes/sessions/game-design/specs/collection.md, Scope change). One store per player for every reward kind:
   sleeve, board, title, badge, binder, print, reward. Each item: kind, id, src (stock, xp, achievement, gauntlet, challenge),
   at (when earned, ms) and eq (equipped, for kinds you wear: sleeve, board, title). Later rewards only call own().
   Kept in this browser (lrplay:owned). Signed in, it also follows the account (one row per player, GET/PUT /owned on the accounts
   Worker; js/account.js): on sign-in the two copies are merged with mergeOwned below, and every save is sent a moment later. */
const KEY = 'lrplay:owned';
export const KINDS = ['sleeve', 'board', 'title', 'badge', 'binder', 'print', 'reward', 'coin', 'box'];
// the baseline sleeves everyone owns (Zack, 2026-12-12: "just the blue eyes, dark [magician], red eyes, just as the baseline"); the normal card back stays the default
export const SLEEVES = { 'blue-eyes': 'Blue-Eyes', 'dark-magician': 'Dark Magician', 'red-eyes': 'Red-Eyes' };
import { GX_BOARDS } from './stock-boards.js?v=1277&b=1798868486'; export { GX_BOARDS };   // the Shadow Realm's: a realm's two boards, won with its boss (js/adventure.js, realms)
// the Gauntlet's sleeves (v1.96): won, never stock. id -> [name, file in assets/sleeves/]
export const GX_SLEEVES = { gx_sl_tetsu: ['Old Man Tetsu', 'gauntlet-old-man-tetsu'], gx_sl_mirai: ['Mirai Kurogane', 'gauntlet-mirai-kurogane'], gx_sl_yoru: ['Dr. Yoru Shinsei', 'gauntlet-dr-yoru-shinsei'],
  gx_sl_city: ['Retro City', 'gauntlet-retro-city'], gx_sl_gold: ['Retro City gold foil', 'gauntlet-retro-city-gold'] };
import { SET_SLEEVES, SHOP_BOARDS } from './sleeve-set.js?v=1277&b=1798868486';   // the 1.98 sleeves: names, sets, rarities, prices
import { skillArt, SKILL_NAMES } from './skill-rewards.js?v=1277&b=1798868486';
// a skill's own sleeve (lvl 75) and board (lvl 90): given for the level (js/skills.js), never sold, dropped or traded
export const SK_SLEEVES = Object.fromEntries(skillArt('sleeve').map(k => ['sk_' + k, [SKILL_NAMES[k], 'l']])), SK_BOARDS = Object.fromEntries(skillArt('board').map(k => ['sk_' + k, [SKILL_NAMES[k], 'm']]));
import { seasonArt } from './ranked-on.js?v=1277&b=1798868486';
export { SET_SLEEVES, SHOP_BOARDS };
// a sleeve with a second picture for a card lying sideways (a Set monster); the file is already turned to read the right way up there
const SIDEWAYS = { 'moonlit-sea': 'moonlit-sea-side' };
export const sleeveSide = id => SIDEWAYS[id] ? `assets/sleeves/${SIDEWAYS[id]}.webp?v=1&b=1798868486` : null;
// a ranked season's sleeve: season<number>-<rank 0 to 6>. Whether you have it comes from your ranked record (js/ranked.js), never from this list
const SEASON = /^season(\d+)-([0-6])$/;
export const sleeveUrl = id => SEASON.test(id) ? `assets/ranked/season/s${seasonArt(SEASON.exec(id)[1])}-${id.slice(-1)}.webp` : SET_SLEEVES[id] ? `assets/sleeves/${id}.webp?v=1&b=1798868486` : SK_SLEEVES[id] ? `assets/sleeves/${id}.webp?v=1&b=1798868486` : SLEEVES[id] ? `assets/sleeves/${id}.v2.webp` : GX_SLEEVES[id] ? `assets/sleeves/${GX_SLEEVES[id][1]}.webp?v=2&b=1798868486` : 'img/back.webp';
// Gauntlet tables are earned. A stock catalog entry is never proof of an unlock.
/* The preview shows locks and prices like the real game (2026-12-22); Account > Open every sleeve and board, or ?tryall, opens them all to look at.
   Only on the preview's own address or localhost. What is worn that way is stored as src 'preview', which counts for nothing anywhere else. */
const TRY = (() => { try { const q = new URLSearchParams(location.search), h = location.hostname, pre = h === 'preview-play.learnretro.com', here = /^(localhost|127\.0\.0\.1)$/.test(h); return !q.has('locked') && !q.has('live') && (pre || here) && (q.has('tryall') || localStorage.getItem('lrplay:demo-all') === '1'); } catch (e) { return false; } })();
const open = () => TRY || !!self.lrFdr?.on();   // the Founder has every sleeve and board (js/founder.js); saved as src 'preview' too, so taking the mark off takes them back
const tryable = (kind, id) => open() && ((kind === 'sleeve' && (Object.hasOwn(SET_SLEEVES, id) || Object.hasOwn(GX_SLEEVES, id) || Object.hasOwn(SK_SLEEVES, id))) || (kind === 'board' && (Object.hasOwn(GX_BOARDS, id) || Object.hasOwn(SHOP_BOARDS, id) || Object.hasOwn(SK_BOARDS, id))) || kind === 'coin' || kind === 'box');
const catalogOnly = item => !!item && ((item.src === 'preview' && !open()) || ((item.kind === 'sleeve' || item.kind === 'board') && /^sk_/.test(item.id) && item.src !== 'skill' && item.src !== 'preview') || (item.kind === 'board' && /^gx_b_/.test(item.id) && item.src !== 'gauntlet') || (item.kind === 'board' && Object.hasOwn(SHOP_BOARDS, item.id) && item.src !== 'tickets' && item.src !== 'preview'));
const k = (kind, id) => kind + ':' + id;
let S = null;
const stock = s => { for (const id of Object.keys(SLEEVES)) if (!s.items[k('sleeve', id)]) s.items[k('sleeve', id)] = { kind: 'sleeve', id, src: 'stock', at: 0 }; return s; };
function load() {
  if (S) return S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.v !== 1 || typeof S.items !== 'object') S = { v: 1, items: {} };
  return stock(S);
}
/* the shape both copies are kept in: unknown kinds and broken items dropped, the key rebuilt from kind and id (the Worker checks the same) */
export function cleanOwned(d) {
  const out = { v: 1, items: {} };
  if (d && Number.isFinite(d.eqAt) && d.eqAt > 0) out.eqAt = d.eqAt;
  const items = d && typeof d.items === 'object' && !Array.isArray(d.items) ? d.items : {};
  for (const x of Object.values(items)) {
    if (!x || typeof x !== 'object' || !KINDS.includes(x.kind) || x.id == null || String(x.id).length > 80) continue;
    const id = String(x.id), it = { kind: x.kind, id, src: typeof x.src === 'string' ? x.src.slice(0, 24) : 'stock', at: Number.isFinite(x.at) && x.at > 0 ? x.at : 0 };
    if (x.eq) it.eq = 1;
    out.items[k(x.kind, id)] = it;
  }
  return out;
}
/* Gauntlet titles count on the account only with src 'gauntlet' (gxTitles in the accounts server). Collection's mirror could save them as 'achievement'
   on a device that had not loaded the account's items yet, and the merge kept that mark, so the player lost every Gauntlet title (R-2450, 2026-12-24) */
const gxTitle = (kind, id) => kind === 'title' && /^gx_/.test(id);
/* Retro City Legend is for clearing the Gauntlet in Goat, Perfect Circle and Edison. Clears used to be counted on each device alone, so clears split
   over two devices never added up (R-2450, 2026-12-24). The champion badges are saved on the account: holding all three gives the title, also to
   players who missed it. Guard: tools/test_gauntlet_legend.mjs. */
const LEGEND = ['goat', 'pc', 'edison'].map(f => 'badge:gx_champ_' + f);
export function legendDue(items) { if (items['title:gx_legend'] || !LEGEND.every(x => items[x])) return false;
  items['title:gx_legend'] = { kind: 'title', id: 'gx_legend', src: 'gauntlet', at: Math.max(...LEGEND.map(x => items[x].at || 0)) }; return true; }
/* merge two copies (this browser's and the account's): every item from either side; an item on both keeps the earlier date (and that
   side's source); what is worn comes from the side that changed it last (eqAt, set by equip). On a tie (copies from before eqAt) each
   kind keeps a's pick (this browser), else b's, so a sleeve picked on one device isn't taken off by a device that never picked one */
export function mergeOwned(a, b) {
  a = cleanOwned(a); b = cleanOwned(b);
  const out = { v: 1, items: {} }, worn = (d, kind) => Object.values(d.items).some(x => x.kind === kind && x.eq);
  for (const side of [a, b]) for (const [key, x] of Object.entries(side.items)) {
    const o = out.items[key];
    if (!o || (catalogOnly(o) !== catalogOnly(x) ? catalogOnly(o) : (x.at || 0) < (o.at || 0))) out.items[key] = { kind: x.kind, id: x.id, src: x.src, at: x.at };
  }
  const ea = a.eqAt || 0, eb = b.eqAt || 0;
  for (const kind of KINDS) {
    const wear = eb > ea ? b : ea > eb ? a : worn(a, kind) ? a : b;
    for (const [key, x] of Object.entries(wear.items)) if (x.kind === kind && x.eq && out.items[key]) { out.items[key].eq = 1; break; }
  }
  const eqAt = Math.max(a.eqAt || 0, b.eqAt || 0); if (eqAt) out.eqAt = eqAt;
  for (const x of Object.values(out.items)) if (gxTitle(x.kind, x.id)) x.src = 'gauntlet';
  legendDue(out.items);
  return out;
}
/* the same items, worn flags and eqAt (key order ignored), so a sync writes only when something changed */
export const sameOwned = (a, b) => { const f = d => JSON.stringify([d.eqAt || 0, Object.keys(d.items).sort().map(key => { const x = d.items[key]; return [key, x.src, x.at, x.eq ? 1 : 0]; })]); return f(cleanOwned(a)) === f(cleanOwned(b)); };
/* a copy of the store, and replacing it (the account sync) */
export const ownedCopy = () => JSON.parse(JSON.stringify(load()));
export function replaceOwned(d) { const gone = load().gone; S = stock(cleanOwned(d)); if (gone) S.gone = gone; save(); }
/* a sleeve given away in a trade (1.98.1): `at` is when, from the account's Cards row. A Gauntlet one won again since stays */
export function giveUp(id, at) { load(); (S.gone ||= {})[id] = at; const it = S.items[k('sleeve', id)]; if (!it || (Object.hasOwn(GX_SLEEVES, id) && it.at > at)) return; if (it.eq) S.eqAt = Date.now(); delete S.items[k('sleeve', id)]; save(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} dispatchEvent(new CustomEvent('lr:owned')); };
/* add an item (returns true when it is new); an item already owned keeps its first source and date */
export function own(kind, id, src = 'stock', at = Date.now()) { load(); if (!KINDS.includes(kind) || id == null) return false; const key = k(kind, String(id)), was = S.items[key]; if ((was && was.src !== 'preview' && !catalogOnly(was)) || catalogOnly({ kind, id, src })) return false; if (kind === 'sleeve') at = Math.max(at, (S.gone?.[id] || 0) + 1); S.items[key] = { kind, id: String(id), src, at }; save(); return true; }
export const has = (kind, id) => { if (kind === 'sleeve' && SEASON.test(id)) return !!self.lrSeasonHas?.(String(id)); if (tryable(kind, String(id))) return true; const item = load().items[k(kind, String(id))]; return !!item && !catalogOnly(item); };
/* really earned or bought, whatever is open to look at (the Gauntlet's rewards) */
export const earned = (kind, id) => { const x = load().items[k(kind, String(id))]; return !!x && x.src !== 'preview' && !catalogOnly(x); };
export const list = kind => Object.values(load().items).filter(x => !catalogOnly(x) && (!kind || x.kind === kind)).sort((a, b) => (b.at || 0) - (a.at || 0));
export const equipped = kind => { const x = Object.values(load().items).find(i => i.kind === kind && i.eq && i.src !== (open() ? '' : 'preview')); return x ? x.id : null; };
/* wear one item of a kind (null takes it off: for sleeves that is the normal card back) */
export function equip(kind, id) { load(); if (id != null && !has(kind, id)) return false; let ch = false; if (id != null && !S.items[k(kind, String(id))]) S.items[k(kind, String(id))] = { kind, id: String(id), src: SEASON.test(id) ? 'season' : 'preview', at: 0 };
  for (const i of Object.values(S.items)) if (i.kind === kind) { const on = id != null && i.id === String(id); if (!!i.eq !== on) { ch = true; if (on) i.eq = 1; else delete i.eq; } }
  if (ch) S.eqAt = Date.now();   // the account sync keeps what was worn last (mergeOwned)
  save(); return true; }
/* mirror what other parts of the game already track (boards from the table list, badges and titles from Ranks) without changing their sources */
export function mirror(kind, ids, src) { load(); let n = 0; for (const [id, at] of ids) { const key = k(kind, String(id)); if (!S.items[key]) { S.items[key] = { kind, id: String(id), src: gxTitle(kind, String(id)) ? 'gauntlet' : src, at: at || 0 }; n++; } } if (n) save(); return n; }
self.lrOwned = { own, has, list, equipped, equip, mirror, SLEEVES, GX_SLEEVES, SET_SLEEVES, sleeveUrl, KINDS, mergeOwned };

/* This browser's storage for the game is full: take the computer's notes out of saved and paused duels. They are by far the biggest part, only reports
   use them, and the duels still continue without them (js/game.js resumeSmall does the same). True when something was freed. Guard: tools/test_signup_import.mjs */
export function makeRoom() {
  let freed = false;
  for (const k of Object.keys(localStorage)) if (/^lrplay:(resume$|gauntlet:duel:)/.test(k)) try {
    const x = JSON.parse(localStorage.getItem(k)), d = x && (x.data || x.snap && x.snap.data);
    if (d && (d.aiWhy && d.aiWhy.length || d.told && d.told.length)) { d.aiWhy = []; d.told = []; localStorage.setItem(k, JSON.stringify(x)); freed = true; }
  } catch (e) {}
  return freed;
}
