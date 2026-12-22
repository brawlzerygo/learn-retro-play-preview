// A deck as a link (?deck=...): the link holds the whole list, so nothing is stored and it never says who made it. Anyone can write one by
// hand, so reading checks every size and hands back plain data only; the game still checks each card and the rules (js/game.js sharedDeck).
// Layout: version, flags (1 = No banlist), format key, name, then Main, Extra and Side as runs of [copies in the top 2 bits + card id], then a checksum.
const VER = 1, MAXRUNS = 120, MAXCARDS = 120, MAXTEXT = 2400, NAME = 40;
const enc = new TextEncoder(), dec = new TextDecoder('utf-8');
const sum = b => { let h = 2166136261; for (const x of b) h = Math.imul(h ^ x, 16777619) >>> 0; return (h ^ h >>> 16) & 0xffff; };
// names lose control characters, text-direction marks and spare spaces
export const cleanName = s => [...String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufffd]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('').trim();
const runs = list => { const out = []; for (const raw of list || []) { const id = Number(raw); if (!Number.isInteger(id) || id < 1 || id >= 2 ** 30) continue; const l = out[out.length - 1]; if (l && l[0] === id && l[1] < 3) l[1]++; else out.push([id, 1]); } return out; };
export function packDeck({ fmt, name, main, extra, side, nb }) {
  const f = enc.encode(String(fmt)), n = enc.encode(cleanName(name)), b = [VER, nb ? 1 : 0, f.length, ...f, n.length, ...n];
  for (const list of [main, extra, side]) { const r = runs(list); if (r.length > MAXRUNS) return null; b.push(r.length); for (const [id, k] of r) { const v = (k << 30 | id) >>> 0; b.push(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255); } }
  const c = sum(b); b.push(c >> 8, c & 255);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// null = a broken or cut-off link
export function unpackDeck(text) {
  try {
    const t = String(text || ''); if (!t || t.length > MAXTEXT || !/^[\w-]+$/.test(t)) return null;
    const b = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), end = b.length - 2; let i = 0;
    if (end < 8 || (b[end] << 8 | b[end + 1]) !== sum(b.subarray(0, end))) return null;
    const take = n => { if (i + n > end) throw 0; const p = b.subarray(i, i + n); i += n; return p; }, one = () => take(1)[0];
    if (one() !== VER) return { newer: true };
    const flags = one(), fmt = dec.decode(take(one())), name = cleanName(dec.decode(take(one())));
    if (!/^[a-z0-9]{1,16}$/.test(fmt)) return null;
    const lists = [0, 1, 2].map(() => { const n = one(), out = []; if (n > MAXRUNS) throw 0; for (let k = 0; k < n; k++) { const p = take(4), v = (p[0] << 24 | p[1] << 16 | p[2] << 8 | p[3]) >>> 0, id = v & 0x3fffffff, c = v >>> 30; if (!id || !c) throw 0; for (let q = 0; q < c; q++) out.push(String(id)); } if (out.length > MAXCARDS) throw 0; return out; });
    if (i !== end) return null;
    return { fmt, name: name || 'Shared deck', main: lists[0], extra: lists[1], side: lists[2], nb: !!(flags & 1) };
  } catch { return null; }
}
