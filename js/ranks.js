/* XP and the Ranks tab (1.90; Zack, 2026-12-04: "Yeah, let's build XP in the ranks as mocked"; spec play/XP_PLAN.md, mock-ups play/mockups/xp/).
   Signed in: the accounts Worker counts each duel's XP from the saved duel (POST /xp/claim) and keeps the boards; the game only shows it.
   Guests: the same numbers are counted here (js/xp.js) and kept in this browser (lrplay:xp); signing in joins the browser's saved duels
   from the last 30 days to the profile on the server (POST /xp/claim-guest, once per profile on this browser). */
import { xpFor, xpLevel, xpRank, RANKS, XPV, XP_MULT } from './xp.js?v=747';

let G = null;
const LK = 'lrplay:xp';
const rkKey = r => ({ Common: 'common', Rare: 'rare', 'Super Rare': 'super', 'Ultra Rare': 'ultra', 'Secret Rare': 'secret', Legend: 'legend' }[r] || 'common');
const BOARDS = [['level', 'Highest level'], null, ['goat', 'Goat'], ['edison', 'Edison'], ['sealed', 'Sealed'], ['draft', 'Draft'], ['random', 'Jank']];
const MODE_NAME = { goat: 'Goat', edison: 'Edison', sealed: 'Sealed', draft: 'Draft', random: 'Jank' };
const num = n => Number(n || 0).toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chiDay = (t, week) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date(t));
  const g = k => p.find(x => x.type === k).value, day = `${g('year')}-${g('month')}-${g('day')}`;
  if (!week) return day; const back = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')); const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); };

/* ---------- this browser's XP (guests; signed-in players also keep the last server total here, to draw the bar before the server answers) ---------- */
const loadL = () => { try { const o = JSON.parse(localStorage.getItem(LK)); if (o && Array.isArray(o.list)) return o; } catch (e) {} return { total: 0, list: [] }; };
const saveL = o => { try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) {} };
function localCtx(d) {
  const L = loadL(), today = chiDay(Date.now());
  const day = L.list.filter(x => chiDay(x.at) === today);
  let streak = 0; for (const x of L.list) { if (x.result !== 'win') break; streak++; }   // newest first
  return { firstWinToday: d.result === 'win' && !day.some(x => x.result === 'win'), streak, beginnerToday: day.filter(x => x.level === 'beginner').length };
}
function localAdd(d, r) {
  const L = loadL(); L.total = (L.total || 0) + r.xp;
  L.list.unshift({ at: Date.now(), mode: d.mode, level: d.level, result: d.result, xp: r.xp, lines: r.lines });
  L.list = L.list.slice(0, 60); saveL(L); return L.total;
}
const signedIn = () => !!(G && G.signedIn && G.signedIn());

/* ---------- the accounts Worker ---------- */
async function call(path, body, method) {
  const A = G && G.acct; if (!A) return null;
  const tok = await A.token();
  try { const r = await fetch(A.API + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return null; }
}
const pidOf = () => { try { return localStorage.getItem('lrplay:pid') || undefined; } catch (e) { return undefined; } };
// once per profile on this browser: the guest duels saved from here join the profile, and the picture goes to the boards
async function joinGuest() {
  if (!signedIn() || !G.uid) return; const uid = G.uid(); if (!uid) return; const k = 'lrplay:xpg:' + uid;
  try { if (localStorage.getItem(k)) return; } catch (e) { return; }
  const r = await call('/xp/claim-guest', { pid: pidOf() }); if (!r || r.status !== 200) return;
  try { localStorage.setItem(k, '1'); } catch (e) {}
  const L = loadL(); L.srv = r.total; saveL(L);
  let pf = null; try { pf = JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) {}
  if (pf) call('/me/pfp', { pfp: String(pf) });
}

/* ---------- after a duel ---------- */
// d: the duel's facts (js/game.js xpFacts). Returns a handle the game gives the saved duel's id to (claim) once the save answers.
export function xpAfterDuel(d, host) {
  if (!host) return { claim() {} };
  const est = xpFor(d, localCtx(d)), L = loadL(), signed = signedIn();
  const before = signed ? (L.srv || 0) : (L.total || 0);
  if (!signed) localAdd(d, est);
  paint(host, d, est, before, signed && est.xp ? 'counting' : '');
  return {
    async claim(duelId, xk) {
      if (!signed) return;
      if (!duelId) { paint(host, d, est, before, 'offline'); return; }
      const r = await call('/xp/claim', { duel: duelId, pid: pidOf(), xk });
      if (!r || r.status !== 200) { paint(host, d, est, before, 'offline'); return; }
      const c = (r.claimed || [])[0]; const L2 = loadL(); L2.srv = r.total; saveL(L2);
      if (c) paint(host, d, c, r.total - c.xp, ''); else paint(host, d, est, before, '');
    }
  };
}
function paint(host, d, r, before, state) {
  const after = before + r.xp, a = xpLevel(before), b = xpLevel(after), up = b.level > a.level;
  const lines = r.lines.map(l => `<div class="xpl"><i class="bi">${esc(l.k)}</i><span>${esc(l.label)}${l.k === 'BS' || l.k === 'FL' ? ` · lost ${num(d.lpLost)} LP` : ''}</span><b>+${num(l.n)}</b></div>`).join('');
  const mult = r.xp && r.mult !== 1 ? `<div class="xpl"><i class="bi">x</i><span>${esc(G.levelName ? G.levelName(d.level) : d.level)} computer</span><b class="xm">x${r.mult}</b></div>` : '';
  const why = r.why ? `<p class="xpwhy">${esc(r.why)}</p>` : '';
  const pf = (() => { try { return JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) { return null; } })();
  const note = state === 'counting' ? '<p class="xpnote">Adding it to your profile…</p>' : state === 'offline' ? '<p class="xpnote">Couldn\'t reach your profile, so this duel\'s XP wasn\'t added. Check your connection.</p>'
    : !signedIn() && r.xp ? `<p class="xpnote">Saved on this device. <button class="xplnk" type="button" data-xp="signin">Sign in</button> to keep it and join the leaderboards.</p>` : '';
  host.hidden = false;
  host.innerHTML = `<div class="xphd"><span>XP earned</span>${r.fair === false ? '<em>Base XP only</em>' : ''}</div>
    ${lines}${mult}${why}
    <div class="xptot"><span>Total</span><b>+${num(r.xp)} XP</b></div>
    <div class="xplv">${frame(pf, b.rank, 34, G.userName ? G.userName() : '')}<span class="xplt">Level ${a.level}${up ? ` <i>→</i> <u>${b.level}</u>` : ''}</span>${up ? '<em class="xpup">Level up</em>' : `<small>${num(b.into)} / ${num(b.need)} XP</small>`}</div>
    <div class="xpbar"><i style="width:${b.need ? Math.round(b.into / b.need * 100) : 100}%"></i></div>${note}`;
  host.onclick = e => { const k = e.target.closest('[data-xp="signin"]'); if (k && G.signIn) { G.S.play && G.S.play('click'); G.signIn(); } };
}
// the profile picture in its rank frame (a plain initial when there's no picture)
function frame(pfp, rank, size, name) {
  const st = pfp && G.pfp ? G.pfp.style(pfp) : '';
  return `<span class="rf r-${rkKey(rank)}" style="--rs:${size}px"><span class="pa" style="${st}">${st ? '' : esc((name || '?').slice(0, 1).toUpperCase())}</span></span>`;
}

/* ---------- the Ranks screen ---------- */
let RK = { board: 'level', period: 'week', me: null, data: null, busy: false, menu: false, places: {} };
export async function renderRanks() {
  const host = document.querySelector('#rkBody'); if (!host) return;
  const signed = signedIn();
  if (signed) joinGuest();
  draw(host);
  const [me, bd] = await Promise.all([signed ? call('/xp/me') : null, call(`/xp/board?board=${RK.board}&period=${RK.period}`)]);
  RK.me = me && me.status === 200 ? me : null; RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true };
  if (RK.me) { const L = loadL(); L.srv = RK.me.total; saveL(L); }
  if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place;
  draw(host);
}
async function reloadBoard(host) {
  RK.data = null; draw(host);
  const bd = await call(`/xp/board?board=${RK.board}&period=${RK.period}`);
  RK.data = bd && bd.status === 200 ? bd : { rows: [], err: true }; if (RK.data.me) RK.places[RK.board + RK.period] = RK.data.me.place; draw(host);
}
function draw(host) {
  const signed = signedIn(), M = G.MOBILE, L = loadL();
  const total = RK.me ? RK.me.total : signed ? (L.srv || 0) : (L.total || 0), lv = xpLevel(total);
  const week = RK.me ? RK.me.week : L.list.filter(x => chiDay(x.at, true) === chiDay(Date.now(), true)).reduce((a, x) => a + x.xp, 0);
  let pf = null; try { pf = JSON.parse(localStorage.getItem('lrplay:pfp')); } catch (e) {} if (!pf && RK.me) pf = RK.me.pfp;
  const name = signed ? (G.userName ? G.userName() : '') : 'Guest';
  const next = RANKS.find(([, from]) => from > lv.level), toNext = next ? `${next[1] - lv.level} level${next[1] - lv.level === 1 ? '' : 's'} to ${next[0]}` : 'Top rank';
  const card = `<div class="rkcard">${frame(pf, lv.rank, M ? 72 : 80, name)}<div class="rkme"><b>${esc(name)}</b><div><span class="rk k-${rkKey(lv.rank)}">${lv.rank}</span><span class="rklv">Level ${lv.level}</span></div>
      <div class="xpbar"><i style="width:${lv.need ? Math.round(lv.into / lv.need * 100) : 100}%"></i></div>
      <div class="rkxp"><span>${lv.need ? `${num(lv.into)} / ${num(lv.need)} XP` : `${num(total)} XP`}</span><span>+${num(week)} this week</span></div></div></div>
    <p class="rknext">${toNext}${signed ? '' : ' · Your XP is saved on this device'}</p>`;
  const bname = (BOARDS.find(b => b && b[0] === RK.board) || [, ''])[1];
  const dd = `<div class="rkctl"><div class="rkdd"><small>Mode</small><button class="rkddb" type="button" data-rk="menu" aria-haspopup="listbox"><span>${bname}</span><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
      ${RK.menu ? `<div class="rkddm" role="listbox">${BOARDS.map(b => b ? `<button type="button" role="option" data-board="${b[0]}" class="${b[0] === RK.board ? 'on' : ''}">${b[1]}<em>${signed ? (RK.places[b[0] + RK.period] ? 'You #' + RK.places[b[0] + RK.period] : '') : ''}</em></button>` : '<hr>').join('')}</div>` : ''}</div>
    <div class="rkseg"><button type="button" data-period="week" class="${RK.period === 'week' ? 'on' : ''}">This week</button><button type="button" data-period="all" class="${RK.period === 'all' ? 'on' : ''}">All time</button></div></div>`;
  const rows = !RK.data ? '<p class="rkmute">Loading…</p>' : RK.data.err ? '<p class="rkmute">Couldn\'t load the leaderboard. Check your connection.</p>'
    : !RK.data.rows.length ? `<p class="rkmute">No one on this board yet${RK.period === 'week' ? ' this week' : ''}. Win a duel to be first.</p>`
    : RK.data.rows.map(row).join('') + (RK.data.me && !RK.data.rows.some(r => r.me) && RK.data.me.place ? '<div class="rkgap">···</div>' + row({ ...RK.data.me, me: true }) : '');
  const meLine = !signed ? '<p class="rkfoot">Signed-in players only. <button class="xplnk" type="button" data-rk="signin">Sign in</button> to join the leaderboards.</p>'
    : RK.me && RK.me.boardHide ? '<p class="rkfoot">You\'re hidden from the boards. <button class="xplnk" type="button" data-rk="hide">Show me</button></p>'
    : '<p class="rkfoot">Signed-in players only. <button class="xplnk" type="button" data-rk="hide">Hide me from the boards</button></p>';
  const board = `<div class="rkbox rkboard"><div class="rkbh"><b>Leaderboard</b></div>${dd}<div class="lb">${rows}</div>${meLine}</div>`;
  const recentL = RK.me ? RK.me.recent.map(x => ({ result: x.result, level: x.level, mode: x.mode, xp: x.xp, lines: x.lines })) : signed ? [] : L.list.slice(0, 12);
  const recent = `<div class="rkbox"><div class="rkbh"><b>Recent XP</b></div>${recentL.length ? recentL.slice(0, M ? 5 : 8).map(x => `<div class="rkrec"><div><b>${x.result === 'win' ? 'Win' : 'Loss'} vs ${esc(G.levelName ? G.levelName(x.level) : x.level)} · ${MODE_NAME[x.mode] || ''}</b><small>${esc(x.lines.filter(l => !['W', 'L'].includes(l.k)).map(l => l.label).join(', ') || (x.result === 'win' ? 'Won the duel' : 'Finished the duel'))}</small></div><em>+${num(x.xp)}</em></div>`).join('') : '<p class="rkmute">Finish a duel to earn your first XP.</p>'}</div>`;
  const ladder = `<div class="rkbox"><div class="rkbh"><b>Ranks</b><small>A new frame every 10 levels</small></div><div class="rkladder">${RANKS.map(([r, from], i) => { const to = RANKS[i + 1] ? RANKS[i + 1][1] - 1 : null;
    return `<div class="${lv.level >= from ? 'got' : ''}${lv.rank === r ? ' cur' : ''}">${frame(pf, r, M ? 46 : 56, name)}<b>${r}</b><small>${to ? from + '-' + to : from}</small></div>`; }).join('')}</div></div>`;
  const howto = `<div class="rkbox"><div class="rkbh"><b>How to earn XP</b></div><div class="rkhow">${[
    ['W', 'Win a duel', XPV.win], ['L', 'Finish a duel you lose', XPV.loss], ['FL', 'Flawless: win without losing LP', XPV.flawless], ['BS', 'Barely scratched: win, lose 1000 LP or less', XPV.scratched],
    ['Q', 'Win by your turn 5 (turn 7: +' + XPV.quick7 + ')', XPV.quick5], ['CB', 'Comeback: win after 1000 LP or less', XPV.comeback], ['SY', 'Win with a Synchro, Fusion or Ritual Summon that turn', XPV.big],
    ['OT', 'Win in one turn from 8000 LP', XPV.otk], ['EX', 'Special win, like Exodia', XPV.alt], ['1st', 'First win of the day', XPV.firstWin]].map(([k, t, n]) => `<div class="xpl"><i class="bi">${k}</i><span>${t}</span><b>+${n}</b></div>`).join('')}
    <p class="rkmute">Win streaks add 10% a win in a row, up to 50%. The computer's level multiplies it all: Beginner x${XP_MULT.beginner}, Intermediate x${XP_MULT.intermediate}, Advanced x${XP_MULT.advanced}, Tournament x${XP_MULT.tournament}. Undo or more than 3 Hints earns base XP only. Giving up earns none, and Beginner stops giving XP after 10 duels a day.</p></div></div>`;
  host.className = 'rkwrap' + (M ? ' m' : '');
  host.innerHTML = M ? `${card}${board}${recent}${ladder}${howto}` : `<div class="rkcol">${card}${recent}${ladder}</div><div class="rkcol">${board}${howto}</div>`;
  host.onclick = async e => {
    const b = e.target.closest('button'); if (!b) { if (RK.menu) { RK.menu = false; draw(host); } return; }
    G.S.play && G.S.play('click');
    if (b.dataset.rk === 'menu') { RK.menu = !RK.menu; return draw(host); }
    if (b.dataset.board) { RK.menu = false; if (b.dataset.board !== RK.board) { RK.board = b.dataset.board; return reloadBoard(host); } return draw(host); }
    if (b.dataset.period && b.dataset.period !== RK.period) { RK.period = b.dataset.period; return reloadBoard(host); }
    if (b.dataset.rk === 'signin' || b.dataset.xp === 'signin') return G.signIn && G.signIn();
    if (b.dataset.rk === 'hide') { const hide = !(RK.me && RK.me.boardHide); const r = await call('/me/board-hide', { hide }); if (r && r.status === 200) { if (RK.me) RK.me.boardHide = r.boardHide; G.toast && G.toast(hide ? 'You\'re hidden from the leaderboards.' : 'You\'re back on the leaderboards.'); return reloadBoard(host); } G.toast && G.toast('Couldn\'t change that. Try again.'); }
  };
}
function row(r) {
  return `<div class="lr${r.me ? ' me' : ''}"><span class="n">${r.place || '—'}</span>${frame(r.pfp, xpRank(r.level), 38, r.username)}<div class="lrn"><b>${esc(r.username)}</b><small>+${num(r.xp)} XP</small></div><div class="lv"><span>Lv ${r.level}</span><span class="rk k-${rkKey(xpRank(r.level))}">${xpRank(r.level)}</span></div></div>`;
}

export function initRanks(g) {
  G = g;
  addEventListener('lr:show', e => { if (e.detail === 'ranks') { RK.menu = false; renderRanks(); } });
  setTimeout(() => joinGuest(), 4000);
}
