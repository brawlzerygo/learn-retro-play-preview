import {ddKey,bindRanks,dismissRanks} from './rankSelect.js?v=1277&b=1798868486';
import { skillGrid } from './skills-ui.js?v=1277&b=1798868486';
import {RK_ON,RD,initRanked,rankedPress,mine as rkMine,boardH as rkBoard,spot as rkSpot,fmtKey as rkFmtKey,seasonKey as rkSeasonKey,loadMe as rkLoad,loadBoard as rkLoadBoard,rkFmt,setFmt as rkSet,byKey as rkByKey,setBy as rkSetBy,seasonDue} from './ranked.js?v=1277&b=1798868486';
import {pz,ic,face,cap,box,bar,tabs as tabBar,seg} from './panes.js?v=1277&b=1798868486';
/* XP and the Ranks tab (1.90; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md, mock-ups play/mockups/xp/).
   Signed in: the accounts Worker counts each duel's XP from the saved duel (POST /xp/claim) and keeps the boards; the game only shows it.
   v2 for 1.92 (spec at the top of play/XP_PLAN.md): only signed-in players earn XP. A guest's duels show the XP they would have earned
   (same rules, js/xp.js) and are held in this browser (lrplay:xp, held: duel ids and their one-time keys); making a profile here moves the
   held duels over (POST /xp/claim-guest, once per profile on this browser). The look of all this waits for game-design's mock-up. */
import { skillGain, xpFor, xpLevel as xpLevelRaw, xpRank, xpLooks, xpStars, RANKS, XPR, XP_MULT, XP_RAPID, BADGES, XP_FORMATS, LOGIN_BADGES, xpLogin, xpCurve, xpOffset, GX_POOL, GX_CHAMPS, TR_TITLES } from './xp.js?v=1277&b=1798868486'; import { TOURNEY_ON } from './tournament-run.js?v=1277&b=1798868486';
import { addSkillTitles, SKILL_TITLES, skillHow } from './skill-rewards.js?v=1277&b=1798868486';
import { initSkills, setLast, skillsFrom, skillsClaimed, changed as skillsChanged } from './skills.js?v=1277&b=1798868486';
// 1.93's squared XP curve (Zack 2026-12-10) is on for localhost and the preview; the live game keeps the 1.92 curve until 1.93 ships, when
// server/xp-off-193.sql fills every account's offset and the accounts Worker deploys. On the 1.93 push: delete this line and C193's check below.
const C193 = true;   // 1.93's squared XP curve is live (Hotfix v785, 2026-12-10)
// Your level = the curve's level of your XP total plus your offset (xpOffset in xp.js: saved once at the switch, so nobody goes back a
// level while totals and leaderboards stay as they are). Signed in: the server's off (a server from before 1.93 sends none: then the
// offset of the current total, which shows the level the old curve gives). Guest: the local offset set once in loadL. Every xpLevel
// in this file is your own level; other players' levels come from the server.
const myOff = () => { const L = loadL(); if (!signedIn()) return L.off || 0; if (L.srvUid === myUid() && L.srvOff != null) return L.srvOff; return C193 ? xpOffset(L.srv || 0) : 0; };
const xpLevel = t => xpLevelRaw((t || 0) + myOff());
import { GI } from './xpicons.js?v=1277&b=1798868486';
import { metaInit, metaOpen, metaHTML, metaClick, metaChange } from './meta.js?v=1277&b=1798868486';
import { PC_ON, NEW_FORMATS, fmtName } from './formats.js?v=1277&b=1798868486';   // Perfect Circle's boards and lists open with 1.94

let G = null;
const LK = 'lrplay:xp';
// the rank frames keep their 1.90 styles (css/site.css .r-*) until the mock-up gives each new rank its own
const rkKey = r => (xpLooks(['common', 'rare', 'super', 'ultra', 'secret', 'legend'])[r] || 'common');
// the boards: Total (computer and online together), each format, each mode. Online, Perfect Circle and No banlist join when they ship.
const BOARDS = [['total', 'Total'], null, ['goat', 'Goat'], ...(PC_ON ? [['pc', 'Perfect Circle']] : []), ['edison', 'Edison'], ...NEW_FORMATS.map(f => [f, fmtName(f)]), null, ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['rapid', 'Rapid Retro']];
const MODE_NAME = { goat: 'Goat', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT', pc: 'Perfect Circle', sealed: 'Sealed', draft: 'Draft', random: 'Jank', nobanlist: 'No banlist', rapid: 'Rapid', gauntlet: 'Gauntlet', gxown: 'Gauntlet: own deck' };
const duelName = x => [MODE_NAME[x.fmt] || MODE_NAME[x.mode] || '', ...(x.modes || []).map(k => MODE_NAME[k])].filter(Boolean).join(' · ');
const num = n => Number(n || 0).toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chiDay = (t, week) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date(t));
  const g = k => p.find(x => x.type === k).value, day = `${g('year')}-${g('month')}-${g('day')}`;
  if (!week) return day; const back = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')); const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); };

/* ---------- this browser's XP (guests; signed-in players also keep the last server total here, to draw the bar before the server answers) ---------- */
// a guest's level offset for the 1.93 curve, set once (same level, same share into it; the total itself never changes; cv marks it done)
const loadL = () => { try { const o = JSON.parse(localStorage.getItem(LK)); if (o && Array.isArray(o.list)) { if (C193 && o.cv !== 193) { o.off = xpOffset(o.total || 0); o.cv = 193; localStorage.setItem(LK, JSON.stringify(o)); } return o; } } catch (e) {} return { total: 0, list: [], held: [], off: 0, cv: C193 ? 193 : undefined }; };
const saveL = o => { try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) {} };
function localCtx(d) {
  const L = loadL(), today = chiDay(Date.now());
  const day = L.list.filter(x => chiDay(x.at) === today);
  let streak = 0; for (const x of L.list) { if (x.result !== 'win') break; streak++; }   // newest first
  return { firstDuel: !L.list.length && !(L.srv > 0), firstWinToday: d.result === 'win' && !day.some(x => x.result === 'win'), streak, beginnerToday: day.filter(x => x.level === 'beginner').length, winsToday: day.filter(x => x.result === 'win').length };
}
// a guest's duel: what it would have earned, held in this browser until a profile is made here (at most 100, the last 30 days on the server)
function localAdd(d, r) {
  const L = loadL(), sg = skillGain(d, localCtx(d)); L.total = (L.total || 0) + r.xp; if (sg.some(v => v)) L.sk = sg.map((v, i) => ((L.sk || [])[i] || 0) + v);   // a guest's skills, kept here until they make a profile
  L.list.unshift({ at: Date.now(), fmt: d.fmt, modes: d.modes, level: d.level, result: d.result, xp: r.xp, lines: r.lines });
  L.list = L.list.slice(0, 60); saveL(L); if (sg.some(v => v)) { setLast(sg); skillsChanged(); } return L.total;
}
function localHeld(duel, xk, xp, at) {
  const L = loadL(), e = L.list.find(x => x.at === at); if (e) { L.total = (L.total || 0) - e.xp + xp; e.xp = xp; e.duel = duel; }
  if (duel && xk) { L.held = [{ duel, xk, at }, ...(L.held || [])].slice(0, 100); } saveL(L);
}
const signedIn = () => !!(G && G.signedIn && G.signedIn());
// the signed-in player's server XP total, kept with whose it is, so the top-right level, Profile and Ranks all show the same number (Zack, 2026-12-08:
// the top right still showed a test account's Lv 23 while Ranks showed Lv 1)
const myUid = () => { try { return G && G.uid ? G.uid() || '' : ''; } catch (e) { return ''; } };
function setSrv(total, off) { const L = loadL(); L.srv = total; L.srvOff = off == null ? null : off; L.srvUid = myUid(); saveL(L); window.lrCards?.refresh?.(total); }
const srvNow = () => { const L = loadL(); return L.srv != null && L.srvUid && L.srvUid === myUid() ? L.srv : null; };

/* ---------- the accounts Worker ---------- */
// leaderboards and /xp/me are kept 3 minutes in this tab, so moving between boards and tabs reads nothing again on the server
// (Zack, 2026-12-07: "light on worker checks/rows/usage"); a new duel's XP clears them
const MEMO = new Map(), MEMO_MS = 180000;
const memoOk = p => /^\/xp\/(board\b|me\b)/.test(p);
const ME = '/xp/me?nb=1&gx=1';   // nb: this game draws the 1.93 badges (older games get only the 1.92 ids)
// the nine skills' XP comes with /xp/me and with each counted duel (js/skills.js keeps the last)
const skillsIn = (path, j) => { if (path === ME) skillsFrom(j.sk); else if (path === '/xp/claim') skillsClaimed((j.claimed || [])[0]); };
async function call(path, body, method) {
  const A = G && G.acct; if (!A) return null;
  // testing only, localhost: ?badgetest answers Ranks with some badges earned, to check the shelves (Collection) with owned and locked items
  if (path === ME && location.hostname === 'localhost' && /[?&]badgetest\b/.test(location.search)) return { status: 200, total: +(/[?&]xpt=(\d+)/.exec(location.search) || [0, 90000])[1], off: 0, title: 'comeback', badges: ['first_win', 'lv10', 'lv25', 'comeback', 'duels100', 'login7', 'flawless', 'giant_slayer'].map((b, i) => ({ badge: b, at: new Date(Date.now() - i * 1e8).toISOString() })) };
  if (path === '/me/title' && location.hostname === 'localhost' && /[?&]badgetest\b/.test(location.search)) return { status: 200 };
  const mk = !body && !method && memoOk(path) ? path + "|" + (A.uid ? A.uid() : "") : null, hit = mk && MEMO.get(mk);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.v;
  if (body || method) MEMO.clear();
  if(A.rewardRequest && signedIn() && (path===ME || path==='/xp/claim')){
    try {
      const j=await A.rewardRequest(myUid(),path,body);
      if(j.status===200 && (!Number.isFinite(j.total) || (path===ME && !Array.isArray(j.badges))))return null;
      if(j.status===200)skillsIn(path,j); if(mk && j.status===200)MEMO.set(mk,{at:Date.now(),v:j});
      return j;
    } catch {return null}
  }
  const tok = await A.token();
  try { const r = await fetch(A.API + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); j.status = r.status; self.lrPeople?.(j); if (r.ok) skillsIn(path, j); if (mk && r.ok) MEMO.set(mk, { at: Date.now(), v: j }); return j; } catch (e) { return null; }
}
const pidOf = () => { try { return localStorage.getItem('lrplay:pid') || undefined; } catch (e) { return undefined; } };
// once per profile on this browser: the guest duels saved from here join the profile, and the picture goes to the boards
let joining = false;
async function joinGuest() { if (joining) return; joining = true; try { await joinGuestNow(); } finally { joining = false; } }
async function joinGuestNow() {
  if (!signedIn() || !G.uid) return; const uid = G.uid(); if (!uid) return; const k = 'lrplay:xpg:' + uid;
  try { if (localStorage.getItem(k)) return; } catch (e) { return; }
  const L0 = loadL(), held = (L0.held || []).filter(h => Date.now() - h.at < 29 * 864e5).map(h => ({ duel: h.duel, xk: h.xk }));
  const r = await call('/xp/claim-guest', { pid: pidOf(), held, off: loadL().off || 0 }); if (r && r.status === 409) { try { localStorage.setItem(k, '1'); } catch (e) {} return; }   // not a new profile: held XP stays a guest's
  if (!r || r.status !== 200) return;
  try { localStorage.setItem(k, '1'); } catch (e) {}
  const L = loadL(); L.srv = r.total; L.srvOff = r.off == null ? null : r.off; L.srvUid = myUid(); L.held = []; L.total = 0; L.sk = null; L.list = []; saveL(L);   // the held XP is on the profile now
  let pf = null; try { pf = JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) {}
  if (pf) call('/me/pfp', { pfp: String(pf) });
}

// Transfer saved progress (Profile, Account): the signed-out XP this browser still holds joins an account of any age, once
self.lrMoveXP = async () => {
  const L = loadL(), held = (L.held || []).filter(h => Date.now() - h.at < 29 * 864e5).map(h => ({ duel: h.duel, xk: h.xk }));
  if (!signedIn() || !held.length) return;
  const r = await call('/xp/claim-guest', { pid: pidOf(), held, move: true }); if (!r || r.status !== 200) return;
  const N = loadL(); N.srv = r.total; N.srvOff = r.off == null ? null : r.off; N.srvUid = myUid(); N.held = []; N.total = 0; N.sk = null; N.list = []; saveL(N); acctLevel();
};
self.lrGuestXP = () => (loadL().held || []).length ? loadL().total || 0 : 0;

/* ---------- after a duel ---------- */
// d: the duel's facts (js/game.js xpFacts). Returns a handle the game gives the saved duel's id to (claim) once the save answers.
// online games (1.93): the room server counts the XP and each seat gets its share with the result; the top bar and Profile catch up
self.lrXpGot = r => { if (!r || r.total == null) return; setSrv(r.total, r.off); const c0 = (r.claimed || [])[0]; skillsClaimed(c0); if (c0 && c0.login) streakStep(c0.login, !!c0.loginStep, c0.loginBadges); };
/* one missed request used to end it, with "this XP wasn't added", though the server counts a duel it has the next time the game opens (R-2315,
   Dec 23). Asked again after 2 s and 6 s when there was no answer; the server counts a duel once, so asking twice adds nothing twice. */
const noAnswer = r => !r || r.status === 429 || r.status >= 500;
const linked = () => { try { return (JSON.parse(localStorage.getItem('lrplay:set')) || {}).share !== false; } catch (e) { return true; } };   // an older choice (Link my duels off): the server can't tell the duel is theirs later
async function claimTry(body) {
  const t0 = Date.now(); let r = await call('/xp/claim', body);
  for (const ms of [2000, 6000]) { if (!noAnswer(r) || Date.now() - t0 > 20000) break; await new Promise(f => setTimeout(f, ms)); r = await call('/xp/claim', body); }
  return r;
}
// a duel that saved late (js/duel-outbox.js): its XP is counted now, with nothing on screen but the new total
export async function claimLate(duelId, xk) {
  if (!signedIn()) return; const r = await claimTry({ duel: duelId, pid: pidOf(), xk, nb: 1, day: dayStr() }); if (!r || r.status !== 200) return;
  RK.me = null; MEMO.clear(); self.lrXpGot(r); acctPaint();
}
export function xpAfterDuel(d, host, onXp, current = () => true) {   // onXp(xp, totalAfter): the Gauntlet adds each duel's XP to its run (v1.96)
  if (!host && !onXp) return { claim() {} };
  const ctx = localCtx(d), est = xpFor(d, ctx), L = loadL(), signed = signedIn();
  const before = signed ? (srvNow() || 0) : (L.total || 0);
  let at = 0; if (!signed) { localAdd(d, est); at = loadL().list[0].at; }
  // the card waits for the server's count (up to 2.5 s) so it pops in once with the real numbers, not an estimate that then changes
  const give = host?.paint; if (give) host = null;   // the post-duel screen draws it (js/post-duel.js)
  if (host) { host.hidden = true; host.innerHTML = ''; }
  const afterXP = host ? window.lrCards?.waitForXP?.() : null;
  let shown = false;
  const show = (r, b, st) => {
    shown = true; clearTimeout(tm);
    if (host?.isConnected && current()) {
      paint(host, d, r, b, st);
      const card = document.querySelector('#xvRes');
      if (card && !card.hidden && !card.dataset.done) card.afterXP = afterXP;
      else afterXP?.();
    } else afterXP?.();
    if (give && current()) give(xpModel(d, r, b, st));
    if (onXp) onXp(r.xp || 0, (b || 0) + (r.xp || 0));
  };   // called again when the server's count replaces the estimate
  const tm = setTimeout(() => { if (!shown) show(est, before, ''); }, 2500);
  return {
    async claim(duelId, xk, kept) { const paint = (h, dd, r, b, st) => show(r, b, st);
      // a guest: roll the held amount from the saved duel's id (what the server will count if a profile is made here) and keep the key
      if (!signed) { guestStreak(d); if (duelId) { const g = xpFor(d, ctx, +String(duelId).replace(/^D-/, '') - 1000); localHeld(duelId, xk, g.xp, at); paint(host, d, g, before, ''); } return; }
      if (!duelId) { paint(host, d, est, before, kept ? 'late' : 'offline'); return; }   // kept: the game sends the duel again by itself (js/duel-outbox.js)
      const r = await claimTry({ duel: duelId, pid: pidOf(), xk, nb: 1, day: dayStr() });
      if (!r || r.status !== 200) { paint(host, d, est, before, noAnswer(r) && linked() ? 'late' : 'offline'); return; }
      const c0 = (r.claimed || [])[0]; if (c0 && c0.login) streakStep(c0.login, !!c0.loginStep, c0.loginBadges);
      const c = (r.claimed || [])[0]; RK.me=null; MEMO.clear(); setSrv(r.total, r.off); acctPaint();   // the top right's "Lv N" and Profile's strip show the new total right away (they waited for the next sign-in event: a player's report, R-1739, 2026-12-13)
      if (c) paint(host, d, c, r.total - c.xp, ''); else paint(host, d, est, before, '');
    }
  };
}
/* ---------- the XP v2 screens (1.92), built from game-design's mock-ups play/mockups/xp2/ (Zack, 2026-12-07: "exactly down to the pixel").
   Markup mirrors the mock-up's index.html; the styles are css/xp2.css. ---------- */
const ico = k => `<svg viewBox="0 0 512 512"><path d="${GI[k] || ''}"/></svg>`;
const chev = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
// each rank: its frame class, chip icon and the colour its level-up line takes (the mock-up's second ring colour)
const RANKV = xpLooks([['r1', 'p1', '#a8957a'], ['r2', 'p2', '#2f8a80'], ['r3', 'bonus', '#7046b8'], ['r4', 'high', '#e0901a'], ['r5', 'boss', '#b8241a'], ['r6', 'hof', '#e8501a']]);
// each badge: icon, colour (by rarity) and how you earn it (1.93 titles: notes/sessions/game-design/specs/titles-and-login-streak.md; ids in js/xp.js BADGES)
const RCOL = { c: '#d9cbb4', r: '#5fc4b8', e: '#b28ae8', l: '#ffcf3f', m: '#ff7a90' }, RNAME = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic' };
const BHOW = { lv1000: ['rune', 'Reach level 1,000'], lv750: ['moon', 'Reach level 750'], lv500: ['skull', 'Reach level 500'], lv400: ['crown', 'Reach level 400'], lv300: ['winged', 'Reach level 300'], lv250: ['laurel', 'Reach level 250'], lv150: ['shark', 'Reach level 150'],
  week_top5: ['starmedal', 'Finish a week in the top 5 on Total'], week_top10: ['medal', 'Finish a week in the top 10 on Total'],
  all_top3: ['podium', 'Reach the top 3 all time on Total'], all_top5: ['trophy', 'Reach the top 5 all time on Total'], all_top10: ['ribbon', 'Reach the top 10 all time on Total'], streak50: ['streak', 'Win 50 in a row against Tournament'], grand_champion: ['high', 'Finish #1 all time on Total'], perfect10: ['flawless', 'Win 10 in a row against Tournament without losing any LP'],
  lv100: ['hof', 'Reach level 100'], lv125: ['swords', 'Reach level 125'], lv175: ['mountains', 'Reach level 175'], lv200: ['boss', 'Reach level 200'], tour250: ['high', 'Win 250 duels against Tournament'], streak25: ['streak', 'Win 25 in a row against Advanced or Tournament'], number_one: ['first', 'Finish a week #1 on any leaderboard'], login365: ['hundred', '365-day duel streak'],
  lv75: ['circuit', 'Reach level 75'], lv50: ['high', 'Reach level 35'], giant_slayer: ['slayer', 'Win 25 duels against Tournament'], streak10: ['streak', 'Win 10 in a row'], iron_wall: ['flawless', 'Win against Tournament without losing any LP (no Undo, 3 Hints at most)'], first_turn: ['bolt', 'Win on the first turn of a duel (not Rapid, no Undo, 3 Hints at most)'], every_format: ['formats', 'Win 25 duels in every format'], login100: ['spark', '100-day duel streak'],
  lv25: ['bonus', 'Reach level 25'], comeback: ['comeback', 'Win from 1000 LP or less (no Undo, 3 Hints at most)'], flawless: ['flawless', 'Win without losing any LP (no Undo, 3 Hints at most)'], duels100: ['hundred', 'Finish 100 duels'], special_win: ['special', 'Win with Exodia, Destiny Board...'], login30: ['crystal', '30-day duel streak'],
  rookie: ['p1', 'Everyone starts with it'], tutorial: ['cap', 'Win the tutorial duel'], first_win: ['first', 'Win your first duel'], lv10: ['p2', 'Reach level 5'], login7: ['sun', '7-day duel streak'] };
for (const [id, [kind]] of Object.entries(GX_POOL)) if (kind === 'title') {
  const hint = { gx_last: 'Clear a Hardcore run (not with your own deck)', gx_legend: 'Clear the Gauntlet in Goat, Perfect Circle and Edison (not with your own deck)',
    gx_final: 'Clear Hardcore on Advanced or higher in best of three (not with your own deck)' }[id];   // own-deck runs give Common and Rare rewards only, and the page didn't say so (a player's report R-3095, 2026-12-31)
  // the four Common ones never drop in a starter or draft run, and the page only said "Gauntlet reward" (a player's report R-2892, 2026-12-29)
  const own = GX_POOL[id][2] === 'c' && 'Beat a Gauntlet boss with your own deck';
  BHOW[id] = ['crown', hint || own || (id.endsWith('_champ') ? 'Clear the Gauntlet in this format' : 'Gauntlet reward')];
}
for (const id of Object.values(TR_TITLES)) BHOW[id] = ['trophy', 'Win a tournament in this format'];
const BADGEV = Object.fromEntries(Object.keys(BADGES).map(id => [id, [BHOW[id][0], RCOL[BADGES[id][1]], BHOW[id][1]]]));
const BADGE_GOT = Object.fromEntries(Object.keys(BADGES).map(id => [id, 'Title unlocked: ' + BADGES[id][0]]));
const BNAME = Object.fromEntries(Object.keys(BADGES).map(id => [id, BADGES[id][0]])), BRAR = id => BADGES[id] ? BADGES[id][1] : 'c';
const tutGot = () => { try { return !!localStorage.getItem('lrplay:tutdone'); } catch (e) { return false; } };
const BIDS = Object.keys(BADGES).filter(id => TOURNEY_ON || !id.startsWith('tr_'));   // the Champion titles come with tournaments
// the Gauntlet's champion titles: worn like any other, not counted with the badges
addSkillTitles(BADGES); for (const id of Object.keys(SKILL_TITLES)) { const B = BADGES[id]; BHOW[id] = ['starmedal', skillHow('title', id)]; BNAME[id] = B[0]; BADGEV[id] = [BHOW[id][0], RCOL[B[1]], BHOW[id][1]]; }   // a skill's title, lvl 10
for (const [f, n] of Object.entries(GX_CHAMPS)) for (const end of ['', '_gold']) { const id = 'gx_champ_' + f + end, B = BADGES[id]; BHOW[id] = ['crown', `Clear the ${n} Gauntlet${end ? ' on Hardcore' : ''}`]; BNAME[id] = B[0]; BADGEV[id] = [BHOW[id][0], RCOL[B[1]], BHOW[id][1]]; }
// the title, colored by its rarity (the mock-up's .ttl; dark: on a dark card)
const ttl = (id, fs) => `<span class="ttl ${BRAR(id)}"${fs ? ` style="font-size:${fs}px"` : ''}>${esc(BNAME[id] || 'Rookie')}</span>`;
const mbx = id => `<div class="mb" style="--c:${BADGEV[id][1]}">${ico(BADGEV[id][0])}</div>`;
/* ---------- titles and the login streak (1.93; Zack approved 2026-12-09: play/mockups/profile-titles ?o=4, play/mockups/login-streak ?s=mix|mixb|mixp) ---------- */
const LGK = 'lrplay:login', TTK = 'lrplay:title';
const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;   // the device's own date
function loginLocal() { try { const l = JSON.parse(localStorage.getItem(LGK)); return l && (l.uid || '') === (signedIn() ? myUid() : '') ? l : null; } catch (e) { return null; } }
const loginSave = lg => { try { localStorage.setItem(LGK, JSON.stringify({ ...lg, uid: signedIn() ? myUid() : '' })); } catch (e) {} };
const myLogin = () => { const l = loginLocal(); return { cur: 0, best: 0, days: 0, ...((RK.me && RK.me.login) || l || {}), up: l && l.up }; };   // up: the day the streak last went up on this device (the +1 tag)
// the title in use: the server's, kept in this browser so Profile shows it before /xp/me answers
const myTitle = () => { const t = RK.me && RK.me.title; if (t) return t; try { const c = JSON.parse(localStorage.getItem(TTK)); if (c && c.uid === myUid() && BADGES[c.t]) return c.t; } catch (e) {} return 'rookie'; };
const titleKeep = t => { try { localStorage.setItem(TTK, JSON.stringify({ uid: myUid(), t })); } catch (e) {} };
// the Student badge: the tutorial is won on this device, so tell the server once
async function tutSync() { if (!signedIn() || !tutGot() || !RK.me || RK.me.badges.some(b => b.badge === 'tutorial')) return;
  const r = await call('/xp/tutorial', {}); if (r && r.status === 200) RK.me.badges.push({ badge: 'tutorial', at: new Date().toISOString() }); }
// the day's check-in: the first open of each day (the device's date). Signed in it goes to the server, which takes it only near its own date;
// guests keep it in this browser. A new day shows the pop-up (never a new player's day 1).
// the duel streak (Zack, 2026-12-09: "flip login streak to duel streak (needs to complete a duel per day)"): a day counts when you finish a
// duel that earns XP (not practice or a give-up; a loss only from your turn 5). Signed in, the server counts it with the duel's XP claim
// (POST /xp/claim with the device's date); a guest's count stays in this browser. The pop-up shows on Home after the day's first such duel.
const streakDuel = d => !!d && !d.practice && !d.gaveUp && (d.result === 'win' || d.result === 'loss') && !(d.result === 'loss' && !(d.yourTurns >= 5));
function streakStep(login, step, badges) {
  const day = dayStr(), loc = loginLocal();
  const lg = { ...login, up: step ? day : loc && loc.up, pend: step && login.days > 1 ? 1 : 0 }; loginSave(lg); if (RK.me) RK.me.login = login;
  if (badges && badges.length && RK.me) for (const b of badges) if (!RK.me.badges.some(x => x.badge === b)) RK.me.badges.push({ badge: b, at: new Date().toISOString() });
  if (lg.pend) ciPop(lg);
}
function guestStreak(d) { if (!streakDuel(d)) return; const r = xpLogin(loginLocal(), dayStr()); if (r.step) streakStep(r.lg, true, []); }
// a pop-up still owed (the page reloaded before it showed)
function owedPop() { const l = loginLocal(); if (l && l.pend && l.last === dayStr()) ciPop(l); }
// this week, Monday first: a check on every day of the current streak, today outlined, the days still to come open
function weekBoxes(lg) {
  const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const start = lg && lg.last && lg.cur ? (() => { const d = new Date(lg.last + 'T12:00:00'); d.setDate(d.getDate() - lg.cur + 1); return dayStr(d); })() : null;
  return `<div class="wk">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((n, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); const k = dayStr(d), t = dayStr(now);
    const on = start && k >= start && k <= lg.last, c = (on ? 'on' : k > t ? 'todo' : '') + (k === t ? ' today' : '');
    return `<div class="wd ${c}"><b>${n}</b><span>${on ? '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>' : ''}</span></div>`; }).join('')}</div>`;
}
const CAL = '<svg viewBox="0 0 24 24"><path d="M16 2v3"/><path d="M17 15.5v1.7l1 .625"/><path d="M21 8.936V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h3.935"/><path d="M3 9h9.873"/><path d="M8 2v3"/><circle cx="17" cy="17" r="5"/></svg>';
// the pop-up (?s=mixp): Day N in a row, the streak card, the next streak badge, Let's duel. Waits for a quiet home screen: after the version
// pop-up and the past-XP welcome, never in a duel
async function ciPop(lg) {
  const quiet = () => G.cur() === 'title' && !document.querySelector('.veil, .dlg, .cfdlg, #welcome, #xvWel, #lsPop, .dk3s') && !(G.verDue && G.verDue());
  for (let i = 0; i < 400 && !quiet(); i++) await new Promise(r => setTimeout(r, 1500));
  if (!quiet() || document.getElementById('lsPop')) return;
  if (signedIn() && !RK.me) { const me = await call(ME); if (me && me.status === 200) RK.me = me; }   // the badges you hold, so the next streak badge skips one already earned
  if (document.getElementById('lsPop')) return;
  { const l = loginLocal(); if (l) loginSave({ ...l, pend: 0 }); }
  const own = new Set(RK.me ? RK.me.badges.map(b => b.badge) : []), nx = LOGIN_BADGES.find(([id, n]) => lg.cur < n && !own.has(id)), o = document.createElement('div'); o.id = 'lsPop';
  const left = nx ? nx[1] - lg.cur : 0, nb = nx && nx[0], r = nb && BRAR(nb);
  o.innerHTML = `<div class="lsdim"></div><div class="lsbox xv lsz"><div class="lsttl">Day ${lg.cur} in a row</div>
    <div class="xv-pn"><div class="xv-pb">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><span class="gi" style="width:52px;height:52px">${CAL}</span><div style="flex:1"><div class="xv-cap">Duel streak</div><div class="big" style="font-size:34px">${lg.cur} day${lg.cur === 1 ? '' : 's'}</div></div><div style="text-align:right"><div class="xv-lbl" style="margin:0">DUELED</div><b class="xv-mono" style="font-size:20px">${num(lg.days)}</b><div class="xv-mono" style="font-size:11px;color:#7a6250">days</div></div></div>
      ${weekBoxes(lg)}
      ${nb ? `<div style="display:flex;align-items:center;gap:12px;background:#e9dfcc;border-radius:10px;padding:10px 12px;margin-top:14px">${badge(nb, 44, 1)}<div style="flex:1;min-width:0"><div style="font-size:15px"><span class="tn ${r}">${esc(BNAME[nb])}</span><span class="rtg ${r}">${RNAME[r]}</span></div><div class="xv-mono" style="font-size:11px;color:#5a4636">${left} more day${left === 1 ? '' : 's'} · duel again tomorrow</div><div style="height:8px;border-radius:5px;background:#cdbb98;overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:${Math.max(2, Math.round(lg.cur / nx[1] * 100))}%;background:#f0500f"></i></div></div></div>` : ''}
    </div></div>
    <button class="xv-k xv-o" data-ls="go">Let's duel</button></div>`;
  G.stage.appendChild(o); G.S.play && G.S.play('open');
  o.addEventListener('click', e => { const go = e.target.closest('[data-ls="go"]'); if (!go && !e.target.classList.contains('lsdim')) return; G.S.play && G.S.play('click'); o.remove(); if (go) G.show('mode'); });
}
// the Badges page's streak section (?s=mixb): the four streak badges with rarity, progress, then How it counts
// the Ranks card's second row (?s=mix): Login streak (+1 the day it went up), Days logged in, Best streak

const myPfp = () => { try { return JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) { return null; } };
// the profile picture in its rank frame (the mock-up's person outline when there's no picture)
function frame(rank, s, pfp, stars) {
  const v = RANKV[rank] || RANKV.Duelist, st = pfp && G.pfp ? G.pfp.style(pfp) : '';
  return `<div class="xv-fr xv-${v[0]}" style="--s:${s}px"><div class="xv-ring"><i${st ? ` class="xv-pic" style="${st}"` : ''}></i></div><div class="xv-chip">${ico(v[1])}</div>${stars ? `<div class="xv-stars">${'<svg aria-hidden="true"><use href="#i-star"/></svg>'.repeat(Math.min(stars, 9))}</div>` : ''}</div>`;
}
// the wrapper draws the outline and drop shadow around the cut shape (Zack, 2026-12-08: badges were "squares sitting over their frame")
const badge = (id, w, off) => { const v = BADGEV[id]; return `<div class="xv-bdw${off ? ' xv-off' : ''}" style="--b:${w}px"><div class="xv-bd" style="--c:${v[1]};--b:${w}px">${ico(v[0])}</div></div>`; };
// a badge you can tap (Zack, 2026-12-07: "if you click on a badge you should be able to see what it is and what it takes to get there")
// the badge's details in the app's confirm dialog look (.pn.dlg.askd), one Got it key; spec notes/sessions/game-design/specs/ranks-fixes.md
function badgeInfo(id) {
  const L = loadL(), me = RK.me, got = (id === 'rookie' && { at: 0 }) || (me && me.badges.find(b => b.badge === id)) || (id === 'tutorial' && tutGot() && { at: +localStorage.getItem('lrplay:tutdone') }), total = me ? me.total : signedIn() ? (srvNow() || 0) : (L.total || 0);
  let line;
  if (got) { const t = got.at ? new Date(got.at) : null; line = 'Earned' + (t && !isNaN(t) ? ' ' + t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''); }
  else {
    const pr = bProg(id, xpLevel(total)), prog = pr[1] > 0 || /^(lv|login)/.test(id) ? pr[0] : '';
    line = 'Not earned yet' + (prog ? ' · ' + prog : '');
  }
  const stage = document.querySelector('#stage'); G.S.play && G.S.play('open');
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd xv-bdlg'; p.style.zIndex = 70;
  p.innerHTML = `<div class="xv" style="display:flex;justify-content:center;margin-bottom:12px">${badge(id, 64, !got)}</div><h3 class="askq">${esc(BNAME[id])} <span class="ttz" style="font-size:0"><span class="rt ${BRAR(id)}" style="font-size:9px">${RNAME[BRAR(id)]}</span></span></h3><p class="askm">How to earn it: ${esc(BADGEV[id][2])}</p><p class="askm xv-bst${got ? ' xv-got' : ''}">${esc(line)}</p><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = done; p.onclick = e => { if (e.target.closest('[data-y]')) { G.S.play && G.S.play('back'); done(); } };
  stage.append(v, p);
}
// the rank card: frame, rank, level, bar, then This week / Total / Badges

/* ---------- Profile > Rewards (?s=rewards phones, ?s=rewardsweb web, option 4): the title in use, N of 27, by rarity: earned first, then closest ---------- */
const RORD = ['m', 'l', 'e', 'r', 'c'];
const CHK = '<svg viewBox="0 0 24 24" style="width:12px;height:12px;stroke:#2f8a5a;stroke-width:3.4;fill:none;stroke-linecap:round;stroke-linejoin:round"><path d="M20 6 9 17l-5-5"/></svg>';
let RWF = 'all', rwBusy = 0, rwFail = 0;   // phones: All | Earned | Closest
function rwData() {
  const me = RK.me, got = new Map(), lv = xpLevel(me ? me.total : (srvNow() || 0));
  got.set('rookie', null); if (me) for (const b of me.badges) if (BADGES[b.badge]) got.set(b.badge, b.at); if (tutGot() && !got.has('tutorial')) got.set('tutorial', null);
  const pr = Object.fromEntries(BIDS.filter(id => !got.has(id)).map(id => [id, bProg(id, lv)]));
  const of = r => BIDS.filter(id => BRAR(id) === r).sort((a, b) => (got.has(b) ? 1 : 0) - (got.has(a) ? 1 : 0) || ((pr[b] || [0, 0])[1] - (pr[a] || [0, 0])[1]));
  return { got, pr, of, eq: myTitle(), n: got.size, all: BIDS.length };
}
const shortDay = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? ' ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''; };
// unearned badges keep their full color and wear a lock (Zack, 2026-12-10: "unearned badges should show the full color but have a locked icon"); Lucide lock (ISC)
const LOCK = '<span class="nlk"><svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>';
const nbx = (r, id, lk) => `<div class="nb ${r}">${ico(BADGEV[id][0])}${lk ? LOCK : ''}</div>`;
function rwCell(D, id, showR) {
  const r = BRAR(id), got = D.got.has(id), p = D.pr[id], eq = id === D.eq;
  return `<button class="ncell${got ? '' : ' lk'}${eq ? ' eq' : ''}" data-bd="${id}">${nbx(r, id, !got)}<div style="min-width:0;flex:1;text-align:left"><span class="ttl ${r}">${esc(BNAME[id])}</span>${showR && !got ? ` <span class="rt ${r}">${RNAME[r]}</span>` : ''}<em>${esc(BADGEV[id][2])}</em>${got ? `<div class="got">${CHK}Earned${shortDay(D.got.get(id))}${eq ? ' <span class="eqt">SHOWING</span>' : ''}</div>` : `<div class="pg"><u><i style="width:${Math.max(2, Math.round(p[1]))}%"></i></u><b>${esc(p[0])}</b></div>`}</div></button>`;
}
function rwTile(D, id) {
  const r = BRAR(id), got = D.got.has(id), p = D.pr[id], eq = id === D.eq;
  return `<button class="tile${got ? '' : ' lk'}${eq ? ' eq' : ''}" data-bd="${id}">${eq ? '<span class="eqt">SHOWING</span>' : ''}${nbx(r, id, !got)}<span class="ttl ${r}">${esc(BNAME[id])}</span>${got ? '<span class="ok">Earned</span>' : `<u><i style="width:${Math.max(3, Math.round(p[1]))}%"></i></u><b>${esc(p[0])}</b>`}</button>`;
}
const rwEarned = (D, r) => D.of(r).filter(id => D.got.has(id)).length, rwAll = r => BIDS.filter(id => BRAR(id) === r).length;
const rwCounts = D => `<div class="rw-cnt">${RORD.map(r => `<span><span class="rt ${r}">${RNAME[r]}</span>${rwEarned(D, r)}/${rwAll(r)}</span>`).join('')}</div>`;
const RWCOL = { m: '#fff', l: '#ffcf3f', e: '#c49af5', r: '#5fd1c4', c: '#d9cbb4' };
const rwCard = (D, id) => { const r = BRAR(id), got = D.got.has(id), p = D.pr[id], eq = id === D.eq;
  return `<button type="button" class="nc${eq ? ' eq' : ''}" data-bd="${id}">${bdI(id, !got)}<div class="wh"><b style="color:${RWCOL[r]}">${esc(BNAME[id])}</b><em>${esc(BADGEV[id][2])}</em>${got ? `<span class="lv got">Earned${shortDay(D.got.get(id))}${eq ? ' · Showing' : ''}</span>` : `${bar(Math.max(2, p[1]))}<span class="lv">${esc(p[0])}</span>`}</div><span class="tag" style="color:${RWCOL[r]}">${RNAME[r]}</span></button>`; };
function rewardsHTML(M) {   // short class names: account.js passes it through pz()
  if (signedIn() && !RK.me) return say(rwFail ? "Couldn't load your rewards. Check your connection and open this tab again." : 'Loading your rewards…');
  const D = rwData(), cards = L => `<div class="ncs">${L.map(id => rwCard(D, id)).join('')}</div>`, fr = r => `${rwEarned(D, r)} of ${rwAll(r)}`;
  const top = `<div class="rw tt">${bdI(D.eq)}<div class="wh"><span class="lv">Showing under your name</span><b style="color:${RWCOL[BRAR(D.eq)]}">${esc(BNAME[D.eq] || 'Rookie')}</b></div><button type="button" class="b" data-rw="title">Change title</button></div>
    <div class="cnt"><b>${D.n} of ${D.all} earned</b><span class="lv">Each badge unlocks its title</span><div>${RORD.map(r => `<span class="tag" style="color:${RWCOL[r]}">${RNAME[r]} ${rwEarned(D, r)}/${rwAll(r)}</span>`).join('')}</div></div>`;
  if (!M) return top + RORD.map(r => `<div class="sect">${cap(RNAME[r], fr(r))}${cards(D.of(r))}</div>`).join('');
  // phones: earned first, then the rest, each with its rarity (Zack, 2026-12-10)
  const byR = got => RORD.flatMap(r => D.of(r).filter(id => D.got.has(id) === got)), earned = byR(true), left = byR(false);
  const secs = RWF === 'closest' ? [['Closest to earning', left.slice().sort((a, b) => D.pr[b][1] - D.pr[a][1]).slice(0, 9)]] : RWF === 'earned' ? [['Earned', earned]] : [['Earned', earned], ['Still to earn', left]];
  return top + `<div class="sgp">${seg([['all', 'All'], ['earned', 'Earned'], ['closest', 'Closest']], RWF, 'rwf')}</div>` + secs.filter(x => x[1].length).map(([h, L]) => cap(h, L.length) + cards(L)).join('');
}
// clicks inside Rewards: a badge opens its dialog, Change opens the title sheet, the phone filters redraw
function rewardsClick(e, redraw) {
  const f = e.target.closest('[data-rwf]'); if (f) { G.S.play && G.S.play('click'); RWF = f.dataset.rwf; redraw(); return true; }
  if (e.target.closest('[data-rw="title"]')) { G.S.play && G.S.play('click'); titleSheet(redraw); return true; }
  const b = e.target.closest('[data-bd]'); if (b) { badgeInfo(b.dataset.bd); return true; }
  return false;
}
// Change title (the mock-up's picker, option 4): your earned titles, the one in use checked, then the closest locked ones
function titleSheet(done) {
  const D = rwData(), name = (G.userName && G.userName()) || 'You', earned = BIDS.filter(id => D.got.has(id)).concat(G.champTitles ? G.champTitles() : []);
  const lk = BIDS.filter(id => !D.got.has(id)).sort((a, b) => D.pr[b][1] - D.pr[a][1]).slice(0, 3);
  const row = (id, lock) => { const r = BRAR(id); return `<button class="ti${id === D.eq ? ' on' : ''}${lock ? ' lk' : ''}"${lock ? ' disabled' : ` data-tt="${id}"`}><span class="ic">${mbx(id)}</span><div><b>${ttl(id, 16)} <span class="rt ${r}">${RNAME[r]}</span></b><em>${esc(BADGEV[id][2])}</em></div>${lock ? `<span class="pr">${esc(D.pr[id][0])}<u><i style="width:${Math.max(2, Math.round(D.pr[id][1]))}%"></i></u></span>` : `<span class="ck">${id === D.eq ? '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>' : ''}</span>`}</button>`; };
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 70;
  const p = document.createElement('div'); p.className = 'sh ttlsh xv ttz'; p.style.zIndex = 71;
  const paint = eq => { p.innerHTML = `<div class="grab"></div><div class="shh"><h3>Your title</h3>${G.MOBILE ? `<span class="xv-mono" style="font-size:12px;color:#7a6250">${D.all - D.n} to unlock</span>` : '<button class="ttlx" data-tx aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>'}</div>
    <div class="prev">${frame(xpLevel(RK.me ? RK.me.total : 0).rank, 44, myPfp() || (RK.me && RK.me.pfp), 0)}<div><div class="ppn">${esc(name)}</div>${ttl(eq, 15)}</div></div>
    <div class="gh">UNLOCKED · ${earned.length}</div>${earned.map(id => row(id)).join('')}${lk.length ? `<div class="gh">LOCKED · CLOSEST FIRST</div>${lk.map(id => row(id, 1)).join('')}` : ''}`; };
  paint(D.eq);
  const close = () => { v.remove(); p.remove(); done && done(); };
  v.onclick = close;
  p.onclick = async e => { if (e.target.closest('[data-tx]')) { G.S.play && G.S.play('back'); return close(); }
    const t = e.target.closest('[data-tt]'); if (!t) return; const id = t.dataset.tt, sea = !!self.lrRkMine?.().title; if (id === myTitle() && !sea) return close(); if (sea) self.lrSeasonOff();
    G.S.play && G.S.play('click'); const was = myTitle(); if (RK.me) RK.me.title = id; titleKeep(id); D.eq = id; paint(id);
    const r = await call('/me/title', { title: id }); if (!r || r.status !== 200) { if (RK.me) RK.me.title = was; titleKeep(was); G.toast && G.toast("Couldn't save your title. Try again."); }
    setTimeout(close, 250); };
  G.stage.append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, close);
}
// the title line under the player's name on Profile (both cards); guests have none
const titleLine = dark => !signedIn() ? '' : lrFdr.on() ? `<span class="pttl" style="font-size:${dark ? 17 : 18}px">${lrFdr.title(1)}${lrFdr.chip}</span>` : self.lrRkMine?.().id ? `<span class="pttl" style="font-size:${dark ? 17 : 18}px">${self.lrRkTitle(self.lrRkMine().id)}</span>` : `<span class="pttl${dark ? ' ttd' : ''}">${ttl(myTitle(), dark ? 17 : 18)}</span>`;

/* ---------- the results XP screen (phones full screen; computers the same column centred over the results screen) ---------- */
/* the XP card is the first thing after a duel, over the final board (Zack, 2026-12-08: "should be the first thing they see after result over
   the duel board"): it sits in the duel's own layer with the board dimmed behind it. Review opens the results screen, Duel again starts the
   rematch, See the board closes it onto the final board (log, Rewind, See results). Once closed it never pops back when the claim lands. */
function resLayer() {
  const duel = document.querySelector('#s-duel.on #layer'), sec = duel || document.querySelector('#s-results'); if (!sec) return null;
  let o = document.querySelector('#xvRes');
  if (o && o.parentNode !== sec && !duel) return o.dataset.done ? null : o;
  if (!o) { o = document.createElement('div'); o.id = 'xvRes'; o.className = 'xv xv-scr'; sec.appendChild(o);
    o.addEventListener('click', e => { const k = e.target.closest('[data-xv]'); if (!k) return; G.S.play && G.S.play('click');
      const done = () => { o.hidden = true; o.dataset.done = '1'; o.afterXP?.(); };
      if (k.dataset.xv === 'review') { done(); const r = document.querySelector('#postBar [data-p="res"]'); if (r) r.click(); else if (G.goResults) G.goResults(); }
      else if (k.dataset.xv === 'board') done();
      else if (k.dataset.xv === 'again') { done(); const a = document.querySelector('#resAgain'); if (a) a.click(); }
      else if (k.dataset.xv === 'signup') { if (G.signUp) G.signUp(); }
      else if (k.dataset.xv === 'signin') { if (G.signIn) G.signIn(); } }); }
  if (o.dataset.done) return null;
  o.classList.toggle('xv-duel', !!o.closest('#s-duel'));
  o.classList.toggle('xv-m', !!G.MOBILE); o.classList.toggle('xv-w', !G.MOBILE); return o;
}
/* the XP card's keys, and the key does nothing else (a Discord report, 2026-12-09: the first Space should not slip past it to the next screen).
   Space and Enter press Continue, the same as a click (a player's Instagram videos, 2026-12-10: in a match Space only closed the card, so the
   next key skipped the Game won screen and went straight to siding); Esc still closes it onto the board. A held key's repeats are swallowed
   for a moment so they don't press on through the screen it opened. */
let xvKeyHold = 0;
document.addEventListener('keydown', e => { if (![' ', 'Spacebar', 'Enter', 'Escape'].includes(e.key) || (e.target.closest && e.target.closest('input, textarea'))) return;
  const o = document.querySelector('#xvRes');
  if (!o || o.hidden || o.dataset.done || !o.closest('#s-results.on, #s-duel.on') || !o.getClientRects().length) return;
  if (e.repeat && Date.now() < xvKeyHold) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  e.preventDefault(); e.stopImmediatePropagation(); xvKeyHold = Date.now() + 600;
  const go = e.key !== 'Escape' && o.querySelector('[data-xv="review"]'); if (go) return go.click();
  G.S.play && G.S.play('click'); o.hidden = true; o.dataset.done = '1'; o.afterXP?.(); }, true);
self.lrXpShow = r => { const c = r && (r.claimed || [])[0]; return c && r.total != null ? xpModel({ level: '' }, c, r.total - (c.xp || 0), '') : null; };   // an online duel's XP, as the room sent it
// what the post-duel screen shows: the XP, the level before and after, new badges, and where the XP came from (the Duel review keeps that list)
function xpModel(d, r, before, state) {
  const miss = state === 'offline' || state === 'late', n = miss ? 0 : r.xp || 0, from = xpLevel(before || 0), to = xpLevel((before || 0) + n), L = (r.lines || []).map((l, i) => [l.label, l.k === 'ST' && l.pct ? `+${l.pct}%` : i === 0 ? num(l.n) : `+${num(l.n)}`]);
  if (r.mult && r.mult !== 1 && r.xp) L.splice((r.lines || []).findIndex(l => l.k === 'WL') < 0 ? L.length : r.lines.findIndex(l => l.k === 'WL'), 0, [`${G.levelName ? G.levelName(d.level) : d.level} computer`, `x${r.mult}`]);
  return { guest: !signedIn(), n, from, to, lines: L, why: state === 'late' ? 'XP arrives next time you play' : state === 'offline' ? "This XP wasn't added" : r.why && !/turn 5/.test(r.why) ? r.why : '',
    badges: miss ? [] : (r.badges || []).filter(id => BADGEV[id]).map(id => ({ kind: 'badge', name: BNAME[id], note: 'New badge', svg: ico(BADGEV[id][0]) })) };
}
function paint(host, d, r, before, state) {
  if (host) { host.hidden = true; host.innerHTML = ''; }
  const o = resLayer(); if (!o) return;
  const anim = !o.dataset.shown && !matchMedia('(prefers-reduced-motion: reduce)').matches; o.dataset.shown = '1'; o.classList.toggle('xv-anim', anim);
  const nI = (r.lines || []).length + 4;   // how many pieces pop in before the button
  const win = d.result === 'win', head = win ? 'YOU WIN' : 'YOU LOSE', pfp = myPfp(), keys = (dark) => `<button class="xv-k ${dark ? 'xv-d' : 'xv-o'} xva" style="width:100%;--i:${nI + 2}" data-xv="review">Continue</button>`;   // always on to the review (Zack, 2026-12-08)
  if (!signedIn()) {   // a guest: what this duel would have earned, and the prompt to make a profile
    const held = loadL().total || 0, lv = xpLevel(held);
    o.innerHTML = `<div class="xv-bg"></div><div class="xv-body" style="top:24px;bottom:24px;justify-content:center">
      <div class="xva" style="--i:0;text-align:center;color:#fff7ec"><div class="xv-mono" style="letter-spacing:.2em;font-size:13px;color:#f5c33b">${head}</div><div style="font-size:44px;font-weight:700;opacity:.55;text-decoration:line-through 3px #ff7a2a">+${num(r.xp)} XP</div></div>
      <div class="xv-pn xva" style="--i:1"><div class="xv-pb" style="text-align:center"><div style="display:flex;justify-content:center;margin:4px 0 12px">${frame(lv.rank, 76, pfp, 0)}</div><div style="font-size:22px;font-weight:700">Create a profile to save your XP</div>
      <p style="font-size:14px;color:#5a4636;margin:8px 0 14px;line-height:1.45">This duel earned ${num(r.xp)} XP${lv.level > 1 ? ` and would take you to level ${lv.level}` : ''}. Make a free profile in this browser and it's yours, plus every duel after. Skip it and this XP isn't saved.</p>
      <button class="xv-k xv-o" style="width:100%" data-xv="signup">Create a profile</button><div style="margin-top:12px;font-size:14px;color:#7a6250">Already have one? <button style="font-weight:700;color:#b83a06" data-xv="signin">Sign in</button></div></div></div>
      ${keys(true)}</div>`.replace(`--i:${nI + 2}`, '--i:2');
    o.hidden = !r.xp; return;
  }
  if (!r.xp && !r.lines.length && !r.why) { o.hidden = true; return; }   // a quick loss still shows its +0 and why
  const after = before + r.xp, a = xpLevel(before), b = xpLevel(after), up = b.level > a.level, newRank = b.rank !== a.rank;
  const L = r.lines.map((l, i) => [l.label, l.k === 'ST' && l.pct ? `+${l.pct}%` : i === 0 ? num(l.n) : `+${num(l.n)}`]);
  if (r.mult !== 1 && r.xp) L.splice(r.lines.findIndex(l => l.k === 'WL') < 0 ? L.length : r.lines.findIndex(l => l.k === 'WL'), 0, [`${G.levelName ? G.levelName(d.level) : d.level} computer`, `x${r.mult}`]);
  const v = RANKV[b.rank] || RANKV.Duelist;
  const nextRank=RANKS.find(([,from])=>from>b.level);
  const cap = up ? `<div class="xv-cap"  style="color:${v[2]}">Level up${newRank ? ' · new rank' : ''}</div>` : `<div class="xv-cap">${b.rank}</div>`;
  const bdg = (r.badges || []).filter(id => BADGEV[id]).map(id => `<div style="display:flex;gap:12px;align-items:center;border-top:1px solid #e2d6c2;padding:12px 16px">${badge(id, 46)}<div><div class="xv-cap">New badge</div><b>${esc(BNAME[id])}</b><div style="font-size:12px;color:#7a6250">${BADGE_GOT[id]}</div></div></div>`).join('');
  const note = state === 'late' ? `<div class="xv-mute xva" style="--i:${nI + 1};color:#fff7ec;text-align:center">No connection. This duel's XP arrives the next time you open the game.</div>` : state === 'offline' ? `<div class="xv-mute xva" style="--i:${nI + 1};color:#fff7ec;text-align:center">Couldn't reach your profile, so this duel's XP wasn't added.</div>` : r.why && !/turn 5/.test(r.why) ? `<div class="xv-mute xva" style="--i:${nI + 1};color:#fff7ec;text-align:center">${esc(r.why)}</div>` : ''   /* no turn-5 line on the card (Zack, 2026-12-08: "remove the losses before turn 5 text") */;
  o.innerHTML = `<div class="xv-bg"></div><div class="xv-body" style="top:24px;bottom:24px;justify-content:center">
    <div class="xva" style="--i:0;text-align:center;color:#fff7ec"><div class="xv-mono" style="letter-spacing:.2em;font-size:13px;color:#f5c33b">${head}</div><div style="font-size:44px;font-weight:700">+<span data-cnt="${r.xp}">${anim ? 0 : num(r.xp)}</span> XP</div></div>
    <div class="xv-pn xva" style="--i:1"><div class="xv-pb">${L.map(([x, y], i) => `<div class="xv-how xva" style="--i:${i + 1.5}"><span>${esc(x)}</span><b>${y}</b></div>`).join('')}<div class="xv-how xva" style="--i:${L.length + 1.5};font-weight:700;font-size:16px"><span>Total</span><b style="font-size:16px">+<span data-cnt="${r.xp}">${anim ? 0 : num(r.xp)}</span></b></div></div></div>
    <div class="xv-pn xva${up ? ' xv-up' : ''}" style="--i:${L.length + 2.5}"><div class="xv-pb" style="display:flex;gap:14px;align-items:center">${frame(b.rank, 70, pfp, b.stars)}<div style="flex:1">${cap}<div style="font-size:24px;font-weight:700">Level ${b.level} · ${b.rank}</div><div class="xv-bar" style="margin-top:8px"><i data-to="${Math.round(b.into / b.need * 100)}" style="width:${anim ? (up ? 0 : Math.round(a.into / a.need * 100)) : Math.round(b.into / b.need * 100)}%"></i></div><div class="xv-mono" style="font-size:11px;color:#7a6250;margin-top:5px">${num(b.need-b.into)} XP to level ${b.level+1}${nextRank?' · '+esc(nextRank[0])+' at Lv '+nextRank[1]:''}</div></div></div>${bdg}</div>
    ${note}${keys(false)}</div>`;
  o.hidden = false; if (anim) xvPlay(o, L.length);
}
// the pop-ins: pieces rise in one after another (CSS .xv-anim .xva), the XP counts up and the bar fills to where you are now
function xvPlay(o, n) {
  const t0 = performance.now(), dly = 140 + (n + 1.5) * 90, dur = 650;
  G.S.play && G.S.play('place');
  const tick = now => { if (!o.isConnected || o.hidden) return; const k = Math.min(1, Math.max(0, (now - t0 - 140) / dur)), e = 1 - (1 - k) ** 3;
    o.querySelectorAll('[data-cnt]').forEach(c => { c.textContent = num(Math.round(+c.dataset.cnt * e)); }); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setTimeout(() => { const i = o.querySelector('.xv-bar i[data-to]'); if (i && o.isConnected) { i.style.transition = 'width .6s cubic-bezier(.2,.8,.2,1)'; i.style.width = i.dataset.to + '%'; }
    if (o.querySelector('.xv-up') && G.S.play) G.S.play('summon'); }, dly + 260);
}

/* ---------- the Ranks screen: phones (Ranks, Leaderboards, Badges) and computers (one screen) ---------- */
let RK = { board: 'total', period: 'week', me: null, data: null, top: null, places: {}, pane: '' };   // pane: the Leaderboard | Decks switch (the meta report, js/meta.js; 2026-12-09)
const MENU = [['total', 'Total'], ['online', 'Online', 'soon'], 0, 'FORMATS', ['goat', 'Goat'], ...(PC_ON ? [['pc', 'Perfect Circle']] : []), ['edison', 'Edison'], ...NEW_FORMATS.map(f => [f, fmtName(f)]), 0, 'MODES', ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['nobanlist', 'No banlist'], ...(self.__lrGx ? [['gauntlet', 'Gauntlet']] : [])];   // the Gauntlet board shows once the Gauntlet ships (Zack, 2026-12-15)
const msoon = m => !!m[2] && !(m[0] === 'online' && self.__lrOnline);   // Online opens with online play (Zack, 2026-12-11)
/* Total | Online switch (Zack, 2026-12-12, option A, play/mockups/lb-online/): Total keeps every board, Online has its own per format
   (Quick match only). Perfect Circle's Online board opens with 1.94. */
const ONLINE_PC = !!PC_ON;
const OMENU = [['online', 'All formats'], ['online_goat', 'Goat'], ...(ONLINE_PC ? [['online_pc', 'Perfect Circle']] : []), ['online_edison', 'Edison'], ...NEW_FORMATS.map(f => ['online_' + f, fmtName(f)])];
const isOnB = k => /^online/.test(k || ''), swOn = () => !!(self.__lrOnline && self.__lr1931);   /* the Total | Online switch ships with 1.93.1 */
// with ranked on, the first switch is Ranked | XP, and every XP board is in the one Board list (mockups/ranked, tab-web)
const rkSide = () => RK_ON && !RK.side, skSide = () => RK.side === 'sk';   // View: Ranked | XP | Skills (Zack, 2026-12-31: "a skills leaderboard where people can see total skill level and total skill XP")
const smenu = () => RK_ON ? [...MENU.filter(m => !(m && m[0] === 'online')), ...OMENU.map((m, i) => [m[0], i ? 'Online: ' + m[1] : 'Online: all'])] : !swOn() ? MENU : isOnB(RK.board) ? OMENU : MENU.filter(m => !(m && m[0] === 'online'));
export async function renderRanks() {
  const host = document.querySelector('#rkPz'); if (!host) return;
  const signed = signedIn();
  if (signed) joinGuest();
  draw(host);
  if (RK_ON) rkFill(host).then(seasonDue);
  const [me, bd, top] = await Promise.all([signed ? call(ME) : null, call(`/xp/board?board=${RK.board}&period=${RK.period}`), RK.board === 'total' && RK.period === 'week' ? null : call('/xp/board?board=total&period=week')]);
  RK.me = me && me.status === 200 ? me : null; RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true };
  RK.top = RK.board === 'total' && RK.period === 'week' ? RK.data : top && top.status === 200 ? top : { rows: [], err: true };
  if (RK.me && myPfp() && RK.me.pfp !== myPfp()) { call('/me/pfp', { pfp: myPfp() }, 'POST'); RK.me.pfp = myPfp(); }   // a picture picked before the server kept a copy (Zack, Dec 7: not showing on the leaderboard)
  if (RK.me) { setSrv(RK.me.total, RK.me.off); acctPaint(); if (RK.me.title) titleKeep(RK.me.title); if (RK.me.login) { const l = loginLocal() || {}; loginSave({ ...RK.me.login, up: l.up, pend: l.pend }); } tutSync(); }
  if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  draw(host);
}
const BDESC = { gauntlet: 'XP from Gauntlet duels you won', gxown: 'Gauntlet duels won with your own deck, half XP', total: 'Computer and online XP together', get online() { return self.__lr1931 ? 'Matchmaking XP in every format' : 'Ranked online duels'; },   /* read when drawn: game.js sets __lr1931 after this module loads */ online_goat: 'Matchmaking XP in Goat', online_edison: 'Matchmaking XP in Edison', online_tengu: 'Matchmaking XP in Tengu', online_redu: 'Matchmaking XP in REDU', online_hat: 'Matchmaking XP in HAT', online_pc: 'Matchmaking XP in Perfect Circle', nobanlist: 'XP earned with no banlist' };
// the ranked record and board, asked for when they show; a late answer for another format or season is dropped
async function rkFill(host) { const f = rkFmt(), n = RD.season, k = f + ':' + (n || 0); await Promise.all([rkLoad().then(() => { if (rkSide()) draw(host); }), RD.boards[k] && !RD.boards[k].err ? 0 : rkLoadBoard(f, n)]); if (rkSide() && document.contains(host)) draw(host); }
async function reloadBoard(host) {
  const selection=RK.board+RK.period;RK.data = null; draw(host);
  const bd = await call(`/xp/board?board=${RK.board}&period=${RK.period}`);
  if(selection!==RK.board+RK.period)return;
  RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true }; if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  if (RK.board === 'total' && RK.period === 'week') RK.top = RK.data; draw(host);
}
/* a redraw on the same screen (a tab, This week / All time, a board chip, dark mode) keeps the scroll spot; a new screen starts at the top
   (Zack, 2026-12-08: "clicking between challenges next badges recent xp kicks back to the top of the screen, needs to stay in same spot") */
(self.lrTabs = self.lrTabs || {}).ranks = { get: () => [RK.pane, RK.tab, RWF], set: x => { [RK.pane, RK.tab, RWF] = x; }, first: () => ['', '', 'all'] };
let lastPane = '';
const wiredRanks=new WeakSet();
function draw(host) {
  const focused=host.querySelector('[data-filter-key]:focus')?.dataset.filterKey;
  dismissRanks();
  if(!wiredRanks.has(host)){
    wiredRanks.add(host);
    bindRanks(host,(key,value)=>{
      if(key==='rkside'){const was=RK.board;RK.side=value==='rk'?'':value;lastPane=null;
        if(skSide()){if(was!=='skills')RK.xb=[was,RK.period];RK.board='skills';RK.period='all'}else if(was==='skills')[RK.board,RK.period]=RK.xb||['total','week'];
        if(RK.board!==was)RK.data=null;draw(host);return rkSide()?rkFill(host):RK.data?0:reloadBoard(host)}
      G.S?.play?.('click');
      if(key==='rkfmt'||key==='rkseason'||key==='rkby'){
        if(key==='rkfmt')rkSet(value);else if(key==='rkby')rkSetBy(value);else RD.season=+value===(RD.me?.season?.n||1)?0:+value;
        lastPane=null;
        draw(host);rkFill(host)
      }else if(key==='period'||key==='board'){
        RK[key]=value;reloadBoard(host)
      }else if(key==='lv'||key==='sort')metaChange({dataset:{mr:key},value});
      else metaClick({dataset:{mr:key,v:value}})
    })
  }
  const SC = '.pz-scr,.mr-rows,.mr-plist', same = host && lastPane === RK.pane, keep = same ? [...host.querySelectorAll(SC)].map(e => [e.scrollTop, e.scrollLeft]) : null;
  draw0(host); if(focused)host.querySelector('[data-filter-key="'+focused+'"]')?.focus({preventScroll:true}); lastPane = RK.pane;
  if (keep && host) host.querySelectorAll(SC).forEach((e, i) => { if (keep[i]) { e.scrollTop = keep[i][0]; e.scrollLeft = keep[i][1]; } });
}
/* ---------- the page (approved 2026-12-22: play/mockups/refresh, views RK and RY): dark panes with folder tabs. Computers: Leaderboard | Decks | Badges with your
   level beside the leaderboard; phones start on My level ---------- */
const avOf = (level, s, pfp, fdr) => face({ level, fdr }, s, pfp && G.pfp ? G.pfp.style(pfp) : '');
const pct = p => Math.max(0, Math.min(100, Math.round(p)));
const bdI = (id, off) => `<i class="bdi${off ? ' no' : ''}" style="${off ? '' : `border-color:${BADGEV[id][1]};color:${BADGEV[id][1]}`}">${ico(BADGEV[id][0])}${off ? `<s>${ic('lock', 11)}</s>` : ''}</i>`;
const bdKey = (id, off, more = '') => `<button type="button" class="bdk${off ? ' no' : ''}" data-bd="${id}" title="${esc(BADGEV[id][2])}">${bdI(id, off)}<span>${esc(BNAME[id])}</span>${more}</button>`;
const lbRow = (r, me, sk) => { const M = G.MOBILE, who = r.username || (me && G.userName && G.userName()) || '';
  return `<div class="rw lb${r.place && r.place < 4 ? ' t' + r.place : ''}${me ? ' mine' : ''}"${who ? ` data-pn="${esc(who)}" role="button" tabindex="0"` : ''}><span class="pl${String(r.place || '').length > 3 ? ' sml' : ''}">${r.place ? plc(r.place) : '-'}</span>${avOf(r.level, M ? 40 : 44, r.pfp || (me ? myPfp() : null), r.fdr)}<div class="wh"><b>${r.fdr ? lrFdr.name(r, esc(who)) : lrFdr.name(r, esc(me ? 'You' : r.username))}</b><span class="lv">${r.fdr ? lrFdr.title() + ' · ' : ''}Lv ${r.level} · ${xpRank(r.level)}</span></div>${sk ? `<b class="xp skx">${RK.period === 'week' ? `${num(r.xp)} XP<small><span>${G.MOBILE ? 'Skills' : 'Total skill level'}</span> ${num(r.sk)}</small>` : `${num(r.sk)}<small>${num(r.xp)} XP</small>`}</b>` : `<b class="xp">${num(r.xp)}</b>`}</div>`; };
const say = t => `<p class="say">${t}</p>`;
function rowsH(D) {
  if (!D) return say('Loading…');
  if (D.err) return say("Couldn't load the leaderboard. Check your connection.");
  if (!D.rows.length) return say('No one on this board yet. Win a duel to be first.');
  return D.rows.slice(0, 50).map(r => lbRow(r, r.me, skSide())).join('');
}
function levelH(lv) {
  const next = RANKS.find(([, from]) => from > lv.level), nx = next ? `Next rank: Lv ${next[1]}` : `Next star: Lv ${lv.level - lv.level % 10 + 10}`, M = G.MOBILE;
  return `<div class="dh lvl">${avOf(lv.level, M ? 66 : 92, myPfp() || (RK.me && RK.me.pfp), lrFdr.on())}<div class="wh"><div class="tw"><b>Level ${lv.level}</b><button type="button" class="lk" data-xv="howxp">How XP works</button></div><span class="lv">${lv.rank}${signedIn() ? ' · ' + (lrFdr.on() ? lrFdr.title() : esc(BNAME[myTitle()] || 'Rookie')) : ''}</span>${bar(lv.into / lv.need * 100)}<div class="tw" style="flex-wrap:wrap;column-gap:10px"><span class="lv">${num(lv.into)} / ${num(lv.need)} XP</span><span class="lv">${nx}</span></div></div></div>`;
}
// your own player card, the one Profile opens (drawing: mockups/ranks-card)
const cardKey = () => signedIn() && G.player ? `<div class="setb pck"><button type="button" class="b" data-xv="pcard">${ic('idcard', 18)}Player card</button></div>` : '';
// Skills on My rank (phones): your nine, as other players see them, and the way to the page
const skMine = () => { const S = self.lrSkills, lv = S.levels(); return `<!--skm--><div class="b3 two">${box('Total skill level', num(S.total()), `of ${lv.length * 99}`)}${box('Total skill XP', num(S.xp().reduce((a, x) => a + x, 0)), 'all time')}</div><div class="setb"><button type="button" class="b" data-xv="skills">Open Skills</button></div>`; };
function draw0(host) {
  const signed = signedIn(), M = G.MOBILE, L = loadL(), T = M ? [['me', RK_ON ? 'My rank' : 'My level'], ['lb', 'Leaders'], ['decks', 'Decks'], ['badges', 'Badges']] : [['lb', 'Leaderboard'], ['decks', 'Decks'], ['badges', 'Badges']];
  if (!T.some(t => t[0] === RK.pane)) RK.pane = T[0][0];
  const total = RK.me ? RK.me.total : signed ? (srvNow() || 0) : (L.total || 0), lv = xpLevel(total);
  const week = RK.me ? RK.me.week : L.list.filter(x => chiDay(x.at, true) === chiDay(Date.now(), true)).reduce((a, x) => a + x.xp, 0);
  const owned = new Set(RK.me ? RK.me.badges.map(b => b.badge) : []); owned.add('rookie'); if (tutGot()) owned.add('tutorial');
  const nb = owned.size, lg = myLogin(), wk = RK.top && RK.top.me && RK.top.me.place ? RK.top.me : null, days = n => `${num(n || 0)} day${n === 1 ? '' : 's'}`;
  const guest = signed ? '' : say(`${RK.board === 'skills' ? 'Only signed-in players are ranked.' : 'Only signed-in players earn XP.'} <button type="button" class="lk" data-xv="signup">Create a profile</button>`);
  const pane = (cls, inner) => `<div class="pane ${cls}">${inner}</div>`, scr = inner => `<div class="scr">${inner}</div>`;
  let H = tabBar(T, RK.pane, 'rksw');
  const rksw = ddKey('rkside', 'View', rkSide() ? 'rk' : skSide() ? 'sk' : 'xp', [...(RK_ON ? [['rk', 'Ranked']] : []), ['xp', 'XP'], ['sk', 'Skills']]);
  if (rkSide() && (RK.pane === 'me' || RK.pane === 'lb')) {
    const list = `<div class="scr lbs${rkSpot() ? ' sp' : ''}">${rkBoard()}</div>${rkSpot()}`, top = `<div class="fl rkfl">${rksw}${rkFmtKey()}${RK.pane === 'me' && M ? '' : rkByKey()}${M ? '' : rkSeasonKey() + '<span class="lv">Legend: top 100 by rating</span>'}</div>`;
    H = pz(H + (M ? pane('pL rkphone', RK.pane === 'me' ? scr(top + rkMine()) : top + list) : pane('pL lbw', top + list) + pane('pR rkmy', scr(rkMine()))));
  }
  else if (RK.pane === 'decks') H = pz(H) + (M ? `<div class="pz-pane pz-pW"><div class="xv mr-dk mr-dkm">${metaHTML(1)}</div></div>` : metaHTML(0));
  else if (RK.pane === 'badges') {
    const all = BORD(owned).map(id => bdKey(id, !owned.has(id), `<em>${BADGEV[id][2]}</em>`)).join('');
    const how = `<p class="say">Finish a duel once a day to keep your streak. Days end at midnight on your device. Miss a day and the streak starts over; your days dueled and best streak stay.</p>`;
    const st = cap('Duel streak badges') + LOGIN_BADGES.map(([id, n]) => { const got = owned.has(id), cur = Math.min(lg.cur || 0, n); return `<button type="button" class="rw sbd" data-bd="${id}">${bdI(id, !got)}<div class="wh"><b>${esc(BNAME[id])}</b><span class="lv">Duel ${n} days in a row</span>${got ? '<span class="lv got">Earned</span>' : `${bar(cur / n * 100)}<span class="lv">${cur} of ${n} days</span>`}</div></button>`; }).join('') + cap('How it counts') + how;
    const set = `<div class="setb"><button type="button" class="b" data-xv="rewards">Change your title</button></div>`, grid = cap('Badges', `${nb} of ${BIDS.length}`) + `<div class="bg2 all">${all}</div>`;
    H = pz(H + (M ? pane('pL', scr(grid + (signed ? set : '') + st)) : pane('pL', scr(grid)) + pane('pR', scr(st + (signed ? set : '')))));
  } else if (RK.pane === 'me' && skSide()) {
    H = pz(H + pane('pL', scr(`<div class="fl rkfl">${rksw}</div><div class="gap"></div>${skMine()}`)));
  } else if (RK.pane === 'me') {
    H = pz(H + pane('pL', scr(`${rksw ? `<div class="fl rkfl">${rksw}</div>` : ''}<div class="gap"></div>${levelH(lv)}${cardKey()}<div class="b3">${box('XP', num(week), 'this week')}${box('Streak', num(lg.cur || 0), 'days in a row')}${box('Dueled', num(lg.days || 0), lg.days === 1 ? 'day' : 'days')}</div><div class="b3 two">${box('Total XP', num(total), 'all time')}${box('Best streak', days(lg.best), 'in a row')}</div>`
      + (signed && RK.me ? (RK.me.challenges ? part('ch', owned, lv, 1) : '') + part('nb', owned, lv, 1) + part('rx', owned, lv, 1) : cap("Today's challenges") + part('ch', owned, lv)))));
  } else {
    const D = RK.data, boards = smenu().filter(Array.isArray).map(m => [m[0], m[0] === 'total' ? 'Total XP' : m[1], msoon(m)]), boardKey = skSide() ? '' : ddKey('board', isOnB(RK.board) && !RK_ON ? 'Format' : 'Board', RK.board, boards), time = ddKey('period', 'Time', RK.period, [['week', 'This week'], ['all', 'All time']]);
    const side = RK_ON || skSide() ? rksw : rksw + (swOn() ? seg([['total', ic('trophy', 17) + 'Total'], ['online', ic('globe', 17) + 'Online']], isOnB(RK.board) ? 'online' : 'total', 'side') : '');
    const sub = [skSide() && (RK.period === 'week' ? 'Skill XP earned this week' : 'By total skill level, then total skill XP'), cnt(D) && cnt(D) + ' ranked', RK.period === 'week' && 'Resets Monday'].filter(Boolean).join(' · '), spot = signed ? spotH(M) : '';
    const list = `<div class="scr lbs${spot ? ' sp' : ''}">${M ? skSide() ? `<div class="fl2"><div>${side}${time}</div></div>` : `<div class="fl2">${side}<div>${boardKey}${time}</div></div>` : ''}${rowsH(D)}${guest}${M && sub ? `<p class="lv ctr">${sub}</p>` : ''}</div>${spot}`;
    H = pz(H + (M ? pane('pL', list) : pane('pL lbw', `<div class="fl${RK_ON ? ' rkfl' : ''}">${RK_ON ? side : `<div>${side}</div>`}${boardKey}${time}<span class="lv">${sub}</span></div>${list}`)
      + pane('pR', scr(`<div class="gap"></div>${levelH(lv)}${cardKey()}<div class="b3">${box('This week', num(week) + ' XP', wk ? `#${plc(wk.place)}${cnt(RK.top) ? ' of ' + cnt(RK.top) : ''}` : signed ? 'Not ranked yet' : '&nbsp;')}${box('Duel streak', days(lg.cur) + (lg.up === dayStr() ? ' <q>+1</q>' : ''), 'Best: ' + (lg.best || 0))}${box('Days dueled', num(lg.days || 0), `Total ${num(total)} XP`)}</div>
        ${cap('Badges', `${nb} of ${BIDS.length}`)}<div class="bg2">${BORD(owned).slice(0, 10).map(id => bdKey(id, !owned.has(id))).join('')}</div><div class="setb"><button type="button" class="b" data-xv="rewards">See all badges${signed ? ' and titles' : ''}</button></div><div class="sect"></div>${tabPanel(owned, lv)}`))));
  }
  host.className = 'pz rkp' + (M ? ' pzm' : ''); host.innerHTML = H.replace('<!--skm-->', () => `<div class="skm">${skillGrid(self.lrSkills.levels())}</div>`);   // after pz(): the grid keeps its own class names
  host.onchange = e => { const t = RK.pane === 'decks' && e.target.closest('select'); if (t && metaChange(t)) { G.S.play && G.S.play('click'); } };
  host.onclick = e => {
    const b = e.target.closest('button,[data-mr="pick"],[data-mr="cpick"],[data-mr="czoom"]'); if (!b || b.dataset.filterKey) return;
    if (b.dataset.bd) return badgeInfo(b.dataset.bd);
    G.S.play && G.S.play('click'); const x = b.dataset.xv;
    if (b.dataset.rk) return rankedPress(b.dataset.rk, w => { draw(host); if (w) rkFill(host); });
    if (b.dataset.rksw) { if (b.dataset.rksw === RK.pane) return; RK.pane = b.dataset.rksw; if (RK.pane === 'decks') metaOpen(() => { if (RK.pane === 'decks') draw(host); }); if (RK.pane === 'lb' && !RK.data) return reloadBoard(host); return draw(host); }
    if (b.dataset.mr) return metaClick(b);
    if (x === 'rewards') return G.profileTab ? G.profileTab('rewards', 'ranks') : G.show('profile');   // badges and titles together, in Profile
    if (x === 'pcard') return G.player.mine();
    if (x === 'skills') return G.show('skills');
    if (x === 'howxp') return howXp();
    if (x === 'signup') return G.signUp && G.signUp();
    if (b.dataset.tab) { RK.tab = b.dataset.tab; return draw(host); }
    if (b.dataset.side) { const on = b.dataset.side === 'online'; if (on === isOnB(RK.board)) return; if (on) { RK.tboard = RK.board; RK.board = RK.oboard || 'online'; } else { RK.oboard = RK.board; RK.board = RK.tboard || 'total'; } return reloadBoard(host); }
  };
}

/* ---------- under Badges: Challenges | Next badges | Recent XP; under the leaderboard: Your spot (Zack, 2026-12-07: "i love all of these, how can we get them all built in?"; mock-up play/mockups/xp2/ranks-spot/E-all-in.jpg) ---------- */
const LVNAME = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', tournament: 'Tournament' };
const FMTNAME = { goat: 'Goat', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT', pc: 'Perfect Circle' };
const hoursTo = t => { const h = Math.max(1, Math.round((t - Date.now()) / 3600000)); return h >= 48 ? `${Math.round(h / 24)} days` : `${h} h`; };
// how far along a badge is: [label like "Lv 23 / 50" or "6 / 30", percent] (the Rewards tab, Next badges and the badge dialog)
function bProg(id, lv) {
  const me = RK.me || {}, bs = me.bs || {}, fw = bs.fw || {}, lg = me.login || loginLocal(), sp = me.spots || {}, f = (a, n) => [`${num(Math.min(a, n))} / ${num(n)}`, Math.min(100, a / n * 100)];
  const lvN = /^lv(\d+)$/.exec(id); if (lvN) { const n = { lv10: 5, lv50: 35 }[id] || +lvN[1]; return [`Lv ${lv.level} / ${n}`, Math.min(100, lv.level / n * 100)]; }   // Regular and Top Decker come sooner than their ids say
  const lgN = /^login(\d+)$/.exec(id); if (lgN) return f((lg && lg.cur) || 0, +lgN[1]);
  switch (id) {
    case 'duels100': return f(me.duels || 0, 100); case 'giant_slayer': return f(bs.tw || 0, 25); case 'tour250': return f(bs.tw || 0, 250);
    case 'streak10': return f(bs.sn || 0, 10); case 'streak25': return f(bs.sa || 0, 25); case 'streak50': return f(bs.st || 0, 50); case 'perfect10': return f(bs.sp || 0, 10);
    case 'every_format': { const k = XP_FORMATS.filter(x => (fw[x] || 0) >= 25).length; return [`${k} / ${XP_FORMATS.length} formats`, XP_FORMATS.reduce((a, x) => a + Math.min(1, (fw[x] || 0) / 25), 0) / XP_FORMATS.length * 100]; }
    case 'number_one': return sp.best ? [`Best #${sp.best}`, 100 / sp.best] : ['Not ranked yet', 0];
    case 'grand_champion': return sp.bestAll ? [`Best #${sp.bestAll}`, 100 / sp.bestAll] : ['Not ranked yet', 0];
    case 'week_top5': case 'week_top10': { const N = id === 'week_top5' ? 5 : 10; return sp.best ? [`Best #${sp.best}`, Math.min(100, N / sp.best * 100)] : ['Not ranked yet', 0]; }
    case 'all_top3': case 'all_top5': case 'all_top10': { const N = +id.slice(7); return sp.bestAll ? [`Best #${sp.bestAll}`, Math.min(100, N / sp.bestAll * 100)] : ['Not ranked yet', 0]; }
  }
  return ['0 / 1', 0];
}
function nextBadges(owned, lv) {
  return BIDS.filter(id => !owned.has(id)).map(id => { const [t, p] = bProg(id, lv), m = /^(?:Lv )?([\d,]+) \/ ([\d,]+)/.exec(t), n = v => +v.replace(/,/g, ''); return [id, t, p, m ? `${num(n(m[2]) - n(m[1]))} to go` : '']; }).filter(x => x[2] > 0 && x[2] < 100).sort((a, b) => b[2] - a[2]).slice(0, 3);
}
const line = (t, r, p, x, sub = '') => `<div class="ch"><div><div class="tw"><b>${t}</b><span class="lv">${r}</span></div>${bar(p)}${sub ? `<span class="lv sub">${sub}</span>` : ''}</div>${x}</div>`;
const chRow = c => { const dn = c.have >= c.need; return line(esc(c.t), `${c.have} of ${c.need}`, c.have / c.need * 100, `<span class="xx${dn ? ' dn' : ''}">${dn ? 'Done' : `+${c.xp} XP`}</span>`); };
// earned badges first, then the rest, each in its usual order (Zack, Dec 7: "completed badges should show completed first")
const BORD = owned => [...BIDS.filter(id => owned.has(id)), ...BIDS.filter(id => !owned.has(id))];
function part(k, owned, lv, head) {
  const me = RK.me, ch = me && me.challenges;
  if (!signedIn()) return `<p class="say">${{ ch: 'Sign in to view your daily and weekly challenges and earn bonus XP.', nb: 'Sign in to see which badges you are closest to and track your progress.', rx: 'Sign in to see the XP from your recent duels.' }[k]}</p><div class="setb"><button type="button" class="b o" data-xv="signup">Sign in</button></div>`;
  if (!me) return say(RK.data ? "Couldn't load this. Check your connection." : 'Loading…');
  const sec = (t, r) => `<div class="cpr">${cap(t)}<span class="lv">${r}</span></div>`;
  if (k === 'ch') return sec(head ? "Today's challenges" : 'Today', `New in ${hoursTo(ch.dayEnds)}`) + (ch.day || []).map(chRow).join('') + (ch.week ? sec('This week', 'Ends Monday') + chRow(ch.week) : '');
  if (k === 'nb') { const L = nextBadges(owned, lv); return (head ? cap('Next badges') : '') + (L.length ? L.map(([id, prog, p, left]) => `<button type="button" class="nbk" data-bd="${id}">${line(esc(BNAME[id]), esc(prog.replace(' / ', ' of ')), p, '', esc(BADGEV[id][2]) + (left ? ' · ' + left : ''))}</button>`).join('') : say('Every badge with a count is yours. The rest come from special wins.')); }
  const R = (me.recent || []).slice(0, 4);
  return (head ? cap('Recent XP') : '') + (R.length ? R.map(r => { if ((r.lines || [])[0]?.k === 'TR') return `<div class="rw rx"><span class="wl W">W</span><div class="wh"><b>Tournament won</b><span class="lv">${esc(FMTNAME[r.fmt] || r.fmt)}</span></div><b class="xx">+${r.xp}</b></div>`; const w = r.result === 'win', bon = (r.lines || []).filter(l => !['W', 'L', 'WL'].includes(l.k)).map(l => l.label.replace(/ by your turn 5| from 1000 LP or less/, '')).join(' · ');
    return `<div class="rw rx"><span data-lg="wl" class="wl ${w ? 'W' : 'L'}">${w ? 'W' : 'L'}</span><div class="wh"><b>${w ? 'Win' : 'Loss'} vs ${LVNAME[r.level] || 'Computer'}</b><span class="lv">${esc([FMTNAME[r.fmt] || r.fmt, ...(r.modes || []).filter(m => m && m !== 'standard').map(m => MODE_NAME[m] || m[0].toUpperCase() + m.slice(1)), bon].filter(Boolean).join(' · '))}</span></div><b class="xx">+${r.xp}</b></div>`; }).join('') : say('Finish a duel to see the XP it earned here.'));
}
function tabPanel(owned, lv) {
  const ch = RK.me && RK.me.challenges, T = [(ch || !signedIn()) && ['ch', 'Challenges'], ['nb', 'Next badges'], ['rx', 'Recent XP']].filter(Boolean);
  if (!RK.tab || !T.some(t => t[0] === RK.tab)) RK.tab = T[0][0];
  // every part keeps the tallest one's height, so the panel never jumps on a switch (Zack, Dec 7)
  return `<div class="sgp">${seg(T, RK.tab, 'tab')}</div><div class="stk">${T.map(([k]) => `<div${k === RK.tab ? '' : ' class="hid"'}>${part(k, owned, lv)}</div>`).join('')}</div>`;
}
// "of 340 players": how many are ranked on a board (a player's ask, 2026-12-09); the server sends count, a number or "1,000+"; older answers have none
const plc = v => typeof v === 'number' ? num(v) : esc(v);   // exact places with commas (#1,234), older answers may say "500+"
const cnt = D => D && !D.err && D.count ? (typeof D.count === 'number' ? num(D.count) : esc(D.count)) : '';
function spotH(M) {
  const D = RK.data, me = D && D.me, sk = skSide() && RK.period !== 'week'; if (!D || D.err) return '';
  const S = (RK.me && RK.me.spots) || {}, st = [['Up this week', S.up != null ? (S.up > 0 ? `+${S.up} spots` : S.up < 0 ? `${S.up} spots` : 'Same') : null], ['Best ever', S.best && '#' + S.best], ['Goat', S.goat && '#' + S.goat], ['PC', S.pc && '#' + S.pc], ['Edison', S.edison && '#' + S.edison], ...NEW_FORMATS.map(f => [fmtName(f), S[f] && '#' + S[f]])].filter(x => x[1]);
  let t, p = 0;
  if (!me || !me.place) t = 'Win a duel to get on this board.';
  else if (me.place === 1) { t = `You're <b>#1</b> on this board.`; p = 100; }
  else { const above = D.rows.filter(r => r.place < me.place).pop(); if (above && sk && above.sk > me.sk) { const n = above.sk - me.sk; t = `<b>${num(n)} ${n === 1 ? 'level' : 'levels'}</b> to pass <b>${esc(above.username)}</b> for #${above.place}`; p = me.sk / above.sk * 100; } else if (above) { t = `<b>${num(above.xp - me.xp + 1)} XP</b> to pass <b>${esc(above.username)}</b> for #${above.place}`; p = me.xp / above.xp * 100; } else t = `<b>${num(me.xp)} XP</b> on this board`; }
  if (skSide()) st.length = 0;
  return `<div class="spot"><b class="no">${me && me.place ? '#' + plc(me.place) : '-'}</b><div class="spt"><div>${t || ''}</div>${me && me.place ? bar(p) : ''}</div>${M ? '' : `${st.slice(0, 5).map(([a, b]) => `<div class="sps"><small>${a}</small><b>${b}</b></div>`).join('')}${me && me.place && cnt(D) ? `<span class="lv">of ${cnt(D)} players</span>` : ''}`}</div>`;
}
function howXp() {
  const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg'; p.style.width = '480px';
  p.innerHTML = `<h3 class="askq">How XP works</h3><div class="xv" style="margin:6px 0 14px;background:none">${EARN().map(([a, b]) => `<div class="xv-how"><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.querySelector('[data-y]').onclick = () => { G.S.play && G.S.play('click'); close(); };
  (document.querySelector('#stage') || document.body).append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, close);
}
// one typical number per row (Zack, Dec 7: the ranges read badly); the server still rolls within each range
const EARN = () => { const rg = k => `${XPR[k][0]}-${XPR[k][1]}`; /* each line shows its real range: every duel rolls inside it (Zack, 2026-12-08: "gives an exact number when it should give a range") */ return [['Win', rg('win')], ['Loss (from your turn 5)', rg('loss')], ['First win of the day', '+' + rg('firstWin')], ['Win streak', `+${rg('streak')}% a win`], ['Flawless', '+' + rg('flawless')], ['Quick win (by turn 5)', '+' + rg('quick')], ['Comeback', '+' + rg('comeback')], ['Special win', '+' + rg('alt')], ['Advanced / Tournament wins', `x${XP_MULT.advanced} / x${XP_MULT.tournament}`], ['Rapid duels', `x${XP_RAPID}, no Quick win`]]; };

// test only (?test): draw the screens with the mock-up's sample data, for the side-by-sides against play/mockups/xp2/
export function xvDemo(k, data) {
  if (k === 'ranks' || k === 'board' || k === 'badges') { Object.assign(RK, { pane: { ranks: '', board: 'lb', badges: 'badges' }[k], ...data }); const sv = G.signedIn; G.signedIn = () => !data.guest; draw(document.querySelector('#rkPz')); G.signedIn = sv; return; }
  if (k === 'welcome') return xpWelcome(data);
  if (k === 'result' || k === 'guest') { const L = loadL(); if (k === 'guest') { L.total = data.held; saveL(L); } const sv = G.signedIn; G.signedIn = () => k === 'result'; paint(null, data.d, data.r, data.before, ''); G.signedIn = sv; }
}

// the profile key at the top right shows your rank frame and level (Zack, 2026-12-07: "the profile icon in the top right should show the border and level")
function decoAcct() {
  if (!signedIn()) return; const t = srvNow(); if (t == null) return; const lv = xpLevel(t);
  for (const b of document.querySelectorAll('.acctk.in')) { const a = b.querySelector('.abadge'), n = b.querySelector('.anm'); if (!a || !n) continue;
    a.classList.add('xvring'); a.style.setProperty('--rc', (RANKV[lv.rank] || RANKV.Duelist)[2]);   // the same round picture, ringed in the rank's color (Zack, Dec 7: "not a square... a ring around the prof pic")
    let h = n.querySelector('.xvhdl'); if (!h) { h = document.createElement('small'); h.className = 'xvhdl'; n.appendChild(h); }
    h.textContent = `Lv ${lv.level} · ${lv.rank}`; }   // rewritten each time, never left on an older total
}
// the top right and the Profile level strip, redrawn from the one server total
function acctPaint() { decoAcct(); for (const el of document.querySelectorAll('[data-xvstrip]')) el.outerHTML = xpStrip(); }
let acctAsked = 0;
// one /xp/me read per visit (kept 3 minutes in the tab), so a total cached from an older visit or another account is corrected
let acctTry = 0;
async function acctLevel() { acctPaint(); if (acctAsked || !signedIn()) return;
  // the saved sign-in shows before the sign-in itself is ready: wait for it rather than ask without a token (then nothing would ask again)
  if (!(G.acct && G.acct.uid && G.acct.uid())) { if (acctTry++ < 15) setTimeout(acctLevel, 2000); return; }
  acctAsked = 1; const me = await call(ME); if (me && me.status === 200) { setSrv(me.total, me.off); acctPaint();
    if(!RK.me){RK.me=me; if(me.title)titleKeep(me.title); tutSync(); G.refreshCollection?.()}
  } else { acctAsked = 0; if (acctTry++ < 15) setTimeout(acctLevel, 4000); } }
// XP given outside a duel (a tournament's prize): read the new total
self.lrXpFresh = async () => { RK.me = null; MEMO.clear(); const me = await call(ME); if (me && me.status === 200) { RK.me = me; setSrv(me.total, me.off); if (me.title) titleKeep(me.title); acctPaint(); } };
// Profile's level strip (Zack, 2026-12-08: "add the level ui on the account screen"): rank, level, the bar to the next level; tap opens Ranks
// Profile's level line and bar
const pfLv = () => { const t = signedIn() ? srvNow() : null; return t == null ? null : xpLevel(t); };
function xpStrip() {
  if (!signedIn()) return ''; const t = srvNow();
  if (t == null) return '<div class="pxp pxp-wait" data-xvstrip></div>';
  const lv = xpLevel(t), next = RANKS.find(([, from]) => from > lv.level), c = (RANKV[lv.rank] || RANKV.Duelist)[2];
  return `<button class="pxp" data-xvstrip data-a="ranks" type="button" style="--rc:${c}"><span class="pxph"><b>Level ${lv.level}</b><em>${esc(lv.rank)}</em><span class="pxpn">${num(lv.into)} / ${num(lv.need)} XP</span></span><i class="pxpb"><u style="width:${Math.round(lv.into / lv.need * 100)}%"></u></i><small>${next ? `Next rank: ${esc(next[0])} at Lv ${next[1]}` : `Next star: Lv ${lv.level - lv.level % 10 + 10}`}</small></button>`;
}
/* the 1.92 welcome (Zack, 2026-12-08: "C and option 2", play/mockups/xp2/?s=wb): once a signed-in player's past duels are scored, one pop-up on the
   home screen shows how many duels counted, the XP they added and the level they start at. Count my duels runs the number up, then opens Ranks;
   Later closes it and it comes back next visit. lrplay:xpwel keeps the XP already shown, so newly linked duels can show it again. */
const WK = 'lrplay:xpwel';
let welAsked = 0;
let welTry = 0;
async function xpWelcome(demo) {
  let me = demo;
  if (!demo) { if (welAsked || !signedIn()) return;
  if (!(G.acct && G.acct.uid && G.acct.uid())) { if (welTry++ < 15) setTimeout(xpWelcome, 2000); return; }   // the sign-in isn't ready yet: ask once it is
  welAsked = 1;
  let seen = 0; try { seen = +localStorage.getItem(WK) || 0; } catch (e) {}
  me = await call(ME); if (!me || me.status !== 200) { welAsked = 0; if (welTry++ < 15) setTimeout(xpWelcome, 4000); return; } if (!me.bf || !(me.bf.xp > seen)) return;
  // on the home screen itself, after the welcome screen and after the version pop-up (Zack, 2026-12-08: "needs to pop up after 1.92 popup")
  const quiet = () => G.cur() === 'title' && !document.querySelector('.veil, .dlg, .cfdlg, #welcome, #xvWel, .dk3s') && !(G.verDue && G.verDue());
  for (let i = 0; i < 400 && !quiet(); i++) await new Promise(r => setTimeout(r, 1500));
  if (!quiet()) { welAsked = 0; return; } }
  const lv = xpLevel(me.total || 0), pct = lv.need ? Math.round(100 * lv.into / lv.need) : 100, o = document.createElement('div');
  o.id = 'xvWel'; o.className = 'xv ' + (G.MOBILE ? 'xv-m' : 'xv-w');
  o.innerHTML = `<div class="xvw-dim"></div><div class="xv-body xvw-body">
    <div style="text-align:center;color:#fff7ec"><div class="xv-mono" style="letter-spacing:.2em;font-size:13px;color:#f5c33b">NEW IN 1.92</div><div style="font-size:30px;font-weight:700;line-height:1.1">Levels, ranks and badges</div></div>
    <div class="xv-pn"><div class="xv-pb" style="text-align:center;padding-top:16px"><div class="xv-mono" style="letter-spacing:.18em;font-size:12px;color:#b83a06;font-weight:700">${num(me.bf.duels)} DUEL${me.bf.duels === 1 ? '' : 'S'} COUNTED</div><div id="xvwX" style="font-size:40px;font-weight:700;line-height:1.1;margin:2px 0 14px" class="xvw-t">+${num(me.bf.xp)} XP</div>
    <div class="xvw-start"><div style="display:flex;gap:14px;align-items:center;text-align:left"><span id="xvwF">${frame(lv.rank, 58, myPfp(), lv.stars)}</span><div style="flex:1;min-width:0"><div class="xv-cap" style="color:#2f8a80">You start at</div><div style="font-size:22px;font-weight:700;line-height:1.15" class="xvw-t" id="xvwL">Level ${lv.level} · ${esc(lv.rank)}</div><div class="xv-bar" style="margin-top:8px"><i id="xvwB" style="width:${pct}%"></i></div></div></div></div>
    <div style="font-size:20px;font-weight:700;margin-top:16px" class="xvw-t">Your past duels count</div>
    <p class="xvw-p" style="font-size:14px;margin:6px 0 14px;line-height:1.45">Every duel now earns XP, so you don't start from zero.</p>
    <div style="display:flex;gap:10px"><button class="xv-k" style="flex:1" data-w="later">Later</button><button class="xv-k xv-o" style="flex:1.6" data-w="go">Count my duels</button></div></div></div></div>`;
  G.stage.appendChild(o); G.S.play && G.S.play('open');
  let busy = 0;
  o.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b || busy) return; G.S.play && G.S.play('click');
    if (b.dataset.w === 'later') { o.remove(); return; }
    busy = 1; try { localStorage.setItem(WK, String(me.bf.xp)); } catch (er) {}
    // the bar fills once for every level the past duels earn, and each new level pops (Zack, 2026-12-08: "if theyre level 17 it pops 17 times (but can make it quick)")
    const x = o.querySelector('#xvwX'), bar = o.querySelector('#xvwB'), lab = o.querySelector('#xvwL'), fr = o.querySelector('#xvwF'), t0 = performance.now();
    const fl = v => { const l = xpLevel(v); return l.level + (l.need ? l.into / l.need : 0); }, f0 = fl(Math.max(0, (me.total || 0) - me.bf.xp)), f1 = fl(me.total || 0);
    const ups = Math.floor(f1) - Math.floor(f0), D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(4200, 700 + ups * 190);
    let shown = Math.floor(f0), rk = xpRank(shown);
    const showLv = L => { lab.textContent = `Level ${L} · ${xpRank(L)}`; if (xpRank(L) !== rk) { rk = xpRank(L); fr.innerHTML = frame(rk, 58, myPfp(), xpStars(L)); }
      for (const el of [lab, bar.parentNode]) { el.classList.remove('xvw-pop'); void el.offsetWidth; el.classList.add('xvw-pop'); } G.S.play && G.S.play('place'); };
    showLv(shown); lab.classList.remove('xvw-pop'); bar.parentNode.classList.remove('xvw-pop');
    const step = t => { const k = Math.min(1, (t - t0) / D), e2 = k < 1 ? 1 - Math.pow(1 - k, 1.6) : 1, f = f0 + (f1 - f0) * e2, L = Math.floor(f);
      x.textContent = `+${num(Math.round(me.bf.xp * e2))} XP`; bar.style.width = (L > shown && f - L < .02 ? 100 : Math.round((f - L) * 100)) + '%';
      if (L > shown) { shown = L; showLv(L); }
      if (k < 1) requestAnimationFrame(step); else { G.S.play && G.S.play('summon'); setTimeout(() => { o.remove(); G.show('ranks'); }, 900); } };
    bar.style.width = '0%'; x.textContent = '+0 XP'; requestAnimationFrame(step); });
}
export function initRanks(g) {
  G = g; if (RK_ON) initRanked(g, call);
  // the format whose leaderboard is on screen ('' on Total, Online and the modes): a player card opened from it shows that format (js/player.js)
  G.boardFmt = () => RK.pane !== 'lb' ? '' : rkSide() ? rkFmt() : (/^(?:online_)?(goat|pc|edison|tengu|redu|hat)$/.exec(RK.board) || ['', ''])[1];
  metaInit(g);
  addEventListener('lr:show', e => { if (e.detail === 'ranks') { if (RK.pane === 'decks') metaOpen(() => { if (RK.pane === 'decks') draw(document.querySelector('#rkPz')); }); renderRanks(); } });
  setTimeout(() => joinGuest(), 4000);
  // the phone home's top bar (game-design, 2026-12-10; play/mockups/topnav option C): name, level, XP into the level, picture
  self.lrMe = () => { const sg = signedIn(), L = loadL(), total = RK.me ? RK.me.total : sg ? (srvNow() || 0) : (L.total || 0), lv = xpLevel(total), p = myPfp();
    return { s: sg, ...(sg ? lrFdr.me() : { fdr: 0 }), name: sg && G.userName ? G.userName() : '', level: lv.level, into: lv.into, need: lv.need, pic: p && G.pfp ? G.pfp.style(p) : '' }; };
  G.badgeIcon = id => (BHOW[id] || [''])[0]; G.badgeHow = id => (BHOW[id] || ['', ''])[1]; G.titleSet = t => { if (t !== myTitle()) self.lrSeasonOff?.(); if (RK.me) RK.me.title = t; titleKeep(t); };   // js/player.js
  // the Collection shelf (1.95; js/collection.js): what you hold, read-only. badges: [id, at] earned, newest first; left: the rest, closest first
  G.collInfo = () => { const D = rwData(), got = [...D.got.entries()].sort((a, b) => (Date.parse(b[1] || 0) || 0) - (Date.parse(a[1] || 0) || 0));
    const left = BIDS.filter(id => !D.got.has(id)).sort((a, b) => (D.pr[b] || [0, 0])[1] - (D.pr[a] || [0, 0])[1]);
    return { got, left, all: BIDS.length, name: id => BNAME[id], rar: BRAR, rname: r => RNAME[r], how: id => (BADGEV[id] || [])[2] || '', icon: id => ico((BADGEV[id] || [])[0]), color: id => (BADGEV[id] || [])[1], loaded: !signedIn() || !!RK.me }; };
  G.badgeInfo = badgeInfo;
  // Collection > Titles and Badges pages (1.95): the title in use, progress text, and setting it (same call as Change title)
  G.titleId = () => myTitle(); G.badgeProg = id => { const D = rwData(); return D.got.has(id) ? '' : ((D.pr[id] || [''])[0] || ''); }; G.badgePct = id => (rwData().pr[id] || [0, 0])[1] || 0;
  G.titlePick = async id => { const sea = !!self.lrRkMine?.().title; if (!signedIn() || (id === myTitle() && !sea)) return true; const was = myTitle(); if (sea) self.lrSeasonOff(); if (RK.me) RK.me.title = id; titleKeep(id);
    const r = await call('/me/title', { title: id }); if (!r || r.status !== 200) { if (RK.me) RK.me.title = was; titleKeep(was); G.toast && G.toast("Couldn't save your title. Try again."); return false; } return true; };
  G.titleLine = titleLine; G.pfLv = pfLv; G.titleSheet = done => { if (!RK.me) return G.toast && G.toast('Your titles are still loading. Try again in a moment.'); titleSheet(done); }; G.rewardsHTML = rewardsHTML; G.rewardsClick = rewardsClick;
  // one request at a time; a failure waits 30 s before the tab asks again (it used to ask on every redraw)
  let retryRewards, rewardsOwner=myUid();
  G.rewardsLoad = async (redraw,retry=true) => {
    const owner=myUid();
    if (!signedIn() || RK.me || rwBusy || Date.now()-rwFail<30000 || G.acct?.uid()!==owner) return;
    rwBusy=1; const me=await call(ME); rwBusy=0;
    if(owner!==myUid())return;
    if (me && me.status === 200) { RK.me = me; setSrv(me.total, me.off); rwFail = 0; if (me.title) titleKeep(me.title); tutSync(); } else {
      rwFail=Date.now();
      clearTimeout(retryRewards);
      if(retry)retryRewards=setTimeout(()=>{if(owner===myUid() && !document.hidden && ['coll','profile'].includes(G.cur()))G.rewardsLoad(redraw,false)},30100);
    }
    redraw();
  };
  setTimeout(owedPop, 3000);
  // the player as Ranks and Profile show them, for the online lobby and room (1.93; Zack, 2026-12-10: "it says im level 1 with no prof pic - should be the same profile")
  G.userLv = () => { const t = signedIn() ? srvNow() : null; return t == null ? null : xpLevel(t); };
  G.userLevel = () => { const l = G.userLv(); return l ? l.level : 1; };
  G.userTitle = () => signedIn() ? lrFdr.on() ? 'Founder' : (self.lrRkMine?.().title || BNAME[myTitle()] || 'Rookie') : ''; G.userTc = () => signedIn() ? BRAR(myTitle()) : '';
  G.userPfp = () => myPfp() || (RK.me && RK.me.pfp) || null;
  initSkills({ uid: myUid, guest: () => loadL().sk }); addEventListener('lr:acct', () => skillsChanged());
  G.xpStrip = xpStrip; addEventListener('lr:acct', () => {
    if(rewardsOwner!==myUid()){rewardsOwner=myUid(); RK.me=null; MEMO.clear()}
    rwFail=0; acctAsked=0; acctTry=0; acctLevel();
    joinGuest().then(()=>acctLevel()).catch(()=>{});   // right after sign-up: it waited for the next time the game opened, and after an hour the XP was lost (a player's report, 2026-12-22)
  }); setTimeout(acctLevel, 1500);
  addEventListener('lr:acct', () => xpWelcome()); setTimeout(xpWelcome, 2500);
}
