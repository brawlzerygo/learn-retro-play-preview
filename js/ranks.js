/* XP and the Ranks tab (1.90; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md, mock-ups play/mockups/xp/).
   Signed in: the accounts Worker counts each duel's XP from the saved duel (POST /xp/claim) and keeps the boards; the game only shows it.
   v2 for 1.92 (spec at the top of play/XP_PLAN.md): only signed-in players earn XP. A guest's duels show the XP they would have earned
   (same rules, js/xp.js) and are held in this browser (lrplay:xp, held: duel ids and their one-time keys); making a profile here moves the
   held duels over (POST /xp/claim-guest, once per profile on this browser). The look of all this waits for game-design's mock-up. */
import { xpFor, xpLevel, xpRank, xpStars, RANKS, XPR, XP_MULT, BADGES } from './xp.js?v=758';
import { GI } from './xpicons.js?v=758';

let G = null;
const LK = 'lrplay:xp';
// the rank frames keep their 1.90 styles (css/site.css .r-*) until the mock-up gives each new rank its own
const rkKey = r => ({ 'Player 1': 'common', 'Player 2': 'rare', 'Bonus Round': 'super', 'High Score': 'ultra', 'Boss Level': 'secret', 'Hall of Fame': 'legend' }[r] || 'common');
// the boards: Total (computer and online together), each format, each mode. Online, Perfect Circle and No banlist join when they ship.
const BOARDS = [['total', 'Total'], null, ['goat', 'Goat'], ['edison', 'Edison'], null, ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['rapid', 'Rapid Retro']];
const MODE_NAME = { goat: 'Goat', edison: 'Edison', pc: 'Perfect Circle', sealed: 'Sealed', draft: 'Draft', random: 'Jank', nobanlist: 'No banlist', rapid: 'Rapid' };
const duelName = x => [MODE_NAME[x.fmt] || MODE_NAME[x.mode] || '', ...(x.modes || []).map(k => MODE_NAME[k])].filter(Boolean).join(' · ');
const num = n => Number(n || 0).toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chiDay = (t, week) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date(t));
  const g = k => p.find(x => x.type === k).value, day = `${g('year')}-${g('month')}-${g('day')}`;
  if (!week) return day; const back = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')); const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); };

/* ---------- this browser's XP (guests; signed-in players also keep the last server total here, to draw the bar before the server answers) ---------- */
const loadL = () => { try { const o = JSON.parse(localStorage.getItem(LK)); if (o && Array.isArray(o.list)) return o; } catch (e) {} return { total: 0, list: [], held: [] }; };
const saveL = o => { try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) {} };
function localCtx(d) {
  const L = loadL(), today = chiDay(Date.now());
  const day = L.list.filter(x => chiDay(x.at) === today);
  let streak = 0; for (const x of L.list) { if (x.result !== 'win') break; streak++; }   // newest first
  return { firstDuel: !L.list.length && !(L.srv > 0), firstWinToday: d.result === 'win' && !day.some(x => x.result === 'win'), streak, beginnerToday: day.filter(x => x.level === 'beginner').length };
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

/* ---------- the accounts Worker ---------- */
// leaderboards and /xp/me are kept 3 minutes in this tab, so moving between boards and tabs reads nothing again on the server
// (Zack, 2026-12-07: "light on worker checks/rows/usage"); a new duel's XP clears them
const MEMO = new Map(), MEMO_MS = 180000;
const memoOk = p => /^\/xp\/(board\b|me$)/.test(p);
async function call(path, body, method) {
  const A = G && G.acct; if (!A) return null;
  const mk = !body && !method && memoOk(path) ? path + "|" + (A.uid ? A.uid() : "") : null, hit = mk && MEMO.get(mk);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.v;
  if (body || method) MEMO.clear();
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
  const r = await call('/xp/claim-guest', { pid: pidOf(), held }); if (r && r.status === 409) { try { localStorage.setItem(k, '1'); } catch (e) {} return; }   // not a new profile: held XP stays a guest's
  if (!r || r.status !== 200) return;
  try { localStorage.setItem(k, '1'); } catch (e) {}
  const L = loadL(); L.srv = r.total; L.held = []; L.total = 0; L.list = []; saveL(L);   // the held XP is on the profile now
  let pf = null; try { pf = JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) {}
  if (pf) call('/me/pfp', { pfp: String(pf) });
}

/* ---------- after a duel ---------- */
// d: the duel's facts (js/game.js xpFacts). Returns a handle the game gives the saved duel's id to (claim) once the save answers.
export function xpAfterDuel(d, host) {
  if (!host) return { claim() {} };
  const ctx = localCtx(d), est = xpFor(d, ctx), L = loadL(), signed = signedIn();
  const before = signed ? (L.srv || 0) : (L.total || 0);
  let at = 0; if (!signed) { localAdd(d, est); at = loadL().list[0].at; }
  paint(host, d, est, before, signed && est.xp ? 'counting' : '');
  return {
    async claim(duelId, xk) {
      // a guest: roll the held amount from the saved duel's id (what the server will count if a profile is made here) and keep the key
      if (!signed) { if (duelId) { const g = xpFor(d, ctx, +String(duelId).replace(/^D-/, '') - 1000); localHeld(duelId, xk, g.xp, at); paint(host, d, g, before, ''); } return; }
      if (!duelId) { paint(host, d, est, before, 'offline'); return; }
      const r = await call('/xp/claim', { duel: duelId, pid: pidOf(), xk });
      if (!r || r.status !== 200) { paint(host, d, est, before, 'offline'); return; }
      const c = (r.claimed || [])[0]; const L2 = loadL(); L2.srv = r.total; saveL(L2);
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
// each badge: icon, colour and the line under its name (ids in js/xp.js BADGES)
const BADGEV = { lv10: ['p2', '#5fc4b8', 'Reach level 10'], lv20: ['bonus', '#b28ae8', 'Reach level 20'], lv30: ['high', '#ffcf3f', 'Reach level 30'], lv40: ['boss', '#ff5a4a', 'Reach level 40'], lv50: ['hof', '#ff7a2a', 'Reach level 50'],
  first_win: ['first', '#ff7a2a', 'Win your first duel'], flawless: ['flawless', '#5fc4b8', 'Win without losing any LP'], comeback: ['comeback', '#ff5a4a', 'Win from 1000 LP or less'], special_win: ['special', '#ffcf3f', 'Win with Exodia, Destiny Board...'],
  streak5: ['streak', '#ff7a2a', 'Win 5 duels in a row'], giant_slayer: ['slayer', '#b28ae8', 'Beat the Tournament computer'], every_format: ['formats', '#5fc4b8', 'Win in every format'], duels100: ['hundred', '#d9cbb4', 'Finish 100 duels'] };
const BADGE_GOT = { lv10: 'Reached level 10', lv20: 'Reached level 20', lv30: 'Reached level 30', lv40: 'Reached level 40', lv50: 'Reached level 50', first_win: 'Won your first duel', flawless: 'Won without losing any LP', comeback: 'Won from 1000 LP or less',
  special_win: 'Won with a special win', streak5: 'Won 5 duels in a row', giant_slayer: 'Beat the Tournament computer', every_format: 'Won in every format', duels100: 'Finished 100 duels' };
const BIDS = Object.keys(BADGES);
const myPfp = () => { try { return JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) { return null; } };
// the profile picture in its rank frame (the mock-up's person outline when there's no picture)
function frame(rank, s, pfp, stars) {
  const v = RANKV[rank] || RANKV['Player 1'], st = pfp && G.pfp ? G.pfp.style(pfp) : '';
  return `<div class="xv-fr xv-${v[0]}" style="--s:${s}px"><div class="xv-ring"><i${st ? ` class="xv-pic" style="${st}"` : ''}></i></div><div class="xv-chip">${ico(v[1])}</div>${stars ? `<div class="xv-stars">${'★'.repeat(Math.min(stars, 9))}</div>` : ''}</div>`;
}
const badge = (id, w, off) => { const v = BADGEV[id]; return `<div class="xv-bd${off ? ' xv-off' : ''}" style="--c:${v[1]};--b:${w}px">${ico(v[0])}</div>`; };
// a badge you can tap (Zack, 2026-12-07: "if you click on a badge you should be able to see what it is and what it takes to get there")
const badgeK = (id, w, off, inner) => `<button class="xv-bk" data-bd="${id}" title="${esc(BADGEV[id][2])}">${inner || badge(id, w, off)}</button>`;
// the badge's details in the app's confirm dialog look (.pn.dlg.askd), one Got it key; spec notes/sessions/game-design/specs/ranks-fixes.md
function badgeInfo(id) {
  const L = loadL(), me = RK.me, got = me && me.badges.find(b => b.badge === id), total = me ? me.total : signedIn() ? (L.srv || 0) : (L.total || 0);
  let line;
  if (got) { const t = got.at ? new Date(got.at) : null; line = 'Earned' + (t && !isNaN(t) ? ' ' + t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''); }
  else {
    const lvN = /^lv(\d+)$/.exec(id), duels = me ? me.duels || 0 : L.list.length;
    let streak = me ? me.streak || 0 : 0; if (!me) for (const x of L.list) { if (x.result !== 'win') break; streak++; }
    const prog = lvN ? `Level ${xpLevel(total).level} of ${lvN[1]}` : id === 'duels100' ? `${num(Math.min(duels, 100))} of 100 duels` : id === 'streak5' ? `Win streak ${Math.min(streak, 5)} of 5` : '';
    line = 'Not earned yet' + (prog ? ' · ' + prog : '');
  }
  const stage = document.querySelector('#stage'); G.S.play && G.S.play('open');
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd xv-bdlg'; p.style.zIndex = 70;
  p.innerHTML = `<div class="xv" style="display:flex;justify-content:center;margin-bottom:12px">${badge(id, 64, !got)}</div><h3 class="askq">${esc(BADGES[id])}</h3><p class="askm">How to earn it: ${esc(BADGEV[id][2])}</p><p class="askm xv-bst${got ? ' xv-got' : ''}">${esc(line)}</p><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = done; p.onclick = e => { if (e.target.closest('[data-y]')) { G.S.play && G.S.play('back'); done(); } };
  stage.append(v, p);
}
const rowH = (r, me) => `<div class="xv-row${me ? ' xv-me' : ''}"><span class="xv-pl">${r.place || '—'}</span>${frame(xpRank(r.level), 36, r.pfp, 0)}<span class="xv-nm">${esc(me ? 'You' : r.username)}<small>Lv ${r.level} · ${xpRank(r.level)}</small></span><span class="xv-xp">${num(r.xp)}</span></div>`;
// the rank card: frame, rank, level, bar, then This week / Total / Badges
function rankCard(s, lv, total, week, nb, pfp) {
  const next = RANKS.find(([, from]) => from > lv.level), nx = next ? `Next rank: Lv ${next[1]}` : `Next star: Lv ${lv.level - lv.level % 10 + 10}`;
  return `<div class="xv-pn"><div class="xv-pb" style="display:flex;gap:16px;align-items:center">${frame(lv.rank, s, pfp, lv.stars)}<div style="flex:1;min-width:0"><div class="xv-cap">${lv.rank}</div><div style="font-size:28px;font-weight:700;line-height:1.1">Level ${lv.level}</div><div class="xv-bar" style="margin:10px 0 6px"><i style="width:${Math.round(lv.into / lv.need * 100)}%"></i></div><div class="xv-mono" style="font-size:11px;color:#7a6250;display:flex;justify-content:space-between;white-space:nowrap"><span>${num(lv.into)} / ${num(lv.need)} XP</span><span>${nx}</span></div></div></div><div style="display:flex;border-top:1px solid #e2d6c2">${[['This week', num(week) + ' XP'], ['Total', num(total) + ' XP'], ['Badges', `${nb} of ${BIDS.length}`]].map(([a, b]) => `<div style="flex:1;padding:9px 14px"><div class="xv-lbl">${a.toUpperCase()}</div><b class="xv-mono" style="font-size:15px">${b}</b></div>`).join('')}</div></div>`;
}

/* ---------- the results XP screen (phones full screen; computers the same column centred over the results screen) ---------- */
function resLayer() {
  const sec = document.querySelector('#s-results'); if (!sec) return null;
  let o = sec.querySelector('#xvRes');
  if (!o) { o = document.createElement('div'); o.id = 'xvRes'; o.className = 'xv xv-scr'; sec.appendChild(o);
    o.addEventListener('click', e => { const k = e.target.closest('[data-xv]'); if (!k) return; G.S.play && G.S.play('click');
      if (k.dataset.xv === 'review') o.hidden = true;
      else if (k.dataset.xv === 'again') { o.hidden = true; const a = document.querySelector('#resAgain'); if (a) a.click(); }
      else if (k.dataset.xv === 'signup') { if (G.signUp) G.signUp(); }
      else if (k.dataset.xv === 'signin') { if (G.signIn) G.signIn(); } }); }
  o.classList.toggle('xv-m', !!G.MOBILE); o.classList.toggle('xv-w', !G.MOBILE); return o;
}
function paint(host, d, r, before, state) {
  if (host) { host.hidden = true; host.innerHTML = ''; }
  const o = resLayer(); if (!o) return;
  const win = d.result === 'win', head = win ? 'YOU WIN' : 'YOU LOSE', pfp = myPfp(), keys = (dark) => `<div style="display:flex;gap:10px"><button class="xv-k" style="flex:1" data-xv="review">Review</button><button class="xv-k ${dark ? 'xv-d' : 'xv-o'}" style="flex:1" data-xv="again">Duel again</button></div>`;
  if (!signedIn()) {   // a guest: what this duel would have earned, and the prompt to make a profile
    const held = loadL().total || 0, lv = xpLevel(held);
    o.innerHTML = `<div class="xv-bg"></div><div class="xv-body" style="top:24px;bottom:24px;justify-content:center">
      <div style="text-align:center;color:#fff7ec"><div class="xv-mono" style="letter-spacing:.2em;font-size:13px;color:#f5c33b">${head}</div><div style="font-size:44px;font-weight:700;opacity:.55;text-decoration:line-through 3px #ff7a2a">+${num(r.xp)} XP</div></div>
      <div class="xv-pn"><div class="xv-pb" style="text-align:center"><div style="display:flex;justify-content:center;margin:4px 0 12px">${frame(lv.rank, 76, pfp, 0)}</div><div style="font-size:22px;font-weight:700">Create a profile to save your XP</div>
      <p style="font-size:14px;color:#5a4636;margin:8px 0 14px;line-height:1.45">This duel earned ${num(r.xp)} XP${lv.level > 1 ? ` and would take you to level ${lv.level}` : ''}. Make a free profile in this browser and it's yours, plus every duel after. Skip it and this XP isn't saved.</p>
      <button class="xv-k xv-o" style="width:100%" data-xv="signup">Create a profile</button><div style="margin-top:12px;font-size:14px;color:#7a6250">Already have one? <button style="font-weight:700;color:#b83a06" data-xv="signin">Sign in</button></div></div></div>
      ${keys(true)}</div>`;
    o.hidden = !r.xp; return;
  }
  if (!r.xp && !r.lines.length) { o.hidden = true; return; }
  const after = before + r.xp, a = xpLevel(before), b = xpLevel(after), up = b.level > a.level, newRank = b.rank !== a.rank;
  const L = r.lines.map((l, i) => [l.label, l.k === 'ST' && l.pct ? `+${l.pct}%` : i === 0 ? num(l.n) : `+${num(l.n)}`]);
  if (r.mult !== 1 && r.xp) L.splice(r.lines.findIndex(l => l.k === 'WL') < 0 ? L.length : r.lines.findIndex(l => l.k === 'WL'), 0, [`${G.levelName ? G.levelName(d.level) : d.level} computer`, `x${r.mult}`]);
  const v = RANKV[b.rank] || RANKV['Player 1'];
  const cap = up ? `<div class="xv-cap" style="color:${v[2]}">Level up${newRank ? ' · new rank' : ''}</div>` : `<div class="xv-cap">${b.rank}</div>`;
  const bdg = (r.badges || []).map(id => `<div style="display:flex;gap:12px;align-items:center;border-top:1px solid #e2d6c2;padding:12px 16px">${badge(id, 46)}<div><div class="xv-cap">New badge</div><b>${esc(BADGES[id])}</b><div style="font-size:12px;color:#7a6250">${BADGE_GOT[id]}</div></div></div>`).join('');
  const note = state === 'offline' ? `<div class="xv-mute" style="color:#fff7ec;text-align:center">Couldn't reach your profile, so this duel's XP wasn't added.</div>` : r.why ? `<div class="xv-mute" style="color:#fff7ec;text-align:center">${esc(r.why)}</div>` : '';
  o.innerHTML = `<div class="xv-bg"></div><div class="xv-body" style="top:24px;bottom:24px;justify-content:center">
    <div style="text-align:center;color:#fff7ec"><div class="xv-mono" style="letter-spacing:.2em;font-size:13px;color:#f5c33b">${head}</div><div style="font-size:44px;font-weight:700">+${num(r.xp)} XP</div></div>
    <div class="xv-pn"><div class="xv-pb">${L.map(([x, y]) => `<div class="xv-how"><span>${esc(x)}</span><b>${y}</b></div>`).join('')}<div class="xv-how" style="font-weight:700;font-size:16px"><span>Total</span><b style="font-size:16px">+${num(r.xp)}</b></div></div></div>
    <div class="xv-pn"><div class="xv-pb" style="display:flex;gap:14px;align-items:center">${frame(b.rank, 70, pfp, b.stars)}<div style="flex:1">${cap}<div style="font-size:24px;font-weight:700">Level ${b.level} · ${b.rank}</div><div class="xv-bar" style="margin-top:8px"><i style="width:${Math.round(b.into / b.need * 100)}%"></i></div><div class="xv-mono" style="font-size:11px;color:#7a6250;margin-top:5px">${num(b.into)} / ${num(b.need)} XP to level ${b.level + 1}</div></div></div>${bdg}</div>
    ${note}${keys(false)}</div>`;
  o.hidden = false;
}

/* ---------- the Ranks screen: phones (Ranks, Leaderboards, Badges) and computers (one screen) ---------- */
let RK = { board: 'total', period: 'week', me: null, data: null, top: null, menu: false, places: {}, view: 'ranks' };
const MENU = [['total', 'Total'], ['online', 'Online', 'soon'], 0, 'FORMATS', ['goat', 'Goat'], ['edison', 'Edison'], ['pc', 'Perfect Circle'], 0, 'MODES', ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank'], ['nobanlist', 'No banlist']];
const bname = k => (MENU.find(m => m && m[0] === k) || [, 'Total'])[1];
export async function renderRanks() {
  const host = document.querySelector('#rkBody'); if (!host) return;
  const signed = signedIn();
  if (signed) joinGuest();
  draw(host);
  const [me, bd, top] = await Promise.all([signed ? call('/xp/me') : null, call(`/xp/board?board=${RK.board}&period=${RK.period}`), RK.board === 'total' && RK.period === 'week' ? null : call('/xp/board?board=total&period=week')]);
  RK.me = me && me.status === 200 ? me : null; RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true };
  RK.top = RK.board === 'total' && RK.period === 'week' ? RK.data : top && top.status === 200 ? top : { rows: [], err: true };
  if (RK.me) { const L = loadL(); L.srv = RK.me.total; saveL(L); }
  if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  draw(host);
}
async function reloadBoard(host) {
  RK.data = null; draw(host);
  const bd = await call(`/xp/board?board=${RK.board}&period=${RK.period}`);
  RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true }; if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  if (RK.board === 'total' && RK.period === 'week') RK.top = RK.data; draw(host);
}
// a board's rows: the top N, then a gap and your own row when you're further down
function rowsH(D, n, nogap) {
  if (!D) return '<div class="xv-mute">Loading…</div>';
  if (D.err) return '<div class="xv-mute">Couldn\'t load the leaderboard. Check your connection.</div>';
  if (!D.rows.length) return '<div class="xv-mute">No one on this board yet. Win a duel to be first.</div>';
  const top = D.rows.slice(0, n), mine = D.me && D.me.place && !top.some(r => r.me) ? D.me : null;
  return top.map(r => rowH(r, r.me)).join('') + (mine ? `${nogap ? '' : '<div class="xv-gap">· · ·</div>'}${rowH(mine, 1)}` : '');
}
function draw(host) {
  const signed = signedIn(), M = G.MOBILE, L = loadL(), sec = document.querySelector('#s-ranks');
  const total = RK.me ? RK.me.total : signed ? (L.srv || 0) : (L.total || 0), lv = xpLevel(total);
  const week = RK.me ? RK.me.week : L.list.filter(x => chiDay(x.at, true) === chiDay(Date.now(), true)).reduce((a, x) => a + x.xp, 0);
  const owned = new Set(RK.me ? RK.me.badges.map(b => b.badge) : []), pfp = myPfp() || (RK.me && RK.me.pfp);
  const nb = owned.size;
  const menu = RK.menu ? `<div class="xv-menu" style="${M ? 'left:16px;right:16px;top:100px' : 'left:24px;width:320px;top:104px'}">${MENU.map(m => !m ? '<hr>' : typeof m === 'string' ? `<div class="xv-gh">${m}</div>`
    : m[2] === 'soon' ? `<div class="xv-mi xv-soon">${m[1]}<small>Soon</small></div>`
    : `<button class="xv-mi${m[0] === RK.board ? ' xv-on' : ''}" style="display:flex;width:100%" data-board="${m[0]}">${m[1]}<small>${signed && RK.places[m[0] + RK.period] ? 'You #' + RK.places[m[0] + RK.period] : signed && (m[0] + RK.period) in RK.places ? 'Not ranked' : ''}</small></button>`).join('')}</div>` : '';
  const tabs = `<div class="xv-tabs"${M ? ' style="margin-top:12px"' : ' style="width:300px"'}><button class="xv-k ${RK.period === 'week' ? 'xv-o' : 'xv-d'}" data-period="week">This week</button><button class="xv-k ${RK.period === 'all' ? 'xv-o' : 'xv-d'}" data-period="all">All time</button></div>`;
  const blurb = RK.board === 'total' ? 'Computer and online XP together' : `XP earned in ${bname(RK.board)}`;
  const guestLine = !signed ? `<div class="xv-mute" style="padding:8px 10px">Only signed-in players earn XP. <button class="xv-lnk" data-xv="signup">Create a profile</button></div>` : '';
  sec && sec.classList.add('xvon');
  host.className = 'xv xv-scr' + (M ? ' xv-m' : '');
  if (M && RK.view === 'board') {
    host.innerHTML = `<div class="xv-phd"><div class="xv-ttl">Leaderboards</div></div><div class="xv-body">
      <div class="xv-pn"><div class="xv-pb"><div style="display:flex;gap:10px;align-items:flex-end"><div style="flex:1"><div class="xv-lbl">BOARD</div><button class="xv-sel" style="display:flex;width:100%" data-xv="menu">${bname(RK.board)} ${chev}</button></div></div>
      ${tabs}<div class="xv-mono" style="font-size:11px;color:#7a6250;margin-top:10px">${blurb}. Resets Monday.</div></div></div>
      <div class="xv-pn" style="flex:1;overflow:auto"><div class="xv-pb" style="padding:8px 10px">${rowsH(RK.data, 7)}${guestLine}</div></div>${menu}</div>`;
  } else if (M && RK.view === 'badges') {
    host.innerHTML = `<div class="xv-phd"><div class="xv-ttl">Badges</div></div><div class="xv-body">
      <div class="xv-pn" style="overflow:auto"><div class="xv-pb"><div class="xv-cap" style="margin-bottom:14px">Badges · ${nb} of ${BIDS.length}</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px">${BIDS.map(id => badgeK(id, 0, 0, `<span style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">${badge(id, 56, !owned.has(id))}<span style="font-size:12px;font-weight:700;${owned.has(id) ? '' : 'color:#a8957a'}">${esc(BADGES[id])}</span><span style="font-size:11px;color:#7a6250;line-height:1.3">${BADGEV[id][2]}</span></span>`)).join('')}</div></div></div></div>`;
  } else if (M) {
    const shown6 = [...BIDS.filter(id => owned.has(id)).slice(0, 5), ...BIDS.filter(id => !owned.has(id))].slice(0, 6);
    host.innerHTML = `<div class="xv-phd"><div class="xv-ttl">Ranks</div></div><div class="xv-body">
      ${rankCard(84, lv, total, week, nb, pfp)}
      <div class="xv-pn"><div class="xv-pb" style="padding:12px 14px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span class="xv-cap">Badges · ${nb} of ${BIDS.length}</span><button class="xv-lnk" data-xv="badges">See all</button></div>
      <div style="display:flex;gap:8px">${shown6.map(id => badgeK(id, 48, !owned.has(id))).join('')}</div></div></div>
      <div class="xv-pn"><div class="xv-pb" style="padding:12px 14px 6px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="xv-cap">Total · this week</span><button class="xv-lnk" data-xv="board">Leaderboards</button></div>
      ${rowsH(RK.top, 3, 1)}${guestLine}</div></div></div>`;
  } else {
    host.innerHTML = `
      <div style="position:absolute;left:40px;top:var(--rkTop,120px);width:620px;bottom:40px;display:flex;flex-direction:column;gap:20px">
        ${rankCard(110, lv, total, week, nb, pfp)}
        <div class="xv-pn" style="flex:1"><div class="xv-pb"><div class="xv-cap" style="margin-bottom:14px">Badges · ${nb} of ${BIDS.length}</div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:14px 10px">${BIDS.map(id => badgeK(id, 0, 0, `<span style="display:flex;flex-direction:column;align-items:center;gap:6px">${badge(id, 64, !owned.has(id))}<span style="font-size:12px;font-weight:700;${owned.has(id) ? '' : 'color:#a8957a'}">${esc(BADGES[id])}</span></span>`)).join('')}</div></div></div>
        <div class="xv-pn"><div class="xv-pb"><div class="xv-cap" style="margin-bottom:6px">How to earn XP</div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:30px">${EARN().map(([a, b]) => `<div class="xv-how"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div></div>
      </div>
      <div style="position:absolute;left:690px;right:40px;top:var(--rkTop,120px);bottom:40px" class="xv-pn"><div class="xv-pb" style="padding:18px 24px;position:relative;height:calc(100% - 9px);display:flex;flex-direction:column">
        <div style="display:flex;gap:16px;align-items:flex-end"><div style="width:320px"><div class="xv-lbl">BOARD</div><button class="xv-sel" style="display:flex;width:100%" data-xv="menu">${bname(RK.board)} ${chev}</button></div>${tabs}<div class="xv-mono" style="font-size:12px;color:#7a6250;margin-left:auto;padding-bottom:12px">${blurb.replace('XP together', 'XP together')} · resets Monday</div></div>
        <div style="margin-top:16px;flex:1;overflow:auto">${rowsH(RK.data, 10)}${guestLine}</div>${menu}
      </div></div>`;
  }
  host.onclick = async e => {
    const b = e.target.closest('button'); if (!b) { if (RK.menu) { RK.menu = false; draw(host); } return; }
    if (b.dataset.bd) { RK.menu = false; return badgeInfo(b.dataset.bd); }
    G.S.play && G.S.play('click');
    const x = b.dataset.xv;
    if (x === 'menu') { RK.menu = !RK.menu; return draw(host); }
    if (x === 'board' || x === 'badges') { RK.view = x; RK.menu = false; if (x === 'board' && !RK.data) return reloadBoard(host); return draw(host); }
    if (x === 'home') return G.show('title');
    if (x === 'stats') return G.show('stats');
    if (x === 'settings') return G.show('settings');
    if (x === 'signup') return G.signUp && G.signUp();
    if (b.dataset.board) { RK.menu = false; if (b.dataset.board !== RK.board) { RK.board = b.dataset.board; return reloadBoard(host); } return draw(host); }
    if (b.dataset.period && b.dataset.period !== RK.period) { RK.period = b.dataset.period; return reloadBoard(host); }
  };
}
// one typical number per row (Zack, Dec 7: the ranges read badly); the server still rolls within each range
const EARN = () => { const rg = k => { const m = (XPR[k][0] + XPR[k][1]) / 2; return String(m < 20 ? Math.round(m) : Math.round(m / 10) * 10); }; return [['Win', rg('win')], ['Loss', rg('loss')], ['First win of the day', '+' + rg('firstWin')], ['Win streak', `+${rg('streak')}% a win`], ['Flawless', '+' + rg('flawless')], ['Quick win (by turn 5)', '+' + rg('quick')], ['Comeback', '+' + rg('comeback')], ['Special win', '+' + rg('alt')], ['Advanced / Tournament', `x${XP_MULT.advanced} / x${XP_MULT.tournament}`]]; };

// test only (?test): draw the screens with the mock-up's sample data, for the side-by-sides against play/mockups/xp2/
export function xvDemo(k, data) {
  if (k === 'ranks' || k === 'board' || k === 'badges') { Object.assign(RK, { view: k, menu: k === 'board', ...data }); const sv = G.signedIn; G.signedIn = () => !data.guest; draw(document.querySelector('#rkBody')); G.signedIn = sv; return; }
  if (k === 'result' || k === 'guest') { const L = loadL(); if (k === 'guest') { L.total = data.held; saveL(L); } const sv = G.signedIn; G.signedIn = () => k === 'result'; paint(null, data.d, data.r, data.before, ''); G.signedIn = sv; }
}
export function initRanks(g) {
  G = g;
  addEventListener('lr:show', e => { if (e.detail === 'ranks') { RK.menu = false; RK.view = 'ranks'; renderRanks(); } });
  setTimeout(() => joinGuest(), 4000);
}
