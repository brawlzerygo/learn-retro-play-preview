/* XP and ranks (1.90; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md).
 The block between XP:BEGIN and XP:END is copied word for word into server/accounts-worker.js, which counts the XP that counts (signed in);
 the game uses the same code for guests and to show the numbers. server/test_xp.mjs fails if the two copies differ. */
// XP:BEGIN
const XPV = { win: 100, loss: 40, scratched: 40, flawless: 75, quick5: 40, quick7: 20, comeback: 40, big: 25, otk: 60, alt: 150, firstWin: 100 };
const XP_MULT = { beginner: 0.5, intermediate: 1, advanced: 1.5, tournament: 2 };
const XP_MODES = ['goat', 'edison', 'sealed', 'draft', 'random'];
const RANKS = [['Common', 1], ['Rare', 10], ['Super Rare', 20], ['Ultra Rare', 30], ['Secret Rare', 40], ['Legend', 50]];
// the XP one finished duel earns. d: { result: win|loss|draw, gaveUp, level, mode, practice, undos, hints, lpLost, minLp, yourTurns, alt, big, otk }
// ctx (from the player's earlier duels): { firstWinToday, streak (wins in a row before this one), beginnerToday (Beginner duels already today) }
function xpFor(d, ctx = {}) {
  const lines = [], add = (k, label, n) => lines.push({ k, label, n });
  if (!d || d.practice || d.gaveUp || !(d.result === 'win' || d.result === 'loss')) return { xp: 0, lines, mult: 1, why: d && d.gaveUp ? 'Giving up earns no XP.' : 'No XP for this duel.' };
  const level = XP_MULT[d.level] ? d.level : 'intermediate';
  if (level === 'beginner' && (ctx.beginnerToday || 0) >= 10) return { xp: 0, lines, mult: 1, why: 'Beginner gives XP for 10 duels a day.' };
  const win = d.result === 'win';
  add(win ? 'W' : 'L', win ? 'Win' : 'Loss (finished)', win ? XPV.win : XPV.loss);
  const fair = !(d.undos > 0) && !(d.hints > 3);
  if (win && fair) {
    if (d.lpLost === 0) add('FL', 'Flawless', XPV.flawless); else if (d.lpLost <= 1000) add('BS', 'Barely scratched', XPV.scratched);
    if (d.yourTurns > 0 && d.yourTurns <= 5) add('Q', 'Quick win by your turn 5', XPV.quick5); else if (d.yourTurns > 0 && d.yourTurns <= 7) add('Q', 'Quick win by your turn 7', XPV.quick7);
    if (d.minLp > 0 && d.minLp <= 1000) add('CB', 'Comeback from 1000 LP or less', XPV.comeback);
    if (d.big) add('SY', 'Summon that won the duel', XPV.big);
    if (d.otk) add('OT', 'Won in one turn from 8000', XPV.otk);
    if (d.alt) add('EX', 'Special win', XPV.alt);
    if (ctx.firstWinToday) add('1st', 'First win of the day', XPV.firstWin);
  }
  let sum = lines.reduce((a, l) => a + l.n, 0);
  const streak = win && fair ? Math.min(5, ctx.streak || 0) : 0;
  if (streak) { const n = Math.round(sum * streak / 10); add('ST', `Win streak, ${streak + 1} in a row`, n); sum += n; }
  const mult = XP_MULT[level];
  return { xp: Math.round(sum * mult), lines, mult, base: sum, fair, why: fair ? '' : 'Undo or more than 3 Hints: base XP only.' };
}
// level from total XP: going from level n to n+1 costs 250 + 40n; level 50 is the top (XP keeps counting)
function xpLevel(total) {
  let lv = 1, need = 290, left = Math.max(0, Math.floor(total || 0));
  while (lv < 50 && left >= need) { left -= need; lv++; need = 250 + 40 * lv; }
  return { level: lv, into: lv >= 50 ? 0 : left, need: lv >= 50 ? 0 : need, rank: xpRank(lv) };
}
function xpRank(level) { let r = RANKS[0][0]; for (const [n, from] of RANKS) if (level >= from) r = n; return r; }
// XP:END
export { XPV, XP_MULT, XP_MODES, RANKS, xpFor, xpLevel, xpRank };
