/* XP and ranks (1.90, v2 for 1.92; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md).
 The block between XP:BEGIN and XP:END is copied word for word into server/accounts-worker.js, which counts the XP that counts (signed in);
 the game uses the same code for guests and to show the numbers. server/test_xp.mjs fails if the two copies differ. */
// XP:BEGIN
// v2 (1.92; game-design's spec at the top of play/XP_PLAN.md, Zack 2026-12-07). Every amount is a range [low, high], rolled from the duel's
// id on the server (xpRoll), so it can't be rerolled and isn't the same every time.
const XPR = { win: [94, 108], loss: [36, 44], firstWin: [42, 56], streak: [8, 12], flawless: [54, 66], quick: [36, 44], comeback: [36, 44], alt: [135, 165], welcome: [45, 55] };
const XP_STREAK_MAX = 50;   // the win streak adds up to +50%
const XP_MULT = { beginner: 0.5, intermediate: 1, advanced: 1.5, tournament: 2 };
const XP_BEGINNER_DAY = 10, XP_BEGINNER_LATE = 0.25;   // after 10 Beginner duels in a day, Beginner keeps giving XP at x0.25
const XP_ONLINE = 1.5;   // online duels (planned; only the server marks a duel online)
const XP_FORMATS = ['goat', 'pc', 'edison'];   // a board each, in the game's order (js/formats.js); Perfect Circle joined in 1.95, so Every format needs wins there too
const XP_MODES = ['sealed', 'draft', 'random', 'nobanlist', 'rapid'];   // a board each; Jank is 'random'; add each new mode as it ships
const XP_BOARDS = ['total', 'online', ...XP_FORMATS.map(f => 'online_' + f), ...XP_FORMATS, ...XP_MODES];   // online_<format>: Quick match per format (Zack, 2026-12-12, option A)   // 'online' stays hidden in the game until online play launches
// a rank every 10 levels; from 50 on, a star every 10 levels (names are placeholders until Zack picks them on the mock-up)
const RANKS = [['Player 1', 1], ['Player 2', 10], ['Bonus Round', 20], ['High Score', 30], ['Boss Level', 40], ['Hall of Fame', 50]];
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
  // no XP for a loss before your turn 5, so losing fast on purpose earns nothing (Zack, 2026-12-08: "if they lose in under 5 turns to penalize/no xp")
  if (d.result === 'loss' && !(d.yourTurns >= 5)) return { xp: 0, lines, mult: 1, why: 'Losses before your turn 5 earn no XP.' };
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
  // a loss never gets more than x1: harder computers pay more for winning, not for losing (Zack, 2026-12-08: "need to patch that xp gap")
  let mult = win ? XP_MULT[level] : Math.min(1, XP_MULT[level]);
  if (level === 'beginner' && (ctx.beginnerToday || 0) >= XP_BEGINNER_DAY) mult = XP_BEGINNER_LATE;
  if (d.source === 'online') mult *= XP_ONLINE;
  let xp = Math.round(sum * mult);
  if (ctx.firstDuel) { const n = roll('welcome'); add('WL', 'Welcome to Learn Retro', n); xp += n; }   // not multiplied: every first duel reaches level 2
  return { xp, lines, mult, base: sum, fair, why: fair ? (mult === XP_BEGINNER_LATE ? 'More than 10 Beginner duels today: x0.25.' : '') : 'Undo or more than 3 Hints: base XP only.' };
}
// what going from level n to n+1 costs (1.93, the squared curve; Zack, 2026-12-10): 60 + 40(n-1) up to level 30 (unchanged from 1.92),
// then round(1220 * (n/30)^2), so every level from 31 costs more than the one before, faster and faster. No cap.
// XP_CURVE: 193 (the default, and the Worker's from its 1.93 deploy); the game sets 192 with xpCurve() on the live game until 1.93 ships
let XP_CURVE = 193; function xpCurve(v) { XP_CURVE = v; }
function xpNeed(n) { return XP_CURVE === 192 ? xpNeed192(n) : n <= 30 ? 60 + 40 * (n - 1) : Math.round(1220 * (n / 30) ** 2); }
// the 1.92 curve, kept only to work out each player's offset at the switch
function xpNeed192(n) { return n <= 30 ? 60 + 40 * (n - 1) : n <= 50 ? 1220 + 10 * (n - 30) : 1420 + 5 * (n - 50); }
// the level offset at the switch to the 1.93 curve (Zack, 2026-12-10: XP totals and leaderboards stay exactly as they are, and nobody
// goes back a level): the new-curve XP to reach the player's 1.92 level plus the same share into it, minus their total. Saved once per
// player (accounts: profiles.xp_off, filled by server/xp-off-193.sql; guests: lrplay:xp .off); their level is xpLevel(total + offset).
// 0 under level 31 and for new players.
function xpOffset(total) {
  const t = Math.max(0, Math.floor(total || 0)); let lv = 1, left = t, start = 0;
  while (left >= xpNeed192(lv)) { left -= xpNeed192(lv); start += xpNeed(lv); lv++; }
  return start + Math.floor(left * xpNeed(lv) / xpNeed192(lv)) - t;
}
function xpLevel(total) {
  let lv = 1, left = Math.max(0, Math.floor(total || 0));
  while (left >= xpNeed(lv)) { left -= xpNeed(lv); lv++; }
  return { level: lv, into: left, need: xpNeed(lv), rank: xpRank(lv), stars: xpStars(lv) };
}
function xpRank(level) { let r = RANKS[0][0]; for (const [n, from] of RANKS) if (level >= from) r = n; return r; }
function xpStars(level) { return level >= 60 ? Math.floor((level - 50) / 10) : 0; }
// badges and the titles they unlock (1.93; Zack, 2026-12-08/09: 27 in all, by rarity; spec notes/sessions/game-design/specs/titles-and-login-streak.md).
// id -> [title, rarity: c common, r rare, e epic, l legendary, m mythic]. Ids from 1.92 that keep their meaning keep their id (first_win is Victor,
// flawless Untouchable...), so nothing earned moves. Giant Slayer and Globetrotter got harder; anyone who already had them keeps them.
// rookie is everyone's from the start (no row). lv20, lv30, lv40, streak5 and lv500 are retired: their rows stay, nothing shows them.
// 1.93 level and leaderboard badges (Zack, 2026-12-10, picked reachable spacing; spec notes/sessions/game-design/specs/badges-193.md): lv150, lv250,
// lv300, lv400 (Duel King moved here from lv500), week_top5 / week_top10 (Total board, a finished week), all_top3 / 5 / 10 (best all-time Total place).
const BADGES = { lv400: ['Duel King', 'm'], lv300: ['Final Form', 'm'], lv250: ['Living Legend', 'm'], streak50: ['Unbeatable', 'm'], grand_champion: ['Grand Champion', 'm'], perfect10: ['Perfect Game', 'm'],
  lv100: ['Legend', 'l'], lv200: ['Final Boss', 'l'], tour250: ['King of Games', 'l'], streak25: ['Immortal', 'l'], number_one: ['Number One', 'l'], login365: ['Lifer', 'l'], lv150: ['Card Shark', 'l'], all_top3: ['Podium', 'l'],
  lv50: ['Top Decker', 'e'], giant_slayer: ['Giant Slayer', 'e'], streak10: ['Unstoppable', 'e'], iron_wall: ['Iron Wall', 'e'], every_format: ['Globetrotter', 'e'], login100: ['Ironclad', 'e'], week_top5: ['Top Seed', 'e'], all_top5: ['Champion', 'e'], all_top10: ['Elite', 'e'],
  lv25: ['Locals Champ', 'r'], comeback: ['Comeback Kid', 'r'], flawless: ['Untouchable', 'r'], duels100: ['Grinder', 'r'], special_win: ['Miracle Drawer', 'r'], login30: ['Devoted', 'r'], week_top10: ['Contender', 'r'],
  rookie: ['Rookie', 'c'], tutorial: ['Student', 'c'], first_win: ['Victor', 'c'], lv10: ['Regular', 'c'], login7: ['Checked In', 'c'] };
// the ids the 1.92 game knows: the server sends an older game only these, so it never meets a badge it can't draw
const BADGES_192 = ['lv10', 'lv20', 'lv30', 'lv40', 'lv50', 'first_win', 'flawless', 'comeback', 'special_win', 'streak5', 'giant_slayer', 'every_format', 'duels100', 'tutorial'];
const LOGIN_BADGES = [['login7', 7], ['login30', 30], ['login100', 100], ['login365', 365]];
// a fair win: no undo and 3 Hints at most (Zack's fairness rule for badges)
const xpFair = d => !(d.undos > 0) && !(d.hints > 3);
// the badge counters kept on the profile (profiles.xp_bs), moved on by one duel that earned XP. tw: Tournament wins; sn: wins in a row (not
// Beginner); st: wins in a row against Tournament; sa: against Advanced or Tournament; sp: Tournament wins in a row without losing LP;
// fw: wins per format; best*: the longest each streak has been. A loss or draw ends a streak; a Beginner or unfair win leaves it as it was.
function xpBsStep(bs, d) {
  const s = { tw: 0, sn: 0, st: 0, sa: 0, sp: 0, fw: {}, bsn: 0, bst: 0, bsa: 0, bsp: 0, ...(bs || {}) }; s.fw = { ...(s.fw || {}) };
  const win = d.result === 'win', ok = win && xpFair(d), T = d.level === 'tournament', A = T || d.level === 'advanced';
  if (!win) { s.sn = 0; if (T) { s.st = 0; s.sp = 0; } if (A) s.sa = 0; }
  else if (ok && d.level !== 'beginner') {
    s.sn++; s.fw[d.fmt] = (s.fw[d.fmt] || 0) + 1;
    if (A) s.sa++; if (T) { s.tw++; s.st++; s.sp = d.lpLost === 0 ? s.sp + 1 : 0; }
  }
  s.bsn = Math.max(s.bsn, s.sn); s.bst = Math.max(s.bst, s.st); s.bsa = Math.max(s.bsa, s.sa); s.bsp = Math.max(s.bsp, s.sp);
  return s;
}
// the badges this duel unlocks. ctx: { duels (counted duels including this one), bs (xpBsStep after this duel), allPlace (place on the all-time
// Total board after this duel, or null), weekOne (finished last week #1 on a board), weekPlace (last week's Total
// board place if 10 or better, else null); bs.ba is the best all-time Total place ever reached }; have: badge ids already earned
function xpBadges(d, ctx, levelAfter, have = []) {
  const win = d.result === 'win', fair = win && xpFair(d), bs = ctx.bs || {}, fw = bs.fw || {}, got = [];
  const ok = { lv10: levelAfter >= 10, lv25: levelAfter >= 25, lv50: levelAfter >= 50, lv100: levelAfter >= 100, lv150: levelAfter >= 150, lv200: levelAfter >= 200, lv250: levelAfter >= 250, lv300: levelAfter >= 300, lv400: levelAfter >= 400,
    first_win: win, flawless: fair && d.lpLost === 0, comeback: fair && d.minLp > 0 && d.minLp <= 1000, special_win: win && !!d.alt, duels100: (ctx.duels || 0) >= 100,
    iron_wall: fair && d.level === 'tournament' && d.lpLost === 0, giant_slayer: bs.tw >= 25, tour250: bs.tw >= 250,
    streak10: bs.sn >= 10, streak25: bs.sa >= 25, streak50: bs.st >= 50, perfect10: bs.sp >= 10, every_format: XP_FORMATS.every(f => (fw[f] || 0) >= 25),
    grand_champion: ctx.allPlace === 1, number_one: !!ctx.weekOne,
    week_top5: ctx.weekPlace > 0 && ctx.weekPlace <= 5, week_top10: ctx.weekPlace > 0 && ctx.weekPlace <= 10,
    all_top3: bs.ba > 0 && bs.ba <= 3, all_top5: bs.ba > 0 && bs.ba <= 5, all_top10: bs.ba > 0 && bs.ba <= 10 };
  for (const id of Object.keys(ok)) if (ok[id] && !have.includes(id)) got.push(id);
  return got;
}
// the login streak, by the device's own date (YYYY-MM-DD). lg: { last, cur, best, days }. A new day after `last` adds a day; the very next day
// keeps the streak going, a gap starts it over at 1. Days logged in and the best streak never go down. Returns { lg, step } (step: a new day).
function xpLogin(lg, day) {
  const s = { last: null, cur: 0, best: 0, days: 0, ...(lg || {}) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '') || (s.last && day <= s.last)) return { lg: s, step: false };
  const gap = s.last ? Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(s.last + 'T12:00:00Z')) / 864e5) : 0;
  s.cur = gap === 1 ? s.cur + 1 : 1; s.days++; s.best = Math.max(s.best, s.cur); s.last = day;
  return { lg: s, step: true };
}
// daily and weekly challenges (1.92; Zack, 2026-12-07: "yes build it"; spec notes/sessions/game-design/specs/xp-challenges.md). Picked by date, the same
// for every player; only duels that earn XP count, and a "win" challenge never counts a Beginner win. d: xpFor's duel facts plus second, turn, lpLeft.
const chWin = d => d.result === 'win' && d.level !== 'beginner', chMode = (d, ...k) => (d.modes || []).some(m => k.includes(m));
const XP_CH = {
  easy: [{ id: 'e_play2', t: 'Play 2 duels', need: 2, xp: 20, f: () => true }, { id: 'e_goat', t: 'Play a Goat duel', need: 1, xp: 20, f: d => d.fmt === 'goat' },
    { id: 'e_edison', t: 'Play an Edison duel', need: 1, xp: 20, f: d => d.fmt === 'edison' }, { id: 'e_limited', t: 'Play a Draft or Sealed duel', need: 1, xp: 20, f: d => chMode(d, 'draft', 'sealed') },
    { id: 'e_jank', t: 'Play a Random & Jank duel', need: 1, xp: 20, f: d => chMode(d, 'random') }],
  med: [{ id: 'm_win2', t: 'Win 2 duels', need: 2, xp: 40, f: chWin }, { id: 'm_goat', t: 'Win a Goat duel', need: 1, xp: 40, f: d => chWin(d) && d.fmt === 'goat' },
    { id: 'm_edison', t: 'Win an Edison duel', need: 1, xp: 40, f: d => chWin(d) && d.fmt === 'edison' }, { id: 'm_lp', t: 'Win with 2000 LP or more left', need: 1, xp: 40, f: d => chWin(d) && d.lpLeft >= 2000 },
    { id: 'm_second', t: 'Win going second', need: 1, xp: 40, f: d => chWin(d) && !!d.second }],
  hard: [{ id: 'h_adv', t: 'Win against Advanced or higher', need: 1, xp: 50, f: d => chWin(d) && (d.level === 'advanced' || d.level === 'tournament') },
    { id: 'h_t6', t: 'Win a duel by turn 6', need: 1, xp: 50, f: d => chWin(d) && d.turn > 0 && d.turn <= 6 },
    { id: 'h_nohint', t: 'Win without using a Hint', need: 1, xp: 50, f: d => chWin(d) && !(d.hints > 0) }, { id: 'h_draft', t: 'Win a Draft duel', need: 1, xp: 50, f: d => chWin(d) && chMode(d, 'draft') }],
  week: [{ id: 'w_goat3', t: 'Win 3 Goat duels', need: 3, xp: 150, f: d => chWin(d) && d.fmt === 'goat' }, { id: 'w_edison3', t: 'Win 3 Edison duels', need: 3, xp: 150, f: d => chWin(d) && d.fmt === 'edison' },
    { id: 'w_win5', t: 'Win 5 duels', need: 5, xp: 150, f: chWin }, { id: 'w_tour2', t: 'Win 2 against Tournament', need: 2, xp: 150, f: d => chWin(d) && d.level === 'tournament' },
    { id: 'w_limited3', t: 'Win 3 Draft or Sealed duels', need: 3, xp: 150, f: d => chWin(d) && chMode(d, 'draft', 'sealed') }, { id: 'w_play10', t: 'Play 10 duels', need: 10, xp: 150, f: () => true }]
};
// the day's 3 and the week's 1. dayKey/wkKey: the Chicago midnight that starts the day / Monday, as ISO. Consecutive days step each list by one, so no
// challenge repeats two days running.
function xpChPick(dayKey, wkKey) {
  const i = Math.round(Date.parse(dayKey) / 864e5), w = Math.round(Date.parse(wkKey) / 6048e5), at = (L, n) => L[((n % L.length) + L.length) % L.length];
  return { day: [at(XP_CH.easy, i), at(XP_CH.med, i + 2), at(XP_CH.hard, i + 1)], week: at(XP_CH.week, w) };
}
// moves the player's challenges on by one finished duel. st: { d, dh: {id: have}, w, wh } (profiles.xp_ch). Returns the new state and a results line
// for each challenge this duel finishes ({ k: 'CH', label, n }).
function xpChallenges(d, earned, st, dayKey, wkKey) {
  const s = { d: dayKey, dh: st && st.d === dayKey ? { ...st.dh } : {}, w: wkKey, wh: st && st.w === wkKey ? { ...st.wh } : {} }, lines = [];
  if (!earned) return { st: s, lines };
  const P = xpChPick(dayKey, wkKey), step = (c, h, label) => { const was = h[c.id] || 0; if (was >= c.need || !c.f(d)) return;
    h[c.id] = was + 1; if (h[c.id] >= c.need) lines.push({ k: 'CH', label: `${label}: ${c.t}`, n: c.xp }); };
  P.day.forEach(c => step(c, s.dh, 'Daily challenge')); step(P.week, s.wh, 'Weekly challenge');
  return { st: s, lines };
}
// what the Ranks screen shows: each challenge with how far along it is
function xpChView(st, dayKey, wkKey) {
  const P = xpChPick(dayKey, wkKey), dh = st && st.d === dayKey ? st.dh || {} : {}, wh = st && st.w === wkKey ? st.wh || {} : {};
  const v = (c, h) => ({ id: c.id, t: c.t, need: c.need, xp: c.xp, have: Math.min(c.need, h[c.id] || 0) });
  return { day: P.day.map(c => v(c, dh)), week: v(P.week, wh) };
}
// XP:END
export { XPR, XP_MULT, XP_FORMATS, XP_MODES, XP_BOARDS, RANKS, BADGES, BADGES_192, LOGIN_BADGES, xpFair, xpBsStep, xpLogin, xpRoll, xpFor, xpNeed, xpNeed192, xpOffset, xpCurve, xpLevel, xpRank, xpStars, xpBadges, XP_CH, xpChPick, xpChallenges, xpChView };
