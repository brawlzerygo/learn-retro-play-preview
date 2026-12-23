/* Online duel rooms (1.93; Zack approved the mock-ups 2026-12-09, "build exactly as mocked down to the pixel"): play/mockups/online-rooms/index.html,
   spec section 1 of notes/sessions/game-design/specs/online-rooms-and-friends.md. The markup mirrors the mock-up's own functions; pfx() gives every
   class the o- prefix css/online.css uses (the friends screens do the same with f-). Room waiting seat = option A (.ws.a).
   Screens: home (Online), join, room, result, drawn in #s-online (made here). In a duel: onlineHud draws the bars, clocks, quick phrases, the
   dropped / reconnecting overlays and the rewind sheets over the normal duel board.
   Network: only through G.net (create, join, setRules, ready, leave, phrase, askRewind, answerRewind, rematch, recent, invite, on).
   Quick match (1.94, casual matchmaking; Zack picked option B 2026-12-11, "built exactly down to the pixel"): play/mockups/matchmaking/index.html,
   spec notes/sessions/game-design/specs/matchmaking-casual.md. The Quick match tile on the Online home, the search bar that follows you (#mmBar on
   #stage), and the long-wait and Match found screens (#mmOv on #stage). State in ON.mm; calls mmCounts, mmFind, mmCancel, mmAccept, mmDecline;
   events mm, mmfound, mmback, mmgone, mmstart. */
import { GI } from './xpicons.js?v=918&b=1797989155';
import { xpRank } from './xp.js?v=918&b=1797989155';
import { FORMATS, isFmt, fmtName, fmtUp } from './formats.js?v=918&b=1797989155';   // Goat, Perfect Circle, Edison, in that order everywhere (v1.95)

let G = null, TESTNET = null, bound = null;
const net = () => TESTNET || (G && G.net) || null;
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const esc = s => (G && G.esc ? G.esc(String(s == null ? '' : s)) : escH(s));
const pfx = h => h.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.split(/\s+/).filter(Boolean).map(x => 'o-' + x).join(' ') + '"');
const MOB = () => !!(G && G.MOBILE);
const play = k => { try { G.S && G.S.play && G.S.play(k); } catch (e) {} };
const toast = (t, ms) => { if (G && G.toast) G.toast(t, ms); };

/* ---------- the mock-up's icons: Lucide (ISC) path data and game-icons.net (CC BY 3.0, Lorc and Delapouite) ---------- */
const LU = {
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',   // Lucide (ISC): eye, package, save
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.70 4.4a2 2 0 0 0 2 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
  'columns-2': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',   // Lucide (ISC): Draft style icons
  'arrow-right-left': '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  back: '<path d="m15 18-6-6 6-6"/>', chev: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  decks: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  ranks: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  wifioff: '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  rewind: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  log: '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>' };
const lu = (k, cls = 'ic', sty = '') => `<svg viewBox="0 0 24 24" class="${cls}" ${sty ? `style="${sty}"` : ''}>${LU[k] || ''}</svg>`;
const ico = (k, cls = '') => `<svg viewBox="0 0 512 512" class="${cls}"><path d="${GI[k] || ''}"/></svg>`;
const IMG = id => `img/${id}.webp`, ART = id => `assets/art/${id}.webp`;
const card = (id, w, h = Math.round(w * 1.458)) => `<span class="cd" style="width:${w}px;height:${h}px;background-image:url(${IMG(id)})"></span>`;

/* ---------- players: { name, pfp, level, tname, tc ('e' for the purple titles), r, ic } -> the mock-up's frame and title ---------- */
const RANKV = { 'Player 1': ['r1', 'p1'], 'Player 2': ['r2', 'p2'], 'Bonus Round': ['r3', 'bonus'], 'High Score': ['r4', 'high'], 'Boss Level': ['r4', 'boss'], 'Hall of Fame': ['r4', 'hof'] };
const rv = p => p && p.r ? [p.r, p.ic] : (p && p.rank && RANKV[p.rank]) || (RANKV[xpRank((p && p.level) || 1)] || RANKV['Player 1']);   // rank: the player's own rank name, from Ranks (1.93)
function frame(p, s, noChip, cls = '') {
  const v = rv(p), st = p && p.pfp && G.pfp ? G.pfp.style(p.pfp) : '';
  return `<div class="fr ${v[0]} ${cls}" style="--s:${s}px"><div class="ring"><i${st ? ` style="${st};background-size:cover;background-position:center 25%"` : ''}></i></div>${noChip || !v[1] ? '' : `<div class="chip">${ico(v[1])}</div>`}</div>`;
}
const av = (p, s) => frame(p, s, 1);
const tname = p => esc(p && (p.tname || p.title) || '');
const tcls = p => (p && p.tc) || '';
const nm = p => esc(p && p.name || '');
// A name on its own line or beside a tag: a long one shrinks a little, then ends in "..." (a player's report, 2026-12-21: long names ran off phone rooms)
const nmFit = p => { const n = String(p && p.name || '').length; return `<span class="nmf" style="font-size:${n > 11 ? Math.max(.74, 1.28 - n * .027).toFixed(2) : 1}em">${nm(p)}</span>`; };
function me() {
  const m = API.me ? API.me() : null; if (m) return m;
  const lv = G.userLv && G.userLv();
  return { name: (G.userName && G.userName()) || 'You', level: lv ? lv.level : 1, rank: lv ? lv.rank : null, pfp: G.userPfp ? G.userPfp() : null, tname: G.userTitle ? G.userTitle() : '', tc: G.userTc ? G.userTc() : '' };
}
const signedIn = () => !!(TESTNET ? !ON.guest : G.signedIn && G.signedIn());

/* ---------- state ---------- */
const ON = { scr: 'home', room: null, code: '', joinErr: '', busy: false, deck: null, recent: [], match: null, last: null, guest: false, editRules: false, invited: new Set() };
const RULES_DUEL = [['Format', 'fmt', FORMATS.map(f => [f, fmtName(f)]), v => fmtName(isFmt(v) ? v : 'goat')],
  ['Banlist', 'nb', [[false, 'Format banlist'], [true, 'No banlist']], v => v ? 'No banlist' : 'Format banlist'],   // a private room's own No banlist rule (Zack, 2026-12-13; a player's ask): the host sets it, both decks are checked against it
  ['Life Points', 'lp', [[8000, 'Standard 8000'], ['rapid', 'Rapid Retro']], v => v === 'rapid' ? 'Rapid' : '8000'],
  ['Match', 'match', [['single', 'Single duel'], ['bo3', 'Best of three']], v => v === 'single' ? 'Single duel' : 'Best of three'],
  ['Clock', 'clock', [[3, '3:00 + refills'], [5, '5:00 + refills'], [10, '10:00 + refills']], v => (v || 5) + ':00 + refills']];
const DEF_RULES = { fmt: 'goat', nb: false, lp: 8000, match: 'bo3', clock: 5, mode: 'duel', pool: null, packs: 'box', build: 30, style: 'side' };
/* Sealed and Draft with a friend (1.95.1; mock-ups mockups/sealed-friends, draft-friends): Mode picks the room's game. Sealed rooms show Mode, Pool,
   Packs, Match, Build time, Clock; Draft rooms Mode, Draft pool, Banlist, Match, Clock, with Draft style as its own panel; Duel rooms as before. */
const MODES = [['duel', 'Duel'], ['sealed', 'Sealed'], ['draft', 'Draft']];
const limPools = () => (API.limPools && API.limPools()) || [['goat', 'Goat', 'goat'], ['edison', 'Edison', 'edison']];
const limPool = r => { const L = limPools(); return L.find(x => x[0] === r.pool) || L.find(x => x[0] === r.fmt) || L[0]; };
const limMode = () => { const m = rulesOf().mode; return m === 'sealed' || m === 'draft' ? m : null; };
function RL() {
  const r = rulesOf(), m = limMode(), mode = ['Mode', 'mode', MODES, v => (MODES.find(x => x[0] === v) || MODES[0])[1]];
  const R = k => RULES_DUEL.find(x => x[1] === k);
  if (!m) return [mode, ...RULES_DUEL];
  const pool = [m === 'draft' ? 'Draft pool' : 'Pool', 'pool', limPools().map(x => [x[0], x[1]]), v => limPool({ pool: v })[1]];
  if (m === 'draft') return [mode, pool, R('nb'), R('match'), R('clock')];
  const bx = (API.limBoxes && API.limBoxes(limPool(r)[0])) || [['box', 'Booster box']];
  return [mode, pool, ['Packs', 'packs', bx, v => (bx.find(x => x[0] === v) || bx[0])[1]], R('match'), ['Build time', 'build', [[0, 'No timer'], [20, '20 min'], [30, '30 min'], [45, '45 min']], v => v === 0 ? 'No timer' : (v || 30) + ' min'], R('clock')];
}
// the format a new room starts in (R-1810): the deck picked, the last room's format, the deck screen's last format, then Goat
const roomFmt0 = () => { const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let sel = null; try { sel = (JSON.parse(ls('lrplay:sel') || '{}') || {}).fmt; } catch (e) {}
  return [ON.deck && ON.deck.fmt, ls('lrplay:roomfmt'), sel].find(isFmt) || DEF_RULES.fmt; };
const rulesOf = () => ({ ...DEF_RULES, ...((ON.room && ON.room.rules) || {}) });
const RULE = k => RL().find(x => x[1] === k);
// a Sealed or Draft room has no Format or Life Points rule in RL(), so RULE('fmt') was undefined and the room screen stopped (a player's report R-1889, 2026-12-16: couldn't scroll to change the mode on a phone)
const ruleShort = r => { const D = k => RULES_DUEL.find(x => x[1] === k), at = (x, v) => x ? x[3](v) : null;
  if (limMode()) return [at(RULE('mode'), r.mode), at(RULE('pool'), r.pool), at(D('match'), r.match), (r.clock || 5) + ':00'].filter(Boolean).join(' · ');
  return [at(D('fmt'), r.fmt), ...(r.nb ? ['No banlist'] : []), at(D('lp'), r.lp), at(D('match'), r.match), (r.clock || 5) + ':00'].filter(Boolean).join(' · '); };
const roomNb = () => !!rulesOf().nb;
// the room's No banlist tag: on the code panel (what the host shares) and beside both players' decks, so nobody readies up without seeing it
const nbTag = sty => roomNb() ? `<span class="nbtag" style="${sty || ''}">No banlist</span>` : '';
const R = () => ON.room || {};
const isHost = () => R().you !== 1;
const meSeat = () => R().you === 1 ? R().guest : R().host;
const themSeat = () => R().you === 1 ? R().host : R().guest;
const ready = i => !!(R().seats && R().seats[i]);
const meReady = () => ready(R().you || 0);
const themReady = () => ready(1 - (R().you || 0));
const waiting = () => !themSeat();
const roomTitle = () => limMode() === 'draft' ? 'Draft room' : limMode() === 'sealed' && !isHost() ? 'Sealed room' : isHost() ? 'Your room' : themSeat() ? `${themSeat().name}'s room` : "Your friend's room";
const recentShown = () => isHost() && waiting() && ON.recent.length > 0;

/* ---------- 1. Online home ---------- */
const meCard = s => { const p = me(); return `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:14px;padding:12px 16px">${frame(p, s)}<div style="flex:1;min-width:0"><div class="cap">Signed in</div><div style="font-size:${s > 70 ? 28 : 22}px;font-weight:700;line-height:1.15">${nm(p)}</div><div class="tn ${tcls(p)}" style="font-size:${s > 70 ? 17 : 14}px">${tname(p)}</div></div><div style="text-align:right"><div class="lbl">Level</div><b class="mono" style="font-size:20px">${esc(p.level || 1)}</b></div></div></div>`; };
const friendBlock = big => `<div class="pn"><div class="pb" style="padding:${big ? '18px 22px' : '14px 16px'}"><div style="display:flex;align-items:center;gap:12px;margin-bottom:${big ? 14 : 10}px"><span class="gi">${lu('users', '')}</span><div><div class="cap">Duel a friend</div><div style="font-size:${big ? 24 : 20}px;font-weight:700;line-height:1.15">Play in a private room</div></div></div>
  <div class="mute" style="margin-bottom:${big ? 18 : 14}px">Make a room and send your friend the code, or type in theirs.</div>
  <div style="display:flex;${big ? 'gap:14px' : 'flex-direction:column;gap:12px'}"><button type="button" data-a="create" class="k o${ON.busy ? ' off' : ''}" style="height:52px;font-size:17px;${big ? 'flex:1' : ''}">${lu('plus')}Create room</button><button type="button" data-a="join" class="k d" style="height:52px;font-size:17px;${big ? 'flex:1' : ''}">${lu('login')}Join with code</button></div></div></div>`;
const signIn = big => `<div class="pn"><div class="pb" style="padding:${big ? '24px 26px' : '16px'}"><div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><span class="gi">${lu('users', '')}</span><div><div class="cap">Duel a friend</div><div style="font-size:${big ? 26 : 20}px;font-weight:700;line-height:1.15">Sign in to duel friends</div></div></div>
  <div class="mute" style="margin-bottom:16px;${big ? 'font-size:16px' : ''}">Online rooms need a free account, so your friend knows it's you. Your decks and XP come with you.</div>
  <button type="button" data-a="signin" class="k o" style="height:${big ? 52 : 48}px;padding:0 26px;font-size:17px">${lu('login')}Sign in</button><div style="margin-top:14px;font-size:14px;color:#7a6250">New here? <button type="button" data-a="signup" class="lnk"><b style="color:#b83a06">Create an account</b></button></div></div></div>`;
/* Quick match (1.94): the mock-up's own pieces (play/mockups/matchmaking) */
Object.assign(LU, { swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>' });
const MM = { fmt: null, decks: {}, deckBusy: {}, cnt: {}, cntAt: {}, poll: null, tick: null, ovKind: null, longOpen: false, frozen: null };
const FMTN = f => fmtName(isFmt(f) ? f : 'edison');
const mmFmt = () => { if (!MM.fmt) { let v = null; try { v = localStorage.getItem('lrplay:mmfmt'); } catch (e) {} MM.fmt = isFmt(v) ? v : 'edison'; } return MM.fmt; };
const mmBo = () => { if (!MM.bo) { let v = null; try { v = localStorage.getItem('lrplay:mmbo'); } catch (e) {} MM.bo = v === '3' ? 3 : 1; } return MM.bo; };   // Single duel or Best of three (Zack OK'd the switch 2026-12-11; mock-up &bo=3)
// Format banlist or No banlist (Zack, 2026-12-12, option 1: a switch under the match length; a player's Discord ask): No banlist players only meet each other
const mmNb = () => { if (MM.nb == null) { let v = null; try { v = localStorage.getItem('lrplay:mmnb'); } catch (e) {} MM.nb = v === '1'; } return MM.nb; };
const NBSEG = n => `<div class="seg">${[[0, 'Format banlist'], [1, 'No banlist']].map(([k, t]) => `<span data-a="mmnb" data-v="${k}" role="button" tabindex="0" class="${+n === k ? 'on' : ''}">${t}</span>`).join('')}</div>`;
const BOL = b => (+b === 3 ? 'Best of 3' : 'Best of 1');
const num = n => Number(n || 0).toLocaleString('en-US');
const mmElapsed = () => MM.frozen != null ? MM.frozen : Math.max(0, Math.floor((Date.now() - ((ON.mm && ON.mm.t0) || Date.now())) / 1000));
const mmLeft = () => MM.frozen != null ? 8 : Math.max(0, Math.ceil((((ON.mm && ON.mm.until) || 0) - Date.now()) / 1000));
const FMT = (f, big) => `<div class="seg">${FORMATS.map(k => `<span data-a="mmfmt" data-v="${k}" role="button" tabindex="0" class="${f === k ? 'on' : ''}"${big ? '' : ' style="flex:1 1 auto;padding:0 6px"'}>${fmtName(k)}</span>`).join('')}</div>`;   // web: three equal options; phones: each sized to its label so all three fit at 375 px
const BOSEG = b => `<div class="seg">${[[1, 'Single duel'], [3, 'Best of three']].map(([k, n]) => `<span data-a="mmbo" data-v="${k}" role="button" tabindex="0" class="${b === k ? 'on' : ''}">${n}</span>`).join('')}</div>`;
const deckChip = (big, lock, d) => `<div class="dchip">${d && d.cards && d.cards[0] ? card(d.cards[0], big ? 34 : 30) : `<span class="cd" style="width:${big ? 34 : 30}px;height:${big ? 50 : 44}px"></span>`}<div style="flex:1;min-width:0"><div class="lbl"${d && d.problem && !lock ? ' style="color:#b83a06"' : ''}>${d && d.problem && !lock ? 'Not legal online' : 'Your deck'}</div><div style="font-weight:700;font-size:${big ? 17 : 15}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d ? d.name : 'Pick a deck')}</div></div>${lock ? `<span class="lbl" style="display:flex;align-items:center;gap:5px">${lu('lock', '', 'width:14px;height:14px;stroke:#7a6250;fill:none;stroke-width:2.4')}Locked in</span>` : `<button type="button" data-a="mmdeck" class="k${ON.mm ? ' off' : ''}" style="height:34px;padding:0 10px;font-size:13px">Change</button>`}</div>`;
// how many are searching for the exact setup picked (format, match length, banlist): the queue's own count per setup when it sends one (by['<bo>:<nb>']),
// else the format's total as before (an older queue)
const mmSetupN = (c, bo, nb) => !c ? 0 : c.by && typeof c.by === 'object' ? +c.by[(+bo === 3 ? 3 : 1) + ':' + (nb ? 1 : 0)] || 0 : c.searching || 0;
const countsH = f => { const c = MM.cnt[f]; return `<span class="live" data-mmc${c ? '' : ' style="visibility:hidden"'}><i></i>${c ? `${num(c.online)} ONLINE · ${num(mmSetupN(c, mmBo(), mmNb()))} SEARCHING` : '0'}</span>`; };
// the Quick match block that replaces the "Coming later" Casual tile
const qmBlock = big => { const f = mmFmt(), busy = !!ON.mm, d0 = MM.decks[f] = busy ? MM.decks[f] : freshDeck(f, MM.decks[f], mmNb()); if (d0 && d0.src && API.deckCheck) d0.problem = API.deckCheck(f, d0, mmNb()); return `<div class="qm" style="background-image:url(${ART(71413901)})"><div class="fade"></div><div class="in">
  <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><span class="gi">${lu('swords', '')}</span><div style="flex:1"><div class="cap" style="color:#ffb27a">Casual</div><div style="font-size:${big ? 26 : 22}px;font-weight:700;color:#fff7ec;line-height:1.1">Online matchmaking</div></div></div>
  <div class="mute" style="color:#e9dccb;margin-bottom:12px;${big ? 'font-size:16px' : ''}">Duel a random player in your format. No rank on the line. You still earn XP.</div>
  <div style="display:flex;flex-direction:column;gap:10px">${FMT(f, big)}${BOSEG(mmBo())}${NBSEG(mmNb())}${deckChip(big, 0, MM.decks[f])}
  <button type="button" data-a="mmfind" class="k o${busy ? ' off' : ''}" style="height:${big ? 58 : 54}px;font-size:19px">${lu('search')}${busy ? 'Searching…' : 'Find a match'}</button></div>
  <div style="margin-top:12px">${countsH(f)}</div></div></div>`; };
const rankedSoon = h => `<div class="tile dimt" style="height:${h}px;background-image:url(${ART(72989439)})"><div class="fade"></div><span class="soon">COMING LATER</span><div class="lab">${lu('ranks')}<div><div style="font-weight:700;font-size:17px">Ranked</div><div class="mono" style="font-size:11px;color:#7a6250">Climb the ladder</div></div></div></div>`;
const friendSmall = () => `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:10px;padding:12px 14px"><div style="flex:1;min-width:0"><div class="cap" style="white-space:nowrap">Private room</div><div style="font-weight:700;font-size:17px;white-space:nowrap">Duel a friend</div></div><button type="button" data-a="create" class="k d${ON.busy ? ' off' : ''}" style="height:42px;font-size:14px;padding:0 12px">${lu('plus')}Create</button><button type="button" data-a="join" class="k" style="height:42px;font-size:14px;padding:0 12px">Join</button></div></div>`;
const BAR = o => `<!--bar${encodeURIComponent(JSON.stringify(o))}-->`;   // the shared top bar, filled in after pfx() (js/topbar.js)
const topB = (t, r = 'moon') => `<div class="tb"><button type="button" class="hk" data-a="back" aria-label="Back">${lu('back', '')}</button><div class="ttl">${esc(t)}</div><button type="button" class="hk" data-a="dark" aria-label="Dark mode">${lu(r === 'moon' && dark() ? 'sun' : r, '')}</button></div>`;
// the trail's Home is a link back to the home screen, like every other screen's (a player's Discord report, 2026-12-12: Home didn't go home from the matchmaking screens)
const crumbHome = c => c.replace(/^Home\b/, '<span data-home role="button" title="Back to the home screen" style="cursor:pointer;text-decoration:underline;text-underline-offset:3px">Home</span>');
const webTop = (crumb, t, back = 'Back') => `<div class="wtop"><button type="button" class="k" data-a="back" style="height:44px">${lu('back')}${back}</button><div><div class="cap" style="color:#ff8a3d">${crumbHome(esc(crumb))}</div><div class="ttl">${esc(t)}</div></div></div>`;
const dark = () => document.documentElement.classList.contains('skdark');
// the Friends piece from the approved mock-up (play/mockups/friends ?s=home-friends): a row on phones, a card with online friends on the web.
// friends.js draws it and keeps it current (homePaint); Zack, 2026-12-10: "where is the friends piece?"
const frPiece = k => G.friends ? `<div data-frhome="${k}"></div>` : '';   // a bare spot: pfx() would prefix friends.js's own classes
const frFill = h => { const F = G.friends; if (F) for (const el of h.querySelectorAll('[data-frhome]')) { const t = document.createElement('div'); t.innerHTML = el.dataset.frhome === 'row' ? F.homeRow() : F.homeCard(); el.replaceWith(t.firstElementChild); } };
// Signed in: the approved Quick match layout (mock-up ?s=home). The Friends piece Zack asked for on this screen (2026-12-10) stays, under the mock-up's own pieces.
// Signed out: the sign-in panel, as before (Quick match needs an account, like rooms).
function homeH(M) {
  const g = !signedIn(), fr = k => DEMO && DEMO.nofr ? '' : frPiece(k);
  if (M) return `<div class="bg"></div>${BAR({ title: 'Online', back: 'data-a="back"' })}<div class="body mscr">${self.__lrColl ? `<button type="button" class="k" data-a="friends" style="height:46px;justify-content:center;flex:none">${lu('users')}Friends</button>` : ''}${g ? signIn() : qmBlock() + friendSmall() + fr('row')}${rankedSoon(120)}</div>`;
  return `<div class="bg"></div><div class="wstripe"></div><div class="wz">${BAR({ title: 'Online', back: 'data-a="back"' })}
  <div style="position:absolute;left:28px;top:104px;width:640px;display:flex;flex-direction:column;gap:18px">${g ? signIn(1) : qmBlock(1)}</div>
  <div style="position:absolute;left:704px;right:28px;top:104px;display:flex;flex-direction:column;gap:18px">${g ? '' : meCard(64) + friendBlock(1)}${rankedSoon(150)}${g ? '' : fr('card')}</div></div>`;
}

/* ---------- Quick match: the search bar, the long wait and Match found (mock-up ?s=searchB|long|found) ---------- */
const sbarH = M => { const m = ON.mm, bar = `<div class="sbar" style="${M ? 'left:12px;right:12px;bottom:calc(var(--sab,0px) + 68px)' : 'left:calc(50% - 210px);bottom:24px;width:420px'}"><span class="mspin"></span><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">Finding ${m.fmt === 'edison' ? 'an' : 'a'} ${FMTN(m.fmt)} match</div><div class="mono" style="font-size:11px;color:#d9c8b0"><span data-mmt>${mmss(mmElapsed())}</span> · ${num(m.searching)} searching</div></div><button type="button" data-a="mmcancel" class="k d" style="height:38px;font-size:13px;padding:0 12px">Cancel</button></div>`; return M ? bar : `<div class="wz">${bar}</div>`; };
const youCard = s => { const p = me(); return `<div class="pcd">${frame(p, s)}<div style="font-weight:700;font-size:${s > 90 ? 22 : 18}px;color:#fff7ec">${nm(p)}</div><div class="tn ${tcls(p)} lt" style="font-size:14px">${tname(p)}</div>${p.level ? `<div class="mono" style="font-size:12px;color:#d9c8b0">Level ${esc(p.level)}</div>` : ''}</div>`; };
const searchingSlot = (s, f) => `<div class="pcd"><div class="radar" style="width:${s}px;height:${s}px"><span class="ring2"></span><span class="sweep"></span><div class="qmark" style="width:${s}px;height:${s}px">?</div></div><div style="font-weight:700;font-size:18px;color:#ffb27a;margin-top:8px">Looking<span class="dots" style="margin-left:6px"><b></b><b></b><b></b></span></div><div class="mono" style="font-size:12px;color:#d9c8b0">${FMTN(f)} players</div></div>`;
const longBody = big => `<div class="pn"><div class="pb" style="padding:${big ? '22px 26px' : '16px'}"><div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><span class="gi">${lu('clock', '')}</span><div><div class="cap"><span data-mmt>${mmss(mmElapsed())}</span> and counting</div><div style="font-size:${big ? 24 : 20}px;font-weight:700;line-height:1.15">Taking longer than usual</div></div></div>
  <div class="mute" style="margin-bottom:16px;${big ? 'font-size:16px' : ''}">Duel the computer while you wait. You stay in line, and we'll ask you to join as soon as a player is found.</div>
  <div style="display:flex;flex-direction:column;gap:10px"><button type="button" data-a="mmcpu" class="k o" style="height:52px;font-size:17px">${lu('bot')}Duel the computer while I wait</button><button type="button" data-a="mmkeep" class="k" style="height:48px;font-size:16px">Keep waiting</button><button type="button" data-a="mmcancel" class="k d" style="height:48px;font-size:16px">${lu('x')}Cancel search</button></div></div></div>`;
// the long wait's top-left key: on computers it reads Cancel and cancels the search; on phones it is an X, which closes this screen and keeps you in line
const longH = M => M ? `<div class="bg"></div><div class="tb"><button type="button" class="hk" data-a="mmkeep" aria-label="Keep waiting">${lu('x', '')}</button><div class="ttl">Online matchmaking</div><button type="button" class="hk" data-a="mmdark" aria-label="Dark mode">${lu(dark() ? 'sun' : 'moon', '')}</button></div><div class="body mscr"><div style="display:flex;align-items:flex-start;justify-content:space-around;margin:18px 0 10px">${youCard(72)}<span class="vs">VS</span>${searchingSlot(72, ON.mm.fmt)}</div>${longBody()}</div>`
  : `<div class="bg"></div><div class="wstripe"></div><div class="wz"><div class="wtop"><button type="button" class="k" data-a="mmcancel" style="height:44px">${lu('back')}Cancel</button><div><div class="cap" style="color:#ff8a3d">Online matchmaking</div><div class="ttl">Finding an opponent</div></div></div><div style="position:absolute;left:330px;right:330px;top:130px">${longBody(1)}</div></div>`;
const oppCard = (p, s) => `<div class="pcd">${frame(p, s)}<div style="font-weight:700;font-size:${s > 90 ? 22 : 18}px;color:#fff7ec">${nm(p)}</div><div class="tn ${tcls(p)} lt" style="font-size:14px">${tname(p)}</div><div class="mono" style="font-size:12px;color:#d9c8b0">Level ${esc(p.level || 1)} · ${num(p.wins)} win${+p.wins === 1 ? '' : 's'}</div></div>`;
const foundTop = (big, m) => `<div style="text-align:center"><div class="cap" style="color:#7fe0a8;${big ? 'font-size:13px' : ''}">Match found</div><div style="font-size:${big ? 46 : 32}px;font-weight:700;color:#fff7ec;margin-top:6px">Get ready to duel</div><div class="mono" style="font-size:${big ? 14 : 12}px;color:#d9c8b0;margin-top:6px">${FMTN(m.fmt)} · Casual · ${BOL(m.bo)}</div></div>`;
const acceptK = (m, sty) => `<button type="button" data-a="mmaccept" class="k g${m.accepted ? ' off' : ''}" style="${sty}">${lu('check')}<span>${m.accepted ? 'Accepted' : 'Accept'} · <span data-mmn>${mmLeft()}</span></span></button>`;
const declineK = (m, sty) => `<button type="button" data-a="mmdecline" class="k d${m.accepted ? ' off' : ''}" style="${sty}">Decline</button>`;
function foundH(M) {
  const m = ON.mm, opp = m.opp || {};
  if (M) return `<div class="bg"></div><div class="body" style="top:calc(var(--ft) + 25px);bottom:calc(var(--sab,0px) + 22px)">${foundTop(0, m)}
  <div style="display:flex;align-items:flex-start;justify-content:space-around;margin:auto 0">${youCard(96)}<span class="vs">VS</span>${oppCard(opp, 96)}</div>
  <div style="display:flex;flex-direction:column;gap:10px">${deckChip(0, 1, m.deck)}${acceptK(m, 'height:56px;font-size:19px')}${declineK(m, 'height:46px;font-size:15px')}</div></div>`;
  return `<div class="bg"></div><div class="wstripe"></div><div class="wz"><div style="position:absolute;left:0;right:0;top:70px">${foundTop(1, m)}</div>
  <div style="position:absolute;left:260px;right:260px;top:250px;display:flex;align-items:center;justify-content:space-between">${youCard(140)}<span class="vs" style="font-size:44px">VS</span>${oppCard(opp, 140)}</div>
  <div style="position:absolute;left:300px;right:300px;bottom:36px;display:flex;gap:16px;align-items:center"><div style="flex:1">${deckChip(1, 1, m.deck)}</div>${declineK(m, 'height:56px;font-size:16px;padding:0 22px')}${acceptK(m, 'height:56px;font-size:19px;padding:0 30px')}</div></div>`;
}
const curScr = () => (G && G.cur && G.cur()) || '';
const inDuel = () => ['duel', 'load'].includes(curScr());
function mmHost(id) {
  const stg = G.stage || document.getElementById('stage'); let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; stg.appendChild(el); el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.classList.contains('o-off')) return; act(b.dataset.a, b); }); }
  el.className = 'onx' + (MOB() ? ' onm' : ''); return el;
}
// draws (or takes away) the bar and the two screens for the state in ON.mm and the screen you are on: nothing shows over a live duel, and the
// bar stays out of the Deck Builder. Called on every state change and every screen change.
function mmPaint() {
  const m = ON.mm, M = MOB(), duel = inDuel(), build = curScr() === 'build';
  const want = !m ? null : m.st === 'found' ? 'found' : m.st === 'search' && MM.longOpen && !duel && !build ? 'long' : null;   // Match found shows over a duel too, with the board dimmed behind it (a player's report I-1743, Dec 15: missed matches)
  let ov = document.getElementById('mmOv');
  if (!want) { if (ov) ov.remove(); } else { ov = mmHost('mmOv'); ov.classList.toggle('mmduel', want === 'found' && duel); ov.innerHTML = pfx(want === 'found' ? foundH(M) : longH(M)); if (MM.ovKind !== 'found' && want === 'found') { play('open'); mmAway(); } }
  if (want !== 'found') mmAwayStop();
  MM.ovKind = want;
  const compact = curScr() === 'duel' && !ON.room;
  const bar = !!m && m.st === 'search' && !want && (!duel || compact) && !build; let b = document.getElementById('mmBar');
  { const stg = G.stage || document.getElementById('stage'); if (stg) stg.classList.toggle('mmbar', bar && !compact); }   // phones: scrolling screens leave room under their last row so the bar never covers it (R-1655, 2026-12-12)
  if (!bar) { if (b) b.remove(); } else { b = mmHost('mmBar'); const k = [m.fmt, m.searching, M, compact].join('|'); if (b.dataset.k !== k || !b.firstChild) { b.dataset.k = k; b.innerHTML = compact ? '<div class="searchClock" role="timer">Searching · <span data-mmt>'+mmss(mmElapsed())+'</span></div>' : pfx(sbarH(M)); } }   // redrawn only when its words change, so it doesn't slide in again on every screen
  // Reserve space in the opponent header on phones, even with long deck names.
  const who = document.getElementById('whoOp');
  const clock = document.getElementById('mmPhoneClock');
  if (bar && compact && M && who) {
    if (!clock) {
      const tag = document.createElement('span');
      tag.id = 'mmPhoneClock'; tag.setAttribute('role','timer');
      tag.innerHTML = 'Search · <span data-mmt>'+mmss(mmElapsed())+'</span>';
      who.after(tag);
    }
  } else clock?.remove();
  const need = !!m && m.st !== 'starting' && MM.frozen == null;
  if (need && !MM.tick) MM.tick = setInterval(mmTick, 500); if (!need && MM.tick) { clearInterval(MM.tick); MM.tick = null; }
}
/* away from the game when a match is found (a player's report I-1743, Dec 15: "missed while watching a video"): the tab title flashes
   "Match found!" until you come back, and a system notification shows if you already allowed them. The sound plays with the screen (play('open')). */
const AWAY = { t: null, title: '', note: null };
function mmAway() {
  if (!(document.hidden || !document.hasFocus())) return;
  if (!AWAY.t) { AWAY.title = document.title; let on = false; AWAY.t = setInterval(() => { on = !on; document.title = on ? 'Match found!' : AWAY.title; }, 900); document.title = 'Match found!'; }
  try { if ('Notification' in self && Notification.permission === 'granted' && !AWAY.note) { AWAY.note = new Notification('Match found!', { body: 'Come back and tap Accept to duel.', icon: 'assets/logo-t4.png', tag: 'lr-match' }); AWAY.note.onclick = () => { try { focus(); } catch (e) {} AWAY.note && AWAY.note.close(); }; } } catch (e) {}
}
function mmAwayStop() { if (AWAY.t) { clearInterval(AWAY.t); AWAY.t = null; document.title = AWAY.title; } if (AWAY.note) { try { AWAY.note.close(); } catch (e) {} AWAY.note = null; } }
const mmBackHere = () => { if (!document.hidden && document.hasFocus() && AWAY.t) { clearInterval(AWAY.t); AWAY.t = null; document.title = AWAY.title; } };
addEventListener('focus', mmBackHere); document.addEventListener('visibilitychange', mmBackHere);
// asked at most once, when you start a search yourself (never on page load)
function mmAskNotify() { try { if ('Notification' in self && Notification.permission === 'default' && !localStorage.getItem('lrplay:notifAsked')) { localStorage.setItem('lrplay:notifAsked', '1'); Notification.requestPermission(); } } catch (e) {} }
const mmSync = () => { mmPaint(); if (onScreen() && ON.scr === 'home' && !(DEMO && DEMO.duel)) paint(); };
function mmTick() {
  const m = ON.mm; if (!m) return mmPaint();
  if (m.st === 'search' && !m.long && mmElapsed() >= 60) { m.long = true; MM.longOpen = !['duel', 'load', 'results'].includes(curScr()); if (MM.longOpen) return mmPaint(); }   // once, at a minute; never offered in the middle of a duel
  for (const e of document.querySelectorAll('#mmBar [data-mmt], #mmPhoneClock [data-mmt], #mmOv [data-mmt]')) e.textContent = mmss(mmElapsed());
  for (const e of document.querySelectorAll('#mmOv [data-mmn]')) e.textContent = mmLeft();
}
/* The deck as it is saved now. The online screens kept the copy they first loaded, so a deck edited in the Deck Builder was played as it was
   before the edit until you picked it again or reloaded (a player's report R-2208, Dec 21). A drafted or sealed deck, and a saved deck that is gone,
   stay as they are. Not used in the middle of a match: that deck is locked in. */
const freshDeck = (f, d, nb) => { if (!d || !d.src || d.lim || !API.freshDeck) return d; try { return API.freshDeck(f, d, nb) || d; } catch (e) { return d; } };
const roomFresh = () => { if (ON.deck && !midMatch() && !meReady()) ON.deck = freshDeck(rulesOf().fmt, ON.deck, roomNb()); };
/* Back on the room screen after an edit elsewhere: the new list shows, and a seat that was Ready with the old one has to press Ready again (as Edit deck does) */
function roomBack() {
  if (!ON.room || midMatch()) return; if (!meReady()) { roomFresh(); return deckRecheck(); }
  if (ON.scr !== 'room' || !ON.deck || !ON.deck.src) return; const d = freshDeck(rulesOf().fmt, ON.deck, roomNb()), k = x => JSON.stringify([x.main, x.extra, x.side]);
  if (d === ON.deck || k(d.src) === k(ON.deck.src)) return; ON.deck = d; const N = net(); if (N) N.ready(null); setSeat(false);
  toast(d.problem ? 'Deck edited. ' + d.problem : 'Deck edited. Press Ready again when you are set.');
}
async function mmDeckLoad() {
  const f = mmFmt(); if (MM.decks[f] || MM.deckBusy[f] || !API.defaultDeck) return; MM.deckBusy[f] = true;
  try { const d = await API.defaultDeck(f); if (d && !MM.decks[f]) { MM.decks[f] = d; if (onScreen() && ON.scr === 'home') paint(); } } catch (e) {} MM.deckBusy[f] = false;
}
// the count line: asked when the Online home opens and every 20 s while it shows, not more (no polling anywhere else)
async function mmCounts() {
  const N = net(), f = mmFmt(); if (!N || !N.mmCounts || !signedIn() || document.hidden || Date.now() - (MM.cntAt[f] || 0) < 19000) return; MM.cntAt[f] = Date.now();
  try { const r = await N.mmCounts(f); if (r && r.online != null) { MM.cnt[f] = { online: r.online, searching: r.searching || 0, by: r.by }; self.__lrOnCount = r.online; mmCountDraw(); dispatchEvent(new Event('lr:oncount')); } } catch (e) {}
}
const mmCountDraw = () => { const el = SEC && SEC.querySelector('[data-mmc]'); if (el && ON.scr === 'home') el.outerHTML = pfx(countsH(mmFmt())); };
function mmHome() {   // the Online home is up
  if (!signedIn()) return; mmDeckLoad(); mmCounts();
  if (!MM.poll) MM.poll = setInterval(() => { if (!(onScreen() && ON.scr === 'home')) { clearInterval(MM.poll); MM.poll = null; return; } mmCounts(); }, 20000);
}
async function mmFind(f0, d0, b0) {   // f0, d0: Find another match and a Quick match that fell through search again with the same format and deck
  const N = net(), f = f0 || mmFmt(); if (ON.mm) return; const d = freshDeck(f, d0 || MM.decks[f], mmNb());
  if (!N || !N.mmFind) return toast("Online matchmaking isn't open yet.");
  // Review/replay can leave Results without using the Quick Match exit buttons.
  // Retire only a completed matchmaking room. Never abandon a private room or a live match.
  if (ON.room?.mm && ON.match?.finished && ON.match.finished === ON.room.code) {
    N.leave(); ON.room = null; ON.match = null; unside(); ON.scr = 'home';
  }
  if (ON.room?.code) {
    if (!ON.room.mm && onScreen() && !sideOn() && !midMatch()) {
      onlineShow('room');
      return toast('Leave this room before starting a Quick Match.');
    }
    return toast('Finish your current match first.');
  }
  if (!d) return toast('Pick a deck first.');
  { const bad = API.deckCheck ? API.deckCheck(f, d, mmNb()) : d.problem; if (bad) { d.problem = bad; if (onScreen() && ON.scr === 'home') paint(); return toast("Can't search with this deck. " + bad, 6000); } }   // legal under the format's banlist before the search starts
  const bo = +(b0 || mmBo()) === 3 ? 3 : 1, c = MM.cnt[f] || {}; ON.mm = { st: 'search', fmt: f, bo, nb: mmNb(), deck: d, t0: Date.now(), searching: mmSetupN(c, bo, mmNb()), online: c.online || 0, long: false }; MM.longOpen = false; mmSync();
  let r; try { r = await N.mmFind({ fmt: f, bo, deck: d, nb: mmNb() }); } catch (e) { r = { error: e && e.message }; }
  if (r !== true && ON.mm && ON.mm.st === 'search') { ON.mm = null; toast((r && r.error) || "Couldn't start the search. Try again in a moment."); mmSync(); }
}
/* Quick match best of three, between games (spec: "Best of three works like it does against the computer"): straight to siding with the
   deck locked in at Find a match, the loser picks who goes first, then the next game starts once both have sided. No room screen, no deck or
   format change. The siding screen stays up, waiting, until the next game starts or the other player leaves. */
async function mmSide(d, k) {
  const N = net(), m = ON.match; if (!N || !API.sideDeck || !ON.deck || !ON.deck.src) return;
  const w = m.duels.filter(x => x.won).length, l = m.duels.filter(x => x.won === false).length, them = nm(themSeat() || { name: 'Your opponent' });
  onlineShow('home');
  const lost = d.won === false, who = d.won == null ? `Game ${k} was a draw, so the order stays the same.` : lost ? `You lost game ${k}, so you pick who goes first once you both finish siding.` : `You won game ${k}. ${them} lost, so they pick who goes first once you both finish siding.`;
  const r = await API.sideDeck(m.fmt || rulesOf().fmt, ON.deck.src, { game: k + 1, score: [w, l], them, mm: true, pick: false, who });
  if (r && r.leave) { N.leave(); ON.room = null; ON.match = null; ON.scr = 'home'; toast('You left the match.'); return paint(); }
  if (!r || !ON.room || !ON.room.mm) return;   // the match ended while siding (the other player left)
  ON.deck = { ...ON.deck, src: { name: r.name, main: r.main, extra: r.extra, side: r.side } }; keepOn();
  N.ready(ON.deck);   // who goes first is picked after siding (room.js toss), not here
}
// the other player left a Quick match best of three between games: the match is over, it shows its result
function mmOppGone() {
  const m = ON.match; if (!m || !m.bo3 || m.final != null) return;
  if (API.sideClose) API.sideClose(); m.final = true; m.left = true; if (ON.room?.mm) m.finished = ON.room.code; toast(nm(themSeat() || { name: 'Your opponent' }) + ' left the match.'); onlineShow('result');
}
const mmStop = () => { ON.mm = null; MM.longOpen = false; mmSync(); };
// the deck you are searching with is locked in: opening it in the Deck Builder or quick edit asks to cancel the search first
const mmLocks = (f, name) => !!(ON.mm && ON.mm.st !== 'starting' && ON.mm.deck && ON.mm.deck.fmt === f && ON.mm.deck.name === name);
async function mmGate(f, name) {
  if (!mmLocks(f, name)) return true;
  if (ON.mm.st !== 'search' || !G.ask) { toast("This deck is locked in for your match."); return false; }
  if (!(await G.ask("You're searching for a match with this deck. Cancel the search to change it?", 'Cancel search', 'Keep searching'))) return false;
  if (ON.mm && ON.mm.st === 'search') { const N = net(); if (N && N.mmCancel) N.mmCancel(); mmStop(); } return !mmLocks(f, name);
}

/* ---------- 2. Join (6 boxes; a hidden input takes the typing) ---------- */
const boxes = (v, cur) => `<label class="boxes">${[...Array(6)].map((_, i) => `<span class="${i === cur ? 'cur' : ''}">${esc(v[i] || '')}</span>`).join('')}<input id="onCode" class="cin" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="6" value="${esc(v)}" aria-label="Room code"></label>`;
const joinPanel = big => { const v = ON.code, cur = v.length < 6 ? v.length : -1; return `<div class="pn"><div class="pb" style="padding:${big ? '26px 30px' : '18px 16px'}"><div class="cap" style="margin-bottom:12px">Room code</div>${boxes(v, cur)}
  <div class="mute" style="margin:14px 0 18px;text-align:center${ON.joinErr ? ';color:#b83a06;font-weight:700' : ''}">${ON.joinErr ? esc(ON.joinErr) : 'Ask your friend for their room code or link'}</div>
  <button type="button" data-a="dojoin" class="k o ${v.length < 6 || ON.busy ? 'off' : ''}" style="width:100%;height:52px;font-size:17px">${lu('login')}Join</button></div></div>`; };
function joinH(M) {
  if (M) return `<div class="bg"></div>${BAR({ title: 'Join a room', back: 'data-a="back"' })}<div class="body" style="gap:14px">${joinPanel()}
  <div class="pn"><div class="pb" style="display:flex;align-items:center;gap:12px;padding:12px 16px"><span class="gi">${lu('link', '')}</span><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px">Got a link?</div><div class="mute" style="font-size:13px">Open it and you join the room right away.</div></div></div></div>
  <div class="cap" style="color:#d9c8b0;text-align:center">Letters fill in as capitals</div></div>`;
  return `<div class="bg"></div><div class="wstripe"></div><div class="wz">${BAR({ title: 'Join a room', back: 'data-a="back"' })}<div style="position:absolute;left:380px;top:150px;width:520px;display:flex;flex-direction:column;gap:20px">${joinPanel(1)}
  <div class="pn"><div class="pb" style="display:flex;align-items:center;gap:14px;padding:14px 22px"><span class="gi">${lu('link', '')}</span><div><div style="font-weight:700;font-size:17px">Got a link?</div><div class="mute">Open it and you join the room right away.</div></div></div></div></div></div>`;
}

/* ---------- 3. Room (lobby): option 2 (Recent players), waiting seat option A ---------- */
const READY = `<span class="pill rdy">${lu('check', '')}Ready</span>`, NOTR = '<span class="pill no">Not ready</span>';
// Sealed and Draft rooms on phones: each seat is one row, avatar beside the name, so the box card and rules fit without scrolling (as their mock-ups)
const seatRow = (p, badge, hostTag) => `<div class="seat" style="flex-direction:row;align-items:center;justify-content:flex-start;text-align:left;gap:10px;padding:${limMode() === 'draft' ? '0 4px' : '6px 4px'}">${frame(p, limMode() === 'draft' ? 40 : 46)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:3px"><div style="font-size:17px;font-weight:700;line-height:1.15;display:flex;align-items:center;gap:6px;min-width:0;max-width:100%">${nmFit(p)}${hostTag ? '<span class="pill host">HOST</span>' : ''}</div>${limMode() === 'draft' ? '' : `<div class="tn ${tcls(p)}" style="font-size:13px">${tname(p)}</div>`}${badge}</div></div>`;   // the Draft mock-up has no title line
const seat = (p, badge, big, hostTag) => !big && limMode() ? seatRow(p, badge, hostTag) : `<div class="seat" style="${big ? 'gap:6px;padding:10px 10px 12px' : 'gap:4px;padding:8px 6px 10px'}">${frame(p, big ? 64 : 46)}<div style="min-width:0;max-width:100%"><div style="font-size:${big ? 24 : 17}px;font-weight:700;line-height:1.15;display:flex;align-items:center;gap:6px;justify-content:center">${nmFit(p)}${hostTag ? '<span class="pill host">HOST</span>' : ''}</div><div class="tn ${tcls(p)}" style="font-size:${big ? 16 : 13}px">${tname(p)}</div></div>${badge}</div>`;
const emptySeat = big => { const a = big ? 64 : 46, f1 = big ? 19 : 15, f2 = big ? 13 : 11, g = big ? 6 : 4;
  return `<div class="ws a" style="gap:${g}px;padding:0 0 ${big ? 12 : 10}px"><div style="height:${big ? 4 : 2}px"></div><div class="av" style="width:${a}px;height:${a}px"><i></i></div><div class="t1" style="font-size:${f1}px">Waiting for your friend</div><div class="mono t2" style="font-size:${f2}px">Send them the code</div></div>`; };
const youSeat = big => seat(meSeat() || me(), meReady() ? READY : NOTR, big, isHost());
const frSeat = big => waiting() ? emptySeat(big) : seat(themSeat(), isHost() && !themReady() && !(limMode() && !limRun()) ? `<span class="mono" style="font-size:${big ? 13 : 11}px;color:#7a6250">Picking a deck...</span>${NOTR}` : themReady() ? READY : NOTR, big, !isHost());
const codeS = () => esc(R().code || '');
const codePanel = big => `<div class="pn"><div class="pb" style="display:flex;${big ? 'flex-direction:column;align-items:stretch' : 'align-items:center'};gap:${big ? 14 : 10}px;padding:${big ? '18px 20px' : limMode() === 'draft' ? '8px 14px' : '12px 14px'}"><div style="flex:1;min-width:0"><div class="cap">Room code${nbTag('margin-left:8px')}</div><div class="code" style="${big ? 'font-size:48px;margin-top:4px' : limMode() === 'draft' ? 'margin-top:1px;font-size:29px;line-height:1.05' : 'margin-top:4px'}">${codeS()}</div>${big ? '<div class="mute" style="margin-top:8px;font-size:13px">Your friend types it in, or opens your link.</div>' : ''}</div>
  ${big ? `<div style="display:flex;gap:12px"><button type="button" data-a="copy" class="k" style="height:46px;flex:1">${lu('copy')}Copy code</button><button type="button" data-a="share" class="k" style="height:46px;flex:1">${lu('share')}Share link</button></div>` : `<button type="button" data-a="copy" aria-label="Copy code" class="k" style="width:52px;padding:0">${lu('copy')}</button><button type="button" data-a="share" aria-label="Share link" class="k" style="width:52px;padding:0">${lu('share')}</button>`}</div></div>`;
const playedS = p => p.played || (p.at ? 'Played ' + dayS(p.at) : '');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayS = t => { const d = new Date(t); return isNaN(d) ? '' : MON[d.getMonth()] + ' ' + d.getDate(); };
const invKey = (p, sty, isz) => `<button type="button" data-a="invite" data-id="${esc(p.uid)}" class="k${ON.invited.has(p.uid) ? ' off' : ''}" style="${sty}">${lu('userplus', 'ic', `width:${isz}px;height:${isz}px`)}${ON.invited.has(p.uid) ? 'Sent' : 'Invite'}</button>`;
// the host's invite list: friends online now first, then recent opponents (a player's idea, 2026-12-21). It follows who comes online while the room waits.
const invTitle = () => { const f = ON.recent.some(r => r.friend), o = ON.recent.some(r => !r.friend); return f && o ? 'Friends and recent' : f ? 'Friends online' : 'Recent players'; };
const onDot = '<span class="invdot" aria-hidden="true"></span>';
const recentRow = () => `<div class="pn" data-inv><div class="pb" style="padding:8px 12px 12px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="cap">${invTitle()}</span><span class="mono" style="font-size:10px;color:#7a6250">Invite sends this room</span></div><div class="invrow">${ON.recent.map(r => `<div class="invp">${frame(r, 34)}<div style="font-weight:700;font-size:13px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.friend ? onDot : ''}${nm(r)}</div>${invKey(r, 'height:44px;width:100%;padding:0 6px;font-size:13px;gap:5px', 16)}</div>`).join('')}</div></div></div>`;
const recentPanel = big => `<div class="pn" data-inv><div class="pb" style="padding:${big ? '10px 20px 4px' : '10px 14px 6px'}"><div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">${invTitle()}</span><span class="mono" style="font-size:11px;color:#7a6250">Invite sends this room</span></div>
  ${ON.recent.map(r => `<div class="rp">${frame(r, big ? 38 : 34)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:${big ? 17 : 15}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nm(r)}</div><div class="mono" style="font-size:11px;color:#7a6250">${r.friend ? onDot + 'Online' : esc(playedS(r))}</div></div>${invKey(r, 'height:44px;padding:0 14px;font-size:14px', 18)}</div>`).join('')}</div></div>`;
// only the list is redrawn, so an open rules dropdown stays open; the whole room redraws when the list appears or empties
function invPaint() { const h = document.getElementById('onBody'), el = h && h.querySelector('[data-inv]'); if (!el && !recentShown()) return; if (!el || !recentShown()) return paint();
  const x = el.querySelector('.o-invrow'), left = x ? x.scrollLeft : 0, t = document.createElement('div'); t.innerHTML = pfx(MOB() ? recentRow() : recentPanel(1)); el.replaceWith(t.firstElementChild);
  const y = h.querySelector('.o-invrow'); if (y) y.scrollLeft = left; }
const deckOf = () => ON.deck || { name: 'Pick a deck', cards: [], size: 0 };
const deckPanel = big => { const d = deckOf(), ok = d.size >= 40 && !d.problem; return `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:${big ? 18 : 12}px;padding:${big ? '16px 20px' : '9px 12px'}"><div style="display:flex;gap:${big ? 8 : 4}px">${(d.cards || []).slice(0, 3).map(id => card(id, big ? 52 : 36)).join('')}</div><div style="flex:1;min-width:0"><div class="cap">Your deck</div><div style="font-size:${big ? 22 : 16}px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</div><div class="mono" style="font-size:11px;color:${ok ? '#2f8a5a' : '#b83a06'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis"${d.problem ? ` title="${esc(d.problem)}"` : ''}>${d.problem ? esc(d.problem) : midMatch() && d.swapped ? `${d.swapped}${big ? ` card${d.swapped === 1 ? '' : 's'}` : ''} sided in · ${d.size} cards` : big ? `${d.size} cards · ${limMode() ? limPool(rulesOf())[1] + (limMode() === 'draft' ? ' draft' : ' sealed') : roomNb() ? 'No banlist' : RULE('fmt')[3](rulesOf().fmt) + ' legal'}` : `${d.size} cards`}</div>${big ? `<div style="display:flex;gap:8px;margin-top:10px"><button type="button" data-a="deck" class="k" style="height:44px;padding:0 12px;flex:1;min-width:0;font-size:15px">${midMatch() ? 'Side deck' : 'Change'}</button>${edOk() ? `<button type="button" data-a="dedit" class="k" style="height:44px;padding:0 12px;flex:1;min-width:0;font-size:15px">Edit deck</button>` : ''}</div>` : ''}</div>${big ? '' : `<div style="display:flex;flex-direction:column;gap:6px"><button type="button" data-a="deck" class="k" style="height:40px;padding:0 12px;font-size:14px">${midMatch() ? 'Side' : 'Change'}</button>${edOk() ? `<button type="button" data-a="dedit" class="k" style="height:40px;padding:0 12px;font-size:14px">Edit</button>` : ''}</div>`}</div></div>`; };
/* edit your Main and Side Deck in the room without leaving it (Zack's Start building, 2026-12-13): the deck screen's quick edit opens over the room;
   Done comes back with the deck checked against the room's rules, the seat stays held, and an edit after Ready drops Ready until it's pressed again */
const edOk = () => !midMatch() && !!(API.editDeck && ON.deck && ON.deck.name);
const rulesLine = () => `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:10px;padding:8px 12px"><div style="flex:1;min-width:0"><div class="cap">Room rules</div><div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ruleShort(rulesOf()))}</div></div>${midMatch() ? `<span class="mono" style="font-size:11px;color:#7a6250;display:flex;align-items:center;gap:4px">${lu('lock', 'ic', 'width:12px;height:12px;stroke-width:2.6')}Locked</span>` : `<button type="button" data-a="rules" class="k" style="height:44px;padding:0 12px;font-size:14px">Edit</button>`}</div></div>`;
const hostName = () => esc((R().host || {}).name || 'the host');
const rulesPhone = () => { const r = rulesOf(), h = isHost() && !midMatch(); return `<div class="pn"><div class="pb" style="padding:${limMode() === 'draft' ? '8px 14px 8px' : '10px 14px 14px'}"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span class="cap">Room rules</span><span class="mono" style="font-size:11px;color:#7a6250;display:flex;align-items:center;gap:4px">${h ? 'Tap to change' : lu('lock', 'ic', 'width:12px;height:12px;stroke-width:2.6') + (midMatch() ? 'Locked until the match ends' : 'Set by ' + hostName())}</span></div>
  <div class="rt ${h ? '' : 'ro'}">${RL().map((x, i) => { const w = !limMode() && RL().length % 2 && i === RL().length - 1; /* an odd last rule takes the whole row */ return `<${h ? `label class="rsel${w ? ' wide' : ''}"` : `div${w ? ' class="wide"' : ''}`}><div class="lbl">${x[0]}</div><b>${esc(ruleTxt(x, r))}</b>${h ? lu('down', '') + ruleSel(x, r) : ''}</${h ? 'label' : 'div'}>`; }).join('')}</div></div></div>`; };
// every room rule is a real dropdown, web and phone (Zack, 2026-12-10: "the dropdowns in room rules need to be DROPDOWNS not toggles"): the value and a chevron,
// with the browser's own select over it (the phone's picker on phones, a list on computers); guests see the value, locked
const ruleTxt = (x, r) => { const o = x[2].find(o => String(o[0]) === String(r[x[1]])); return o ? o[1] : x[3](r[x[1]]); };
const ruleSel = (x, r) => `<select data-rk="${x[1]}" aria-label="${x[0]}">${x[2].map(([v, t]) => `<option value="${v}"${String(v) === String(r[x[1]]) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
const segs = ro => { const r = rulesOf(); return RL().map(x => `<div class="rrow"><span class="lbl">${x[0]}</span><label class="dd ${ro ? 'ro' : ''}" style="flex:1"><b>${esc(ruleTxt(x, r))}</b>${ro ? lu('lock', '') : lu('down', '') + ruleSel(x, r)}</label></div>`).join(''); };
const rulesWeb = () => `<div class="pn"><div class="pb" style="padding:14px 24px 8px"><div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Room rules</span><span class="mono" style="font-size:12px;color:#7a6250;display:flex;align-items:center;gap:5px">${midMatch() ? lu('lock', 'ic', 'width:13px;height:13px;stroke-width:2.6') + 'Locked until the match ends' : isHost() ? 'Set by you, the host' : lu('lock', 'ic', 'width:13px;height:13px;stroke-width:2.6') + 'Set by ' + hostName() + ', the host'}</span></div>${segs(!isHost() || midMatch())}</div></div>`;
// Sealed and Draft rooms: what you each open (Sealed), how the draft runs (Draft); both replace Your deck until the packs are open
const limRun = () => !!(ON.room && ON.room.lim);
const limBoxPanel = big => { const r = rulesOf(), b = API.limBox && API.limBox(limPool(r)[0], r.packs);
  return `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:${big ? 22 : 16}px;padding:${big ? '16px 20px' : '12px 16px'}"><div class="limbx" style="width:${Math.round(468 * (big ? .3 : .21))}px;height:${Math.round(340 * (big ? .3 : .21))}px;flex:none;position:relative">${b ? `<div style="position:absolute;left:0;top:${Math.round(308 * (big ? .3 : .21))}px;transform:scale(${big ? .3 : .21});transform-origin:0 0">${b.face.replace(/class="([^"]*)"/g, "class='$1'")}</div>` : ''}</div>
   <div style="flex:1;min-width:0"><div class="cap">You each open</div><div style="font-size:${big ? 22 : 17}px;font-weight:700;line-height:1.2">${esc(b ? b.name : 'Booster box')}</div><div class="mono" style="font-size:${big ? 13 : 12}px;color:#1f7a4a;margin-top:3px">${b ? b.packs : 10} packs · ${b ? b.cards : 90} cards</div><div style="font-size:${big ? 14 : 13}px;color:#6b5646;margin-top:3px;display:flex;align-items:center;gap:6px">${lu('lock', 'ic', 'width:15px;height:15px')}Pulls stay private</div></div></div></div>`; };
const DSTYLE = [['side', 'Side by side', 'Each of you drafts your own picks, at the same time', 'columns-2'], ['shared', 'Shared packs', 'Same 3 cards, take turns: grab one to keep it from them', 'arrow-right-left']];
const dStylePanel = big => { const r = rulesOf(), h = isHost() && !midMatch();
  return `<div class="pn"><div class="pb" style="padding:${big ? '14px 24px 16px' : '8px 14px 10px'}"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:${big ? 8 : 5}px"><span class="cap">Draft style</span><span class="mono" style="font-size:11px;color:#7a6250">${h ? (MOB() ? 'Tap to choose' : 'Click to choose') : 'Set by the host'}</span></div>
   <div style="display:flex;flex-direction:${big ? 'row' : 'column'};gap:${big ? 10 : 8}px">${DSTYLE.map(([k, t, d, ic], i) => { const on = (r.style || 'side') === k; return `<button type="button" ${h ? `data-a="dstyle" data-v="${k}"` : 'disabled'} class="dsty${on ? ' on' : ''}"><span class="dsi">${lu(ic, 'ic')}</span><span style="flex:1;min-width:0;text-align:left"><b>${t}</b>${i ? '' : '<em>Default</em>'}<small>${d}</small></span><span class="dsr">${on ? lu('check', 'ic') : ''}</span></button>`; }).join('')}</div></div></div>`; };
// a run in progress with no deck sent yet: a key back to the packs, the draft or the Deck Builder (the run is kept)
const limBackPanel = big => `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:${big ? 18 : 12}px;padding:${big ? '16px 20px' : '9px 12px'}"><div style="flex:1;min-width:0"><div class="cap">Your deck</div><div style="font-size:${big ? 22 : 16}px;font-weight:700;line-height:1.2">${limMode() === 'draft' ? 'Still drafting' : 'Still building'}</div><div class="mono" style="font-size:11px;color:#7a6250">Your ${limMode() === 'draft' ? 'picks are' : 'pulls are'} kept</div></div><button type="button" data-a="limback" class="k o" style="height:${big ? 50 : 42}px;padding:0 ${big ? 22 : 14}px;font-size:${big ? 17 : 15}px">${lu('back')}Back to the ${limMode() === 'draft' ? 'draft' : 'build'}</button></div></div>`;
const leftPanel = big => limRun() && !meReady() && !midMatch() && !(API.limSent && API.limSent()) ? limBackPanel(big) : !limMode() || limRun() ? deckPanel(big) : limMode() === 'sealed' ? limBoxPanel(big) : '';
const rulesExtra = big => limMode() === 'draft' && !limRun() ? dStylePanel(big) : '';
const readyKey = (h, fs) => meReady() ? `<button type="button" data-a="ready" class="k g" style="flex:2;height:${h}px;font-size:${fs}px">${lu('check')}Ready</button>` : `<button type="button" data-a="ready" class="k o ${waiting() || (!ON.deck && !(limMode() && !limRun())) ? 'off' : ''}" style="flex:2;height:${h}px;font-size:${fs}px">Ready</button>`;
// between games of a best of three: which game is next and the score, so a give-up or a loss doesn't look like the match vanished (2026-12-10 online pass)
// mid-match in a best of three: same deck all match, only siding, rules locked (Zack, 2026-12-11: "best of three should be formatted vs cpu with same decks side decking etc")
const unside = () => { if (ON.deckOrig) { ON.deck = ON.deckOrig; ON.deckOrig = null; } };   // the match is over: back to the deck as built
const midMatch = () => { const m = ON.match; if (!m || !m.bo3 || !m.duels.length || ON.stale || m.final != null) return false; return m.duels.filter(d => d.won).length < 2 && m.duels.filter(d => d.won === false).length < 2; };
const matchLine = () => { const m = ON.match; if (!m || !m.bo3 || !m.duels.length || ON.stale || waiting()) return ''; const w = m.duels.filter(d => d.won).length, l = m.duels.filter(d => d.won === false).length; if (w >= 2 || l >= 2) return '';
  return `<b style="color:#fff7ec;font-size:13px;letter-spacing:.06em">Game ${m.duels.length + 1} of 3 · You ${w} - ${l} ${nm(themSeat()) || 'them'}</b><br>`; };
const readyNote = M => matchLine() + (limMode() && !limRun() ? (meReady() ? `The ${limMode() === 'draft' ? 'draft starts' : 'packs open'} when ${nm(themSeat())} is ready` : waiting() ? 'You can ready up once your friend is in' : limMode() === 'draft' ? 'The draft starts when you are both ready' : 'Packs open when you are both ready') : meReady() ? (M ? `Starts when ${nm(themSeat())} is ready · tap to cancel` : `Starts when ${nm(themSeat())} is ready`) : waiting() ? 'You can ready up once your friend is in' : 'Starts when you are both ready');
// phones: the host's Edit (the compact rules line beside Recent players) opens the rules as a bottom sheet with the web's rows
const rulesSheet = () => ON.editRules ? `<div class="dim" data-a="rulesx"></div><div class="sheet" id="onSheet"><div class="grab"></div><div style="padding:10px 16px 24px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="cap">Room rules</span><span class="mono" style="font-size:11px;color:#7a6250">Set by you, the host</span></div>${segs(false)}<button type="button" data-a="rulesx" class="k o" style="width:100%;height:48px;margin-top:12px">Done</button></div></div>` : '';
function roomH(M) {
  const rec = recentShown();
  if (M) return `<div class="bg"></div>${topB(roomTitle())}<div class="body mscr" style="touch-action:pan-y;overscroll-behavior:contain;bottom:calc(var(--sab,0px) + ${rec ? 84 : 112}px);gap:${limMode() === 'draft' ? 6 : rec ? 8 : 10}px">${codePanel()}
  <div class="pn"><div class="pb" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;padding:8px 10px">${youSeat()}${frSeat()}</div></div>
  ${rec ? recentRow() : ''}${leftPanel()}${rec ? rulesLine() : rulesPhone()}${rulesExtra()}</div>
  <div class="mono note" ${rec ? 'hidden' : ''} style="position:absolute;left:0;right:0;bottom:calc(var(--sab,0px) + 88px);text-align:center;font-size:11px;color:#d9c8b0;z-index:6">${readyNote(1)}</div>
  <div class="foot"><button type="button" data-a="leave" class="k d" style="flex:1;height:52px">${lu('logout')}Leave</button>${readyKey(52, 18)}</div>${rulesSheet()}`;
  return `<div class="bg"></div><div class="wstripe"></div><div class="wz">${webTop(isHost() ? 'Online · Your room' : `Online · ${roomTitle()}`, roomTitle(), 'Leave room')}
  <div class="roomScroll" style="position:absolute;bottom:20px;left:28px;top:104px;width:400px;display:flex;flex-direction:column;gap:16px">${codePanel(1)}${leftPanel(1)}${rec ? recentPanel(1) : ''}</div>
  <div class="roomScroll" style="position:absolute;bottom:90px;left:452px;right:28px;top:104px;display:flex;flex-direction:column;gap:18px">
   <div class="pn"><div class="pb" style="display:grid;grid-template-columns:minmax(0,1fr) 60px minmax(0,1fr);align-items:center;padding:8px 20px">${youSeat(1)}<div style="text-align:center;font:700 30px 'Space Grotesk';color:#b83a06">VS</div>${frSeat(1)}</div></div>
   ${rulesWeb()}${rulesExtra(1)}</div>
  <div style="position:absolute;right:28px;bottom:22px;display:flex;align-items:center;gap:18px"><span class="mono" style="font-size:12px;color:#d9c8b0">${readyNote(0)}</span><div style="display:flex;width:240px">${readyKey(54, 20)}</div></div></div>`;
}

/* ---------- 7. Result ---------- */
// how the last duel ended, in a line under the score: a loss by the clock or a dropped connection read as a bug when nothing said so (2026-12-10 online pass)
function endWhy(m, b) { const d = m.duels[m.duels.length - 1]; if (!d || !d.how) return ''; const w = d.won, them = nm(b) || 'Your opponent';
  return { concede: w ? `${them} gave up.` : 'You gave up.', timeout: w ? `${them} ran out of time.` : 'You ran out of time.', disconnect: w ? `${them} left and didn't come back.` : 'You were away too long and lost the duel.', draw: 'Both players hit 0 at once.', stuck: 'The duel stopped and was called off.' }[d.how] || ''; }
// XP from this match (online games count x1.5 and go on the Online board): the total, the level bar, or why a game earned none (Zack, 2026-12-10)
function xpLine(m, big) {
  const got = m.duels.filter(d => d.xpr), sum = got.reduce((a, d) => a + (d.xp || 0), 0), last = got.length ? got[got.length - 1].xpr : null;
  if (!last) return signedIn() ? '' : `<div class="mono" style="font-size:12px;color:#d9c8b0;margin-top:8px">Sign in to earn XP from online duels</div>`;
  const c = (last.claimed || [])[0] || {}, pct = Math.max(0, Math.min(100, Math.round(100 * (last.into || 0) / (last.need || 1))));
  /* the opponent conceded or dropped and you stayed (Zack's card, 2026-12-16): say so on the XP line */
  const ld = m.duels[m.duels.length - 1] || {}, left = ld.won === true && (ld.how === 'concede' || ld.how === 'disconnect') ? 'Opponent left · ' : '';
  const why = !sum ? esc(left + (c.why || 'No XP for this duel.')) : `${left}+${sum} XP · Level ${last.level}`;
  return `<div style="margin:12px auto 0;max-width:${big ? 420 : 320}px"><div class="mono" style="font-size:${big ? 15 : 13}px;color:#ffb27a;font-weight:700">${why}</div>${sum ? `<div style="height:8px;border-radius:4px;background:#3a2a20;margin-top:7px;overflow:hidden"><i style="display:block;height:100%;width:${pct}%;background:linear-gradient(90deg,#e8501a,#ff7a2a,#f5c33b)"></i></div><div class="mono" style="font-size:11px;color:#d9c8b0;margin-top:5px">${last.need>0?Math.max(0,last.need-(last.into||0)).toLocaleString('en-US')+' XP to level '+(last.level+1)+' · ':''}Online ×1.5</div>` : ''}</div>`;
}
const repLink = () => API.canReport && API.canReport() ? `<button type="button" data-a="oreport" class="mono" style="align-self:center;background:none;border:0;color:#d9c8b0;font-size:12px;letter-spacing:.12em;text-decoration:underline;padding:10px 12px;min-height:44px;cursor:pointer">REPORT PLAYER</button>` : '';   // AFK or stalling (2026-12-13)
function limResH(big, b) {
  if (limMode() === 'draft') { const rows = [0, 1].map(i => API.limRow && API.limRow(i)), r = rulesOf(), cw = big ? 40 : 34;
    return `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px' : '10px 14px'}"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><div class="cap">Drafted decks</div><div class="mono" style="font-size:11px;color:#7a6250">${esc(limPool(r)[1])} pool · ${r.style === 'shared' ? 'Shared packs' : 'Side by side'}</div></div>
      ${rows.map((R, i) => R ? `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;${i ? 'border-top:1px solid #e2d6c2' : ''}">${frame(i ? b : (ON.match && ON.match.me) || meSeat() || me(), big ? 48 : 40)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:${big ? 17 : 15}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(R.name)}</div><div class="mono" style="font-size:11px;color:#7a6250">${i ? nm(b) : 'you'} · ${R.mons} monsters</div><div style="display:flex;gap:4px;margin-top:5px">${R.keys.slice(0, big ? 6 : 5).map(id => `<span data-a="limcard" data-id="${id}" style="cursor:pointer">${card(id, cw)}</span>`).join('')}</div></div><button type="button" data-a="limlist" data-i="${i}" class="k" style="height:40px;padding:0 ${big ? 14 : 12}px;font-size:15px;flex:none">${lu('eye')}${big ? 'Deck list' : 'List'}</button></div>` : `<div class="mono" style="font-size:12px;color:#7a6250;padding:10px 0">${API.limRow ? 'Loading both decks...' : ''}</div>`).join('')}</div></div>`; }
  const R = (API.limRev && API.limRev()) || null, mode = limMode(), them = nm(b), tab = ON.limTab || 0, view = ON.limView || 'deck';
  const S = R && R.seats ? R.seats[tab] : null, d = S && S.deck, n = big ? 10 : 6, w = big ? 44 : Math.floor((Math.min(innerWidth, 430) - 32 - 28 - (n - 1) * 4) / n);
  const ids = !S ? [] : view === 'pulls' ? (S.pulls || []) : [...(d.main || []), ...(d.extra || [])];
  const tabs = `<div style="display:flex;gap:6px;margin-bottom:10px">${[0, 1].map(i => `<button type="button" data-a="limtab" data-i="${i}" class="k ${tab === i ? 'o' : ''}" style="flex:1;height:38px;font-size:14px">${i ? esc(them) : 'You'}</button>`).join('')}</div>`;
  const sw = S ? `<div class="mono" style="display:flex;gap:14px;font-size:12px;margin-bottom:8px"><a data-a="limview" data-v="deck" style="cursor:pointer;color:${view === 'deck' ? '#b83a06' : '#7a6250'};font-weight:${view === 'deck' ? 700 : 400}">Deck · ${(d.main || []).length} + ${(d.extra || []).length}</a><span style="color:#c9b9a2">|</span>${mode === 'sealed' ? `<a data-a="limview" data-v="pulls" style="cursor:pointer;color:${view === 'pulls' ? '#b83a06' : '#7a6250'};font-weight:${view === 'pulls' ? 700 : 400}">All pulls · ${(S.pulls || []).length}</a>` : `<a data-a="limlist" style="cursor:pointer;color:#7a6250">List</a>`}</div>` : '';
  const grid = S ? `<div style="display:grid;grid-template-columns:repeat(${n},${w}px);gap:4px;max-height:${big ? 220 : 190}px;overflow-y:auto">${ids.map(id => `<span data-a="limcard" data-id="${id}" style="cursor:pointer">${card(id, w)}</span>`).join('')}</div>` : `<div class="mono" style="font-size:12px;color:#7a6250;padding:10px 0">${R ? 'No deck to show' : 'Loading both decks...'}</div>`;
  return `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px' : '10px 14px'}"><div class="cap" style="margin-bottom:8px">${mode === 'draft' ? 'Drafted decks' : 'Decks and pulls'}</div>${tabs}${sw}${grid}</div></div>`;
}
/* web Sealed results (the approved mock-up, sealed-friends results-web): both players side by side, each with Deck / All pulls and Open full list */
function limWideH(a, b) { const R = (API.limRev && API.limRev()) || null, m = ON.match || { duels: [] }, mine = m.duels.filter(d => d.won).length, theirs = m.duels.filter(d => d.won === false).length;
  ON.limViews = ON.limViews || ['deck', 'deck'];
  const side = i => { const S = R && R.seats ? R.seats[i] : null, d = S && S.deck, v = ON.limViews[i], p = i ? b : a, w = i ? theirs : mine, xl = (ON.match && ON.match.fmt) === 'edison' ? 'Extra' : 'Fusion';
    const seg = (k, t) => `<button type="button" data-a="limviewi" data-i="${i}" data-v="${k}" style="flex:1;height:36px;border:0;font:700 14px 'Space Grotesk';cursor:pointer;${v === k ? 'background:#f26a1f;color:#fff' : 'background:#fbf4e6;color:#2a1d14'}">${t}</button>`;
    const g = ids => `<div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:5px">${ids.map(id => `<span data-a="limcard" data-id="${id}" style="cursor:pointer">${card(id, 29)}</span>`).join('')}</div>`;
    const cap = t => `<div class="cap" style="margin:8px 0 5px">${t}</div>`;
    return `<div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:10px">${frame(p, 46)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:18px">${nm(p)}${i ? '' : ' <span style="font-weight:400;font-size:12px;color:#7a6250">(you)</span>'}</div><div class="mono" style="font-size:11px;color:${w ? '#2f8a5a' : '#b83a06'}">Won ${w} duel${w === 1 ? '' : 's'}</div></div><button type="button" data-a="limlist" data-i="${i}" class="k" style="height:36px;padding:0 13px;font-size:13px">${lu('eye')}Open full list</button></div>
      <div style="display:flex;border:2px solid #1d130c;border-radius:8px;overflow:hidden;margin-top:10px">${seg('deck', `Deck · ${d ? (d.main || []).length + ' + ' + (d.extra || []).length : '...'}`)}${seg('pulls', `All pulls · ${S ? (S.pulls || []).length : '...'}`)}</div>
      ${!S ? '<div class="mono" style="font-size:13px;color:#7a6250;padding:14px 0">Loading both decks...</div>' : v === 'pulls' ? cap('All pulls · ' + (S.pulls || []).length) + `<div style="max-height:240px;overflow-y:auto">${g(S.pulls || [])}</div>` : cap('Main Deck · ' + (d.main || []).length) + g(d.main || []) + cap(xl + ' Deck · ' + (d.extra || []).length) + g(d.extra || [])}</div>`; };
  return `<div class="pn"><div class="pb" style="padding:15px 24px 17px"><div style="display:flex;align-items:center;gap:7px;color:#2f8a5a;font-weight:700;font-size:13px;margin-bottom:8px">${lu('eye')}Pulls and decks are open now: look at what you both pulled and built.</div><div style="display:flex;gap:36px">${side(0)}<div style="width:2px;background:#e2d6c2"></div>${side(1)}</div></div></div>`; }
const limKeysWebH = () => { const sent = ON.rematchSent;
  return `<button type="button" data-a="limnew" class="k o${sent ? ' off' : ''}" style="height:44px;padding:0 26px;font-size:16px">${lu('package')}Rematch with new packs</button><button type="button" data-a="limkeep" class="k${sent ? ' off' : ''}" style="height:44px;padding:0 17px;font-size:16px">${lu('refresh')}Rematch, same decks</button><button type="button" data-a="limsave" class="k" style="height:44px;padding:0 17px;font-size:16px">${lu('save')}Save my deck</button><button type="button" data-a="toroom" class="k d" style="height:44px;padding:0 17px;font-size:16px">Back to room</button>`; };
const limKeysH = () => { const mode = limMode(), sent = ON.rematchSent;
  return mode === 'draft' ? `<button type="button" data-a="limkeep" class="k o${sent ? ' off' : ''}" style="height:54px;font-size:18px">${lu('refresh')}Rematch with these decks</button>
  <div style="display:flex;gap:12px"><button type="button" data-a="limnew" class="k" style="flex:1;height:50px">Draft again</button><button type="button" data-a="review" class="k" style="flex:1;height:50px">Review</button><button type="button" data-a="toroom" class="k d" style="flex:1;height:50px">Back to room</button></div>${repLink()}`
  : `<button type="button" data-a="limnew" class="k o${sent ? ' off' : ''}" style="height:54px;font-size:18px">${lu('refresh')}Rematch with new packs</button>
  <div style="display:flex;gap:12px"><button type="button" data-a="limsave" class="k" style="flex:1;height:50px">Save my deck</button><button type="button" data-a="toroom" class="k d" style="flex:1;height:50px">Back to room</button></div>${repLink()}`; };
// Room display names alone do not verify an account. Match against the
// signed-in player's recent opponents before offering to send a request.
function resultFriend(m,b){
  if (!signedIn() || !b?.name || /^(guest|opponent|you)$/i.test(b.name)) return '';
  const known=G.friends?.state?.data;
  const same=p=>p.name?.toLowerCase()===b.name.toLowerCase();
  const label=m.friendLabel||(known?.friends?.some(same)?'Friends':known?.outgoing?.some(same)?'Request sent':known?.incoming?.some(same)?'Request received':'');
  return `<button type="button" class="k" data-a="friendResult" style="width:100%;min-height:42px;margin-top:12px" ${label||m.friendBusy?'disabled':''}>${esc(label||(m.friendBusy?'Checking…':'Add friend'))}</button>`;
}
function resultH(M) {
  const m = ON.match || { duels: [], fmt: 'goat', bo3: true }, mine = m.duels.filter(d => d.won).length, theirs = m.duels.filter(d => d.won === false).length;
  const head = m.final === 'draw' ? 'DRAW' : (m.final != null ? m.final : mine > theirs) ? 'YOU WIN' : 'YOU LOSE', big = !M;
  const a = m.me || meSeat() || me(), b = m.them || themSeat() || { name: 'Opponent' };
  const body = `<div style="text-align:center"><div class="mono" style="font-size:${big ? 16 : 14}px;letter-spacing:.3em;color:#f5c33b;font-weight:700">${head}</div><div style="font:700 ${big ? 80 : 72}px/1 'Space Grotesk';color:#fff7ec;margin-top:6px">${m.bo3 ? `${mine} - ${theirs}` : head === 'YOU WIN' ? '1 - 0' : head === 'DRAW' ? '0 - 0' : '0 - 1'}</div>${endWhy(m, b) ? `<div style="font-size:${big ? 17 : 15}px;color:#fff7ec;margin-top:8px;font-weight:600">${endWhy(m, b)}</div>` : ''}${xpLine(m, big)}<div class="mono" style="font-size:12px;color:#d9c8b0;margin-top:6px;letter-spacing:.1em">${m.bo3 ? 'BEST OF THREE' : 'SINGLE DUEL'} · ${fmtUp(isFmt(m.fmt) ? m.fmt : 'goat')}${limMode() ? ' ' + limMode().toUpperCase() : ''}</div></div>
  <div class="pn"><div class="pb" style="padding:${big ? '18px 26px' : '12px 16px'}"><div class="versus" style="display:flex;align-items:center;gap:12px">${frame(a, big ? 64 : 48)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:${big ? 20 : 17}px">${nmFit(a)}</div><div class="tn ${tcls(a)}" style="font-size:12px;white-space:nowrap">${tname(a)}</div></div><b class="mono" style="font-size:${big ? 20 : 16}px;color:#b83a06">vs</b><div style="flex:1;min-width:0;text-align:right"><div style="font-weight:700;font-size:${big ? 20 : 17}px">${nmFit(b)}</div><div class="tn ${tcls(b)}" style="font-size:12px;white-space:nowrap">${tname(b)}</div></div>${frame(b, big ? 64 : 48)}</div>${resultFriend(m,b)}
  <div style="margin-top:10px">${m.duels.map((d, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid #e2d6c2;font-size:16px"><span>Duel ${i + 1}</span><span class="mono" style="font-size:12px;color:#7a6250">${d.turn ? 'Turn ' + esc(d.turn) : ''}${d.xp > 0 ? ` · <b style="color:#b83a06">+${d.xp} XP</b>` : ''}</span><b class="mono" style="color:${d.won ? '#2f8a5a' : '#b83a06'};width:50px;text-align:right">${d.won ? 'Won' : d.won === false ? 'Lost' : 'Draw'}</b>${d.rid ? `<button type="button" data-a="rewatch" data-i="${i}" class="k" style="height:36px;padding:0 12px;margin-left:10px;font-size:13px">${lu('eye')}Watch</button>` : ''}</div>`).join('')}</div></div></div>
  ${limMode() && M ? limResH(big, b) : ''}<div style="display:flex;flex-direction:column;gap:12px">${limMode() ? limKeysH() : ON.room && ON.room.mm ? `<button type="button" data-a="mmagain" class="k o" style="height:54px;font-size:18px">${lu('refresh')}Find another match</button><div class="mono" style="text-align:center;font-size:11px;color:#d9c8b0;margin-top:-4px">Same format and deck, back in line</div>
  <div style="display:flex;gap:12px"><button type="button" data-a="review" class="k" style="flex:1;height:50px">Review</button><button type="button" data-a="mmhome" class="k d" style="flex:1;height:50px">Online home</button></div>${repLink()}</div>` : `<button type="button" data-a="rematch" class="k o${ON.rematchSent ? ' off' : ''}${ON.rematchIn && !ON.rematchSent ? ' pulse' : ''}" style="height:54px;font-size:18px">${lu('refresh')}Rematch</button><div class="mono" style="text-align:center;font-size:11px;color:#d9c8b0;margin-top:-4px">${ON.rematchSent ? `Rematch ask sent to ${nm(b)}` : ON.rematchIn ? `<b style="color:#ffb27a">${nm(b)} wants a rematch. Tap Rematch to play again.</b>` : `Sends ${nm(b)} a rematch ask`}</div>
  <div style="display:flex;gap:12px"><button type="button" data-a="review" class="k" style="flex:1;height:50px">Review</button><button type="button" data-a="toroom" class="k d" style="flex:1;height:50px">Back to room</button></div>${repLink()}`}</div>`;
  if (!M && limMode() === 'draft') return `<div class="bg"></div><div class="wstripe"></div><div class="wz"><div class="res" style="position:absolute;left:122px;top:56px;width:497px;display:flex;flex-direction:column;gap:16px;max-height:calc(100% - 72px);overflow-y:auto">${body}</div><div style="position:absolute;left:652px;top:0;bottom:0;width:508px;display:flex;align-items:center"><div style="width:100%">${limResH(true, b)}</div></div></div>`;
  if (!M && limMode() === 'sealed') { const sc = body.slice(0, body.indexOf('\n  <div class="pn">'));
    return `<div class="bg"></div><div class="wstripe"></div><div class="wz"><div style="position:absolute;left:62px;right:62px;top:16px;bottom:12px;display:flex;flex-direction:column;gap:14px;overflow-y:auto">${sc}${limWideH(a, b)}<div style="display:flex;justify-content:center;gap:16px">${limKeysWebH()}</div>${repLink()}</div></div>`; }
  if (M) return `<div class="bg"></div><div class="res" style="position:absolute;left:16px;right:16px;top:calc(var(--ft) + 51px);display:flex;flex-direction:column;gap:18px;bottom:16px;overflow-y:auto">${body}</div>`;
  return `<div class="bg"></div><div class="wstripe"></div><div class="wz"><div class="res" style="position:absolute;left:390px;top:56px;width:500px;display:flex;flex-direction:column;gap:16px;max-height:calc(100% - 72px);overflow-y:auto">${body}</div></div>`;
}

/* ---------- the screen ---------- */
let SEC = null;
function section() {
  if (SEC && SEC.isConnected) return SEC;
  SEC = document.getElementById('s-online');
  if (!SEC) { SEC = document.createElement('section'); SEC.className = 'screen'; SEC.id = 's-online'; SEC.innerHTML = '<div id="onBody"></div>';
    const ref = document.getElementById('s-friends') || document.querySelector('#stage .screen'); (ref ? ref.parentNode : (G.stage || document.getElementById('stage'))).appendChild(SEC); }
  if (!SEC.querySelector('#onBody')) SEC.insertAdjacentHTML('beforeend', '<div id="onBody"></div>');
  const h = SEC.querySelector('#onBody'); if (!h.dataset.on) { h.dataset.on = 1; h.addEventListener('click', onClick); h.addEventListener('change', e => { const s = e.target.closest('select[data-rk]'); if (!s) return; const k = s.dataset.rk, x = RL().find(r => r[1] === k), v = x && x[2].find(o => String(o[0]) === s.value); if (v) setRule(k, v[0]); });   // phones: each room rule is a real dropdown (the phone's own picker) (Zack, 2026-12-10: "dropdowns arent working in duel room settings for room rules on mobile")
  h.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-a][role=button]')) { e.preventDefault(); e.target.click(); } }); }
  return SEC;
}
const onScreen = () => !!(G && G.cur && G.cur() === 'online') || (DEMO && DEMO.on);
const NONAV = new Set(['room', 'result', 'duel', 'dropped', 'rewind']);
/* the room's deck and match, kept in this tab (a player's report R-1745, 2026-12-14: "Deck randomly changes in online games when going to game 2"):
   phones often reload a tab that sat in the background between games. The seat came back, but the deck and the match record didn't, so the
   room screen, the next game's name tag and the Quick match siding screen used your default deck (the last one you picked against the
   computer) and the room then refused it or kept playing your real one. Now they come back with the seat. */
const OKEEP = 'lrplay:onroom';
function keepOn() { try { const c = ON.room && ON.room.code; if (!c || !ON.deck) return;
  const m = ON.match && { ...ON.match, duels: ON.match.duels.map(d => ({ won: d.won, turn: d.turn, how: d.how, xp: d.xp })) };   // no duel logs: they're big, and the review isn't needed back
  sessionStorage.setItem(OKEEP, JSON.stringify({ code: c, deck: ON.deck, orig: ON.deckOrig || null, match: m || null })); } catch (e) {} }
function backOn(code) { try { const k = JSON.parse(sessionStorage.getItem(OKEEP) || 'null'); if (!k || !k.deck || k.code !== code) return false;
  ON.deck = k.deck; ON.deckOrig = k.orig || null; ON.match = k.match || null; return true; } catch (e) { return false; } }
function paint() {
  if (API.painted) setTimeout(API.painted, 0);   // the picture over this screen keeps its keys in step (a rematch ask, the other player gone)
  keepOn();
  const sec = section(), h = sec.querySelector('#onBody'), M = MOB(), stg = G.stage || document.getElementById('stage');
  if (stg) { stg.classList.toggle('o-nonav', NONAV.has(ON.scr)); if (M) stg.querySelectorAll('#mTabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === (document.getElementById('s-pick') ? 'pick' : 'title'))); }   /* since the Duel step (option A, 2026-12-11) Online sits under Duel */   // Online lives under Home, as drawn
  if (DEMO && DEMO.duel) return;   // a demo duel screen draws itself
  h.className = 'onx' + (M ? ' onm' : '');
  const qel = h.querySelector('#onCode'), foc = qel && document.activeElement === qel;
  const scroll = Array.from(h.querySelectorAll('.o-roomScroll,.o-mscr'), el => el.scrollTop), invLeft = (h.querySelector('.o-invrow') || {}).scrollLeft || 0;
  h.innerHTML = self.lrBarIn(pfx(ON.scr === 'join' ? joinH(M) : ON.scr === 'room' ? roomH(M) : ON.scr === 'result' ? resultH(M) : homeH(M)), !M); frFill(h);
  if (paint.scr === ON.scr) h.querySelectorAll('.o-roomScroll,.o-mscr').forEach((el, i) => { el.scrollTop = scroll[i] || 0; }); paint.scr = ON.scr;   /* another page (a new room after Online) starts at the top */ { const x = h.querySelector('.o-invrow'); if (x) x.scrollLeft = invLeft; }
  if (!['join', 'room', 'result'].includes(ON.scr)) mmHome();
  const q = h.querySelector('#onCode'); if (q) { q.oninput = () => { const v = q.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); ON.code = v; ON.joinErr = ''; paint(); };
    q.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') act('dojoin'); if (e.key === 'Escape') { q.blur(); back(); } };
    if (foc || ON.focusCode) { ON.focusCode = 0; q.focus({ preventScroll: true }); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } }
  if (M) { const sh = h.querySelector('#onSheet'); if (sh && G.sheetSwipe) G.sheetSwipe(sh, () => { ON.editRules = false; paint(); }); }
}
export function onlineShow(screen) {
  ON.scr = screen || 'home'; ON.joinErr = ''; ON.editRules = false;
  if (screen === 'join') { ON.code = ON.code || ''; ON.focusCode = !MOB(); }
  if (screen === 'room') loadRecent();
  section(); if (G.cur && G.cur() !== 'online' && G.show) G.show('online'); paint();
}
function back() {
  if (ON.editRules) { ON.editRules = false; return paint(); }
  if (ON.scr === 'join') { ON.scr = 'home'; return paint(); }
  if (ON.scr === 'room') return act('leave');
  if (ON.scr === 'result' && ON.room && ON.room.mm) return act('mmhome');   // a Quick match has no room to go back to
  if (ON.scr === 'result') { ON.scr = 'room'; return paint(); }
  if (G.show) G.show(API.backTo || 'title');
}
function onClick(e) {
  const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.classList.contains('o-off') && !['ready'].includes(b.dataset.a)) return;
  act(b.dataset.a, b);
}
async function act(a, el) {
  const N = net(); play('click');
  if (a === 'friendResult') {
    const m=ON.match,name=m?.them?.name||themSeat()?.name;
    if(!m||!name||m.friendBusy||m.friendLabel||!signedIn())return;
    m.friendBusy=true;el.disabled=true;
    try{
      if(TESTNET){m.friendLabel='Request sent';return}
      const friends=G.friends;
      if(!friends?.requestRecent)return toast('Friends unavailable. Try again later.');
      const result=await friends.requestRecent(name,()=>m===ON.match&&ON.scr==='result');
      if(result)m.friendLabel=result;
    }catch{toast('Could not check the request. Try again.')}
    finally{m.friendBusy=false;if(m===ON.match&&ON.scr==='result')paint()}
    return;
  }
  if (a === 'back') return back();
  if (a === 'dark') { if (G.dkToggle) G.dkToggle(); return paint(); }
  if (a === 'friends') return G.show('friends');   // Friends' key (1.95: the Collection tile took Friends' spot on home)
  if (a === 'signin') return G.signIn ? G.signIn() : toast('Sign in from your Profile.');
  if (a === 'signup') return G.signUp ? G.signUp() : toast('Create an account from your Profile.');
  if (a === 'mmfmt') { if (ON.mm) return toast('Cancel your search to change the format.'); const v = isFmt(el.dataset.v) ? el.dataset.v : 'edison'; if (v === mmFmt()) return; MM.fmt = v; try { localStorage.setItem('lrplay:mmfmt', v); } catch (e) {} return paint(); }
  if (a === 'mmbo') { if (ON.mm) return toast('Cancel your search to change the match length.'); const v = el.dataset.v === '3' ? 3 : 1; if (v === mmBo()) return; MM.bo = v; try { localStorage.setItem('lrplay:mmbo', String(v)); } catch (e) {} return paint(); }
  if (a === 'mmnb') { if (ON.mm) return toast('Cancel your search to change the banlist.'); const v = el.dataset.v === '1'; if (v === mmNb()) return; MM.nb = v; try { localStorage.setItem('lrplay:mmnb', v ? '1' : '0'); } catch (e) {} return paint(); }
  if (a === 'mmdeck') { if (ON.mm) return toast('Cancel your search to change your deck.'); if (!API.pickDeck) return toast('Pick your deck from the Decks tab.'); const f = mmFmt(), d = await API.pickDeck(f, MM.decks[f], mmNb()); if (d) MM.decks[f] = d; return paint(); }
  if (a === 'mmfind') { mmAskNotify(); return mmFind(); }
  // after a Quick match: leave its room (never shown) and search again, or go to the Online home
  if (a === 'mmagain' || a === 'mmhome') { const L = MM.last; if (N) N.leave(); ON.room = null; ON.match = null; unside(); ON.scr = 'home'; paint(); if (a === 'mmagain' && L) return mmFind(L.fmt, L.deck, L.bo); return; }
  if (a === 'mmcancel') { if (ON.mm && N && N.mmCancel) N.mmCancel(); return mmStop(); }
  if (a === 'mmkeep') { MM.longOpen = false; return mmSync(); }
  if (a === 'mmcpu') { MM.longOpen = false; mmPaint(); return G.show && G.show('mode'); }
  if (a === 'mmdark') { if (G.dkToggle) G.dkToggle(); return mmPaint(); }
  if (a === 'mmaccept') { if (!ON.mm || ON.mm.st !== 'found' || ON.mm.accepted) return; ON.mm.accepted = true; if (N && N.mmAccept) N.mmAccept(); return mmPaint(); }
  if (a === 'mmdecline') { if (!ON.mm || ON.mm.st !== 'found' || ON.mm.accepted) return; if (N && N.mmDecline) N.mmDecline(); return mmStop(); }
  if ((a === 'join' || a === 'create') && ON.mm) return toast('Cancel your match search first.');
  if (a === 'join') return onlineShow('join');
  if (a === 'create') { if (!N || ON.busy) return; ON.busy = true; paint();
    /* the room starts in the host's own format: the deck picked, else the last room's format, else the format last played (a player's report
       R-1810, 2026-12-15: every room opened as Goat, so a friend only ever saw Goat decks unless the host found the Format rule) */
    const f0 = roomFmt0(), r0 = { ...DEF_RULES, fmt: f0 };
    try { const r = await N.create({ fmt: f0, rules: { ...r0 } }); ON.room = { you: 0, seats: [false, false], host: me(), guest: null, rules: { ...r0 }, code: r && r.code, ...(ON.room && ON.room.live && ON.room.code === (r && r.code) ? ON.room : {}) }; ON.busy = false; ON.match = null; await defaultDeck(); return onlineShow('room'); }
    catch (err) { ON.busy = false; paint(); return toast((err && err.message) || "Couldn't make a room. Try again in a moment."); } }
  if (a === 'dojoin') { if (!N || ON.code.length < 6 || ON.busy) return; ON.busy = true; paint();
    try { await defaultDeck(); await N.join(ON.code, ON.deck); ON.busy = false; ON.match = null; ON.room = ON.room && ON.room.live && ON.room.code === ON.code ? ON.room : { you: 1, seats: [false, false], host: null, guest: me(), rules: { ...DEF_RULES }, code: ON.code }; return onlineShow('room'); }
    catch (err) { ON.busy = false; ON.joinErr = (err && err.message) || "Couldn't join that room."; return paint(); } }
  if (a === 'copy') { try { await navigator.clipboard.writeText(R().code || ''); toast('Room code copied.'); } catch (e) { toast('Room code: ' + (R().code || '')); } return; }
  if (a === 'share') { const url = location.origin + location.pathname + '?room=' + encodeURIComponent(R().code || '');
    try { if (navigator.share) await navigator.share({ title: 'Learn Retro Play', text: 'Duel me in my room: ' + R().code + (roomNb() ? ' (No banlist)' : ''), url }); else { await navigator.clipboard.writeText(url); toast('Room link copied.'); } } catch (e) {} return; }
  if (a === 'deck' && midMatch()) { if (!API.sideDeck || !ON.deck || !ON.deck.src) return toast('In a best of three you keep your deck until the match ends.');
    const m = ON.match, w = m.duels.filter(d => d.won).length, l = m.duels.filter(d => d.won === false).length, base = ON.deck;
    const r = await API.sideDeck(rulesOf().fmt, base.src, { game: m.duels.length + 1, score: [w, l], them: nm(themSeat()) }); if (!r) return paint();
    ON.deckOrig = ON.deckOrig || base; ON.deck = { ...base, src: r, swapped: r.swapped }; if (meReady() && N) N.ready(ON.deck); toast(r.swapped ? `${r.swapped} card${r.swapped === 1 ? '' : 's'} sided in.` : 'No cards swapped.'); return paint(); }
  if (a === 'dedit') { if (!edOk()) return; const d = await API.editDeck(rulesOf().fmt, ON.deck, roomNb()); if (!d) return paint();
    const was = JSON.stringify(ON.deck.src || {}), now = JSON.stringify(d.src || {}); ON.deck = d;
    if (was !== now && meReady() && N) { N.ready(null); setSeat(false); toast(d.problem ? 'Deck edited. ' + d.problem : 'Deck edited. Press Ready again when you are set.'); }
    else if (d.problem) toast(d.problem);
    return paint(); }
  if (a === 'deck') { if (!API.pickDeck) return toast('Pick your deck from the Decks tab.'); const d = await API.pickDeck(rulesOf().fmt, ON.deck, roomNb()); if (d) { ON.deck = d; if (meReady() && N) N.ready(d); } return paint(); }
  if (a === 'rule') { const k = el.dataset.k, x = RL().find(r => r[1] === k), cur = rulesOf()[k], i = x[2].findIndex(o => o[0] === cur); return setRule(k, x[2][(i + 1) % x[2].length][0]); }
  if (a === 'set') { const k = el.dataset.k, x = RL().find(r => r[1] === k), v = x[2].find(o => String(o[0]) === el.dataset.v); return v ? setRule(k, v[0]) : null; }
  if (a === 'rules') { ON.editRules = true; return paint(); }
  if (a === 'rulesx') { ON.editRules = false; return paint(); }
  if (a === 'invite') { const id = el.dataset.id; if (!N || ON.invited.has(id)) return; ON.invited.add(id); paint(); try { await N.invite(id); toast('Invite sent.'); } catch (e) { ON.invited.delete(id); paint(); toast((e && e.message) || "Couldn't send that invite."); } return; }
  if (a === 'dstyle') return setRule('style', el.dataset.v === 'shared' ? 'shared' : 'side');
  if (a === 'ready') { if (!N) return; if (meReady()) { N.ready(null); setSeat(false); return paint(); }
    if (waiting()) return toast('You can ready up once your friend is in.'); if (limMode() && !limRun()) { N.ready(null, { lim: true }); setSeat(true); return paint(); }   // Sealed or Draft: Ready opens the packs, no deck yet
    roomFresh(); deckRecheck(); if (!ON.deck) return toast('Pick a deck first.'); if (ON.deck.problem) return toast(ON.deck.problem + ' Fix it with Edit deck or Change deck.'); N.ready(ON.deck); setSeat(true); return paint(); }
  // leaving always asks; the host's leave closes the room for both players (Zack, 2026-12-10: "if you go to create a room and then you go to back out of that room or leave, it should ask you, are you sure? And then if they say yes, then it closes down the room")
  if (a === 'leave') { const ok = !G.ask || await (isHost() ? G.ask('Close this room? ' + (waiting() ? 'The room code will stop working.' : 'Your friend will be sent back too.'), 'Close room') : G.ask('Leave this room?', 'Leave')); if (!ok) return false; if (N) N.leave(); ON.room = null; ON.match = null; unside(); ON.invited.clear(); ON.scr = 'home'; paint(); return true; }
  if (a === 'rematch') { if (!N || ON.rematchSent) return; N.rematch(); ON.rematchSent = true; return paint(); }
  if (a === 'oreport') { if (API.reportPlayer) API.reportPlayer(); return; }
  if (a === 'rewatch') { const d = ON.match && ON.match.duels[+el.dataset.i]; if (d && d.rid && self.lrWatchOnline) return self.lrWatchOnline(d.rid, d.seat, { from: 'online' }); return toast('This duel has no replay.'); }   // Rewatch (2026-12-16)
  if (a === 'review') { if (API.review) return API.review(ON.match); return toast('No review was saved for this match.'); }
  if (a === 'toroom') { ON.scr = 'room'; return paint(); }
  if (a === 'limtab') { ON.limTab = +el.dataset.i; return paint(); }
  if (a === 'limview') { ON.limView = el.dataset.v; return paint(); }
  if (a === 'limcard') { if (API.limCard) API.limCard(el.dataset.id); return; }
  if (a === 'limviewi') { ON.limViews = ON.limViews || ['deck', 'deck']; ON.limViews[+el.dataset.i] = el.dataset.v; paint(); return; }
  if (a === 'limlist') { if (API.limList) API.limList(el.dataset.i != null ? +el.dataset.i : ON.limTab || 0); return; }
  if (a === 'limsave') { if (API.limSave) API.limSave(); return; }
  if (a === 'limnew' || a === 'limkeep') { if (!N || ON.rematchSent) return; ON.rematchSent = true; ON.limTab = 0; ON.limView = 'deck';
    if (a === 'limkeep' && ON.deck && ON.deck.src) N.ready(ON.deck, { keep: true, pulls: ON.deck.pulls }); else N.ready(null, { lim: true });
    ON.scr = 'room'; return paint(); }
  if (a === 'limback') { if (API.limBack) API.limBack(); return; }
}
function setSeat(v) { const r = R(); if (!r.seats) r.seats = [false, false]; r.seats[r.you || 0] = v; }
function setRule(k, v) { if (!isHost() || midMatch()) return; const r = { ...rulesOf(), [k]: v };
  // a Sealed or Draft room plays its pool's format (the room checks decks against it); a pool's own boxes replace the last pool's
  if (k === 'mode' && v !== 'duel' && !r.pool) r.pool = limPool(r)[0];
  if ((k === 'pool' || k === 'mode') && r.mode !== 'duel') { const P = limPool(r); r.pool = P[0]; if (isFmt(P[2])) r.fmt = P[2]; const bx = (API.limBoxes && API.limBoxes(P[0])) || []; if (!bx.some(b => b[0] === r.packs)) r.packs = 'box'; } ON.room.rules = r; const N = net(); if (N) N.setRules(r);
  if (k === 'fmt' && isFmt(v)) { try { localStorage.setItem('lrplay:roomfmt', v); } catch (e) {} }   // the next room opens in it (R-1810)
  if (k === 'fmt' && ON.deck && ON.deck.fmt && ON.deck.fmt !== v) { ON.deck = null; defaultDeck().then(paint); } deckRecheck(); paint(); }
// the room's banlist rule decides whether your deck fits: checked again whenever the rules change (a No banlist deck in a room switched back to the format's banlist shows why it can't be used)
/* a Sealed or Draft deck (d.lim) is checked like the server does (room.js: roomNb || limOf), against its own pulls, never the format's card pool:
   a Battle City sealed deck was refused because its cards "aren't part of the Goat card pool" (R-1891, 2026-12-16) */
function deckRecheck() { const d = ON.deck; if (d && d.src && API.deckCheck && !midMatch()) d.problem = API.deckCheck(rulesOf().fmt, d, roomNb() || !!d.lim) || null; }
async function defaultDeck() { if (ON.deck) { roomFresh(); return deckRecheck(); } const fmt = rulesOf().fmt; if (API.defaultDeck) { try { ON.deck = await API.defaultDeck(fmt); } catch (e) {} } deckRecheck(); }
async function loadRecent() { const N = net(); if (!N || !N.recent) return; try { const L = await N.recent(), was = JSON.stringify(ON.recent); ON.recent = Array.isArray(L) ? L : []; if (ON.scr === 'room' && JSON.stringify(ON.recent) !== was) invPaint(); } catch (e) {} }

/* ---------- 4-6. In a duel: bars and clocks, quick phrases, dropped, rewind ---------- */
const PHR = [['gl', 'Good luck'], ['nice', 'Nice'], ['oops', 'Oops'], ['think', 'Thinking...'], ['gg', 'GG']];
const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const HUD = { watch: false, el: null, me: null, them: null, lp: [8000, 8000], hand: [0, 0], c: null, winMax: 0, chips: false, bub: null, bubT: 0, drop: null, dropT: 0, rw: null, sendT: 0 };
const you = () => HUD.watch ? 0 : (R().you || 0);   // watching a friend: their seat is the near one, whatever room this browser was last in
// the clock as it stands now: the room charges the response window's own seconds first, then the bank (room.js tick)
/* while the opponent is away the room stops the waiting player's clock (room.js tick), so the bar stops too; it kept counting down and read
   as losing on time to a player who drops and comes back (a player's report, Discord and Instagram, 2026-12-13) */
const clockPaused = () => !!(HUD.drop && !HUD.drop.self && HUD.c && HUD.c.turnSeat != null && HUD.c.turnSeat !== HUD.drop.seat);
function clockNow() { const c = HUD.c; if (!c) return null; const to = clockPaused() ? HUD.drop.t0 : Date.now(), el = HUD.cAt ? Math.max(0, (to - HUD.cAt) / 1000) : 0, ts = c.turnSeat, bank = c.bank.slice(); let win = c.win;
  if (ts === 0 || ts === 1) { let left = el; if (win != null) { const u = Math.min(win, left); win -= u; left -= u; } bank[ts] = Math.max(0, bank[ts] - left); }
  return { bank, win, turnSeat: ts }; }
function clockTick() { const el = HUD.el, c = clockNow(); if (!el || !el.isConnected || !c) return;
  for (const k of el.querySelectorAll('[data-clk]')) { const i = +k.dataset.clk, t = k.querySelector('.o-ct'); if (t) t.textContent = mmss(c.bank[i]); k.classList.toggle('o-low', c.turnSeat === i && c.bank[i] <= 30); }
  const w = el.querySelector('.o-winr'); if (w) w.style.display = c.win > 0 ? '' : 'none';
  const r = el.querySelector('.o-winr .o-cdr'); if (r && c.win != null) { r.style.setProperty('--p', (c.win / (HUD.winMax || c.win || 1)).toFixed(3)); const b = r.querySelector('b'); if (b) b.textContent = Math.ceil(c.win); } }
// a player's level after their name on the online duel bars (Discord asks, 2026-12-13: "Show my lvl and opponent lvl while dueling"); nothing when a seat sent none (old client)
const lvTag = (p, fs) => p && p.level ? `<span class="mono" style="flex:none;font-size:${fs}px;font-weight:400;color:#d9c8b0">Lv ${esc(p.level)}</span>` : '';
const nmLv = (p, fs, lfs, right) => `<div style="display:flex;align-items:baseline;gap:6px;min-width:0;${right ? 'justify-content:flex-end;' : ''}color:#f3ead9;font-weight:700;font-size:${fs}px;line-height:1.1"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">${nm(p)}</span>${lvTag(p, lfs)}</div>`;
function hudPlayers() { return [HUD.me || meSeat() || me(), HUD.them || themSeat() || { name: 'Opponent' }]; }
function hudH(M) {
  const [a, b] = hudPlayers(), c = clockNow() || { bank: [300, 300], turnSeat: null }, y = you(), myOn = c.turnSeat === y, thOn = c.turnSeat === 1 - y;   // room seats: the game's wrapper (onlineWire) turns the clock back to them
  const ck = (i, on) => HUD.watch && !HUD.c ? '' : `<span class="clk ${on ? 'on' : ''}${on && c.bank[i] <= 30 ? ' low' : ''}" data-clk="${i}">${lu('clock', '')}<span class="ct">${mmss(c.bank[i])}</span></span>`;
  const myT = ck(y, myOn), thT = ck(1 - y, thOn), lpA = esc(HUD.lp[0]), lpB = esc(HUD.lp[1]);
  // the response window's free time, labelled with whose window it is and drawn above the prompt (a Discord report, 2026-12-14: the
  // responder couldn't see that the countdown was theirs); once it runs out the player's own clock (the bar's clock) takes over, so it hides
  const wlab = `<i style="display:block;margin-top:4px;font:600 ${M ? 11 : 13}px 'Space Grotesk';font-style:normal;color:#f3ead9;text-align:center;white-space:nowrap;text-shadow:0 1px 3px #000">${c.turnSeat === y ? 'Your response' : 'Opponent deciding'}</i>`;
  const ring = c.win > 0 && !HUD.watch ? (M ? `<div class="ov winr" style="z-index:4;left:23px;top:calc(var(--sat,10px) + 178px)"><div class="cdr" style="--p:${(c.win / (HUD.winMax || c.win || 1)).toFixed(3)};--rs:36px"><b style="font-size:13px">${Math.ceil(c.win)}</b></div>${wlab}</div>`
    : `<div class="ov winr" style="z-index:4;left:820px;top:108px"><div class="cdr" style="--p:${(c.win / (HUD.winMax || c.win || 1)).toFixed(3)};--rs:40px"><b style="font-size:14px">${Math.ceil(c.win)}</b></div>${wlab}</div>`) : '';
  const bub = '', chips = '';   // the old quick-phrase bubble and chips: replaced by the emote wheel (Dec 13, emMount)
  if (M) return `<div class="ov dkx" style="z-index:3;left:12px;top:calc(var(--sat,10px) + 2px);width:366px;height:44px;background:#231b15;border:1px solid #4a3c31;border-radius:9px;display:flex;align-items:center;gap:8px;padding:0 10px 0 6px">${av(b, 30)}<div style="min-width:0;line-height:1.1">${nmLv(b, 14, 11)}<div class="tn ${tcls(b)}" style="font-size:10.5px">${tname(b)}</div></div><span style="margin-left:auto">${thT}</span><b style="margin-left:8px;font:700 30px/1 'Space Grotesk';color:#ffb24a" data-hlp="1">${lpB}</b></div>
  <div class="ov dkx" style="z-index:3;left:13px;bottom:calc(var(--sab,10px) + 4px);width:214px;height:42px;background:#241a14;display:flex;align-items:center;gap:7px;padding-left:5px">${av(a, 30)}<div style="flex:1;min-width:0;line-height:1.1">${nmLv(a, 14, 11)}<div class="tn ${tcls(a)}" style="font-size:10.5px">${tname(a)}</div></div><span style="margin-right:4px">${myT}</span></div>
  ${ring}${bub}`;   // quick phrases button off for now (Zack, 2026-12-10: "get rid of the little chat bubble, doesnt work dont need it right now"); phrases a player gets still show
  // computers: the board's own plates (boards3.css), with the level, title and clock an online duel adds
  const row = (h, t) => `<div class="olr">${t}<span class="olh"><b>${esc(h)}</b> in hand</span></div>`;
  return `<div class="ov olp op">${nmLv(b, 15, 11)}<div class="tn ${tcls(b)}">${tname(b)}</div><b class="oln" data-hlp="1">${lpB}</b>${row(HUD.hand[1], thT)}</div>
  <div class="ov olp me"><span class="ola">${av(a, 82)}</span>${nmLv(a, 15, 11)}<div class="tn ${tcls(a)}">${tname(a)}</div><b class="oln" data-hlp="0">${lpA}</b>${row(HUD.hand[0], myT)}</div>
  ${ring}${bub}`;
}
// dropped: theirs is a banner over the board (the duel is paused); yours is the Reconnecting panel
const dropBan = (big, p, left) => `<div class="ban" style="padding:${big ? '18px 22px 18px 26px' : '12px 14px 12px 18px'}"><span class="gi" style="${big ? 'width:56px;height:56px' : ''}">${lu('wifioff', '')}</span><div style="flex:1;min-width:0"><div class="cap" style="color:#b83a06">Duel paused</div><div style="font-weight:700;font-size:${big ? 22 : 17}px;line-height:1.2">${nm(p)} lost connection</div><div class="mute" style="font-size:${big ? 15 : 13}px">They have ${HUD.drop.total} seconds to come back.</div></div><div style="text-align:center"><div class="cdr" style="--p:${(left / HUD.drop.total).toFixed(3)};--rs:${big ? 76 : 58}px"><b style="font-size:${big ? 20 : 15}px">${mmss(left)}</b></div></div></div>`;
const selfPanel = (big, p, left) => `<div class="pn" style="width:${big ? '480px' : 'auto'}"><div class="pb" style="text-align:center;padding:${big ? '30px 30px 24px' : '22px 18px 18px'}"><div style="display:grid;place-items:center;margin-bottom:12px"><span class="gi" style="width:64px;height:64px">${lu('refresh', 'spin', 'width:32px;height:32px')}</span></div>
  <div style="font-size:${big ? 30 : 26}px;font-weight:700">Reconnecting...</div><div class="mute" style="margin:8px 0 16px;${big ? 'font-size:16px' : ''}">Your duel is saved and waiting. ${nm(p)} sees a timer while you get back.</div>
  <div class="mono" style="font-size:13px;color:#7a6250;margin-bottom:16px">Time left to come back <b style="color:#b83a06;font-size:16px">${mmss(left)}</b></div>
  <div class="bar" style="height:12px;border-radius:7px;background:#e2d6c2;overflow:hidden;margin-bottom:18px"><i style="display:block;width:${Math.round(100 * left / HUD.drop.total)}%;height:100%;background:repeating-linear-gradient(135deg,#ff7a2a 0 10px,#f0500f 10px 20px)"></i></div>
  <button type="button" data-a="forfeit" class="k d" style="width:100%;height:48px">${lu('logout')}Leave and lose the duel</button></div></div>`;
function dropH(M) {
  const d = HUD.drop; if (!d) return ''; const left = Math.max(0, d.total - (Date.now() - d.t0) / 1000), them = hudPlayers()[HUD.watch && d.seat === 0 ? 0 : 1];
  if (d.self) return M ? `<div class="dim"></div><div style="position:absolute;left:16px;right:16px;top:250px;z-index:7">${selfPanel(0, them, left)}</div>`
    : `<div class="dim"></div><div style="position:absolute;left:0;right:0;top:200px;display:flex;justify-content:center;z-index:7"><div style="zoom:1.3">${selfPanel(1, them, left)}</div></div>`;
  return M ? `<div class="ov" style="left:0;right:0;top:0;bottom:0;background:rgba(10,6,4,.45)"></div><div class="ov" style="left:12px;right:12px;top:174px;z-index:6">${dropBan(0, them, left)}</div>`
    : `<div class="ov" style="inset:0;background:rgba(10,6,4,.45)"></div><div class="ov" style="left:0;right:0;top:150px;display:flex;justify-content:center;z-index:6"><div style="zoom:1.3;width:560px">${dropBan(1, them, left)}</div></div>`;
}
// rewind: 'mine' (pick the play), 'blocked' (a card was drawn since the picked play), 'opp' (their ask)
function rewindBody(big) {
  const w = HUD.rw, them = hudPlayers()[1], plays = w.plays || [], blocked = w.kind === 'blocked' || !!(plays[w.sel] && plays[w.sel][2]);
  return `<div style="padding:${big ? '20px 26px 24px' : '8px 16px 22px'}">${big ? '' : '<div class="grab" style="margin-bottom:10px"></div>'}
  <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px"><span class="gi" style="width:38px;height:38px">${lu('rewind', '', 'width:20px;height:20px')}</span><div style="font-size:${big ? 24 : 20}px;font-weight:700">Ask to rewind</div></div>
  <div class="mute" style="margin-bottom:12px;font-size:13.5px">Pick the play to take back, a misclick or a wrong ruling. ${nm(them)} has to agree.</div>
  ${plays.map((p, i) => `<div class="pl ${i === w.sel ? 'on' : ''}" data-a="rwpick" data-i="${i}" role="button" tabindex="0"><span class="rd"></span><span class="t">${esc(p[0])}</span><span style="flex:1;font-size:14px;font-weight:${i === w.sel ? 700 : 500}">${esc(p[1])}</span>${p[2] ? lu('lock', 'ic', 'width:16px;height:16px;stroke:#7a6250') : ''}</div>`).join('')}
  ${blocked ? `<div class="warn" style="margin-top:12px">${lu('alert', '')}<div>Can't rewind: a card was drawn since.<div style="font-weight:500;font-size:13px;color:#5a4636;margin-top:2px">Pick a play after the last draw.</div></div></div>` :
  `<div class="lbl" style="margin:12px 0 5px">Why rewind?</div><textarea class="ta" id="onWhy" maxlength="200" placeholder="Example: I misclicked, or a card didn&#39;t work right" aria-label="Why rewind?">${esc(w.reason || '')}</textarea>`}
  <div style="display:flex;gap:12px;margin-top:14px"><button type="button" data-a="rwcancel" class="k" style="flex:1;height:48px">Cancel</button><button type="button" data-a="rwsend" class="k o ${blocked || w.sel == null ? 'off' : ''}" style="flex:2;height:48px">Send request</button></div></div>`;
}
function askPanel(big) {
  const w = HUD.rw, them = hudPlayers()[1], a = w.ask || {};
  return `<div class="pn"><div class="pb" style="padding:${big ? '22px 26px' : '16px'}"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${av(them, big ? 56 : 46)}<div class="rwname" style="flex:1;min-width:0"><div class="cap">Rewind request</div><div style="font-size:${big ? 24 : 20}px;font-weight:700;line-height:1.15">${nm(them)} asks to rewind</div></div></div>
  <div class="lbl" style="margin-bottom:5px">The play</div><div class="pl on" style="margin-bottom:10px"><span class="t">${esc((a.play || [])[0] || '')}</span><span style="flex:1;font-size:14px;font-weight:700">${esc((a.play || [])[1] || '')}</span></div>
  <div class="lbl" style="margin-bottom:5px">Their reason</div><div class="ta" style="min-height:0;background:#efe6d5;border-color:#cdbb98">"${esc(a.reason || '')}"</div>
  <div class="mute" style="margin:12px 0 14px;font-size:13.5px">Goes back to just before this play. Nothing hidden was revealed since.</div>
  <div style="display:flex;gap:12px"><button type="button" data-a="rwno" class="k d" style="flex:1;height:50px">Decline</button><button type="button" data-a="rwyes" class="k o" style="flex:1;height:50px">Accept</button></div></div></div>`;
}
function rewindH(M) {
  const w = HUD.rw; if (!w) return '';
  if (w.kind === 'opp') return M ? `<div class="dim"></div><div style="position:absolute;left:16px;right:16px;top:190px;z-index:7">${askPanel(0)}</div>`
    : `<div class="dim"></div><div style="position:absolute;left:0;right:0;top:170px;display:flex;justify-content:center;z-index:7"><div style="zoom:1.35;width:520px">${askPanel(1)}</div></div>`;
  return M ? `<div class="dim" data-a="rwcancel"></div><div class="sheet" id="onRw">${rewindBody(0)}</div>`
    : `<div class="dim" data-a="rwcancel"></div><div style="position:absolute;left:0;right:0;top:90px;display:flex;justify-content:center;z-index:7;pointer-events:none"><div class="pn" style="zoom:1.3;width:560px;pointer-events:auto">${rewindBody(1)}</div></div>`;
}
function hudPaint() {
  // a text box about to be redrawn away (the rewind reason) loses focus first: Safari sends no focusout for a removed box, so the game never scrolled the page back after the keyboard and it stayed shifted (Zack, 2026-12-10)
  { const ae = document.activeElement; if (ae && HUD.el && HUD.el.contains(ae) && /^(TEXTAREA|INPUT)$/.test(ae.tagName) && !HUD.rw) ae.blur(); }
  const el = HUD.el; if (!el || !el.isConnected) return; const M = MOB(), ta = el.querySelector('#onWhy'), foc = ta && document.activeElement === ta;
  if (ta && HUD.rw) HUD.rw.reason = ta.value;
  el.className = 'onx onhud' + (M ? ' onm' : '') + (HUD.drop || (HUD.rw) ? ' onblock' : '');
  el.innerHTML = pfx(hudH(M) + dropH(M) + rewindH(M));
  const t2 = el.querySelector('#onWhy'); if (t2) { t2.oninput = () => { HUD.rw.reason = t2.value; }; t2.onkeydown = e => e.stopPropagation(); if (foc) { t2.focus({ preventScroll: true }); t2.setSelectionRange(t2.value.length, t2.value.length); } }
  const sh = el.querySelector('#onRw'); if (sh && M && G.sheetSwipe && !sh.dataset.sw) { sh.dataset.sw = 1; G.sheetSwipe(sh, () => hudAct('rwcancel')); }
}
function hudAct(a, b) {
  const N = net(); play('click');
  if (a === 'chat') { HUD.chips = !HUD.chips; return hudPaint(); }
  if (a === 'rwpick') { const i = +b.dataset.i; HUD.rw.sel = i; return hudPaint(); }
  if (a === 'rwcancel') { HUD.rw = null; return hudPaint(); }
  if (a === 'rwsend') { const w = HUD.rw; if (!w || w.sel == null) return; const ta = HUD.el.querySelector('#onWhy'); const reason = ((ta && ta.value) || w.reason || '').trim();
    if (!reason) { toast('Say why you want to rewind.'); if (ta) ta.focus(); return; } if (N) N.askRewind({ i: w.sel, play: w.plays[w.sel], reason }); HUD.rw = null; hudPaint(); return toast('Rewind request sent.'); }
  if (a === 'rwyes' || a === 'rwno') { if (N) N.answerRewind(a === 'rwyes'); HUD.rw = null; return hudPaint(); }
  if (a === 'forfeit') { const go = () => { if (N) N.leave(); HUD.drop = null; clearInterval(HUD.dropT); hudPaint(); if (API.onForfeit) API.onForfeit(); };
    return G.ask ? G.ask('Leave and lose the duel?', 'Leave').then(ok => ok && go()) : go(); }
}
/* ---------- Emotes (Dec 13; Zack picked the wheel: "A but no characters on here"; mock-ups in mockups/emotes/) ----------
   8 fixed lines only, sent by id (the room relays ids, never text: room.js 'emote'). The Emote key sits beside your bar on the web (E opens,
   1 to 8 send while the wheel is open, Esc closes) and in the bottom row on phones. A sent line shows as a bubble by the sender's bar for
   2.5 s on both screens. 3 per 10 s, then a countdown ring on the key (the room holds the same limit). Mute their emotes, in the wheel and
   the duel menu, is remembered (lrplay:emmute). */
const EMO_L = ['Good luck!', 'Good game', 'Nice play', 'Thanks!', 'Sorry!', 'Oops', 'One sec', 'Your move'];   // set A (Zack, 2026-12-21)
const EMO_L2 = ['Good luck!', 'Good<br>game', 'Nice play', 'Thanks!', 'Sorry!', 'Oops', 'One sec', 'Your<br>move'];
const EMO_MAX = 3, EMO_WIN = 10000, EMO_SHOW = 2500;
const EM = { el: null, key: null, open: false, hot: -1, sent: [], bub: [null, null], bubT: [0, 0], tip: 0, tipT: 0, coolT: 0, wait: 0,
  mute: (() => { try { return localStorage.getItem('lrplay:emmute') === '1'; } catch (e) { return false; } })() };
const EMI = {
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
  msgoff: '<path d="M20.5 14.9A9 9 0 0 0 9.1 3.5"/><path d="m2 2 20 20"/><path d="M5.6 5.6C3 8.3 2.2 12.5 4 16l-2 6 6-2c3.4 1.8 7.6 1.1 10.3-1.7"/>' };   // Lucide (ISC)
const emI = (k, s) => `<svg viewBox="0 0 24 24" class="em-ic" style="width:${s}px;height:${s}px">${EMI[k]}</svg>`;
const emX = s => `<svg viewBox="0 0 24 24" class="em-ic" style="width:${s}px;height:${s}px"><use href="#i-x"/></svg>`;
const emLeft = () => { const now = Date.now(); EM.sent = EM.sent.filter(t => now - t < EMO_WIN); return Math.max(0, EMO_MAX - EM.sent.length); };
const emWaitMs = () => { const now = Date.now(); emLeft(); const a = EM.sent.length >= EMO_MAX ? EMO_WIN - (now - EM.sent[0]) : 0; return Math.max(a, EM.wait - now, 0); };
function emStage() { return (G && G.stage) || document.getElementById('stage'); }
function emPos(el) { const st = emStage(), sr = st.getBoundingClientRect(), k = sr.width / (st.offsetWidth || 1), r = el.getBoundingClientRect();
  return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k, H: st.offsetHeight }; }
function emInsets() { const cs = getComputedStyle(emStage()); return { t: parseFloat(cs.getPropertyValue('--sat')) || 10, b: parseFloat(cs.getPropertyValue('--sab')) || 10 }; }
function emKeyPaint() {
  const k = EM.key; if (!k) return; const m = MOB(), s = m ? 44 : 52, w = emWaitMs();
  k.classList.toggle('on', EM.open); k.classList.toggle('cool', w > 0);
  let inner;
  if (w > 0) { const r = s / 2 - 4, c = 2 * Math.PI * r, f = Math.min(1, w / EMO_WIN);
    inner = `<svg class="em-ring" viewBox="0 0 ${s} ${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="#120c08" stroke-width="4"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="#ff7a2a" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg><b class="em-cn">${Math.ceil(w / 1000)}</b>`; }
  else inner = emI('smile', m ? 22 : 26);
  k.innerHTML = inner + (m ? '' : (() => { const t = API.keyTag ? API.keyTag() : 'E'; return t ? `<span class="em-kc">${t}</span>` : ''; })());
}
function emCoolTick() { clearInterval(EM.coolT); if (emWaitMs() <= 0) return emKeyPaint();
  EM.coolT = setInterval(() => { emKeyPaint(); if (EM.tip) emPaint(); if (emWaitMs() <= 0) { clearInterval(EM.coolT); EM.tip = 0; emPaint(); } }, 250); emKeyPaint(); }
function emBubH(mine) {
  const b = EM.bub[mine ? 0 : 1]; if (!b) return ''; const m = MOB(), who = mine ? 'You' : esc(hudPlayers()[1].name || 'Opponent');
  const pos = mine ? (m ? 'left:13px;bottom:calc(var(--sab,10px) + 52px)' : 'left:424px;bottom:160px') : (m ? 'left:12px;top:calc(var(--sat,10px) + 57px)' : 'right:40px;top:166px');
  return `<div class="em-bub ${mine ? 'dn me' : 'up them'}" style="${pos}"><div><span class="em-who">${who}</span><span class="em-say">${esc(EMO_L[b.id])}</span></div><span class="em-tm"><i style="animation-duration:${EMO_SHOW}ms"></i></span></div>`;
}
function emMuteRow() { return `<div class="em-mute" data-em="mute" role="button" tabindex="0">${emI('msgoff', MOB() ? 20 : 22)}<div style="flex:1;min-width:0;line-height:1.15">Mute their emotes<div class="em-sub">Their bubbles stop showing</div></div><span class="em-sw${EM.mute ? ' on' : ''}"><i></i></span></div>`; }
function emWheelGeo() {
  if (!MOB()) return { cx: 1160, cy: 522, R2: 300, R1: 66, rl: 192, hs: 84, head: 170, mute: 846 };
  const I = emInsets(), H = emStage().offsetHeight || 844;
  let R2 = 182; const cy = Math.min(I.t + 333, H - I.b - R2 - 72);   // the mock-up's 844 pt layout; shorter phones move it up so the mute row stays on screen
  if (cy - R2 - 64 < I.t) R2 = Math.max(130, cy - I.t - 64);
  return { cx: 195, cy, R2, R1: Math.round(R2 * 40 / 182), rl: Math.round(R2 * 118 / 182), hs: 52, head: cy - R2 - 96 + 18, mute: cy + R2 + 16 };
}
function emWheelH() {
  const m = MOB(), g = emWheelGeo(), { cx, cy, R2, R1 } = g, D = Math.PI / 180, P = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const wedge = (r0, r1, a0, a1) => { const p1 = P(r1, a0), p2 = P(r1, a1), p3 = P(r0, a1), p4 = P(r0, a0); return `M${p1} A${r1} ${r1} 0 0 1 ${p2} L${p3} A${r0} ${r0} 0 0 0 ${p4} Z`; };
  let svg = '';
  for (let i = 0; i < 8; i++) { const a = (-90 + i * 45) * D; svg += `<path data-sl="${i}" d="${wedge(R1, R2, a - 22.5 * D, a + 22.5 * D)}" fill="${i === EM.hot ? '#ff5b1f' : (i % 2 ? '#2a1f17' : '#261b14')}" stroke="#120c08" stroke-width="3"/>`; }
  let h = `<div class="em-dim" data-em="close"></div><svg class="em-ab em-wsvg" style="left:0;top:0;width:100%;height:100%;overflow:visible"><circle cx="${cx}" cy="${cy}" r="${R2 + 6}" fill="#120c08" stroke="#5a3116" stroke-width="${m ? 5 : 7}"/>${svg}<circle cx="${cx}" cy="${cy}" r="${R2 + 2}" fill="none" stroke="#ff7a2a" stroke-width="1.5" opacity=".55" pointer-events="none"/></svg>`;
  for (let k = 0; k < 8; k++) { const q = P(g.rl, (-90 + k * 45) * D); h += `<div class="em-wl${k === EM.hot ? ' hot' : ''}" style="left:${q[0]}px;top:${q[1]}px">${m ? '' : `<span class="em-wn">${k + 1}</span>`}${EMO_L2[k]}</div>`; }
  h += `<button type="button" class="em-key on em-cx" data-em="close" aria-label="Close" style="left:${cx - g.hs / 2}px;top:${cy - g.hs / 2}px;width:${g.hs}px;height:${g.hs}px">${emX(m ? 22 : 30)}${m ? '' : '<span class="em-kc" style="right:-2px;bottom:-4px">ESC</span>'}</button>`;
  const left = `<span class="em-mono" style="color:#ffb24a">${emLeft()} left</span>`;
  h += m ? `<div class="em-ab" style="left:0;right:0;top:${g.head}px;text-align:center;pointer-events:none"><span class="em-kick" style="color:#ffb21f">Emotes</span><div style="font:600 13px 'Space Grotesk';color:#e9dccb;margin-top:5px">Tap a slice to send &middot; ${left}</div></div><div class="em-ab" style="left:24px;right:24px;top:${g.mute}px">${emMuteRow()}</div>`
    : `<div class="em-ab" style="left:0;right:0;top:${g.head}px;text-align:center;font:600 16px 'Space Grotesk';color:#e9dccb;pointer-events:none"><span class="em-kick" style="color:#ffb21f">Emotes</span> &nbsp;&middot;&nbsp; Click a slice or press 1 to 8 &middot; ${left}</div><div class="em-ab" style="left:770px;width:380px;top:${g.mute}px">${emMuteRow()}</div>`;
  return `<div class="em-wheel">${h}</div>`;
}
function emTipH() {
  if (!EM.tip || !EM.key) return ''; const w = emWaitMs(); if (w <= 0) return ''; const m = MOB(), p = emPos(EM.key), s = Math.ceil(w / 1000);
  if (!m) return `<div class="em-tip" style="left:${p.x + p.w / 2 - 273}px;top:${p.y - 66}px;width:300px"><b style="color:#ffb24a">Ready in ${s} s</b> &middot; 3 emotes per 10 seconds<i class="em-tail" style="left:267px"></i></div>`;
  return `<div class="em-tip" style="left:${p.x + p.w / 2 - 76}px;top:${p.y - 70}px;width:196px"><b style="color:#ffb24a">Ready in ${s} s</b><br>3 emotes per 10 seconds<i class="em-tail" style="left:70px"></i></div>`;
}
function emPaint() {
  const el = EM.el; if (!el || !el.isConnected) return; const m = MOB();
  el.className = 'emx' + (m ? ' emm' : '') + (EM.open ? ' open' : '');
  const chip = EM.mute ? `<span class="em-chip" style="${m ? 'left:12px;top:calc(var(--sat,10px) + 53px)' : 'right:40px;top:158px'}">${emI('msgoff', m ? 15 : 16)}Their emotes are muted</span>` : '';
  el.innerHTML = emBubH(true) + (EM.mute ? '' : emBubH(false)) + chip + emTipH() + (EM.open ? emWheelH() : '');
  emKeyPaint();
}
function emShow(mine, id) {
  const i = mine ? 0 : 1; clearTimeout(EM.bubT[i]); EM.bub[i] = { id, at: Date.now() }; emPaint();
  EM.bubT[i] = setTimeout(() => { EM.bub[i] = null; emPaint(); }, EMO_SHOW);
}
function emSend(id) {
  if (!(id >= 0 && id < 8)) return; if (emWaitMs() > 0) { EM.open = false; EM.tip = 1; emPaint(); return emCoolTick(); }
  const N = net(); if (!N || !N.emote) return; play('click'); EM.sent.push(Date.now()); N.emote(id);
  EM.open = false; EM.hot = -1; emShow(true, id); emCoolTick();
}
function emToggle(on) {
  if (on === undefined) on = !EM.open;
  if (on && emWaitMs() > 0) { EM.tip = 1; clearTimeout(EM.tipT); EM.tipT = setTimeout(() => { EM.tip = 0; emPaint(); }, 2500); emPaint(); return emCoolTick(); }
  EM.open = on; EM.hot = -1; EM.tip = 0; play('click'); emPaint();
}
function emMuteSet(on) { EM.mute = !!on; try { localStorage.setItem('lrplay:emmute', EM.mute ? '1' : '0'); } catch (e) {} emPaint(); }
function emSlice(ev) {   // which slice the pointer is over (null: the hub or outside)
  const g = emWheelGeo(), st = emStage(), sr = st.getBoundingClientRect(), k = sr.width / (st.offsetWidth || 1);
  const x = (ev.clientX - sr.left) / k - g.cx, y = (ev.clientY - sr.top) / k - g.cy, r = Math.hypot(x, y);
  if (r < g.R1 || r > g.R2 + 6) return -1; let a = Math.atan2(y, x) * 180 / Math.PI + 90 + 22.5; a = ((a % 360) + 360) % 360; return Math.floor(a / 45);
}
function emHot(h) {   // light the slice under the pointer in place (redrawing the wheel would pull the slice out from under the pointer)
  EM.hot = h; if (!EM.el) return; EM.el.querySelectorAll('.em-wsvg path').forEach((p, i) => p.setAttribute('fill', i === h ? '#ff5b1f' : (i % 2 ? '#2a1f17' : '#261b14')));
  EM.el.querySelectorAll('.em-wl').forEach((l, i) => l.classList.toggle('hot', i === h));
}
function emMount(host) {   // beside the HUD: the duel screen in a real duel, the demo's own layer under ?test
  emUnmount(); const duel = host || (emStage() && emStage().querySelector('#s-duel')); if (!duel) return;
  const el = document.createElement('div'); el.className = 'emx'; EM.el = el; duel.appendChild(el);
  const k = document.createElement('button'); k.type = 'button'; k.id = 'tEmote'; k.title = API.keyTag && API.keyTag() ? `Emotes (${API.keyTag()})` : 'Emotes'; k.setAttribute('aria-label', 'Emotes'); EM.key = k;
  if (MOB()) { k.className = 'gb ico em-key'; const ch = duel.querySelector('.tools #tChain'), tl = duel.querySelector('.tools'); if (ch) ch.after(k); else if (tl) tl.prepend(k); else { k.classList.add('em-loose'); duel.appendChild(k); } }
  else { k.className = 'em-key em-web'; duel.appendChild(k); const lab = document.createElement('div'); lab.className = 'em-lab'; lab.textContent = 'Emote'; lab.id = 'tEmoteLab'; duel.appendChild(lab); }
  k.addEventListener('click', e => { e.stopPropagation(); emToggle(); });
  let drag = false;
  el.addEventListener('pointerdown', e => { if (!EM.open || !e.target.closest('.em-wsvg path')) return; drag = true; emHot(emSlice(e)); });
  el.addEventListener('pointermove', e => { if (!EM.open || MOB() && !drag) return; const h = emSlice(e); if (h !== EM.hot) emHot(h); });
  el.addEventListener('pointerup', e => { if (!EM.open) return; const h = emSlice(e); if ((drag || !MOB()) && h >= 0 && e.target.closest('.em-wsvg, .em-wl, .em-dim, .em-wheel')) { drag = false; return emSend(h); } drag = false; });
  el.addEventListener('click', e => { const a = e.target.closest('[data-em]'); if (!a) return; e.stopPropagation(); if (a.dataset.em === 'close') return emToggle(false); if (a.dataset.em === 'mute') { play('click'); return emMuteSet(!EM.mute); } });
  emPaint();
}
function emUnmount() { clearInterval(EM.coolT); clearTimeout(EM.tipT); EM.bubT.forEach(clearTimeout); EM.bub = [null, null]; EM.open = false; EM.tip = 0;
  if (EM.el) EM.el.remove(); if (EM.key) EM.key.remove(); document.getElementById('tEmoteLab')?.remove(); EM.el = EM.key = null; }
// keys (web): the Emotes key from Duel keys (default J) opens and closes, 1 to 8 send while the wheel is open, Esc closes it. Capture phase, so the duel's own keys (1 to 9 pick hand cards) wait while it's open.
addEventListener('keydown', e => {
  if (!EM.el || !EM.el.isConnected || MOB() || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if (EM.open && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return emToggle(false); }
  if (EM.open && /^[1-8]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); return emSend(+e.key - 1); }
  if ((API.keyIs ? API.keyIs(e) : e.key === 'e' || e.key === 'E') && !e.repeat && !document.querySelector('#layer .dlg')) { e.preventDefault(); e.stopImmediatePropagation(); emToggle(); }
}, true);
export const onlineHud = {
  mount(stageEl) {
    onlineHud.unmount(); const el = document.createElement('div'); el.id = 'onHud'; HUD.el = el;
    el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.classList.contains('o-off')) return; hudAct(b.dataset.a, b); });
    el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-a][role=button]')) { e.preventDefault(); e.target.click(); } });
    (stageEl || G.stage || document.getElementById('stage')).appendChild(el); hudPaint(); clearInterval(HUD.tickT); HUD.tickT = setInterval(clockTick, 500); if (!HUD.watch) emMount(el.parentElement); return el;
  },
  unmount() { emUnmount(); clearInterval(HUD.dropT); clearTimeout(HUD.bubT); if (HUD.el) HUD.el.remove(); HUD.el = null; HUD.drop = null; HUD.rw = null; HUD.bub = null; HUD.chips = false; clearInterval(HUD.tickT); },
  watch(on) { HUD.watch = !!on; if (on) HUD.c = null; /* a computer duel has no clocks */ if (!on) { HUD.me = HUD.them = null; } },
  players(mine, theirs) { HUD.me = mine || null; HUD.them = theirs || null; hudPaint(); },   // optional: who sits where (else the room's seats)
  lp(a) { HUD.lp = a; hudPaint(); },                // [mine, theirs]
  lpLive(i, v) { HUD.lp[i] = v; if (HUD.el) for (const b of HUD.el.querySelectorAll(`[data-hlp="${i}"]`)) b.textContent = v; },   // one frame of the Life Points count (game.js lpPaint), without redrawing the bars
  hand(a) { HUD.hand = a; hudPaint(); },            // [mine, theirs] (web bars)
  // seconds and room seats (onlineWire converts the room's message); the bars tick it down live between messages (Zack, 2026-12-10: "needs to be a live timer")
  clock(c) { if (!c) return;
    if (c.win == null) HUD.winMax = 0; else if (!HUD.winMax || c.win > HUD.winMax) HUD.winMax = c.win; HUD.c = c; HUD.cAt = Date.now(); hudPaint(); },
  emoteIn(seat, id) { if (!Number.isInteger(id) || id < 0 || id > 7) return; const mine = seat === you(); if (!mine && EM.mute) return; if (!mine) play('click'); emShow(mine, id); },
  emoteWait(ms) { EM.wait = Date.now() + (ms || 0); emCoolTick(); },   // the room turned one down (another tab or a clock gap): show its countdown
  emoteMuted: () => EM.mute, emoteMute: on => emMuteSet(on), emoteOpen: on => emToggle(on),
  phraseIn(seat, id) { const e = [0, 2, 3, 5, 1][id]; if (e != null) this.emoteIn(seat, e); },   // an older copy's quick phrase (gl, nice, oops, think, gg) shows as the same emote
  dropped(o) { const self = !HUD.watch && !!(o && (o.self || o.seat === you())), total = (o && o.back) || 99; clearInterval(HUD.dropT);
    HUD.drop = { self, seat: o ? o.seat : null, total, t0: Date.now() }; HUD.dropT = setInterval(() => { if (!HUD.drop) return clearInterval(HUD.dropT);
      if (!HUD.drop.self && Date.now() - HUD.drop.t0 > (HUD.drop.total + 5) * 1000) return onlineHud.back();   // timer out and the duel didn't end: they're back, so the board isn't left blocked (2026-12-12)
      hudPaint(); }, 1000); hudPaint(); },
  back() { if (clockPaused() && HUD.cAt) HUD.cAt += Date.now() - Math.max(HUD.drop.t0, HUD.cAt); clearInterval(HUD.dropT); HUD.drop = null; hudPaint(); },   // the paused time isn't charged
  rewindSheet(kind, data) { if (!kind) { HUD.rw = null; return hudPaint(); } const d = data || {};
    HUD.rw = { kind, plays: d.plays || (API.plays ? API.plays() : []), sel: d.sel != null ? d.sel : null, reason: d.reason || '', ask: d.ask || null }; hudPaint(); },
  get el() { return HUD.el; }
};

/* ---------- the network's events ---------- */

/* ---------- best of three siding clock (Zack, 2026-12-12; players' asks): 3 minutes to side, 90 s with no taps while siding loses the match,
   and a sign when the opponent is done. A bar at the top centre on the web and above the tab bar on phones (where the search bar sits; no search runs mid-match) until the next game starts ---------- */
const SIDE = { at: 0, idleAt: 0, done: [false, false], t: null, lastAct: 0 };
const sideOn = () => !!ON.side;
function sidePaint() {
  let el = document.getElementById('sideBar');
  // the siding screen's own clock (two players' reports R-1699, R-1701, 2026-12-13: the floating bar sits under that screen, so they saw no countdown)
  const now = Date.now(), seconds = deadline => Math.max(0, Math.ceil((deadline - now) / 1000));
  const left = seconds(SIDE.at), idle = seconds(SIDE.idleAt), [me, opp] = SIDE.done;
  // Both clocks and the floating bar must agree on which deadline comes first.
  const warn = sideOn() && !me && SIDE.idleAt < SIDE.at && idle <= 30;
  const text = !sideOn() ? '' : me ? `Game starts by ${mmss(left)}`
    : warn ? `Still there? ${mmss(idle)} before you forfeit` : `${mmss(left)} left to side`;
  document.querySelectorAll('[data-sdclk]').forEach(e => {
    e.textContent = text;
    e.classList.toggle('warn', warn);
  });
  document.querySelectorAll('[data-sdbig]').forEach(e => {
    const label = me ? 'until the next game starts' : warn ? 'Still there? Tap anywhere' : 'left to side';
    const html = sideOn() ? `<b>${mmss(warn ? idle : left)}</b><span>${label}</span>` : '';
    if (e.innerHTML !== html) e.innerHTML = html;
    e.classList.toggle('warn', sideOn() && !me && (left <= 30 || warn));
  });
  const stg = G.stage || document.getElementById('stage'), show = sideOn() && !inDuel(); if (stg && !ON.mm) stg.classList.toggle('mmbar', show);
  if (!show) { if (el) el.remove(); return; }
  if (!el) { el = mmHost('sideBar'); }
  const M = MOB();
  const txt = me ? (opp ? 'Both ready' : 'Waiting on your opponent') : warn ? `Still there? ${mmss(idle)} before you forfeit` : `Siding · ${mmss(left)} left`;
  const sub = opp ? 'Opponent is done siding' : 'Opponent is still siding';
  el.innerHTML = pfx(`<div class="sbar sidebar" style="${M ? 'left:12px;right:12px;bottom:calc(var(--sab,0px) + 68px)' : 'left:50%;transform:translateX(-50%);top:18px;width:440px'}${warn ? ';border-color:#e5484d' : ''}"><div style="flex:1;min-width:0;text-align:center"><div style="font-weight:700;font-size:${M ? 15 : 17}px">${txt}</div><div class="mono" style="font-size:${M ? 11 : 12}px;color:${opp ? '#7fd8a4' : '#d9c8b0'}">${me ? `Game starts by ${mmss(left)}` : sub}</div></div></div>`);
}
function sideStart(m) { const first = !sideOn(); ON.side = true; const now = Date.now(); SIDE.at = now + (m.left || 0); SIDE.idleAt = now + (m.idle || 0); SIDE.done = m.done || [false, false];
  if (first) { SIDE.lastAct = -Infinity; sideHere(0, true); }
  if (!SIDE.t) SIDE.t = setInterval(() => { if (!sideOn()) { clearInterval(SIDE.t); SIDE.t = null; return; } sideHere(); sidePaint(); }, 1000); sidePaint(); }
/* reading and thinking count as being here: while the siding screen is open and in front, tell the room every 20 s, so only the 3-minute clock
   ends siding, never the 90-second no-taps rule (a player's ask, Dec 15: "if we need all three don't punish us by a forfeit 90 seconds in").
   A hidden tab or a closed screen sends nothing, so someone who walked away is still caught. */
function sideHere(interval = 20000, activity = false) {
  if (!sideOn() || SIDE.done[0] || document.visibilityState !== 'visible') return;
  if (!activity && !document.getElementById('sideScr')) return;
  const now = Date.now();
  if (now - SIDE.lastAct < interval) return;
  const N = net();
  if (N && N.here && N.here() !== false) SIDE.lastAct = now;
}
function sideStop() { ON.side = false; if (SIDE.t) { clearInterval(SIDE.t); SIDE.t = null; } sidePaint(); }
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => sideHere(10000, true), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => sideHere(0));
function bindNet(N) {
  if (!N || bound === N) return; bound = N;
  N.on('lobby', m => { const was = ON.room; ON.room = { ...m, live: true, rules: { ...DEF_RULES, ...(m.rules || {}) } };
    if (m.mm) { const oi = ON.room.you === 1 ? 0 : 1; if ((m.players || [])[oi] == null && was && (was.players || [])[oi] != null) mmOppGone(); return; }   // a Quick match room: no room screen, ever (game.js sends the deck and Ready, the duel starts by itself)
    // your friend left after the duel: back to the waiting room with a note, the result screen had nothing left to do (Zack, 2026-12-10)
    // on the room screen too: the match score ("Game 2 of 3 · You 0 - 1") stayed after your friend left, with no one left to play it (a player's video, Dec 11)
    // mid-duel (they left the duel) the result still shows first; the old score is dropped at the next start (ON.stale)
    { const oi = ON.room.you === 1 ? 0 : 1, had = was && was.live && (was.players || [])[oi] != null;
      if (had && (m.players || [])[oi] == null && (m.players || []).length) { ON.stale = true; if (ON.scr === 'room' || ON.scr === 'result') { ON.match = null; ON.scr = 'room'; } toast('Your friend left the room.'); } }
    // the host changed the format: this seat's deck was for the old one, so pick a deck of the new format (the guest's Goat deck kept the room from starting)
    if (ON.deck && ON.deck.fmt && ON.deck.fmt !== ON.room.rules.fmt) { ON.deck = null; defaultDeck().then(() => { if (onScreen()) paint(); }); }
    else deckRecheck();
    if (was && was.code !== m.code) ON.invited.clear();
    if (ON.scr === 'room' || ON.scr === 'join' || ON.scr === 'home') { if (ON.scr !== 'room' && onScreen()) return onlineShow('room'); paint(); } });
  // your friend tapped Rematch: say so on the result screen; it never showed, so each side waited on the other (2026-12-10 online pass)
  N.on('rematch', r => { if (r && r.seat === 1) { ON.rematchIn = true; if (onScreen()) paint(); if (!ON.rematchSent) toast(nm(themSeat() || { name: 'Your opponent' }) + ' wants a rematch.'); } });
  N.on('siding', sideStart);   // the first 'here' tells the room this copy keeps it posted
  // the match ended between games: someone ran out of siding time, went idle while siding or left (2026-12-12)
  N.on('emote', p => onlineHud.emoteIn(p.seat, p.id));
  N.on('emoteWait', w => onlineHud.emoteWait(w.ms));
  N.on('sideout', o => { sideStop(); if (API.sideClose) API.sideClose();   /* the siding screen closes too: it stayed up after the room ended the match, and the player kept waiting (R-1699, R-1701) */ const m = ON.match; if (m) m.final = o.won == null ? 'draw' : o.won;
    toast(o.won === true ? `You win the match. ${o.why}.` : o.won === false ? `Match lost. ${o.why}.` : `Match over. ${o.why}.`, 6000); unside(); onlineShow('result'); });
  N.on('start', () => { sideStop(); ON.rematchSent = false; ON.rematchIn = false; if (ON.stale || (ON.match && ON.match.duels.length && !midMatch())) { ON.match = null; unside(); ON.stale = false; }   /* a finished match starts fresh: one record kept growing across rematches, its result rows pushed Rematch and Back off screen (a player's report R-1697, 2026-12-13) */ if (!ON.match) ON.match = { duels: [], fmt: rulesOf().fmt, bo3: rulesOf().match !== 'single', me: meSeat(), them: themSeat() }; keepOn(); if (API.onStart) API.onStart(ON.room); if (ON.mm && ON.mm.st === 'starting') mmStop(); });
  N.on('dropped', o => onlineHud.dropped(o));
  N.on('back', () => onlineHud.back());
  N.on('clock', c => onlineHud.clock(c));
  N.on('phrase', p => onlineHud.phraseIn(p.seat, p.id));
  N.on('rewindAsk', m => onlineHud.rewindSheet('opp', { ask: m.ask || m }));
  N.on('rewindAnswer', m => toast(m.yes ? 'Rewind accepted. Going back to that play.' : 'Your rewind request was declined.'));
  N.on('over', o => { ON.last = o; const m = ON.match || (ON.match = { duels: [], fmt: rulesOf().fmt, bo3: rulesOf().match !== 'single', me: meSeat(), them: themSeat() });
    const xc = o.xp && (o.xp.claimed || [])[0]; if (o.xp && self.lrXpGot) self.lrXpGot(o.xp);   // the level on the top bar and Profile catches up
    if (!(o.game && m.duels.length >= o.game))   // a reload between games gets that game's ending again with the board: count it once (R-1745)
    m.duels.push({ won: o.winner == null || o.winner === -1 ? null : o.winner === o.you, turn: o.turn || null, how: o.how || null, xp: xc ? xc.xp : null, xpr: o.xp || null, rev: API.duelLog ? API.duelLog() : null, ...(o.rid ? { rid: o.rid, seat: o.seat } : {}) });
    if (o.match != null) m.final = o.match === 'draw' ? 'draw' : o.match === o.you;   // the server says when the match is decided
    onlineHud.unmount(); if (API.onOver) API.onOver(o); if (!m.bo3 || o.match != null || m.duels.filter(d => d.won).length >= 2 || m.duels.filter(d => d.won === false).length >= 2) { if (ON.room?.mm) m.finished = ON.room.code; unside(); onlineShow('result'); } else { const d = m.duels[m.duels.length - 1], k = m.duels.length;   // between games of a best of three: say who won that game (Zack, 2026-12-10)
      if (ON.room && ON.room.mm) return mmSide(d, k);   // a Quick match: the computer's match flow, never the room screen
      onlineShow('room'); } });   // the picture after the duel says who won (js/post-duel.js)
  // Quick match (1.94)
  N.on('mm', m => { if (!m) return; const f = (ON.mm && ON.mm.fmt) || m.fmt; if (f && m.online != null) MM.cnt[f] = { online: m.online, searching: m.searching || 0, by: m.by };
    if (ON.mm && ON.mm.st === 'search') { if (m.searching != null) ON.mm.searching = mmSetupN(m, ON.mm.bo, ON.mm.nb); if (m.online != null) ON.mm.online = m.online; } mmSync(); });
  N.on('mmfound', m => { const was = ON.mm || {}; ON.mm = { ...was, st: 'found', fmt: (m && m.fmt) || was.fmt || mmFmt(), bo: (m && m.bo) || was.bo || 1, deck: was.deck || MM.decks[(m && m.fmt) || mmFmt()] || null, t0: was.t0 || Date.now(), opp: (m && m.opp) || {}, until: (m && m.until) || Date.now() + 8000, accepted: false }; MM.longOpen = false; mmSync(); });
  N.on('mmback', m => { if (!ON.mm) return; ON.mm = { ...ON.mm, st: 'search', opp: null, until: null, accepted: false }; if (!(m && m.why === 'busy')) toast("They didn't accept. Back in line."); mmSync(); });   // busy: a match came as your computer duel started, you keep your place
  N.on('mmgone', m => { const had = !!ON.mm, why = m && m.why; mmStop(); if (had && why === 'timeout') toast("You didn't accept in time. The search was cancelled."); else if (had && why === 'error') toast((m && m.msg) || 'The match search stopped. Try again in a moment.'); });
  N.on('mmstart', () => { if (ON.mm) { ON.deck = ON.mm.deck; MM.last = { fmt: ON.mm.fmt, deck: ON.mm.deck, bo: ON.mm.bo || 1 }; ON.mm = { ...ON.mm, st: 'starting' }; }   /* OA.onStart reads ON.deck */ MM.longOpen = false; mmSync(); });   // the duel itself is started by game.js; the screens just get out of the way
  // a Quick match room that never started (the other player didn't come, or left first): back in line with the same format and deck
  N.on('mmclosed', m => { ON.room = null; ON.match = null; ON.mm = null; MM.longOpen = false; toast(((m && m.why) || 'The match fell through.') + ' Back in line.'); const L = MM.last; if (L) mmFind(L.fmt, L.deck, L.bo); else mmSync(); });
  N.on('closed', m => { if (ON.room && ON.room.mm) { ON.room = { ...ON.room, live: false }; mmOppGone(); if (onScreen()) paint(); return; }   // after a Quick match: the other player went on; the result screen stays with Find another match
    ON.room = null; ON.match = null; unside(); ON.busy = false; ON.invited.clear(); if (ON.scr === 'room' || ON.scr === 'result') ON.scr = 'home'; toast((m && m.msg) || 'The host closed the room.'); if (onScreen()) paint(); });
  N.on('error', e => { ON.busy = false; toast((e && e.message) || 'Something went wrong with the room.'); if (onScreen()) paint(); });
}

/* What game.js wires in (all optional): me() -> the signed-in player, pickDeck(fmt, cur, nb) -> Promise<deck>, defaultDeck(fmt) -> Promise<deck>,
   plays() -> the rewind list [[turn label, text, locked]], review(over), onStart(room), onOver(over), onForfeit(), backTo.
   A deck is { name, fmt, size, cards: [three passcodes to show], problem? (why it can't be used), ...whatever G.net.ready/join needs }. */
export const API = { show: onlineShow, act: a => act(a),
   // the same keys this screen has, for the picture after a duel (js/post-duel.js): [id, words, note, off, pulse]
   endKeys: () => { const m = ON.match, sent = ON.rematchSent, b = nm(themSeat() || (m && m.them) || { name: 'Your opponent' }), rep = API.canReport && API.canReport(), fr = m && /disabled/.test(resultFriend(m, themSeat() || m.them)) ? '' : m && resultFriend(m, themSeat() || m.them);
     if (!m || ON.scr !== 'result') return { mid: true, n: m ? m.duels.length + 1 : 2, rep, fr: !!fr };
     const note = sent ? `Rematch ask sent to ${b}` : ON.rematchIn ? `${b} wants a rematch` : `Sends ${b} a rematch ask`;
     if (limMode()) return { main: limMode() === 'draft' ? ['limkeep', 'Rematch with these decks', note, sent, ON.rematchIn && !sent] : ['limnew', 'Rematch with new packs', note, sent, ON.rematchIn && !sent], side: limMode() === 'draft' ? [['review', 'Review'], ['limnew', 'Draft again', '', sent], ['toroom', 'Back to room']] : [['review', 'Review'], ['limkeep', 'Rematch, same decks', '', sent], ['limsave', 'Save my deck'], ['toroom', 'Back to room']], rep, fr: !!fr };
     if (ON.room && ON.room.mm) return { main: ['mmagain', 'Find another match', 'Same format and deck, back in line'], side: [['review', 'Review'], ['mmhome', 'Online home']], rep, fr: !!fr };
     return { main: ['rematch', 'Rematch', note, sent, ON.rematchIn && !sent], side: [['review', 'Review'], ['toroom', 'Back to room']], rep, fr: !!fr }; }, back: () => back(), askCount: () => mmCounts(),   // the Duel step's live count (Zack, 2026-12-11, option A)
   leaveRoom: async () => (ON.room && ON.room.code && ON.scr === 'room' ? act('leave') : true),   // tabs and Home: leaving the screen with a room open asks first
   // the game's Back and the phone's swipe back go through the room's own Back (so leaving a room asks first)
  hud: onlineHud, state: ON, repaint: () => { if (ON.scr === 'result' || ON.scr === 'room') paint(); }, bindNet: () => bindNet(net()), backTo: 'title',
  // an accepted invite goes straight into the room's lobby, no Join tap (Zack, 2026-12-10: "if player accepts invite and joins, they shouldnt need to click join with the code prefilled"); a failed join stays on Join with the reason
  joinNow: async code => { ON.code = String(code || '').toUpperCase(); ON.busy = false; onlineShow('join'); ON.focusCode = false; return act('dojoin'); },
  // the header Friends panel's Create room and Invite (Zack, 2026-12-10): opens Online and makes a room, or returns the open room's code
  createRoom: async () => { if (ON.room && ON.room.code) { onlineShow('room'); return ON.room.code; } if (!signedIn()) { onlineShow('home'); return null; } await act('create'); return ON.room && ON.room.code || null; },
  // Quick match (1.94): mmLocks(fmt, name) -> is this the deck you are searching with; mmGate(fmt, name) -> Promise<ok to edit it> (asks to cancel the search);
  // mmClear() drops the Quick match state (when the matched duel ends); buildDeck() -> the Deck Builder's open deck (wired by game.js)
  mmFind: (f, d, bo) => mmFind(f, d, bo), mmLocks: (f, name) => mmLocks(f, name), mmGate: (f, name) => mmGate(f, name), mmClear: () => mmStop(), mmPaint: () => mmPaint(), buildDeck: null,
  me: null, pickDeck: null, defaultDeck: null, freshDeck: null, plays: null, deckCheck: null, duelLog: null, review: null, onStart: null, onOver: null, onForfeit: null };

export function initOnline(g) {
  G = g; G.online = API; section();
  if (G.net) bindNet(G.net);
  addEventListener('keydown', e => { if (e.key !== 'Escape') return;
    if (HUD.rw && HUD.rw.kind !== 'opp') { e.stopImmediatePropagation(); e.preventDefault(); HUD.rw = null; return hudPaint(); }
    if (MM.ovKind === 'long' && !document.querySelector('.dlg, .cfdlg')) { e.stopImmediatePropagation(); e.preventDefault(); return act('mmkeep'); }
    if (MM.ovKind === 'found') { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (onScreen() && !document.querySelector('.dlg, .cfdlg')) { e.stopImmediatePropagation(); e.preventDefault(); back(); } }, true);
  addEventListener('lr:show', e => { if (!ON.mm && !document.getElementById('mmBar') && !document.getElementById('mmOv')) return; setTimeout(mmPaint, 0);
    if (e.detail === 'build' && ON.mm) setTimeout(async () => { const d = API.buildDeck && API.buildDeck(); if (d && curScr() === 'build' && mmLocks(d.fmt, d.name) && !(await mmGate(d.fmt, d.name)) && curScr() === 'build' && G.show) G.show('title'); }, 0); });
  addEventListener('lr:friends', () => { if (ON.scr === 'room' && onScreen()) loadRecent(); });   // a friend came online or left: the invite list follows
  addEventListener('lr:show', e => { if (e.detail === 'online') { if (!G.net && !TESTNET) {} else bindNet(net()); roomBack(); paint(); } else if (G.stage) G.stage.classList.remove('o-nonav'); });
  /* a reload (or a tap on the room's link) while you hold a seat puts you back in it: net.js kept the seat token in this tab, but nothing used it,
     so a reload lost the seat and the link then said "That room is full" (Zack, 2026-12-10). Otherwise a shared link joins right away, as the Join screen
     promises; signed out it opens Join with the code filled in. */
  const code = new URLSearchParams(location.search).get('room'), linkOk = code && /^[A-Za-z0-9]{6}$/.test(code);
  setTimeout(async () => { const n = G.net ? net() : null;
    if (n && n.resume && await n.resume().catch(() => false)) { bindNet(n); if (!backOn(n.code)) ON.match = null; if (n.relobby) n.relobby(); ON.code = n.code; ON.busy = false; await defaultDeck();   // the seat's deck and match come back with it (R-1745)
      ON.room = ON.room && ON.room.live ? ON.room : { you: n.seat, seats: [false, false], host: null, guest: null, rules: { ...DEF_RULES }, code: n.code };
      // a duel in progress: back onto the board. Its first full state arrives before the deck above is loaded, so the duel's start was
      // skipped and the reload landed in the room (Zack, 2026-12-10: "refreshing browser quit out of room... need to be able to rejoin")
      const L = n.last; if (L && L.view && !L.over && API.onStart) { if (!ON.match) ON.match = { duels: [], fmt: rulesOf().fmt, bo3: rulesOf().match !== 'single', me: meSeat(), them: themSeat() }; return API.onStart(ON.room); }
      return onlineShow('room'); }
    if (linkOk) { ON.code = code.toUpperCase(); if (signedIn()) API.joinNow(code); else onlineShow('join'); } }, 1800);
  if (/[?&]test\b/.test(location.search) && self.__lr) self.__lr.online = { demo, mmDemo, side: m => m ? sideStart(m) : sideStop(), fire: (t, m) => net() && net().fire && net().fire(t, m), api: API, hud: onlineHud };
}

/* ---------- testing: ?test exposes __lr.online.demo(screen, variant): any screen with sample data and a fake G.net ---------- */
let DEMO = null;
const S_ME = { name: 'brawlzer', tname: 'Comeback Kid', tc: '', r: 'r2', ic: 'comeback', level: 12 }, S_FR = { name: 'tboned', tname: 'Centurion', tc: 'e', r: 'r3', ic: 'hundred', level: 30 };
const S_RECENT = [{ uid: 'u1', name: 'GoatQueen', r: 'r3', ic: 'bonus', played: 'Played Dec 7' }, { uid: 'u2', name: 'AirmanAndy', r: 'r2', ic: 'p2', played: 'Played Dec 5' }, { uid: 'u3', name: 'Pharaoh_99', r: 'r1', ic: 'first', played: 'Played Nov 30' }];
const S_DECK = { name: 'Goat Control', fmt: 'goat', size: 40, cards: [72989439, 71413901, 26202165] };
const S_PLAYS = [['T5', 'You attacked with Black Luster Soldier'], ['T5', 'You activated Mystical Space Typhoon'], ['T5', 'You Summoned Breaker the Magical Warrior'], ['T5', 'You drew a card'], ['T4', 'tboned Set 2 cards']];
function fakeNet() {
  const L = {}, fire = (t, m) => (L[t] || []).forEach(f => f(m)), wait = ms => new Promise(r => setTimeout(r, ms));
  return { on: (t, f) => { (L[t] = L[t] || []).push(f); }, fire,
    create: async () => { await wait(150); return { code: 'K7Q4PM' }; },
    join: async code => { await wait(150); if (code !== 'K7Q4PM') throw new Error('No room has that code. Check it and try again.'); },
    setRules() {}, ready() {}, leave() {}, phrase() {}, emote() {}, askRewind() {}, answerRewind() {}, rematch() {}, invite: async () => {}, recent: async () => G.friends && G.friends.state.data && G.net && G.net.recent ? G.net.recent() : S_RECENT,
    mmCounts: async f => { await wait(60); return f === 'goat' ? { online: 1284, searching: 41 } : f === 'pc' ? { online: 1284, searching: 63 } : { online: 1284, searching: 63 }; }, mmFind: async () => { await wait(120); return true; }, mmCancel() {}, mmAccept() {}, mmDecline() {} };
}
function ensureCss() { if (!document.querySelector('link[href*="css/online.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/online.css?v=' + Date.now(); document.head.appendChild(l); return new Promise(r => { l.onload = r; l.onerror = r; }); } return Promise.resolve(); }
async function demo(screen = 'home', variant = '') {
  await ensureCss(); TESTNET = fakeNet(); bound = null; bindNet(TESTNET); API.me = () => S_ME; API.defaultDeck = async () => S_DECK; API.plays = () => S_PLAYS;
  ON.guest = variant === 'guest' && screen === 'home'; ON.deck = S_DECK; ON.recent = S_RECENT.slice(); ON.invited.clear(); ON.busy = false; ON.rematchSent = false; ON.editRules = false;
  onlineHud.unmount(); DEMO = { on: true, duel: ['duel', 'dropped', 'rewind'].includes(screen) };
  const stg = G.stage || document.getElementById('stage'); if (G.MOBILE) { stg.style.setProperty('--sat', '59px'); stg.style.setProperty('--sab', '0px'); }   // like an iPhone's status bar, as drawn
  if (screen === 'room') {
    const host = variant !== 'guest', wait = variant === 'wait' || variant === '2', mR = variant === '1' || variant === '';
    ON.recent = variant === '2' ? S_RECENT.slice() : [];
    ON.room = host ? { you: 0, code: 'K7Q4PM', host: S_ME, guest: wait ? null : S_FR, seats: [mR && !wait, false], rules: { ...DEF_RULES } }
      : { you: 1, code: 'K7Q4PM', host: S_FR, guest: S_ME, seats: [true, false], rules: { ...DEF_RULES } };
  } else ON.room = { you: 0, code: 'K7Q4PM', host: S_ME, guest: S_FR, seats: [true, true], rules: { ...DEF_RULES } };
  if (screen === 'room' && (variant === 'sealed' || variant === 'draft')) {   // Sealed and Draft rooms, as in their mock-ups
    ON.room = { you: 0, code: 'K7Q4PM', host: S_ME, guest: S_FR, seats: variant === 'draft' ? [true, false] : [false, true], rules: { ...DEF_RULES, mode: variant, fmt: variant === 'draft' ? 'edison' : 'goat', pool: variant === 'draft' ? 'edison' : 'goat', packs: 'box' } }; ON.recent = []; }
  if (screen === 'join') ON.code = 'K7Q4';
  if (screen === 'result') ON.match = { duels: [{ won: true, turn: 7, rid: 'D-1005', seat: 1 }, { won: false, turn: 9, rid: 'D-1006', seat: 0 }, { won: true, turn: 6, rid: 'D-1007', seat: 1 }], fmt: isFmt(variant) ? variant : 'goat', bo3: true, me: S_ME, them: S_FR };
  if (screen === 'result' && variant === 'left') ON.match = { duels: [{ won: true, turn: 2, how: 'concede', xp: 75, xpr: { claimed: [{ xp: 75, lines: [{ k: 'OL', label: 'Opponent left', n: 50 }] }], level: 12, into: 310, need: 500 } }], fmt: 'goat', bo3: false, me: S_ME, them: S_FR };   // the opponent left before turn 4
  if (!DEMO.duel) { ON.scr = screen; section(); if (G.show) G.show('online'); return paint(); }
  // the duel screens: the mock-up's still of the real game behind the HUD, plus the board pieces the game itself draws (demo only)
  ON.scr = screen; section(); if (G.show) G.show('online'); paint();
  const h = SEC.querySelector('#onBody'), M = G.MOBILE; h.className = 'onx' + (M ? ' onm' : '');
  h.innerHTML = pfx(`<div style="position:absolute;inset:0;background:url(mockups/online-rooms/ref/duel-${M ? 'phone' : 'web'}.png) 0 0/${M ? '390px 844px' : '1920px 1080px'}"></div>${demoBoard(M, screen === 'duel')}`);
  const el = onlineHud.mount(h); onlineHud.lp([8000, 8000]); onlineHud.hand([6, 5]); onlineHud.players(S_ME, S_FR);
  onlineHud.clock({ bank: [291, 222], win: screen === 'duel' ? 12 : null, turnSeat: screen === 'duel' ? 0 : null }); if (screen === 'duel') { HUD.winMax = 15; hudPaint(); }
  if (screen === 'duel') setTimeout(() => onlineHud.emoteIn(1 - you(), 2), 0);
  if (screen === 'dropped') { onlineHud.dropped({ seat: variant === 'self' ? 0 : 1, back: 99 }); HUD.drop.t0 = Date.now() - 7000; clearInterval(HUD.dropT); hudPaint(); }
  if (screen === 'rewind') { if (variant === 'opp') onlineHud.rewindSheet('opp', { ask: { play: ['T5', 'tboned Summoned Breaker the Magical Warrior'], reason: "Breaker should get a Spell Counter when it's Normal Summoned. It came out with none." } });
    else if (variant === 'blocked') onlineHud.rewindSheet('mine', { plays: S_PLAYS.map((p, i) => i > 3 ? [...p, 1] : p), sel: 4 });
    else onlineHud.rewindSheet('mine', { plays: S_PLAYS, sel: 2, reason: "Breaker should get a Spell Counter when it's Normal Summoned. It came out with none." }); }
  return el;
}
/* Quick match: __lr.online.mmDemo(st) draws home | search | long | found from sample data over a fake net, timers held at the mock-up's values
   (0:24, 1:12, Accept · 8). mmDemo(st, { live: true }) lets the timers run; net().fire('mmfound' | 'mmback' | 'mmgone' | 'mm', {...}) plays the server. */
const S_PDECK = { name: 'Perfect Circle Monarch', fmt: 'pc', size: 40, cards: [47297616, 73125233, 26205777] };
const S_QDECK = { name: 'Chaos Return', fmt: 'edison', size: 40, cards: [72989439, 71413901, 26202165] }, S_OPP = { name: 'KaibaCorpIntern', title: 'Deck Doctor', tc: 'e', r: 'r4', ic: 'hundred', level: 18, wins: 54 };
async function mmDemo(st = 'home', o = {}) {
  await ensureCss(); TESTNET = fakeNet(); bound = null; bindNet(TESTNET); API.me = () => S_ME; API.defaultDeck = async f => (f === 'goat' ? S_DECK : f === 'pc' ? S_PDECK : S_QDECK);
  ON.guest = false; ON.room = null; ON.busy = false; ON.match = null; onlineHud.unmount(); DEMO = { on: st === 'home', nofr: !o.friends };
  const stg = G.stage || document.getElementById('stage'); if (G.MOBILE) { stg.style.setProperty('--sat', '59px'); stg.style.setProperty('--sab', '0px'); }
  MM.fmt = o.fmt || 'edison'; MM.bo = +o.bo === 3 ? 3 : 1; MM.decks = { edison: S_QDECK, goat: S_DECK, pc: S_PDECK }; MM.cnt = { edison: { online: 1284, searching: 63 }, goat: { online: 1284, searching: 41 }, pc: { online: 1284, searching: 63 } }; MM.cntAt = { edison: Date.now(), goat: Date.now(), pc: Date.now() };
  MM.frozen = o.live ? null : st === 'long' ? 72 : 24; MM.longOpen = st === 'long';
  const base = { fmt: MM.fmt, bo: MM.bo, deck: MM.decks[MM.fmt], t0: Date.now() - (st === 'long' ? 72000 : 24000), searching: MM.cnt[MM.fmt].searching, online: 1284, long: st === 'long' };
  ON.mm = st === 'home' ? null : st === 'found' ? { ...base, st: 'found', opp: S_OPP, until: Date.now() + 8000, accepted: false } : { ...base, st: 'search' };
  if (st === 'home') { ON.scr = 'home'; section(); if (G.show) G.show('online'); paint(); }
  mmPaint(); return ON.mm;
}
const SAK = 56120475;
function demoBoard(M, live) {   // the mock-up's own patches of the game's board (hand backs, phase plates, the prompt, Pass); the game draws these itself
  if (M) return `${[-9, -4.5, 0, 4.5, 9].map((r, i) => `<span class="ov" style="left:${120 + i * 30}px;top:${36 + Math.abs(i - 2) * 2}px;width:44px;height:63px;border-radius:4px;background:url(img/back.webp) 0 0/100% 100%;transform:rotate(${r}deg);box-shadow:0 3px 6px rgba(0,0,0,.5)"></span>`).join('')}
  ${live ? `<div class="ov" style="left:128px;top:367px;width:31px;height:20px;background:#221a14;display:grid;place-items:center;font:500 10.5px 'Space Grotesk';color:#8f8273">M1</div><div class="ov" style="left:234px;top:367px;width:28px;height:19px;border-radius:5px;background:linear-gradient(#ff7a3d,#f0500f);display:grid;place-items:center;font:700 10.5px 'Space Grotesk';color:#fff7ec">BP</div><div class="ov" style="left:268px;top:558px;width:102px;height:39px;background:#241b14;display:flex;flex-direction:column;align-items:center;justify-content:center"><b style="font:700 22px/1 'Space Grotesk';color:#ffb24a">Battle</b><span class="mono" style="font-size:9px;letter-spacing:.2em;color:#ffb24a;margin-top:3px">TURN 3</span></div>
  <div class="ov" style="left:277px;top:232px">${card(SAK, 40)}</div>
  <div class="ov" style="left:9px;top:182px;width:372px;height:48px;background:#1d1611;border-left:6px solid #ff5b1f;border-radius:4px;display:flex;align-items:center;gap:9px;padding:0 10px 0 8px"><div style="width:36px;flex:none"></div>${card(SAK, 22)}<div style="flex:1;min-width:0;color:#fff7ec;font-weight:700;font-size:13.5px;line-height:1.2">tboned activated Sakuretsu Armor. Respond?</div></div>
  <div class="ov" style="left:17px;top:554px;width:42px;height:44px;border-radius:9px;background:#2b211a;border:1px solid #4a3c31;display:grid;place-items:center;color:#e9dccb">${lu('log')}</div>
  <div class="ov" style="left:117px;top:554px;width:138px;height:44px;border-radius:9px;background:linear-gradient(#3a2a20,#261a12);border:1px solid #55402f;display:grid;place-items:center;color:#f3ead9;font:700 17px 'Space Grotesk'">Pass</div>` : ''}`;
  return live ? `<div class="ov mono" style="left:1770px;top:336px;width:110px;height:18px;background:#1c140f;text-align:right;font-size:11px;letter-spacing:.22em;color:#bfae98">TBONED</div>
  <div class="ov" style="left:1531px;top:418px;width:140px;height:84px;background:#261d16;display:flex;flex-direction:column;align-items:center;justify-content:center"><b style="font:700 34px/1 'Space Grotesk';color:#ffb24a">BATTLE</b><span class="mono" style="font-size:11px;letter-spacing:.2em;color:#ffb24a;margin-top:6px">TURN 3</span></div>
  <div class="ov" style="left:270px;top:418px;width:96px;height:84px;background:#2b2118;display:flex;flex-direction:column;align-items:center;justify-content:center"><b style="font:700 44px/1 'Space Grotesk';color:#ffb24a">3</b><span class="mono" style="font-size:10px;letter-spacing:.2em;color:#ffb24a;margin-top:6px">TURN</span></div>
  <div class="ov" style="left:798px;top:442px;width:86px;height:38px;background:#262019;display:grid;place-items:center;font:500 18px 'Space Grotesk';color:#8f8273">Main 1</div>
  <div class="ov" style="left:1044px;top:443px;width:78px;height:36px;border-radius:7px;background:linear-gradient(#ff7a3d,#f0500f);display:grid;place-items:center;font:700 18px 'Space Grotesk';color:#fff7ec">Battle</div>
  <div class="ov" style="left:1178px;top:98px">${card(SAK, 104, 146)}</div>
  <div class="ov" style="left:604px;top:102px;width:712px;height:52px;background:#1d1611;border-left:6px solid #ff5b1f;display:flex;align-items:center;gap:12px;padding:0 8px 0 10px"><div style="width:40px;flex:none"></div><div style="flex:1;color:#fff7ec;font-weight:700;font-size:19px">tboned activated Sakuretsu Armor on Black Luster Soldier. Respond?</div></div>
  <div class="ov" style="left:1497px;top:518px;width:208px;height:46px;border-radius:8px;background:linear-gradient(#3a2a20,#261a12);border:1px solid #55402f;display:flex;align-items:center;justify-content:center;gap:12px;color:#f3ead9;font:700 19px 'Space Grotesk'">Pass <span class="mono" style="font-size:11px;background:#120c08;border-radius:4px;padding:3px 6px">SPACE</span></div>` : '';
}
// a game page that hasn't wired initOnline yet (testing): __lr.online.boot() starts it with what the page exposes
export function demoG() {
  const stage = document.getElementById('stage');
  return { stage, MOBILE: stage && stage.classList.contains('m'), show: k => self.__lr && self.__lr.show(k), cur: () => stage && stage.dataset.scr, toast: t => console.log('toast:', t), esc: escH, signedIn: () => true };
}
