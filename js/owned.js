/* Owned items (1.95; Zack, 2026-12-12: "the wiring will be in place already" for Gauntlet and challenges; spec
   notes/sessions/game-design/specs/collection.md, Scope change). One store per player for every reward kind:
   sleeve, board, title, badge, binder, print, reward. Each item: kind, id, src (stock, xp, achievement, gauntlet, challenge),
   at (when earned, ms) and eq (equipped, for kinds you wear: sleeve, board, title). Later rewards only call own().
   Kept in this browser (lrplay:owned). Syncing to the account (one row per player) waits on the accounts Worker. */
const KEY = 'lrplay:owned';
export const KINDS = ['sleeve', 'board', 'title', 'badge', 'binder', 'print', 'reward'];
// the baseline sleeves everyone owns (Zack, 2026-12-12: "just the blue eyes, dark [magician], red eyes, just as the baseline"); the normal card back stays the default
export const SLEEVES = { 'blue-eyes': 'Blue-Eyes', 'dark-magician': 'Dark Magician', 'red-eyes': 'Red-Eyes' };
export const sleeveUrl = id => SLEEVES[id] ? `assets/sleeves/${id}.v2.webp` : 'img/back.webp';
const k = (kind, id) => kind + ':' + id;
let S = null;
function load() {
  if (S) return S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.v !== 1 || typeof S.items !== 'object') S = { v: 1, items: {} };
  for (const id of Object.keys(SLEEVES)) if (!S.items[k('sleeve', id)]) S.items[k('sleeve', id)] = { kind: 'sleeve', id, src: 'stock', at: 0 };
  return S;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} dispatchEvent(new CustomEvent('lr:owned')); };
/* add an item (returns true when it is new); an item already owned keeps its first source and date */
export function own(kind, id, src = 'stock', at = Date.now()) { load(); if (!KINDS.includes(kind) || id == null) return false; const key = k(kind, String(id)); if (S.items[key]) return false; S.items[key] = { kind, id: String(id), src, at }; save(); return true; }
export const has = (kind, id) => !!load().items[k(kind, String(id))];
export const list = kind => Object.values(load().items).filter(x => !kind || x.kind === kind).sort((a, b) => (b.at || 0) - (a.at || 0));
export const equipped = kind => { const x = Object.values(load().items).find(i => i.kind === kind && i.eq); return x ? x.id : null; };
/* wear one item of a kind (null takes it off: for sleeves that is the normal card back) */
export function equip(kind, id) { load(); if (id != null && !has(kind, id)) return false; for (const i of Object.values(S.items)) if (i.kind === kind) { if (i.id === String(id)) i.eq = 1; else delete i.eq; } save(); return true; }
/* mirror what other parts of the game already track (boards from the table list, badges and titles from Ranks) without changing their sources */
export function mirror(kind, ids, src) { load(); let n = 0; for (const [id, at] of ids) { const key = k(kind, String(id)); if (!S.items[key]) { S.items[key] = { kind, id: String(id), src, at: at || 0 }; n++; } } if (n) save(); return n; }
self.lrOwned = { own, has, list, equipped, equip, mirror, SLEEVES, sleeveUrl, KINDS };
