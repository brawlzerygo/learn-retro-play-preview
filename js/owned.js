/* Owned items (1.95; Zack, 2026-12-12: "the wiring will be in place already" for Gauntlet and challenges; spec
   notes/sessions/game-design/specs/collection.md, Scope change). One store per player for every reward kind:
   sleeve, board, title, badge, binder, print, reward. Each item: kind, id, src (stock, xp, achievement, gauntlet, challenge),
   at (when earned, ms) and eq (equipped, for kinds you wear: sleeve, board, title). Later rewards only call own().
   Kept in this browser (lrplay:owned). Signed in, it also follows the account (one row per player, GET/PUT /owned on the accounts
   Worker; js/account.js): on sign-in the two copies are merged with mergeOwned below, and every save is sent a moment later. */
const KEY = 'lrplay:owned';
export const KINDS = ['sleeve', 'board', 'title', 'badge', 'binder', 'print', 'reward'];
// the baseline sleeves everyone owns (Zack, 2026-12-12: "just the blue eyes, dark [magician], red eyes, just as the baseline"); the normal card back stays the default
export const SLEEVES = { 'blue-eyes': 'Blue-Eyes', 'dark-magician': 'Dark Magician', 'red-eyes': 'Red-Eyes' };
export const GX_BOARDS = { gx_b_shop: 'locals', gx_b_hall: 'regionals', gx_b_arena: 'nationals', gx_b_day: 'retrocity', gx_b_night: 'retrocitynight' };
// the Gauntlet's sleeves (v1.96): won, never stock. id -> [name, file in assets/sleeves/]
export const GX_SLEEVES = { gx_sl_tetsu: ['Old Man Tetsu', 'gauntlet-old-man-tetsu'], gx_sl_mirai: ['Mirai Kurogane', 'gauntlet-mirai-kurogane'], gx_sl_yoru: ['Dr. Yoru Shinsei', 'gauntlet-dr-yoru-shinsei'],
  gx_sl_city: ['Retro City', 'gauntlet-retro-city'], gx_sl_gold: ['Retro City gold foil', 'gauntlet-retro-city-gold'] };
import { SET_SLEEVES, SHOP_BOARDS } from './sleeve-set.js?v=1019&b=1798102948';   // the 1.98 sleeves: names, sets, rarities, prices
export { SET_SLEEVES, SHOP_BOARDS };
// a sleeve with a second picture for a card lying sideways (a Set monster); the file is already turned to read the right way up there
const SIDEWAYS = { 'moonlit-sea': 'moonlit-sea-side' };
export const sleeveSide = id => SIDEWAYS[id] ? `assets/sleeves/${SIDEWAYS[id]}.webp?v=1&b=1798102948` : null;
export const sleeveUrl = id => SET_SLEEVES[id] ? `assets/sleeves/${id}.webp?v=1&b=1798102948` : SLEEVES[id] ? `assets/sleeves/${id}.v2.webp` : GX_SLEEVES[id] ? `assets/sleeves/${GX_SLEEVES[id][1]}.webp?v=1&b=1798102948` : 'img/back.webp';
// Gauntlet tables are earned. A stock catalog entry is never proof of an unlock.
/* The preview shows locks and prices like the real game (2026-12-22); Account > Open every sleeve and board, or ?tryall, opens them all to look at.
   Only on the preview's own address or localhost. What is worn that way is stored as src 'preview', which counts for nothing anywhere else. */
const TRY = (() => { try { const q = new URLSearchParams(location.search), h = location.hostname, pre = h === 'preview-play.learnretro.com', here = /^(localhost|127\.0\.0\.1)$/.test(h); return !q.has('locked') && !q.has('live') && (pre || here) && (q.has('tryall') || localStorage.getItem('lrplay:demo-all') === '1'); } catch (e) { return false; } })();
const open = () => TRY || !!self.lrFdr?.on();   // the Founder has every sleeve and board (js/founder.js); saved as src 'preview' too, so taking the mark off takes them back
const tryable = (kind, id) => open() && ((kind === 'sleeve' && (Object.hasOwn(SET_SLEEVES, id) || Object.hasOwn(GX_SLEEVES, id))) || (kind === 'board' && (Object.hasOwn(GX_BOARDS, id) || Object.hasOwn(SHOP_BOARDS, id))));
const catalogOnly = item => !!item && ((item.src === 'preview' && !open()) || (item.kind === 'board' && /^gx_b_/.test(item.id) && item.src !== 'gauntlet') || (item.kind === 'board' && Object.hasOwn(SHOP_BOARDS, item.id) && item.src !== 'tickets' && item.src !== 'preview'));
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
export const has = (kind, id) => { if (tryable(kind, String(id))) return true; const item = load().items[k(kind, String(id))]; return !!item && !catalogOnly(item); };
/* really earned or bought, whatever is open to look at (the Gauntlet's rewards) */
export const earned = (kind, id) => { const x = load().items[k(kind, String(id))]; return !!x && x.src !== 'preview' && !catalogOnly(x); };
export const list = kind => Object.values(load().items).filter(x => !catalogOnly(x) && (!kind || x.kind === kind)).sort((a, b) => (b.at || 0) - (a.at || 0));
export const equipped = kind => { const x = Object.values(load().items).find(i => i.kind === kind && i.eq && i.src !== (open() ? '' : 'preview')); return x ? x.id : null; };
/* wear one item of a kind (null takes it off: for sleeves that is the normal card back) */
export function equip(kind, id) { load(); if (id != null && !has(kind, id)) return false; let ch = false; if (id != null && !S.items[k(kind, String(id))]) S.items[k(kind, String(id))] = { kind, id: String(id), src: 'preview', at: 0 };
  for (const i of Object.values(S.items)) if (i.kind === kind) { const on = id != null && i.id === String(id); if (!!i.eq !== on) { ch = true; if (on) i.eq = 1; else delete i.eq; } }
  if (ch) S.eqAt = Date.now();   // the account sync keeps what was worn last (mergeOwned)
  save(); return true; }
/* mirror what other parts of the game already track (boards from the table list, badges and titles from Ranks) without changing their sources */
export function mirror(kind, ids, src) { load(); let n = 0; for (const [id, at] of ids) { const key = k(kind, String(id)); if (!S.items[key]) { S.items[key] = { kind, id: String(id), src, at: at || 0 }; n++; } } if (n) save(); return n; }
self.lrOwned = { own, has, list, equipped, equip, mirror, SLEEVES, GX_SLEEVES, SET_SLEEVES, sleeveUrl, KINDS, mergeOwned };
