/* Viewable player profiles (Zack approved the flow 2026-12-10: "approved build it dttp"; play/mockups/player-profile ?o=b|a2|c2|mine|edit).
   Tap a player anywhere (Ranks, Friends, Recent players, a room seat) -> the quick card (B: a bottom sheet on phones, a pop-up on computers);
   See full profile -> the Player page (A, screen s-player); View player card -> their player card (C2). Your own: Your card (MINE) with
   Edit card -> the editor (EDIT): pick your title and up to 4 earned badges; level, stats and decks fill in by themselves.
   Data: GET /player?name= on the accounts Worker (public, more when signed in); saves: POST /me/card. Markup uses the mock-up's classes with
   the f- prefix (css/friends.css for the shared pieces, css/player.css for these). */
import { knownCard, frameUrl } from './player-cards.js?v=1277&b=1798868486';
import { skillGrid, skillBest } from './skills-ui.js?v=1277&b=1798868486';
import { GI } from './xpicons.js?v=1277&b=1798868486';
import { askAgain } from './retry.js?v=1277&b=1798868486';
import { BADGES as ALL_BADGES, RANKS, xpRank, xpLooks } from './xp.js?v=1277&b=1798868486';
import { TOURNEY_ON } from './tournament-run.js?v=1277&b=1798868486';
const BADGES = TOURNEY_ON ? ALL_BADGES : Object.fromEntries(Object.entries(ALL_BADGES).filter(([id]) => !id.startsWith('tr_')));   // the Champion titles come with tournaments

let G = null;
const PP = { name: '', d: null, err: '', view: 'page', tab: 'overview', menu: false, ed: null, back: null, busy: 0 };
addEventListener('lr:owned', () => CACHE.clear());
const CACHE = new Map();   // name (lower case) -> { at, d }: one read a minute per player
const esc = s => G.esc(String(s == null ? '' : s));
const pfx = h => h.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.split(/\s+/).filter(Boolean).map(x => 'f-' + x).join(' ') + '"');
const LU = {
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  back: '<path d="m15 18-6-6 6-6"/>', chev: '<path d="m9 18 6-6-6-6"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  decks: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  duel: '<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 013 5.172V3h2.172a2 2 0 011.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0118.828 3H21v2.172a2 2 0 01-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>',
  ranks: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  prof: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  userminus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="22" x2="16" y1="11" y2="11"/>',
  usercheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  chevd: '<path d="m6 9 6 6 6-6"/>', swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  idcard: '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  maxi: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>' };
const lu = (k, cls = 'ic', sty = '') => `<svg viewBox="0 0 24 24" class="${cls}" ${sty ? `style="${sty}"` : ''}>${LU[k] || ''}</svg>`;
const ico = k => `<svg viewBox="0 0 512 512"><path d="${GI[k] || ''}"/></svg>`;

/* ---------- data ---------- */
const signedIn = () => !!(G && G.signedIn && G.signedIn());
const myName = () => (TEST && TEST.me) || (G.userName && G.userName()) || '';
async function call(path, body) {
  const A = G && G.acct; if (!A) return null; const tok = signedIn() ? await A.token().catch(() => null) : null;
  try { const r = await askAgain(() => fetch(A.API + path, { method: body ? 'POST' : 'GET', headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }), !body);
    const j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return null; }
}
async function fetchP(name, fresh) {
  const k = String(name).toLowerCase(), c = CACHE.get(k); if (!fresh && c && Date.now() - c.at < 60e3) return c.d;
  if (TEST) { const d = TEST.players[k]; return d ? { ...JSON.parse(JSON.stringify(d)), status: 200 } : { status: 404, error: 'No player by that name.' }; }
  const j = await call('/player?gx=1&name=' + encodeURIComponent(name)); if (j && j.status === 200) CACHE.set(k, { at: Date.now(), d: j }); return j;
}
let TEST = null;   // testing only (__lr.player.test): fixed players, no server

/* ---------- pieces ---------- */
const RV = xpLooks([['r1', 'p1'], ['r2', 'p2'], ['r3', 'bonus'], ['r4', 'high'], ['r5', 'boss'], ['r6', 'hof']]);
const rv = d => RV[d.rank] || RV[xpRank(d.level || 1)] || RV.Duelist;
const pfpSt = id => id && G.pfp ? G.pfp.style(id) : '';
const nmH = d => lrFdr.name(d, esc(d.username)), rkC = d => self.lrRkChip ? self.lrRkChip(d.rk) : '', seaT = d => d.st && self.lrRkTitle ? self.lrRkTitle(d.st) : '';   // ranked (js/ranked.js)
const frame = (d, s, chip = 1) => { const v = rv(d), st = pfpSt(d.pfp); return d.fdr ? `<div class="fr" ${lrFdr.ring(s)} style="--s:${s}px">${lrFdr.pic(st)}</div>` : `<div class="fr ${v[0]}" style="--s:${s}px"><div class="ring"><i${st ? ` style="${st}"` : ''}></i></div>${chip ? `<div class="chip">${ico(v[1])}</div>` : ''}</div>`; };
const BR = id => (BADGES[id] || ['', 'c'])[1], BN = id => (BADGES[id] || ['Rookie'])[0];
const bIcon = id => (G.badgeIcon ? G.badgeIcon(id) : '') || 'p1';
const ttlH = (id, dark, fs) => `<span class="${dark ? 'tdk' : 'tlt'} rc-${BR(id)}"${fs ? ` style="font-size:${fs}px"` : ''}>${esc(BN(id))}</span>`;
const badge = (id, small) => `<div class="bdg ${BR(id)}"><span class="bi"${small ? ' style="width:42px;height:42px"' : ''}>${ico(bIcon(id))}</span><span class="bn">${esc(BN(id))}</span></div>`;
const sbx = (k, v, sub, dk) => `<div class="sbx ${dk ? 'dk' : ''}"><small>${k}</small><b>${v}</b>${sub ? `<i>${sub}</i>` : ''}</div>`;
const sec = (t, r = '') => `<div class="sh"><span class="cap">${t}</span>${r}</div>`;
const num = n => Number(n || 0).toLocaleString('en-US');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const since = (t, up) => { const d = new Date(t); if (isNaN(d)) return ''; const s = MON[d.getMonth()] + ' ' + d.getFullYear(); return up ? s.toUpperCase() : s; };
const dayS = t => { const d = new Date(t); if (isNaN(d)) return ''; const n = new Date(); if (d.toDateString() === n.toDateString()) return 'Today'; n.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? 'Yesterday' : MON[d.getMonth()] + ' ' + d.getDate(); };
const FMT = { goat: 'Goat', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT', pc: 'Perfect Circle', 'perfect-circle': 'Perfect Circle' };
const FMT_S = { goat: 'Goat', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT', pc: 'PC' };   // where the full name doesn't fit
const fmtN = f => FMT[String(f || '').toLowerCase()] || (f ? String(f)[0].toUpperCase() + String(f).slice(1) : '');
// a friend's online dot comes from the Friends socket; anyone else shows none
const status = d => (d.id && G.friends && d.rel === 'friends' ? G.friends.status(d.id) : 'off');
const onl = (d, light) => { const s = status(d); return s === 'off' ? '' : `<span class="onl"${light ? ' style="color:#2f8a5a"' : ''}><span class="dot ${s === 'duel' ? 'duel' : 'on'} sm"></span>${s === 'duel' ? 'In a duel' : light ? 'Online now' : 'Online'}</span>`; };
const lvlLine = (d, light) => `<div class="lvl"${light ? ' style="color:#7a6250"' : ''}>Lv <b${light ? ' style="color:#2a1c12"' : ''}>${d.level}</b> &nbsp;·&nbsp; ${esc(d.rank)}</div>`;
const nextRank = d => { const n = RANKS.find(([, from]) => from > d.level); return n ? `${n[1] - d.level} level${n[1] - d.level === 1 ? '' : 's'} to ${n[0]}` : 'Top rank'; };
const res = a => `<div class="res">${a.map(x => `<span data-lg="wl" class="${x === 'W' ? 'w' : 'l'}">${x}</span>`).join('')}</div>`;
const vsBlock = (d, big) => { const v = d.vs || { w: 0, l: 0, last: [] }; return `<div class="vs"><span class="gi" style="width:${big ? 44 : 40}px;height:${big ? 44 : 40}px">${lu('swords', '')}</span><div style="flex:1;min-width:0"><div class="cap" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">You vs ${esc(d.username)}</div><div style="display:flex;align-items:center;gap:10px;margin-top:2px"><span class="sc">${v.w}<span style="color:#b9a688">-</span>${v.l}</span>${v.last.length ? res(v.last) : '<span class="mono" style="font-size:11px;color:#7a6250">No online duels yet</span>'}</div></div></div>`; };
const privNote = `<span class="priv">${lu('lock', '')}List kept private</span>`;
const deckThumb = (dk, w = 34, h = 50) => { const id = G.deckFace ? G.deckFace(dk.fmt, dk.name) : null; return id ? `<span class="cd" style="width:${w}px;height:${h}px;background-image:url(img/${id}.webp)"></span>` : `<span class="gi" style="width:${w}px;height:${h}px;border-radius:5px">${lu('decks', '')}</span>`; };
const deckRow = (dk, st = '') => `<div class="dck"${st ? ` style="${st}"` : ''}>${deckThumb(dk)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(dk.name)}</div><div class="mono" style="font-size:11px;color:#7a6250">${esc(fmtN(dk.fmt))} · ${num(dk.n)} duels · ${dk.winRate}%</div></div>${privNote}</div>`;
// a best of three is one line with its game score (Zack queued it 2026-12-12: "count a best of three as one match, not each game"); r.score = [your games, theirs]
const rline = r => `<div class="rline"><em data-lg="tie" class="${r.result === 'win' ? 'w' : 'l'}">${r.result === 'win' ? 'Won' : r.result === 'loss' ? 'Lost' : r.result === 'open' ? 'No result' : 'Draw'}</em><div style="flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>${r.vs ? 'vs ' + esc(r.vs) : 'Online duel'}</b></div>${r.score ? `<span class="mono" style="flex:none;font-size:12px;font-weight:700;color:#7a6250" title="Best of three">${+r.score[0] || 0}-${+r.score[1] || 0}</span>` : ''}<span style="flex:1"></span><span class="rm">${esc(fmtN(r.fmt))} · ${dayS(r.at)}</span></div>`;
// only you see your online record and recent online duels (Zack queued it 2026-12-12: keep them private while online bugs and idle opponents get sorted)
const mine = d => d.rel === 'self';
const privPanel = (d, big) => `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 10px' : '12px 14px 10px'}">${sec('Online duels', `<span class="priv">${lu('lock', '')}Kept private</span>`)}${(d.decks || []).length ? `<div style="height:4px"></div>${sec('Most played decks')}${d.decks.map(x => deckRow(x)).join('')}` : d.decksHidden ? `<div style="height:4px"></div>${sec('Most played decks', `<span class="priv">${lu('lock', '')}Kept private</span>`)}<div style="height:6px"></div>` : '<div style="height:6px"></div>'}</div></div>`;
const st = d => d.stats || { duels: 0, wins: 0, losses: 0, winRate: 0, bestStreak: 0, playsMost: null, online: { w: 0, l: 0 } };
const plays = d => st(d).playsMost ? [fmtN(st(d).playsMost.fmt), st(d).playsMost.winRate + '% wins'] : ['—', 'no duels yet'];
const showB0 = d => (d.card && d.card.badges && d.card.badges.length ? d.card.badges : (d.earned || []).filter(b => b !== 'rookie').slice(-4).reverse()).slice(0, 4);
const showB = d => { const L = showB0(d); return L.length ? L : ['rookie']; };   // everyone has Rookie: a new player shows it, never "No badges yet" beside "1 of 35"
const nEarned = d => (d.earned || []).filter(b => b !== 'rookie').length + 1, nAll = () => Object.keys(BADGES).length;

/* the action keys: Add friend (by relation), Invite, ··· */
function addKey(d, h, fs = 16, flex = 1.3) {
  const s = `flex:${flex};height:${h}px;font-size:${fs}px`;
  if (!signedIn()) return `<button type="button" class="k o" data-p="signin" style="${s}">${lu('userplus')}Sign in to add</button>`;
  if (d.rel === 'friends') return `<span class="k d off" style="${s}">${lu('usercheck')}Friends</span>`;
  if (d.rel === 'out') return `<span class="k off" style="${s}">${lu('check')}Request sent</span>`;
  if (d.rel === 'in') return `<button type="button" class="k g" data-p="accept" style="${s}">${lu('usercheck')}Accept</button>`;
  return `<button type="button" class="k o" data-p="add" style="${s}">${lu('userplus')}Add friend</button>`;
}
const inviteOk = d => d.rel === 'friends' && status(d) === 'on';
const invKey = (d, h, fs = 16) => `<button type="button" class="k ${inviteOk(d) ? '' : 'off'}" data-p="invite" style="flex:1;height:${h}px;font-size:${fs}px">${lu('send')}Invite</button>`;
const moreKey = (h, on) => `<button type="button" class="k ik ${on ? 'o' : ''}" data-p="more" aria-label="More" style="height:${h}px;width:${h}px">${lu('more')}</button>`;
const acts = (d, h = 50, more = 1) => `<div style="display:flex;gap:10px;width:100%">${addKey(d, h)}${invKey(d, h)}${more ? moreKey(h, PP.menu) : ''}</div>`;
// d: the open player. Remove friend sits here as well as in the Friends list (a player's idea, I-2936, 2026-12-29: "I can only block a added friend but not remove it")
const menuRows = d => `<button type="button" class="mrow" data-p="copy">${lu('copy', '')}Copy username</button>${signedIn() ? `${d && d.rel === 'friends' ? `<button type="button" class="mrow" data-p="unfriend">${lu('userminus', '')}Remove friend</button>` : ''}<button type="button" class="mrow" data-p="report">${lu('flag', '')}Report player</button><button type="button" class="mrow red" data-p="block">${lu('ban', '')}Block</button>` : ''}`;

/* a card opened from a format's leaderboard shows that format's record and deck (a player's ask, 2026-12-21); null everywhere else, and
   with an older server that doesn't send it */
const inFmt = (d, f) => f && d.byFmt ? { fmt: f, duels: 0, wins: 0, winRate: 0, deck: null, ...d.byFmt[f] } : null;

/* ---------- the player card (option C): the player as their own trading card ---------- */
// the nine skill levels: yours from the game itself (a duel you just finished is in), another player's as the server sent them; none from an older server
const skOf = d => { const lv = d.rel === 'self' && !(d.sk && TEST) && self.lrSkills ? self.lrSkills.levels() : d.sk && d.sk.lv; return Array.isArray(lv) && lv.length === 9 ? lv.map(l => +l || 1) : null; };
const skTop = d => { const lv = skOf(d); return lv && lv.some(l => l > 1) ? skillBest(lv) : ''; };   // on the front once one is past level 1
/* the back of the card: the nine skills, in the card's own frame (Zack, 2026-12-31; mock-up mockups/skills/final2) */
function cardBack(w, d) { const lv = skOf(d), look = knownCard(d.card && d.card.look); if (!lv) return '';
  return look === 'classic' ? `<div class="pcd skbk ${rv(d)[0]}"${d.fdr ? ' data-fdc' : ''} style="--w:${w}px"><div class="nb"><b>${nmH(d)}</b><span class="att" style="font-size:calc(var(--u)*12)">${d.level}</span></div><!--sk--></div>`
    : `<div class="nc skbk" data-look="${look}" style="--w:${w}px"><img class="ncf" src="${frameUrl(look, w < 150)}" alt="" draggable="false"><div class="ncn"><b>${nmH(d)}</b></div><div class="ncl"${d.level > 999 ? ' data-w' : ''}><small>LV</small>${d.level}</div><!--sk--></div>`; }
const SKM = /<!--sk(t?)-->/g, skIn = (h, d) => h.replace(SKM, (_, t) => t ? skTop(d) : skillGrid(skOf(d)));   // after pfx(): the skill parts keep their own class names
function pcard(w, d, o = {}) {
  const look = knownCard(o.look || (d.card && d.card.look)); if (look !== 'classic') return newCard(w, d, look, o);
  const S = st(d), b = o.badges || showB(d), stars = Math.max(1, Math.min(5, (d.stars || 0) + 1)), art = pfpSt(('art' in o ? o.art : (d.card && d.card.art)) || d.pfp), t = o.title || d.title || 'rookie';   // the card's own art, else the profile picture
  const pm = S.playsMost, fav = (d.decks || [])[0];
  const F = inFmt(d, o.fmt);
  const eff = F ? (F.duels ? `<b>${esc(fmtN(F.fmt))}</b>: ${num(F.wins)} win${F.wins === 1 ? '' : 's'} in ${num(F.duels)} duel${F.duels === 1 ? '' : 's'} (${F.winRate}% wins).${F.deck ? ` Favorite deck: <b>${esc(F.deck.name)}</b>.` : ''}` : `No ${esc(fmtN(F.fmt))} duels yet.`) : S.duels ? `Plays <b>${esc(fmtN(pm && pm.fmt))}</b> most (${pm ? pm.winRate : 0}% wins).${fav ? ` Favorite deck: <b>${esc(fav.name)}</b>.` : ''}${S.bestStreak ? ` Best run: ${S.bestStreak} win${S.bestStreak === 1 ? '' : 's'} in a row.` : ''}` : 'No duels yet. Their stats fill in as they play.';
  return `<div class="pcd ${rv(d)[0]}"${d.fdr ? ' data-fdc' : ''} style="--w:${w}px">${d.fdr ? '<i data-fdk></i><i data-fdk></i>' : ''}<div class="nb"><b>${nmH(d)}</b><span class="att" style="font-size:calc(var(--u)*12)">${d.level}</span></div>
  <div class="lvs"><span>${esc(String(d.rank).toUpperCase())}</span><i>${'<u></u>'.repeat(stars)}</i></div>
  <div class="artb"${art ? ` style="${art}"` : ''}>${!art ? `<span class="noart">${lu('prof', '')}</span>` : ''}${o.online ? `<span class="onp"><span class="dot on" style="width:9px;height:9px;border-width:1.5px"></span>ONLINE</span>` : ''}${d.rk && self.lrRkChip && self.lrRkChip(d.rk) ? `<img data-rkc src="assets/ranked/b${d.rk.rank}s.webp" alt="${esc(d.rk.name)}">` : ''}<!--skt--><div class="st"></div></div>
  <div class="code"><span>LR-PLYR-${String(d.level).padStart(3, '0')}</span><span>SINCE ${since(d.since, 1)}</span></div>
  <div class="tx"><div class="tl">[ ${esc(d.rank)} / ${d.fdr ? lrFdr.title() : (!o.title && seaT(d)) || `<span class="rc-${BR(t)}">${esc(BN(t))}</span>`} ]</div>
    <div class="eff">${eff}</div>
    <div class="bdr">${b.map(k => `<span class="bi bdg ${BR(k)}">${ico(bIcon(k))}</span>`).join('')}${o.slots ? '<span class="bi emp"></span>'.repeat(Math.max(0, 4 - b.length)) : ''}<span class="mono" style="font-size:calc(var(--u)*10);color:#7a6250;align-self:center;margin-left:auto">${nEarned(d)}/${nAll()}</span></div>
    <div class="ad"><span>WINS/${num((F || S).wins)}</span><span>DUELS/${num((F || S).duels)}</span></div></div></div>`;
}

/* ---------- the new designs (Zack, 2026-12-31; mock-up mockups/player-cards): one layout, a frame of its own for each. The line about the format and deck
   sits where the three best skills go once Skills is in ---------- */
function newCard(w, d, look, o = {}) {
  const S = st(d), F = inFmt(d, o.fmt), b = o.badges || showB(d), t = o.title || d.title || 'rookie', stars = Math.max(1, Math.min(5, (d.stars || 0) + 1)), art = pfpSt(('art' in o ? o.art : (d.card && d.card.art)) || d.pfp), pm = S.playsMost, dk = F ? F.deck : (d.decks || [])[0], R = F || S;
  const cell = (n, l) => `<div><b>${n}</b><small>${l}</small></div>`;
  return `<div class="nc" data-look="${look}" style="--w:${w}px"><div class="nca"${art ? ` style="${art}"` : ''}>${art ? '' : `<span class="noart">${lu('prof', '')}</span>`}</div><div class="ncr"><span>${esc(d.rank)}</span><i>${'<u></u>'.repeat(stars)}</i></div><img class="ncf" src="${frameUrl(look, w < 150)}" alt="" draggable="false">
    ${o.online ? `<span class="onp"><span class="dot on" style="width:9px;height:9px;border-width:1.5px"></span>ONLINE</span>` : ''}${d.rk && self.lrRkChip && self.lrRkChip(d.rk) ? `<img class="ncq" src="assets/ranked/b${d.rk.rank}s.webp" alt="${esc(d.rk.name)}">` : ''}
    <div class="ncn"><b>${nmH(d)}</b></div><div class="ncl"${d.level > 999 ? ' data-w' : ''}><small>LV</small>${d.level}</div>
    <div class="nct"><b>${d.fdr ? lrFdr.title() : (!o.title && seaT(d)) || esc(BN(t))}</b><span>Since ${since(d.since)}</span></div>
    <div class="nce">${skTop(d) ? '<!--skt-->' : R.duels ? `<span>Plays <b>${esc(fmtN(F ? F.fmt : pm && pm.fmt))}</b></span>${dk ? `<span>Favorite deck: <b>${esc(dk.name)}</b></span>` : ''}` : '<span>No duels yet</span>'}</div>
    <div class="ncd">${cell(num(R.duels), 'Duels')}${cell(R.winRate + '%', 'Wins')}${cell(num(S.bestStreak || 0), 'Best streak')}</div>
    <div class="ncb"><div>${b.map(k => `<span class="bi bdg ${BR(k)}">${ico(bIcon(k))}</span>`).join('')}${o.slots ? '<span class="bi emp"></span>'.repeat(Math.max(0, 4 - b.length)) : ''}</div><small>${nEarned(d)} of ${nAll()} badges</small></div></div>`;
}
/* your own card in any design, for Collection: your details once they're here, else your name, level and picture */
const myPfp = () => { try { return JSON.parse(localStorage.getItem('lrplay:pfp')) || ''; } catch { return ''; } };   // the picked picture's id: lrMe().pic is a finished style, not an id
const mineNow = () => { const n = myName(), c = n && (TEST ? TEST.players[n.toLowerCase()] : CACHE.get(n.toLowerCase())?.d); if (c) return c; const me = self.lrMe ? self.lrMe() : { level: 1 }, lv = me.level || 1; return { username: n || 'Guest', level: lv, rank: xpRank(lv), stars: Math.floor(lv % 10 / 2.5), title: 'rookie', since: Date.now(), pfp: myPfp(), earned: ['rookie'], rel: 'self' }; };
const cardIn = (w, look) => { const d = mineNow(); return `<span class="ppx pcw">${skIn(pfx(pcard(w, d, { look })), d)}</span>`; };
const loadMine = async () => { const n = myName(); return n ? fetchP(n) : null; }, gotMine = () => !myName() || !!(TEST ? TEST.players[myName().toLowerCase()] : CACHE.get(myName().toLowerCase()));
async function useCard(look) {
  const n = myName(); if (!n) return G.signIn && G.signIn(), false;
  const j = TEST ? { status: 200, look } : await call('/me/card-look', { look });
  if (!j || j.status !== 200) { G.toast((j && j.error) || "Couldn't save your card. Try again."); return false; }
  for (const d of [CACHE.get(n.toLowerCase())?.d, PP.d && PP.d.rel === 'self' ? PP.d : null]) if (d) d.card = { ...(d.card || { badges: [], art: null }), look };
  return true;
}

/* ---------- B: the quick card ---------- */
function quickBody(d, big) {
  const S = st(d), P = plays(d), b = showB(d), self = d.rel === 'self', F = inFmt(d, Q && Q.fmt), dk = F ? F.deck : (d.decks || [])[0];
  return `<div style="display:flex;align-items:center;gap:14px">${frame(d, big ? 80 : 74)}<div style="flex:1;min-width:0"><div class="pname" style="font-size:22px">${nmH(d)}</div><div style="font-size:15px;font-weight:700">${d.fdr ? lrFdr.title() : seaT(d) || ttlH(d.title)}</div>${lvlLine(d, 1)}${rkC(d)}${onl(d, 1) ? `<div style="margin-top:3px">${onl(d, 1)}</div>` : ''}</div>${self ? '' : moreKey(44, PP.menu)}</div>
    <div class="st3" style="margin-top:14px">${F ? sbx(esc(FMT_S[F.fmt]) + ' duels', num(F.duels), `${num(F.wins)}-${num(F.duels - F.wins)}`, 1) + sbx('Win rate', F.winRate + '%', 'in ' + esc(FMT_S[F.fmt]), 1) + sbx('All formats', S.winRate + '%', `${num(S.duels)} duels`, 1) : sbx('Duels', num(S.duels), `${num(S.wins)}-${num(S.losses)}`, 1) + sbx('Win rate', S.winRate + '%', 'all formats', 1) + sbx('Plays', esc(P[0]), P[1], 1)}</div>
    ${skOf(d) ? `<button type="button" class="skq" data-p="skills"><span class="cap">Skills</span><span class="mono"><span>Total skill level</span> <b>${num(skOf(d).reduce((a, l) => a + l, 0))}</b></span>${lu('chev', 'ic')}</button>` : ''}
    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px"><span class="cap">Badges</span><span class="mono" style="font-size:11px;color:#7a6250">${nEarned(d)} of ${nAll()}</span></div>
    ${b.length ? `<div class="st4" style="margin-top:8px">${b.map(x => badge(x, 1)).join('')}</div>` : `<div class="mono" style="font-size:12px;color:#7a6250;margin-top:6px">No badges yet.</div>`}
    ${dk ? `<div style="border-top:2px solid #e2d6c2;margin-top:14px;padding-top:12px">${deckRow(dk, 'padding:0')}</div>` : ''}
    ${self ? `<div style="display:flex;gap:10px;margin-top:14px"><button type="button" class="k o" data-p="mine" style="flex:1;height:50px;font-size:16px">${lu('idcard')}Your player card</button></div>`
      : `<div style="display:flex;gap:10px;margin-top:14px">${addKey(d, 50)}${invKey(d, 50)}</div>`}
    <div style="display:flex;justify-content:center;gap:22px;margin-top:12px">${self ? '' : `<button type="button" class="lnk mono" data-p="mine">PLAYER CARD ›</button>`}<button type="button" class="lnk mono" data-p="full">SEE FULL PROFILE ›</button></div>`;
}

/* ---------- A: the Player page ---------- */
function head(d, big) {
  const S = d.level, pct = d.need ? Math.round(100 * d.into / d.need) : 100, onL = onl(d);
  return `<div class="dkp dkx"><div style="padding:${big ? '18px 20px' : '14px 16px'};display:flex;align-items:center;gap:${big ? 18 : 14}px">${frame(d, big ? 104 : 88)}
    <div style="flex:1;min-width:0"><div class="pname" style="font-size:${big ? 26 : 24}px">${nmH(d)}</div><div style="font-size:${big ? 18 : 17}px;font-weight:700">${d.fdr ? lrFdr.title(1) + lrFdr.chip : seaT(d) || ttlH(d.title, 1)}</div>${lvlLine(d)}${rkC(d)}<div style="display:flex;gap:12px;margin-top:4px">${onL}<span class="lvl" style="font-size:11px">Since ${since(d.since)}</span></div></div></div>
    <div style="padding:0 ${big ? 20 : 16}px ${big ? 18 : 14}px"><div class="mono" style="display:flex;justify-content:space-between;font-size:10.5px;color:#b9a688;margin-bottom:4px"><span>LEVEL ${S}</span><span>${nextRank(d)}</span></div><div style="height:9px;border-radius:5px;background:#120c08;border:2px solid #4a3c31;overflow:hidden"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#2f8a80,#5fc4b8)"></div></div><button type="button" class="k" data-p="card" style="width:100%;margin-top:${big ? 14 : 12}px;height:46px;font-size:16px">${lu('idcard')}${d.rel === 'self' ? 'Your player card' : 'View player card'}${lu('chev', 'ic', 'margin-left:auto;width:18px;height:18px;stroke:#7a6250')}</button></div></div>`;
}
const pActs = (d, big) => d.rel === 'self' ? `<div style="display:flex;gap:10px"><button type="button" class="k o" data-p="edit" style="flex:1;height:${big ? 48 : 50}px;font-size:16px">${lu('pencil')}Edit card</button></div>`
  : `<div style="display:flex;gap:10px">${addKey(d, big ? 48 : 50)}${invKey(d, big ? 48 : 50)}${moreKey(big ? 48 : 50, PP.menu && !G.MOBILE)}</div>`;
const statsPanel = (d, big) => { const S = st(d), P = plays(d); return `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 16px' : '12px 14px 14px'}">${sec('Record', `<span class="mono" style="font-size:11px;color:#7a6250">All formats</span>`)}
  <div class="${big ? 'st4' : 'st2'}" style="margin-top:4px">${sbx('Duels', num(S.duels), `${num(S.wins)}-${num(S.losses)}`)}${sbx('Win rate', S.winRate + '%', 'online + CPU')}${sbx('Best streak', S.bestStreak, 'in a row')}${sbx(big ? 'Favorite' : 'Plays most', esc(P[0]), P[1])}</div></div></div>`; };
// every rank held, on the full page only (Zack, 2026-12-23): the chip under the name shows one. ranked.js draws the badges
const ranksPanel = (d, big) => { const L = self.lrRkChip && Array.isArray(d.rks) && d.rks.length > 1 ? d.rks : [], c = L.map(r => self.lrRkChip(r)); return !c[0] ? '' : `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 16px' : '12px 14px 14px'}">${sec('Ranked', '<span class="mono" style="font-size:11px;color:#7a6250">This season</span>')}<div data-rks>${c.join('')}</div></div></div>`; };
const vsPanel = (d, big) => d.rel === 'self' || !d.vs ? ''   /* signed out: no head-to-head to show */ : `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px' : '12px 14px'}">${vsBlock(d, big)}</div></div>`;
const badgesPanel = (d, big, all) => { const L = all ? ['rookie', ...(d.earned || []).filter(b => b !== 'rookie')] : showB(d);
  return `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 16px' : '12px 14px 14px'}">${sec(all ? 'Badges' : 'Showcase', `<span class="mono" style="font-size:11px;color:#7a6250">${nEarned(d)} of ${nAll()} earned</span>`)}${L.length ? `<div class="st4" style="margin-top:8px;row-gap:14px${all && big ? ';grid-template-columns:repeat(7,minmax(0,1fr))' : ''}">${L.map(b => badge(b)).join('')}</div>` : '<div class="mono" style="font-size:12px;color:#7a6250;margin-top:6px">No badges yet.</div>'}</div></div>`; };
const onlinePanel = (d, big) => { const O = st(d).online || { w: 0, l: 0 }, R = d.recent || [];
  return `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 10px' : '12px 14px 10px'}">${sec('Recent online duels', `<span class="mono" style="font-size:11px;color:#7a6250">${O.w}-${O.l} online</span>`)}${R.length ? R.map(rline).join('') : '<div class="mono" style="font-size:12px;color:#7a6250;padding:6px 0 8px">No online duels yet.</div>'}</div></div>`; };
const decksPanel = d => (d.decks || []).length ? `<div class="pn"><div class="pb" style="padding:12px 14px 8px">${sec('Most played decks')}${d.decks.map(x => deckRow(x)).join('')}</div></div>` : '';

/* ---------- the editor (EDIT): your title and up to 4 badges ---------- */
const edOf = d => ({ title: d.title || 'rookie', badges: showB(d).slice(), art: (d.card && d.card.art) || null });
// the card's art (Zack, 2026-12-10): its own card, or the profile picture
const artRow = (d, E) => { const id = E.art || d.pfp, stl = pfpSt(id);
  return `${sec('Card art', `<span class="mono" style="font-size:11px;color:#7a6250">${E.art ? 'Its own art' : 'Same as your profile picture'}</span>`)}<div class="artrow"><i class="artth"${stl ? ` style="${stl}"` : ''}></i><div style="display:flex;flex-wrap:wrap;gap:8px;flex:1;min-width:0"><button type="button" class="k o sm" data-p="art">${lu('image')}Change art</button>${E.art ? `<button type="button" class="k sm" data-p="artclear">Use profile picture</button>` : ''}</div></div>`; };
function edBody(d, cols, bcols) {
  const E = PP.ed, got = new Set(['rookie', ...(d.earned || [])]), all = Object.keys(BADGES), rk = { m: 0, l: 1, e: 2, r: 3, c: 4 };
  const ord = all.slice().sort((a, b) => (got.has(b) ? 1 : 0) - (got.has(a) ? 1 : 0) || rk[BR(a)] - rk[BR(b)]);
  const titles = ord.filter(id => got.has(id)).concat(G.champTitles ? G.champTitles() : []), locked = ord.filter(id => !got.has(id) && id !== 'rookie').slice(0, cols === 2 ? 2 : 4);
  const how = id => (G.badgeHow ? G.badgeHow(id) : '') || '';
  const tch = (id, lk) => lk ? `<div class="tch lk">${lu('lock', 'lki')}<div style="min-width:0"><div class="nm2">${esc(BN(id))}</div><small>${esc(how(id))}</small></div></div>`
    : `<button type="button" class="tch ${E.title === id ? 'on' : ''}" data-et="${id}"><span class="rd"></span><div class="nm2 rc-${BR(id)}">${esc(BN(id))}</div></button>`;
  const bp = id => { const i = E.badges.indexOf(id), lk = !got.has(id); return `<button type="button" class="bp ${i >= 0 ? 'on' : ''} ${lk ? 'lk' : ''}" data-eb="${id}"${lk ? ' aria-disabled="true"' : ''}>${i >= 0 ? `<span class="ck">${i + 1}</span>` : ''}${lk ? `<span class="lkb">${lu('lock', '')}</span>` : ''}${badge(id)}</button>`; };
  const bl = ord.filter(id => id !== 'rookie');
  return `${artRow(d, E)}<div style="height:12px"></div>${sec('Title', `<span class="mono" style="font-size:11px;color:#7a6250">${ord.filter(id => got.has(id)).length} of ${all.length} earned</span>`)}<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:8px;margin-top:4px">${titles.map(id => tch(id)).join('')}${locked.map(id => tch(id, 1)).join('')}</div>
    <div class="sh" style="margin-top:14px"><span class="cap">Showcase badges</span><span class="cnt">${E.badges.length} of 4</span></div><div class="mono" style="font-size:11px;color:#7a6250;margin:-2px 0 4px">Tap to add or take off. Up to 4.</div><div style="display:grid;grid-template-columns:repeat(${bcols},minmax(0,1fr));gap:4px">${bl.map(bp).join('')}</div>`;
}
const autoLine = `<div class="auto">${lu('sparkles', '')}<span>Level, stats and decks fill in by themselves.</span></div>`;

/* ---------- the screen (s-player): page, card, mine, edit ---------- */
const BAR = o => `<!--bar${encodeURIComponent(JSON.stringify(o))}-->`;   // the shared top bar, filled in after pfx() (js/topbar.js)
const topB = (t, left, right, fs) => `<div class="tb">${left}<div class="ttl"${fs ? ` style="font-size:${fs}px"` : ''}>${t}</div>${right}</div>`;
const hk = (a, ic, lab) => `<button type="button" class="hk" data-p="${a}" aria-label="${lab}">${lu(ic, '')}</button>`;
const sp = '<span style="width:46px"></span>';
const flipKey = (d, wide) => skOf(d) ? `<button type="button" class="k" data-p="flip" style="${wide ? 'width:100%' : 'flex:1'};height:52px;font-size:17px">${PP.flip ? 'See card' : 'See skills'}</button>` : '';
function phoneHTML(d) {
  const V = PP.view;
  if (!d) return `${BAR({ title: 'Player', back: 'data-p="back"' })}<div class="body">${PP.err ? `<div class="pn"><div class="pb"><div style="font-weight:700;font-size:18px;margin-bottom:4px">Couldn't open this player</div><div class="mute">${esc(PP.err)}</div></div></div>` : '<div class="pn"><div class="pb"><div class="mute">Loading…</div></div></div>'}</div>`;
  if (V === 'edit') return `${topB('Edit card', `<button type="button" class="k sm" data-p="cancel">Cancel</button>`, `<button type="button" class="k o sm" data-p="save">${lu('check')}Save</button>`, 22)}
    <div class="edtop">${pcard(112, d, { badges: PP.ed.badges, title: PP.ed.title, art: PP.ed.art, slots: 1 })}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;padding-top:4px"><span class="cap" style="color:#ffb27a">Live preview</span><div style="color:#f3ead9;font-size:14px;line-height:1.4">Your card changes as you pick. Pick its art, a title and up to 4 badges.</div>${autoLine}</div></div>
    <div class="sheet ed edsh"><div class="grab"></div><div class="scroll edin" style="padding:4px 14px 14px">${edBody(d, 2, 5)}</div></div>`;
  if (V === 'card') { const self = d.rel === 'self', w = Math.max(220, Math.min(318, (G.stage.clientWidth || 390) - 72, Math.floor(((G.stage.clientHeight || 844) - (self || !skOf(d) ? 250 : 312)) / 1.47)));   // short phones: the card and its keys fit above the tab bar
    return `${BAR({ title: self ? 'Your card' : 'Player card', back: 'data-p="back"' })}<div class="body scroll"><div class="cardstage cs">${PP.flip && skOf(d) ? cardBack(w, d) : pcard(w, d, { online: status(d) !== 'off', slots: self, fmt: PP.fmt })}
      ${self ? `<div style="display:flex;gap:10px;width:100%">${flipKey(d)}<button type="button" class="k o" data-p="edit" style="flex:1;height:52px;font-size:17px">${lu('pencil')}Edit card</button></div><div class="mono" style="font-size:11px;color:#b9a688;text-align:center;line-height:1.5">This is what players see when they tap your name.</div>`
        : `${flipKey(d, 1)}${acts(d)}${signedIn() ? `<div class="mono" style="font-size:11px;color:#b9a688;text-align:center">${d.rel === 'friends' ? 'Remove friend, Report and Block' : 'Report and Block'} are under ···</div>` : ''}`}</div></div>`; }
  const T = PP.tab === 'online' && !mine(d) ? 'overview' : PP.tab, tabs = `<div class="ptabs5" data-lrtabs="light" role="tablist">${[['overview', 'Overview'], ['badges', 'Badges'], ...(mine(d) ? [['online', 'Online']] : [])].map(([k, n]) => `<button type="button" role="tab" aria-selected="${T === k}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  const panels = T === 'badges' ? badgesPanel(d, 0, 1) : T === 'online' ? onlinePanel(d) + decksPanel(d) : statsPanel(d) + ranksPanel(d) + vsPanel(d) + badgesPanel(d) + (mine(d) ? '' : privPanel(d));
  return `${BAR({ title: d.rel === 'self' ? 'Your profile' : 'Player', back: 'data-p="back"' })}<div class="body scroll" style="gap:12px">${head(d)}${pActs(d)}${tabs}${panels}</div>`;
}
// computers: the page's own height above the community bar, in the page's 1280-wide units
const webH = () => { const h = host(); return h && h.clientHeight ? h.clientHeight / 1.5 : 641; };   // the page is drawn at 1.5 (css/friends.css .f-wz)
function webHTML(d) {
  const V = PP.view, crumb = esc(PP.crumb || 'Player');
  const top = (t, right = '') => BAR({ title: t, back: 'data-p="back"' });
  if (!d) return `<div class="wstripe"></div><div class="wz">${top('Player')}<div class="wload" style="position:absolute;left:28px;top:104px;width:520px"><div class="pn"><div class="pb"><div style="font-weight:700;font-size:20px;margin-bottom:4px">${PP.err ? "Couldn't open this player" : 'Loading…'}</div><div class="mute">${esc(PP.err || '')}</div></div></div></div></div>`;
  if (V === 'edit') return `<div class="wstripe"></div><div class="wz"><div class="wtop" style="right:28px"><div style="flex:1"><div class="cap" style="color:#ff8a3d">Profile · Your card</div><div class="ttl">Edit player card</div></div><button type="button" class="k" data-p="cancel">Cancel</button><button type="button" class="k o" data-p="save">${lu('check')}Save</button></div>
    <div class="wleft" style="position:absolute;left:28px;top:104px;width:380px;display:flex;flex-direction:column;align-items:center;gap:12px"><span class="cap" style="color:#ffb27a;align-self:flex-start">Live preview</span>${pcard(330, d, { badges: PP.ed.badges, title: PP.ed.title, art: PP.ed.art, slots: 1 })}<div style="align-self:stretch">${autoLine}</div></div>
    <div class="pn scroll wed" style="position:absolute;left:436px;right:28px;top:104px"><div class="pb" style="padding:14px 20px 16px">${edBody(d, 4, 9)}</div></div></div>`;
  if (V === 'card') { const self = d.rel === 'self', w = Math.max(240, Math.min(330, Math.floor((webH() - 208) / 1.46)));   // the card, Close and its keys all fit above the community bar (a player's report, 2026-12-28)
    return `<div class="wstripe"></div><div class="wz">${top('Player')}<div class="wdim" style="background:rgba(10,6,4,.7)"></div>
    <div style="position:absolute;left:50%;margin-left:${skOf(d) ? -w - 15 : -200}px;width:${skOf(d) ? w * 2 + 30 : 400}px;top:74px;z-index:7;display:flex;flex-direction:column;align-items:center;gap:14px">
      <div style="display:flex;width:100%;justify-content:space-between;align-items:center"><span class="cap" style="color:#ffb27a">${self ? 'Your card' : 'Player card'}</span><button type="button" class="k sm" data-p="back" style="height:40px">${lu('x')}Close</button></div>
      <div style="display:flex;gap:30px">${pcard(w, d, { online: status(d) !== 'off', slots: self, fmt: PP.fmt })}${cardBack(w, d)}</div>${self ? `<button type="button" class="k o" data-p="edit" style="width:${skOf(d) ? 340 : 400}px;height:50px;font-size:16px">${lu('pencil')}Edit card</button>` : `<div style="width:400px">${acts(d)}</div>`}</div>${PP.menu && !self ? webMenu() : ''}</div>`; }
  const T = PP.tab === 'online' && !mine(d) ? 'overview' : PP.tab, left = `<div class="pn"><div class="pb" style="padding:10px 12px">${[['overview', 'Overview'], ['badges', 'Badges'], ...(mine(d) ? [['online', 'Online duels']] : [])].map(([k, n]) => `<button type="button" class="wtab ${T === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div></div>`;
  const right = T === 'badges' ? `<div style="grid-column:1/3">${badgesPanel(d, 1, 1)}</div>`
    : T === 'online' ? `<div>${onlinePanel(d, 1)}</div><div>${decksPanel(d)}</div>`
    : `<div style="grid-column:1/3">${statsPanel(d, 1)}</div><div style="display:flex;flex-direction:column;gap:16px">${ranksPanel(d, 1)}${vsPanel(d, 1)}${badgesPanel(d, 1)}</div>${mine(d) ? '' : privPanel(d, 1)}<div class="pn"${mine(d) ? '' : ' hidden'}><div class="pb" style="padding:14px 20px 10px">${sec('Recent online duels')}${(d.recent || []).length ? d.recent.map(rline).join('') : '<div class="mono" style="font-size:12px;color:#7a6250;padding:6px 0 8px">No online duels yet.</div>'}${(d.decks || []).length ? `<div style="height:8px"></div>${sec('Most played decks')}${d.decks.map(x => deckRow(x)).join('')}` : ''}</div></div>`;
  return `<div class="wstripe"></div><div class="wz">${top(d.rel === 'self' ? 'Your profile' : 'Player', `<button type="button" class="k" data-p="home">Home</button><button type="button" class="k" data-p="ranks">Ranks</button>`)}
    <div class="wleft" style="position:absolute;left:28px;top:104px;width:400px;display:flex;flex-direction:column;gap:14px">${head(d, 1)}${pActs(d, 1)}${left}</div>
    <div class="scroll wright" style="position:absolute;left:452px;right:18px;top:104px;padding-right:10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-content:start">${right}</div>${PP.menu ? webMenu() : ''}</div>`;
}
const webMenu = () => `<div class="wcatch" data-p="menux"></div><div class="pop" id="ppPop" style="width:300px"><div style="padding:8px 10px 2px">${menuRows(PP.d)}</div></div>`;
const phoneMenu = () => `<div class="dim" data-p="menux" style="z-index:8"></div><div class="sheet" id="ppSheet" style="z-index:9"><div class="grab"></div><div style="padding:8px 16px 26px">${menuRows(PP.d)}<button type="button" class="k" data-p="menux" style="width:100%;margin-top:12px;height:48px">Cancel</button></div></div>`;

/* ---------- painting ---------- */
const host = () => document.querySelector('#ppBody');
const onScreen = () => !!(G && G.cur && G.cur() === 'player');
function paint() {
  const h = host(); if (!h || !onScreen()) return; const M = G.MOBILE, d = PP.d;
  const sc = h.querySelector('.f-scroll'), top = sc ? sc.scrollTop : 0, ei = h.querySelector('.f-edin, .f-wed'), etop = ei ? ei.scrollTop : 0;
  h.className = 'frx ppx' + (M ? ' frm' : '') + (PP.view === 'edit' ? ' pped' : '');
  document.querySelector('#s-player').classList.add('fron');
  document.querySelector('#s-player').classList.toggle('frover', !!(M && (PP.menu || PP.view === 'edit')));
  h.innerHTML = self.lrBarIn(skIn(pfx((M ? phoneHTML(d) : webHTML(d)) + (M && PP.menu && d && d.rel !== 'self' ? phoneMenu() : '')), d), !M);
  const s2 = h.querySelector('.f-scroll'); if (s2 && top && !PP.fresh) s2.scrollTop = top; const e2 = h.querySelector('.f-edin, .f-wed'); if (e2 && etop) e2.scrollTop = etop; PP.fresh = 0;
  if (M) { const sh = h.querySelector('#ppSheet'); if (sh && G.sheetSwipe) G.sheetSwipe(sh, () => { PP.menu = false; paint(); }); }
  else placePop(h, '#ppPop');
}
// computers: the ··· menu opens under its key, kept on the page
function placePop(root, sel) {
  const pop = root.querySelector(sel), k = root.querySelector('[data-p="more"]'), wz = root.querySelector('.f-wz'); if (!pop || !k || !wz) return;
  const z = wz.getBoundingClientRect(), r = k.getBoundingClientRect(), sc = z.height / 720 || 1, ph = pop.offsetHeight || 180;
  let top = (r.bottom - z.top) / sc + 10; if (top + ph > webH() - 8) top = Math.max(8, (r.top - z.top) / sc - ph - 10);
  pop.style.left = Math.round(Math.min(z.width / sc - 310, Math.max(8, (r.right - z.left) / sc - 300))) + 'px'; pop.style.top = top.toFixed(1) + 'px';
}

/* ---------- the quick card (an overlay over whatever screen opened it) ---------- */
let Q = null;   // { name, d, err, anchor, menu }
function quickClose() { const e = document.querySelector('#ppQuick'); if (e) e.remove(); Q = null; }
function quickPaint() {
  if (!Q) return; let o = document.querySelector('#ppQuick'); const M = G.MOBILE, d = Q.d;
  if (!o) { o = document.createElement('div'); o.id = 'ppQuick'; G.stage.appendChild(o); o.addEventListener('click', onClick); G.S && G.S.play && G.S.play('open'); }
  o.className = 'frx ppx ppq' + (M ? ' frm' : '');
  const inner = d ? quickBody(d, !M) : `<div style="padding:18px 4px;font-weight:700;font-size:17px">${Q.err ? esc(Q.err) : 'Loading…'}</div>`;
  const menu = Q.menu && d ? (M ? `<div class="dim" data-p="qmenux" style="z-index:10"></div><div class="sheet" id="ppQSheet" style="z-index:11"><div class="grab"></div><div style="padding:8px 16px 26px">${menuRows(d)}<button type="button" class="k" data-p="qmenux" style="width:100%;margin-top:12px;height:48px">Cancel</button></div></div>`
    : `<div class="pop" id="ppQPop" style="width:280px;z-index:12"><div style="padding:8px 10px 2px">${menuRows(d)}</div></div>`) : '';
  if (M) o.innerHTML = pfx(`<div class="dim" data-p="qclose" style="z-index:8"></div><div class="sheet qsh" id="ppQ" style="z-index:9"><div class="grab"></div><div class="scroll" style="padding:12px 16px 26px;max-height:calc(100% - 20px)">${inner}</div></div>${menu}`);
  else {
    o.innerHTML = pfx(`<div class="wz"><div class="wdim" data-p="qclose" style="background:rgba(10,6,4,.35)"></div><div class="pn qpn" id="ppQ" style="width:420px;z-index:7"><div class="pb" style="padding:16px 20px 18px">${inner}</div></div><svg class="qarr" style="position:absolute;z-index:8" width="24" height="30" viewBox="0 0 24 30"><path d="M24 0 L2 15 L24 30 Z" fill="#f3ecdf" stroke="#1d130c" stroke-width="2"/></svg>${menu}</div>`);
    placeQuick(o);
  }
  if (M) { const sh = o.querySelector('#ppQ'); if (sh && G.sheetSwipe) G.sheetSwipe(sh, quickClose); const m2 = o.querySelector('#ppQSheet'); if (m2 && G.sheetSwipe) G.sheetSwipe(m2, () => { Q.menu = false; quickPaint(); }); }
}
// computers: the card sits beside the row that opened it (the mock-up's pop-up and its arrow), or centred when nothing opened it
function placeQuick(o) {
  const wz = o.querySelector('.f-wz'), pn = o.querySelector('#ppQ'), ar = o.querySelector('.f-qarr'); if (!wz || !pn) return;
  const z = wz.getBoundingClientRect(), sc = z.width / 1280 || 1, h = pn.offsetHeight || 460, a = Q.anchor && Q.anchor.isConnected ? Q.anchor.getBoundingClientRect() : null;
  let left, top, ay = null;
  if (a && a.width) { const ax = (a.right - z.left) / sc; ay = (a.top + a.height / 2 - z.top) / sc; left = ax + 22; if (left + 420 > 1270) { left = (a.left - z.left) / sc - 442; } top = ay - h / 2; }
  else { left = 640 - 210; top = 360 - h / 2; }
  left = Math.max(10, Math.min(1270 - 420, left)); top = Math.max(14, Math.min(706 - h, top));
  pn.style.left = left + 'px'; pn.style.top = top + 'px'; pn.style.position = 'absolute';
  if (ar) { if (ay == null || ay < top + 20 || ay > top + h - 20) ar.style.display = 'none'; else { const onLeft = a && left > (a.right - z.left) / sc; ar.style.left = (onLeft ? left - 22 : left + 418) + 'px'; ar.style.top = (ay - 15) + 'px'; ar.style.transform = onLeft ? '' : 'scaleX(-1)'; } }
  const mp = o.querySelector('#ppQPop'), mk = o.querySelector('[data-p="more"]');
  if (mp && mk) { const r = mk.getBoundingClientRect(); mp.style.left = Math.min(1270 - 280, (r.right - z.left) / sc - 280) + 'px'; mp.style.top = ((r.bottom - z.top) / sc + 8) + 'px'; }
}
async function quickOpen(name, anchor) {
  const fmt = (anchor && anchor.closest && anchor.closest('#rkPz') && G.boardFmt && G.boardFmt()) || '';
  if (!name) return; name = String(name); quickClose(); Q = { name, d: null, err: '', anchor, menu: false, fmt }; quickPaint();
  const j = await fetchP(name); if (!Q || Q.name !== name) return;
  if (j && j.status === 200) Q.d = j; else Q.err = (j && j.error) || "Can't reach the server right now.";
  quickPaint();
}

/* ---------- actions (the screen and the quick card share them) ---------- */
function onClick(e) {
  const t = e.target.closest('[data-tab]'); if (t && host() && host().contains(t)) { G.S && G.S.play && G.S.play('click'); PP.tab = t.dataset.tab; PP.menu = false; PP.fresh = 1; return paint(); }
  const et = e.target.closest('[data-et]'); if (et) { G.S && G.S.play && G.S.play('click'); PP.ed.title = et.dataset.et; return paint(); }
  const eb = e.target.closest('[data-eb]'); if (eb) { if (eb.getAttribute('aria-disabled') === 'true') { G.toast(`Earn ${BN(eb.dataset.eb)} to show it: ${(G.badgeHow && G.badgeHow(eb.dataset.eb)) || ''}`.replace(/: $/, '.')); return; }
    const id = eb.dataset.eb, L = PP.ed.badges, i = L.indexOf(id); G.S && G.S.play && G.S.play('click');
    if (i >= 0) L.splice(i, 1); else if (L.length >= 4) return G.toast('Up to 4 badges. Take one off first.'); else L.push(id);
    return paint(); }
  const b = e.target.closest('[data-p]'); if (!b) return; act(b.dataset.p, b, !!e.target.closest('#ppQuick'));
}
async function act(a, el, quick) {
  const S = G.S, ctx = quick ? Q : PP, d = ctx && ctx.d;
  if (a === 'qclose') { S && S.play && S.play('back'); return quickClose(); }
  if (a === 'qmenux') { Q.menu = false; return quickPaint(); }
  if (a === 'menux') { PP.menu = false; return paint(); }
  S && S.play && S.play('click');
  if (a === 'back') return back();
  if (a === 'home') return G.show('title');
  if (a === 'ranks') return G.show('ranks');
  if (a === 'full') { const n = Q.name, dd = Q.d; quickClose(); return open(n, { data: dd }); }
  if (a === 'mine') { const dd = Q.d, fmt = Q.fmt; quickClose(); return open(dd.username, { data: dd, view: 'card', fmt }); }
  if (a === 'skills') { const dd = Q.d, fmt = Q.fmt; quickClose(); open(dd.username, { data: dd, view: 'card', fmt }); PP.flip = 1; return paint(); }
  if (a === 'flip') { PP.flip = !PP.flip; return paint(); }
  if (a === 'card') { PP.view = 'card'; PP.menu = false; PP.fresh = 1; return paint(); }
  if (a === 'edit') { PP.ed = edOf(PP.d); PP.view = 'edit'; PP.fresh = 1; return paint(); }
  if (a === 'cancel') { PP.view = PP.edFrom || 'card'; PP.ed = null; return paint(); }
  if (a === 'save') return save();
  if (a === 'art' && PP.ed && G.pickArt) return G.pickArt({ title: 'Card art', sub: "Any card's art for your player card. Your profile picture stays the same.", cur: PP.ed.art || null, use: 'Use this art',
    clearLabel: 'Use my profile picture', onUse: id => { if (PP.ed) { PP.ed.art = String(id); paint(); } }, onClear: () => { if (PP.ed) { PP.ed.art = null; paint(); } } });
  if (a === 'artclear' && PP.ed) { PP.ed.art = null; return paint(); }
  if (a === 'more') { ctx.menu = !ctx.menu; return quick ? quickPaint() : paint(); }
  if (a === 'signin') { if (quick) quickClose(); return G.signIn && G.signIn(); }
  if (!d) return;
  const redraw = () => { CACHE.delete(d.username.toLowerCase()); if (quick) quickPaint(); else paint(); };
  if (a === 'copy') { ctx.menu = false; try { await navigator.clipboard.writeText(d.username); G.toast('Username copied.'); } catch (er) { G.toast('Their username is ' + d.username); } return redraw(); }
  if (a === 'report') { ctx.menu = false; redraw(); if (quick) quickClose(); return G.reportPlayer && G.reportPlayer(d.username); }
  if (a === 'invite') {
    if (d.rel !== 'friends') return G.toast(`Add ${d.username} as a friend to invite them.`);
    const s = status(d); if (s !== 'on') return G.toast(s === 'duel' ? `${d.username} is in a duel. Invite them after it.` : `${d.username} is offline.`);
    if (quick) quickClose(); return G.friends && G.friends.invitePlayer && G.friends.invitePlayer({ id: d.id, name: d.username, pfp: d.pfp, level: d.level, fdr: d.fdr });
  }
  if (ctx.busy) return; ctx.busy = 1;
  try {
    if (a === 'add') {
      const j = TEST ? { status: 200 } : await call('/friends/request', { name: d.username });
      if (!j || j.status !== 200) return G.toast((j && j.error) || "Couldn't send that request.");
      d.rel = j.accepted ? 'friends' : 'out'; G.toast(j.accepted ? `You and ${d.username} are friends now.` : `Request sent to ${d.username}.`); if (G.friends && G.friends.reload) G.friends.reload(); return redraw();
    }
    if (a === 'accept') {
      const j = TEST ? { status: 200 } : await call('/friends/respond', { id: d.id, accept: true });
      if (!j || j.status !== 200) return G.toast((j && j.error) || "Can't reach the server right now.");
      d.rel = 'friends'; G.toast(`You and ${d.username} are friends now.`); if (G.friends && G.friends.reload) G.friends.reload(); return redraw();
    }
    if (a === 'unfriend') {
      ctx.menu = false; redraw();
      if (!(await G.ask(`Remove ${d.username} from your friends?`, 'Remove'))) return;
      const j = TEST ? { status: 200 } : await call('/friends/remove', { id: d.id });
      if (!j || j.status !== 200) return G.toast((j && j.error) || "Can't reach the server right now.");
      d.rel = 'none'; CACHE.delete(d.username.toLowerCase()); G.toast(`${d.username} is no longer in your friends.`); if (G.friends && G.friends.reload) G.friends.reload(); return redraw();
    }
    if (a === 'block') {
      ctx.menu = false; redraw();
      if (!(await G.ask(`Block ${d.username}? They can't see your profile, add you or invite you. You can unblock them in Settings.`, 'Block'))) return;
      const j = TEST ? { status: 200 } : await call('/friends/block', { id: d.id });
      if (!j || j.status !== 200) return G.toast((j && j.error) || "Can't reach the server right now.");
      G.toast(`${d.username} is blocked.`); CACHE.delete(d.username.toLowerCase()); if (G.friends && G.friends.reload) G.friends.reload();
      if (quick) return quickClose(); return back(true);
    }
  } finally { ctx.busy = 0; }
}
async function save() {
  const d = PP.d, E = PP.ed; if (!d || !E || PP.busy) return; PP.busy = 1;
  try {
    const j = TEST ? { status: 200, title: E.title, badges: E.badges, art: E.art || null } : await call('/me/card', { title: E.title, badges: E.badges, art: E.art || null });
    if (!j || j.status !== 200) return G.toast((j && j.error) || "Couldn't save your card. Try again.");
    d.title = E.title; d.card = { ...(d.card || {}), badges: E.badges.slice(), art: E.art || null }; CACHE.delete(d.username.toLowerCase()); if (G.titleSet) G.titleSet(E.title);
    G.S && G.S.play && G.S.play('place'); G.toast('Your card is saved.'); PP.view = PP.edFrom || 'card'; PP.ed = null; paint();
  } finally { PP.busy = 0; }
}
function back(force) {
  if (!force && PP.menu) { PP.menu = false; return paint(); }
  if (!force && PP.view === 'edit') { PP.view = PP.edFrom || 'card'; PP.ed = null; return paint(); }
  if (!force && PP.view === 'card' && PP.from !== 'card') { PP.view = 'page'; PP.fresh = 1; return paint(); }
  self.lrBack(PP.back || 'title');
}
/* open the Player page (or a view of it) for a name. o: { data, view: 'page'|'card'|'edit', crumb } */
async function open(name, o = {}) {
  if (G.cur && G.cur() === 'player' && name !== PP.name) self.lrStep?.();
  const cur = G.cur && G.cur(); if (cur !== 'player') PP.back = cur || 'title';
  PP.name = name; PP.flip = 0; PP.fmt = o.fmt || ''; PP.d = o.data || null; PP.err = ''; PP.view = o.view || 'page'; PP.from = PP.view; PP.edFrom = o.view === 'edit' ? 'card' : PP.view === 'page' ? 'page' : 'card';
  if (PP.view === 'edit' && PP.d) PP.ed = edOf(PP.d);
  PP.tab = o.tab==='online' ? 'online' : 'overview'; PP.menu = false; PP.fresh = 1; PP.crumb = o.crumb || ({ ranks: 'Ranks', friends: 'Friends', profile: 'Profile', online: 'Online', title: 'Home' }[PP.back] || 'Home') + (PP.d || name ? ' · ' + (PP.d ? PP.d.username : name) : '');
  G.show('player');
  const j = await fetchP(name, !!o.data); if (PP.name !== name) return;
  if (j && j.status === 200) { PP.d = j; if (PP.view === 'edit' && !PP.ed) PP.ed = edOf(j); } else if (!PP.d) PP.err = (j && j.error) || "Can't reach the server right now.";
  paint();
}
const openMine = view => { const n = myName(); if (!n) return G.signIn && G.signIn(); return open(n, view==='online' ? {view:'page',tab:'online',crumb:'Profile · Online'} : { view: view || 'card', crumb: 'Profile · Your card' }); };

export const API = { get: n => fetchP(n), quick: quickOpen, open, mine: openMine, close: quickClose, state: PP,
  cardIn, loadMine, gotMine, useCard, mineNow, forget: () => CACHE.clear(), test: t => { TEST = t; CACHE.clear(); } };
export function initPlayer(g) {
  G = g; G.player = API; self.lrPlayer = API;
  const h = host(); if (h) h.addEventListener('click', onClick);
  // any player shown anywhere carries data-pn="<username>": a tap opens their quick card (buttons inside the row keep their own job)
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-pn]'); if (!el || !el.dataset.pn) return;
    const k = e.target.closest('button, a, input, [data-a], [data-q], [data-xv]'); if (k && k !== el && el.contains(k)) return;
    e.stopPropagation(); quickOpen(el.dataset.pn, el); }, true);
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = e.target.closest && e.target.closest('[data-pn][tabindex]'); if (el && e.target === el) { e.preventDefault(); quickOpen(el.dataset.pn, el); } });
  addEventListener('lr:show', e => { if (e.detail !== 'player') { PP.menu = false; } else paint(); quickClose(); if (e.detail === 'player') return; });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (Q) { e.stopImmediatePropagation(); e.preventDefault(); if (Q.menu) { Q.menu = false; return quickPaint(); } return quickClose(); }
    if (onScreen() && !document.querySelector('.dlg, .cfdlg')) { e.stopImmediatePropagation(); e.preventDefault(); back(); } }, true);
  addEventListener('resize', () => { if (Q && !G.MOBILE) placeQuick(document.querySelector('#ppQuick')); });
  if (/[?&]player=/.test(location.search)) setTimeout(() => quickOpen(new URLSearchParams(location.search).get('player')), 1800);   // testing
}
