/* The Founder profile (approved picture 2026-12-22: black and gold; drawing mockups/founder/gold.js). One account carries a mark, the word 'fdr' in its
   profile's flags on the accounts server. It is set by hand there: no request can set it, and nothing here names the account. The server sends
   fdr: 1 with that player's public name data. This file is shared by the game and the accounts Worker, so the unlocks come out the same on both. */
import { artBase, artPool, rankCount, unlocked } from './card-art.js';
import { marketRank } from './prints/pool.js?v=1017&b=1798102276';
export const isFounder = flags => /(?:^| )fdr(?: |$)/.test(flags || '');
/* Every card, three copies in every rarity it comes in, and every alternate art. Worked out from the mark and never saved: s.real keeps what the
   account really has, and only those copies can be traded, traded in or counted (card-rewards.js). */
export function unlockAll(s, ids) {
  const real = s.real || s.owned || {}, owned = { ...real }, have = ids instanceof Set ? ids : new Set(ids);
  const give = (scan, top) => { for (let r = 0; r <= top; r++) { const k = scan + '.' + r; owned[k] = Math.max(3, real[k] || 0); } };
  for (const id of have) give(id, marketRank(id));
  for (const { id, scan } of artPool) if (have.has(id)) give(scan, Math.min(3, marketRank(id)));
  s.real = real; s.owned = owned; return s;
}
export function lockAgain(s) { if (s.real) { s.owned = s.real; delete s.real; } return s; }
/* The mark was taken off: whatever was worn or put in a binder without being owned goes back */
export function forget(s, copyRanks) {
  const has = k => s.owned[k] > 0;
  for (const b of s.volumes || []) { b.cards = b.cards.map(k => k && has(k) ? k : null); if (artBase(b.art) !== b.art && ![0, 1, 2, 3].some(r => has(b.art + '.' + r))) b.art = artBase(b.art); }
  for (const id of Object.keys(s.wear || {})) if (s.wear[id] && !rankCount(s, id, s.wear[id])) delete s.wear[id];
  for (const p of Object.values(s.byDeck || {})) for (const id of Object.keys(p)) if (Array.isArray(p[id])) p[id] = copyRanks(s, id, p[id], p[id].length); else if (p[id] && !rankCount(s, id, p[id])) delete p[id];
  for (const id of Object.keys(s.artDefault || {})) if (!unlocked(s, +id, s.artDefault[id])) delete s.artDefault[id];
  for (const a of Object.values(s.artSlots || {})) for (const id of Object.keys(a)) a[id] = a[id].map(v => v !== null && unlocked(s, +id, v) ? v : null);
  delete s.fdr; return s;
}
