/* Friends (1.93; Zack approved the mock-ups 2026-12-09, "approve, build dttp": play/mockups/friends/index.html, spec section 5 of the online
   rooms and friends build spec). The markup mirrors the mock-up's index.html; pfx() gives every class the f- prefix css/friends.css uses.
   Server: the accounts Worker's /friends routes and the /presence socket (play/server/accounts-worker.js, "friends").
   Light on the server (repo rule): GET /friends only when the Friends screen opens or the hub says the lists changed; never on a timer. */
import { GI } from './xpicons.js?v=1277&b=1798868486';
import { askAgain } from './retry.js?v=1277&b=1798868486';
import { xpRank, xpLooks } from './xp.js?v=1277&b=1798868486';
import { isFmt, fmtName, fmtShort } from './formats.js?v=1277&b=1798868486';
import { ic, pz, face, rankOf, cap, box, tabs as tabBar, note as noteP } from './panes.js?v=1277&b=1798868486';
import { friendChat } from './friend-chat.js?v=1277&b=1798868486';

let G = null;
const trading=!!self.LR_198,local=trading;   // 1.98's switch: js/topbar.js
let trades;
function tradeUI(){
  // An invited player may never have opened Friends: fetch the list first (names, pictures), but don't hold the invite for it.
  return trades??=Promise.all([import('./trade-room.js?v=1277&b=1798868486').catch(()=>import('./trade-room.js?v=1277&b=1798868486&again='+Date.now())),Promise.race([needFriends(),new Promise(ok=>setTimeout(ok,1500))])]).then(([{createRoom}])=>createRoom({
    G,send:wsSend,signed:signedIn,report:G.reportTrade,refresh:()=>window.lrCards.tradeInventory(),
    fdr:id=>!!FR.data?.friends.find(f=>f.id===id)?.fdr,
    face:id=>{const p=FR.data?.friends.find(f=>f.id===id);return p?.pfp&&G.pfp?G.pfp.style(p.pfp):''},
    pic:id=>FR.data?.friends.find(f=>f.id===id)?.pfp||null,
    friends:()=>{needFriends();return (FR.data?.friends||[]).map(p=>({id:p.id,name:p.name,fdr:p.fdr,level:p.level,pfp:p.pfp,s:stOf(p),e:{r1:'#d9cbb4',r2:'#5fc4b8',r3:'#b28ae8',r4:'#ffcf3f'}[(RANKV[xpRank(p.level||1)]||['r1'])[0]]}))}
  })).catch(e=>{trades=null;throw e});   // a failed load is tried again on the next tap (the Trade tile stayed dead until a refresh, 2026-12-22)
}
const needFriends=async()=>{if(!TEST&&signedIn()&&!FR.data&&!FR.loading)await load()};
const tradePeople=()=>trades?.then(t=>t.people()).catch(()=>{});   // the trade screen's list follows who is online
async function tradeOpen(id){
  quickClose();FR.menu=null;
  if(signedIn()&&(!FR.data||FR.err))await Promise.race([load(),new Promise(ok=>setTimeout(ok,1500))]);   // try again after a failed load; a slow list fills in on the trade screen
  let ui;try{ui=await tradeUI()}catch{return G.toast('Trade could not load. Refresh the game and try again.')}
  return ui.open(id);
}
const FR = { cw: {}, tab: 'friends', data: null, st: {}, w: {}, menu: null, block: null, q: '', res: null, note: null, sel: {}, sheet: null, det: null, busy: new Set(), loading: false, err: '' };
let CH = null;   // friends chat (js/friend-chat.js)
let TEST = null;   // testing only (__lr.friends.test): fixed lists, no server
const esc = s => G.esc(String(s == null ? '' : s));
const pfx = h => h.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.split(/\s+/).filter(Boolean).map(x => 'f-' + x).join(' ') + '"');
/* Lucide (ISC) path data, as in the mock-up */
const LU = {
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m15 18-6-6 6-6"/>', chev: '<path d="m9 18 6-6-6-6"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  prof: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  userminus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="22" x2="16" y1="11" y2="11"/>',
  usercheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>' };
const lu = (k, cls = 'ic', sty = '') => `<svg viewBox="0 0 24 24" class="${cls}" ${sty ? `style="${sty}"` : ''}>${LU[k]}</svg>`;
const ico = k => `<svg viewBox="0 0 512 512"><path d="${GI[k] || ''}"/></svg>`;

/* ---------- the accounts Worker ---------- */
async function call(path, body) {
  const A = G && G.acct; if (!A) return null; const tok = await A.token(); if (!tok) return null;
  try { const r = await askAgain(() => fetch(A.API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }), !body);
    const j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return null; }
}
const signedIn = () => !!(TEST || (G && G.signedIn && G.signedIn()));
const myName = () => TEST ? TEST.me || 'brawlzer' : (G.userName && G.userName()) || '';
const EMPTY = () => ({ friends: [], incoming: [], outgoing: [], blocked: [], recent: [], cap: 200 });
let loadN = 0;
async function load() {
  if (TEST) { FR.data = { ...EMPTY(), ...TEST.data }; self.lrPeople?.(TEST.data); FR.st = TEST.st || {}; return paint(); }
  if (!signedIn()) { FR.data = null; return paint(); }
  const n = ++loadN; FR.loading = !FR.data; paint();
  const j = await call('/friends'); if (n !== loadN) return;
  FR.loading = false; if (j && j.status === 200) { FR.data = { ...EMPTY(), ...j }; FR.err = ''; } else { FR.data = FR.data || EMPTY(); FR.err = "Couldn't load your friends. Check your connection."; }
  paint(); badge(); tradePeople();
}

// a friend's binders, to look at (js/friend-binders.js)
let bookN = 0;
async function seeBinders(p) {
  if (!p || !window.lrCards) return; const n = ++bookN;
  const j = TEST ? { status: 200, ...(TEST.binders || {})[p.id] } : await call('/friends/binders', { id: p.id });
  if (n !== bookN || !document.querySelector('#s-friends.on')) return;
  if (!j || j.status !== 200) return G.toast((j && j.status === 403 && j.error) || "Couldn't load their binders. Try again.");
  window.lrCards.friend({ name: p.name, volumes: j.volumes || [], owned: j.owned || {} });
}

/* ---------- live status and invites: one socket per signed-in game ---------- */
let ws = null, wsTry = 0, wsT = 0, pingT = 0, wsWant = false;
const myStatus = () => (G.cur && G.cur() === 'duel' ? 'duel' : 'online');
const stMsg = () => { const s = myStatus(), w = self.LR_198 && s === 'duel' && G.watchPass ? G.watchPass() : null; return { t: 'st', s, ...(w ? { w } : {}), ...(s === 'duel' && G.watchAsk && G.watchAsk() ? { cw: 1 } : {}), ...(s === 'duel' && G.duelFmt && G.duelFmt() ? { f: G.duelFmt() } : {}) }; };   // w: the way in to watch this duel, for friends only
const wsSend = o => { try { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } } catch (e) {} return false; };
async function connect() {
  clearTimeout(wsT); if (TEST || !wsWant || !G.signedIn || !G.signedIn() || (ws && ws.readyState < 2)) return;
  const A = G.acct, tok = A && await A.token(); if (!tok || !wsWant || (ws && ws.readyState < 2)) return;
  let s; try { s = new WebSocket(A.API.replace(/^http/, 'ws') + '/presence', ['lr', tok]); } catch (e) { return retry(); }
  ws = s;
  s.onopen = () => { wsTry = 0; wsSend(stMsg()); clearInterval(pingT); pingT = setInterval(() => wsSend({ t: 'ping' }), 45000); };
  s.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onHub(m); };
  s.onclose = () => { if (ws === s) { trades?.then(t=>t.offline()); ws = null; clearInterval(pingT); FR.st = {}; if (onScreen()) paint(); retry(); } };
  s.onerror = () => { try { s.close(); } catch (e) {} };
}
function retry() { if (!wsWant) return; clearTimeout(wsT); wsT = setTimeout(connect, Math.min(60000, 2000 * 2 ** wsTry++)); }   // 2 s, 4 s ... up to a minute
function disconnect() { trades?.then(t=>t.close()); wsWant = false; clearTimeout(wsT); clearInterval(pingT); const s = ws; ws = null; if (s) try { s.close(); } catch (e) {} FR.st = {}; FR.data = null; CH?.reset(); }
function onHub(m) {
  if (['chats', 'chat', 'msg', 'cread', 'msgno', 'creped'].includes(m.t)) { if (m.t === 'chats' && m.list.some(x => x.n)) needFriends(); return CH?.on(m); }
  if(trading&&m.t==='trade'){
    if(m.empty&&!trades)return;
    return tradeUI().then(t=>t.receive(m));
  }
  if(trading&&m.t==='hello'&&myStatus()==='online')wsSend({t:'trade',op:'resume'});
  if (m.t === 'hello') { FR.st = m.st || {}; FR.w = m.w || {}; FR.cw = m.cw || {}; FR.f = m.f || {}; if (onScreen()) paint(); homePaint(); tradePeople(); }
  else if (m.t === 'st') { FR.st[m.id] = m.s; FR.w[m.id] = m.w || null; FR.cw[m.id] = m.cw || 0; FR.f[m.id] = m.f || null; if (m.w && G.watchGot) G.watchGot(m.id, m.w); else if (m.s !== 'duel' && G.watchNo) G.watchNo(m.id); if (onScreen()) paint(); homePaint(); tradePeople(); }
  else if (m.t === 'wask') { if (G.watchAsked) G.watchAsked(); }   // a friend wants to watch this computer duel
  else if (m.t === 'wno') { FR.w[m.id] = null; FR.cw[m.id] = 0; if (G.watchNo) G.watchNo(m.id); if (onScreen()) paint(); homePaint(); }   // their game isn't there to watch
  else if (m.t === 'rel') { if (onScreen() || FR.data) load(); }
  else if (m.t === 'inv') inviteShow(m);
  else if (m.t === 'inv-x') inviteGone(m);
  else if (m.t === 'inv-ok') { G.toast('Invite sent.'); }
  else if (m.t === 'inv-no') { G.toast(m.why === 'offline' ? "They aren't online right now." : m.why === 'slow' ? 'Wait a moment before inviting again.' : "You can only invite friends and players from your recent rooms."); }
}
/* The one function that sends a room invite (duel-simulator wires the room code to it). Returns false when the game isn't connected. */
export function sendInvite(id, code) { if (TEST) { G.toast('Invite sent.'); return true; } return wsSend({ t: 'inv', to: id, code }); }
export function cancelInvite(id, code) { return wsSend({ t: 'inv-x', to: id, code }); }
// Invite on a row: the room gives the code. Until rooms are wired in (FRIENDS.roomCode set by the room code), it says how to invite.
async function inviteTap(p) {
  const code = API.roomCode ? await API.roomCode(p) : null;
  if (!code) { G.toast('Create a room first, then invite them from here.'); return; }
  if (!sendInvite(p.id, code)) G.toast("Can't reach the server right now. Try again in a moment.");
}

/* ---------- pieces (the mock-up's, fed with real rows) ---------- */
const RANKV = xpLooks([['r1', 'p1'], ['r2', 'p2'], ['r3', 'bonus'], ['r4', 'high'], ['r4', 'boss'], ['r4', 'hof']]);
function frame(p, s, noChip) {
  const v = p.r ? [p.r, p.ic] : (RANKV[xpRank(p.level || 1)] || RANKV.Duelist), st = p.pfp && G.pfp ? G.pfp.style(p.pfp) : '';
  if (p.fdr) return `<div class="fr" ${lrFdr.ring(s)} style="--s:${s}px">${lrFdr.pic(st)}</div>`;
  return `<div class="fr ${v[0]}" style="--s:${s}px"><div class="ring"><i${st ? ` style="${st}"` : ''}></i></div>${noChip || !v[1] ? '' : `<div class="chip">${ico(v[1])}</div>`}</div>`;
}
// a player's title: the game's own title line when it has one (G.titleOf, js/ranks.js), nothing while the server doesn't send titles yet
const nmH = p => lrFdr.name(p, esc(p.name));
const titleH = (p, big) => p.fdr ? `<div class="tn" style="font-size:${big ? 13.5 : 12.5}px">${lrFdr.title()}</div>` : p.st && self.lrRkTitle && self.lrRkTitle(p.st) ? `<div class="tn" style="font-size:${big ? 13.5 : 12.5}px">${self.lrRkTitle(p.st)}</div>` : p.tname ? `<div class="tn ${p.tc || ''}" style="${big ? 'font-size:13.5px' : ''}">${esc(p.tname)}</div>` : (p.title && G.titleOf ? `<div class="tn tx" style="${big ? 'font-size:13.5px' : ''}">${G.titleOf(p.title, big ? 13.5 : 12.5) || ''}</div>` : '');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayS = t => { const d = new Date(t); if (isNaN(d)) return ''; const n = new Date(); return d.toDateString() === n.toDateString() ? 'today' : MON[d.getMonth()] + ' ' + d.getDate(); };
function seenS(p) {
  if (p.sl) return p.sl; const t = p.seen ? Date.parse(p.seen) : NaN; if (isNaN(t)) return 'Offline';
  const m = Math.max(0, (Date.now() - t) / 60000); if (m < 60) return `Last seen ${Math.max(1, Math.round(m))}m ago`; if (m < 1440) return `Last seen ${Math.round(m / 60)}h ago`; return 'Last seen ' + dayS(t);
}
const stOf = p => { const s = p.s || FR.st[p.id]; return s === 'duel' ? 'duel' : s === 'online' || s === 'on' ? 'on' : 'off'; };
const duelS = p => { const f = FR.f && FR.f[p.id]; return f && isFmt(f) ? `<span title="${fmtName(f)}">In a duel · ${fmtShort(f)}</span>` : 'In a duel'; };   // with its format (a player's idea, 2026-12-24)
const stat = p => { const s = stOf(p); return `<div class="stt ${s}"><span class="dot ${s}"></span>${s === 'on' ? 'Online' : s === 'duel' ? duelS(p) : esc(seenS(p))}</div>`; };
const who = (p, sub, big) => `<div style="flex:1;min-width:0"><div class="nm" style="${big ? 'font-size:18px' : ''}">${nmH(p)}</div>${titleH(p, big)}${sub || ''}</div>`;
const key = (cls, a, id, inner, off) => `<button type="button" class="k ${cls}${off ? ' off' : ''}" data-a="${a}" data-id="${esc(id)}"${off ? ' aria-disabled="true"' : ''}>${inner}</button>`;
const watchOf = p => (self.LR_198 && stOf(p) === 'duel' && (FR.w[p.id] || (FR.cw[p.id] && { ask: p.id }))) || null;   // Watch takes Invite's place while a friend's duel can be watched (Invite stays in the ... menu)
const inviteKey = p => watchOf(p) ? key('o sm', 'watch', p.id, lu('eye') + 'Watch') : key('sm', 'invite', p.id, lu('send') + 'Invite', stOf(p) !== 'on');   // the Online home's card
const nReq = () => (FR.data ? FR.data.incoming.length : 0);
/* ---------- the page's rows and panes (approved 2026-12-22: play/mockups/friends2) ---------- */
const pic = (p, s, dim) => face(p, s, p.pfp && G.pfp ? G.pfp.style(p.pfp) : '', dim);
const lvS = p => p.level ? `<span class="lv">Lv ${p.level} · ${rankOf(p)}</span>` : '';
const stS = p => { const s = stOf(p); return `<span class="fst ${s}"><i></i>${s === 'on' ? 'Online' : s === 'duel' ? duelS(p) : esc(seenS(p))}</span>`; };
const btn = (cls, a, id, inner, label, off) => `<button type="button" class="b ${cls}" data-a="${a}" data-id="${esc(id)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${off ? ' disabled' : ''}>${inner}</button>`;
const isFr = p => !!(FR.data && FR.data.friends.some(f => f.id === p.id || (p.name && f.name.toLowerCase() === p.name.toLowerCase())));
const isOut = p => !!(p.sent || (FR.data && FR.data.outgoing.some(f => f.id === p.id || (p.name && f.name.toLowerCase() === p.name.toLowerCase()))));
const asked = p => !!(FR.data && FR.data.incoming.some(x => x.id === p.id));
const live = p => watchOf(p) ? btn('o', 'watch', p.id, ic('eye') + 'Watch') : stOf(p) === 'on' ? btn('', 'invite', p.id, ic('send') + 'Invite') : '';
const row = (p, sub, right, dim) => { const on = !G.MOBILE && selP() === p; return `<div class="rw${on ? ' sel' : ''}" role="button" tabindex="0" data-sel="${esc(p.id || p.name)}"${on ? ' aria-current="true"' : ''}>${pic(p, G.MOBILE ? 44 : 50, dim)}<div class="wh"><b>${nmH(p)}</b>${sub}</div>${right}</div>`; };
const frRow = p => { const M = G.MOBILE, off = stOf(p) === 'off'; return row(p, off || M ? stS(p) : lvS(p), (off || M ? '' : stS(p) + '<em style="width:8px"></em>') + live(p) + btn('i', 'more', p.id, ic('more'), 'More for ' + p.name), off); };
const sentS = p => { const s = dayS(p.at); return s ? `<span class="lv">Sent ${s}</span>` : ''; };
const whenS = p => { const s = p.when || dayS(p.at); return s.charAt(0).toUpperCase() + s.slice(1); };
const byStat = L => [...L].sort((a, b) => (stOf(a) === 'on' ? 0 : 1) - (stOf(b) === 'on' ? 0 : 1));
const onF = () => byStat((FR.data ? FR.data.friends : []).filter(f => stOf(f) !== 'off')), offF = () => (FR.data ? FR.data.friends : []).filter(f => stOf(f) === 'off');
const found = () => FR.q.trim() && FR.res && FR.res.rows ? FR.res.rows : [];
// the people on the open tab, in the order they are drawn, and the one whose details are open
const people = () => { const D = FR.data; return !D ? [] : FR.tab === 'requests' ? [...D.incoming, ...D.outgoing] : FR.tab === 'recent' ? D.recent : FR.tab === 'add' ? found() : [...onF(), ...offF()]; };
const selP = () => { const L = people(), k = FR.sel[FR.tab]; return L.find(p => k && (p.id || p.name) === k) || L[0] || null; };
const mine = () => `<div class="me"><span>Your username</span><b>${esc(myName())}</b><button type="button" class="b s" data-a="copy">${ic('copy', 15)}Copy</button></div>`;
const addB = (p, first) => isFr(p) ? '<span class="lv rel">Friends</span>' : asked(p) ? btn('o', 'accept', p.id, ic('check') + 'Accept') : isOut(p) ? '<span class="lv rel">Request sent</span>'
  : FR.tab === 'add' ? `<button type="button" class="b${first ? ' o' : ''}" data-a="request" data-name="${esc(p.name)}">${ic('add')}${G.MOBILE ? 'Add' : 'Send request'}</button>` : btn('', 'addid', p.id, ic('add') + 'Add', 'Add ' + p.name);
const wait = t => `<p class="say">${t}</p>`;
function resultsH() {
  const R = FR.res; if (!FR.q.trim()) return '';
  if (R && R.err) return wait(esc(R.err));
  if (!R) return FR.q.trim().length < 3 ? '' : wait('Looking…');
  if (!R.rows.length) return wait('No player has that username.');
  return cap('Players', R.rows.length) + R.rows.map((p, i) => row(p, lvS(p), addB(p, !i))).join('');
}
const noteH = () => FR.note ? `<div class="sent">${ic('check', 20)}<div><b>${esc(FR.note.t)}</b><span>${esc(FR.note.d)}</span></div><button type="button" class="b i s" data-a="notex" aria-label="Close">${ic('x', 15)}</button></div>` : '';
function listH() {
  const D = FR.data, M = G.MOBILE;
  if (FR.tab === 'requests') return (D.incoming.length ? cap('Wants to be friends', D.incoming.length, 1) + D.incoming.map(p => row(p, sentS(p), btn('i', 'decline', p.id, ic('x'), 'Decline ' + p.name) + btn('o', 'accept', p.id, ic('check') + 'Accept'))).join('') : '')
    + (D.outgoing.length ? cap('You sent', D.outgoing.length) + D.outgoing.map(p => row(p, sentS(p), btn('', 'cancel', p.id, 'Cancel'))).join('') : '');
  if (FR.tab === 'recent') return cap('Played in the last 30 days') + D.recent.map(p => row(p, `<span class="lv">${whenS(p)}${p.res ? ' · ' + esc(M ? p.res.replace('You w', 'W').replace('You l', 'L') : p.res) : ''}</span>`, addB(p) + btn(M ? 'sq' : '', 'invite', p.id, ic('send') + (M ? '' : 'Invite'), M ? 'Invite ' + p.name : ''))).join('');
  if (FR.tab === 'add') return `<div class="find"><label class="fd">${ic('search')}<input id="frQ" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="20" placeholder="Type a username" value="${esc(FR.q)}" aria-label="Username"><button type="button" class="b i s" data-a="clear" aria-label="Clear"${FR.q ? '' : ' hidden'}>${ic('x', 15)}</button></label>${noteH()}</div><div id="frRes">${resultsH()}</div>${M ? `<div class="mybox">${mine()}</div>` : ''}`;
  const on = onF(), off = offF();
  return (on.length ? cap('Online', on.length) + on.map(frRow).join('') : '') + (off.length ? cap('Offline', off.length) + off.map(frRow).join('') : '');
}
// what stands in for the list when there is nobody on this tab
function blank() {
  const D = FR.data; if (FR.loading || !D) return noteP('add', 'Loading your friends', 'One moment.');
  if (FR.err && !D.friends.length && !D.incoming.length && !D.recent.length) return noteP('add', "Couldn't load your friends", 'Check your connection, then try again.', `<button type="button" class="b o g" data-a="retry">Try again</button>`);
  if (FR.tab === 'add' || people().length) return '';
  if (FR.tab === 'requests') return noteP('add', 'No requests', 'Requests you get and send show up here.');
  if (FR.tab === 'recent') return noteP('add', 'No recent players', 'Players you finish a room duel with show up here for 30 days.');
  return noteP('add', 'No friends yet', "Add a friend by their username, or add someone you played in Recent. You'll see when they're online and can invite them to a room.", `<button type="button" class="b o g" data-a="add">${ic('add')}Add friend</button>`);
}
/* the chosen player: their buttons, record, your score against them and favorite deck. The numbers come from GET /player, one read per player opened
   (js/player.js keeps them a minute) */
const nf = n => Number(n || 0).toLocaleString('en-US');
function detail(p) {
  const M = G.MOBILE, id = p.id || '', fr = isFr(p), s = stOf(p), D = FR.det && FR.det.key === (p.id || p.name) ? FR.det : null, d = D && D.d, S = d && d.stats;
  const g = (cls, a, inner) => btn(cls + ' g', a, id, inner), prof = g('', 'profile', ic('user') + 'Profile');
  const acts = asked(p) ? g('o', 'accept', ic('check') + 'Accept') + g('', 'decline', ic('x') + 'Decline')
    : fr ? (s === 'on' ? g('o', 'invite', ic('send') + (M ? 'Invite' : 'Invite to room')) + (trading ? g('', 'trade', ic('swap') + 'Trade') : '') : watchOf(p) ? g('o', 'watch', ic('eye') + 'Watch') : FR.tab === 'recent' ? g('', 'invite', ic('send') + 'Invite') : '')
    : isOut(p) ? (FR.tab === 'requests' ? g('', 'cancel', 'Cancel request') : g('', 'none', 'Request sent').replace('data-a="none"', 'disabled'))
    : FR.tab === 'add' ? `<button type="button" class="b o g" data-a="request" data-name="${esc(p.name)}">${ic('add')}Send request</button>` : g('o', 'addid', ic('add') + 'Add friend') + g('', 'invite', ic('send') + 'Invite');
  const wl = S ? `${nf(S.wins)}-${nf(S.losses)}` : '', pm = S && S.playsMost, none = D && D.err ? '' : '&nbsp;', v = d && d.vs, dk = d && (d.decks || [])[0], cardId = dk && G.deckFace ? G.deckFace(dk.fmt, dk.name) : null;
  const dash = D && D.err ? '-' : '…';
  return `<div class="dt">${M ? '' : '<div class="k3">Player</div>'}<div class="dh">${pic({ ...p, rank: d && d.rank, pfp: p.pfp || (d && d.pfp) }, M ? 76 : 112, fr && s === 'off')}<div class="wh"><b style="font-size:${M ? 22 : 32}px">${nmH(p)}</b>${p.fdr ? lrFdr.title() : ''}${lvS(d ? { ...p, level: d.level, rank: d.rank } : p)}${fr ? stS(p) : ''}</div></div>
  <div class="ac${M && fr && s === 'on' && trading ? ' four' : ''}">${acts}${fr && window.lrCards ? g('', 'binders', ic('book') + 'Binders') : ''}${prof}</div>
  ${D && D.err ? `<p class="lv" style="white-space:normal">${esc(D.err)}</p>` : `<div class="b3">${box('Duels', S ? nf(S.duels) : dash, S ? wl : none)}${box('Win rate', S ? S.winRate + '%' : dash, S ? 'all formats' : none)}${box('Plays', S ? (pm ? esc(fmtS(pm.fmt)) : 'None') : dash, S ? (pm ? pm.winRate + '% wins' : 'no duels yet') : none)}</div>
  <div class="vs"><div><small>You vs ${esc(p.name)}</small>${v && v.w + v.l ? `<b>${v.w} - ${v.l}</b>` : `<b class="nv">${d ? 'No online duels yet' : dash}</b>`}</div>${v && v.last && v.last.length ? `<div class="rs">${v.last.slice(-5).map(x => `<span data-lg="wl" class="${x}">${x}</span>`).join('')}</div>` : ''}</div>
  ${dk && !M ? `<div class="fvd">${cardId ? `<span style="background-image:url(img/${cardId}.webp)"></span>` : ''}<div><small>Favorite deck</small><b>${esc(dk.name)}</b><i>${esc(fmtS(dk.fmt))} · ${nf(dk.n)} duels · ${dk.winRate}% wins</i></div></div>` : ''}`}
  <div class="ft"><button type="button" data-a="pcard" data-id="${esc(id)}">Player card</button>${fr ? `<button type="button" data-a="remove" data-id="${esc(id)}">Remove friend</button>` : ''}${id ? `<button type="button" class="red" data-a="blockask" data-id="${esc(id)}">Block</button>` : ''}</div></div>`;
}
const fmtS = f => ({ goat: 'Goat', edison: 'Edison', tengu: 'Tengu', redu: 'REDU', hat: 'HAT', pc: G.MOBILE ? 'PC' : 'Perfect Circle', 'perfect-circle': G.MOBILE ? 'PC' : 'Perfect Circle' }[String(f || '').toLowerCase()] || (f ? String(f)[0].toUpperCase() + String(f).slice(1) : ''));
// reads the open player's numbers when the person changes; a repaint (someone came online) never reads again
function details() {
  const p = G.MOBILE ? FR.sheet && people().find(x => (x.id || x.name) === FR.sheet) : selP(); if (!p || !G.player || !G.player.get) return; const key = p.id || p.name;
  if (FR.det && FR.det.key === key) return; const me = FR.det = { key, d: null, err: '' };
  G.player.get(p.name).then(j => { if (FR.det !== me) return; if (j && j.status === 200) me.d = j; else me.err = (j && j.error) || "Couldn't load their record. Check your connection."; paint(); });
}

/* ---------- the menu on a friend's ⋯ key, and Block ---------- */
const friendOf = id => FR.data && [...FR.data.friends, ...FR.data.recent, ...FR.data.incoming, ...FR.data.outgoing, ...found()].find(f => f.id && f.id === id);
const menuRows = p => { const s = stOf(p), m = (a, i, t, more = '', cls = '') => `<button type="button" class="mr ${cls}" data-a="${a}" data-id="${esc(p.id)}">${ic(i, 19)}<span>${t}</span>${more}</button>`; return m('profile', 'user', 'View profile') + m('pcard', 'user', 'Player card') + m('invite', 'send', 'Invite to room', s === 'duel' ? '<i>After their duel</i>' : s === 'off' ? '<i>Offline</i>' : '') + (trading && s === 'on' ? m('trade', 'swap', 'Invite to trade') : '') + m('remove', 'minus', 'Remove friend') + m('blockask', 'ban', 'Block', '', 'red'); };
const blockBody = p => `<b class="bh">Block ${esc(p.name)}?</b><p>They leave your friends list and can't send you requests or room invites. They aren't told. You can unblock them in Settings.</p><div class="ac"><button type="button" class="b g" data-a="blockno">Cancel</button>${btn('o g', 'block', p.id, ic('ban') + 'Block')}</div>`;
function overlays(M) {
  const bp = FR.block && friendOf(FR.block), mp = !bp && FR.menu && friendOf(FR.menu), sp = !bp && !mp && M && FR.sheet && people().find(x => (x.id || x.name) === FR.sheet);
  if (bp) return `<div class="dim" data-a="blockno"></div><div class="ask" role="dialog" aria-modal="true">${blockBody(bp)}</div>`;
  if (mp) return M ? `<div class="dim" data-a="menux"></div><div class="sh2" id="frSheet"><div class="grab"></div><div class="mrs"><div class="dh">${pic(mp, 50, stOf(mp) === 'off')}<div class="wh"><b>${nmH(mp)}</b>${stS(mp)}</div></div>${menuRows(mp)}</div></div>` : `<div class="catch" data-a="menux"></div><div class="mpop" id="frPop">${menuRows(mp)}</div>`;
  if (sp) return `<div class="dim" data-a="sheetx"></div><div class="sh2" id="frSheet" role="dialog" aria-label="${esc(sp.name)}"><div class="grab"></div>${detail(sp)}</div>`;
  return '';
}

/* ---------- the screen ---------- */
const host = () => document.querySelector('#frBody');
const onScreen = () => !!(G && G.cur && G.cur() === 'friends');
const BAR = o => `<!--bar${encodeURIComponent(JSON.stringify(o))}-->`;   // the shared top bar, filled in after pz() (js/topbar.js)
function html(M) {
  const bar = BAR({ title: 'Friends', back: 'data-a="back"' });
  if (!signedIn()) return `${bar}<div class="pane pW up">${noteP('add', 'Sign in to add friends', 'Friends need a free account, so they can find you by your username.', '<button type="button" class="b o g" data-a="signup">Create account</button><button type="button" class="b g" data-a="signin">Sign in</button>')}</div>`;
  const bl = blank(), p = bl ? null : selP(), T = tabBar([['friends', 'Friends'], ['requests', 'Requests', nReq()], ['recent', 'Recent'], ['add', '+ Add friend', 0, 'new']], FR.tab);
  const me = M ? '' : `<div class="mew">${mine()}</div>`;
  return bar + T + (bl ? `<div class="pane pW">${me}${bl}</div>` : `<div class="pane pL">${me}<div class="scr${FR.tab === 'add' ? ' adds' : ''}">${listH()}</div></div>${M ? '' : `<div class="pane pR"><div class="scr" id="frDet">${detH(p)}</div></div>`}`) + overlays(M);
}
const detH = p => p ? detail(p) : noteP('user', 'Find a player', 'Type a username to see their record and send a request.');
function paint() {
  const h = host(); if (!h || !onScreen()) return; if (FR.data && signedIn()) details();
  const M = G.MOBILE, sc = h.querySelector('.pz-scr'), top = sc ? sc.scrollTop : 0, det = h.querySelector('#frDet'), dtop = det ? det.scrollTop : 0, was = h.dataset.ft;
  const qel = h.querySelector('#frQ'), foc = qel && document.activeElement === qel, sel = foc ? [qel.selectionStart, qel.selectionEnd] : null, had = !!h.querySelector('#frSheet'), fsel = document.activeElement && h.contains(document.activeElement) && !foc ? document.activeElement : null, fk = fsel && ['data-tab', 'data-sel', 'data-a'].map(k => fsel.getAttribute(k) != null ? `[${k}="${CSS.escape(fsel.getAttribute(k))}"]${fsel.dataset.id ? `[data-id="${CSS.escape(fsel.dataset.id)}"]` : ''}` : '').find(Boolean);
  const over = !!(M && (FR.menu || FR.block || FR.sheet));
  h.className = 'pz frp' + (M ? ' pzm' : ''); { const sc0 = document.querySelector('#s-friends'); sc0.classList.add('fron'); sc0.classList.toggle('frover', over); }
  h.dataset.ft = FR.tab; const web = !M, t = document.createElement('div'); t.innerHTML = self.lrBarIn(pz(html(M)), 0); if (web) { /* the bar is already full size here */ }
  h.replaceChildren(...t.childNodes);
  const s2 = h.querySelector('.pz-scr'); if (s2 && top && was === FR.tab) s2.scrollTop = top; const d2 = h.querySelector('#frDet'); if (d2 && dtop) d2.scrollTop = dtop;
  const q2 = h.querySelector('#frQ'); if (q2) { q2.oninput = () => { FR.q = q2.value; FR.res = null; FR.note = null; const c = h.querySelector('[data-a="clear"]'); if (c) c.hidden = !FR.q; search(); found_(); };
    q2.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const b = h.querySelector('#frRes [data-a="request"]'); if (b) b.click(); } if (e.key === 'Escape') { q2.blur(); back(); } };
    if (foc || FR.focusQ) { FR.focusQ = 0; q2.focus({ preventScroll: true }); if (sel) try { q2.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  if (fk && !foc) { const f = h.querySelector(fk); if (f) f.focus({ preventScroll: true }); }
  if (M) { const sh = h.querySelector('#frSheet'); if (sh) { if (had) sh.style.animation = 'none'; if (G.sheetSwipe) G.sheetSwipe(sh, () => { FR.menu = FR.sheet = null; paint(); }); } }
  else placePop(h);
  self.lrBarSync?.();
}
// the results and the details beside them change while a name is typed; the text box itself stays as it is
function found_() { const h = host(), r = h && h.querySelector('#frRes'); if (!r || FR.tab !== 'add') return; r.innerHTML = pz(resultsH()); details(); const d = h.querySelector('#frDet'); if (d) d.innerHTML = pz(detH(selP())); }
// computers: the ⋯ menu opens under its key, or above it near the bottom of the page
function placePop(h) {
  const pop = h.querySelector('#frPop'), k = FR.menu && h.querySelector(`[data-a="more"][data-id="${CSS.escape(FR.menu)}"]`); if (!pop || !k) return;
  const z = h.getBoundingClientRect(), r = k.getBoundingClientRect(), sc = z.width / h.offsetWidth || 1, ph = pop.offsetHeight; let top = (r.bottom - z.top) / sc + 8; if (top + ph > 1040) top = Math.max(100, (r.top - z.top) / sc - ph - 8);
  pop.style.left = Math.round((r.right - z.left) / sc - pop.offsetWidth) + 'px'; pop.style.top = Math.round(top) + 'px';
}
/* Find players as the name is typed. The server has no search route yet (GET /friends/find answers 404 until it does), so until then the exact
   username is looked up the way a profile is. One read per pause in typing, never per key. */
let qT = 0, qN = 0, findOff = false;
function search() {
  clearTimeout(qT); const q = FR.q.trim(), n = ++qN; if (TEST) { FR.res = q ? { rows: (TEST.find || []).filter(p => p.name.toLowerCase().startsWith(q.toLowerCase())) } : null; return; }
  if (q.length < 3) return;
  qT = setTimeout(async () => { let j = findOff ? null : await call('/friends/find?q=' + encodeURIComponent(q)); if (n !== qN) return;
    if (j && j.status === 404) findOff = true;
    if (j && j.status === 200 && Array.isArray(j.players)) FR.res = { rows: j.players };
    else { j = G.player && G.player.get ? await G.player.get(q) : null; if (n !== qN) return;
      FR.res = j && j.status === 200 ? j.rel === 'self' ? { err: "That's you." } : { rows: [{ id: j.id, name: j.username, level: j.level, pfp: j.pfp, fdr: j.fdr }] } : j && j.status === 404 ? { rows: [] } : { err: "Can't reach the server right now." }; }
    found_(); }, 450);
}
function back() {
  if (FR.block) { FR.block = null; return paint(); } if (FR.menu || FR.sheet) { FR.menu = FR.sheet = null; return paint(); }
  self.lrBack(API.backTo || 'title');
}
function goTab(t) { if (t === 'add' && FR.tab !== 'add') { FR.q = ''; FR.res = null; FR.focusQ = !G.MOBILE; } if (t !== FR.tab) FR.note = null; FR.tab = t; FR.menu = FR.block = FR.sheet = null; paint(); }
async function act(a, id, el) {
  const D = FR.data, P = (id && friendOf(id)) || (['profile', 'pcard'].includes(a) ? selP() : null), S = G.S; S && S.play && S.play('click');
  if (a === 'back') return back();
  if (a === 'add') return goTab('add');
  if (a === 'retry') { FR.data = null; FR.err = ''; return load(); }
  if (a === 'sheetx') { FR.sheet = null; return paint(); }
  if (a === 'signin' || a === 'signup') return a === 'signin' ? G.signIn && G.signIn() : G.signUp && G.signUp();
  if (a === 'clear') { FR.q = ''; FR.res = null; qN++; FR.focusQ = 1; return paint(); }
  if (a === 'notex') { FR.note = null; return paint(); }
  if (a === 'copy') { try { await navigator.clipboard.writeText(myName()); G.toast('Username copied.'); } catch (e) { G.toast('Your username is ' + myName()); } return; }
  if (a === 'trade') {FR.menu=FR.sheet=null;paint();return tradeOpen(id)}
  if (a === 'binders') { FR.menu = FR.sheet = null; paint(); return seeBinders(P); }
  if (a === 'more') { FR.menu = FR.menu === id ? null : id; return paint(); }
  if (a === 'menux') { FR.menu = null; return paint(); }
  if (a === 'blockask') { FR.block = id; FR.menu = FR.sheet = null; return paint(); }
  if (a === 'blockno') { FR.block = null; return paint(); }
  if (a === 'pcard') { FR.menu = FR.sheet = null; paint(); if (G.player && P) return G.player.open(P.name, { view: 'card' }); return; }   // straight to a friend's player card (Zack, 2026-12-10)
  if (a === 'profile') { FR.menu = FR.sheet = null; paint(); if (G.player && P) return G.player.open(P.name); return G.toast("Other players' profiles are coming soon."); }
  if (a === 'watch') { if (P && G.watch) G.watch(P, watchOf(P)); return; }
  if (a === 'invite') { if (!P) return; const s = stOf(P), rec = D.recent.some(r => r.id === id) && !D.friends.some(f => f.id === id);
    if (!rec && s !== 'on') return G.toast(s === 'duel' ? `${P.name} is in a duel. Invite them after it.` : `${P.name} is offline.`);
    FR.menu = FR.sheet = null; paint(); return inviteTap(P); }
  if (FR.busy.has(a + id)) return; FR.busy.add(a + id);
  try {
    if (TEST) return testAct(a, id, el);
    if (a === 'request' || a === 'addid') {
      const name = a === 'addid' ? P && P.name : el.dataset.name, j = await call('/friends/request', { name });
      if (!j) return G.toast("Can't reach the server right now.");
      if (j.status !== 200) { if (a === 'request') { FR.res = { err: j.error || "Couldn't send that request." }; return paint(); } return G.toast(j.error || "Couldn't send that request."); }
      const p = (FR.res && FR.res.rows && FR.res.rows.find(x => x.name === name)) || P || { name };
      if (a === 'request') { FR.note = j.accepted ? { p: j.friend || p, t: `You and ${name} are friends now`, d: 'They had already asked you.' } : { p, t: `Request sent to ${name}`, d: "You'll see them here once they accept." }; FR.res = null; FR.q = ''; FR.sheet = null; }
      else G.toast(j.accepted ? `You and ${name} are friends now.` : `Request sent to ${name}.`);
      return load();
    }
    const path = { accept: 'respond', decline: 'respond', cancel: 'cancel', remove: 'remove', block: 'block' }[a]; if (!path) return;
    if (a === 'remove') { FR.menu = FR.sheet = null; paint(); if (!(await G.ask(`Remove ${P ? P.name : 'this player'} from your friends?`, 'Remove'))) return; }
    const j = await call('/friends/' + path, a === 'accept' || a === 'decline' ? { id, accept: a === 'accept' } : { id });
    if (a === 'block') FR.block = null; FR.sheet = null;
    if (!j || j.status !== 200) { G.toast((j && j.error) || "Can't reach the server right now."); return paint(); }
    if (a === 'accept' && P) G.toast(`You and ${P.name} are friends now.`);
    if (a === 'block' && P) G.toast(`${P.name} is blocked.`);
    return load();
  } finally { FR.busy.delete(a + id); }
}
// testing only: the fixed lists answer like the server would
function testAct(a, id, el) {
  const D = FR.data, out = (L, x) => { const i = L.findIndex(p => p.id === x); return i >= 0 ? L.splice(i, 1)[0] : null; };
  if (a === 'request') { const name = el.dataset.name, p = (TEST.find || []).find(x => x.name === name) || { name, id: 't' + name }; D.outgoing.unshift({ ...p, at: Date.now() }); FR.note = { p, t: `Request sent to ${name}`, d: "You'll see them here once they accept." }; }
  if (a === 'addid') { const p = D.recent.find(x => x.id === id); if (p) { p.sent = true; D.outgoing.unshift({ ...p, at: Date.now() }); } }
  if (a === 'accept') { const p = out(D.incoming, id); if (p) D.friends.push(p); const r = D.recent.find(x => x.id === id); if (r) r.friend = true; }
  if (a === 'decline') out(D.incoming, id); if (a === 'cancel') out(D.outgoing, id); if (a === 'remove') { FR.menu = null; out(D.friends, id); }
  if (a === 'block') { FR.block = null; const p = out(D.friends, id); if (p) D.blocked.unshift(p); }
  paint(); badge();
}

/* ---------- the room invite pop-up (any screen but a duel; a duel holds it until the duel ends) ---------- */
let INV = null, invHeld = null;
const invRules = m => { const r = m.rules; if (!r) return ''; const L = Array.isArray(r) ? r : [r.format, r.lp && r.lp + ' LP', r.match, r.clock].filter(Boolean); return L.length ? `<div class="lbl" style="margin-bottom:6px">Room rules</div><div class="rl" style="margin-bottom:12px;flex-wrap:nowrap">${L.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''; };
const inviteBody = (m, big) => `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${frame(m.from, big ? 60 : 54)}<div style="min-width:0"><div class="cap">Room invite · just now</div><div style="font-size:${big ? 23 : 21}px;font-weight:700;line-height:1.2">${nmH(m.from)} invited you to a room</div></div></div>
  ${invRules(m)}<div class="mute" style="font-size:13.5px;margin-bottom:14px">You pick your deck in the room. ${esc(m.from.name)} is waiting there now.</div>
  <div style="display:flex;gap:12px"><button type="button" class="k d" data-a="invno" style="flex:1;height:52px">Not now</button><button type="button" class="k o" data-a="invyes" style="flex:2;height:52px;font-size:17px">${lu('login')}Join room</button></div>`;
function inviteShow(m) {
  if (!m || !m.from || !m.code) return;
  if (G.cur && (G.cur() === 'duel' || G.cur() === 'load')) { invHeld = m; return; }   // never over a duel
  inviteClose(); INV = m; const M = G.MOBILE, el = document.createElement('div'); el.id = 'frInv'; el.className = 'frx frinv' + (M ? ' frm' : '');
  el.innerHTML = pfx(M ? `<div class="dim" data-a="invno" style="z-index:8"></div><div class="sheet" style="z-index:9"><div class="grab"></div><div style="padding:12px 16px max(30px, calc(var(--sab,0px) + 10px))">${inviteBody(m)}</div></div>`
    : `<div class="wz"><div class="wdim" data-a="invno"></div><div style="position:absolute;left:0;right:0;top:150px;display:flex;justify-content:center;z-index:7;pointer-events:none"><div class="pn" style="width:520px;pointer-events:auto"><div class="pb" style="padding:20px 24px 22px">${inviteBody(m, 1)}</div></div></div></div>`);
  el.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const yes = b.dataset.a === 'invyes', inv = INV; inviteClose(); G.S && G.S.play && G.S.play('click');
    if (yes && inv) { if (API.joinRoom) API.joinRoom(inv.code, inv); else G.toast('Rooms open with this update. Room code: ' + inv.code); } };
  G.stage.appendChild(el); G.S && G.S.play && G.S.play('nav');
  if (M && G.sheetSwipe) { const sh = el.querySelector('.f-sheet'); if (sh) G.sheetSwipe(sh, inviteClose); }
}
function inviteClose() { INV = null; const e = document.querySelector('#frInv'); if (e) e.remove(); }
function inviteGone(m) { if (invHeld && invHeld.code === m.code) invHeld = null; if (INV && (!m.code || INV.code === m.code)) { inviteClose(); G.toast('That invite was taken back.'); } }

/* ---------- pieces for the Online home (duel-simulator places them): the phone row and the computer card ---------- */
const onlineN = () => (FR.data ? FR.data.friends.filter(f => stOf(f) !== 'off').length : Object.values(FR.st).filter(s => s && s !== 'off').length);
let homeAsk = 0;
export function homeList() {
  const D = FR.data, show = D ? onF().slice(0, G.MOBILE ? 4 : 8) : [], n = onlineN(), r = nReq(), wait = !D && n > 0 && signedIn();
  // someone is on, but their names were only loaded by the Friends page: the count said 1 over an empty list (found 2026-12-23). Asked once, then at most every 30 s
  if (wait && !TEST && Date.now() - homeAsk > 30000) { homeAsk = Date.now(); needFriends().then(() => { if (FR.data) homePaint(); }); }
  return `<div class="frpiece" data-frhome="list">${pz(`<div class="cpr">${cap('Friends online', n)}<button type="button" class="lk" data-a="open">${r ? `${r} request${r === 1 ? '' : 's'}` : 'See all'}</button></div>${show.map(f => `<div class="rw">${pic(f, 44)}<div class="wh"><b>${nmH(f)}</b>${stS(f)}</div>${live(f)}</div>`).join('') || (G.MOBILE ? `<p class="say">${signedIn() ? (wait ? 'Loading your friends…' : 'No friends online right now.') : 'Sign in to add friends.'}</p>` : `<div class="zero"><p>${signedIn() ? (wait ? 'Loading your friends…' : 'No friends online right now.') : 'Sign in to add friends.'}</p>${signedIn() && !wait ? `<button type="button" class="b" data-a="add">${ic('add')}Add a friend</button>` : ''}</div>`)}`)}</div>`;
}

/* ---------- the header's Friends key and its quick panel (Zack, 2026-12-10: "needs to be an easy way to add friends and see online status
   on them - also needs to be a button on the header where they can see how many friends they have active"; "online mockups approved, lets get
   friends tab right next to profile tab on web"; option B of play/mockups/friends-header). The key shows friends online (green) and requests
   (orange); it opens a panel: who's online with Invite, add a friend by username, See all friends, Create room. An Invite with no room open
   makes the room first. ---------- */
export function keyHtml() {
  if (!signedIn()) return ''; const n = onlineN(), r = nReq();
  return `<div class="k frk" data-frk title="Friends">${lu('users', '')}<span class="frkl">Friends</span><span class="frcnt"><i></i><b>${n}</b></span><span class="frrq"${r ? '' : ' hidden'}>${r}</span></div>`;
}
function frKeys() { if (signedIn() && !document.querySelector('[data-frk]')) { const c = document.createComment('frk'); document.body.appendChild(c); c.remove(); }   // a DOM change redraws the skin header, which then draws the key
  const n = onlineN(), r = nReq(); for (const k of document.querySelectorAll('[data-frk]')) { const b = k.querySelector('.frcnt b'), q = k.querySelector('.frrq'); if (b) b.textContent = n; if (q) { q.textContent = r || ''; q.hidden = !r; } } self.lrBarSync?.(); }
let QK = null;
function quickH() {
  const D = FR.data, M = G.MOBILE, on = onF().slice(0, 5), n = onlineN(), inc = D ? [...D.incoming].sort((a, b) => (+new Date(b.at) || 0) - (+new Date(a.at) || 0)) : [], q = inc[0];
  const k = (cls, a, id, inner, label) => `<button type="button" class="b ${cls}" data-q="${a}" data-id="${esc(id || '')}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
  const r = (p, sub, right) => `<div class="rw" data-pn="${esc(p.name)}">${pic(p, 44)}<div class="wh"><b>${nmH(p)}</b>${sub}</div>${right}</div>`;
  const rows = (q ? r(q, '<span class="lv">Friend request</span>', k('i', 'no', q.id, ic('x'), 'Decline ' + q.name) + k(M ? 'o sq' : 'o', 'yes', q.id, ic('check') + (M ? '' : 'Accept'), M ? 'Accept ' + q.name : '')) : '') + (inc.length > 1 ? `<button type="button" class="moreq" data-q="req">${inc.length - 1} more request${inc.length > 2 ? 's' : ''}${ic('chev', 16)}</button>` : '')
    + on.map(f => r(f, stS(f), stOf(f) === 'on' ? (trading ? k(M ? 'i' : '', 'trade', f.id, M ? ic('swap') : 'Trade', M ? 'Trade with ' + f.name : '') : '') + k('', 'inv', f.id, ic('send') + 'Invite') : watchOf(f) ? k('o', 'watch', f.id, ic('eye') + 'Watch') : '')).join('');
  return `<div class="pz frq${M ? ' pzm' : ''}" id="frQuick">${M ? '<div class="frqbg" data-q="x"></div>' : ''}${pz(`<div class="pane qk"><div class="hd"><span>Friends</span>${D && n ? `<span class="fst on"><i></i>${n} online</span>` : ''}</div>
    <div class="ql">${rows}${on.length ? '' : `<p class="none">${!D ? 'Loading…' : D.friends.length ? 'No friends online right now.' : 'No friends yet. Add one below.'}</p>`}</div>
    <div class="bt"><div><label class="fd">${ic('search')}<input id="frqIn" type="text" placeholder="Add by username" aria-label="Add by username" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="20"><button type="button" class="b o s" data-q="add">Add</button></label><div class="qerr" id="frqErr" role="alert" hidden></div></div><div class="two"><button type="button" class="b g" data-q="all">See all friends</button><button type="button" class="b g" data-q="room">${ic('send')}Create room</button></div></div></div>`)}</div>`;
}
function quickPlace(el) { if (!QK || !QK.anchor) return; const p = el.querySelector('.pz-qk'), r = QK.anchor.getBoundingClientRect(), st = document.querySelector('#stage'), sr = st.getBoundingClientRect(), k = sr.width / st.offsetWidth || 1;
  if (G.MOBILE) {
    if (r.width && r.height) {
      p.style.setProperty('--fr-top', Math.max(0, (r.bottom - sr.top) / k + 10) + 'px');
      p.style.right = Math.max(12, (sr.right - r.right) / k) + 'px';
    }
    return;
  }
  const w = 460, x = Math.min((r.right - sr.left) / k - w, st.offsetWidth - w - 16); p.style.cssText = `position:absolute;width:${w}px;left:${Math.max(16, x)}px;top:${(r.bottom - sr.top) / k + 14}px`; }
function quickPaint() {   // updates the open panel's contents in place: replacing the whole panel replayed its open animation on every list update, which flickered (Zack, 2026-12-10)
  const el = document.querySelector('#frQuick'); if (!el || !QK) return; const t = document.createElement('div'); t.innerHTML = quickH();
  for (const q of ['.pz-hd', '.pz-ql']) { const a = el.querySelector(q), b = t.querySelector(q); if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; }
}
export function quickClose() {
  const current = QK;
  QK = null;
  current?.leave();
}
export function quickOpen(anchor) {
  if (QK) return quickClose(); if (!signedIn() || onScreen()) return API.open();   // signed out: the Friends screen, which has Sign in on it
  G.S && G.S.play && G.S.play('click');
  document.getElementById('frQuick')?.remove();
  QK = { anchor }; const t = document.createElement('div'); t.innerHTML = quickH(); const el = t.firstElementChild, st = document.querySelector('#stage') || document.body; st.appendChild(el); quickPlace(el);
  const current = QK;
  current.leave = self.lrHomePanel(el.querySelector('.pz-qk'), el.querySelector('.frqbg'), () => {
    if (QK === current) QK = null;
    el.remove();
  });
  load();
}
async function quickAct(a, b) {
  const S = G.S; S && S.play && S.play('click');
  if (a === 'x') return quickClose();
  if (a === 'all' || a === 'req') { quickClose(); return API.open(a === 'req' ? 'requests' : 'friends'); }
  if (a === 'yes' || a === 'no') { b.disabled = true; try { await act(a === 'yes' ? 'accept' : 'decline', b.dataset.id, b); } finally { b.disabled = false; } return; }
  if (a === 'room') { quickClose(); if (G.online && G.online.createRoom) return G.online.createRoom(); return G.online && G.online.show && G.online.show('home'); }
  if (a === 'watch') { const p = friendOf(b.dataset.id); quickClose(); if (p && G.watch) G.watch(p, watchOf(p)); return; }
  if(a==='trade')return tradeOpen(b.dataset.id);
  if (a === 'inv') { const p = friendOf(b.dataset.id); if (!p) return; if (stOf(p) !== 'on') return G.toast(stOf(p) === 'duel' ? `${p.name} is in a duel. Invite them after it.` : `${p.name} is offline.`);
    quickClose(); let code = API.roomCode ? await API.roomCode(p) : null;
    if (!code && G.online && G.online.createRoom) code = await G.online.createRoom();   // no room open: make one, then invite
    if (!code) return; if (!sendInvite(p.id, code)) return G.toast("Can't reach the server right now. Try again in a moment."); return G.toast(`Invite sent to ${p.name}.`); }
  if (a === 'add') { const i = document.querySelector('#frqIn'), e = document.querySelector('#frqErr'), name = i ? i.value.trim() : '';
    const err = t => { if (e) { e.textContent = t; e.hidden = !t; } };
    if (!name) return err('Type their username.'); if (FR.busy.has('qadd')) return; FR.busy.add('qadd'); b.disabled = true;
    try { if (TEST) { G.toast(`Request sent to ${name}.`); i.value = ''; return err(''); }
      const j = await call('/friends/request', { name }); if (!j) return err("Can't reach the server right now.");
      if (j.status !== 200) return err(j.error || "Couldn't send that request.");
      i.value = ''; err(''); G.toast(j.accepted ? `You and ${name} are friends now.` : `Request sent to ${name}.`); load();
    } finally { FR.busy.delete('qadd'); b.disabled = false; } }
}
function homePaint() { dispatchEvent(new Event('lr:friends')); frKeys(); quickPaint();  for (const el of document.querySelectorAll('[data-frhome]')) { const t = document.createElement('div'); t.innerHTML = homeList(); el.replaceWith(t.firstElementChild); } }
// requests waiting: a number on anything marked data-frbadge (the Online home's Friends entry draws its own)
function badge() { const n = nReq(); for (const el of document.querySelectorAll('[data-frbadge]')) { el.textContent = n || ''; el.hidden = !n; } homePaint(); }

/* ---------- Settings > Blocked players (not in the mock-up; spec: the existing Settings look, with Unblock) ---------- */
export async function blockedOpen() {
  if (!signedIn()) return G.toast('Sign in to see players you blocked.');
  const M = G.MOBILE, dl = document.createElement('div'); dl.id = 'frBlocked'; dl.className = 'pn dlg pmenu frblk' + (M ? ' msheet' : '');
  const close = () => { dl.remove(); removeEventListener('keydown', onKey, true); }, onKey = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
  const draw = (L, msg) => { dl.innerHTML = `<h3>Blocked players</h3><p class="frblk-d">Blocked players can't send you friend requests or room invites. They aren't told.</p><div class="frblk-list">${msg ? `<p class="frblk-e">${esc(msg)}</p>` : L.length ? L.map(p => `<div class="frblk-row"><span class="frblk-n">${esc(p.name)}</span><button type="button" class="gb" data-un="${esc(p.id)}">Unblock</button></div>`).join('') : '<p class="frblk-e">You haven\'t blocked anyone.</p>'}</div><div class="frblk-f"><button type="button" class="gb" data-x="1">Close</button></div>`; };
  draw([], 'Loading...'); G.stage.appendChild(dl); addEventListener('keydown', onKey, true); if (M && G.phoneSheet) G.phoneSheet(dl, close);
  let L = TEST ? (FR.data || { blocked: TEST.data.blocked || [] }).blocked : null;
  if (!L) { const j = await call('/friends'); if (!dl.isConnected) return; if (!j || j.status !== 200) { draw([], "Couldn't load the list. Check your connection."); if (M && G.phoneSheet) G.phoneSheet(dl, close); return; } FR.data = { ...EMPTY(), ...j }; L = FR.data.blocked; }
  const re = msg => { draw(L, msg); if (M && G.phoneSheet) G.phoneSheet(dl, close); }; re();
  dl.onclick = async e => { if (e.target.closest('[data-x]')) return close(); const b = e.target.closest('[data-un]'); if (!b || b.disabled) return; b.disabled = true; G.S && G.S.play && G.S.play('click');
    const id = b.dataset.un, p = L.find(x => x.id === id), j = TEST ? { status: 200 } : await call('/friends/unblock', { id });
    if (!j || j.status !== 200) { b.disabled = false; return G.toast((j && j.error) || "Can't reach the server right now."); }
    L.splice(L.indexOf(p), 1); G.toast(`${p ? p.name : 'Player'} is unblocked.`); re(); };
}

/* What the room code and the Online home use. roomCode(player) -> the code to invite them with (or null), joinRoom(code, invite),
   viewProfile(player) and backTo ('online' once that screen exists) are set by whoever owns them. */
async function requestRecent(name,active) {
  const me=myName();
  if(!signedIn()||!me||name.toLowerCase()===me.toLowerCase())return;
  const data=TEST?TEST.data:await call('/friends');
  if(!active()||myName()!==me)return;
  if(!data||(!TEST&&data.status!==200)){G.toast('Could not load recent opponents.');return}
  const same=p=>p?.name?.toLowerCase()===name.toLowerCase();
  if(data.friends?.some(same))return 'Friends';
  if(data.outgoing?.some(same))return 'Request sent';
  const opponent=data.recent?.find(same);
  if(!opponent||data.blocked?.some(same)){G.toast('This player is unavailable in Recent players.');return}
  if(data.incoming?.some(same)){G.toast('They already sent you a request. Review it in Friends.');return 'Request received'}
  if(TEST)return 'Request sent';
  const reply=await call('/friends/request',{name:opponent.name});
  if(reply?.status!==200){G.toast(reply?.error||'Could not send the request.');return}
  load();
  return reply.accepted?'Friends':'Request sent';
}
async function tradePractice(){
  if(!trading||G.cur()==='duel'||G.cur()==='trade')return;
  const [{createRoom},{launch}]=await Promise.all([import('./trade-room.js?v=1277&b=1798868486'),import('../mockups/trade-rooms/practice.js?v=1277&b=1798868486')]);
  if(!['duel','trade'].includes(G.cur()))launch(options=>createRoom({...options,G}));
}
(self.lrTabs = self.lrTabs || {}).friends = { get: () => FR.tab, set: x => { FR.tab = x; }, first: () => 'friends' };
export const API = { chat: id => CH?.open(id), duelChat: () => CH && CH.able() ? { n: CH.count(), shown: CH.shown(), open: () => CH.open(), close: () => CH.close(), repaint: () => setTimeout(CH.sync, 0) } : null, counts: () => signedIn() ? { n: onlineN(), r: nReq(), c: CH ? CH.count() : 0, co: !!CH && CH.shown() } : { n: 0, r: 0, c: 0 }, tradePractice:local?tradePractice:null, tradeOpen: trading?tradeOpen:null, requestRecent, open: tab => { FR.tab = tab || 'friends'; G.show('friends'); }, sendInvite, cancelInvite, askWatch: id => wsSend({ t: 'wask', to: id }) || (connect(), false) /* not connected: connect now, js/watch.js asks again */, people: async () => { await needFriends(); return FR.data; }, homeList, blockedOpen, keyHtml, quickOpen, quickClose, status: id => stOf({ id }), restatus: () => { if (ws) wsSend(stMsg()); }, requests: nReq,
  roomCode: null, joinRoom: null, viewProfile: null, backTo: 'title', invitePlayer: p => inviteTap(p), reload: () => { if (signedIn()) load(); },   // js/player.js
  test: t => { TEST = t; FR.data = null; FR.st = {}; FR.w = (t && t.w) || {}; FR.cw = (t && t.cw) || {}; FR.f = (t && t.f) || {}; FR.menu = FR.block = FR.sheet = FR.det = null; FR.sel = {}; FR.note = null; FR.res = null; FR.q = ''; if (t && t.ui) Object.assign(FR, t.ui); CH?.reset(); if (t) load(); if (t && t.chats) CH?.on({ t: 'chats', list: t.chats }); }, invite: m => inviteShow(m), state: FR };

export function initFriends(g) {
  G = g; G.friends = API; self.lrFriends = API;   // the skin's header draws the Friends key from it (keyHtml)
  CH = friendChat({ G, FR, send: wsSend, signed: signedIn, pic: (p, s) => pz(pic(p, s)), name: nmH, stOf, statS: p => { const s = stOf(p); return s === 'on' ? 'Online' : s === 'duel' ? duelS(p) : esc(seenS(p)); }, need: () => signedIn() && !TEST && FR.err ? load() : needFriends(), open: t => API.open(t), test: () => TEST });
  CH.duelWith(() => G.online && G.online.duelChat ? G.online.duelChat() : null);
  const h = host();
  if (h) { h.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { G.S && G.S.play && G.S.play('click'); return goTab(t.dataset.tab); }
      const b = e.target.closest('[data-a]'); if (b) { if (b.getAttribute('aria-disabled') === 'true' && b.dataset.a !== 'invite') return; return act(b.dataset.a, b.dataset.id, b); }
      const r = e.target.closest('[data-sel]'); if (r) { G.S && G.S.play && G.S.play('click'); FR.sel[FR.tab] = r.dataset.sel; if (G.MOBILE) FR.sheet = r.dataset.sel; paint(); } });
    h.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-sel]')) { e.preventDefault(); e.target.click(); } }); }
  // the header's Friends key and its quick panel (an outside press closes the panel)
  document.addEventListener('click', e => { if (e.target.closest?.('[data-fchat]')) { e.stopPropagation(); quickClose(); G.S?.play?.('click'); return CH.toggle(); }
    const k = e.target.closest && e.target.closest('[data-frk]'); if (k) { e.stopPropagation(); return quickOpen(k); }
    if (!QK) return; const b = e.target.closest('#frQuick [data-q]'); if (b) { if (b.getAttribute('aria-disabled') === 'true' && b.dataset.q !== 'inv') return; return quickAct(b.dataset.q, b); }
    if (!e.target.closest('#frQuick .pz-qk')) quickClose(); }, true);
  document.addEventListener('keydown', e => { if (QK && e.key === 'Enter' && e.target.id === 'frqIn') { e.preventDefault(); const b = document.querySelector('#frQuick [data-q="add"]'); if (b) quickAct('add', b); } });
  addEventListener('lr:show', () => quickClose());
  document.addEventListener('click', e => { const b = e.target.closest('.frpiece [data-a]'); if (!b) return; if (b.dataset.a === 'open' || b.dataset.a === 'add') return API.open(b.dataset.a === 'add' ? 'add' : undefined); if (b.dataset.a === 'watch') { const p = friendOf(b.dataset.id); if (p && G.watch) G.watch(p, watchOf(p)); return; } if (b.dataset.a === 'invite') { const p = friendOf(b.dataset.id); if (p && stOf(p) === 'on') inviteTap(p); } });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (QK) { e.stopImmediatePropagation(); e.preventDefault(); return quickClose(); } if (INV) { e.stopImmediatePropagation(); e.preventDefault(); return inviteClose(); }
    if (onScreen() && (FR.block || FR.menu || FR.sheet) && !document.querySelector('.dlg, .cfdlg')) { e.stopImmediatePropagation(); e.preventDefault(); back(); } }, true);
  addEventListener('lr:show', e => {
    if (e.detail === 'friends') { FR.menu = FR.block = FR.sheet = FR.det = null; FR.sel = {}; FR.note = null; paint(); load(); }
    if (ws) wsSend(stMsg());
    if (invHeld && e.detail !== 'duel' && e.detail !== 'load') { const m = invHeld; invHeld = null; setTimeout(() => inviteShow(m), 600); } });
  // the socket follows the sign-in: on when signed in, off (and the lists dropped) when signed out
  const sync = () => { if (TEST) return; const on = !!(G.signedIn && G.signedIn()) && API.live !== false; if (on) { wsWant = true; connect(); } else if (wsWant || ws) { disconnect(); if (onScreen()) paint(); } };
  addEventListener('lr:acct', sync); setTimeout(sync, 2500);
  if (/[?&]friends\b/.test(location.search)) setTimeout(() => API.open(), 1800);   // testing: open the screen straight away (it has no menu entry until the Online home is in)
  addEventListener('online', () => { if (wsWant && !ws) { wsTry = 0; connect(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wsWant && !ws) { wsTry = 0; connect(); } });
}
