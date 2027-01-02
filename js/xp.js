/* XP and ranks (1.90, v2 for 1.92; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md).
 The block between XP:BEGIN and XP:END is copied word for word into server/accounts-worker.js, which counts the XP that counts (signed in);
 the game uses the same code for guests and to show the numbers. server/test_xp.mjs fails if the two copies differ. */
// XP:BEGIN
// v2 (1.92; game-design's spec at the top of play/XP_PLAN.md, Zack 2026-12-07). Every amount is a range [low, high], rolled from the duel's
// id on the server (xpRoll), so it can't be rerolled and isn't the same every time.
const XPR = { win: [94, 108], loss: [36, 44], firstWin: [42, 56], streak: [8, 12], flawless: [54, 66], quick: [36, 44], comeback: [36, 44], alt: [135, 165], welcome: [45, 55] };
const XP_STREAK_MAX = 50;   // the win streak adds up to +50%
const XP_MULT = { beginner: 0.5, intermediate: 1, advanced: 1.5, tournament: 2 };
// a player's report (Dec 20): Rapid burn decks won in 90 seconds with every bonus (Zack, 2026-12-20: "Fix bonuses + daily slow",
// "rapid as a whole should prob pay less"). Rapid (4000 LP, half a duel) pays x0.6 with no Quick win and half Flawless; wins
// against the computer past 40 in a day pay half. Shipped silently (no release notes).
const XP_RAPID = 0.6, XP_DAY_WINS = 40, XP_DAY_LATE = 0.5;
const XP_BEGINNER_DAY = 10, XP_BEGINNER_LATE = 0.25;   // after 10 Beginner duels in a day, Beginner keeps giving XP at x0.25
const XP_GAUNTLET = 2;   // a Gauntlet duel won counts twice; a Gauntlet loss earns nothing (Zack, 2026-12-13: "yes xp"; spec gauntlet-gameplay.md: "XP for duels won")
const XP_ONLINE = 1.5;   // online duels (planned; only the server marks a duel online)
// Preserve pre-Tengu achievement requirements for existing players.
const XP_LEGACY = ['goat', 'pc', 'edison'];
const XP_FORMATS = [...XP_LEGACY, 'tengu', 'redu', 'hat'];   // a board each, in the game's order (js/formats.js); Perfect Circle joined in 1.95, so Every format needs wins there too
const XP_MODES = ['sealed', 'draft', 'random', 'nobanlist', 'rapid', 'gauntlet', 'gxown'];   // gxown: Gauntlet runs with your own deck, half XP, its own board (Zack, 2026-12-15, spec gauntlet-scaling.md 5b)
//   // a board each; Jank is 'random'; add each new mode as it ships
const XP_BOARDS = ['total', 'online', ...XP_FORMATS.map(f => 'online_' + f), ...XP_FORMATS, ...XP_MODES];   // online_<format>: Quick match per format (Zack, 2026-12-12, option A)   // 'online' stays hidden in the game until online play launches
// the level names, one list that keeps changing all the way up (Zack, 2026-12-31: "I don't want somebody that's level 500 to just be grandmaster level";
// Hall of Fame is kept free for later). [name, from level, look]: look is the frame and colour, 0 to 5; from 60 on, a star every 10 levels
const RANKS = [['Duelist', 1, 0], ['Regular', 5, 0], ['Challenger', 10, 1], ['Rival', 20, 2], ['Locals Champ', 25, 2], ['Veteran', 30, 3], ['Top Decker', 35, 3], ['Expert', 40, 4], ['Grandmaster', 50, 5],
  ['Mastermind', 75, 5], ['Legend', 100, 5], ['Warlord', 125, 5], ['Card Master', 150, 5], ['Sovereign', 175, 5], ['Conqueror', 200, 5], ['Living Legend', 250, 5], ['Titan', 300, 5], ['Duel King', 400, 5],
  ['Overlord', 500, 5], ['Eternal', 750, 5], ['Millennium Duelist', 1000, 5]];
const xpLooks = six => Object.fromEntries(RANKS.map(([n, , k]) => [n, six[k]]));   // six looks in, one per level name out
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
  /* the opponent left an online duel (Zack's card, 2026-12-16: "give the player who stays partial or full XP when the opponent quits"). ol 1: they
     conceded or dropped before turn 4, ol 3: the same opponent did that already today (no XP, so friends can't farm it), ol 2: they left from turn 4 */
  if (d && d.ol === 3) return { xp: 0, lines, mult: 1, why: 'Your opponent left early again today: no XP this time.' };
  if (!d || d.practice || d.gaveUp || !(d.result === 'win' || d.result === 'loss')) return { xp: 0, lines, mult: 1, why: d && d.gaveUp ? 'Giving up earns no XP.' : 'No XP for this duel.' };
  // no XP for a loss before your turn 5, so losing fast on purpose earns nothing (Zack, 2026-12-08: "if they lose in under 5 turns to penalize/no xp")
  if (d.result === 'loss' && !(d.yourTurns >= 5)) return { xp: 0, lines, mult: 1, why: 'Losses before your turn 5 earn no XP.' };
  const gx = (d.modes || []).includes('gauntlet') || (d.modes || []).includes('gxown');
  if (gx && d.result !== 'win') return { xp: 0, lines, mult: 1, why: 'Gauntlet losses earn no XP.' };
  // before turn 4: half a win, then the online x1.5, and no bonus lines
  if (d.ol === 1 && d.result === 'win') { add('OL', 'Opponent left', Math.round(roll('win') / 2)); const base = lines[0].n; let xp = Math.round(base * XP_ONLINE);
    if (ctx.firstDuel) { const n = roll('welcome'); add('WL', 'Welcome to Learn Retro', n); xp += n; }
    return { xp, lines, mult: XP_ONLINE, base, fair: true, why: '' }; }
  const level = XP_MULT[d.level] ? d.level : 'intermediate', win = d.result === 'win';
  add(win ? 'W' : 'L', win ? 'Win' : 'Loss (finished)', roll(win ? 'win' : 'loss'));
  const fair = !(d.undos > 0) && !(d.hints > 3), rapid = (d.modes || []).includes('rapid');
  if (win && fair) {
    if (ctx.firstWinToday) add('1st', 'First win of the day', roll('firstWin'));
    if (d.lpLost === 0 && d.ol !== 2) add('FL', 'Flawless', rapid ? Math.round(roll('flawless') / 2) : roll('flawless'));   // ol 2: the opponent left, so no Flawless or Quick win
    if (!rapid && d.yourTurns > 0 && d.yourTurns <= 5 && d.ol !== 2) add('Q', 'Quick win by your turn 5', roll('quick'));
    if (d.minLp > 0 && d.minLp <= 1000) add('CB', 'Comeback from 1000 LP or less', roll('comeback'));
    if (d.alt) add('EX', 'Special win', roll('alt'));
  }
  let sum = lines.reduce((a, l) => a + l.n, 0);
  const streak = win && fair ? ctx.streak || 0 : 0;
  if (streak) { const pct = Math.min(XP_STREAK_MAX, streak * roll('streak')), n = Math.round(sum * pct / 100); add('ST', `Win streak x${streak + 1}`, n); lines[lines.length - 1].pct = pct; sum += n; }
  // a loss never gets more than x1: harder computers pay more for winning, not for losing (Zack, 2026-12-08: "need to patch that xp gap")
  let mult = win ? XP_MULT[level] : Math.min(1, XP_MULT[level]);
  if (level === 'beginner' && (ctx.beginnerToday || 0) >= XP_BEGINNER_DAY) mult = XP_BEGINNER_LATE;
  if (rapid) mult *= XP_RAPID;
  const late = win && d.source !== 'online' && (ctx.winsToday || 0) >= XP_DAY_WINS;
  if (late) mult *= XP_DAY_LATE;
  if (d.source === 'online') mult *= XP_ONLINE;
  if (gx) mult *= (d.modes || []).includes('gxown') ? XP_GAUNTLET / 2 : XP_GAUNTLET;
  let xp = Math.round(sum * mult);
  if (ctx.firstDuel) { const n = roll('welcome'); add('WL', 'Welcome to Learn Retro', n); xp += n; }   // not multiplied: every first duel reaches level 2
  return { xp, lines, mult, base: sum, fair, why: fair ? (mult === XP_BEGINNER_LATE ? 'More than 10 Beginner duels today: x0.25.' : late ? 'More than 40 wins today: computer wins pay half.' : '') : 'Undo or more than 3 Hints: base XP only.' };
}
// what going from level n to n+1 costs (1.93, the squared curve; Zack, 2026-12-10): 60 + 40(n-1) up to level 30 (unchanged from 1.92),
// then round(1220 * (n/30)^2), so every level from 31 to 100 costs more than the one before. From 100 on every level costs what 100 does
// (13,556 XP; Zack, 2026-12-31: "Should we ease the curve on leveling at higher levels?"). No cap, and nobody goes back a level.
// XP_CURVE: 193 (the default, and the Worker's from its 1.93 deploy); the game sets 192 with xpCurve() on the live game until 1.93 ships
let XP_CURVE = 193; function xpCurve(v) { XP_CURVE = v; }
function xpNeed(n) { return XP_CURVE === 192 ? xpNeed192(n) : n <= 30 ? 60 + 40 * (n - 1) : Math.round(1220 * (Math.min(n, 100) / 30) ** 2); }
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
// rookie is everyone's from the start (no row). lv20, lv30, lv40 and streak5 are retired: their rows stay, nothing shows them.
// The level titles are the level names above, by id (2026-12-31): lv10 (Regular) comes at level 5 and lv50 (Top Decker) at 35, so nobody loses one.
// 1.93 level and leaderboard badges (Zack, 2026-12-10, picked reachable spacing; spec notes/sessions/game-design/specs/badges-193.md): lv150, lv250,
// lv300, lv400 (Duel King moved here from lv500), week_top5 / week_top10 (Total board, a finished week), all_top3 / 5 / 10 (best all-time Total place).
const BADGES = { lv1000: ['Millennium Duelist', 'm'], lv750: ['Eternal', 'm'], lv500: ['Overlord', 'm'], lv400: ['Duel King', 'm'], lv300: ['Titan', 'm'], lv250: ['Living Legend', 'm'], streak50: ['Unbeatable', 'm'], grand_champion: ['Grand Champion', 'm'], perfect10: ['Perfect Game', 'm'],
  lv100: ['Legend', 'l'], lv125: ['Warlord', 'l'], lv175: ['Sovereign', 'l'], lv200: ['Conqueror', 'l'], tour250: ['King of Games', 'l'], streak25: ['Immortal', 'l'], number_one: ['Number One', 'l'], login365: ['Old Faithful', 'l'], lv150: ['Card Master', 'l'], all_top3: ['Podium', 'l'],
  lv75: ['Mastermind', 'e'], lv50: ['Top Decker', 'e'], giant_slayer: ['Giant Slayer', 'e'], streak10: ['Unstoppable', 'e'], iron_wall: ['Iron Wall', 'e'], first_turn: ['One Turn Wonder', 'e'], every_format: ['Globetrotter', 'e'], login100: ['Ironclad', 'e'], week_top5: ['Top Seed', 'e'], all_top5: ['Champion', 'e'], all_top10: ['Elite', 'e'],
  lv25: ['Locals Champ', 'r'], comeback: ['Comeback Kid', 'r'], flawless: ['Untouchable', 'r'], duels100: ['Centurion', 'r'], special_win: ['Miracle Drawer', 'r'], login30: ['Devoted', 'r'], week_top10: ['Contender', 'r'],
  rookie: ['Rookie', 'c'], tutorial: ['Student', 'c'], first_win: ['Victor', 'c'], lv10: ['Regular', 'c'], login7: ['Checked In', 'c'] };
// Computer tournaments (2026-12-24): a title for the first tournament won in each format, given by the server with the prize (js/tournament-prize.js)
const TR_TITLES = { goat: 'tr_goat', pc: 'tr_pc', edison: 'tr_edison', tengu: 'tr_tengu', redu: 'tr_redu', hat: 'tr_hat' };
Object.assign(BADGES, { tr_goat: ['Goat Tournament Winner', 'e'], tr_pc: ['Perfect Circle Tournament Winner', 'e'], tr_edison: ['Edison Tournament Winner', 'e'], tr_tengu: ['Tengu Tournament Winner', 'e'], tr_redu: ['REDU Tournament Winner', 'e'], tr_hat: ['HAT Tournament Winner', 'e'] });
// the ids the 1.92 game knows: the server sends an older game only these, so it never meets a badge it can't draw
const BADGES_192 = ['lv10', 'lv20', 'lv30', 'lv40', 'lv50', 'first_win', 'flawless', 'comeback', 'special_win', 'streak5', 'giant_slayer', 'every_format', 'duels100', 'tutorial'];
// Gauntlet rewards (1.96; Zack, 2026-12-12, spec notes/sessions/game-design/specs/gauntlet-gameplay.md, "Run rewards" and "Rewards, round 2").
// Every Gauntlet cosmetic, earned only there. Each boss win and each run clear rolls one drop: a rarity first (GX_ODDS, tilted up by Hardcore,
// Advanced or Tournament, best of 3 and a clear), then an item of that rarity the player doesn't own yet; a rarity with nothing left steps to the
// nearest one that has something (the lower one on a tie). id -> [kind: title|board|style|sleeve, name, rarity, when, fixed]. when limits where an item
// can drop ({ ev: 'clear', fmt, hc, adv, bo3 }); fixed items never drop (they are guaranteed rewards). Titles join BADGES below, so they work
// like every other title. The champion badge per format (gold once cleared on Hardcore) and Retro City Legend (all three formats cleared) are
// given on top of the drops. Art for boards and styles is placeholder until visual-design's (js/gauntlet-rewards.js GX_ART).
const GX_POOL = {
  gx_walkin: ['title', 'Walk-In', 'c'], gx_binder: ['title', 'Binder Kid', 'c'], gx_regular: ['title', 'Shop Regular', 'c'], gx_cracker: ['title', 'Pack Ripper', 'c'],
  gx_s_chrome: ['style', 'Chrome', 'c'],
  gx_goat_champ: ['title', 'Goat City Champ', 'r', { ev: 'clear', fmt: 'goat' }], gx_pc_champ: ['title', 'Perfect Circle City Champ', 'r', { ev: 'clear', fmt: 'pc' }],
  gx_edison_champ: ['title', 'Edison City Champ', 'r', { ev: 'clear', fmt: 'edison' }], gx_mallrat: ['title', 'Mall Kid', 'r'], gx_sage: ['title', 'Side Deck Sage', 'r'],
  gx_s_neon: ['style', 'Neon', 'r'],
  gx_last: ['title', 'Last One Standing', 'e', { hc: 1 }], gx_breaker: ['title', 'Boss Breaker', 'e'], gx_night: ['title', 'Night Shift', 'e'],
  gx_s_holo: ['style', 'Holo', 'e'],
  gx_key: ['title', 'Key to the City', 'l'], gx_main: ['title', 'Main Event', 'l'], gx_s_prism: ['style', 'Prism', 'l'],
  gx_legend: ['title', 'Retro City Legend', 'l', null, 1],
  // fixed unlocks, never dropped (blueprint 2026-12-13): a stage's board and sleeve the first time its boss is beaten; Retro City's on a run clear
  gx_b_shop: ['board', 'Card Shop', 'e', null, 1], gx_b_hall: ['board', 'Convention Hall', 'e', null, 1], gx_b_arena: ['board', 'Arena Stage', 'e', null, 1],
  gx_b_day: ['board', 'Retro City', 'e', null, 1], gx_b_night: ['board', 'Retro City at night', 'l', null, 1],
  gx_sl_tetsu: ['sleeve', 'Old Man Tetsu', 'r', null, 1], gx_sl_mirai: ['sleeve', 'Mirai Kurogane', 'e', null, 1], gx_sl_yoru: ['sleeve', 'Dr. Yoru Shinsei', 'l', null, 1],
  gx_sl_city: ['sleeve', 'Retro City', 'r', null, 1], gx_sl_gold: ['sleeve', 'Retro City gold foil', 'l', null, 1],
  gx_final: ['title', 'The Final Answer', 'm', { ev: 'clear', hc: 1, adv: 1, bo3: 1 }], gx_urban: ['title', 'Urban Legend', 'm'], gx_s_void: ['style', 'Void', 'm'] };
// Gauntlet titles share the title picker. Inventory is separate from XP awards.
for (const [id, it] of Object.entries(GX_POOL)) if (it[0] === 'title') BADGES[id] = [it[1], it[2]];
// the champion badge of each format, gold once cleared on Hardcore, worn as a title too (a player's report, 2026-12-25: the Titles page offered it and the
// account refused it). Not enumerable: they have names and rarities like the rest, and stay out of the badge lists and counts.
const GX_CHAMPS = { goat: 'Goat', pc: 'Perfect Circle', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT' };
for (const [f, n] of Object.entries(GX_CHAMPS)) for (const [end, tag, r] of [['', '', 'r'], ['_gold', ' (gold)', 'l']]) Object.defineProperty(BADGES, 'gx_champ_' + f + end, { value: [`${n} champion${tag}`, r] });
const GX_RAR = ['c', 'r', 'e', 'l', 'm'];
// the odds: rarity -> [weight, x per tilt step]. Each of Hardcore, Advanced (or Tournament), best of 3 and a run clear is one step
// (relative weights before applying the minimum rarity)
const GX_ODDS = { c: [52, 0.75], r: [28, 0.95], e: [13, 1.2], l: [5, 1.4], m: [2, 1.6] };
const GX_BOSS = [3, 9, 13];   // the boss stops on the run's road (js/gauntlet-run.js ROAD); the last is the final boss
const GX_LEVELS = ['beginner', 'intermediate', 'advanced', 'tournament'];
const gxIsId = id => /^gx_/.test(String(id || ''));
// what a drop depends on, from the run: ev 'boss'|'clear'
const gxCtx = (run, ev, stop = run.stop) => ({ ev, finalBoss: ev === 'boss' && stop === GX_BOSS[GX_BOSS.length - 1], fmt: run.fmt, hc: run.mode === 'hardcore' ? 1 : 0, adv: run.level === 'advanced' || run.level === 'tournament' ? 1 : 0, bo3: +run.bo === 3 ? 1 : 0 });
const gxFloor = ctx => ctx.ev === 'clear' || ctx.finalBoss ? 'e' : 'r';   // the lowest rarity a drop can be
function gxWeights(ctx) {
  const n = (ctx.hc ? 1 : 0) + (ctx.adv ? 1 : 0) + (ctx.bo3 ? 1 : 0) + (ctx.ev === 'clear' ? 1 : 0);
  // the final boss and run clear each drop Epic or better.
  // and a boss never drops a Common, first run or tenth (Zack, 2026-12-16: "after beating a boss, you shouldn't get a common drop... even if you've played through it multiple times")
  const lo = GX_RAR.indexOf(gxFloor(ctx));
  return Object.fromEntries(GX_RAR.map((r, i) => [r, i < lo ? 0 : GX_ODDS[r][0] * GX_ODDS[r][1] ** n]));
}
function gxCan(id, ctx) {
  const it = GX_POOL[id]; if (!it || it[4] || it[0] === 'style') return false; const w = it[3] || {};   // badge styles stay out of the drops until a screen shows them (Zack, 2026-12-23); ones already won are kept
  return (!w.ev || w.ev === ctx.ev) && (!w.fmt || w.fmt === ctx.fmt) && (!w.hc || !!ctx.hc) && (!w.adv || !!ctx.adv) && (!w.bo3 || !!ctx.bo3);
}
// one drop from two random numbers in [0, 1) (the game rolls them with crypto): { id, rar, rolled } or null when nothing is left
function gxDrop(ctx, owned, u1, u2) {
  const W = gxWeights(ctx), tot = GX_RAR.reduce((a, r) => a + W[r], 0); let x = u1 * tot, rolled = 'm';
  for (const r of GX_RAR) { if (x < W[r]) { rolled = r; break; } x -= W[r]; }
  const left = r => Object.keys(GX_POOL).filter(id => GX_POOL[id][2] === r && gxCan(id, ctx) && !owned.includes(id)), i0 = GX_RAR.indexOf(rolled);
  /* nothing left at the rolled rarity: look rarer first, then down, never under the floor (owning every Common used to hand out Commons anyway) */
  const lo = GX_RAR.indexOf(gxFloor(ctx));
  for (let d = 0; d < GX_RAR.length; d++) for (const j of d ? [i0 + d, i0 - d] : [i0]) { const r = GX_RAR[j]; if (!r || j < lo) continue; const L = left(r); if (L.length) return { id: L[Math.min(L.length - 1, Math.floor(u2 * L.length))], rar: r, rolled }; }
  return null;
}
// the guaranteed rewards of a clear: the format's champion badge (n clears, gold once one is on Hardcore) and, with all three formats, Retro City Legend
function gxChamp(champ, fmt, hc, at) { const c = { ...(champ || {}) }, o = c[fmt] || { n: 0, hc: 0, at }; c[fmt] = { n: o.n + 1, hc: o.hc || (hc ? 1 : 0), at: o.at || at }; return c; }
const gxLegend = champ => XP_LEGACY.every(f => champ && champ[f] && champ[f].n > 0);
const LOGIN_BADGES = [['login7', 7], ['login30', 30], ['login100', 100], ['login365', 365]];
// a fair win: no undo and 3 Hints at most (Zack's fairness rule for badges)
const xpFair = d => !(d.undos > 0) && !(d.hints > 3) && d.ol !== 1;   // an opponent who left before turn 4 (ol 1) is no fair win: no streaks or win badges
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
  const ok = { lv10: levelAfter >= 5, lv25: levelAfter >= 25, lv50: levelAfter >= 35, lv75: levelAfter >= 75, lv100: levelAfter >= 100, lv125: levelAfter >= 125, lv150: levelAfter >= 150, lv175: levelAfter >= 175, lv200: levelAfter >= 200, lv250: levelAfter >= 250, lv300: levelAfter >= 300, lv400: levelAfter >= 400, lv500: levelAfter >= 500, lv750: levelAfter >= 750, lv1000: levelAfter >= 1000,
    first_win: win && d.ol !== 1, flawless: fair && d.lpLost === 0 && !d.ol, comeback: fair && d.minLp > 0 && d.minLp <= 1000, special_win: win && !!d.alt, duels100: (ctx.duels || 0) >= 100,
    iron_wall: fair && d.level === 'tournament' && d.lpLost === 0 && !d.ol, giant_slayer: bs.tw >= 25, tour250: bs.tw >= 250,
    streak10: bs.sn >= 10, streak25: bs.sa >= 25, streak50: bs.st >= 50, perfect10: bs.sp >= 10, every_format: XP_LEGACY.every(f => (fw[f] || 0) >= 25),
    /* a win on the duel's first turn (a player's idea, 2026-12-25). Not in Rapid (4000 LP), and not when the opponent quit (xpFair) or ran out of time (clk) */
    first_turn: fair && d.turn === 1 && !d.second && !d.clk && !(d.modes || []).includes('rapid'),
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
// Skills (Zack, 2026-12-31): nine, 1 to 99, each on its own and apart from the player level; everyone starts at 1. A duel in any mode counts, won or
// lost, the Gauntlet too; practice, giving up, a loss before your turn 5 and an opponent who left before turn 4 don't (the XP rules above).
// d.sk: what the player did (engine-ygo.js skill()). An average duel gives about 100 XP in a skill, a deck built for it about 200.
const SKILLS = [['swordplay', 'Swordplay'], ['demolition', 'Demolition'], ['cunning', 'Cunning'], ['sorcery', 'Sorcery'], ['conjuring', 'Conjuring'], ['reflexes', 'Reflexes'], ['necromancy', 'Necromancy'], ['instinct', 'Instinct'], ['fortitude', 'Fortitude']];
const SK_KEYS = ['bk', 'bd', 'st', 'me', 'tr', 'sp', 'ns', 'ss', 'tb', 'xs', 'l2', 'l3', 'rv', 'gf', 'mf', 'hd', 'hl'];
const SK_CAP = 300, SK_MAX = 99;   // the most one duel gives a skill; the last level
// only known counts, whole numbers, 0 to 99,999: the game sends them with the saved duel
const skClean = k => { const o = {}; if (k && typeof k === 'object') for (const x of SK_KEYS) { const n = Math.floor(+k[x]); if (n > 0) o[x] = Math.min(n, 99999); } return o; };
// the XP one duel gives each skill, in SKILLS order. ctx as xpFor's (winsToday)
function skillGain(d, ctx = {}) {
  const none = SKILLS.map(() => 0);
  if (!d || !d.sk || d.practice || d.gaveUp || !(d.result === 'win' || d.result === 'loss') || d.ol === 1 || d.ol === 3 || d.result === 'loss' && !(d.yourTurns >= 5)) return none;
  const k = Object.fromEntries(SK_KEYS.map(x => [x, 0])); Object.assign(k, skClean(d.sk));
  const raw = [25 * k.bk + k.bd / 100, 50 * k.st + 40 * k.me, 50 * k.tr, 40 * k.sp, 10 * k.ns + 15 * k.ss + 40 * k.tb + 75 * k.xs, 150 * k.l2 + 300 * k.l3, 60 * k.rv + 60 * k.gf, 22 * k.mf, 45 * k.hd + k.hl / 10];
  // online pays x1.5, like player XP, on top of the cap: up to 450 (Zack, 2026-12-31: "we should do a boost on skilling xp for online duels to encourage online play")
  const mult = (d.source === 'online' ? XP_ONLINE : d.level === 'beginner' ? 0.5 : 1) * (d.result === 'win' && d.source !== 'online' && (ctx.winsToday || 0) >= XP_DAY_WINS ? XP_DAY_LATE : 1);
  return raw.map(v => Math.round(Math.min(SK_CAP, v) * mult));
}
// what going from skill level n to n+1 costs: 50 at 7,500 XP (75 average duels), 90 at about 68,600, 99 at about 130,100 (Zack, 2026-12-31)
const skillNeed = n => Math.round(100 + 4.76 * 1.0809 ** (n - 1));
function skillLevel(xp) {
  let lv = 1, left = Math.max(0, Math.floor(xp || 0));
  while (lv < SK_MAX && left >= skillNeed(lv)) { left -= skillNeed(lv); lv++; }
  return lv >= SK_MAX ? { level: SK_MAX, into: 0, need: 0 } : { level: lv, into: left, need: skillNeed(lv) };
}
const skillTotal = xps => SKILLS.reduce((a, _, i) => a + skillLevel(xps && xps[i]).level, 0);   // Total skill level, out of 891
// XP:END
export { GX_CHAMPS, GX_POOL, TR_TITLES, GX_RAR, GX_ODDS, GX_BOSS, GX_LEVELS, gxIsId, gxCtx, gxWeights, gxFloor, gxCan, gxDrop, gxChamp, gxLegend };
export { xpLooks, XPR, XP_MULT, XP_RAPID, XP_FORMATS, XP_MODES, XP_BOARDS, RANKS, BADGES, BADGES_192, LOGIN_BADGES, xpFair, xpBsStep, xpLogin, xpRoll, xpFor, xpNeed, xpNeed192, xpOffset, xpCurve, xpLevel, xpRank, xpStars, xpBadges, XP_CH, xpChPick, xpChallenges, xpChView };
export { SKILLS, SK_KEYS, SK_CAP, SK_MAX, skClean, skillGain, skillNeed, skillLevel, skillTotal };
