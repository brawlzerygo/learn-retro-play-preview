/* XP and ranks (1.90, v2 for 1.92; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md).
 The block between XP:BEGIN and XP:END is copied word for word into server/accounts-worker.js, which counts the XP that counts (signed in);
 the game uses the same code for guests and to show the numbers. server/test_xp.mjs fails if the two copies differ. */
// XP:BEGIN
// v2 (1.92; game-design's spec at the top of play/XP_PLAN.md, Zack 2026-12-07). Every amount is a range [low, high], rolled from the duel's
// id on the server (xpRoll), so it can't be rerolled and isn't the same every time.
const XPR = { win: [94, 108], loss: [36, 44], firstWin: [90, 110], streak: [8, 12], flawless: [54, 66], quick: [36, 44], comeback: [36, 44], alt: [135, 165], welcome: [45, 55] };
const XP_STREAK_MAX = 50;   // the win streak adds up to +50%
const XP_MULT = { beginner: 0.5, intermediate: 1, advanced: 1.5, tournament: 2 };
const XP_BEGINNER_DAY = 10, XP_BEGINNER_LATE = 0.25;   // after 10 Beginner duels in a day, Beginner keeps giving XP at x0.25
const XP_ONLINE = 1.5;   // online duels (planned; only the server marks a duel online)
const XP_FORMATS = ['goat', 'edison'];   // a board each; add 'pc' when Perfect Circle ships (Every format then needs a win there too)
const XP_MODES = ['sealed', 'draft', 'random', 'nobanlist', 'rapid'];   // a board each; Jank is 'random'; add each new mode as it ships
const XP_BOARDS = ['total', 'online', ...XP_FORMATS, 'pc', ...XP_MODES];   // 'online' stays hidden in the game until online play launches
// a rank every 10 levels; from 50 on, a star every 10 levels (names are placeholders until Zack picks them on the mock-up)
const RANKS = [['Player 1', 1], ['Player 2', 10], ['Bonus Round', 20], ['High Score', 30], ['Boss Level', 40], ['Hall of Fame', 50]];
// badges at launch: id -> name (icons come with game-design's mock-up)
const BADGES = { lv10: 'Player 2', lv20: 'Bonus Round', lv30: 'High Score', lv40: 'Boss Level', lv50: 'Hall of Fame', first_win: 'First Win', flawless: 'Flawless',
  comeback: 'Comeback', special_win: 'Special Win', streak5: 'On Fire', giant_slayer: 'Giant Slayer', every_format: 'World Tour', duels100: 'Century' };
// a whole number in [lo, hi] from the duel's id and what it's for (FNV-1a), the same on the server and in the game
function xpRoll(seed, key, r) {
  let h = 2166136261; const s = String(seed) + ':' + key;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return r[0] + h % (r[1] - r[0] + 1);
}
// the XP one finished duel earns. d: { result: win|loss|draw, gaveUp, level, fmt, modes: [], source: cpu|online, practice, undos, hints, lpLost, minLp, yourTurns, alt }
// ctx (the player's counters before this duel): { firstDuel, firstWinToday, streak (wins in a row before this one), beginnerToday }. seed: the duel's id.
function xpFor(d, ctx = {}, seed = 0) {
  const lines = [], add = (k, label, n) => lines.push({ k, label, n }), roll = k => xpRoll(seed, k, XPR[k]);
  if (!d || d.practice || d.gaveUp || !(d.result === 'win' || d.result === 'loss')) return { xp: 0, lines, mult: 1, why: d && d.gaveUp ? 'Giving up earns no XP.' : 'No XP for this duel.' };
  const level = XP_MULT[d.level] ? d.level : 'intermediate', win = d.result === 'win';
  add(win ? 'W' : 'L', win ? 'Win' : 'Loss (finished)', roll(win ? 'win' : 'loss'));
  const fair = !(d.undos > 0) && !(d.hints > 3);
  if (win && fair) {
    if (ctx.firstWinToday) add('1st', 'First win of the day', roll('firstWin'));
    if (d.lpLost === 0) add('FL', 'Flawless', roll('flawless'));
    if (d.yourTurns > 0 && d.yourTurns <= 5) add('Q', 'Quick win by your turn 5', roll('quick'));
    if (d.minLp > 0 && d.minLp <= 1000) add('CB', 'Comeback from 1000 LP or less', roll('comeback'));
    if (d.alt) add('EX', 'Special win', roll('alt'));
  }
  let sum = lines.reduce((a, l) => a + l.n, 0);
  const streak = win && fair ? ctx.streak || 0 : 0;
  if (streak) { const pct = Math.min(XP_STREAK_MAX, streak * roll('streak')), n = Math.round(sum * pct / 100); add('ST', `Win streak x${streak + 1}`, n); lines[lines.length - 1].pct = pct; sum += n; }
  let mult = XP_MULT[level];
  if (level === 'beginner' && (ctx.beginnerToday || 0) >= XP_BEGINNER_DAY) mult = XP_BEGINNER_LATE;
  if (d.source === 'online') mult *= XP_ONLINE;
  let xp = Math.round(sum * mult);
  if (ctx.firstDuel) { const n = roll('welcome'); add('WL', 'Welcome to Learn Retro', n); xp += n; }   // not multiplied: every first duel reaches level 2
  return { xp, lines, mult, base: sum, fair, why: fair ? (mult === XP_BEGINNER_LATE ? 'More than 10 Beginner duels today: x0.25.' : '') : 'Undo or more than 3 Hints: base XP only.' };
}
// what going from level n to n+1 costs: 60 + 40(n-1) up to level 30, then 10 more per level up to 50, then 5 more per level. No cap.
function xpNeed(n) { return n <= 30 ? 60 + 40 * (n - 1) : n <= 50 ? 1220 + 10 * (n - 30) : 1420 + 5 * (n - 50); }
function xpLevel(total) {
  let lv = 1, left = Math.max(0, Math.floor(total || 0));
  while (left >= xpNeed(lv)) { left -= xpNeed(lv); lv++; }
  return { level: lv, into: left, need: xpNeed(lv), rank: xpRank(lv), stars: xpStars(lv) };
}
function xpRank(level) { let r = RANKS[0][0]; for (const [n, from] of RANKS) if (level >= from) r = n; return r; }
function xpStars(level) { return level >= 60 ? Math.floor((level - 50) / 10) : 0; }
// the badges this duel unlocks. ctx: { duels (counted duels including this one), fmtsWon (formats won, including this duel), streak }; have: badge ids already earned
function xpBadges(d, ctx, levelAfter, have = []) {
  const win = d.result === 'win', fair = !(d.undos > 0) && !(d.hints > 3), got = [];
  const ok = { lv10: levelAfter >= 10, lv20: levelAfter >= 20, lv30: levelAfter >= 30, lv40: levelAfter >= 40, lv50: levelAfter >= 50,
    first_win: win, flawless: win && fair && d.lpLost === 0, comeback: win && fair && d.minLp > 0 && d.minLp <= 1000, special_win: win && !!d.alt,
    streak5: win && (ctx.streak || 0) + 1 >= 5, giant_slayer: win && d.level === 'tournament', every_format: XP_FORMATS.every(f => (ctx.fmtsWon || []).includes(f)),
    duels100: (ctx.duels || 0) >= 100 };
  for (const id of Object.keys(BADGES)) if (ok[id] && !have.includes(id)) got.push(id);
  return got;
}
// XP:END
export { XPR, XP_MULT, XP_FORMATS, XP_MODES, XP_BOARDS, RANKS, BADGES, xpRoll, xpFor, xpNeed, xpLevel, xpRank, xpStars, xpBadges };
