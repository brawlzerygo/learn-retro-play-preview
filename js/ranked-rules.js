// Ranked: the numbers, in one place. Nothing here touches the page, so the server and the game read the same rules.
export const RANKS = [['Bronze', '#e39a62'], ['Silver', '#d5dde6'], ['Gold', '#ffc53d'], ['Platinum', '#7fe6d6'], ['Diamond', '#8cbcff'], ['Master', '#cfa6ff'], ['Legend', '#ff9a4a']];
export const STEP = 100, RANK_PTS = 300, MASTER = 5, LEGEND = 6, MASTER_PTS = MASTER * RANK_PTS;
export const START = 1200, SCALE = 1800, PLACE_N = 3, LEGEND_N = 100, LEGEND_OPP = 20, MIN_LEVEL = 5;
const MARKS = [820, 980, 1130, 1290, 1460, 1640];   // the rating that belongs at the foot of each rank
const lerp = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };
export const ptsFor = rating => lerp(rating, [...MARKS, 1850], [0, 300, 600, 900, 1200, 1500, 1800]);
// where placement puts you (Zack, 2026-12-30: "initial placements in bronze or silver 1, so people can grind up"): no wins Bronze I, one Bronze II, two Bronze III,
// all three Silver I. Read from the rating, which three wins, two, one or none leave clearly apart, so a placement that runs over a season's end still counts
export const placePts = rating => rating >= 1400 ? 300 : rating >= 1200 ? 200 : rating >= 1000 ? 100 : 0;
export const fresh = () => ({ placed: 0, pts: 0, rating: START, best: START, w: 0, l: 0, opp: 0, high: -1 });

// where a record stands: its rank (0 to 6), its step, its name, and how far through the step it is
export function standing(r) {
  if (!r || r.placed < PLACE_N) return { rank: -1, step: 0, name: 'Unranked', into: 0, placed: (r && r.placed) || 0 };
  const rank = r.legend ? LEGEND : Math.min(MASTER, Math.floor(r.pts / RANK_PTS));
  if (rank >= MASTER) return { rank, step: 0, name: RANKS[rank][0], into: 0 };
  const step = Math.floor(r.pts % RANK_PTS / STEP) + 1;
  return { rank, step, name: `${RANKS[rank][0]} ${'I'.repeat(step)}`, into: Math.floor(r.pts % STEP) };
}
export function nextName(r) {
  const s = standing(r); if (s.rank < 0 || s.rank >= MASTER) return '';
  return s.step < 3 ? `${RANKS[s.rank][0]} ${'I'.repeat(s.step + 1)}` : s.rank + 1 === MASTER ? 'Master' : `${RANKS[s.rank + 1][0]} I`;
}
// one finished match for one player. foe: the other player's rating before it. Legend is worked out from the whole board, not here
export function after(r, foe, won) {
  const n = r.n ?? r.w + r.l, k = n < 5 ? 200 : n < 20 ? 110 : 60, exp = 1 / (1 + 10 ** ((foe - r.rating) / SCALE));
  const o = { ...r, rating: Math.max(100, Math.round(r.rating + k * ((won ? 1 : 0) - exp))), w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), n: n + 1 };
  o.best = Math.max(r.best || 0, o.rating);
  if (r.placed < PLACE_N) { o.placed = r.placed + 1; if (o.placed === PLACE_N) o.pts = placePts(o.rating); }
  else { const pull = Math.max(-14, Math.min(14, (ptsFor(o.rating) - r.pts) / 60)); o.pts = Math.max(0, Math.round(r.pts + (won ? 24 + pull : pull - 20))); }
  if (o.placed >= PLACE_N) o.high = Math.max(r.high ?? -1, Math.min(MASTER, Math.floor(o.pts / RANK_PTS)));
  return o;
}
// a new season: one full rank down, the rating untouched
export const newSeason = r => ({ ...r, legend: false, pts: r.placed < PLACE_N ? 0 : Math.max(0, Math.min(r.pts, MASTER_PTS) - RANK_PTS), w: 0, l: 0, opp: 0, high: -1 });
