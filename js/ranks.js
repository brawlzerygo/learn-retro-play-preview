import {filterKey,bindRanks,dismissRanks} from './rankSelect.js?v=922&b=1797990554';
/* XP and the Ranks tab (1.90; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md, mock-ups play/mockups/xp/).
   Signed in: the accounts Worker counts each duel's XP from the saved duel (POST /xp/claim) and keeps the boards; the game only shows it.
   v2 for 1.92 (spec at the top of play/XP_PLAN.md): only signed-in players earn XP. A guest's duels show the XP they would have earned
   (same rules, js/xp.js) and are held in this browser (lrplay:xp, held: duel ids and their one-time keys); making a profile here moves the
   held duels over (POST /xp/claim-guest, once per profile on this browser). The look of all this waits for game-design's mock-up. */
import { xpFor, xpLevel as xpLevelRaw, xpRank, xpStars, RANKS, XPR, XP_MULT, XP_RAPID, BADGES, XP_FORMATS, LOGIN_BADGES, xpLogin, xpCurve, xpOffset, GX_POOL } from './xp.js?v=922&b=1797990554';
// 1.93's squared XP curve (Zack 2026-12-10) is on for localhost and the preview; the live game keeps the 1.92 curve until 1.93 ships, when
// server/xp-off-193.sql fills every account's offset and the accounts Worker deploys. On the 1.93 push: delete this line and C193's check below.
const C193 = true;   // 1.93's squared XP curve is live (Hotfix v785, 2026-12-10)
// Your level = the curve's level of your XP total plus your offset (xpOffset in xp.js: saved once at the switch, so nobody goes back a
// level while totals and leaderboards stay as they are). Signed in: the server's off (a server from before 1.93 sends none: then the
// offset of the current total, which shows the level the old curve gives). Guest: the local offset set once in loadL. Every xpLevel
// in this file is your own level; other players' levels come from the server.
const myOff = () => { const L = loadL(); if (!signedIn()) return L.off || 0; if (L.srvUid === myUid() && L.srvOff != null) return L.srvOff; return C193 ? xpOffset(L.srv || 0) : 0; };
const xpLevel = t => xpLevelRaw((t || 0) + myOff());
import { GI } from './xpicons.js?v=922&b=1797990554';
import { metaInit, metaSwitch, metaOpen, metaHTML, metaClick, metaChange } from './meta.js?v=922&b=1797990554';
import { PC_ON } from './formats.js?v=922&b=1797990554';   // Perfect Circle's boards and lists open with 1.94

let G = null;
const LK = 'lrplay:xp';
// the rank frames keep their 1.90 styles (css/site.css .r-*) until the mock-up gives each new rank its own
const rkKey = r => ({ 'Player 1': 'common', 'Player 2': 'rare', 'Bonus Round': 'super', 'High Score': 'ultra', 'Boss Level': 'secret', 'Hall of Fame': 'legend' }[r] || 'common');
// the boards: Total (computer and online together), each format, each mode. Online, Perfect Circle and No banlist join when they ship.
const BOARDS = [['total', 'Total'], null, ['goat', 'Goat'], ...(PC_ON ? [['pc', 'Perfect Circle']] : []), ['edison', 'Edison'], null, ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['rapid', 'Rapid Retro']];
const MODE_NAME = { goat: 'Goat', edison: 'Edison', pc: 'Perfect Circle', sealed: 'Sealed', draft: 'Draft', random: 'Jank', nobanlist: 'No banlist', rapid: 'Rapid', gauntlet: 'Gauntlet', gxown: 'Gauntlet: own deck' };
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
  const L = loadL(); L.total = (L.total || 0) + r.xp;
  L.list.unshift({ at: Date.now(), fmt: d.fmt, modes: d.modes, level: d.level, result: d.result, xp: r.xp, lines: r.lines });
  L.list = L.list.slice(0, 60); saveL(L); return L.total;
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
async function call(path, body, method) {
  const A = G && G.acct; if (!A) return null;
  // testing only, localhost: ?badgetest answers Ranks with some badges earned, to check the shelves (Collection) with owned and locked items
  if (path === ME && location.hostname === 'localhost' && /[?&]badgetest\b/.test(location.search)) return { status: 200, total: 90000, off: 0, title: 'comeback', badges: ['first_win', 'lv10', 'lv25', 'comeback', 'duels100', 'login7', 'flawless', 'giant_slayer'].map((b, i) => ({ badge: b, at: new Date(Date.now() - i * 1e8).toISOString() })) };
  if (path === '/me/title' && location.hostname === 'localhost' && /[?&]badgetest\b/.test(location.search)) return { status: 200 };
  const mk = !body && !method && memoOk(path) ? path + "|" + (A.uid ? A.uid() : "") : null, hit = mk && MEMO.get(mk);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.v;
  if (body || method) MEMO.clear();
  if(A.rewardRequest && signedIn() && (path===ME || path==='/xp/claim')){
    try {
      const j=await A.rewardRequest(myUid(),path,body);
      if(j.status===200 && (!Number.isFinite(j.total) || (path===ME && !Array.isArray(j.badges))))return null;
      if(mk && j.status===200)MEMO.set(mk,{at:Date.now(),v:j});
      return j;
    } catch {return null}
  }
  const tok = await A.token();
  try { const r = await fetch(A.API + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); j.status = r.status; if (mk && r.ok) MEMO.set(mk, { at: Date.now(), v: j }); return j; } catch (e) { return null; }
}
const pidOf = () => { try { return localStorage.getItem('lrplay:pid') || undefined; } catch (e) { return undefined; } };
// once per profile on this browser: the guest duels saved from here join the profile, and the picture goes to the boards
async function joinGuest() {
  if (!signedIn() || !G.uid) return; const uid = G.uid(); if (!uid) return; const k = 'lrplay:xpg:' + uid;
  try { if (localStorage.getItem(k)) return; } catch (e) { return; }
  const L0 = loadL(), held = (L0.held || []).filter(h => Date.now() - h.at < 29 * 864e5).map(h => ({ duel: h.duel, xk: h.xk }));
  const r = await call('/xp/claim-guest', { pid: pidOf(), held, off: loadL().off || 0 }); if (r && r.status === 409) { try { localStorage.setItem(k, '1'); } catch (e) {} return; }   // not a new profile: held XP stays a guest's
  if (!r || r.status !== 200) return;
  try { localStorage.setItem(k, '1'); } catch (e) {}
  const L = loadL(); L.srv = r.total; L.srvOff = r.off == null ? null : r.off; L.srvUid = myUid(); L.held = []; L.total = 0; L.list = []; saveL(L);   // the held XP is on the profile now
  let pf = null; try { pf = JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) {}
  if (pf) call('/me/pfp', { pfp: String(pf) });
}

/* ---------- after a duel ---------- */
// d: the duel's facts (js/game.js xpFacts). Returns a handle the game gives the saved duel's id to (claim) once the save answers.
// online games (1.93): the room server counts the XP and each seat gets its share with the result; the top bar and Profile catch up
self.lrXpGot = r => { if (!r || r.total == null) return; setSrv(r.total, r.off); const c0 = (r.claimed || [])[0]; if (c0 && c0.login) streakStep(c0.login, !!c0.loginStep, c0.loginBadges); };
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
    async claim(duelId, xk) { const paint = (h, dd, r, b, st) => show(r, b, st);
      // a guest: roll the held amount from the saved duel's id (what the server will count if a profile is made here) and keep the key
      if (!signed) { guestStreak(d); if (duelId) { const g = xpFor(d, ctx, +String(duelId).replace(/^D-/, '') - 1000); localHeld(duelId, xk, g.xp, at); paint(host, d, g, before, ''); } return; }
      if (!duelId) { paint(host, d, est, before, 'offline'); return; }
      const r = await call('/xp/claim', { duel: duelId, pid: pidOf(), xk, nb: 1, day: dayStr() });
      if (!r || r.status !== 200) { paint(host, d, est, before, 'offline'); return; }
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
const RANKV = { 'Player 1': ['r1', 'p1', '#a8957a'], 'Player 2': ['r2', 'p2', '#2f8a80'], 'Bonus Round': ['r3', 'bonus', '#7046b8'], 'High Score': ['r4', 'high', '#e0901a'], 'Boss Level': ['r5', 'boss', '#b8241a'], 'Hall of Fame': ['r6', 'hof', '#e8501a'] };
// each badge: icon, colour (by rarity) and how you earn it (1.93 titles: notes/sessions/game-design/specs/titles-and-login-streak.md; ids in js/xp.js BADGES)
const RCOL = { c: '#d9cbb4', r: '#5fc4b8', e: '#b28ae8', l: '#ffcf3f', m: '#ff7a90' }, RNAME = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic' };
const BHOW = { lv400: ['crown', 'Reach level 400'], lv300: ['winged', 'Reach level 300'], lv250: ['laurel', 'Reach level 250'], lv150: ['shark', 'Reach level 150'],
  week_top5: ['starmedal', 'Finish a week in the top 5 on Total'], week_top10: ['medal', 'Finish a week in the top 10 on Total'],
  all_top3: ['podium', 'Reach the top 3 all time on Total'], all_top5: ['trophy', 'Reach the top 5 all time on Total'], all_top10: ['ribbon', 'Reach the top 10 all time on Total'], streak50: ['streak', 'Win 50 in a row against Tournament'], grand_champion: ['high', 'Finish #1 all time on Total'], perfect10: ['flawless', 'Win 10 in a row against Tournament without losing any LP'],
  lv100: ['hof', 'Reach level 100'], lv200: ['boss', 'Reach level 200'], tour250: ['high', 'Win 250 duels against Tournament'], streak25: ['streak', 'Win 25 in a row against Advanced or Tournament'], number_one: ['first', 'Finish a week #1 on any leaderboard'], login365: ['hundred', '365-day duel streak'],
  lv50: ['high', 'Reach level 50'], giant_slayer: ['slayer', 'Win 25 duels against Tournament'], streak10: ['streak', 'Win 10 in a row'], iron_wall: ['flawless', 'Win against Tournament without losing any LP (no Undo, 3 Hints at most)'], every_format: ['formats', 'Win 25 duels in every format'], login100: ['spark', '100-day duel streak'],
  lv25: ['bonus', 'Reach level 25'], comeback: ['comeback', 'Win from 1000 LP or less (no Undo, 3 Hints at most)'], flawless: ['flawless', 'Win without losing any LP (no Undo, 3 Hints at most)'], duels100: ['hundred', 'Finish 100 duels'], special_win: ['special', 'Win with Exodia, Destiny Board...'], login30: ['crystal', '30-day duel streak'],
  rookie: ['p1', 'Everyone starts with it'], tutorial: ['cap', 'Win the tutorial duel'], first_win: ['first', 'Win your first duel'], lv10: ['p2', 'Reach level 10'], login7: ['sun', '7-day duel streak'] };
for (const [id, [kind]] of Object.entries(GX_POOL)) if (kind === 'title') {
  const hint = { gx_last: 'Clear a Hardcore run', gx_legend: 'Clear all three Gauntlet formats',
    gx_final: 'Clear Hardcore on Advanced or higher in best of three' }[id];
  BHOW[id] = ['crown', hint || (id.endsWith('_champ') ? 'Clear the Gauntlet in this format' : 'Gauntlet reward')];
}
const BADGEV = Object.fromEntries(Object.keys(BADGES).map(id => [id, [BHOW[id][0], RCOL[BADGES[id][1]], BHOW[id][1]]]));
const BADGE_GOT = Object.fromEntries(Object.keys(BADGES).map(id => [id, 'Title unlocked: ' + BADGES[id][0]]));
const BNAME = Object.fromEntries(Object.keys(BADGES).map(id => [id, BADGES[id][0]])), BRAR = id => BADGES[id] ? BADGES[id][1] : 'c';
const tutGot = () => { try { return !!localStorage.getItem('lrplay:tutdone'); } catch (e) { return false; } };
const BIDS = Object.keys(BADGES);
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
function streakSection() {
  const lg = myLogin(), cur = lg.cur || 0, have = new Set(RK.me ? RK.me.badges.map(b => b.badge) : []);
  return `<div class="xv-pn lsz"><div class="xv-pb" style="padding:12px 14px"><div class="xv-cap" style="margin-bottom:6px">Duel streak badges</div><div class="xv-mono" style="font-size:11px;color:#7a6250;margin-bottom:6px">Each one unlocks its title</div>
  ${LOGIN_BADGES.map(([id, n], i) => { const r = BRAR(id), got = have.has(id); return `<button class="xv-bk" data-bd="${id}" style="display:flex;width:100%;text-align:left;align-items:center;gap:14px;padding:10px 0;${i ? 'border-top:1px solid #e2d6c2' : ''}">${badge(id, 58, !got)}<div style="flex:1;min-width:0"><div style="font-size:17px"><span class="tn ${r}">${esc(BNAME[id])}</span><span class="rtg ${r}">${RNAME[r]}</span></div><div style="font-size:14px;color:#5a4636">Duel ${n} days in a row</div><div class="xv-mono" style="font-size:11px;color:${got ? '#2f8a5a' : '#7a6250'};margin-top:4px">${got ? 'Earned' : `${Math.min(cur, n)} of ${n} days`}</div>${got ? '' : `<div style="height:8px;border-radius:5px;background:#e2d6c2;overflow:hidden;margin-top:5px"><i style="display:block;height:100%;width:${Math.max(2, Math.round(Math.min(cur, n) / n * 100))}%;background:#f0500f"></i></div>`}</div></button>`; }).join('')}
  </div></div>
  <div class="xv-pn"><div class="xv-pb" style="padding:12px 14px"><div class="xv-cap" style="margin-bottom:8px">How it counts</div>
  <div style="font-size:14px;line-height:1.45;color:#3a2a20">Finish a duel once a day to keep your streak. Days end at midnight on your device. Miss a day and the streak starts over; your days dueled and best streak stay.</div></div></div>`;
}
// the Ranks card's second row (?s=mix): Login streak (+1 the day it went up), Days logged in, Best streak
function streakRow() {
  const lg = myLogin(), up = lg.up === dayStr();
  return `<div class="lsz" style="display:flex;border-top:1px solid #e2d6c2">${[['Duel streak', `${lg.cur || 0} day${lg.cur === 1 ? '' : 's'}${up ? ' <span class="lsplus">+1</span>' : ''}`, 1], ['Days dueled', num(lg.days || 0)], ['Best streak', `${lg.best || 0} day${lg.best === 1 ? '' : 's'}`]]
    .map(([a, b, hot]) => `<div style="flex:1;padding:9px 12px;min-width:0"><div class="xv-lbl" style="white-space:nowrap;margin-right:-12px">${a.toUpperCase()}</div><b class="xv-mono" style="font-size:15px;white-space:nowrap;${hot ? 'color:#b83a06' : ''}">${b}</b></div>`).join('')}</div>`;
}

const myPfp = () => { try { return JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) { return null; } };
// the profile picture in its rank frame (the mock-up's person outline when there's no picture)
function frame(rank, s, pfp, stars) {
  const v = RANKV[rank] || RANKV['Player 1'], st = pfp && G.pfp ? G.pfp.style(pfp) : '';
  return `<div class="xv-fr xv-${v[0]}" style="--s:${s}px"><div class="xv-ring"><i${st ? ` class="xv-pic" style="${st}"` : ''}></i></div><div class="xv-chip">${ico(v[1])}</div>${stars ? `<div class="xv-stars">${'<svg aria-hidden="true"><use href="#i-star"/></svg>'.repeat(Math.min(stars, 9))}</div>` : ''}</div>`;
}
// the wrapper draws the outline and drop shadow around the cut shape (Zack, 2026-12-08: badges were "squares sitting over their frame")
const badge = (id, w, off) => { const v = BADGEV[id]; return `<div class="xv-bdw${off ? ' xv-off' : ''}" style="--b:${w}px"><div class="xv-bd" style="--c:${v[1]};--b:${w}px">${ico(v[0])}</div></div>`; };
// a badge you can tap (Zack, 2026-12-07: "if you click on a badge you should be able to see what it is and what it takes to get there")
const badgeK = (id, w, off, inner) => `<button class="xv-bk" data-bd="${id}" title="${esc(BADGEV[id][2])}">${inner || badge(id, w, off)}</button>`;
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
const rowH = (r, me) => `<div class="xv-row${me ? ' xv-me' : ''}"${(r.username || (me && G.userName && G.userName())) ? ` data-pn="${esc(r.username || G.userName())}" role="button" tabindex="0"` : ''}><span class="xv-pl${String(r.place || '').length > 3 ? ' xv-pl4' : ''}">${r.place ? plc(r.place) : '—'}</span>${frame(xpRank(r.level), 36, r.pfp || (me ? myPfp() : null), 0)}<span class="xv-nm">${esc(me ? 'You' : r.username)}<small>Lv ${r.level} · ${xpRank(r.level)}</small></span><span class="xv-xp">${num(r.xp)}</span></div>`;
// the rank card: frame, rank, level, bar, then This week / Total / Badges
function rankCard(s, lv, total, week, nb, pfp) {
  const next = RANKS.find(([, from]) => from > lv.level), nx = next ? `Next rank: Lv ${next[1]}` : `Next star: Lv ${lv.level - lv.level % 10 + 10}`;
  return `<div class="xv-pn"><div class="xv-pb" style="display:flex;gap:16px;align-items:center;position:relative"><button class="xv-lnk" data-xv="howxp" style="position:absolute;right:16px;top:14px;font-size:12px">How XP works</button>${frame(lv.rank, s, pfp, lv.stars)}<div style="flex:1;min-width:0"><div class="xv-cap">${lv.rank}</div><div style="font-size:28px;font-weight:700;line-height:1.1">Level ${lv.level}</div>${signedIn() ? `<div style="margin-top:2px">${ttl(myTitle(), 16)}</div>` : ''}<div class="xv-bar" style="margin:10px 0 6px"><i style="width:${Math.round(lv.into / lv.need * 100)}%"></i></div><div class="xv-mono" style="font-size:11px;color:#7a6250;display:flex;justify-content:space-between;white-space:nowrap"><span>${num(lv.into)} / ${num(lv.need)} XP</span><span>${nx}</span></div></div></div><div style="display:flex;border-top:1px solid #e2d6c2">${[['This week', num(week) + ' XP'], ['Total', num(total) + ' XP'], ['Badges', `${nb} of ${BIDS.length}`]].map(([a, b]) => `<div style="flex:1;padding:9px 14px"><div class="xv-lbl">${a.toUpperCase()}</div><b class="xv-mono" style="font-size:15px">${b}</b></div>`).join('')}</div>${streakRow()}</div>`;
}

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
function rewardsHTML(M) {
  if (signedIn() && !RK.me) return `<div class="xv"><div class="xv-pn"><div class="xv-pb" style="padding:18px;font-size:15px;color:#5a4636">${rwFail ? "Couldn't load your rewards. Check your connection and open this tab again." : 'Loading your rewards…'}</div></div></div>`;
  const D = rwData();
  if (M) {
    // phones: one badge per row, earned first, then the rest; unearned rows carry their rarity (Zack, 2026-12-10: "earned first, then badge per row and show the rarity on the unearned view")
    const byR = L => RORD.flatMap(r => D.of(r).filter(id => L.includes(id))), earned = byR(BIDS.filter(id => D.got.has(id))), left = byR(BIDS.filter(id => !D.got.has(id)));
    const secs = RWF === 'closest' ? [['Closest to earning', left.slice().sort((a, b) => D.pr[b][1] - D.pr[a][1]).slice(0, 9)]]
      : RWF === 'earned' ? [['Earned', earned]] : [['Earned', earned], ['Still to earn', left]];
    const rowsOf = L => `<div class="rwrows">${L.map(id => `<div class="tier ${BRAR(id)}" style="display:contents">${rwCell(D, id, 1)}</div>`).join('')}</div>`;
    return `<div class="xv xv-m ttz rwbody">
     <div class="xv-pn"><div class="xv-pb" style="padding:14px 14px 12px">
       <div class="rw-top">${mbx(D.eq)}<div style="flex:1;min-width:0"><div class="xv-cap">Your title</div><div style="margin-top:2px">${ttl(D.eq, 18)}</div></div><button class="xv-k" data-rw="title" style="height:38px;font-size:14px;padding:0 12px">Change</button></div>
       <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:14px"><b style="font-size:17px">${D.n} of ${D.all} earned</b><span class="xv-mono" style="font-size:11px;color:#7a6250">Badge + title</span></div>
       ${rwCounts(D)}
     </div></div>
     <div class="rw-f">${[['all', 'All'], ['earned', 'Earned'], ['closest', 'Closest']].map(([k, l]) => `<button class="xv-k ${RWF === k ? 'xv-o' : 'xv-d'}" data-rwf="${k}">${l}</button>`).join('')}</div>
     <div class="xv-pn"><div class="xv-pb" style="padding:14px 12px">${secs.filter(([, L]) => L.length).map(([h, L]) => `<div class="tier"><h4>${h} · ${L.length}</h4>${rowsOf(L)}</div>`).join('')}<div class="xv-mono" style="font-size:11px;color:#7a6250;text-align:center;margin-top:4px">Tap a badge to see how to earn it</div></div></div>
    </div>`;
  }
  return `<div class="xv ttz rwweb"><div class="xv-pn"><div class="xv-pb" style="padding:18px 22px">
     <div style="display:flex;gap:18px;align-items:center;padding-bottom:14px;border-bottom:1px solid #e2d6c2;margin-bottom:14px">
       ${mbx(D.eq)}<div><div class="xv-cap">Showing under your name</div>${ttl(D.eq, 20)}</div><button class="xv-k" data-rw="title" style="height:40px;font-size:14px">Change title</button>
       <div style="margin-left:auto;text-align:right"><b style="font-size:20px">${D.n} of ${D.all} earned</b><div class="xv-mono" style="font-size:11px;color:#7a6250">Each badge unlocks its title</div>${rwCounts(D)}</div>
     </div>
     <div>${RORD.map(r => `<div class="tier ${r}"><h4><span class="rt ${r}">${RNAME[r]}</span> ${rwEarned(D, r)} of ${rwAll(r)}</h4><div class="rwgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))">${D.of(r).map(id => rwCell(D, id)).join('')}</div></div>`).join('')}</div>
   </div></div></div>`;
}
// clicks inside Rewards: a badge opens its dialog, Change opens the title sheet, the phone filters redraw
function rewardsClick(e, redraw) {
  const f = e.target.closest('[data-rwf]'); if (f) { G.S.play && G.S.play('click'); RWF = f.dataset.rwf; redraw(); return true; }
  if (e.target.closest('[data-rw="title"]')) { G.S.play && G.S.play('click'); titleSheet(redraw); return true; }
  const b = e.target.closest('[data-bd]'); if (b && e.target.closest('.rwbody, .rwweb')) { badgeInfo(b.dataset.bd); return true; }
  return false;
}
// Change title (the mock-up's picker, option 4): your earned titles, the one in use checked, then the closest locked ones
function titleSheet(done) {
  const D = rwData(), name = (G.userName && G.userName()) || 'You', earned = BIDS.filter(id => D.got.has(id));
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
    const t = e.target.closest('[data-tt]'); if (!t) return; const id = t.dataset.tt; if (id === myTitle()) return close();
    G.S.play && G.S.play('click'); const was = myTitle(); if (RK.me) RK.me.title = id; titleKeep(id); D.eq = id; paint(id);
    const r = await call('/me/title', { title: id }); if (!r || r.status !== 200) { if (RK.me) RK.me.title = was; titleKeep(was); G.toast && G.toast("Couldn't save your title. Try again."); }
    setTimeout(close, 250); };
  G.stage.append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, close);
}
// the title line under the player's name on Profile (both cards); guests have none
const titleLine = dark => signedIn() ? `<span class="pttl${dark ? ' ttd' : ''}">${ttl(myTitle(), dark ? 17 : 18)}</span>` : '';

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
  const n = state === 'offline' ? 0 : r.xp || 0, from = xpLevel(before || 0), to = xpLevel((before || 0) + n), L = (r.lines || []).map((l, i) => [l.label, l.k === 'ST' && l.pct ? `+${l.pct}%` : i === 0 ? num(l.n) : `+${num(l.n)}`]);
  if (r.mult && r.mult !== 1 && r.xp) L.splice((r.lines || []).findIndex(l => l.k === 'WL') < 0 ? L.length : r.lines.findIndex(l => l.k === 'WL'), 0, [`${G.levelName ? G.levelName(d.level) : d.level} computer`, `x${r.mult}`]);
  return { guest: !signedIn(), n, from, to, lines: L, why: state === 'offline' ? "Couldn't reach your profile, so this XP wasn't added" : r.why && !/turn 5/.test(r.why) ? r.why : '',
    badges: state === 'offline' ? [] : (r.badges || []).filter(id => BADGEV[id]).map(id => ({ kind: 'badge', name: BNAME[id], note: 'New badge', svg: ico(BADGEV[id][0]) })) };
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
  const v = RANKV[b.rank] || RANKV['Player 1'];
  const nextRank=RANKS.find(([,from])=>from>b.level);
  const cap = up ? `<div class="xv-cap"  style="color:${v[2]}">Level up${newRank ? ' · new rank' : ''}</div>` : `<div class="xv-cap">${b.rank}</div>`;
  const bdg = (r.badges || []).filter(id => BADGEV[id]).map(id => `<div style="display:flex;gap:12px;align-items:center;border-top:1px solid #e2d6c2;padding:12px 16px">${badge(id, 46)}<div><div class="xv-cap">New badge</div><b>${esc(BNAME[id])}</b><div style="font-size:12px;color:#7a6250">${BADGE_GOT[id]}</div></div></div>`).join('');
  const note = state === 'offline' ? `<div class="xv-mute xva" style="--i:${nI + 1};color:#fff7ec;text-align:center">Couldn't reach your profile, so this duel's XP wasn't added.</div>` : r.why && !/turn 5/.test(r.why) ? `<div class="xv-mute xva" style="--i:${nI + 1};color:#fff7ec;text-align:center">${esc(r.why)}</div>` : ''   /* no turn-5 line on the card (Zack, 2026-12-08: "remove the losses before turn 5 text") */;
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
let RK = { board: 'total', period: 'week', me: null, data: null, top: null, menu: false, places: {}, view: 'ranks', pane: 'lb' };   // pane: the Leaderboard | Decks switch (the meta report, js/meta.js; 2026-12-09)
const MENU = [['total', 'Total'], ['online', 'Online', 'soon'], 0, 'FORMATS', ['goat', 'Goat'], ...(PC_ON ? [['pc', 'Perfect Circle']] : []), ['edison', 'Edison'], 0, 'MODES', ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['nobanlist', 'No banlist'], ...(self.__lrGx ? [['gauntlet', 'Gauntlet']] : [])];   // the Gauntlet board shows once the Gauntlet ships (Zack, 2026-12-15)
const msoon = m => !!m[2] && !(m[0] === 'online' && self.__lrOnline);   // Online opens with online play (Zack, 2026-12-11)
/* Total | Online switch (Zack, 2026-12-12, option A, play/mockups/lb-online/): Total keeps every board, Online has its own per format
   (Quick match only). Perfect Circle's Online board opens with 1.94. */
const ONLINE_PC = !!PC_ON;
const OMENU = [['online', 'All formats'], ['online_goat', 'Goat'], ...(ONLINE_PC ? [['online_pc', 'Perfect Circle']] : []), ['online_edison', 'Edison']];
const isOnB = k => /^online/.test(k || ''), swOn = () => !!(self.__lrOnline && self.__lr1931);   /* the Total | Online switch ships with 1.93.1 */
const smenu = () => !swOn() ? MENU : isOnB(RK.board) ? OMENU : MENU.filter(m => !(m && m[0] === 'online'));
const ICON_T = '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>', ICON_O = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
const swH = () => `<div class="xv-sw" role="tablist"><button class="${isOnB(RK.board) ? '' : 'on'}" data-side="total" role="tab">${ICON_T}Total</button><button class="${isOnB(RK.board) ? 'on' : ''}" data-side="online" role="tab">${ICON_O}Online</button></div>`;
const bname = k => ([...(swOn() ? OMENU : []), ...MENU].find(m => m && m[0] === k) || [, 'Total'])[1];
export async function renderRanks() {
  const host = document.querySelector('#rkBody'); if (!host) return;
  const signed = signedIn();
  if (signed) joinGuest();
  draw(host);
  const [me, bd, top] = await Promise.all([signed ? call(ME) : null, call(`/xp/board?board=${RK.board}&period=${RK.period}`), RK.board === 'total' && RK.period === 'week' ? null : call('/xp/board?board=total&period=week')]);
  RK.me = me && me.status === 200 ? me : null; RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true };
  RK.top = RK.board === 'total' && RK.period === 'week' ? RK.data : top && top.status === 200 ? top : { rows: [], err: true };
  if (RK.me && myPfp() && RK.me.pfp !== myPfp()) { call('/me/pfp', { pfp: myPfp() }, 'POST'); RK.me.pfp = myPfp(); }   // a picture picked before the server kept a copy (Zack, Dec 7: not showing on the leaderboard)
  if (RK.me) { setSrv(RK.me.total, RK.me.off); acctPaint(); if (RK.me.title) titleKeep(RK.me.title); if (RK.me.login) { const l = loginLocal() || {}; loginSave({ ...RK.me.login, up: l.up, pend: l.pend }); } tutSync(); }
  if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  draw(host);
}
/* phones: the board picker is a dropdown beside This week / All time that opens a sheet of every board (Zack, 2026-12-08: "B + duel 3",
   play/mockups/lbdrop/patch.js ?opt=B). Total first, then Formats and Modes, Online greyed until it opens. */
const BDESC = { gauntlet: 'XP from Gauntlet duels you won', gxown: 'Gauntlet duels won with your own deck, half XP', total: 'Computer and online XP together', get online() { return self.__lr1931 ? 'Matchmaking XP · Goat and Edison' : 'Ranked online duels'; },   /* read when drawn: game.js sets __lr1931 after this module loads */ online_goat: 'Matchmaking XP in Goat', online_edison: 'Matchmaking XP in Edison', online_pc: 'Matchmaking XP in Perfect Circle', nobanlist: 'XP earned with no banlist' };
function boardSheet(host) {
  const st = G.stage || document.getElementById('stage'), v = document.createElement('div'), p = document.createElement('div');
  v.className = 'veil dk3v'; v.style.zIndex = 79; p.className = 'xv dk3s xv-bsh'; p.style.zIndex = 80;
  let sec = '';
  p.innerHTML = `<div class="d3grab grab" aria-hidden="true"></div><div class="d3sh"><h3>${swOn() && isOnB(RK.board) ? 'Online formats' : 'Leaderboard'}</h3></div>` + smenu().map(m => {
    if (!m) return ''; if (typeof m === 'string') { sec = m; return `<div class="d3sec">${m}</div>`; }
    const [k, n] = m, soon = msoon(m);   // the Online board opens with online play (Zack, 2026-12-11: "we will need online leaderboards too")
    return `<button class="lbi${k === RK.board ? ' on' : ''}${soon ? ' soon' : ''}"${soon ? ' disabled' : ` data-board="${k}"`}><span><b>${n}</b><i>${BDESC[k] || 'XP earned in ' + n}</i></span>${soon ? '<span class="sn">SOON</span>' : '<span class="ck"></span>'}</button>`; }).join('');
  /* Online sits last, after Modes, as in the mock-up */
  const on = p.querySelector('.lbi.soon'); if (on) p.appendChild(on);
  st.append(v, p);
  const close = () => { v.remove(); p.remove(); }; v.onclick = close;
  if (G.phoneSheet) G.phoneSheet(p, close);
  p.onclick = e => { const b = e.target.closest('[data-board]'); if (!b) return; G.S && G.S.play && G.S.play('click'); close();
    if (b.dataset.board !== RK.board) { RK.board = b.dataset.board; RK.menu = false; reloadBoard(host); } };
}
async function reloadBoard(host) {
  const selection=RK.board+RK.period;RK.data = null; draw(host);
  const bd = await call(`/xp/board?board=${RK.board}&period=${RK.period}`);
  if(selection!==RK.board+RK.period)return;
  RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true }; if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  if (RK.board === 'total' && RK.period === 'week') RK.top = RK.data; draw(host);
}
// a board's rows: the top N, then a gap and your own row when you're further down
// the whole top 50 the server sends, web and phones (a player's ask on Discord, 2026-12-11: the ranking only showed the top 10)
function rowsH(D, n, nogap) {
  if (!D) return '<div class="xv-mute">Loading…</div>';
  if (D.err) return '<div class="xv-mute">Couldn\'t load the leaderboard. Check your connection.</div>';
  if (!D.rows.length) return '<div class="xv-mute">No one on this board yet. Win a duel to be first.</div>';
  const top = D.rows.slice(0, n), mine = D.me && D.me.place && !top.some(r => r.me) ? D.me : null;
  return top.map(r => rowH(r, r.me)).join('') + (mine ? `${nogap ? '' : '<div class="xv-gap">· · ·</div>'}${rowH(mine, 1)}` : '');
}
/* a redraw on the same screen (a tab, This week / All time, a board chip, dark mode) keeps the scroll spot; a new screen starts at the top
   (Zack, 2026-12-08: "clicking between challenges next badges recent xp kicks back to the top of the screen, needs to stay in same spot") */
let lastView = null, lastPane = 'lb';
const wiredRanks=new WeakSet();
function draw(host) {
  const focused=host.querySelector('.rankSelect:focus')?.dataset.filterKey;
  dismissRanks();
  if(!wiredRanks.has(host)){
    wiredRanks.add(host);
    bindRanks(host,(key,value)=>{
      G.S?.play?.('click');
      if(key==='period'||key==='board'){
        RK[key]=value;RK.menu=false;reloadBoard(host)
      }else if(key==='lv'||key==='sort')metaChange({dataset:{mr:key},value});
      else metaClick({dataset:{mr:key,v:value}})
    })
  }
  const SC = '.xv-body,[data-hscroll],.mr-rows,.mr-plist', same = host && lastView === RK.view && lastPane === RK.pane, keep = same ? [...host.querySelectorAll(SC)].map(e => [e.scrollTop, e.scrollLeft]) : null;
  const was = lastView; draw0(host); if(focused)host.querySelector('[data-filter-key="'+focused+'"]')?.focus({preventScroll:true}); lastView = RK.view; lastPane = RK.pane;
  /* moving between Ranks, Leaderboard and Badges slides the new page in (Zack, 2026-12-08: "transitions between ranks screens to leaderboard needs
     to be smooth not snappy", an app-wide rule): forward from the right, Back from the left */
  if (host && was && was !== RK.view && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const dir = RK.view === 'ranks' ? 'xv-inl' : 'xv-inr'; host.querySelectorAll(':scope > .xv-phd, :scope > .xv-body').forEach(e => { e.classList.remove('xv-inl', 'xv-inr'); void e.offsetWidth; e.classList.add(dir); }); }
  if (keep && host) host.querySelectorAll(SC).forEach((e, i) => { if (keep[i]) { e.scrollTop = keep[i][0]; e.scrollLeft = keep[i][1]; } });
}
const phdR = (t, back) => `<div class="xv-phd tbHold">${self.lrBar({ title: t, back: `data-xv="${back}"` })}</div>`;
function draw0(host) {
  const signed = signedIn(), M = G.MOBILE, L = loadL(), sec = document.querySelector('#s-ranks');
  const total = RK.me ? RK.me.total : signed ? (srvNow() || 0) : (L.total || 0), lv = xpLevel(total);
  const week = RK.me ? RK.me.week : L.list.filter(x => chiDay(x.at, true) === chiDay(Date.now(), true)).reduce((a, x) => a + x.xp, 0);
  const owned = new Set(RK.me ? RK.me.badges.map(b => b.badge) : []); owned.add('rookie'); if (tutGot()) owned.add('tutorial'); const pfp = myPfp() || (RK.me && RK.me.pfp);
  const nb = owned.size;
  const menu = RK.menu ? `<div class="xv-menu" style="${M ? 'left:16px;right:16px;top:100px' : (swOn() ? 'left:300px;width:280px;top:112px' : 'left:24px;width:320px;top:104px')}">${smenu().map(m => !m ? '<hr>' : typeof m === 'string' ? `<div class="xv-gh">${m}</div>`
    : msoon(m) ? `<div class="xv-mi xv-soon">${m[1]}<small>Soon</small></div>`
    : `<button class="xv-mi${m[0] === RK.board ? ' xv-on' : ''}" style="display:flex;width:100%" data-board="${m[0]}">${m[1]}<small>${signed && RK.places[m[0] + RK.period] ? 'You #' + plc(RK.places[m[0] + RK.period]) : signed && (m[0] + RK.period) in RK.places ? 'Not ranked' : ''}</small></button>`).join('')}</div>` : '';
  const tabs=filterKey('period','Time range',RK.period,[['week','This week'],['all','All time']]);
  const boardKey=filterKey('board','Leaderboard',RK.board,smenu().filter(Array.isArray).map(m=>[m[0],m[1],msoon(m)]));
  const blurb = BDESC[RK.board] || `XP earned in ${bname(RK.board)}`;
  const guestLine = !signed ? `<div class="xv-mute" style="padding:8px 10px">Only signed-in players earn XP. <button class="xv-lnk" data-xv="signup">Create a profile</button></div>` : '';
  sec && sec.classList.add('xvon');
  host.className = 'xv xv-scr' + (M ? ' xv-m' : '');
  host.classList.toggle('mr-host', RK.pane === 'decks');
  if (RK.pane === 'decks') {   // the meta report (Zack picked option A, 2026-12-09): the switch on top, then the report
    host.innerHTML = M ? `${phdR('Ranks', 'home')}<div class="mr-pwrap">${metaSwitch('decks', 1)}${metaHTML(1)}</div>` : metaSwitch('decks') + metaHTML(0);
    host.onchange = e => { const t = e.target.closest('select'); if (t && metaChange(t)) { G.S.play && G.S.play('click'); } };
    host.onclick = e => { const b = e.target.closest('button,[data-mr="pick"]'); if (!b) return;
      if (b.dataset.rksw) { G.S.play && G.S.play('click'); if (b.dataset.rksw !== RK.pane) { RK.pane = b.dataset.rksw; draw(host); } return; }
      if (b.dataset.xv === 'home') { G.S.play && G.S.play('click'); return G.show('title'); }
      if (b.dataset.xv === 'dark') { const on = !document.documentElement.classList.contains('skdark'); document.documentElement.classList.toggle('skdark', on); try { localStorage.setItem('lrplay:dark', on ? '1' : '0'); } catch (e) {} return draw(host); }
      if (b.dataset.mr) { G.S.play && G.S.play('click'); metaClick(b); } };
    return;
  }
  host.onchange = null;
  /* phones (Zack, 2026-12-08: picked Ranks A + Leaderboard 1, play/mockups/ranks3/): Ranks and the full-page Leaderboard both have Back and the
     dark mode key in the top bar; Ranks shows a Leaderboard row that opens the page */
  const DKon = document.documentElement.classList.contains('skdark');
  const phd = (t, back) => `<div class="xv-phd tbHold">${self.lrBar({ title: t, back: `data-xv="${back}"` })}</div>`;
  if (M && RK.view === 'badges') {
    host.innerHTML = `${phd('Badges', 'back')}<div class="xv-body">${streakSection()}
      <div class="xv-pn" style="overflow:auto"><div class="xv-pb"><div class="xv-cap" style="margin-bottom:14px">Badges · ${nb} of ${BIDS.length}</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px">${BORD(owned).map(id => badgeK(id, 0, 0, `<span style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">${badge(id, 56, !owned.has(id))}<span style="font-size:12px;font-weight:700;${owned.has(id) ? '' : 'color:#a8957a'}">${esc(BNAME[id])}</span><span style="font-size:11px;color:#7a6250;line-height:1.3">${BADGEV[id][2]}</span></span>`)).join('')}</div></div></div></div>`;
  } else if (M && RK.view === 'board') {
    const D = RK.data, chips = MENU.filter(m => m && typeof m !== 'string' && !msoon(m));
    const rows = D && !D.err && D.rows.length ? D.rows : null, top3 = rows ? rows.slice(0, 3) : [], mine = D && D.me && D.me.place ? D.me : null;
    const pc = (r, i) => !r ? '<div class="xv-pc"></div>' : `<div class="xv-pc"${(r.username || (r.me && G.userName && G.userName())) ? ` data-pn="${esc(r.username || G.userName())}" role="button" tabindex="0" style="cursor:pointer"` : ''}>${frame(xpRank(r.level), i === 0 ? 62 : 50, r.pfp || (r.me ? myPfp() : null), 0)}<span class="xv-pn2">${esc(r.me ? 'You' : r.username)}</span><span class="xv-mono" style="font-size:12px">${num(r.xp)}</span><div class="xv-st xv-st${i + 1}">${i + 1}</div></div>`;
    const pod = rows ? `<div class="xv-pod">${pc(top3[1], 1)}${pc(top3[0], 0)}${pc(top3[2], 2)}</div>` : '';
    const list = rows ? (rows.length > 3 ? `<div class="xv-lbl2">${rows.slice(3, 50).map(r => rowH(r, r.me)).join('')}</div>` : '') : `<div style="padding:8px 4px">${rowsH(D, 50)}</div>`;
    host.innerHTML = `${phd('Leaderboard', 'back')}<div class="xv-body xv-lbpage">
      ${swOn() ? `<div style="margin-bottom:10px">${swH()}</div>` : ''}<div class="xv-lbrow rankFilters">${boardKey}${tabs}</div>
      <div class="xv-pn"><div class="xv-pb" style="padding:6px 10px 0">${pod}</div>${list}${guestLine}${RK.period === 'week' || cnt(D) ? `<div class="xv-mono" style="font-size:11px;color:#7a6250;padding:8px 14px 12px">${[cnt(D) && cnt(D) + ' ranked', RK.period === 'week' && 'Resets Monday.'].filter(Boolean).join(' · ')}</div>` : ''}</div>
      ${mine ? `<div class="xv-pin xv-pn"><div style="padding:4px 8px">${rowH(mine, 1)}</div>${cnt(D) ? `<div class="xv-mono" style="font-size:11px;color:#7a6250;padding:0 16px 8px">#${plc(mine.place)} of ${cnt(D)} players</div>` : ''}</div>` : ''}</div>`;
  } else if (M) {
    const T3 = RK.top && !RK.top.err ? RK.top.rows.slice(0, 3) : [], wme = RK.top && RK.top.me && RK.top.me.place ? RK.top.me : null;
    const lbRow = `<div class="xv-pn"><button class="xv-go" data-xv="board"><span class="xv-gi xv-gtro"><svg viewBox="0 0 24 24"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></span><span style="flex:1;min-width:0"><b style="display:block;font-size:18px">Leaderboard</b><span class="xv-mono" style="font-size:12px;color:#7a6250">${wme ? `<span style="white-space:nowrap">You're #${wme.place}${cnt(RK.top) ? ' of ' + cnt(RK.top) : ''}</span> <span style="white-space:nowrap">this week ·</span> <span style="white-space:nowrap">${num(wme.xp)} XP</span>` : signed ? 'This week · not ranked yet' : 'See who\'s on top this week'}</span></span><span style="display:flex">${T3.map((r, i) => `<span style="margin-left:${i ? -12 : 0}px">${frame(xpRank(r.level), 30, r.pfp || (r.me ? myPfp() : null), 0)}</span>`).join('')}</span><svg class="xv-cv" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button></div>`;
    const shown6 = [...BIDS.filter(id => owned.has(id)).slice(0, 5), ...BIDS.filter(id => !owned.has(id))].slice(0, 6);
    host.innerHTML = `${phd('Ranks', 'home')}<div class="xv-body">
      ${metaSwitch('lb', 1)}
      ${rankCard(80, lv, total, week, nb, pfp)}
      ${lbRow}
      <div class="xv-pn"><div class="xv-pb" style="padding:12px 14px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span class="xv-cap">Badges · ${nb} of ${BIDS.length}</span><button class="xv-lnk" data-xv="badges">See all</button></div>
      <div style="display:flex;gap:8px">${shown6.map(id => badgeK(id, 48, !owned.has(id))).join('')}</div></div></div>
      <div class="xv-pn"><div class="xv-pb" style="padding:12px 14px">${tabPanel(owned, lv)}</div></div></div>`;
  } else {
    host.innerHTML = `${metaSwitch('lb')}
      <div style="position:absolute;left:40px;top:var(--rkTop,120px);width:620px;bottom:40px;display:flex;flex-direction:column;gap:20px">
        ${rankCard(110, lv, total, week, nb, pfp)}
        <div class="xv-pn" style="flex:none"><div class="xv-pb"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><span class="xv-cap">Badges · ${nb} of ${BIDS.length}</span></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:12px 6px">${BORD(owned).slice(0, 14).map(id => badgeK(id, 0, 0, `<span style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">${badge(id, 50, !owned.has(id))}<span style="font-size:12px;font-weight:700;${owned.has(id) ? '' : 'color:#a8957a'}">${esc(BNAME[id])}</span></span>`)).join('')}</div>
          <button class="xv-k" data-xv="rewards" type="button" style="width:100%;margin-top:16px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer">See all ${BIDS.length} badges${signed ? ' and titles' : ''}<svg viewBox="0 0 24 24" width="16" height="16"><use href="#i-next"/></svg></button></div></div>
        <div class="xv-pn" style="flex:1;min-height:0;display:flex;flex-direction:column"><div class="xv-pb" style="flex:1;min-height:0;overflow:auto">${tabPanel(owned, lv)}</div></div>
      </div>
      <div style="position:absolute;left:690px;right:40px;top:var(--rkTop,120px);bottom:40px" class="xv-pn"><div class="xv-pb" style="padding:18px 24px;position:relative;height:calc(100% - 9px);display:flex;flex-direction:column">
        <div style="display:flex;gap:16px;align-items:flex-end">${swOn()?`<div style="width:260px"><div class="xv-lbl">LEADERBOARD</div>${swH()}</div>`:''}<div style="width:280px"><div class="xv-lbl">${isOnB(RK.board)?'FORMAT':'BOARD'}</div>${boardKey}</div><div style="width:230px"><div class="xv-lbl">TIME RANGE</div>${tabs}</div><div class="xv-mono" style="font-size:12px;color:#7a6250;margin-left:auto;padding-bottom:12px">${blurb.replace('XP together', 'XP together')} · resets Monday</div></div>
        <div style="margin-top:16px;flex:1;overflow:auto">${rowsH(RK.data, 50)}${guestLine}</div>${signed ? spotH() : ''}${menu}
      </div></div>`;
  }
  host.onclick = async e => {
    const b = e.target.closest('button'); if (!b) { if (RK.menu) { RK.menu = false; draw(host); } return; }
    if (b.dataset.bd) { RK.menu = false; return badgeInfo(b.dataset.bd); }
    if (b.dataset.rksw) { G.S.play && G.S.play('click'); if (b.dataset.rksw !== RK.pane) { RK.pane = b.dataset.rksw; RK.menu = false; if (RK.pane === 'decks') metaOpen(() => { if (RK.pane === 'decks') draw(host); }); draw(host); } return; }
    G.S.play && G.S.play('click');
    const x = b.dataset.xv;
    if (x === 'menu') { RK.menu = !RK.menu; return draw(host); }
    if (x === 'bpick') return boardSheet(host);
    if (x === 'board' || x === 'badges' || x === 'back') { const top = () => { host.scrollTop = 0; host.querySelectorAll('.xv-body').forEach(b => b.scrollTop = 0); const sc = host.closest('.screen'); if (sc) sc.scrollTop = 0; }; setTimeout(top, 0); }   // a new view starts at its top, so its Back key is on screen (phone-check, 2026-12-08)
    if (x === 'board' || x === 'badges') { RK.view = x; RK.menu = false; if (x === 'board' && !RK.data) return reloadBoard(host); return draw(host); }
    if (x === 'back') { RK.view = 'ranks'; RK.menu = false; return draw(host); }   // See all badges and Leaderboards on phones had no way back (Zack, 2026-12-08)
    if (x === 'home') return G.show('title');
    if (x === 'rewards') return G.profileTab ? G.profileTab('rewards', 'ranks') : G.show('profile');   // the Ranks badges panel cut off on short windows with no way to see them all (Zack, 2026-12-09): opens Profile > Rewards, badges and titles together
    if (x === 'dark') { const on = !document.documentElement.classList.contains('skdark'); document.documentElement.classList.toggle('skdark', on); try { localStorage.setItem('lrplay:dark', on ? '1' : '0'); } catch (e) {} return draw(host); }
    if (b.dataset.tab) { RK.tab = b.dataset.tab; if (RK.tab === 'lb' && !RK.data) return reloadBoard(host); return draw(host); }
    if (x === 'howxp') return howXp();
    if (x === 'allbadges') { RK.tab = 'nb'; return draw(host); }
    if (x === 'stats') return G.show('stats');
    if (x === 'settings') return G.show('settings');
    if (x === 'signup') return G.signUp && G.signUp();
    if (b.dataset.board) { RK.menu = false; if (b.dataset.board !== RK.board) { RK.board = b.dataset.board; return reloadBoard(host); } return draw(host); }
    if (b.dataset.side) { const on = b.dataset.side === 'online'; if (on !== isOnB(RK.board)) { G.S && G.S.play && G.S.play('click'); if (on) { RK.tboard = RK.board; RK.board = RK.oboard || 'online'; } else { RK.oboard = RK.board; RK.board = RK.tboard || 'total'; } RK.menu = false; return reloadBoard(host); } return; }
    if (b.dataset.period && b.dataset.period !== RK.period) { RK.period = b.dataset.period; return reloadBoard(host); }
  };
}

/* ---------- under Badges: Challenges | Next badges | Recent XP; under the leaderboard: Your spot (Zack, 2026-12-07: "i love all of these, how can we get them all built in?"; mock-up play/mockups/xp2/ranks-spot/E-all-in.jpg) ---------- */
const LVNAME = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', tournament: 'Tournament' };
const FMTNAME = { goat: 'Goat', edison: 'Edison', pc: 'Perfect Circle' };
const pbar = p => `<div class="xv-bar" style="margin:5px 0 0;height:7px"><i style="width:${Math.max(0, Math.min(100, Math.round(p)))}%"></i></div>`;
const hoursTo = t => { const h = Math.max(1, Math.round((t - Date.now()) / 3600000)); return h >= 48 ? `${Math.round(h / 24)} days` : `${h} h`; };
// how far along a badge is: [label like "Lv 23 / 50" or "6 / 30", percent] (the Rewards tab, Next badges and the badge dialog)
function bProg(id, lv) {
  const me = RK.me || {}, bs = me.bs || {}, fw = bs.fw || {}, lg = me.login || loginLocal(), sp = me.spots || {}, f = (a, n) => [`${num(Math.min(a, n))} / ${num(n)}`, Math.min(100, a / n * 100)];
  const lvN = /^lv(\d+)$/.exec(id); if (lvN) return [`Lv ${lv.level} / ${lvN[1]}`, Math.min(100, lv.level / +lvN[1] * 100)];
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
  return BIDS.filter(id => !owned.has(id)).map(id => { const [t, p] = bProg(id, lv), m = /^(?:Lv )?([\d,]+) \/ ([\d,]+)/.exec(t), n = v => +v.replace(/,/g, ''); return [id, t, p, m ? `${num(n(m[2]) - n(m[1]))} to go` : '']; }).filter(x => x[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 3);
}
const chRow = c => `<div style="padding:6px 0;border-top:1px solid #e2d6c2"><div style="display:flex;justify-content:space-between;gap:10px"><b style="font-size:14px">${esc(c.t)}</b><span class="xv-mono" style="font-size:12px;color:#b83a06;white-space:nowrap">+${c.xp} XP</span></div><div class="xv-mono" style="font-size:11px;color:#7a6250">${c.have >= c.need ? 'Done' : `${c.have} of ${c.need}`}</div>${pbar(c.have / c.need * 100)}</div>`;
// earned badges first, then the rest, each in its usual order (Zack, Dec 7: "completed badges should show completed first")
const BORD = owned => [...BIDS.filter(id => owned.has(id)), ...BIDS.filter(id => !owned.has(id))];
function tabPanel(owned, lv, lb) {
  const me = RK.me, ch = me && me.challenges, T = [lb && ['lb', 'Leaderboard'], (ch || !signedIn()) && ['ch', 'Challenges'], ['nb', 'Next badges'], ['rx', 'Recent XP']].filter(Boolean);
  if (!RK.tab || !T.some(t => t[0] === RK.tab)) RK.tab = T[0][0];
  const tabs = lb ? `<div class="xv-tabs4" style="display:grid;grid-template-columns:repeat(${T.length},minmax(0,1fr));gap:6px;margin-bottom:12px">${T.map(([k, n]) => `<button class="xv-k ${k === RK.tab ? 'xv-o' : 'xv-d'}" data-tab="${k}" style="height:36px;padding:0 2px;font-size:12px;min-width:0;white-space:nowrap">${n}</button>`).join('')}</div>`
    : `<div style="display:flex;gap:6px;margin-bottom:10px">${T.map(([k, n]) => `<button class="xv-k ${k === RK.tab ? 'xv-o' : 'xv-d'}" data-tab="${k}" style="height:32px;padding:0 14px;font-size:13px">${n}</button>`).join('')}</div>`;
  if (RK.tab === 'lb') return tabs + lb;
  /* signed out: Challenges still shows, with a prompt to sign in (Zack, 2026-12-08: "challenges should still show for non-signed in users with a prompt saying to sign in to view") */
  /* every tab gets the same sign-in layout when signed out (Zack, 2026-12-08: "need the same sign in layout on next badges and recent xp as we do on challenges with orange sign in button") */
  if (!me && !signedIn()) { const SG = { ch: ["TODAY'S CHALLENGES", 'Sign in to view your daily and weekly challenges and earn bonus XP.'], nb: ['NEXT BADGES', 'Sign in to see which badges you are closest to and track your progress.'], rx: ['RECENT XP', 'Sign in to see the XP from your recent duels.'] }[RK.tab] || ['', ''];
    return tabs + `<div style="padding:4px 0 2px"><div class="xv-lbl">${SG[0]}</div><div class="xv-mute" style="padding:6px 0 10px">${SG[1]}</div><button class="xv-k xv-o" data-xv="signup" style="height:38px;padding:0 16px;font-size:14px">Sign in</button></div>`; }
  if (!me) return tabs + `<div class="xv-mute" style="padding:6px 0">${signedIn() ? 'Loading…' : 'Sign in to track challenges, badges and your XP.'}</div>`;
  const P = {};
  if (ch) P.ch = `<div class="xv-lbl" style="display:flex;justify-content:space-between">TODAY<span>NEW IN ${hoursTo(ch.dayEnds).toUpperCase()}</span></div>${(ch.day || []).map(chRow).join('')}`
    + (ch.week ? `<div class="xv-lbl" style="display:flex;justify-content:space-between;margin-top:10px">THIS WEEK<span>ENDS MONDAY</span></div>${chRow(ch.week)}` : '');
  { const L = nextBadges(owned, lv); P.nb = (L.length ? L.map(([id, prog, p, left]) => `<div style="display:flex;gap:14px;align-items:center;padding:7px 0;border-top:1px solid #e2d6c2">${badgeK(id, 44, 1)}<div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between"><b style="font-size:15px">${esc(BNAME[id])}</b><span class="xv-mono" style="font-size:12px;color:#b83a06">${left}</span></div><div class="xv-mono" style="font-size:11px;color:#7a6250">${esc(prog)}</div>${pbar(p)}</div></div>`).join('') : '<div class="xv-mute" style="padding:6px 0">Every badge with a count is yours. The rest come from special wins.</div>'); }
  const R = (me.recent || []).slice(0, 4);
  P.rx = (R.length ? R.map(r => { const w = r.result === 'win', bon = (r.lines || []).filter(l => !['W', 'L', 'WL'].includes(l.k)).map(l => l.label.replace(/ by your turn 5| from 1000 LP or less/, '')).join(' · ');
    return `<div style="display:flex;gap:12px;align-items:center;padding:7px 0;border-top:1px solid #e2d6c2"><span class="xv-mono" style="width:26px;height:26px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;color:#fff;background:${w ? '#2f8f5b' : '#9a3a2a'}">${w ? 'W' : 'L'}</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${w ? 'Win' : 'Loss'} vs ${LVNAME[r.level] || 'Computer'} <span style="font-weight:400;color:#7a6250;font-size:13px">· ${esc([FMTNAME[r.fmt] || r.fmt, ...(r.modes || []).filter(m => m && m !== 'standard').map(m => m[0].toUpperCase() + m.slice(1))].filter(Boolean).join(' · '))}</span></div>${bon ? `<div class="xv-mono" style="font-size:11px;color:#b83a06">${esc(bon)}</div>` : ''}</div><b class="xv-mono" style="font-size:15px;color:#b83a06">+${r.xp}</b></div>`; }).join('') : '<div class="xv-mute" style="padding:6px 0">Finish a duel to see the XP it earned here.</div>');
  // every tab is the same height as the tallest one (Challenges), so the panel never resizes on a toggle (Zack, Dec 7)
  return tabs + `<div style="display:grid">${T.map(([k]) => `<div style="grid-area:1/1;${k === RK.tab ? '' : 'visibility:hidden'}">${P[k]}</div>`).join('')}</div>`;
}
// "of 340 players": how many are ranked on a board (a player's ask, 2026-12-09); the server sends count, a number or "1,000+"; older answers have none
const plc = v => typeof v === 'number' ? num(v) : esc(v);   // exact places with commas (#1,234), older answers may say "500+"
const cnt = D => D && !D.err && D.count ? (typeof D.count === 'number' ? num(D.count) : esc(D.count)) : '';
function spotH() {
  const D = RK.data, me = D && D.me; if (!D || D.err) return '';
  const S = (RK.me && RK.me.spots) || {}, st = [['UP THIS WEEK', S.up != null ? (S.up > 0 ? `+${S.up} spots` : S.up < 0 ? `${S.up} spots` : 'Same') : null], ['BEST EVER', S.best && '#' + S.best], ['GOAT', S.goat && '#' + S.goat], ['PERFECT CIRCLE', S.pc && '#' + S.pc], ['EDISON', S.edison && '#' + S.edison]].filter(x => x[1]);
  let line, p = 0;
  if (!me || !me.place) line = 'Win a duel to get on this board.';
  else if (me.place === 1) { line = `You're <b>#1</b> on this board.`; p = 100; }
  else { const above = D.rows.filter(r => r.place < me.place).pop(); if (above) { line = `<b>${num(above.xp - me.xp + 1)} XP</b> to pass <b>${esc(above.username)}</b> for #${above.place}`; p = me.xp / above.xp * 100; } }
  return `<div style="border-top:2px solid #e2d6c2;padding-top:14px;margin-top:10px;display:flex;align-items:center;gap:22px"><div class="xv-mono" style="font-size:40px;font-weight:700;line-height:1;color:#b83a06">${me && me.place ? '#' + plc(me.place) : '—'}${me && me.place && cnt(D) ? `<div style="font-size:12px;font-weight:400;line-height:1.2;color:#7a6250;margin-top:6px;white-space:nowrap">of ${cnt(D)} players</div>` : ''}</div><div style="flex:1"><div style="font-size:15px">${line || ''}</div>${me && me.place ? pbar(p) : ''}</div>${st.map(([a, b]) => `<div><div class="xv-lbl">${a}</div><b class="xv-mono" style="font-size:15px">${b}</b></div>`).join('')}</div>`;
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
  if (k === 'ranks' || k === 'board' || k === 'badges') { Object.assign(RK, { view: k, menu: k === 'board', ...data }); const sv = G.signedIn; G.signedIn = () => !data.guest; draw(document.querySelector('#rkBody')); G.signedIn = sv; return; }
  if (k === 'welcome') return xpWelcome(data);
  if (k === 'result' || k === 'guest') { const L = loadL(); if (k === 'guest') { L.total = data.held; saveL(L); } const sv = G.signedIn; G.signedIn = () => k === 'result'; paint(null, data.d, data.r, data.before, ''); G.signedIn = sv; }
}

// the profile key at the top right shows your rank frame and level (Zack, 2026-12-07: "the profile icon in the top right should show the border and level")
function decoAcct() {
  if (!signedIn()) return; const t = srvNow(); if (t == null) return; const lv = xpLevel(t);
  for (const b of document.querySelectorAll('.acctk.in')) { const a = b.querySelector('.abadge'), n = b.querySelector('.anm'); if (!a || !n) continue;
    a.classList.add('xvring'); a.style.setProperty('--rc', (RANKV[lv.rank] || RANKV['Player 1'])[2]);   // the same round picture, ringed in the rank's color (Zack, Dec 7: "not a square... a ring around the prof pic")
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
// Profile's level strip (Zack, 2026-12-08: "add the level ui on the account screen"): rank, level, the bar to the next level; tap opens Ranks
// the web Profile's player card (play/mockups/profile-titles ?s=rewardsweb&o=4): rank frame 92, name, title, "Lv N · Rank"
function pfWho(name, pk) {
  const t = signedIn() ? srvNow() : null, lv = t == null ? null : xpLevel(t), pfp = myPfp() || (RK.me && RK.me.pfp);
  return `<div style="display:flex;gap:16px;align-items:center"><button class="pfwfr" data-a="pfp" type="button" aria-label="Change profile picture">${frame(lv ? lv.rank : 'Player 1', 92, pfp)}</button><div style="min-width:0"><div class="pfwnm" style="font-size:26px;font-weight:700;color:#2a1c12;line-height:1.1">${esc(name)}</div>${signedIn() ? ttl(myTitle(), 18) : ''}<div class="xv-mono${!lv && !signedIn() && pk ? ' savecta pfcta' : ''}"${!lv && !signedIn() && pk ? ' role="button" tabindex="0"' : ''} style="font-size:12px;color:#7a6250;margin-top:4px">${lv ? `Lv ${lv.level} · ${esc(lv.rank)}` : esc(pk || '')}</div></div></div>`;
}
// the phone Profile's player card (play/mockups/profile-titles ?s=rewards&o=4, .pc): rank frame 72, name, title, "Lv N · Rank", the edit key
function pfCard(name) {
  const t = srvNow(), lv = t == null ? null : xpLevel(t), pfp = myPfp() || (RK.me && RK.me.pfp);
  return `<div class="xv pfxc"><div class="pfpc"><div class="pfin"><button class="pfwfr" data-a="pfp" type="button" aria-label="Change profile picture">${frame(lv ? lv.rank : 'Player 1', 72, pfp)}</button><div style="min-width:0;flex:1"><div class="pfnm" style="font-size:22px">${esc(name)}</div><div class="pttl ttd" style="display:block;margin-top:2px">${ttl(myTitle(), 17)}</div><div class="pfsub">${lv ? `Lv ${lv.level} · ${esc(lv.rank)}` : ''}</div></div><button class="pfed" data-a="rename" type="button" aria-label="Change username"><svg viewBox="0 0 24 24"><path d="M21.17 6.81a2.83 2.83 0 0 0-4-4L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/></svg></button></div><button class="pfpck" data-a="pcard" type="button"><svg viewBox="0 0 24 24"><path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/></svg>Your player card<svg class="pfpch" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div></div>`;
}
function xpStrip() {
  if (!signedIn()) return ''; const t = srvNow();
  if (t == null) return '<div class="pxp pxp-wait" data-xvstrip></div>';
  const lv = xpLevel(t), next = RANKS.find(([, from]) => from > lv.level), c = (RANKV[lv.rank] || RANKV['Player 1'])[2];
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
  G = g;
  // the format whose leaderboard is on screen ('' on Total, Online and the modes): a player card opened from it shows that format (js/player.js)
  G.boardFmt = () => G.MOBILE && RK.view === 'ranks' ? '' : (/^(?:online_)?(goat|pc|edison)$/.exec(RK.board) || ['', ''])[1];
  metaInit(g);
  addEventListener('lr:show', e => { if (e.detail === 'ranks') { RK.menu = false; RK.view = 'ranks'; if (RK.pane === 'decks') metaOpen(() => { if (RK.pane === 'decks') draw(document.querySelector('#rkBody')); }); renderRanks(); } });
  setTimeout(() => joinGuest(), 4000);
  // the phone home's top bar (game-design, 2026-12-10; play/mockups/topnav option C): name, level, XP into the level, picture
  self.lrMe = () => { const sg = signedIn(), L = loadL(), total = RK.me ? RK.me.total : sg ? (srvNow() || 0) : (L.total || 0), lv = xpLevel(total), p = myPfp();
    return { s: sg, name: sg && G.userName ? G.userName() : '', level: lv.level, into: lv.into, need: lv.need, pic: p && G.pfp ? G.pfp.style(p) : '' }; };
  G.badgeIcon = id => (BHOW[id] || [''])[0]; G.badgeHow = id => (BHOW[id] || ['', ''])[1]; G.titleSet = t => { if (RK.me) RK.me.title = t; titleKeep(t); };   // js/player.js
  // the Collection shelf (1.95; js/collection.js): what you hold, read-only. badges: [id, at] earned, newest first; left: the rest, closest first
  G.collInfo = () => { const D = rwData(), got = [...D.got.entries()].sort((a, b) => (Date.parse(b[1] || 0) || 0) - (Date.parse(a[1] || 0) || 0));
    const left = BIDS.filter(id => !D.got.has(id)).sort((a, b) => (D.pr[b] || [0, 0])[1] - (D.pr[a] || [0, 0])[1]);
    return { got, left, all: BIDS.length, name: id => BNAME[id], rar: BRAR, rname: r => RNAME[r], how: id => (BADGEV[id] || [])[2] || '', icon: id => ico((BADGEV[id] || [])[0]), color: id => (BADGEV[id] || [])[1], loaded: !signedIn() || !!RK.me }; };
  G.badgeInfo = badgeInfo;
  // Collection > Titles and Badges pages (1.95): the title in use, progress text, and setting it (same call as Change title)
  G.titleId = () => myTitle(); G.badgeProg = id => { const D = rwData(); return D.got.has(id) ? '' : ((D.pr[id] || [''])[0] || ''); }; G.badgePct = id => (rwData().pr[id] || [0, 0])[1] || 0;
  G.titlePick = async id => { if (!signedIn() || id === myTitle()) return true; const was = myTitle(); if (RK.me) RK.me.title = id; titleKeep(id);
    const r = await call('/me/title', { title: id }); if (!r || r.status !== 200) { if (RK.me) RK.me.title = was; titleKeep(was); G.toast && G.toast("Couldn't save your title. Try again."); return false; } return true; };
  G.titleLine = titleLine; G.pfWho = pfWho; G.pfCard = pfCard; G.rewardsHTML = rewardsHTML; G.rewardsClick = rewardsClick;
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
  G.userTitle = () => signedIn() ? (BNAME[myTitle()] || 'Rookie') : ''; G.userTc = () => signedIn() ? BRAR(myTitle()) : '';
  G.userPfp = () => myPfp() || (RK.me && RK.me.pfp) || null;
  G.xpStrip = xpStrip; addEventListener('lr:acct', () => {
    if(rewardsOwner!==myUid()){rewardsOwner=myUid(); RK.me=null; MEMO.clear()}
    rwFail=0; acctAsked=0; acctTry=0; acctLevel();
  }); setTimeout(acctLevel, 1500);
  addEventListener('lr:acct', () => xpWelcome()); setTimeout(xpWelcome, 2500);
}
