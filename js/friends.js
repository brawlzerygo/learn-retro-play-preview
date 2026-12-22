/* Friends (1.93; Zack approved the mock-ups 2026-12-09, "approve, build dttp": play/mockups/friends/index.html, spec section 5 of the online
   rooms and friends build spec). The markup mirrors the mock-up's index.html; pfx() gives every class the f- prefix css/friends.css uses.
   Server: the accounts Worker's /friends routes and the /presence socket (play/server/accounts-worker.js, "friends").
   Light on the server (repo rule): GET /friends only when the Friends screen opens or the hub says the lists changed; never on a timer. */
import { GI } from './xpicons.js?v=904&b=1797980528';
import { xpRank } from './xp.js?v=904&b=1797980528';

let G = null;
const trading=!!self.LR_198,local=trading;   // 1.98's switch: js/topbar.js
let trades;
function tradeUI(){
  // An invited player may never have opened Friends: fetch the list first (names, pictures), but don't hold the invite for it.
  return trades??=Promise.all([import('./trade-room.js?v=904&b=1797980528'),Promise.race([needFriends(),new Promise(ok=>setTimeout(ok,1500))])]).then(([{createRoom}])=>createRoom({
    G,send:wsSend,signed:signedIn,report:G.reportTrade,refresh:()=>window.lrCards.tradeInventory(),
    face:id=>{const p=FR.data?.friends.find(f=>f.id===id);return p?.pfp&&G.pfp?G.pfp.style(p.pfp):''},
    pic:id=>FR.data?.friends.find(f=>f.id===id)?.pfp||null,
    friends:()=>{needFriends();return (FR.data?.friends||[]).map(p=>({id:p.id,name:p.name,level:p.level,pfp:p.pfp,s:stOf(p),e:{r1:'#d9cbb4',r2:'#5fc4b8',r3:'#b28ae8',r4:'#ffcf3f'}[(RANKV[xpRank(p.level||1)]||['r1'])[0]]}))}
  }));
}
const needFriends=async()=>{if(!TEST&&signedIn()&&!FR.data&&!FR.loading)await load()};
const tradePeople=()=>trades?.then(t=>t.people());   // the trade screen's list follows who is online
async function tradeOpen(id){
  quickClose();FR.menu=null;
  if(signedIn()&&(!FR.data||FR.err))await load();   // try again after a failed load
  return (await tradeUI()).open(id);
}
const FR = { cw: {}, tab: 'friends', view: 'list', data: null, st: {}, w: {}, menu: null, block: null, q: '', res: null, note: null, busy: new Set(), loading: false, err: '' };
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
  try { const r = await fetch(A.API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return null; }
}
const signedIn = () => !!(TEST || (G && G.signedIn && G.signedIn()));
const myName = () => TEST ? TEST.me || 'brawlzer' : (G.userName && G.userName()) || '';
const EMPTY = () => ({ friends: [], incoming: [], outgoing: [], blocked: [], recent: [], cap: 200 });
let loadN = 0;
async function load() {
  if (TEST) { FR.data = { ...EMPTY(), ...TEST.data }; FR.st = TEST.st || {}; return paint(); }
  if (!signedIn()) { FR.data = null; return paint(); }
  const n = ++loadN; FR.loading = !FR.data; paint();
  const j = await call('/friends'); if (n !== loadN) return;
  FR.loading = false; if (j && j.status === 200) { FR.data = { ...EMPTY(), ...j }; FR.err = ''; } else { FR.data = FR.data || EMPTY(); FR.err = "Couldn't load your friends. Check your connection."; }
  paint(); badge(); tradePeople();
}

/* ---------- live status and invites: one socket per signed-in game ---------- */
let ws = null, wsTry = 0, wsT = 0, pingT = 0, wsWant = false;
const myStatus = () => (G.cur && G.cur() === 'duel' ? 'duel' : 'online');
const stMsg = () => { const s = myStatus(), w = self.LR_198 && s === 'duel' && G.watchPass ? G.watchPass() : null; return { t: 'st', s, ...(w ? { w } : {}), ...(s === 'duel' && G.watchAsk && G.watchAsk() ? { cw: 1 } : {}) }; };   // w: the way in to watch this duel, for friends only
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
function disconnect() { trades?.then(t=>t.close()); wsWant = false; clearTimeout(wsT); clearInterval(pingT); const s = ws; ws = null; if (s) try { s.close(); } catch (e) {} FR.st = {}; FR.data = null; }
function onHub(m) {
  if(trading&&m.t==='trade'){
    if(m.empty&&!trades)return;
    return tradeUI().then(t=>t.receive(m));
  }
  if(trading&&m.t==='hello'&&myStatus()==='online')wsSend({t:'trade',op:'resume'});
  if (m.t === 'hello') { FR.st = m.st || {}; FR.w = m.w || {}; FR.cw = m.cw || {}; if (onScreen()) paint(); homePaint(); tradePeople(); }
  else if (m.t === 'st') { FR.st[m.id] = m.s; FR.w[m.id] = m.w || null; FR.cw[m.id] = m.cw || 0; if (m.w && G.watchGot) G.watchGot(m.id, m.w); if (onScreen()) paint(); homePaint(); tradePeople(); }
  else if (m.t === 'wask') { if (G.watchAsked) G.watchAsked(); }   // a friend wants to watch this computer duel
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
const RANKV = { 'Player 1': ['r1', 'p1'], 'Player 2': ['r2', 'p2'], 'Bonus Round': ['r3', 'bonus'], 'High Score': ['r4', 'high'], 'Boss Level': ['r4', 'boss'], 'Hall of Fame': ['r4', 'hof'] };
function frame(p, s, noChip) {
  const v = p.r ? [p.r, p.ic] : (RANKV[xpRank(p.level || 1)] || RANKV['Player 1']), st = p.pfp && G.pfp ? G.pfp.style(p.pfp) : '';
  return `<div class="fr ${v[0]}" style="--s:${s}px"><div class="ring"><i${st ? ` style="${st};background-size:cover;background-position:center 25%"` : ''}></i></div>${noChip || !v[1] ? '' : `<div class="chip">${ico(v[1])}</div>`}</div>`;
}
// a player's title: the game's own title line when it has one (G.titleOf, js/ranks.js), nothing while the server doesn't send titles yet
const titleH = (p, big) => p.tname ? `<div class="tn ${p.tc || ''}" style="${big ? 'font-size:13.5px' : ''}">${esc(p.tname)}</div>` : (p.title && G.titleOf ? `<div class="tn tx" style="${big ? 'font-size:13.5px' : ''}">${G.titleOf(p.title, big ? 13.5 : 12.5) || ''}</div>` : '');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayS = t => { const d = new Date(t); if (isNaN(d)) return ''; const n = new Date(); return d.toDateString() === n.toDateString() ? 'today' : MON[d.getMonth()] + ' ' + d.getDate(); };
function seenS(p) {
  if (p.sl) return p.sl; const t = p.seen ? Date.parse(p.seen) : NaN; if (isNaN(t)) return 'Offline';
  const m = Math.max(0, (Date.now() - t) / 60000); if (m < 60) return `Last seen ${Math.max(1, Math.round(m))}m ago`; if (m < 1440) return `Last seen ${Math.round(m / 60)}h ago`; return 'Last seen ' + dayS(t);
}
const stOf = p => { const s = p.s || FR.st[p.id]; return s === 'duel' ? 'duel' : s === 'online' || s === 'on' ? 'on' : 'off'; };
const stat = p => { const s = stOf(p); return `<div class="stt ${s}"><span class="dot ${s}"></span>${s === 'on' ? 'Online' : s === 'duel' ? 'In a duel' : esc(seenS(p))}</div>`; };
const who = (p, sub, big) => `<div style="flex:1;min-width:0"><div class="nm" style="${big ? 'font-size:18px' : ''}">${esc(p.name)}</div>${titleH(p, big)}${sub || ''}</div>`;
const whoW = p => `<div style="flex:1;min-width:0"><div class="nm" style="font-size:18px">${esc(p.name)}</div><div style="display:flex;align-items:center;gap:14px">${titleH(p, 1).replace('<div class="tn', '<span class="tn').replace(/<\/div>$/, '</span>')}${stat(p)}</div></div>`;
const key = (cls, a, id, inner, off) => `<button type="button" class="k ${cls}${off ? ' off' : ''}" data-a="${a}" data-id="${esc(id)}"${off ? ' aria-disabled="true"' : ''}>${inner}</button>`;
const watchOf = p => (self.LR_198 && stOf(p) === 'duel' && (FR.w[p.id] || (FR.cw[p.id] && { ask: p.id }))) || null;   // Watch takes Invite's place while a friend's duel can be watched (Invite stays in the ... menu)
const inviteKey = p => watchOf(p) ? key('o sm', 'watch', p.id, lu('eye') + 'Watch') : key('sm', 'invite', p.id, lu('send') + 'Invite', stOf(p) !== 'on');
const moreKey = p => key('ik' + (FR.menu === p.id ? ' o' : ''), 'more', p.id, lu('more'));
const fRow = (p, big) => `<div class="fl ${stOf(p) === 'off' ? 'off' : ''}" data-row="${esc(p.id)}" data-pn="${esc(p.name)}" ${big ? 'style="min-height:56px;padding:5px 0"' : ''}>${frame(p, 44)}${big ? whoW(p) : who(p, stat(p))}${inviteKey(p)}${moreKey(p)}</div>`;
const nReq = () => (FR.data ? FR.data.incoming.length : 0);
const tabs = () => `<div class="seg tabs">${[['friends', 'Friends', ''], ['requests', 'Requests', nReq() ? `<i class="bd">${nReq()}</i>` : ''], ['recent', 'Recent', '']].map(([k, n, b]) => `<span class="${k === FR.tab ? 'on' : ''}" data-tab="${k}" role="button" tabindex="0">${n}${b}</span>`).join('')}</div>`;
const addKey = big => `<button type="button" class="k o" data-a="add" style="height:48px;${big ? 'padding:0 20px' : 'width:100%'}">${lu('userplus')}Add friend</button>`;
const sec = (t, n, r = '') => `<div class="sh"><span class="cap">${t}${n !== '' ? ` · ${n}` : ''}</span>${r}</div>`;
const emptyP = (big, t, d) => `<div class="pn"><div class="pb" style="padding:${big ? '18px 20px' : '14px 14px'}"><div style="font-weight:700;font-size:${big ? 20 : 18}px;margin-bottom:4px">${t}</div><div class="mute">${d}</div></div></div>`;
function friendsPanel(big) {
  const D = FR.data; if (!D) return ''; if (FR.loading) return emptyP(big, 'Loading your friends', 'One moment.');
  if (!D.friends.length) return emptyP(big, 'No friends yet', FR.err || 'Add a friend by their username, or from a room you played.');
  const on = D.friends.filter(f => stOf(f) !== 'off'), off = D.friends.filter(f => stOf(f) === 'off');
  return `<div class="pn"><div class="pb" style="padding:${big ? '10px 20px 8px' : '8px 14px 6px'}">${on.length ? sec('Online', on.length) + on.map(f => fRow(f, big)).join('') : ''}
  ${on.length && off.length ? '<div style="height:8px"></div>' : ''}${off.length ? sec('Offline', off.length) + off.map(f => fRow(f, big)).join('') : ''}</div></div>`;
}
function reqPanels(big) {
  const D = FR.data; if (!D) return ''; if (!D.incoming.length && !D.outgoing.length) return emptyP(big, 'No requests', "Requests you get and send show up here.");
  const pad = `padding:${big ? '10px 20px 10px' : '8px 14px 8px'}`;
  return (D.incoming.length ? `<div class="pn"><div class="pb" style="${pad}">${sec('Asking to be your friend', D.incoming.length)}
  ${D.incoming.map(p => `<div class="fl" data-pn="${esc(p.name)}">${frame(p, big ? 50 : 44)}${who(p, `<div class="stt off">Sent ${dayS(p.at)}</div>`, big)}${key('d ik', 'decline', p.id, lu('x'))}${key('o sm', 'accept', p.id, lu('check') + 'Accept')}</div>`).join('')}</div></div>` : '')
  + (D.outgoing.length ? `<div class="pn"><div class="pb" style="${pad}">${sec('You sent', D.outgoing.length)}
  ${D.outgoing.map(p => `<div class="fl" data-pn="${esc(p.name)}">${frame(p, big ? 50 : 44)}${who(p, `<div class="stt off">Sent ${dayS(p.at)} · waiting</div>`, big)}${key('sm', 'cancel', p.id, 'Cancel')}</div>`).join('')}</div></div>` : '');
}
const asked = p => !!(FR.data && FR.data.incoming.some(x => x.id === p.id));
const relKey = (p, big) => p.friend ? `<span class="pill fr2">${lu('usercheck', '')}Friends</span>`
  : p.sent ? `<span class="pill sent">${lu('check', '')}${big ? 'Request sent' : 'Sent'}</span>`
  : asked(p) ? key('o sm', 'accept', p.id, lu('check') + 'Accept')
  : key('sm', 'addid', p.id, lu('userplus') + 'Add friend');
function recentPanel(big) {
  const D = FR.data; if (!D) return ''; if (!D.recent.length) return emptyP(big, 'No recent players', 'Players you finish a room duel with show up here for 30 days.');
  const resS = p => p.res ? ' · ' + esc(big ? p.res : p.res.replace('You w', 'W').replace('You l', 'L')) : '', whenS = p => { const s = p.when || dayS(p.at); return s.charAt(0).toUpperCase() + s.slice(1); };
  return `<div class="pn"><div class="pb" style="padding:${big ? '10px 20px 8px' : '8px 14px 8px'}">${sec('Played in rooms', '', `<span class="mono" style="font-size:11px;color:#7a6250">Last 30 days</span>`)}
  ${D.recent.map(p => big
    ? `<div class="fl" data-pn="${esc(p.name)}">${frame(p, 50)}${who(p, `<div class="stt off">${whenS(p)}${resS(p)}</div>`, 1)}<div style="display:grid;grid-template-columns:128px 190px;gap:12px;align-items:center;justify-items:stretch">${key('sm', 'invite', p.id, lu('send') + 'Invite')}${relKey(p, 1)}</div></div>`
    : `<div class="fl" data-pn="${esc(p.name)}">${frame(p, 44)}${who(p, `<div class="stt off">${whenS(p)}${resS(p)}</div>`)}<div style="display:grid;grid-template-columns:118px;gap:8px;justify-items:stretch">${key('sm', 'invite', p.id, lu('send') + 'Invite')}${relKey(p)}</div></div>`).join('')}</div></div>`;
}
const searchBox = () => `<label class="srch f">${lu('search', '')}<input class="in" id="frQ" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="20" placeholder="Type a username" value="${esc(FR.q)}" aria-label="Username"><button type="button" class="clr" data-a="clear" aria-label="Clear"${FR.q ? '' : ' hidden'}>${lu('x', '', 'width:15px;height:15px;stroke:#5a4636')}</button></label>`;
// a result's key: what you can do with that player now
const resKey = p => p.friend || (FR.data && FR.data.friends.some(f => f.id === p.id || f.name.toLowerCase() === p.name.toLowerCase())) ? `<span class="pill fr2">${lu('usercheck', '')}Friends</span>`
  : p.sent || (FR.data && FR.data.outgoing.some(f => f.id === p.id || f.name.toLowerCase() === p.name.toLowerCase())) ? `<span class="pill sent">${lu('check', '')}Request sent</span>`
  : `<button type="button" class="k o sm" data-a="request" data-name="${esc(p.name)}">${lu('userplus')}Send request</button>`;
function resultsH(big) {
  const R = FR.res; if (!FR.q.trim()) return '';
  if (R && R.err) return `<div class="mute" style="margin-top:10px;font-weight:700;color:#8a2a04">${esc(R.err)}</div>`;
  const rows = R && R.rows ? R.rows : [{ name: FR.q.trim(), bare: 1 }];   // no search on the server yet: the typed name itself, ready to send
  if (R && R.rows && !rows.length) return `<div class="mute" style="margin-top:10px">No player has that username.</div>`;
  return `<div class="sh" style="margin-top:10px"><span class="cap">${R && R.rows ? `Results · ${rows.length}` : 'Send a request to'}</span></div>${rows.map(p => `<div class="fl" data-pn="${esc(p.name)}">${frame(p, big ? 50 : 44, p.bare)}${who(p, '', big)}${resKey(p)}</div>`).join('')}`;
}
const addPanel = big => `<div class="pn"><div class="pb" style="padding:${big ? '14px 20px 10px' : '12px 14px 8px'}"><div class="cap" style="margin-bottom:8px">Find by username</div>${searchBox()}<div id="frRes">${resultsH(big)}</div></div></div>`;
const myNameP = big => `<div class="pn"><div class="pb" style="display:flex;align-items:center;gap:12px;padding:${big ? '12px 20px' : '10px 14px'}"><span class="gi">${lu('prof', '')}</span><div style="flex:1;min-width:0"><div class="cap">Your username</div><div class="mono" style="font-size:20px;font-weight:700;color:#f0500f;overflow:hidden;text-overflow:ellipsis">${esc(myName())}</div></div><button type="button" class="k sm" data-a="copy">${lu('copy')}Copy</button></div></div>`;
const sentNote = big => FR.note ? `<div class="ban" style="padding:${big ? '12px 18px 12px 22px' : '10px 12px 10px 18px'}">${frame(FR.note.p, 40, !FR.note.p.level && !FR.note.p.r)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">${esc(FR.note.t)}</div><div class="mute" style="font-size:13px">${esc(FR.note.d)}</div></div><button type="button" class="k ik" data-a="notex" aria-label="Close">${lu('x')}</button></div>` : '';
const guestP = big => `<div class="pn"><div class="pb" style="padding:${big ? '18px 20px' : '14px 14px'}"><div style="font-weight:700;font-size:${big ? 22 : 19}px;margin-bottom:4px">Sign in to add friends</div><div class="mute" style="margin-bottom:14px">Friends need a free account, so they can find you by your username.</div><div style="display:flex;gap:12px"><button type="button" class="k o" data-a="signup" style="flex:1;height:48px">Create account</button><button type="button" class="k" data-a="signin" style="flex:1;height:48px">Sign in</button></div></div></div>`;

/* ---------- the menu on a friend's ⋯ key, and Block ---------- */
const friendOf = id => FR.data && [...FR.data.friends, ...FR.data.recent, ...FR.data.incoming, ...FR.data.outgoing].find(f => f.id === id);
const menuRows = p => { const s = stOf(p); return `<button type="button" class="mrow" data-a="profile" data-id="${esc(p.id)}">${lu('prof', '')}View profile${lu('chev', 'ch')}</button><button type="button" class="mrow" data-a="pcard" data-id="${esc(p.id)}">${lu('prof', '')}Player card${lu('chev', 'ch')}</button><button type="button" class="mrow" data-a="invite" data-id="${esc(p.id)}">${lu('send', '')}Invite to room${s === 'duel' ? '<span class="mono" style="margin-left:auto;font-size:11px;color:#b83a06;font-weight:700">AFTER THEIR DUEL</span>' : s === 'off' ? '<span class="mono" style="margin-left:auto;font-size:11px;color:#8f7a62;font-weight:700">OFFLINE</span>' : ''}</button>${trading&&s==='on'?key('sm','trade',p.id,'Invite to trade'):''}<button type="button" class="mrow" data-a="remove"  data-id="${esc(p.id)}">${lu('userminus', '')}Remove friend</button><button type="button" class="mrow red" data-a="blockask" data-id="${esc(p.id)}">${lu('ban', '')}Block</button>`; };
const menuHead = p => `<div class="mh" style="display:flex;align-items:center;gap:12px;padding:0 6px 10px;border-bottom:2px solid #e2d6c2">${frame(p, 50)}${who(p, stat(p), 1)}</div>`;
const blockBody = (p, big) => `<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><span class="gi" style="background:#5a1a06">${lu('ban', '', 'stroke:#ffb27a')}</span><div style="font-size:${big ? 24 : 22}px;font-weight:700">Block ${esc(p.name)}?</div></div>
  <div class="mute" style="margin-bottom:16px">They leave your friends list and can't send you requests or room invites. They aren't told. You can unblock them in Settings.</div>
  <div style="display:flex;gap:12px"><button type="button" class="k" data-a="blockno" style="flex:1;height:50px">Cancel</button><button type="button" class="k r" data-a="block" data-id="${esc(p.id)}" style="flex:1;height:50px">${lu('ban')}Block</button></div>`;
function overlays(M) {
  const bp = FR.block && friendOf(FR.block), mp = !bp && FR.menu && friendOf(FR.menu);
  if (bp) return M ? `<div class="dim" data-a="blockno" style="z-index:8"></div><div style="position:absolute;left:16px;right:16px;top:calc(var(--ft) + 191px);z-index:9" class="pn"><div class="pb" style="padding:18px 18px 20px">${blockBody(bp)}</div></div>`
    : `<div class="wdim" data-a="blockno"></div><div style="position:absolute;left:0;right:0;top:190px;display:flex;justify-content:center;z-index:7;pointer-events:none"><div class="pn" style="width:460px;pointer-events:auto"><div class="pb" style="padding:20px 24px 22px">${blockBody(bp, 1)}</div></div></div>`;
  if (mp) return M ? `<div class="dim" data-a="menux" style="z-index:8"></div><div class="sheet" id="frSheet" style="z-index:9"><div class="grab"></div><div style="padding:12px 14px 30px">${menuHead(mp)}${menuRows(mp)}</div></div>`
    : `<div class="wcatch" data-a="menux"></div><div class="pop" id="frPop" style="left:425px;top:382px;width:340px"><div style="padding:10px 10px 4px">${menuRows(mp)}</div></div>`;
  return '';
}

/* ---------- the screen ---------- */
const host = () => document.querySelector('#frBody');
const onScreen = () => !!(G && G.cur && G.cur() === 'friends');
const dark = () => document.documentElement.classList.contains('skdark');
const BAR = o => `<!--bar${encodeURIComponent(JSON.stringify(o))}-->`;   // the shared top bar, filled in after pfx() (js/topbar.js)
const topB = t => BAR({ title: t, back: 'data-a="back"' });
const webTop = (crumb, t, right = '') => BAR({ title: t, back: 'data-a="back"' }) + (right ? `<div style="position:absolute;right:28px;top:70px;z-index:3">${right}</div>` : '');
const sidePanel = () => `<div style="position:absolute;left:812px;right:28px;top:104px;display:flex;flex-direction:column;gap:16px">${myNameP(1)}
  <div class="pn"><div class="pb" style="padding:14px 20px"><div class="cap" style="margin-bottom:8px">How friends work</div><div class="mute">Add a friend by their username, or from a room you played. Once they accept, you see when they're online and can invite them straight to a room.</div></div></div></div>`;
function html(M) {
  const signed = signedIn(), add = FR.view === 'add';
  const list = big => !signed ? guestP(big) : (FR.tab === 'requests' ? reqPanels(big) : FR.tab === 'recent' ? recentPanel(big) : friendsPanel(big));
  if (M) return add
    ? `${topB('Add a friend')}<div class="body scroll" style="gap:10px">${signed ? addPanel() + myNameP() : guestP()}</div>${FR.note ? `<div class="notew">${sentNote()}</div>` : ''}`
    : `${topB('Friends')}<div class="body scroll" style="gap:10px">${signed ? addKey() + tabs() : ''}${list()}</div>${overlays(1)}`;
  return `<div class="wstripe"></div><div class="wz">${add
    ? `${webTop('Home · Online · Friends', 'Add a friend')}<div style="position:absolute;left:330px;width:620px;top:110px;display:flex;flex-direction:column;gap:14px">${signed ? addPanel(1) + sentNote(1) + myNameP(1) : guestP(1)}</div>`
    : `${webTop('Home · Online · Friends', 'Friends', signed ? addKey(1) : '')}<div class="wcol scroll" style="position:absolute;left:28px;top:104px;width:760px;display:flex;flex-direction:column;gap:12px">${signed ? tabs() : ''}${list(1)}</div>${signed ? sidePanel() : ''}${overlays(0)}`}</div>`;
}
function paint() {
  const h = host(); if (!h || !onScreen()) return; const M = G.MOBILE, sc = h.querySelector('.f-scroll'), top = sc ? sc.scrollTop : 0;
  const qel = h.querySelector('#frQ'), foc = qel && document.activeElement === qel, sel = foc ? [qel.selectionStart, qel.selectionEnd] : null;
  h.className = 'frx' + (M ? ' frm' : '') + (M && (FR.menu || FR.block) ? ' frover' : ''); { const sc0 = document.querySelector('#s-friends'); sc0.classList.add('fron'); sc0.classList.toggle('frover', !!(M && (FR.menu || FR.block))); }
  h.innerHTML = self.lrBarIn(pfx(html(M)), !M);
  const s2 = h.querySelector('.f-scroll'); if (s2 && top) s2.scrollTop = top;
  const q2 = h.querySelector('#frQ'); if (q2) { q2.oninput = () => { FR.q = q2.value; FR.res = null; const c = h.querySelector('[data-a="clear"]'); if (c) c.hidden = !FR.q; search(); h.querySelector('#frRes').innerHTML = pfx(resultsH(!M)); };
    q2.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const b = h.querySelector('[data-a="request"]'); if (b) b.click(); } if (e.key === 'Escape') { q2.blur(); back(); } };
    if (foc || (FR.view === 'add' && FR.focusQ)) { FR.focusQ = 0; q2.focus({ preventScroll: true }); if (sel) try { q2.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  if (M) { const sh = h.querySelector('#frSheet'); if (sh && G.sheetSwipe) G.sheetSwipe(sh, () => { FR.menu = null; paint(); }); }
  else placePop(h);
}
// computers: the ⋯ menu opens beside its row, left of the key, kept on the page (the mock-up draws it for the third row)
function placePop(h) {
  const pop = h.querySelector('#frPop'), k = FR.menu && h.querySelector(`[data-a="more"][data-id="${CSS.escape(FR.menu)}"]`), wz = h.querySelector('.f-wz'); if (!pop || !k || !wz) return;
  const z = wz.getBoundingClientRect(), r = k.getBoundingClientRect(), sc = z.width / 1280 || 1;
  const right = (r.right - z.left) / sc, bottom = (r.bottom - z.top) / sc, ph = pop.offsetHeight || 236;
  let top = bottom + 13.33; if (top + ph > 712) top = Math.max(8, (r.top - z.top) / sc - ph - 10);
  pop.style.left = Math.round(right - 340) + 'px'; pop.style.top = top.toFixed(2) + 'px';
}
/* Find players as the name is typed. The server has no search route yet (GET /friends/find answers 404 until it does), so until then the
   typed name is offered as it stands and the request itself says whether that player exists. One read per pause in typing, never per key. */
let qT = 0, qN = 0, findOff = false;
function search() {
  clearTimeout(qT); const q = FR.q.trim(); if (TEST) { FR.res = q ? { rows: (TEST.find || []).filter(p => p.name.toLowerCase().startsWith(q.toLowerCase())) } : null; return; }
  if (findOff || q.length < 3) return;
  qT = setTimeout(async () => { const n = ++qN, j = await call('/friends/find?q=' + encodeURIComponent(q)); if (n !== qN || FR.q.trim() !== q) return;
    if (j && j.status === 200 && Array.isArray(j.players)) { FR.res = { rows: j.players }; const h = host(), r = h && h.querySelector('#frRes'); if (r) r.innerHTML = pfx(resultsH(!G.MOBILE)); }
    else if (j && j.status === 404) findOff = true; }, 450);
}
function back() {
  if (FR.block) { FR.block = null; return paint(); } if (FR.menu) { FR.menu = null; return paint(); }
  if (FR.view === 'add') { FR.view = 'list'; FR.note = null; return paint(); }
  G.show(API.backTo || 'title');
}
async function act(a, id, el) {
  const D = FR.data, P = id && friendOf(id), S = G.S; S && S.play && S.play('click');
  if (a === 'back') return back();
  if (a === 'dark') { if (G.dkToggle) G.dkToggle(); return paint(); }
  if (a === 'add') { FR.view = 'add'; FR.q = ''; FR.res = null; FR.note = null; FR.focusQ = !G.MOBILE; return paint(); }
  if (a === 'signin' || a === 'signup') return a === 'signin' ? G.signIn && G.signIn() : G.signUp && G.signUp();
  if (a === 'clear') { FR.q = ''; FR.res = null; FR.focusQ = 1; return paint(); }
  if (a === 'notex') { FR.note = null; return paint(); }
  if (a === 'copy') { try { await navigator.clipboard.writeText(myName()); G.toast('Username copied.'); } catch (e) { G.toast('Your username is ' + myName()); } return; }
  if (a === 'trade') {FR.menu=null;paint();return tradeOpen(id)}
  if (a === 'more') { FR.menu = FR.menu === id ? null : id; return paint(); }
  if (a === 'menux') { FR.menu = null; return paint(); }
  if (a === 'blockask') { FR.block = id; FR.menu = null; return paint(); }
  if (a === 'blockno') { FR.block = null; return paint(); }
  if (a === 'pcard') { FR.menu = null; paint(); if (G.player && P) return G.player.open(P.name, { view: 'card' }); return; }   // straight to a friend's player card (Zack, 2026-12-10)
  if (a === 'profile') { FR.menu = null; paint(); if (G.player && P) return G.player.quick(P.name); return G.toast("Other players' profiles are coming soon."); }
  if (a === 'watch') { if (P && G.watch) G.watch(P, watchOf(P)); return; }
  if (a === 'invite') { if (!P) return; const s = stOf(P), rec = D.recent.some(r => r.id === id) && !D.friends.some(f => f.id === id);
    if (!rec && s !== 'on') return G.toast(s === 'duel' ? `${P.name} is in a duel. Invite them after it.` : `${P.name} is offline.`);
    FR.menu = null; paint(); return inviteTap(P); }
  if (FR.busy.has(a + id)) return; FR.busy.add(a + id);
  try {
    if (TEST) return testAct(a, id, el);
    if (a === 'request' || a === 'addid') {
      const name = a === 'addid' ? P && P.name : el.dataset.name, j = await call('/friends/request', { name });
      if (!j) return G.toast("Can't reach the server right now.");
      if (j.status !== 200) { if (a === 'request') { FR.res = { err: j.error || "Couldn't send that request." }; return paint(); } return G.toast(j.error || "Couldn't send that request."); }
      const p = (FR.res && FR.res.rows && FR.res.rows.find(x => x.name === name)) || P || { name };
      if (a === 'request') { FR.note = j.accepted ? { p: j.friend || p, t: `You and ${name} are friends now`, d: 'They had already asked you.' } : { p, t: `Request sent to ${name}`, d: "You'll see them here once they accept." }; FR.res = null; FR.q = ''; }
      else G.toast(j.accepted ? `You and ${name} are friends now.` : `Request sent to ${name}.`);
      return load();
    }
    const path = { accept: 'respond', decline: 'respond', cancel: 'cancel', remove: 'remove', block: 'block' }[a]; if (!path) return;
    if (a === 'remove') { FR.menu = null; paint(); if (!(await G.ask(`Remove ${P ? P.name : 'this player'} from your friends?`, 'Remove'))) return; }
    const j = await call('/friends/' + path, a === 'accept' || a === 'decline' ? { id, accept: a === 'accept' } : { id });
    if (a === 'block') FR.block = null;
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
const inviteBody = (m, big) => `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${frame(m.from, big ? 60 : 54)}<div style="min-width:0"><div class="cap">Room invite · just now</div><div style="font-size:${big ? 23 : 21}px;font-weight:700;line-height:1.2">${esc(m.from.name)} invited you to a room</div></div></div>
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
export function homeRow() {
  const D = FR.data, on = D ? D.friends.filter(f => stOf(f) !== 'off') : [], n = onlineN();
  return `<div class="frx frpiece" data-frhome="row">${pfx(`<button type="button" class="pn homek" data-a="open"><div class="pb" style="display:flex;align-items:center;gap:12px;padding:10px 14px;min-height:64px"><span class="gi">${lu('users', '')}</span><div style="flex:1;min-width:0;text-align:left"><div style="font-weight:700;font-size:18px;line-height:1.15;display:flex;align-items:center;gap:8px">Friends ${nReq() ? `<span class="bd">${nReq()}</span>` : ''}</div><div class="stt ${n ? 'on' : 'off'}" style="margin-top:3px"><span class="dot ${n ? 'on' : 'off'}"></span>${n} online</div></div><div class="stack">${on.slice(0, 3).map(f => frame(f, 34, 1)).join('')}</div>${lu('chev', 'ic', 'stroke:#7a6250')}</div></button>`)}</div>`;
}
export function homeCard() {
  const D = FR.data, show = D ? D.friends.filter(f => stOf(f) !== 'off').slice(0, 4) : [], n = onlineN();
  return `<div class="frx frpiece" data-frhome="card">${pfx(`<div class="pn"><div class="pb" style="padding:12px 20px 8px"><div style="display:flex;align-items:center;gap:12px;margin-bottom:4px"><span class="gi">${lu('users', '')}</span><div style="flex:1"><div class="cap">Friends</div><div style="font-size:22px;font-weight:700;line-height:1.15;display:flex;align-items:center;gap:8px">${n} online ${nReq() ? `<span class="bd" style="font-size:10.5px">${nReq()} request${nReq() === 1 ? '' : 's'}</span>` : ''}</div></div><button type="button" class="k sm" data-a="open">See all${lu('chev')}</button></div>
  ${show.map(f => `<div class="fl">${frame(f, 44)}${who(f, stat(f))}${inviteKey(f)}</div>`).join('') || `<div class="mute" style="padding:6px 0 8px">${signedIn() ? 'No friends online right now.' : 'Sign in to add friends.'}</div>`}</div></div>`)}</div>`;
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
  const D = FR.data, on = D ? D.friends.filter(f => stOf(f) !== 'off').sort((a, b) => (stOf(a) === 'on' ? 0 : 1) - (stOf(b) === 'on' ? 0 : 1)).slice(0, 5) : [], n = onlineN(), r = nReq();
  return `<div class="frx frq${G.MOBILE ? ' m' : ''}" id="frQuick">${G.MOBILE ? '<div class="frqbg" data-q="x"></div>' : ''}${pfx(`<div class="pn"><div class="pb" style="padding:14px 16px 14px">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:2px"><div><div class="cap">Friends</div><div style="font:700 22px 'Space Grotesk';color:#1d130c">${D ? n + ' online' : 'Loading…'}</div></div>${r ? `<button type="button" class="k sm" data-q="req">${r} request${r > 1 ? 's' : ''}</button>` : ''}</div>
    <div class="frql">${on.map(f => `<div class="fl">${frame(f, 44)}${who(f, stat(f))}${trading&&stOf(f)==='on'?`<button type="button" class="k sm" data-q="trade" data-id="${esc(f.id)}">Trade</button>`:''}${watchOf(f) ? `<button type="button" class="k sm o" data-q="watch" data-id="${esc(f.id)}">${lu('eye')}Watch</button>` : `<button type="button" class="k sm${stOf(f) !== 'on' ? ' off' : ''}" data-q="inv" data-id="${esc(f.id)}"${stOf(f) !== 'on' ? ' aria-disabled="true"' : ''}>${lu('send')}Invite</button>`}</div>`).join('') || `<div class="mute" style="padding:12px 0 4px">${D && D.friends.length ? 'No friends online right now.' : 'No friends yet. Add one below.'}</div>`}</div>
    <div style="border-top:1px solid #e2d6c1;margin-top:8px;padding-top:12px"><div class="cap">Add a friend</div><div style="display:flex;gap:8px;margin-top:8px"><input class="qin" id="frqIn" placeholder="Their username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" style="flex:1;min-width:0;height:42px;border:2px solid #1d130c;border-radius:9px;background:#fffaf0;padding:0 12px;font:500 16px 'Space Grotesk';color:#1d130c"><button type="button" class="k sm o" data-q="add">${lu('userplus')}Add</button></div><div class="qerr" id="frqErr" style="font:600 13px 'Space Grotesk';color:#b83a06;margin-top:6px" hidden></div></div>
    <div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="k sm" data-q="all" style="flex:1">See all friends</button><button type="button" class="k sm o" data-q="room" style="flex:1">${lu('send')}Create room</button></div></div></div>`)}</div>`;
}
function quickPlace(el) { if (!QK || !QK.anchor) return; const p = el.querySelector('.f-pn'), r = QK.anchor.getBoundingClientRect(), st = document.querySelector('#stage'), sr = st.getBoundingClientRect(), k = sr.width / st.offsetWidth || 1;
  if (G.MOBILE) {
    if (r.width && r.height) {
      p.style.setProperty('--fr-top', Math.max(0, (r.bottom - sr.top) / k + 10) + 'px');
      p.style.right = Math.max(12, (sr.right - r.right) / k) + 'px';
    }
    return;
  }
  const w = 420, x = Math.min((r.right - sr.left) / k - w, st.offsetWidth - w - 16); p.style.cssText = `position:absolute;width:${w}px;left:${Math.max(16, x)}px;top:${(r.bottom - sr.top) / k + 14}px`; }
function quickPaint() {   // updates the open panel's contents in place: replacing the whole panel replayed its open animation on every list update, which flickered (Zack, 2026-12-10)
  const el = document.querySelector('#frQuick'); if (!el || !QK) return; const pn = el.querySelector('.f-pn'), t = document.createElement('div'); t.innerHTML = quickH();
  const npn = t.querySelector('.f-pn'); if (!pn || !npn) return; const v = pn.querySelector('#frqIn'), val = v ? v.value : '', foc = v && document.activeElement === v, er = pn.querySelector('#frqErr'), ers = er && !er.hidden ? er.textContent : '';
  [...pn.children].forEach((c, k) => { const n = npn.children[k]; if (n && c.outerHTML !== n.outerHTML && !c.contains(v)) c.replaceWith(n.cloneNode(true)); });
  const old = pn.querySelector('.f-pb'), nw = npn.querySelector('.f-pb'); if (old && nw) [...old.children].forEach((c, k) => { const n = nw.children[k]; if (n && !c.contains(v) && c.outerHTML !== n.outerHTML) c.replaceWith(n.cloneNode(true)); });
  const i = pn.querySelector('#frqIn'); if (i && i !== v) { i.value = val; if (foc) i.focus(); } const e2 = pn.querySelector('#frqErr'); if (e2 && ers) { e2.textContent = ers; e2.hidden = false; } }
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
  current.leave = self.lrHomePanel(el.querySelector('.f-pn'), el.querySelector('.frqbg'), () => {
    if (QK === current) QK = null;
    el.remove();
  });
  load();
}
async function quickAct(a, b) {
  const S = G.S; S && S.play && S.play('click');
  if (a === 'x') return quickClose();
  if (a === 'all' || a === 'req') { quickClose(); return API.open(a === 'req' ? 'requests' : 'friends'); }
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
function homePaint() { dispatchEvent(new Event('lr:friends')); frKeys(); quickPaint();  for (const el of document.querySelectorAll('[data-frhome]')) { const t = document.createElement('div'); t.innerHTML = el.dataset.frhome === 'row' ? homeRow() : homeCard(); el.replaceWith(t.firstElementChild); } }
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
  const [{createRoom},{launch}]=await Promise.all([import('./trade-room.js?v=904&b=1797980528'),import('../mockups/trade-rooms/practice.js?v=904&b=1797980528')]);
  if(!['duel','trade'].includes(G.cur()))launch(options=>createRoom({...options,G}));
}
export const API = { counts: () => signedIn() ? { n: onlineN(), r: nReq() } : { n: 0, r: 0 }, tradePractice:local?tradePractice:null, tradeOpen: trading?tradeOpen:null, requestRecent, open: tab => { if (tab) FR.tab = tab; FR.view = 'list'; G.show('friends'); }, sendInvite, cancelInvite, askWatch: id => wsSend({ t: 'wask', to: id }), people: async () => { await needFriends(); return FR.data; }, homeRow, homeCard, blockedOpen, keyHtml, quickOpen, quickClose, status: id => stOf({ id }), restatus: () => { if (ws) wsSend(stMsg()); }, requests: nReq,
  roomCode: null, joinRoom: null, viewProfile: null, backTo: 'title', invitePlayer: p => inviteTap(p), reload: () => { if (signedIn()) load(); },   // js/player.js
  test: t => { TEST = t; FR.data = null; FR.st = {}; FR.w = (t && t.w) || {}; FR.cw = (t && t.cw) || {}; FR.menu = FR.block = null; FR.note = null; FR.res = null; FR.q = ''; if (t && t.ui) Object.assign(FR, t.ui); if (t) load(); }, invite: m => inviteShow(m), state: FR };

export function initFriends(g) {
  G = g; G.friends = API; self.lrFriends = API;   // the skin's header draws the Friends key from it (keyHtml)
  const h = host();
  if (h) { h.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { FR.tab = t.dataset.tab; FR.menu = null; G.S && G.S.play && G.S.play('click'); return paint(); }
      const b = e.target.closest('[data-a]'); if (b) { if (b.getAttribute('aria-disabled') === 'true' && b.dataset.a !== 'invite') return; act(b.dataset.a, b.dataset.id, b); } });
    h.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-tab]')) { e.preventDefault(); e.target.click(); } }); }
  // the header's Friends key and its quick panel (an outside press closes the panel)
  document.addEventListener('click', e => { const k = e.target.closest && e.target.closest('[data-frk]'); if (k) { e.stopPropagation(); return quickOpen(k); }
    if (!QK) return; const b = e.target.closest('#frQuick [data-q]'); if (b) { if (b.getAttribute('aria-disabled') === 'true' && b.dataset.q !== 'inv') return; return quickAct(b.dataset.q, b); }
    if (!e.target.closest('#frQuick .f-pn')) quickClose(); }, true);
  document.addEventListener('keydown', e => { if (QK && e.key === 'Enter' && e.target.id === 'frqIn') { e.preventDefault(); const b = document.querySelector('#frQuick [data-q="add"]'); if (b) quickAct('add', b); } });
  addEventListener('lr:show', () => quickClose());
  document.addEventListener('click', e => { const b = e.target.closest('.frpiece [data-a]'); if (!b) return; if (b.dataset.a === 'open') return API.open(); if (b.dataset.a === 'watch') { const p = friendOf(b.dataset.id); if (p && G.watch) G.watch(p, watchOf(p)); return; } if (b.dataset.a === 'invite') { const p = friendOf(b.dataset.id); if (p && stOf(p) === 'on') inviteTap(p); } });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (QK) { e.stopImmediatePropagation(); e.preventDefault(); return quickClose(); } if (INV) { e.stopImmediatePropagation(); e.preventDefault(); return inviteClose(); }
    if (onScreen() && (FR.block || FR.menu || FR.view === 'add') && !document.querySelector('.dlg, .cfdlg')) { e.stopImmediatePropagation(); e.preventDefault(); back(); } }, true);
  addEventListener('lr:show', e => {
    if (e.detail === 'friends') { FR.menu = FR.block = null; FR.view = 'list'; FR.note = null; paint(); load(); }
    if (ws) wsSend(stMsg());
    if (invHeld && e.detail !== 'duel' && e.detail !== 'load') { const m = invHeld; invHeld = null; setTimeout(() => inviteShow(m), 600); } });
  // the socket follows the sign-in: on when signed in, off (and the lists dropped) when signed out
  const sync = () => { if (TEST) return; const on = !!(G.signedIn && G.signedIn()) && API.live !== false; if (on) { wsWant = true; connect(); } else if (wsWant || ws) { disconnect(); if (onScreen()) paint(); } };
  addEventListener('lr:acct', sync); setTimeout(sync, 2500);
  if (/[?&]friends\b/.test(location.search)) setTimeout(() => API.open(), 1800);   // testing: open the screen straight away (it has no menu entry until the Online home is in)
  addEventListener('online', () => { if (wsWant && !ws) { wsTry = 0; connect(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wsWant && !ws) { wsTry = 0; connect(); } });
}
