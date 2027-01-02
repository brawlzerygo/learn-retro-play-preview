/* Ranked: everything the ranked screens draw, and the one place they get their data (approved 2026-12-23: mockups/ranked, tab-web and tab-phones).
   js/ranks.js puts rankedBoard/rankedMine in the Ranks tab, js/online.js uses the ranked page, the badges beside names and the match result.
   The numbers live in js/ranked-rules.js; the server decides every result, this file only shows it.
   js/ranked-on.js is the switch (self.LR_RK): on once the first season has started. Local work: ?rk; ?rk=<name> also fills the screens with a made-up player. */
import { RANKS, MASTER, LEGEND, PLACE_N, MIN_LEVEL, LEGEND_OPP, LEGEND_N, standing, nextName } from './ranked-rules.js?v=1277&b=1798868486';
import { fmtName } from './formats.js?v=1277&b=1798868486';
import { ic, cap, box, bar, note, face, seg } from './panes.js?v=1277&b=1798868486';
import { ddKey } from './rankSelect.js?v=1277&b=1798868486';
import { rankFx, seasonFx } from './ranked-fx.js?v=1277&b=1798868486';
import { RANKED, RANKED_FORMATS as FORMATS, whereOf, seasonAt, seasonArt, seasonTitle } from './ranked-on.js?v=1277&b=1798868486';
const Q = new URLSearchParams(location.search);
self.LR_RK = (['localhost', '127.0.0.1'].includes(location.hostname) && Q.has('rk')) || !!seasonAt(RANKED[whereOf(location.hostname)], Date.now());
export const RK_ON = self.LR_RK;
let G = null, CALL = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => Number(n || 0).toLocaleString('en-US'), pl = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
const has = r => !!r && r.placed >= PLACE_N;
export const color = i => (RANKS[i] || ['', '#c9b59b'])[1];

/* ---------- the badge: 0 Bronze to 6 Legend, -1 the unlit stone plate before the placement matches ---------- */
export const badge = (i, s, more = '') => `<span class="rkb ${more}" style="--b:${s}px" aria-hidden="true"><img src="assets/ranked/b${i < 0 ? 'x' : i}${s <= 40 ? 's' : ''}.webp" alt="" draggable="false"></span>`;
// the season's cracked stone behind a badge, in the rank's color (plain stone before you have a rank). where: 'hd' the top of a panel, 'bg' behind a big badge
// the sleeve's carved border round a stone tile
const carve = '<i class="rkcv"></i>';
const stone = (i, where) => `<i class="rkst ${where}" style="background-image:url(assets/ranked/season/t1-${i < 0 ? 'x' : i}.webp)"></i>`;

/* ---------- data ---------- */
export const RD = { me: undefined, boards: {}, fmt: null, season: 0 };   // me: undefined not asked, null failed
export const rkFmt = () => { if (!RD.fmt) { let v = null; try { v = localStorage.getItem('lrplay:rkfmt'); } catch (e) {} RD.fmt = FORMATS.includes(v) ? v : 'edison'; } return RD.fmt; };
// the ladder's order: by rank (so the list matches the ranks) or by rating
export const rkBy = () => { if (!RD.by) { let v = null; try { v = localStorage.getItem('lrplay:rkby'); } catch (e) {} RD.by = v === 'rating' ? 'rating' : 'rank'; } return RD.by; };
export const setBy = v => { RD.by = v === 'rating' ? 'rating' : 'rank'; try { localStorage.setItem('lrplay:rkby', RD.by); } catch (e) {} };
export const byKey = () => ddKey('rkby', 'Order', rkBy(), [['rank', 'Rank'], ['rating', 'Rating']]);
const boardK = (f, s) => f + ':' + (s || 0) + ':' + rkBy();
export const setFmt = f => { if (!FORMATS.includes(f)) return; RD.fmt = f; try { localStorage.setItem('lrplay:rkfmt', f); } catch (e) {} };
export const RKF = FORMATS;   // the formats ranked is open in
// every format the ranked page searches in; rkFmt() is the one whose rank is showing
export const rkFmts = () => { if (!RD.fmts) { let l = []; try { l = JSON.parse(localStorage.getItem('lrplay:rkfmts') || '[]'); } catch (e) {} l = Array.isArray(l) ? FORMATS.filter(f => l.includes(f)) : []; RD.fmts = l.length ? l : [rkFmt()]; } return RD.fmts; };
export const setFmts = l => { RD.fmts = FORMATS.filter(f => l.includes(f)); try { localStorage.setItem('lrplay:rkfmts', JSON.stringify(RD.fmts)); } catch (e) {} if (!RD.fmts.includes(rkFmt())) setFmt(RD.fmts[0]); };
export const rec = f => (RD.me && RD.me.fmts && RD.me.fmts[f || rkFmt()]) || null;
export const seasonN = () => (RD.me && RD.me.season && RD.me.season.n) || 1;
const level = () => (RD.me && RD.me.level) || (G.userLv && G.userLv() || {}).level || 1;
const signed = () => DEMO ? !DEMO.guest : !!(G && G.signedIn && G.signedIn());
export async function loadMe(force) {
  if (!signed()) return RD.me = undefined;
  if (RD.me && !force && Date.now() - RD.at < 60000) return RD.me;
  const d = DEMO, r = d ? await d.get('me') : await CALL('/ranked/me'); if (d !== DEMO || !signed()) return RD.me;   // signed out (or another made-up player) while it was on its way
  RD.at = Date.now(); RD.me = r && r.status === 200 ? r : null; if (RD.me && !d) keepMine(); return RD.me;
}
export async function loadBoard(f, s) {
  const d = DEMO, k = boardK(f, s), r = d ? await d.get('board', f, s, rkBy()) : await CALL(['/ranked/board?fmt=' + f, ...(s ? ['season=' + s] : []), ...(rkBy() === 'rank' ? ['by=rank'] : [])].join('&'));
  if (d !== DEMO) return;
  return RD.boards[k] = r && r.status === 200 ? r : { rows: [], err: true };
}
// what you earned, kept in this browser so the name, title, sleeve and board are right before the server has answered. The server checks a sleeve and a title itself
const uidNow = () => { try { return JSON.parse(localStorage.getItem('lrplay:acct')).uid || null; } catch (e) { return null; } };
let MINE = null;
function keepMine() { MINE = { u: uidNow(), past: RD.me.past || [], title: RD.me.title || null, nc: RD.me.nc || null }; try { if (MINE.past.length) localStorage.setItem('lrplay:rkmine', JSON.stringify(MINE)); else localStorage.removeItem('lrplay:rkmine'); } catch (e) {} }
const mineNow = () => { if (RD.me) return RD.me; if (DEMO) return {}; if (!MINE) try { MINE = JSON.parse(localStorage.getItem('lrplay:rkmine')); } catch (e) {} return MINE && MINE.u && MINE.u === uidNow() ? MINE : {}; };
export const boardOf = () => RD.boards[boardK(rkFmt(), RD.season)];
// why you can't queue right now: guest | off | err | load | level | wait, or '' when you can
export function gate() {
  if (!signed()) return 'guest'; if (RD.me === undefined) return 'load'; if (RD.me === null) return 'err'; if (RD.me.off) return 'off';
  if (level() < MIN_LEVEL) return 'level'; return RD.me.wait > Date.now() ? 'wait' : '';
}
const inTime = t => { const m = Math.max(1, Math.ceil((t - Date.now()) / 60000)); return m < 60 ? pl(m, 'minute') : m < 1440 ? pl(Math.ceil(m / 60), 'hour') : pl(Math.ceil(m / 1440), 'day'); };
const endsS = () => { const s = RD.me && RD.me.season || (boardOf() || {}).season; return s && s.ends ? (s.ends > Date.now() ? `Ends in ${inTime(s.ends)}` : 'Ending now') : ''; };

/* ---------- pieces ---------- */
const barFor = r => { const s = standing(r);
  if (s.rank < 0) return { p: s.placed / PLACE_N * 100, l: `${s.placed} of ${PLACE_N} matches`, m: `${s.placed} of ${PLACE_N}`, n: G.MOBILE ? 'Then your rank' : 'Then you get your rank' };
  if (s.rank < MASTER) return { p: s.into, l: `${s.into} / 100 points`, m: `${s.into} / 100`, n: `Next: ${nextName(r)}` };
  if (s.rank === LEGEND) return { p: 100, l: r.place ? `#${num(r.place)} of the top 100` : 'Top 100', n: 'Highest rank' };
  if (r.opp != null && r.opp < LEGEND_OPP) return { p: r.opp / LEGEND_OPP * 100, l: `${r.opp} of ${LEGEND_OPP} opponents`, n: G.MOBILE ? 'For Legend' : 'Needed for Legend' };
  const gap = Math.max(1, (r.line || r.rating) - r.rating + 1); return { p: Math.max(4, Math.min(96, 100 - gap / 3)), l: `${num(gap)} rating to go`, n: 'Next: Legend' }; };
export const head = (r, s, o = {}) => { const st = standing(r), b = barFor(r), M = G.MOBILE;
  return `<div class="rkh">${badge(st.rank, s)}<div class="wh"><span class="lv">${o.over || fmtName(rkFmt())}</span><b class="rkn" style="color:${st.rank < 0 ? '#fff6e6' : color(st.rank)}">${st.rank < 0 ? 'Placement' : st.name}</b>${bar(b.p)}<div class="tw"><span class="lv">${M && b.m || b.l}</span><span class="lv">${b.n}</span></div></div></div>`; };
// your place in the order the ladder is showing, so the panel and your line under the list always say the same number
const myPlace = r => { const D = !RD.season && boardOf(), x = D && D.rows && D.rows.find(q => q.me); return x ? x.place : D && D.mine || r.place; };
const boxes = r => { const n = r ? r.w + r.l : 0;
  return `<div class="b3 rk3">${box('Rating', has(r) ? r.rating : '-', has(r) ? `Best ${r.best}` : `After ${PLACE_N} matches`)}${box('Record', `${r ? r.w : 0}-${r ? r.l : 0}`, n ? `${Math.round(r.w / n * 100)}% wins` : 'This season')}${box('Place', has(r) && r.place ? '#' + num(myPlace(r)) : '-', has(r) ? fmtName(rkFmt()) : G.MOBILE ? 'Not yet' : 'Not placed yet')}</div>`; };
const B = (cls, a, t, off) => `<button type="button" class="b ${cls}" data-rk="${a}"${off ? ' disabled' : ''}>${t}</button>`;
// ranked formats first, highest rating on top, then the ones still in placement
const order = () => { const v = f => { const r = rec(f); return has(r) ? 1e4 + r.rating : r ? r.placed : 0; }; return [...FORMATS].sort((a, b) => v(b) - v(a)); };
const formats = (l = FORMATS, t = 'Your formats') => cap(t) + `<div class="rkf">${order().filter(f => l.includes(f)).map(f => { const r = rec(f), s = standing(r); return `<button type="button" class="rkr${f === rkFmt() ? ' on' : ''}" data-rk="fmt:${f}" aria-pressed="${f === rkFmt()}">${badge(s.rank, 30)}<b>${fmtName(f)}</b><span>${s.rank >= 0 ? s.name : s.placed ? `Placed ${s.placed} of ${PLACE_N}` : 'Not played'}</span><i>${has(r) ? r.rating : ''}</i></button>`; }).join('')}</div>`;
// the highest rank reached this season, in any format: it decides the season's title, sleeve and board
export const bestHigh = () => Math.max(-1, ...FORMATS.map(f => { const r = rec(f); return !has(r) ? -1 : r.legend ? LEGEND : r.high ?? standing(r).rank; }));
const art = (i, n0 = seasonN(), n = seasonArt(n0)) => ({ sleeve: `assets/ranked/season/s${n}-${i}s.webp`, big: `assets/ranked/season/s${n}-${i}.webp`, board: `assets/ranked/season/b${n}-${i}.webp` });
const trio = (i, off) => { const a = art(i); return `<div class="rkt${off ? ' off' : ''}"><img class="rs" src="${a.sleeve}" alt="${RANKS[i][0]} sleeve"><img class="rd" src="${a.board}" alt="${RANKS[i][0]} board"></div>`; };
const reward = () => { const h = bestHigh(), n = seasonN(), i = Math.max(0, h);
  return `<div class="cpr">${cap(`Season ${n} reward`)}<span class="lv">${endsS()}</span></div><div class="rkw">${trio(i, h < 0)}<div class="wh"><b style="color:${color(i)}">${RANKS[i][0]}</b><p>${h < 0 ? `Finish your ${PLACE_N} placement matches to earn a title, sleeve and board.` : `Title, sleeve and board, yours when the season ends.${h < LEGEND ? ` Next: ${RANKS[h + 1][0]}.` : ' Your final place and a gold name too.'}`}</p></div></div>`; };

// the season tile on the web Ranked page: the same reward, big enough to look at
const season = () => { const h = bestHigh(), n = seasonN(), i = Math.max(0, h), a = art(i);
  return `<div class="cpr">${cap(`Season ${n} reward`)}<span class="lv">${endsS()}</span></div><div class="rksn${h < 0 ? ' off' : ''}"><img class="rs" src="${a.big}" alt="${RANKS[i][0]} sleeve"><img class="rd" src="${a.board}" alt="${RANKS[i][0]} board"></div><div class="rksw"><b style="color:${color(i)}">${RANKS[i][0]}</b><p>${h < 0 ? `Finish your ${PLACE_N} placement matches to earn a title, sleeve and board.` : `Title, sleeve and board, yours when the season ends.${h < LEGEND ? ` Next: ${RANKS[h + 1][0]}.` : ' Your final place and a gold name too.'}`}</p></div>`; };

/* ---------- Quick Play on Home: what its Ranked tab shows ---------- */
export function quickRank(f) { const g = gate(), r = rec(f), s = standing(r), b = r || !g || g === 'wait' ? barFor(r) : null;
  return { gate: g, level: MIN_LEVEL, wait: g === 'wait' ? inTime(RD.me.wait) : '', why: g === 'wait' && RD.me.why || 'You left or ran out of time in more than one ranked match.', off: g === 'off' && RD.me.off !== true ? RD.me.off : '', img: `assets/ranked/b${s.rank < 0 ? 'x' : s.rank}.webp`, stone: `assets/ranked/season/t1-${s.rank < 0 ? 'x' : s.rank}.webp`, name: s.rank < 0 ? 'Placement' : s.name, color: s.rank < 0 ? '#fff6e6' : color(s.rank), bar: b && { ...b, l: G.MOBILE && b.m || b.l } }; }

/* ---------- the Ranks tab ---------- */
export function mine() {
  const g = gate(), r = rec();
  if (g === 'guest') return stone(-1, 'hd') + note('user', 'Sign in to play ranked', 'Your rank, rating and season rewards are saved to your profile.', B('o', 'signin', 'Sign in') + B('', 'signup', 'Create a profile'));
  if (g === 'load') return stone(-1, 'hd') + '<p class="say">Loading your rank...</p>';
  if (g === 'err') return stone(-1, 'hd') + note('cloud', "Couldn't load your rank", 'Check your connection, then try again. Nothing is lost.', B('o', 'retry', 'Try again'));
  if (g === 'off') return stone(-1, 'hd') + note('lock', 'Ranked is closed right now', esc(RD.me.off === true ? 'It will be back soon.' : RD.me.off));
  if (g === 'level') { const lv = level(); return stone(-1, 'hd') + `<div class="rklk">${badge(-1, G.MOBILE ? 96 : 130)}<b>Ranked opens at Level ${MIN_LEVEL}</b><p>You are Level ${lv}. Any duel you finish earns XP.</p>${bar(lv / MIN_LEVEL * 100)}<span class="lv">Level ${lv} of ${MIN_LEVEL}</span>${B('o g', 'duel', 'Play a duel')}</div>`; }
  return stone(standing(r).rank, 'hd') + `<div class="rkm">${head(r, G.MOBILE ? 78 : 96)}</div>${boxes(r)}<div class="setb rkgo">${B('o g', 'play', g === 'wait' ? `Ranked opens in ${inTime(RD.me.wait)}` : 'Play ranked', g === 'wait')}</div>${formats()}${reward()}<div class="setb rk2">${B('o', 'ladder', 'View ranked ladder')}${B('', 'how', 'How ranked works')}</div>`;
}
const pic = r => r.pfp && G.pfp ? G.pfp.style(r.pfp) : '';   // (r.st is the season title worn)
function row(r, me) { const M = G.MOBILE, rk = r.rank ?? standing(r).rank, name = me ? 'You' : r.username;
  return `<div class="rw lb rkl${!me && r.place < 4 ? ' t' + r.place : ''}${r.me && !me ? ' mine' : ''}"${me ? '' : ` data-pn="${esc(r.username)}" role="button" tabindex="0"`}><span class="pl">${num(r.place)}</span>${face(r, M ? 38 : 44, pic(r))}<div class="wh"><b>${lrFdr.name({ nc: me ? (mineNow().nc || '') : r.nc }, esc(name))}</b><span class="lv" style="color:${color(rk)}">${rk < 0 ? 'Unranked' : rk < MASTER ? r.name || standing(r).name : RANKS[rk][0]}</span></div>${M ? '' : `<span class="lv wl">${r.w}-${r.l}</span>`}${badge(rk, M ? 24 : 30)}<b class="xp">${r.rating}</b></div>`; }
export function boardH() {
  const D = boardOf(), old = !!RD.season;
  if (!D) return '<p class="say">Loading...</p>';
  if (D.err) return note('cloud', "Couldn't load the leaderboard", 'Check your connection, then try again.', B('o', 'reboard', 'Try again'));
  if (!D.rows.length) return note('trophy', old ? 'No one was ranked here' : 'No one is ranked yet', old ? `No one finished placement in ${fmtName(rkFmt())} that season.` : `Finish ${PLACE_N} placement matches in ${fmtName(rkFmt())} to be the first.`);
  return D.rows.map(r => row(r)).join('');
}
// your own line under the list, while your row isn't one of those above it
export function spot() {
  const D = boardOf(); if (!D || D.err || RD.season || gate() === 'guest' || !RD.me || !D.rows.length) return '';
  const r = rec(), s = standing(r), M = G.MOBILE, me = G.online && G.online.me ? G.online.me() : {};
  if (D.rows.some(x => x.me)) return '';
  if (s.rank < 0) return `<div class="spot rksp"><b class="no">-</b><div class="wh"><b>You</b><span class="lv">${s.placed ? `Placed ${s.placed} of ${PLACE_N}` : `Play ${PLACE_N} matches to get a rank`}</span></div>${badge(-1, M ? 24 : 30)}</div>`;
  return `<div class="spot rksp"><b class="no">#${num(myPlace(r))}</b>${face({ level: level(), fdr: me && me.fdr }, M ? 38 : 44, G.userPfp && G.userPfp() ? G.pfp.style(G.userPfp()) : '')}<div class="wh"><b>You</b><span class="lv" style="color:${color(s.rank)}">${s.name}</span></div>${M ? '' : `<span class="lv wl">${r.w}-${r.l}</span>`}${badge(s.rank, M ? 24 : 30)}<b class="xp">${r.rating}</b></div>`;
}
export const fmtKey = () => ddKey('rkfmt', 'Format', rkFmt(), FORMATS.map(f => [f, fmtName(f)]));
export const seasonKey = () => { const n = seasonN(); return ddKey('rkseason', 'Season', RD.season || n, Array.from({ length: n }, (_, i) => [n - i, `Season ${n - i}`])); };

export function how() {
  const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg rkhow';
  const L = [['Matches', 'Best of three, with siding between games.'], ['Formats', 'Ranked is open in Goat and Edison. Each has its own rank. Tick both and you play in whichever finds a match first.'], ['Placement', `Your first ${PLACE_N} matches in a format give you a rank, from Bronze I with no wins to Silver I with ${PLACE_N}.`], ['Points', 'Win to gain points, lose to drop some. 100 points is one step, three steps is one rank.'], ['Rating', 'How strong you are. It decides who you face, and it never resets.'], ['Legend', `The 100 highest ratings in Master. It changes after every match. You need ${LEGEND_OPP} different opponents that season.`], ['Leaving', 'Leaving or running out of time loses the match. If it happens again, ranked closes to you for a while. Giving up loses only that game.'], ['Seasons', 'A season is two months. The next one starts you one rank lower.']];
  p.innerHTML = `<h3 class="askq">How ranked works</h3><dl>${L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.querySelector('[data-y]').onclick = () => { G.S.play && G.S.play('click'); close(); };
  (document.querySelector('#stage') || document.body).append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, close);
}

// the ladder picture (Zack, 2026-12-30: "put that visual as the popup when someone clicks view ranked ladder"): the approved mock-up, play/mockups/ranked/ladder.html.
// Web: seven rising plinths. Phones: the same seven as rows, Legend on top, scrolled to your own rank
const PLINTH = ['#7a3a18', '#59636f', '#8a5a10', '#14655c', '#1c479c', '#5a2ca0', '#8a2408'];
export function ladder() {
  const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg rklad'; const M = G.MOBILE, s = signed() && RD.me ? standing(rec()) : { rank: -1 };
  const one = ([n, c], i) => { const a = art(i), w = M ? 40 : 112 + i * 4;
    return `<div class="ldr${i === s.rank ? ' on' : ''}" style="--c:${c};--p:${PLINTH[i]};--w:${w}px;--h:${116 + i * 44}px"><span class="ldb"><img src="assets/ranked/b${i}.webp" alt=""></span><div class="ldp"><b>${n}</b><em>${i < MASTER ? 'Steps I, II, III' : i === MASTER ? 'One step' : `Top ${LEGEND_N}`}</em>${i === s.rank ? `<i>${i < MASTER ? `You: ${s.name}` : 'You are here'}</i>` : i === LEGEND ? '<small>highest ratings in Master</small>' : ''}</div><div class="ldw"><img class="ls" src="${a.sleeve}" alt="${n} sleeve"><img class="lb" src="${a.board}" alt="${n} board"></div></div>`; };
  const L = RANKS.map(one);
  p.innerHTML = `<h3 class="askq">Ranked ladder</h3><p class="ldt">${M ? '' : 'Bronze to Diamond have three steps, 100 points a step. '}Legend is the ${LEGEND_N} highest ratings in Master, and it changes after every match. Every rank you reach earns its title, sleeve and board when the season ends.</p><div class="lds">${(M ? L.reverse() : L).join('')}</div><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.querySelector('[data-y]').onclick = () => { G.S.play && G.S.play('click'); close(); };
  (document.querySelector('#stage') || document.body).append(v, p); if (M && G.phoneSheet) G.phoneSheet(p, close);
  const on = p.querySelector('.ldr.on'), box = p.querySelector('.lds'); if (M && on) box.scrollTop = on.offsetTop - box.offsetTop - (box.clientHeight - on.offsetHeight) / 2;
}

/* ---------- Online: the row on the Online home, and the ranked page ---------- */
export function homeRow() {
  const g = gate(), r = rec(), s = standing(r), M = G.MOBILE;
  const sub = g === 'guest' ? 'Sign in to climb the ladder' : g === 'level' ? `Opens at Level ${MIN_LEVEL}` : g === 'off' ? 'Closed right now' : g === 'load' ? 'Loading your rank...' : g === 'err' ? 'Climb the ladder' : `${fmtName(rkFmt())} · ${s.rank < 0 ? `Placed ${s.placed} of ${PLACE_N}` : s.name}`;
  return `<div class="rw rkhr">${badge(g === '' || g === 'wait' ? s.rank : 0, M ? 38 : 46)}<div class="wh"><b>Ranked</b><span class="lv">${sub}</span></div><button type="button" class="b o" data-a="ranked">${M ? 'Open' : 'Play ranked'}</button></div>`;
}
// o: { deck (the deck strip's markup), find (the key), seg, busy, count }
export function page(o) {
  const g = gate(), M = G.MOBILE, r = rec(), closed = ['guest', 'load', 'err', 'off', 'level'].includes(g);
  if (closed) return `<div class="pane ${M ? 'pW up' : 'rkpA'}"><div class="scr">${mine()}</div></div>`;
  const s = RD.me.season || {}, facts = `<div class="rkfx"><span>Best of three</span><span>Format banlist</span>${M ? `<span>Season ${s.n || 1}${s.ends ? ` · ${endsS().toLowerCase()}` : ''}</span>` : ''}</div>`;
  const wait = g === 'wait' ? `<p class="rkwt">${ic('lock', 18)}<span>${esc(RD.me.why || 'You left or ran out of time in more than one ranked match.')} You can search again in ${inTime(RD.me.wait)}.</span></p>` : '';
  const n = o.fmts.length, mix = M ? (n < 2 ? '' : formats(o.fmts, 'Your ranks')) : /* computers always show your rank in every ranked format: with one format ticked the bottom third was empty (Zack, 2027-01-01) */ `<div class="pane rkpM">${cap('Your ranks')}<div class="rkmx">${FORMATS.map(f => { const x = rec(f), q = standing(x); return `<button type="button" class="rkmt${f === rkFmt() ? ' on' : ''}" data-rk="fmt:${f}" aria-pressed="${f === rkFmt()}">${badge(q.rank, 64)}<span><b>${fmtName(f)}</b><em style="color:${q.rank < 0 ? '#c9b59b' : color(q.rank)}">${q.rank >= 0 ? q.name : q.placed ? `Placed ${q.placed} of ${PLACE_N}` : 'Not played'}</em><small>${has(x) ? `Rating ${x.rating}` : `${PLACE_N - q.placed} ${PLACE_N - q.placed === 1 ? 'match' : 'matches'} to go`}</small></span>${(b => `<span class="rkmb">${bar(b.p)}<span class="tw"><span class="lv">${b.l}</span><span class="lv">${has(x) ? `${x.w}-${x.l}` : b.n}</span></span></span>`)(barFor(x))}</button>`; }).join('')}</div></div>`;   // several formats: your rank in each, and pressing one shows it
  const form = `${o.seg}${o.deck}${facts}${wait}${o.find}${o.count}`;
  if (M) return `<div class="pane pW up"><div class="scr rkps">${stone(standing(r).rank, 'hd')}<div class="rkm">${head(r, 78)}</div><div class="qm">${form}</div>${mix}${boxes(r)}${reward()}<div class="setb rk2">${B('o', 'ladder', 'View ranked ladder')}${B('', 'how', 'How ranked works')}</div></div></div>`;
  const st = standing(r), b = barFor(r);
  return `<div class="pane onQ rkpQ">${o.art}<div class="qm"><div class="qh"><b>Ranked</b><p>${has(r) ? 'Win to climb. You face players close to your rating.' : `Play ${PLACE_N - (r ? r.placed : 0)} more ${PLACE_N - (r ? r.placed : 0) === 1 ? 'match' : 'matches'} to get your ${fmtName(rkFmt())} rank.`}</p></div><div class="rkfm">${o.seg}${o.deck}${facts}${wait}${o.find}</div></div></div>
  <div class="pane rkpR">${stone(st.rank, 'al')}${carve}<div class="rkhero">${badge(st.rank, 176)}<span class="lv">${fmtName(rkFmt())}</span><b class="rkn" style="color:${st.rank < 0 ? '#fff6e6' : color(st.rank)}">${st.rank < 0 ? 'Placement' : st.name}</b>${bar(b.p)}<div class="tw"><span class="lv">${b.l}</span><span class="lv">${b.n}</span></div></div>${boxes(r)}</div>
  <div class="pane rkpS">${stone(-1, 'al')}${carve}${season()}<div class="setb rk2">${B('o', 'ladder', 'View ranked ladder')}${B('', 'how', 'How ranked works')}</div></div>${mix}`;
}

/* ---------- after the match ----------
   m: { fmt, score: [mine, theirs], them, won, before, after, duels, state } state: '' counted | 'wait' still coming | 'held' being checked | 'err' */
export function result(m, keys) {
  const M = G.MOBILE, a = standing(m.after || m.before), b = standing(m.before), wait = !m.after, up = !wait && b.rank >= 0 && a.rank > b.rank, down = !wait && a.rank >= 0 && a.rank < b.rank, stepUp = !wait && b.rank >= 0 && a.rank === b.rank && a.step > b.step, first = !wait && b.rank < 0 && a.rank >= 0;
  const old = has(m.before) && has(m.after), dp = old ? m.after.pts - m.before.pts : 0, dr = old ? m.after.rating - m.before.rating : 0, sg = n => (n > 0 ? '+' : '') + n, r = m.after || m.before;
  const say = m.state === 'held' ? 'Points on hold' : m.state === 'err' ? 'Points still counting' : wait ? 'Counting your points...' : first ? 'You are placed' : a.rank < 0 ? `Placement ${a.placed} of ${PLACE_N}` : up ? a.rank === LEGEND ? 'You reached Legend' : `You reached ${RANKS[a.rank][0]}` : down ? `Back to ${RANKS[a.rank][0]}` : stepUp ? 'Step up' : a.rank >= MASTER ? `${sg(dr)} rating` : `<span data-n="${dp}">${sg(dp)}</span> points`;
  const why = m.state === 'held' ? 'We are checking this match. Your points will show up when it is done.' : m.state === 'err' ? 'Your match is saved. Look at your rank again in a minute.' : '';
  const bb = barFor(r), fx = wait ? '' : up ? 'up' : first ? 'first' : down ? 'drop' : a.rank < 0 ? 'place' : stepUp ? 'step' : dp < 0 || m.won === false ? 'loss' : 'win';
  const place = a.rank < 0 ? `<div class="rkpl">${Array.from({ length: PLACE_N }, (_, i) => `<i class="${i < a.placed ? 'on' : ''}"></i>`).join('')}</div>` : bar(bb.p);
  const hero = `<div class="rkrs"${fx ? ` data-fx="${fx}" data-now="${a.rank}" data-was="${b.rank}" data-f="${old ? barFor(m.before).p : 0}" data-t="${bb.p}" data-say="${first ? `Placement ${PLACE_N} of ${PLACE_N}` : `${sg(dp)} points`}"` : ''}>${stone(a.rank, 'bg')}${M ? carve : ''}<div class="rkbg">${up || down || first ? badge(b.rank, M ? 128 : 230, 'was') : ''}${badge(a.rank, M ? 128 : 230, 'now')}</div><b class="rksy" style="color:${a.rank >= 0 && (up || first || down) ? color(a.rank) : '#fff6e6'}">${say}</b>${why ? `<p>${why}</p>` : `<span class="rknm" style="color:${color(a.rank)}">${a.rank < 0 ? fmtName(m.fmt) : `${fmtName(m.fmt)} · ${a.name}`}${old && (up || down || stepUp) ? ` · ${sg(dp)} points` : ''}</span>${place}<div class="tw"><span class="lv">${bb.l}</span><span class="lv">${bb.n}</span></div>`}</div>`;
  const rat = has(m.after) ? box('Rating', m.after.rating, old ? `${sg(dr)} this match` : 'First rating') : box('Rating', '-', m.after ? `After ${PLACE_N} matches` : 'Counting'), pls = has(m.after) && m.after.place ? '#' + num(m.after.place) : '-';
  const games = m.duels.map((d, i) => `<div class="rkgm"><span>Game ${i + 1}</span><em>${d.turn ? 'Turn ' + d.turn : ''}</em><b class="${d.won ? 'w' : d.won === false ? 'l' : ''}">${d.won ? 'Won' : d.won === false ? 'Lost' : 'Draw'}</b></div>`).join('');
  const info = `<div class="rksc"><span class="${m.won ? 'w' : 'l'}">${m.won == null ? 'Match drawn' : m.won ? 'Match won' : 'Match lost'}</span><b>${m.score[0]} - ${m.score[1]}</b><p>vs ${esc(m.them.name)}${m.them.rk != null && m.them.rk >= 0 ? badge(m.them.rk, 24) : ''}</p></div><div class="b3 rk3">${rat}${box('Record', `${r.w}-${r.l}`, 'This season')}${box('Place', pls, fmtName(m.fmt))}</div>${games}${m.report ? '<button type="button" class="lk rkrp" data-a="oreport">Report player</button>' : ''}`;
  return M ? `<div class="pane pW up"><div class="scr rkrm">${hero}${info}</div></div><div class="rkft">${keys}</div>` : `<div class="pane rkrL">${carve}${hero}</div><div class="pane rkrR"><div class="scr">${info}</div><div class="rkft">${keys}</div></div>`;
}
/* on a profile and the player card: the rank shown ({ fmt, rank, name }), and a season title worn. '' while ranked is off */
self.lrRkChip = r => RK_ON && r && r.rank >= 0 && r.rank <= LEGEND ? `<span data-rkp><img src="assets/ranked/b${r.rank}s.webp" alt="" draggable="false"><b style="color:${color(r.rank)}">${esc(r.name)}</b><i>${fmtName(r.fmt)}</i></span>` : '';
self.lrRkTitle = id => { const t = RK_ON && seasonTitle(id); return t ? `<span data-rkt style="--c:${color(+id.slice(-1))}">${t}</span>` : ''; };
const held = () => FORMATS.map(f => [f, rec(f)]).filter(([, r]) => has(r)).map(([fmt, r]) => { const s = standing(r); return { fmt, rank: s.rank, name: s.name, at: s.rank * 1e5 + r.pts }; }).sort((a, b) => b.at - a.at);   // your ranks now, best first
self.lrRkBest = () => { const L = held(), p = L.length && RD.me.show; return L.find(x => x.fmt === p) || L[0] || null; };   // the one your profile shows: your pick, else the best
// Edit profile's Rank shown (Zack, 2026-12-23): your highest rank, or one format's. Nothing to choose with one rank or none
self.lrRkShowDd = () => { const L = RK_ON && signed() ? held() : []; return L.length < 2 ? '' : ddKey('rkshow', 'Rank shown', L.some(x => x.fmt === RD.me.show) ? RD.me.show : '', [['', `Highest rank (${fmtName(L[0].fmt)})`], ...L.map(x => [x.fmt, `${fmtName(x.fmt)}: ${x.name}`])]); };
self.lrRkShow = async (f, redraw) => { const me = RD.me, was = me.show || null; me.show = f || null; redraw(); const r = DEMO ? { status: 200 } : await CALL('/ranked/show', { fmt: f || null });
  if (r && r.status === 200) { self.lrPlayer && self.lrPlayer.forget(); return; } me.show = was; redraw(); G.toast && G.toast("Couldn't save the rank shown. Check your connection, then try again."); };
export const run = host => rankFx(host, G.S, color);

/* ---------- the season is over: once, on Home or Ranks. e: { n, fmt, high (0 to 6), name, place, starts: [[format, new name]] } ---------- */
export function seasonEnd(e, done) {
  document.getElementById('rkEnd')?.remove(); const M = G.MOBILE, el = document.createElement('div'), h = e.high, a = art(h, e.n); el.id = 'rkEnd'; el.className = 'pz' + (M ? ' pzm' : ''); el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Season ${e.n} is over`);
  const got = Array.from({ length: h + 1 }, (_, i) => badge(i, M ? 30 : 44)).join('');
  const pf = h2 => h2.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.split(/\s+/).filter(Boolean).map(x => 'pz-' + x).join(' ') + '"');
  el.innerHTML = pf(`<div class="rkEd"></div><div class="pane rkEp"><div class="scr"><div class="rkEh">${stone(h, 'bg')}${carve}${badge(h, M ? 112 : 170, 'now')}<span class="lv">Season ${e.n} is over</span><b style="color:${color(h)}">${esc(e.name)}</b><p>${h === LEGEND && e.place ? `You finished #${num(e.place)} in ${fmtName(e.fmt)}.` : `Your best finish, in ${fmtName(e.fmt)}.`}</p></div>
   ${cap('You earned')}<div class="rkEr"><div><img class="rs" src="${a.sleeve}" alt=""><span>Sleeve</span></div><div><img class="rd" src="${a.board}" alt=""><span>Board</span></div><div><i class="rti">Season ${e.n}<br>${RANKS[h][0]}</i><span>Title</span></div></div>
   ${h ? `<div class="rkEg"><div>${got}</div><p>You also keep the sets for every rank below it.${h === LEGEND ? ' Your name is gold through next season.' : ''}</p></div>` : ''}
   ${e.starts && e.starts.length ? `${cap(`Season ${e.n + 1}`)}<div class="rkEs">${e.starts.map(([f, n]) => `<div><span>${fmtName(f)}</span><b>${esc(n)}</b></div>`).join('')}</div><p class="say">You start one rank lower. Your rating stays the same.</p>` : ''}</div><div class="rkft">${B('o g', 'ok', 'Continue')}</div></div>`);
  const close = () => { el.remove(); removeEventListener('keydown', key, true); done && done(); };
  const key = x => { if (x.key === 'Escape' || x.key === 'Enter') { x.preventDefault(); x.stopImmediatePropagation(); G.S.play && G.S.play('click'); close(); } };
  el.addEventListener('click', x => { if (x.target.closest('[data-rk="ok"]')) { G.S.play && G.S.play('click'); close(); } }); addEventListener('keydown', key, true);
  G.stage.append(el); el.focus({ preventScroll: true }); seasonFx(el, G.S, h, color);
}
export function seasonDue() { const e = RD.me && RD.me.ended; if (!e || document.getElementById('rkEnd')) return; let seen = 0; try { seen = +localStorage.getItem('lrplay:rkseen') || 0; } catch (x) {} if (seen >= e.n) return;
  if (document.querySelector('.veil,.dlg,.cfdlg,#mmOv,#welcome')) return; seasonEnd(e, () => { try { localStorage.setItem('lrplay:rkseen', e.n); } catch (x) {} }); }

/* ---------- what past seasons left you: a title, a sleeve and a board for every rank up to the best one. me.past: [{ n, high, place }], me.title: 'season1-6' ---------- */
if (RK_ON) {
  self.lrSeasonLoad = () => loadMe();
  let asked = 0; self.lrRkAsk = then => { if (RD.me || asked) return; asked = 1; loadMe().then(() => { asked = 0; if (RD.me) then(); }); };
  self.lrSeasonRanks = { names: RANKS, board: (n, i, phone, small) => `assets/ranked/season/b${seasonArt(n)}-${i}${phone ? 'p' : ''}${small ? '' : '-full'}.webp` };
  const past = () => mineNow().past || [], worn = (id, n) => { const m = /^season(\d+)-([0-6])$/.exec(id || ''); return m && +m[1] === n ? +m[2] : null; };
  self.lrSeasons = (kind, sleeve) => past().map(s => { const r = worn(kind === 'title' ? mineNow().title : sleeve, s.n); return { ...s, worn: r != null && r <= s.high ? r : null }; });
  self.lrSeasonHas = id => past().some(s => { const r = worn(id, s.n); return r != null && r <= s.high; });
  self.lrSeasonTitle = async id => { if (!self.lrSeasonHas(id)) return false; const r = DEMO ? { status: 200 } : await CALL('/ranked/title', { id }); if (r && r.status === 200 && RD.me) { RD.me.title = id; if (!DEMO) keepMine(); } return !!RD.me && RD.me.title === id; };
  self.lrRkMine = () => { const m = signed() ? mineNow() : {}; return { nc: m.nc || '', title: seasonTitle(m.title), id: m.title || '' }; };
  // the season being played, for the Collection's Ranked tab: everyone sees its rewards, signed in or not. high: the best rank so far, -1 for none
  self.lrSeasonNow = () => { const s = RD.me?.season || seasonAt(RANKED[whereOf(location.hostname)], Date.now()); return s ? { n: s.n, high: signed() && RD.me ? bestHigh() : -1, ends: s.ends > Date.now() ? `Ends in ${inTime(s.ends)}` : '' } : null; };
  self.lrSeasonOff = () => { if (RD.me && !DEMO) { RD.me.title = null; keepMine(); } };   // another title was picked
}

/* what a data-rk key does. redraw: the screen's own redraw */
export function rankedPress(k, redraw) {
  if (k.startsWith('fmt:')) { const f = k.slice(4); if (!rkFmts().includes(f)) setFmts([f]); setFmt(f); return redraw('fmt'); }
  if (k === 'play') return G.online.ranked(G.cur());
  if (k === 'ladder') return ladder(); if (k === 'how') return how(); if (k === 'signin') return G.signIn && G.signIn(); if (k === 'signup') return G.signUp && G.signUp();
  if (k === 'duel') return G.show('pick'); if (k === 'retry') { RD.me = undefined; redraw(); return loadMe(1).then(() => redraw()); }
  if (k === 'reboard') { delete RD.boards[boardK(rkFmt(), RD.season)]; return redraw('fmt'); }
}

/* ---------- a made-up player for local work and tools/ranked-check.mjs ---------- */
let DEMO = null;
export async function initRanked(g, call) { G = g; CALL = call; const k = Q.get('rk'); if (RK_ON && k) { const d = await import('../tools/ranked-demo.mjs'); DEMO = d.demo(k); G.signedIn = () => !DEMO.guest; RD.me = undefined; RD.boards = {}; self.__lrRk = { set: n => { DEMO = d.demo(n); RD.me = undefined; RD.boards = {}; RD.season = 0; }, RD, seasonEnd, seasonDue, demo: () => DEMO, matches: d.MATCHES }; } }
export const demoOn = () => DEMO;
