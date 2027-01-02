/* Profiles (Zack OK'd game-design's mock-ups 2026-12-03, play/mockups/profiles/; server: play/server/ACCOUNTS.md).
   Sign-in is Firebase Authentication (email and password, or Google), loaded only when a player opens Sign in or signed in before.
   Everything else goes to our accounts Worker: the profile (username) and one saved copy of the player's game data.
   While signed in, this browser's saved data (decks, favorites, settings, duels and stats) is a copy of the account's, written back a
   moment after every change. Signing out puts back what this browser had before the first sign-in here.
   Testing: ?acctest on localhost uses play/server/dev-accounts.mjs (port 8802) and a stand-in for Firebase: no real accounts. */
import { ddKey, bindRanks } from './rankSelect.js?v=1277&b=1798868486';
import { pz, ic as pic, face, cap, bar, tabs as tabBar, seg, note as noteP } from './panes.js?v=1277&b=1798868486';
import { FORMATS as FMTS, fmtName, fmtShort } from './formats.js?v=1277&b=1798868486';
import { foldInto, mergeTally } from './coin-box.js?v=1277&b=1798868486';   // duels counted toward coins and deck boxes
import { mergeOwned, sameOwned, cleanOwned, ownedCopy, replaceOwned, makeRoom } from './owned.js?v=1277&b=1798868486';   // owned items follow the account (1.95)
import { askAgain } from './retry.js?v=1277&b=1798868486';
const FB_V = '12.6.0';
const FB_CFG = { apiKey: 'AIzaSyBrJvtKFgSU3h5GesiI_QEqRcoMHiIIi0E', // on our own sites the Google sign-in page is served from /__/auth/ on the same address, so iPhones (which block cross-site storage) keep the sign-in
  authDomain: /^(preview-)?play\.learnretro\.com$/.test(location.hostname) ? location.hostname : 'learn-retro.firebaseapp.com', projectId: 'learn-retro',
  storageBucket: 'learn-retro.firebasestorage.app', messagingSenderId: '579473939191', appId: '1:579473939191:web:c750fea6ba8ac090a0d1f2' };
const TEST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]acctest\b/.test(location.search);
/* The preview is always signed in to a fake player, on any device (Zack, 2026-12-22: "for preview id always like to be signed into an account that has
   items/xp/levels/etc"; server/accounts-preview.js; spec preview-account.md). Only on the preview's own address, whose server and database are its own;
   the live server refuses this sign-in. Sign out to see a new player or use a normal account; the sign-in box brings the fake player back.
   On localhost: ?acctest&demoacct with DEMO=1 node server/dev-accounts.mjs. */
const DEMOKEY = 'lrplay:demo', DEMOUID = 'preview-demo', DEMO = /^preview-play\.learnretro\.com$/.test(location.hostname) || (TEST && /[?&]demoacct\b/.test(location.search));
const demoOn = () => DEMO && localStorage.getItem(DEMOKEY) !== 'off', isDemo = () => DEMO && st().uid === DEMOUID;
// My reports is on everywhere since the 1.89 hotfix (Zack, 2026-12-04: "turn it on and push it live")
const MYREP = !/[?&]norep\b/.test(location.search);   // ?norep tries the live state
// the preview has its own accounts server and database (Zack, 2026-12-15: "anything players get/do in preview does not carry over to the live game")
const API = TEST ? 'http://localhost:8802' : /^preview-play\.learnretro\.com$/.test(location.hostname) ? 'https://preview-accounts.learnretro.com' : 'https://accounts.learnretro.com';
// the saved data that follows the account; volume and mute stay with the device
const SYNC = ['lrplay:decks', 'lrplay:favs', 'lrplay:set', 'lrplay:sel', 'lrplay:matches', 'lrplay:bo3', 'lrplay:pfp', 'lrplay:tally'];   // lrplay:pfp: the profile picture's card id (1.89 hotfix)
const LOCAL_ONLY_SET = ['master', 'masterV', 'vol', 'muted', 'handSize', 'saver', 'flat'];   // per device: a phone's hand size or Battery saver isn't a computer's
const REDIR = 'lrplay:acct-redirect', ST = 'lrplay:acct', BACKUP = 'lrplay:acct-local', ASKED = 'lrplay:acct-asked';
const OWNED = 'lrplay:owned', OWN_BACKUP = 'lrplay:acct-owned';   // owned items (1.95): their own row on the account, and this browser's copy from before sign-in

let G = null, auth = null, FB = null, redirectUser = null, redirectErr = null, user = null, profile = null, rev = 0, pushT = 0, applying = false;
const $ = s => document.querySelector(s);
const st = () => { try { return JSON.parse(localStorage.getItem(ST)) || {}; } catch (e) { return {}; } };
const setSt = o => { applying = true; try { if (o) localStorage.setItem(ST, JSON.stringify(o)); else localStorage.removeItem(ST); } finally { applying = false; } };
const raw = k => localStorage.getItem(k);
const put = (k, v) => { applying = true; try { if (v == null) localStorage.removeItem(k); else try { localStorage.setItem(k, v); } catch (e) { if (!makeRoom()) throw e; localStorage.setItem(k, v); } } finally { applying = false; } };

/* ---------- icons (Lucide, ISC; the G is Google's sign-in mark) ---------- */
const P = { list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>', google: '<path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4" stroke="none"/><path d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853" stroke="none"/><path d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z" fill="#FBBC05" stroke="none"/><path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z" fill="#EA4335" stroke="none"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',   // Lucide users (ISC): Friends on Profile (1.95)
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', check: '<path d="M20 6 9 17l-5-5"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  cards: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>', star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>', cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>', trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  pencil: '<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/>', cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', play: '<polygon points="6 4 18 12 6 20 6 4"/>', devices: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>' };
const ic = n => `<svg class="ai" viewBox="0 0 24 24">${P[n]}</svg>`;
const esc = s => G.esc(s);

/* ---------- Firebase, or the test stand-in ---------- */
async function loadAuth() {
  if (auth) return auth;
  if (demoOn()) { auth = demoAuth(); return auth; }
  if (TEST) { auth = testAuth(); return auth; }
  const [app, a] = await Promise.all([import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-app.js`), import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-auth.js`)]);
  FB = a; auth = a.getAuth(app.initializeApp(FB_CFG));
  try { const r = await a.getRedirectResult(auth); redirectUser = r && r.user || null; } catch (e) { redirectErr = e; }
  return auth;
}
function demoAuth() {
  let cb = null; const u = { uid: DEMOUID, email: '', emailVerified: true, providerId: 'demo', async getIdToken() { return 'demo'; }, async reload() {} };
  const off = async () => { localStorage.setItem(DEMOKEY, 'off'); t.currentUser = null; cb && cb(null); }, t = { currentUser: u, test: true, onChange(f) { cb = f; setTimeout(() => f(t.currentUser), 0); }, signOut: off, remove: off };
  return t;
}
// this browser's copy of the fake player, dropped when the player was started over (here or on another device)
function demoForget() { for (const k of SYNC) if (k !== 'lrplay:set') put(k, null); put(OWNED, null); put(GXS, null);
  for (const k of Object.keys(localStorage)) if (k.includes(DEMOUID)) put(k, null); setSt(null); }
// this browser remembers that its account carries the Founder's mark, so the look is there before the server answers
const founderKeep = () => { const was = raw('lrplay:fdr'), u = profile && profile.fdr ? profile.uid || (auth && auth.currentUser && auth.currentUser.uid) || null : null; if (was !== u) { put('lrplay:fdr', u); if (was || u) setTimeout(() => dispatchEvent(new Event('lr:founder')), 0); } };
async function demoStart() {
  const s = st(); if (s.uid && s.uid !== DEMOUID) { if (s.dirty) return false; restore(parse(raw(BACKUP), null)); put(BACKUP, null); ownedRestore(); setSt(null); }   // a normal account from before: it stays on its server
  await loadAuth(); watch(); user = auth.currentUser; const me = await api('/me'); if (me.status !== 200) throw Error(me.error || 'preview account');
  profile = me.profile; founderKeep(); const made = profile.created;
  if (raw('lrplay:demo-made') !== made) { if (st().uid === DEMOUID) demoForget(); put('lrplay:demo-made', made); }
  put('lrplay:xpwel', '99999999');   // this player saw the old welcome pop-up long ago
  const asked = parse(raw(ASKED), {}); asked[DEMOUID + ':' + made] = 1; put(ASKED, JSON.stringify(asked));   // never offers to bring this browser's decks in
  rpLoad(true); await loadSave(false); await ownedSync(); return true;
}
async function demoReset() {
  if (!(await G.ask('Start the preview player over? Everything you did with it goes back to how it began.', 'Start over'))) return;
  clearTimeout(pushT); clearTimeout(ownT); G.toast('Starting over…'); let r = null; try { r = await api('/preview/reset', 'POST', {}); } catch (e) {}
  if (!r || r.status !== 200) return G.toast('Couldn\'t start over. Try again.', 5000);
  profile = null; demoForget(); sessionStorage.setItem('acct:toast', 'The preview player is back to the start'); location.reload();
}
const demoAll = () => localStorage.getItem('lrplay:demo-all') === '1';
// the stand-in: the same calls the screens use, answered by the local test server's own tokens
function testAuth() {
  let cb = null; const saved = JSON.parse(sessionStorage.getItem('acctest:user') || 'null');
  const mk = (email, verified, provider) => { const u = { uid: 'test-' + email.replace(/[^a-z0-9]/gi, '_'), email, emailVerified: verified, providerId: provider,
    async getIdToken() { const r = await fetch(`${API}/dev/token?uid=${u.uid}&email=${encodeURIComponent(email)}&verified=${u.emailVerified ? 1 : 0}&provider=${provider}`); return (await r.json()).token; },
    async reload() { u.emailVerified = u.emailVerified || sessionStorage.getItem('acctest:verified') === email; } };
    return u; };
  const t = { currentUser: saved ? mk(saved.email, saved.verified, saved.provider) : null, test: true,
    set(u) { t.currentUser = u; sessionStorage.setItem('acctest:user', u ? JSON.stringify({ email: u.email, verified: u.emailVerified, provider: u.providerId }) : 'null'); cb && cb(u); },
    onChange(f) { cb = f; setTimeout(() => f(t.currentUser), 0); },
    async signUp(email, pw) { if (pw.length < 8) throw { code: 'auth/weak-password' }; t.set(mk(email, false, 'password')); },
    async signIn(email, pw) { if (pw.length < 8) throw { code: 'auth/invalid-credential' }; t.set(mk(email, true, 'password')); },
    async google() { t.set(mk(sessionStorage.getItem('acctest:google') || 'player@gmail.com', true, 'google.com')); },
    async verifyMail() { setTimeout(() => sessionStorage.setItem('acctest:verified', t.currentUser.email), 1500); },
    async reset() {}, async signOut() { t.set(null); }, async remove() { t.set(null); }, async keep(u) { t.set(u); } };
  // testing: Firebase loses the user. how: '' the sign-in is still good, 'net' no connection until __lrDropped is '', 'refused' the server says no
  self.__lrDrop = how => { const u = t.currentUser, real = u.getIdToken; self.__lrDropped = how || 'ok';
    u.getIdToken = async f => { if (self.__lrDropped === 'net') throw { code: 'auth/network-request-failed' }; if (self.__lrDropped === 'refused') throw { code: 'auth/user-token-expired' }; return real.call(u, f); }; t.set(null); };
  return t;
}
// the player's own Sign out or Delete is under way, so the empty sign-in it brings is no accident (lostUser below)
let leaving = false;
const leave = async f => { leaving = true; try { return await f(); } finally { setTimeout(() => { leaving = false; }, 5000); } };
// one set of calls for both
const A = {
  onChange: f => auth.test ? auth.onChange(f) : FB.onAuthStateChanged(auth, f),
  signUp: (e, p) => auth.test ? auth.signUp(e, p) : FB.createUserWithEmailAndPassword(auth, e, p),
  signIn: (e, p) => auth.test ? auth.signIn(e, p) : FB.signInWithEmailAndPassword(auth, e, p),
  google: () => { if (auth.test) return auth.google(); const pr = new FB.GoogleAuthProvider(); pr.setCustomParameters({ prompt: 'select_account' });
    // the home-screen app can't open pop-ups, so it goes to Google's page and comes back
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { localStorage.setItem(REDIR, String(Date.now())); return FB.signInWithRedirect(auth, pr); }
    return FB.signInWithPopup(auth, pr); },
  verifyMail: () => auth.test ? auth.verifyMail() : FB.sendEmailVerification(auth.currentUser),
  reset: e => auth.test ? auth.reset(e) : FB.sendPasswordResetEmail(auth, e),
  signOut: () => leave(() => auth.test ? auth.signOut() : FB.signOut(auth)),
  remove: () => leave(() => auth.test ? auth.remove() : FB.deleteUser(auth.currentUser)),
  keep: u => auth.test ? auth.keep(u) : FB.updateCurrentUser(auth, u),   // put a sign-in this page still holds back
  provider: u => u.providerId === 'google.com' || (u.providerData || []).some(p => p.providerId === 'google.com') ? 'google' : 'password',
};
const FBERR = { 'auth/email-already-in-use': 'That email already has an account. Sign in instead.', 'auth/invalid-email': 'That email doesn\'t look right.',
  'auth/weak-password': 'Use at least 8 characters.', 'auth/invalid-credential': 'That email and password don\'t match.', 'auth/wrong-password': 'That email and password don\'t match.',
  'auth/user-not-found': 'No account uses that email. Create one instead.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/popup-closed-by-user': 'The Google window was closed before signing in.', 'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.', 'auth/requires-recent-login': 'For safety, sign out and sign in again, then try once more.' };
/* "Failed to fetch" (Chrome) / "Load failed" (Safari): the phone reached nothing at all. Two players' phones on mobile data couldn't reach
   our servers (then on *.workers.dev; moved to *.learnretro.com Dec 11) while Wi-Fi worked (R-1487, R-1496, Dec 10), so say that plainly instead of the browser's words */
const NETFAIL = /failed to fetch|load failed|networkerror|network request failed/i;
const NETMSG = 'Can\u2019t reach the game\u2019s server from this network. Try the other connection (Wi-Fi or mobile data), or turn off any ad blocker, VPN or Private DNS for play.learnretro.com.';
const errText = e => FBERR[e && e.code] || (e && NETFAIL.test(e.message || '') ? NETMSG : e && e.message) || 'Something went wrong. Try again.';

/* ---------- the accounts Worker ---------- */
// banned (server/bans.js): remember it and start over, which shows the block page in index.html instead of the game. Only on the server's own
// word (403 with banned: true); a network error or any other answer never locks anyone out.
function lockOut(k) {
  try { localStorage.setItem('lrplay:lock', JSON.stringify({ k, at: Date.now(), api: API })); if (localStorage.getItem('lrplay:lock')) location.reload(); } catch (e) {}
}
// Only retry explicit authentication rejection. Never replay a timed-out claim or purchase.
async function rewardRequest(uid,path,body) {
  const u=auth?.currentUser;
  const current=()=>uid && u?.uid===uid && auth?.currentUser===u && st().uid===uid;
  if(!current()) throw Error('Account not ready');
  const controller=new AbortController();
  let timer;
  const timeout=new Promise((_,reject)=>{
    timer=setTimeout(()=>{controller.abort();reject(Error('Account request timed out'))},15000);
  });
  try {
    for(const refresh of [false,true]){
      const token=await Promise.race([u.getIdToken(refresh),timeout]);
      if(!token || !current()) throw Error('Account changed');
      const r=await Promise.race([api(path,body?'POST':'GET',body,false,{token,signal:controller.signal}),timeout]);
      if(!current()) throw Error('Account changed');
      if(r.status!==401 || refresh) return r;
    }
  } finally {clearTimeout(timer)}
}
/* some networks and browser add-ons let GET and POST through and drop PUT, which is how the save and the owned items are sent: a PUT that
   fails is sent once more as a POST, and once that works this visit keeps to POST (R-1988, Dec 23). If the PUT did land and only its answer
   was lost, the POST gets a 409 like any older copy, and push() merges. */
let noPut = false;
async function api(path, method = 'GET', body, keepalive, session) {
  const tok = path.startsWith('/username') ? null : session?.token || await auth.currentUser.getIdToken(path === '/me' && method === 'POST');
  const json = body ? JSON.stringify(body) : undefined;   // keepalive (sending as the page closes) only fits under the browser's 64 KB cap; a bigger save goes the normal way
  const send = m => fetch(API + path, { method: m, signal:session?.signal, keepalive: !!keepalive && (!json || json.length < 60000), headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: json });
  let r;
  if (method !== 'PUT') r = await askAgain(() => send(method), method === 'GET' || path === '/cards' && body?.action === 'sync', session?.signal);   // a Cards sync is safe to send again: the server keeps its place in the rewards, so none is given twice
  else if (noPut) r = await send('POST');
  else try { r = await send('PUT'); } catch (e) { if (keepalive) throw e; r = await send('POST'); noPut = r.ok; }
  const j = await r.json().catch(() => ({})); j.status = r.status; if (r.status === 403 && j.banned === true) { try { const pid = localStorage.getItem('lrplay:pid'); if (pid && tok) await Promise.race([fetch(API + '/reports/mine', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ pid }) }), new Promise(r => setTimeout(r, 4000))]); } catch (e) {} lockOut('uid'); } return j;   // the call tells the server which browser this is, so it's refused from now on too
}

/* ---------- saved data: collect, merge, apply ---------- */
const parse = (s, d) => { try { return s == null ? d : JSON.parse(s); } catch (e) { return d; } };
/* Gauntlet runs follow your account (a player's idea I-2116, Zack 2026-12-21: "continuing a Gauntlet run on another device"). Each
   format's run and its paused duel are stored under the signed-in player's own keys; the account save carries them as lrplay:gxruns,
   one entry per format with the time it last changed, and the newer copy wins. A finished run travels as an empty entry so it can't
   come back on another device. */
/* The Shadow Realm's three save slots travel the same way as slot1 to slot3, and srbook is what a player has done there: opponents beaten, realms
   cleared, final realms seen (2026-12-27). Two books are added together, never one over the other. */
const GXF = ['goat', 'pc', 'edison', 'tengu', 'redu', 'hat', 'slot1', 'slot2', 'slot3', 'srbook'], GXS = 'lrplay:gxstamp';
const gxBase = (f, duel) => f === 'srbook' ? 'lrplay:adventure:' + (duel ? 'none' : 'book2') : (f.startsWith('slot') ? 'lrplay:adventure:' : 'lrplay:gauntlet:') + (duel ? 'duel:' : '') + f;
const gxKey = (f, uid, duel) => gxBase(f, duel) + ':user:' + encodeURIComponent(uid);
const gxMatch = k => { const m = /^lrplay:(?:gauntlet:(?:duel:)?(goat|pc|edison|tengu|redu|hat)|adventure:(?:(?:duel:)?(slot[123])|(book2))):user:(.+)$/.exec(k); return m ? { f: m[1] || m[2] || 'srbook', uid: decodeURIComponent(m[4]) } : null; };
const gxBooks = (a, b) => { if (!a || !b) return a || b || null; const top = k => { const o = { ...(a[k] || {}) }; for (const [x, n] of Object.entries(b[k] || {})) o[x] = Math.max(+o[x] || 0, +n || 0); return o; };
  return { ...a, beat: top('beat'), clear: top('clear'), fin: [...new Set([...(a.fin || []), ...(b.fin || [])])], won: Math.max(a.won || 0, b.won || 0) }; };
/* Which copy of a run is kept. The later one, except inside one run: there the copy further along wins, because opening an older copy (another tab or
   device) marked it as the newest and it went over a won boss duel (a player's report, 2026-12-26). end: the last runs that ended here, so an
   older copy can't bring one back. */
const gxFar = r => [r.over || r.champion ? 1 : 0, Object.values(r.done || {}).filter(d => d && d.won).length, (r.log || []).length, r.stop || 0, r.match ? (r.match.w || 0) + (r.match.l || 0) : 0];
function gxPick(a, b, tieB) { const end = [...new Set([...(a.end || []), ...(b.end || [])])].slice(-6), gone = e => !!(e.run && e.run.gxId && end.includes(e.run.gxId)), t = Math.max(a.t || 0, b.t || 0);
  let w = (b.t || 0) > (a.t || 0) || (tieB && (a.t || 0) === (b.t || 0)) ? b : a;
  if (gone(a) !== gone(b)) w = gone(a) ? b : a;
  else if (gone(a)) w = { run: null, duel: null };
  else if (a.run && b.run && a.run.gxId && a.run.gxId === b.run.gxId) { const x = gxFar(a.run), y = gxFar(b.run), i = x.findIndex((n, j) => n !== y[j]); if (i >= 0) w = x[i] > y[i] ? a : b; }
  return { ...w, t, ...(end.length ? { end } : {}) }; }
// a slot or a format's run: one copy is kept. What a player has done in the Shadow Realm: both are added together
const gxJoin = (f, a, b, tieB) => { if (f !== 'srbook') return gxPick(a, b, tieB); const late = (b.t || 0) >= (a.t || 0); return { t: Math.max(a.t || 0, b.t || 0), run: late ? gxBooks(b.run, a.run) : gxBooks(a.run, b.run), duel: null }; };
function gxEnd(k) { const m = gxMatch(k), r = m && !/^lrplay:(gauntlet|adventure):duel:/.test(k) && m.uid === st().uid ? parse(raw(k), null) : null; if (!r || !r.gxId) return;
  const t = parse(raw(GXS), {}) || {}; t.end = { ...(t.end || {}), [m.f]: [...(t.end?.[m.f] || []).filter(x => x !== r.gxId), r.gxId].slice(-6) }; put(GXS, JSON.stringify(t)); }
function gxCollect() { const uid = st().uid; if (!uid) return null; const t = parse(raw(GXS), {}) || {}, o = {};
  for (const f of GXF) { const run = parse(raw(gxKey(f, uid)), null), duel = parse(raw(gxKey(f, uid, true)), null); if (run || t[f]) o[f] = { t: t[f] || 1, run, duel, ...(t.end?.[f] ? { end: t.end[f] } : {}) }; }
  return Object.keys(o).length ? o : null; }
function gxApply(v) { const uid = st().uid; if (!uid || !v) return; const t = parse(raw(GXS), {}) || {};
  for (const f of GXF) { const got = v[f]; if (!got) continue; const e = gxJoin(f, { t: t[f] || 0, run: parse(raw(gxKey(f, uid)), null), duel: parse(raw(gxKey(f, uid, true)), null), end: t.end?.[f] }, got, true);
    if (e.end) t.end = { ...(t.end || {}), [f]: e.end }; put(gxKey(f, uid), e.run ? JSON.stringify(e.run) : null); put(gxKey(f, uid, true), e.duel ? JSON.stringify(e.duel) : null); t[f] = e.t; }
  put(GXS, JSON.stringify(t)); }
function collect() {
  const o = {}; for (const k of SYNC) { const v = raw(k); if (v != null) o[k] = parse(v, null); }
  const gx = gxCollect(); if (gx) o['lrplay:gxruns'] = gx;
  if (o['lrplay:set']) { o['lrplay:set'] = { ...o['lrplay:set'] }; for (const k of LOCAL_ONLY_SET) delete o['lrplay:set'][k]; }
  return o;
}
const isEmpty = d => !d || !SYNC.some(k => d[k] != null && !(Array.isArray(d[k]) && !d[k].length) && !(typeof d[k] === 'object' && !Array.isArray(d[k]) && !Object.keys(d[k]).length));
const sameDeck = (a, b) => JSON.stringify({ ...a, saved: 0, at: 0 }) === JSON.stringify({ ...b, saved: 0, at: 0 });
// both copies kept: decks by name (a clash keeps both, the second one renamed), duels by id, favorites and settings added together
// "Deck (2)" and "Deck" are one name when the copy was made by an earlier merge
const baseName = (a, b) => { const st = n => String(n || '').replace(/ \(\d+\)$/, ''); return st(a) === st(b) ? (st(a) === a ? a : st(b) === b ? b : st(a)) : a; };
const sameCards = (a, b) => ['main', 'extra', 'side'].every(k => JSON.stringify(a[k] || []) === JSON.stringify(b[k] || []));
// fold copies of one deck (same id and format) left by the old name-only merge back into one, keeping the newest and the name without "(n)"
function dedupeDecks(list) {
  if (!Array.isArray(list)) return list; const out = [];
  for (const d of list) {
    const at = d && d.id ? out.findIndex(x => x.id === d.id && x.fmt === d.fmt && sameCards(x, d)) : -1;   // only true copies: a copy edited on its own stays
    if (at < 0) { out.push(d); continue; }
    const keep = (d.updated || 0) > (out[at].updated || 0) ? d : out[at];
    out[at] = { ...keep, name: baseName(out[at].name, d.name) };
  }
  return out;
}
function merge(base, add, addWins) {
  const out = { ...(base || {}) }; if (!add) return out;
  const decks = [...(out['lrplay:decks'] || [])];
  for (const d of add['lrplay:decks'] || []) {
    if (decks.some(x => sameDeck(x, d))) continue;
    // the same deck (same id) changed on one side, e.g. moved into a sub folder: one deck, never a "(2)" copy (a player's report, 2026-12-16)
    const at = d.id ? decks.findIndex(x => x.id === d.id && x.fmt === d.fmt) : -1;
    // The newer save of a deck wins, whichever side has it; on a tie (a folder move) this browser's when addWins. A tab or device left open with an old
    // copy used to put it back over the newer deck the next time it saved anything at all (a player's report, 2026-12-23)
    if (at >= 0) { const by = (d.updated || 0) - (decks[at].updated || 0); if (by > 0 || (addWins && !by)) decks[at] = { ...d, name: decks[at].name === d.name ? d.name : baseName(decks[at].name, d.name) }; continue; }
    let name = d.name, n = 2; while (decks.some(x => x.name === name && x.fmt === d.fmt)) name = `${d.name} (${n++})`;
    decks.push({ ...d, name });
  }
  if (decks.length) out['lrplay:decks'] = dedupeDecks(decks);
  const byId = new Map(); for (const m of [...(out['lrplay:matches'] || []), ...(add['lrplay:matches'] || [])]) if (m && m.id && !byId.has(m.id)) byId.set(m.id, m);
  const tally = mergeTally(out['lrplay:tally'], add['lrplay:tally']); if (tally) out['lrplay:tally'] = tally;
  if (byId.size) { const ms = [...byId.values()].sort((a, b) => (b.at || 0) - (a.at || 0)); out['lrplay:matches'] = ms.slice(0, 400); if (ms.length > 400) out['lrplay:tally'] = foldInto(tally, ms.slice(400)); }
  const bo = new Map(); for (const m of [...(out['lrplay:bo3'] || []), ...(add['lrplay:bo3'] || [])]) { const k = m && (m.id || JSON.stringify(m)); if (k && !bo.has(k)) bo.set(k, m); }
  if (bo.size) out['lrplay:bo3'] = [...bo.values()];
  if (add['lrplay:gxruns']) { const g = { ...(out['lrplay:gxruns'] || {}) }; for (const [f, e] of Object.entries(add['lrplay:gxruns'])) if (e) g[f] = g[f] ? gxJoin(f, g[f], e, addWins) : e; out['lrplay:gxruns'] = g; }
  for (const k of ['lrplay:favs', 'lrplay:set', 'lrplay:sel']) if (add[k] || out[k]) out[k] = addWins ? { ...(out[k] || {}), ...(add[k] || {}) } : { ...(add[k] || {}), ...(out[k] || {}) };
  // Explicit browser imports are additive. Keep replacement semantics for
  // offline sync so removing a favorite still propagates to the account.
  if (!addWins && add['lrplay:favs']) {
    const fav = out['lrplay:favs'];
    for (const [fmt, keys] of Object.entries(add['lrplay:favs'])) {
      if (Array.isArray(keys) && Array.isArray(fav[fmt])) fav[fmt] = [...new Set([...fav[fmt], ...keys])];
    }
  }
  return out;
}
function apply(d) {
  gxApply(d && d['lrplay:gxruns']);
  for (const k of SYNC) {
    let v = d ? d[k] : null;
    if (k === 'lrplay:set') {
      const mine = parse(raw(k), {}) || {};
      v = { ...(v || {}) };
      // A legacy save without a language is not a request to switch to English.
      if (v.lang == null && mine.lang) v.lang = mine.lang;
      for (const x of LOCAL_ONLY_SET) if (mine[x] != null) v[x] = mine[x];
    }
    put(k, v == null ? null : JSON.stringify(v));
  }
}
const snapshot = () => { const o = {}; for (const k of SYNC) o[k] = raw(k); return o; };
const restore = o => { for (const k of SYNC) put(k, o ? o[k] : null); };

// every change to the saved data is written to the account a moment later (one write for a burst of changes)
const setItem = Storage.prototype.setItem, removeItem = Storage.prototype.removeItem;
const gxTouched = k => { const m = gxMatch(k); if (!m || m.uid !== st().uid) return false; const t = parse(raw(GXS), {}) || {}; t[m.f] = Date.now(); setItem.call(localStorage, GXS, JSON.stringify(t)); return true; };
Storage.prototype.setItem = function (k, v) { setItem.call(this, k, v); if (this === localStorage && !applying && (SYNC.includes(k) || gxTouched(k))) dirty(); };
Storage.prototype.removeItem = function (k) { if (this === localStorage && !applying) gxEnd(k); removeItem.call(this, k); if (this === localStorage && !applying && (SYNC.includes(k) || gxTouched(k))) dirty(); };
/* marked even before the profile has loaded: a deck saved then was left unmarked, and the account's copy overwrote it when it loaded (R-1526, Dec 11) */
/* signed out by the device, not by the player (no user at start-up, or a sign-out seen from elsewhere): edits made then still count as this
   account's, so the next sign-in keeps them instead of laying the account's older copy over them (R-1988, Dec 21) */
function dirty() { const s = st(); if (!s.uid && !s.was) return; setSt({ ...s, dirty: 1, edit: (s.edit || 0) + 1 }); if (!profile) return; pushFails = 0; clearTimeout(pushT); pushT = setTimeout(push, 2500); }
/* a save that never got through (offline, a busy server) is sent again by itself: 30 s later, then a minute, up to 5 minutes. It used to wait for
   the player's next change, so the last change before closing could stay on this device only (R-1988, Dec 23) */
let pushFails = 0;
function pushAgain() { clearTimeout(pushT); pushT = setTimeout(push, Math.min(30000 * 2 ** pushFails++, 300000)); }
async function push(tries = 0, leaving) {
  const s = st(); if (!s.uid || !profile || !auth || !auth.currentUser) return;
  clearTimeout(pushT);
  const r = await api('/save', 'PUT', { data: collect(), rev }, leaving).catch(() => null);
  if (!r || r.status === 429 || r.status >= 500) return leaving ? undefined : pushAgain();   // still marked dirty, so a reload sends it too
  // A previous PUT can complete after a second edit or even after signing out.
  const now = st();
  if (now.uid !== s.uid || auth?.currentUser?.uid !== s.uid) return;
  if (r.status === 200) {
    if (r.rev < now.rev) return;
    rev = r.rev;
    setSt({ ...now, rev, dirty: now.edit === s.edit ? 0 : now.dirty }); pushFails = 0;
    return;
  }
  if (r.status === 409 && tries < 3) { const g = await api('/save');
    if (g.status !== 200 || st().uid !== s.uid || auth?.currentUser?.uid !== s.uid) return;
    if ((g.rev || 0) < (st().rev || 0)) return;
    rev = g.rev || 0; apply(merge(g.data, collect(), true)); return push(tries + 1); }
}
/* a save made just before the tab closed was sent with a plain request the browser cancels on close, so other devices never got it (R-1526,
   Dec 11): send it with keepalive, and when the page is hidden too (phones and tab switches often never fire pagehide) */
addEventListener('pagehide', () => { if (st().dirty) push(0, true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && st().dirty) push(0, true); });

/* The account's copy was only fetched when the game loaded, so a phone app or a tab left open never showed a deck saved on another device until it was
   loaded again (a player's report, R-2804, 2026-12-28). Coming back to the game, or opening one of the screens below, asks for it again, at most once a
   minute and never over changes waiting here. Settings and the last picks stay this device's: the game holds those in memory. */
let caughtAt = 0, catching = false;
async function catchUp() {
  const s = st(), calm = () => ['title', 'deck', 'profile', 'online'].includes(G.cur()) && !document.hidden && !st().dirty;
  if (catching || !s.uid || !profile || user?.uid !== s.uid || !auth?.currentUser || Date.now() - caughtAt < 60000 || !calm()) return;
  catching = true; caughtAt = Date.now();
  try {
    const g = await api('/save'), now = st();
    if (g.status !== 200 || !g.data || now.uid !== s.uid || auth?.currentUser?.uid !== s.uid || now.edit !== s.edit || (g.rev || 0) <= (now.rev || 0) || !calm()) return;
    const mine = collect(), had = JSON.stringify(mine['lrplay:decks'] || []);
    apply({ ...g.data, 'lrplay:set': mine['lrplay:set'], 'lrplay:sel': mine['lrplay:sel'] });
    rev = g.rev; setSt({ ...now, rev });
    if (JSON.stringify(g.data['lrplay:decks'] || []) !== had) dispatchEvent(new Event('lr:decks'));
  } catch (e) { /* offline: asked again next time */ } finally { catching = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
addEventListener('lr:show', () => setTimeout(catchUp, 0));

/* ---------- owned items (Collection, 1.95; js/owned.js) ----------
   Their own row on the account (GET/PUT /owned), apart from the save above. Signed in: on sign-in and on load the account's copy is merged
   with this browser's (mergeOwned: every item from both, the earlier date, the latest worn picks), kept here, and written back if the
   account's copy was missing something; then every change is written 3 s later. Nothing waits on it and a failure is silent: the next
   change tries again (a full load and merge if the first load never landed, so a write never drops items only the account has). */
let ownT = 0, ownReady = false, ownApplying = false;
async function ownedSync() {
  if (!st().uid || !profile || !auth || !auth.currentUser) return;
  try {
    const g = await api('/owned'); if (g.status !== 200) return;
    const local = ownedCopy();
    // sleeves bought with a guest's tickets stay with the guest, as their cards do; this account's own purchases are in its Cards state
    const cs = parse(raw('lr:cards:2:' + st().uid), null) || {}, mine = { sleeve: cs.sleeves || [], board: cs.boards || [] };
    for (const [key, x] of Object.entries(local.items)) if (mine[x.kind] && x.src === 'tickets' && !mine[x.kind].includes(x.id) && !g.data?.items?.[key]) delete local.items[key];
    const merged = mergeOwned(local, g.data);
    if (!sameOwned(merged, ownedCopy())) { ownApplying = true; try { replaceOwned(merged); } finally { ownApplying = false; } }
    ownReady = true;
    if (!g.data || !sameOwned(merged, g.data)) await ownedPush();
  } catch (e) { /* offline or the server is down: tried again on the next change */ }
}
async function ownedPush() {
  if (!st().uid || !profile || !auth || !auth.currentUser) return;
  clearTimeout(ownT);
  try { await api('/owned', 'PUT', { data: cleanOwned(ownedCopy()) }); } catch (e) { /* next change tries again */ }
}
addEventListener('lr:owned', () => { if (ownApplying || !st().uid || !profile) return; clearTimeout(ownT); ownT = setTimeout(() => (ownReady ? ownedPush() : ownedSync()), 3000); });
// on sign-out and account delete this browser goes back to the items it had before the first sign-in here, like the decks (no copy kept: leave them)
const ownedRestore = () => { const b = raw(OWN_BACKUP); if (b != null) put(OWNED, b === 'none' ? null : b); put(OWN_BACKUP, null); ownReady = false; };

/* ---------- signing in, start to finish ---------- */
// after Firebase says who it is: the profile, the username step, the one-time import, then this browser shows the account's data
async function afterSignIn(u) {
  user = u; const me = await api('/me');
  if (me.status === 404) {
    if (A.provider(u) === 'password' && !u.emailVerified) return verifyStep();
    return nameStep();
  }
  if (me.status !== 200) throw new Error(me.error || 'Couldn\'t reach your account.');
  profile = me.profile; founderKeep(); rpLoad(true); const r = await loadSave(true); ownedSync(); return r;
}
async function loadSave(first) {
  // Read dirty after the GET so edits made while loading are included.
  caughtAt = Date.now();
  const owner = user.uid, g = await api('/save'), s = st();
  if (user?.uid !== owner || !profile) return;
  if (g.status !== 200) throw new Error(g.error || 'Couldn\'t load your account.');
  // A save in this or another tab can finish while the reload request is in flight.
  // Never overwrite that device's acknowledged decks with an older snapshot.
  const stale = s.uid === owner && (g.rev || 0) < (s.rev || 0);
  // asked once per profile, not per login: a deleted and remade profile keeps its Firebase login, and must be asked again (Zack, 2026-12-03)
  const local = collect(), asked = parse(raw(ASKED), {}), uid = user.uid, ak = uid + ':' + (profile.created || '');
  /* the same account signing back in on this device (it was set to signed out without the player choosing to, s.was) is not a new
     device: its decks are this browser's, not something to replace with the account's copy (R-1988, Dec 21: decks built here vanished on
     the next sign-in, and the account never got them) */
  const mine = s.uid === uid || s.was === uid, newHere = !mine;
  if (newHere && !raw(BACKUP)) put(BACKUP, JSON.stringify(snapshot()));   // what this browser had before any account, put back on sign out
  if (newHere && raw(OWN_BACKUP) == null) put(OWN_BACKUP, raw(OWNED) ?? 'none');   // the owned items too (1.95)
  rev = stale ? s.rev : (g.rev || 0); let data = stale ? local : g.data, changed = false;
  let rest = false;   // the cards, XP and Gauntlet run move once this browser counts as signed in
  if (newHere && !asked[ak] && (!isEmpty(local) || guestRest())) {
    asked[ak] = 1; put(ASKED, JSON.stringify(asked));
    if (await importStep(local)) { data = merge(data, local, false); changed = rest = true; }
  }
  if (mine && s.dirty) { data = merge(data, local, true); changed = true; }   // changes this device made offline
  if (data && Array.isArray(data['lrplay:decks'])) { const dd = dedupeDecks(data['lrplay:decks']); if (dd.length !== data['lrplay:decks'].length) { data = { ...data, 'lrplay:decks': dd }; changed = true; } }
  setSt({ uid, name: profile.username, rev, dirty: changed ? 1 : 0, edit: newHere ? 0 : s.edit });
  const before = JSON.stringify(collect());
  apply(data || {});
  if (changed) { await push(); }
  if (rest) await moveRest(Date.now() - Date.parse(profile.created) < 60 * 60e3);
  try { await api('/me/link-duels', 'POST', { pid: raw('lrplay:pid') || '' }); } catch (e) { /* best effort */ }
  paint(); closeDlg();
  // the game reads decks and settings when it starts, so a changed copy loads by starting again (on the home screen only; once a visit)
  if (JSON.stringify(collect()) !== before && !sessionStorage.getItem('acct:reloaded')) { sessionStorage.setItem('acct:reloaded', '1'); reloadSoon(first ? `Signed in as ${profile.username}` : ''); }
  else if (first) G.toast(`Signed in as ${profile.username}`);   // a plain sign-in, no welcome screen (Zack, 2026-12-03: "we can scrap that welcome animation")
}
function reloadSoon(msg) {
  if (msg) sessionStorage.setItem('acct:toast', msg);
  // never while a pop-up is open (the version pop-up marks itself seen when it opens; a reload under it lost it for good. Zack, 2026-12-08)
  const go = async () => { if ((G.cur() === 'title' || G.cur() === 'settings' || G.cur() === 'profile') && !document.querySelector('.cfdlg, .dlg, #stTip')) {
    G.S && G.S.silence && G.S.silence(); location.reload(); } else setTimeout(go, 1500); };
  go();
}
async function signOut() {
  if (!(await G.ask('Sign out? Your decks and stats stay on your account. This browser goes back to what it had saved before.', 'Sign out'))) return;
  clearTimeout(pushT); if (st().dirty) await push();
  if (ownT) { clearTimeout(ownT); await (ownReady ? ownedPush() : ownedSync()); }   // an owned item from the last few seconds reaches the account first
  try { await A.signOut(); } catch (e) {}
  restore(parse(raw(BACKUP), null)); put(BACKUP, null); ownedRestore(); setSt(null); user = profile = null;
  sessionStorage.setItem('acct:toast', 'Signed out'); location.reload();
}
async function deleteAccount() {
  const name = profile.username;
  const typed = await typeName(name); if (!typed) return;
  // the sign-in goes first: Firebase only deletes a sign-in from the last few minutes, and when it refused, the profile was already gone
  // and the email stayed taken with no profile (a player's report, 2026-12-03). A refusal now leaves everything in place.
  const tok = await auth.currentUser.getIdToken().catch(() => null);
  if (!tok) return G.toast('Couldn\'t delete it. Try again.');
  const local = msg => { restore(parse(raw(BACKUP), null)); put(BACKUP, null); ownedRestore(); setSt(null); user = profile = null; sessionStorage.setItem('acct:toast', msg); location.reload(); };
  try { await A.remove(); } catch (x) {
    if (x && x.code === 'auth/requires-recent-login') { try { await A.signOut(); } catch (e) {} return local('For safety, sign in again, then delete your account from Account'); }
    return G.toast(errText(x));
  }
  const del = () => fetch(API + '/me', { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } }).then(r => r.status).catch(() => 0);
  if ((await del()) !== 200) await del();   // the token still works for a while after the sign-in is gone
  local('Your account was deleted');
}

/* ---------- the windows ---------- */
let dlg = null, veil = null;
function openDlg(html, cls = '', locked) {
  closeDlg(true); document.querySelectorAll('.dlg.acct, .acctveil').forEach(x => x.remove());
  veil = document.createElement('div'); veil.className = 'veil acctveil';
  dlg = document.createElement('div'); dlg.className = 'pn dlg acct ' + cls; dlg.innerHTML = html;
  G.stage.append(veil, dlg);
  if (!locked) { veil.onclick = () => closeDlg(); G.phoneSheet(dlg, () => closeDlg()); }
  else if (G.MOBILE) G.phoneSheet(dlg, () => {});
  dlg.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !locked) closeDlg(); });
  const f = dlg.querySelector('input'); if (f && !G.PHONE) setTimeout(() => f.focus(), 60);
  return dlg;
}
function closeDlg(now) { if (!dlg) return; const d = dlg, v = veil; dlg = veil = null; if (now) { d.remove(); v.remove(); } else { d.classList.add('out'); v.remove(); setTimeout(() => d.remove(), 170); } }
/* show or hide what you typed in any password box (Discord #suggestions, 2026-12-11: "would help people signing back in"); one listener for every dialog */
const PEEK = '<button class="apeek" type="button" aria-label="Show password" aria-pressed="false"><svg><use href="#i-eye"/></svg></button>';
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.apeek'); if (!b) return; e.preventDefault(); const inp = b.parentNode.querySelector('input'); if (!inp) return;
  const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  b.querySelector('use').setAttribute('href', show ? '#i-eyeoff' : '#i-eye'); inp.focus({ preventScroll: true }); try { const n = inp.value.length; inp.setSelectionRange(n, n); } catch (_) {} });
const fld = (id, lab, o = {}) => `<label class="fld"><span>${lab}</span><div class="in">${ic(o.ic)}<input id="${id}" type="${o.type || 'text'}" ${o.ac ? `autocomplete="${o.ac}"` : ''} placeholder="${o.ph || ''}" ${o.max ? `maxlength="${o.max}"` : ''} autocapitalize="off" spellcheck="false">${o.type === 'password' ? PEEK : ''}<i class="st"></i></div><small>${o.help || ''}</small></label>`;
const key = (lab, o = {}) => `<button class="akey${o.pri ? ' pri' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.d ? `data-a="${o.d}"` : ''} type="button">${o.ic ? ic(o.ic) : ''}<span>${lab}</span></button>`;
const head = (t, x = true) => `<div class="ahd"><b>${t}</b>${x && !G.MOBILE ? `<button class="ax" data-a="close" aria-label="Close" type="button">${ic('x')}</button>` : ''}</div>`;
const fieldState = (inp, state, msg) => { const w = inp.closest('.fld'); w.classList.toggle('err', state === 'err'); w.classList.toggle('ok', state === 'ok');
  w.querySelector('.st').innerHTML = state === 'err' ? ic('alert') : state === 'ok' ? ic('check') : ''; if (msg != null) w.querySelector('small').textContent = msg; };
const busy = (b, on, lab) => { if (!b) return; b.disabled = on; if (lab) b.querySelector('span').textContent = lab; };
// one box for the age rule and the terms (Zack, 2026-12-03: "let's not do 2 checkboxes"); TERMS is the date on learnretro.com/terms,
// saved on the profile. Asked only when a profile is made, never of guests or existing profiles (Zack, 2026-12-03: "the terms only
// need to be agreed to if they're creating a profile")
const TERMS = '2026-12-03', TERMS_URL = 'https://learnretro.com/terms/', PRIV_URL = 'https://learnretro.com/privacy/';
const agreeBox = (txt = 'I\'m 13 or older and agree to the') => `<label class="abox"><input type="checkbox" id="aAge"><i>${ic('check')}</i><span>${txt} <a href="${TERMS_URL}" target="_blank" rel="noopener">Terms of Service</a> and <a href="${PRIV_URL}" target="_blank" rel="noopener">Privacy Policy</a></span></label>`;
const AGREE_ERR = 'Tick the box to agree first.';
const errLine = (d, t) => { const e = d.querySelector('.aerr'); e.textContent = t || ''; e.hidden = !t; };

function signInDlg(mode = 'in') {
  G.S.play('click');
  const up = mode === 'up';
  const d = openDlg(`${head(up ? 'Create your account' : 'Sign in')}<div class="abd">
    ${key('Continue with Google', { ic: 'google', d: 'google', cls: 'wide' })}<div class="aor">or with email</div>
    ${fld('aEmail', 'Email', { ic: 'mail', type: 'email', ac: 'email', ph: 'you@example.com', help: up ? 'Private. Never shown to other players.' : '' })}
    ${fld('aPw', 'Password', { ic: 'lock', type: 'password', ac: up ? 'new-password' : 'current-password', help: up ? 'At least 8 characters' : '' })}
    ${up ? agreeBox() : `<div class="aright"><button class="alink" data-a="forgot" type="button">Forgot password?</button></div>`}
    <p class="aerr" hidden></p>
    ${key(up ? 'Create account' : 'Sign in', { pri: 1, d: 'go', cls: 'wide' })}
    ${up ? '<p class="amute sm">Next: check your email, then pick your username.</p>' : ''}
    <p class="amute ctr">${up ? 'Have an account? <button class="alink" data-a="in" type="button">Sign in</button>' : 'New here? <button class="alink" data-a="up" type="button">Create an account</button>'}</p>
    ${up ? '' : '<p class="amute foot">No account? You can keep playing. Your decks and stats stay in this browser.</p>'}${DEMO ? key('Back to the preview player', { ic: 'user', d: 'demo', cls: 'wide' }) : ''}</div>`, 'signin');
  d.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'close') return closeDlg();
    if (a === 'demo') { put(DEMOKEY, null); return location.reload(); }
    if (a === 'in' || a === 'up') return signInDlg(a);
    const email = d.querySelector('#aEmail').value.trim(), pw = d.querySelector('#aPw').value;
    /* Forgot password: one tap sends one email. The button is locked while it sends and for 60 s after, and says so, so repeated taps can't
       send a pile of emails or leave the player unsure it worked (a player's report, R-1737, 2026-12-13) */
    if (a === 'forgot') { if (b.disabled) return; if (!email) return errLine(d, 'Type your email above first.'); const was = b.textContent; b.disabled = true; b.textContent = 'Sending...';
      try { await loadAuth(); await A.reset(email); errLine(d, ''); b.textContent = 'Reset link sent. Check your email'; G.toast('If that email has an account, a reset link is on its way.'); setTimeout(() => { if (b.isConnected) { b.disabled = false; b.textContent = was; } }, 60000); }
      catch (x) { b.disabled = false; b.textContent = was; errLine(d, errText(x)); } return; }
    // Continue with Google skips the box here: the username step asks for it (Zack, 2026-12-10: "it already does that when creating a username")
    if (a === 'go') {
      if (!email) return errLine(d, 'Type your email.'); if (pw.length < (up ? 8 : 1)) return errLine(d, up ? 'Use at least 8 characters.' : 'Type your password.');
      if (up && !d.querySelector('#aAge').checked) return errLine(d, AGREE_ERR);
    }
    G.S.play('click'); errLine(d, ''); busy(b, true);
    try {
      await loadAuth(); watch();
      if (a === 'google') await A.google();
      else if (up) { await A.signUp(email, pw); await A.verifyMail(); }
      else await A.signIn(email, pw);
      if (up && a !== 'google') sessionStorage.setItem('acct:age13', '1');   // email sign-up ticked it on this form; Google players tick it on the username step
      await afterSignIn(auth.currentUser);
    } catch (x) { if (dlg === d) { busy(b, false); errLine(d, errText(x)); } }
  };
  d.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') d.querySelector('[data-a="go"]').click(); }));
}
function verifyStep() {
  const em = user.email || '', masked = em.replace(/^(.)[^@]*/, (m, c) => c + '•••');
  const d = openDlg(`<div class="abd ctr verify"><div class="aring">${ic('mail')}</div><b class="abig">Check your email</b>
    <p class="amute">We sent a link to <b>${esc(masked)}</b>. Open it, then come back here to pick your username.</p><p class="amute sm">It comes from Learn Retro (an address ending in @mail.learnretro.com) and can take a few minutes. Not there? Check your spam or junk folder.</p><p class="aerr" hidden></p>
    ${key('I verified it', { pri: 1, d: 'done', cls: 'wide' })}<p class="amute sm">No email? <button class="alink" data-a="again" type="button">Send it again</button> · <button class="alink" data-a="change" type="button">Use another email</button></p></div>`, 'verify', true);
  d.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; G.S.play('click');
    if (b.dataset.a === 'again') { try { await A.verifyMail(); G.toast('Sent. Check your inbox and spam folder.'); } catch (x) { errLine(d, errText(x)); } return; }
    if (b.dataset.a === 'change') { try { await A.remove(); } catch (x) { await A.signOut().catch(() => {}); } return signInDlg('up'); }
    busy(b, true, 'Checking…');
    try { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); if (!auth.currentUser.emailVerified) { busy(b, false, 'I verified it'); return errLine(d, 'Not verified yet. Open the link in the email, then try again.'); } await afterSignIn(auth.currentUser); }
    catch (x) { busy(b, false, 'I verified it'); errLine(d, errText(x)); }
  };
}
function nameStep(rename) {
  const d = openDlg(`${head(rename ? 'Change your username' : 'Pick a username', !!rename)}<div class="abd"><p class="amute">${rename ? 'You can change it once every 30 days.' : 'This is the name other players will see. You can change it once every 30 days.'}</p>
    ${fld('aName', 'Username', { ic: 'user', max: 20, ph: 'Your username', ac: 'username' })}
    ${!rename && !sessionStorage.getItem('acct:age13') ? agreeBox() : ''}
    <p class="amute sm">3 to 20 letters, numbers or underscores. Names that break our rules aren't allowed.</p><p class="aerr" hidden></p>
    ${key(rename ? 'Save' : 'Continue', { pri: 1, d: 'go', cls: 'wide' })}</div>`, 'name', !rename);
  const inp = d.querySelector('#aName'); let t = 0, okName = '';
  if (rename) inp.value = profile.username;
  inp.addEventListener('input', () => { okName = ''; clearTimeout(t); const v = inp.value.trim(); if (!v) return fieldState(inp, '', '');
    if (v.length < 3) return fieldState(inp, 'err', 'Use 3 to 20 characters.'); if (!/^[A-Za-z0-9_]+$/.test(v)) return fieldState(inp, 'err', 'Use only letters, numbers and _ (no spaces).');
    t = setTimeout(async () => { const r = await api('/username?name=' + encodeURIComponent(v)).catch(() => null); if (inp.value.trim() !== v || !r) return;
      if (rename && v.toLowerCase() === profile.username.toLowerCase()) return fieldState(inp, '', 'That\'s your name now.');
      if (r.ok) { okName = v; fieldState(inp, 'ok', 'Available.'); } else fieldState(inp, 'err', r.reason); }, 350); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') d.querySelector('[data-a="go"]').click(); });
  d.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'close') return closeDlg();
    const v = inp.value.trim(); if (!v) return errLine(d, 'Pick a username first.');
    const age = d.querySelector('#aAge'); if (age && !age.checked) return errLine(d, AGREE_ERR);
    G.S.play('click'); errLine(d, ''); busy(b, true);
    const r = await (rename ? api('/me/username', 'POST', { username: v }) : api('/me', 'POST', { username: v, age13: true, terms: TERMS })).catch(() => ({ error: 'No connection. Try again.' }));
    if (!r.profile) { busy(b, false); fieldState(inp, 'err'); return errLine(d, r.error || 'Couldn\'t save it. Try again.'); }
    profile = r.profile; setSt({ ...st(), name: profile.username });
    if (rename) { closeDlg(); paint(); renderProfile(); return G.toast('Username changed'); }
    try { localStorage.setItem('lrplay:welcome', '1'); } catch (x) {}   // the welcome note from Zack shows once on the home screen (game.js)
    try { await loadSave(true); closeDlg(); } catch (x) { busy(b, false); errLine(d, errText(x)); }
  };
}
// what this browser earned signed out besides its saves: cards, tickets, packs, XP and Gauntlet runs ("everything should transfer over", Zack, 2026-12-22)
const gxGuest = () => Object.keys(localStorage).filter(k => (k.startsWith('lrplay:gauntlet:') || k.startsWith('lrplay:adventure:')) && !k.includes(':user:') && raw(k) !== 'null');
function guestRest() {
  let c = null, xp = 0, gx = 0;
  try { c = window.lrCards && window.lrCards.guest(); if (c && st().uid && window.lrCards.peek().guestIn) c = null; } catch (e) {}
  try { xp = self.lrGuestXP ? self.lrGuestXP() : 0; } catch (e) {}
  const uid = st().uid; gx = GXF.filter(f => f !== 'srbook' && raw(gxBase(f)) && !(uid && raw(gxKey(f, uid)))).length;
  return c || xp || gx ? { c, xp, gx } : null;
}
async function moveRest(isNew) {
  let no = null; const uid = st().uid;
  for (const k of gxGuest()) { const to = k + ':user:' + encodeURIComponent(uid); if (raw(to) == null) try { localStorage.setItem(to, raw(k)); } catch (e) { if (makeRoom()) try { localStorage.setItem(to, raw(k)); continue; } catch (x) {} no = e; } }   // a run the account already has stays
  try { if (window.lrCards && window.lrCards.guest()) await window.lrCards.moveGuest(); } catch (e) { no = e; }
  if (!isNew && self.lrMoveXP) try { await self.lrMoveXP(); } catch (e) { no = no || e; }   // a new account's XP moves by itself (js/ranks.js)
  if (st().dirty) await push();
  if (no) G.toast(noMove(no), 8000);
  return no ? noMove(no) : '';
}
/* why it didn't move, in words a player can act on or report. The old line gave no reason, and the reload right after wiped it off the screen
   ("nothing happens", a player's Discord report, 2026-12-28) */
const isFull = e => !!e && (/quota/i.test(e.name || '') || e.code === 22);
const noMove = e => isFull(e) ? 'This browser is out of room for saved data, so some progress did not move. Finish your paused duels, then transfer again.'
  : e && e.limited ? 'Some progress did not move because the server is busy. Wait a few minutes, then transfer again.'
  : `Some progress did not move${e && e.status ? ` (error ${e.status})` : ''}. Try Transfer saved progress in Profile, Account.`;
function importStep(local, again) {
  return new Promise(res => {
    const n = (k, f) => { const v = local[k]; return v ? f(v) : 0; };
    const decks = n('lrplay:decks', v => v.length), favs = n('lrplay:favs', v => Object.values(v).reduce((a, x) => a + (Array.isArray(x) ? x.length : x ? 1 : 0), 0)), duels = n('lrplay:matches', v => v.length);
    const rows = [['cards', 'Decks', decks ? `${decks} deck${decks > 1 ? 's' : ''}` : ''], ['star', 'Favorites', favs || ''], ['chart', 'Duels and stats', duels ? `${duels} duel${duels > 1 ? 's' : ''}` : ''], ['cog', 'Settings', '']], g = guestRest(), nf = (n, w) => n ? `${n.toLocaleString()} ${w}${n > 1 ? 's' : ''}` : '';
    if (g && g.c) rows.unshift(['cards', 'Cards and sleeves', nf(g.c.cards + g.c.more, 'item')], ['star', 'Tickets and packs', [nf(g.c.tickets, 'ticket'), nf(g.c.packs, 'pack')].filter(Boolean).join(', ')]);
    if (g && g.xp) rows.push(['chart', 'XP', g.xp.toLocaleString()]);
    if (g && g.gx) rows.push(['chart', 'Gauntlet', nf(g.gx, 'run')]);
    const d = openDlg(`${head(again ? 'Transfer saved progress?' : 'Bring your progress?', false)}<div class="abd"><p class="amute">This browser has saved progress. Add it to your account so it's on every device.</p>
      <div class="alist">${rows.filter(r => r[2] || r[1] === 'Settings').map(([i, a, b]) => `<div class="arow"><i class="tick">${ic('check')}</i>${ic(i)}<span>${a}</span><em>${b}</em></div>`).join('')}</div>
      <div class="a2">${key('Not now', { d: 'no' })}${key(again ? 'Transfer' : 'Bring them in', { pri: 1, d: 'yes', ic: 'cloud' })}</div><p class="amute sm">${again ? 'Added to what your account already has.' : 'Asked once. You can do it later from Profile, Account.'}${g && g.c ? ' Cards, tickets and packs move once and can\'t be traded.' : ''} Your browser copy stays as it is.</p></div>`, 'import', true);
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; G.S.play('click'); closeDlg(true); res(b.dataset.a === 'yes'); };
  });
}
// Profile, Duels: bring in this browser's own decks and stats any time (Zack, 2026-12-03: "offer an option... to sync browser data, just in
// case"). Signed in, the browser shows the account's copy, so "this browser's" is the copy it had before signing in (BACKUP).
function browserData() {
  const b = parse(raw(BACKUP), null); if (!b) return {};
  const o = {}; for (const k of SYNC) { const v = parse(b[k], null); if (v != null) o[k] = v; }
  if (o['lrplay:set']) { o['lrplay:set'] = { ...o['lrplay:set'] }; for (const k of LOCAL_ONLY_SET) delete o['lrplay:set'][k]; }
  return o;
}
async function syncBrowser() {
  const local = browserData();
  if (isEmpty(local) && !guestRest()) return G.toast('This browser had nothing saved before you signed in.');
  if (!(await importStep(local, true))) return;
  let no = ''; try { apply(merge(collect(), local, false)); await push(); } catch (e) { no = noMove(e); }   // the cards, packs and XP still move when the decks don't fit here
  no = await moveRest(false) || no; reloadSoon(no || 'Your progress from this browser was added');
}
function typeName(name) {
  return new Promise(res => {
    const d = openDlg(`${head('Delete your account?')}<div class="abd"><p class="amute">This deletes your profile and everything saved to it. It can't be undone. This browser keeps what it had before you signed in.</p>
      ${fld('aDel', `Type ${esc(name)} to confirm`, { ic: 'user', max: 20 })}<p class="aerr" hidden></p>
      <div class="a2">${key('Cancel', { d: 'no' })}${key('Delete my account', { pri: 1, d: 'yes', ic: 'trash', cls: 'danger' })}</div></div>`, 'del');
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'close' || b.dataset.a === 'no') { closeDlg(); return res(false); }
      if (d.querySelector('#aDel').value.trim() !== name) return errLine(d, 'The name doesn\'t match.'); closeDlg(true); res(true); };
  });
}

/* ---------- the header key, the Settings row and the profile page ---------- */
const initials = n => (n.replace(/[^A-Za-z0-9]/g, '').slice(0, 2) || '?').toUpperCase();
/* Profile pictures (Zack, 2026-12-04: "only of Yu-Gi-Oh card artwork... I don't want to give them the ability to upload a photo"; picked A,
   game-design's spec notes/sessions/game-design/specs/profile-picture.md, mock-ups play/mockups/pfp/): any card's art as a round crop.
   Saved as the card id in lrplay:pfp, which syncs with the account like the decks (guests keep it in this browser). No pick = initials. */
const pfpGet = () => { try { const v = localStorage.getItem('lrplay:pfp'); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const pfpSet = id => { try { if (id) localStorage.setItem('lrplay:pfp', JSON.stringify(String(id))); else localStorage.removeItem('lrplay:pfp'); } catch (e) {}
  // the leaderboards show it too (1.90): the server keeps a copy, signed in only
  if (st().uid && auth && auth.currentUser) api('/me/pfp', 'POST', { pfp: id ? String(id) : null }).catch(() => {}); };
// the badge: the picture when there is one, else the initials (or the guest icon)
const avatar = (cls, name, guest) => { const id = pfpGet(), sty = id && G && G.pfp ? G.pfp.style(id) : '';
  return !guest && lrFdr.on() ? `<span class="${cls} pfimg" ${lrFdr.ring(40)}>${lrFdr.pic(sty)}</span>` : sty ? `<span class="${cls} pfimg" style="${sty}"></span>` : guest ? `<span class="${cls} anon">${ic('user')}</span>` : `<span class="${cls}">${esc(initials(name))}</span>`; };
function paint() {
  const s = st(), name = profile ? profile.username : s.name, on = !!(s.uid && name);
  const html = on ? `${avatar('abadge', name)}<span class="anm">${lrFdr.name(lrFdr.me(), esc(name))}</span>` : `<span class="abadge anon">${ic('user')}</span><span class="anm">Sign in</span>`;
  for (const b of document.querySelectorAll('.acctk')) { b.innerHTML = html; b.classList.toggle('in', on); b.title = on ? 'Your profile (' + name + ')' : 'Sign in or create an account'; b.setAttribute('aria-label', b.title); }
  self.lrBarSync?.();
  document.documentElement.classList.toggle('lrin', !!s.uid);   // signed in: the "Create a profile to save your decks" lines (.savecta) hide
  dispatchEvent(new Event('lr:acct'));   // ranks.js puts the rank frame and level on the key
  if (G && G.cur && G.cur() === 'profile') renderProfile();
  const row = $('#setAcct'); if (row) row.innerHTML = `<div class="sah">Account</div><div class="sar"><div><b>${on ? esc(name) : 'Signed out'}</b><small${on ? '' : ' class="savecta" role="button" tabindex="0"'}>${on ? 'Signed in · saved to your account' : 'Create a profile to save your decks on every device.'}</small></div>${key(on ? 'Profile' : 'Sign in', { pri: !on, d: on ? 'profile' : 'signin' })}</div>`;
}
let pfFmt = 'all', pfTab = 'overview';
(self.lrTabs = self.lrTabs || {}).profile = { get: () => pfTab, set: x => { pfTab = x; }, first: () => 'overview' };
/* the profile page (Zack, 2026-12-03, picked from three each; play/mockups/profiles/profile-v3.html ?v=final and ?v=wc).
   Phones: a player card (record and win rate ring) over three tabs, Overview, Duels and Account. Web: a left menu (Overview,
   Duels and replays, Decks, Account) beside the open section. Badges join later as another tab, never a bottom tab. */
const LVN = ['Beginner', 'Intermediate', 'Advanced', 'Tournament'];
function pfStats(ms) {
  const W = m => m.result === 'win';
  // record and best streak count a best-of-three as one result, like the Stats screen (a player's report on Discord, 2026-12-06)
  const U = []; for (const m of ms) { const last = U[U.length - 1];
    if (m.mid && last && last.mid === m.mid) continue;
    if (!m.mid) { U.push(m); continue; } const sc = m.mscore || [0, 0]; if (Math.max(sc[0], sc[1]) < 2) { U.push({ mid: m.mid, result: 'open' }); continue; }
    U.push({ mid: m.mid, result: sc[0] > sc[1] ? 'win' : 'loss' }); }
  const UD = U.filter(u => u.result !== 'open'), wins = UD.filter(W).length, losses = UD.filter(u => u.result === 'loss').length;
  let best = 0, run = 0; for (const m of [...UD].reverse()) { if (W(m)) best = Math.max(best, ++run); else run = 0; }
  const grp = k => { const g = new Map(); for (const m of ms) { const x = k(m); if (!g.has(x)) g.set(x, { n: 0, w: 0, l: 0, key: x, fmt: m.fmt }); const v = g.get(x); v.n++; if (W(m)) v.w++; else if (m.result === 'loss') v.l++; } return [...g.values()]; };
  return { n: ms.length, rec: UD.length, wins, losses, best, last: ms.slice(0, 10).map(W), last20: ms.slice(0, 20), W,
    decks: grp(m => m.you).sort((a, b) => b.n - a.n || b.w / b.n - a.w / a.n),
    levels: grp(m => G.levelName(m.level)).sort((a, b) => LVN.indexOf(a.key) - LVN.indexOf(b.key)),
    fmts: FMTS.map(f => { const x = ms.filter(m => m.fmt === f); return { f, n: x.length, w: x.filter(W).length, l: x.filter(m => m.result === 'loss').length }; }) };
}
/* the page (approved pictures 2026-12-22, play/mockups/refresh, views PR and PO): dark panes with folder tabs. Computers: you across the top, one
   box under it with the tabs (play/mockups/profile-one, 2026-12-22). Phones: Overview lists Rewards, Account and Settings; the top Back key returns from those to Overview (pfBack). */
const PF = { edit: false, last: '' };
const pfBtn = (l, i, a, cls = '') => `<button type="button" class="b ${cls}" data-a="${a}">${i ? pic(i, 18) : ''}<span>${l}</span></button>`;
const pfRow = (i, a, sub, attr) => `<button type="button" class="rw go" ${attr}>${pic(i, 22)}<div class="wh"><b>${a}</b><span class="lv">${sub}</span></div><span class="cv">${pic('chev', 18)}</span></button>`;
const pfSay = t => `<p class="say">${t}</p>`;
function renderProfile() {
  const host = $('#pfPz'); if (!host) return;
  const s = st(), guest = !s.uid, M = G.MOBILE;
  if (pfTab === 'settings' || pfTab === 'decks' || pfTab === 'friends') pfTab = 'overview';
  if (guest && M && ['account', 'rewards'].includes(pfTab)) pfTab = 'overview';   // phones list these two only once signed in
  if (pfTab === 'reports' && !MYREP) pfTab = 'overview';
  const name = guest ? 'Guest' : (profile ? profile.username : s.name) || 'Player', since = profile && !guest ? new Date(profile.created) : null;
  const fp = guest ? {} : lrFdr.me();   // the Founder (js/founder-look.js)
  const all = G.MATCHES(), ms = all.filter(m => pfFmt === 'all' || m.fmt === pfFmt), F = pfStats(ms);
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0, pctS = (a, b) => b ? pct(a, b) + '%' : '-';
  const sect = (t, inner, right = '') => `<div class="sect"><div class="cpr">${cap(t)}${right}</div>${inner}</div>`;
  const tile = (v, l) => `<div class="bx"><b data-lg="run">${v}</b><small>${l}</small></div>`;
  const tbl = (h, L) => `<div class="tw2"><table><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${L.map(r => `<tr><td>${esc(r.t)}</td><td>${r.n}</td><td>${r.w}-${r.l}</td><td><span class="wr"><i style="width:${pct(r.w, r.n)}%"></i></span>${pctS(r.w, r.n)}</td></tr>`).join('')}</table></div>`;
  const H = ['', 'Duels', 'Won-lost', M ? 'Win %' : 'Win rate'];
  const fmtT = tbl(H, F.fmts.map(x => ({ ...x, t: fmtName(x.f) }))), lvlT = F.levels.length ? tbl(H, F.levels.map(x => ({ ...x, t: x.key }))) : pfSay('Duel the computer and your record at each level shows here.');
  const deckT = F.decks.length ? tbl(H, F.decks.slice(0, 4).map(x => ({ ...x, t: x.key }))) : pfSay('Your decks show here once you play.');
  const rows = []; for (const m of ms) { const l = rows[rows.length - 1]; if (m.mid && l && l.mid === m.mid) { l.games.push(m); continue; } rows.push(m.mid ? { mid: m.mid, games: [m] } : m); }
  const when = t => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? 'Today' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  const line = r => { const m = r.games ? r.games[0] : r, sc = r.games ? (m.mscore || [0, 0]) : null, res = r.games ? (sc[0] > sc[1] ? 'W' : sc[0] < sc[1] ? 'L' : 'D') : (m.result === 'win' ? 'W' : m.result === 'loss' ? 'L' : 'D');
    return `<div class="rw dl"><span data-lg="wl" class="wl ${res}">${res}</span><div class="wh"><b>${esc(m.you)} vs ${esc(m.cpu)}</b><span class="lv">${sc ? `${sc[0]}-${sc[1]} · ` : ''}${fmtName(m.fmt)} · ${esc(G.levelName(m.level))} · ${r.games ? r.games.length + ' games' : m.turns + ' turns'} · ${when(m.at)}</span></div><button type="button" class="b ${M ? 'i' : 's'}" data-a="watch" data-m="${esc(m.id)}" aria-label="Watch the replay">${pic('play', M ? 18 : 15)}${M ? '' : 'Watch'}</button></div>`; };
  const duelList = n => rows.length ? rows.slice(0, n).map(line).join('') : all.length ? pfSay('No duels in this format. <button type="button" class="lk" data-f="all">Show all formats</button>') : pfSay('No duel history in this browser yet.');
  const fmtDd = ddKey('pffmt', 'Format', pfFmt, [['all', 'All formats'], ...FMTS.map(f => [f, fmtName(f)])]);
  const scope = `<span class="lv">Duels against the computer</span>${!guest && G.player ? '<button type="button" class="lk" data-a="onlineRecord">View online record</button>' : ''}`;
  const lv = G.pfLv ? G.pfLv() : null, title = !guest && G.titleLine ? G.titleLine(1) : '', av = n => `<button type="button" class="avk" data-a="pfp" aria-label="Change profile picture">${face({ level: lv ? lv.level : 1, ...fp }, n, pfpGet() && G.pfp ? G.pfp.style(pfpGet()) : '')}</button>`;
  const lvS = lv ? `Lv ${lv.level} · ${esc(lv.rank)}` : '', xpS = lv ? `${lv.into.toLocaleString()} / ${lv.need.toLocaleString()} XP` : '';
  const CTA = 'Create a profile to save your decks on every device.', since2 = since ? 'Since ' + since.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '';
  // Account: two matching lists (approved 2026-12-22, play/mockups/profile-one); phones put one under the other
  const nDecks = (parse(raw('lrplay:decks'), []) || []).length;
  const acR = (i, a, sub, end = '') => `<div class="acr">${pic(i, 22)}<div class="act"><b>${a}</b>${sub ? `<span class="acs">${sub}</span>` : ''}</div>${end}</div>`, acE = x => `<em>${x}</em>`;
  const acct = () => `<div class="acg"><div class="acd">${cap('Your account')}${acR('user', esc(name), 'Username. ' + renameNote(), pfBtn(M ? 'Change' : 'Change username', '', 'rename'))}`
    + (user ? acR('mail', user.email ? esc(user.email.replace(/^(.)[^@]*/, (x, c) => c + '•••')) : 'Your sign-in', `Signed in with ${A.provider(user) === 'google' ? 'Google' : 'email'}. Only you see this.`) : '')
    + (isDemo() ? acR('user', 'Preview player', 'Made up, and only on the preview.', pfBtn('Start over', '', 'demoreset')) + acR('lock', 'Every sleeve and board', demoAll() ? 'All open now.' : 'Opens all of them, to look at.', pfBtn(demoAll() ? 'Lock again' : 'Open all', '', 'demoall')) + acR('trophy', 'Founder profile', lrFdr.on() ? 'On. Every card, sleeve and board is open.' : 'The gold ring, name and card.', pfBtn(lrFdr.on() ? 'Turn off' : 'Turn on', '', 'demofdr')) : '')
    + acR('login', 'Sign out', 'Your decks and stats stay in your account.', pfBtn('Sign out', '', 'signout')) + acR('trash', 'Delete account', "Asks for your username first. This can't be undone.", pfBtn(M ? 'Delete' : 'Delete account', '', 'delete', 'acx'))
    + `</div><div class="acd">${cap('Saved to your account')}${acR('list', 'Decks', '', acE(nDecks))}${acR('play', 'Duels', '', acE(all.length))}${acR('sliders', 'Settings', 'The same on every device you sign in on.', acE('Synced'))}${acR('cloud', 'Transfer saved progress', 'Adds what this browser had before you signed in.', pfBtn('Transfer', '', 'syncb'))}</div></div>`;
  const last = F.last.length ? `<div class="pd"><div class="rs">${F.last.map(w => `<span data-lg="wl" class="${w ? 'W' : 'L'}">${w ? 'W' : 'L'}</span>`).join('')}</div>${F.last20.length >= 5 ? `<p>Win rate over the last ${F.last20.length}: ${pctS(F.last20.filter(F.W).length, F.last20.length)}</p>` : ''}</div>` : '';
  const duelsHd = M ? `<div class="fl2">${fmtDd}</div><div class="ln">${scope}</div>` : `<div class="fl"><div class="ln">${scope}</div>${fmtDd}</div>`;
  const find = `<div class="ln"><span class="lv">Saved replays</span><button type="button" class="lk" data-a="findonline">Online</button><button type="button" class="lk" data-a="findreplays">Computer</button>${guest ? '' : '<button type="button" class="lk" data-a="syncb">Bring in this browser\'s decks and stats</button>'}</div>`;
  const rkc = !guest && self.lrRkChip ? self.lrRkChip(self.lrRkBest()) : '';   // ranked: your best rank now
  if (!guest && self.lrRkChip && self.lrRkAsk) self.lrRkAsk(() => { if (document.contains(host) && !self.lrRkChip(self.lrRkBest()) !== !rkc) renderProfile(); });
  const rkDd = PF.edit && !guest && self.lrRkShowDd ? self.lrRkShowDd() : '';
  const join = (i, h, t) => pz(noteP(i, h, t, pfBtn('Create account', '', 'signup', 'g o') + pfBtn('Sign in', '', 'signin', 'g')));
  let body = '';   // the open tab, already prefixed
  if (pfTab === 'stats') body = '<div class="pz-ins"></div>';
  else if (guest && pfTab === 'rewards') body = join('trophy', 'Sign in to see your rewards', 'Titles and badges need a free account.');
  else if (guest && pfTab === 'account') body = join('user', 'Sign in to see your account', 'Your username, your sign-in and everything saved to your account show here.');
  else if (pfTab === 'rewards') body = G.rewardsHTML ? pz(G.rewardsHTML(M)) : '';
  else if (pfTab === 'reports') body = rpBody(M);
  else if (pfTab === 'account') body = pz(acct());
  else if (pfTab === 'duels') body = pz(duelsHd + find + `<div class="gap2"></div>` + duelList(30));
  else if (M) body = pz((guest ? `<div class="dh me1">${av(66)}<div class="wh"><b>Playing as a guest</b><p>${CTA}</p></div></div><div class="two2">${pfBtn('Create account', '', 'signup', 'g o')}${pfBtn('Sign in', '', 'signin', 'g')}</div>`
      : `<div class="dh me1">${av(74)}<div class="wh"><b>${lrFdr.name(fp, esc(name))}</b>${title ? '<!--ttl-->' : ''}<!--rk--><span class="lv">${lvS}</span>${lv ? bar(lv.into / lv.need * 100) : ''}<span class="lv">${xpS}</span></div></div><div class="two2">${pfBtn('Edit profile', 'pen', 'edit', 'g')}${pfBtn('Player card', 'idcard', 'pcard', 'g')}</div>`)
      + `<div class="s6">${tile(F.n, 'Duels')}${tile(`${F.wins}-${F.losses}`, 'Won-lost')}${tile(pctS(F.wins, F.rec), 'Win rate')}</div>`
      + cap(guest ? 'More' : 'Your account') + (guest ? '' : pfRow('trophy', 'Rewards', 'Titles and badges', 'data-t="rewards"') + pfRow('login', 'Account', 'Username, sign-in and sign out', 'data-t="account"')) + pfRow('monitor', 'Settings', 'Sound, duels and tables', 'data-t="settings"')
      + `<div class="sect"></div><div class="fl2">${fmtDd}</div><div class="ln">${scope}</div>` + sect('By format', fmtT) + sect('By computer level', lvlT) + sect('Top decks', deckT)).replace('<!--ttl-->', title).replace('<!--rk-->', rkc);
  else body = '<div id="pfIns"></div>' + pz(duelsHd + `<div class="s6">${tile(F.n, 'Duels')}${tile(`${F.wins}-${F.losses}`, 'Won-lost')}${tile(pctS(F.wins, F.rec), 'Win rate')}${tile(F.best, 'Best streak')}</div><div class="g2 mt"><div>${last ? sect(`Last ${F.last.length} duels`, last) : ''}${sect('By computer level', lvlT)}${sect('By format', fmtT)}</div><div>${sect('Top decks', deckT)}${sect('Latest duels', duelList(4), '<button type="button" class="lk" data-t="duels">All duels and replays</button>')}</div></div>`);
  const T = M ? [['overview', 'Overview'], ['stats', 'Stats'], ['duels', 'Duels'], ['reports', 'Reports', RP.unread]] : [['overview', 'Overview'], ['stats', 'Stats'], ['duels', 'Duels and replays'], ['rewards', 'Rewards'], ['reports', 'My reports', RP.unread], ['account', 'Account']];   // the same six signed in or out (Zack, 2026-12-24)
  const lit = M && ['rewards', 'account'].includes(pfTab) ? 'overview' : pfTab, tb = pz(tabBar(T.filter(x => MYREP || x[0] !== 'reports'), lit, 't'));
  // computers: you across the top, then one box with every tab
  const side = M ? '' : pz(`<div class="pfh">${av(104)}<div class="pfn"><b>${guest ? 'Playing as a guest' : lrFdr.name(fp, esc(name))}</b><!--ttl--><!--rk-->${guest ? `<p>${CTA}</p>` : ''}</div>${guest ? '' : `<div class="pfx"><div><span class="lv">${lvS || since2}</span><span class="lv">${xpS}</span></div>${lv ? bar(lv.into / lv.need * 100) : ''}</div>`}
      <div class="pfb">${guest ? pfBtn('Create account', '', 'signup', 'g o') + pfBtn('Sign in', '', 'signin', 'g') : pfBtn('Edit profile', 'pen', 'edit', 'g') + pfBtn('Player card', 'idcard', 'pcard', 'g')}</div></div>`).replace('<!--ttl-->', title).replace('<!--rk-->', rkc);
  const ed = PF.edit && !guest ? pz(`<div class="dim" data-a="editx"></div><div class="${M ? 'sh2' : 'fpop pfe'}" id="pfEdit">${M ? '<div class="grab"></div>' : ''}<div class="hh"><h3>Edit profile</h3>${M ? '' : `<button type="button" class="b i" data-a="editx" aria-label="Close">${pic('x')}</button>`}</div>${pfRow('user', 'Picture', 'Choose a monster', 'data-a="pfp"')}${pfRow('pen', 'Username', esc(name), 'data-a="rename"')}${G.titleSheet ? pfRow('trophy', 'Title', 'Shown under your name', 'data-a="title"') : ''}${rkDd ? `<div class="rksh">${rkDd}</div>` : ''}</div>`) : '';
  const key0 = pfTab + '|' + pfFmt, old = host.querySelector('.pz-pfR .pz-scr'), keep = PF.last === key0 && old ? old.scrollTop : 0; PF.last = key0;
  if (G.statsPark) G.statsPark();
  host.className = 'pz pfp' + (M ? ' pzm' : ''); host.innerHTML = tb + side + `<div class="pz-pane ${M ? 'pz-pL' : ''} pz-pfR"><div class="pz-scr">${body}</div></div>` + ed;
  if (G.statsInto) G.statsInto(host.querySelector('.pz-ins'));
  if (keep) host.querySelector('.pz-pfR .pz-scr').scrollTop = keep;
  { const x = host.querySelector('.mrside'); if (x) rpWire(x); }
  if (M && ed && G.sheetSwipe) G.sheetSwipe(host.querySelector('#pfEdit'), () => { PF.edit = false; renderProfile(); });
  if (!host.dataset.b) { host.dataset.b = 1; bindRanks(host, (k, v) => { if (k === 'rkshow') { G.S.play('click'); self.lrRkShow(v, () => { if (document.contains(host)) renderProfile(); }); } else if (k === 'pffmt') { pfFmt = v; G.S.play('click'); renderProfile(); } else if (G.statsPick) G.statsPick(k, v); }); }
  host.onclick = e => pfClick(e, host); if (pfTab === 'rewards' && G.rewardsLoad) G.rewardsLoad(() => { if (pfTab === 'rewards') renderProfile(); }); }
function pfBack() { if (PF.edit) { PF.edit = false; renderProfile(); return true; } if (G.MOBILE && !self.__pfFrom && ['rewards', 'account'].includes(pfTab)) { pfTab = 'overview'; renderProfile(); return true; } return false; }
function pfClick(e, host) { const M = G.MOBILE; if (pfTab === 'rewards' && G.rewardsClick && G.rewardsClick(e, () => renderProfile())) return; if (e.target.closest('[data-filter-key],#stPz')) return; { const f = e.target.closest('[data-f]'); if (f) { pfFmt = f.dataset.f; G.S.play('click'); return renderProfile(); }
    const rk = e.target.closest('[data-rk]'); if (rk) { RP.kind = rk.dataset.rk; RP.sel = null; G.S.play('click'); return renderProfile(); }
    const rr = e.target.closest('[data-mr]'); if (rr) { G.S.play('click'); const r = (RP.list || []).find(x => x.id === rr.dataset.mr); if (!r) return;
      if (M) return rpSheet(r); RP.sel = r.id; rpRead([r.id]); return renderProfile(); }
    const t = e.target.closest('[data-t]'); if (t && t.dataset.t === 'friends') { G.S.play('click'); return G.show('friends'); }   // Friends (1.95: moved here from the home tile)
    if (t) { pfTab = t.dataset.t; G.S.play('click');
      if (pfTab === 'settings') return G.show('settings'); return renderProfile(); }
    const b = e.target.closest('[data-a]'); if (!b) return; G.S.play('click');
    if (b.dataset.a === 'edit' || b.dataset.a === 'editx') { PF.edit = b.dataset.a === 'edit'; return renderProfile(); }
    if (PF.edit && ['pfp', 'rename', 'title'].includes(b.dataset.a)) { PF.edit = false; renderProfile(); }
    if (b.dataset.a === 'title') return G.titleSheet(() => renderProfile());
    if (b.dataset.a === 'pfp') return st().uid ? pfpPicker() : signInDlg('up');
    if (b.dataset.a === 'mrretry') { RP.err = 0; return renderProfile(); }
    if (b.dataset.a === 'mrsend') { const side = b.closest('.mrside'); return rpSend(side, b.dataset.id, () => { renderProfile(); }); }
    if (b.dataset.a === 'findonline') return G.findSavedReplays(true);
    if (b.dataset.a === 'findreplays') return G.findSavedReplays();
    if (b.dataset.a === 'watch') return G.watchReplay ? G.watchReplay(b.dataset.m) : G.toast('Replays are on the way.');
    if (b.dataset.a === 'onlineRecord') return G.player?.mine('online');
    if (b.dataset.a === 'pcard') { G.S && G.S.play && G.S.play('click'); return G.player && G.player.mine(); }   // your player card (js/player.js)
    if (b.dataset.a === 'rename') { if (renameNote().startsWith('Next')) return G.toast(renameNote()); return nameStep(true); }
    if (b.dataset.a === 'ranks') return G.show('ranks'); if (b.dataset.a === 'settings') return G.show('settings'); if (b.dataset.a === 'stats') return G.show('stats'); if (b.dataset.a === 'signup') return signInDlg('up'); if (b.dataset.a === 'signin') return signInDlg('in');
    if (b.dataset.a === 'mrnew' || b.dataset.a === 'rpidea') { G.show('title'); return setTimeout(() => b.dataset.a === 'rpidea' ? G.ideaForm() : G.reportForm(), 350); }
    if (b.dataset.a === 'demofdr') return api('/preview/founder', 'POST', { on: !lrFdr.on() }).then(r => { if (r.status === 200) { profile = r.profile || profile; founderKeep(); location.reload(); } });
    if (b.dataset.a === 'demoreset') return demoReset(); if (b.dataset.a === 'demoall') { put('lrplay:demo-all', demoAll() ? null : '1'); return location.reload(); }
    if (b.dataset.a === 'syncb') return syncBrowser(); if (b.dataset.a === 'signout') return signOut(); if (b.dataset.a === 'delete') return deleteAccount(); }
}
/* the signed-in profile key on the web opens a short menu (Zack, 2026-12-03: "when they click profile ... go to profile ... duels and
   replays, deck stats, account, and sign out"); phones keep the Profile tab */
let amenu = null;
function closeAcctMenu() { if (!amenu) return; amenu.remove(); amenu = null; document.removeEventListener('pointerdown', amOut, true); document.removeEventListener('keydown', amKey, true); }
const amOut = e => { if (amenu && !amenu.contains(e.target) && !e.target.closest('.acctk,[data-tb="me"]')) closeAcctMenu(); };
const amKey = e => { if (e.key === 'Escape' && amenu) { e.preventDefault(); e.stopPropagation(); closeAcctMenu(); } };
function acctMenu(k) {
  if (amenu) return closeAcctMenu(); G.S.play('click');
  const name = (profile && profile.username) || st().name || '', items = (G.H192 ? [['overview', 'user', 'Profile'], ['stats', 'list', 'Stats'], ['duels', 'play', 'Duels and replays'], ['rewards', 'trophy', 'Rewards'], ...(self.__lrColl ? [['friends', 'users', 'Friends']] : []), ['reports', 'mail', 'My reports'], ['settings', 'cog', 'Settings'], ['account', 'user', 'Account']] : [['overview', 'user', 'Profile'], ['duels', 'play', 'Duels and replays'], ['decks', 'cards', 'Deck stats'], ['reports', 'mail', 'My reports'], ['account', 'cog', 'Account']]).filter(x => MYREP || x[0] !== 'reports');
  const m = document.createElement('div'); m.className = 'acmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="acmh">${avatar('abadge', name)}<b>${lrFdr.name(lrFdr.me(), esc(name))}</b></div>
    ${items.map(([t, i, l]) => `<button type="button" role="menuitem" data-t="${t}">${ic(i)}<span>${l}</span>${t === 'reports' && RP.unread ? `<em class="mrcnt">${RP.unread} new</em>` : ''}</button>`).join('')}
    <button type="button" role="menuitem" data-a="pfp">${ic('image')}<span>Change picture</span></button>
    <hr><button type="button" role="menuitem" data-a="signout">${ic('out')}<span>Sign out</span></button>`;
  const sr = G.stage.getBoundingClientRect(), sc = sr.width / (G.stage.offsetWidth || sr.width), r = k.getBoundingClientRect();
  m.style.top = ((r.bottom - sr.top) / sc + 8) + 'px'; if (r.left - sr.left < sr.width / 2) { m.style.right = 'auto'; m.style.left = ((r.left - sr.left) / sc) + 'px'; } else m.style.right = ((sr.right - r.right) / sc) + 'px';
  G.stage.appendChild(m); amenu = m;
  document.addEventListener('pointerdown', amOut, true); document.addEventListener('keydown', amKey, true);
  m.onclick = e => { const b = e.target.closest('button'); if (!b) return; G.S.play('click'); closeAcctMenu();
    if (b.dataset.a === 'signout') return signOut();
    if (b.dataset.a === 'pfp') return pfpPicker();
    if (b.dataset.t === 'friends') return G.show('friends');
    pfTab = b.dataset.t; if (pfTab === 'settings') return G.show('settings'); if (G.cur && G.cur() === 'profile') renderProfile(); else G.show('profile'); };
}
addEventListener('lr:show', () => closeAcctMenu());
function renameNote() {
  if (!profile || !profile.renamed) return 'You can change it once every 30 days.';
  const next = new Date(Date.parse(profile.renamed) + 30 * 864e5); return next > new Date() ? `Next change: ${next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.` : 'You can change it once every 30 days.';
}

/* ---------- My reports (Zack, 2026-12-04: "Yes, build them"; play/mockups/my-reports/, game-design's spec in
   notes/sessions/game-design/specs/my-reports.md; server: play/server/ACCOUNTS.md "My reports").
   The player's own bug reports and ideas with our answer, found by this browser's random id (pid) and, signed in, the account.
   Phones: a fourth Profile tab, Reports, and a sheet per report. Web: My reports in the Profile menu, list and answer side by side.
   An unread answer puts an orange dot on Profile and Reports and gives Home a one-time pop-up (js/game.js). */
const RP = { list: null, unread: 0, busy: null, kind: 'all', sel: null };
const RPST = { rec: 'Received', look: 'Looking into it', fix: 'Fixed', nb: 'Not a bug', info: 'Need more info', plan: 'Planned', have: 'Already in the game', wont: 'Won\'t do', note: 'Notice' };
const RPCODE = { looking: 'look', fixed: 'fix', 'not-bug': 'nb', 'need-info': 'info', planned: 'plan', exists: 'have', 'wont-do': 'wont', notice: 'note' };   // exists: a fix or feature the game already has (game-design spec, Dec 4)
const rpCls = r => RPCODE[r.answer] || 'rec';
// 198 is 1.98 and 865 is hotfix v865; answers from before the numbers were settled hold the words themselves ("Hotfix v842", "v846", "1.92")
const rpVer = v => { const t = String(v ?? '').trim(), h = /v?(\d{3})$/i.exec(t); return !t ? '' : /^\d+\.\d+$/.test(t) ? t : !h ? t : +h[1] >= 700 ? 'Hotfix v' + h[1] : (h[1] / 100).toFixed(2); };
const rpChip = r => { const c = rpCls(r); return `<span class="mrst s-${c}">${c === 'fix' && r.fixedV ? 'Fixed in ' + rpVer(r.fixedV) : RPST[c]}</span>`; };
const rpDate = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const rpPid = () => { try { return localStorage.getItem('lrplay:pid'); } catch (e) { return null; } };
async function rpCall(path, body = {}) {
  let tok = null; try { tok = st().uid && auth && auth.currentUser ? await auth.currentUser.getIdToken() : null; } catch (e) {}
  const pid = rpPid(); if (!pid && !tok) return st().uid ? null : { reports: [] };   // a new browser, signed out: nothing sent yet
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ pid, ...body }) });
  if (r.status === 403) { const j = await r.json().catch(() => null); if (j && j.banned === true) lockOut(tok ? 'uid' : 'pid'); }
  return r.ok ? r.json() : null;
}
function rpLoad(force) {
  if (!MYREP) return Promise.resolve(null);
  if (RP.busy && !force) return RP.busy;
  /* a load that failed used to count as an empty list: the screen said "No reports yet" for the whole visit (a player's report, 2026-12-28: "all my reports
     disappeared"). It is tried again once by itself, then the screen says so and offers Try again. A list already here stays. Guard: tools/test_reports_load.mjs */
  const run = RP.busy = (async () => {
    let ok = false; for (const w of [0, 2500]) { if (w) await new Promise(r => setTimeout(r, w)); if (w && RP.busy !== run) return RP.list || [];
      try { const j = await rpCall('/reports/mine'); if (j && Array.isArray(j.reports)) { ok = true; RP.list = j.reports; RP.unread = j.reports.filter(r => r.unread).length; break; } } catch (e) {} }
    if (ok) RP.err = 0; else if (RP.busy === run) { RP.err = Date.now(); RP.busy = null; }
    rpDots(); if (G.cur && G.cur() === 'profile' && pfTab === 'reports') renderProfile(); return RP.list || []; })();
  return run;
}
function rpRead(ids) {   // opening a report (or the Home pop-up) clears its new-answer mark here at once, and on the server
  const set = ids ? new Set(ids) : null; let n = 0;
  for (const r of RP.list || []) if (r.unread && (!set || set.has(r.id))) { r.unread = false; n++; }
  if (!n) return; RP.unread = (RP.list || []).filter(r => r.unread).length; rpDots();
  rpCall('/reports/read', ids ? { ids } : {}).catch(() => {});
}
function rpDots() {
  const on = RP.unread > 0;
  const t = document.querySelector('#mTabs [data-tab="profile"]'); if (t) t.classList.toggle('mrdot', on);
  for (const b of document.querySelectorAll('.acctk')) b.classList.toggle('mrdot', on);
}
function rpRows(list, big) {
  return list.map(r => `<button class="mrrow${r.unread ? ' unread' : ''}${big && RP.sel === r.id ? ' sel' : ''}" data-mr="${esc(r.id)}" type="button">
    <span class="mrt"><b>${esc(r.id)}</b><span class="mrk">${r.kind === 'idea' ? 'IDEA' : 'BUG'}</span><span class="mrc">${esc(r.card || (r.kind === 'idea' ? 'Idea' : 'General'))} · ${rpDate(r.created)}</span></span>
    <span class="mrw">“${esc(r.text || '')}”</span>${rpChipT(r)}</button>`).join('');
}
/* Reply threads (Zack, 2026-12-04: "respond to the person ... hey, I need more info. And then they can reply back"; game-design's spec
   notes/sessions/game-design/specs/my-reports-threads.md, mock-ups play/mockups/my-reports/threads.html): an opened report is a thread,
   the player's report quoted first, then our messages (left) and theirs (right), with a reply box at the bottom. */
const RPLIM = 600;
const rpChipT = r => r.waiting ? '<span class="mrst s-wait">Waiting on us</span>' : rpChip(r);
function rpThread(r) {
  const th = (r.thread || []).slice(), texts = new Set(th.filter(m => m.who === 'team').map(m => m.text));
  if (r.note && !texts.has(r.note)) th.push({ who: 'team', text: r.note, at: r.answered || r.created });   // the answer itself, when it isn't a thread row
  th.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return th;
}
function rpDetail(r, M) {
  const meta = [r.format ? fmtName(r.format) : '', rpDate(r.created), r.v ? 'v' + r.v : ''].filter(Boolean).join(' · ');
  const th = rpThread(r);
  const msgs = th.map(m => m.who === 'team'
    ? `<div class="mrb team"><div class="mrbh"><b>Learn Retro</b>${rpDate(m.at)}</div><p>${esc(m.text)}</p></div>`
    : `<div class="mrb me"><div class="mrbh"><b>You</b>${rpDate(m.at)}</div><p>${esc(m.text)}</p></div>`).join('');
  const quiet = th.some(m => m.who === 'team') ? '' : '<p class="amute mrwait">We have it and we read every one. Our answer shows up here.</p>';
  const sent = RP.sent === r.id ? '<p class="mrsent">Sent. You\'ll get a dot and a pop-up when we answer.</p>' : '';
  const lim = RP.lim === r.id;
  return `<div class="mrhead"><div class="mrdh"><b>${esc(r.id)}</b><span class="mrk">${r.kind === 'idea' ? 'IDEA' : 'BUG'}</span><span class="mrc">${esc(meta)}</span></div>
    <div class="mrtr"><h3 class="mrtl">${esc(r.card || (r.kind === 'idea' ? 'Your idea' : 'Your report'))}</h3>${rpChipT(r)}</div></div>
    <div class="mrthr"><blockquote class="mrq"><div class="mrbh"><b>You</b>${rpDate(r.created)}</div>“${esc(r.text || '')}”</blockquote>${msgs}${quiet}</div>
    <div class="mrfoot">${sent}<p class="mrerr"${lim ? '' : ' hidden'}>${lim ? 'You\'ve sent 10 replies on this report today. You can reply again tomorrow.' : ''}</p><small class="mrcnt2" hidden>0 / ${RPLIM}</small>
    <div class="mrrep${lim ? ' off' : ''}"><textarea rows="1" maxlength="${RPLIM}" placeholder="${r.waiting ? 'Add more…' : 'Reply…'}"${lim ? ' disabled' : ''} aria-label="Reply to ${esc(r.id)}"></textarea>
    <button class="gb pri" type="button" data-a="mrsend" data-id="${esc(r.id)}"${lim ? ' disabled' : ''}><span class="lbl">Send</span><span class="shine"></span></button></div></div>`;
}
// the reply box: grows to 4 lines, counter once typing, keys stay in the box (no game shortcuts), Cmd/Ctrl+Enter sends
function rpWire(root) {
  const ta = root.querySelector('.mrrep textarea'); if (!ta) return;
  const cnt = root.querySelector('.mrcnt2'), grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, ta.dataset.max || 9999) + 'px'; };
  const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20, pad = ta.offsetHeight - ta.clientHeight + (parseFloat(getComputedStyle(ta).paddingTop) || 0) * 2; ta.dataset.max = Math.round(lh * 4 + pad);
  ta.oninput = () => { grow(); if (cnt) { cnt.hidden = !ta.value.length; cnt.textContent = ta.value.length + ' / ' + RPLIM; } const er = root.querySelector('.mrerr'); if (er && !RP.lim) er.hidden = true; };
  ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); const b = root.querySelector('[data-a="mrsend"]'); if (b) b.click(); } };
  ta.onkeyup = ta.onkeypress = e => e.stopPropagation();
  const th = root.querySelector('.mrthr'); if (th) th.scrollTop = th.scrollHeight;
}
async function rpSend(root, id, redraw) {
  const r = (RP.list || []).find(x => x.id === id), ta = root.querySelector('.mrrep textarea'), b = root.querySelector('[data-a="mrsend"]'), er = root.querySelector('.mrerr');
  if (!r || !ta || !b || b.disabled) return;
  const text = ta.value.trim(); if (!text) { er.hidden = false; er.textContent = 'Write something before you send.'; ta.focus(); return; }
  b.disabled = true; b.querySelector('.lbl').textContent = 'Sending…';
  let res = null, status = 0;
  try {
    let tok = null; try { tok = st().uid && auth && auth.currentUser ? await auth.currentUser.getIdToken() : null; } catch (e) {}
    const q = await fetch(API + '/reports/reply', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ pid: rpPid(), id, text }) });
    status = q.status; res = await q.json().catch(() => null);
  } catch (e) {}
  if (status === 429) { RP.lim = id; return redraw(); }
  if (!res || !res.at) { b.disabled = false; b.querySelector('.lbl').textContent = 'Send'; er.hidden = false; er.textContent = 'Couldn\'t send. Check your connection and try again.'; return; }
  (r.thread = r.thread || []).push({ who: 'player', text, at: res.at }); r.waiting = true; RP.sent = id;
  if (res.replyId && !TEST && !/^preview-play\./.test(location.hostname)) fetch(RPT_URL + '/reply-notice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ replyId: res.replyId }) }).catch(() => {});   // posts it to #game-reports once
  redraw();
}
const RPT_URL = 'https://reports.learnretro.com';
function rpBody(M) {
  const L = RP.list;
  if (!L && RP.err && Date.now() - RP.err < 20000) return '<div class="mrempty mrfail"><p class="amute">Your reports couldn\'t load. Nothing is lost.</p><button class="gb pri" type="button" data-a="mrretry"><span class="lbl">Try again</span><span class="shine"></span></button></div>';
  if (!L) { rpLoad(); return '<p class="pz-say">Loading your reports…</p>'; }
  const bugs = L.filter(r => r.kind !== 'idea').length, ideas = L.length - bugs;
  const shown = L.filter(r => RP.kind === 'all' || (RP.kind === 'idea' ? r.kind === 'idea' : r.kind !== 'idea'));
  const chips = pz(seg([['all', 'All ' + L.length], ['bug', 'Bugs ' + bugs], ['idea', 'Ideas ' + ideas]], RP.kind, 'rk'));
  const nnew = RP.unread ? `<span class="mrnew">${RP.unread} new</span>` : '';
  const empty = '<p class="amute mrempty">No reports yet. Use Report a problem or Suggest a feature on Home, and our answers show up here.</p>';
  const note = st().uid ? '' : `<p class="amute sm">Answers show on this device only. <button class="pz-lk" data-a="signin" type="button">Sign in</button> to see them on any device.</p>`;
  if (M) return `<div class="mrhd">${chips}${nnew}</div>${shown.length ? `<div class="mrlist">${rpRows(shown)}</div>` : empty}${note}`;
  if (!RP.sel || !shown.some(r => r.id === RP.sel)) RP.sel = shown[0] ? shown[0].id : null;
  const sel = shown.find(r => r.id === RP.sel);
  if (sel && sel.unread) setTimeout(() => rpRead([sel.id]), 1200);   // shown on the right for a moment counts as read
  return `<div class="mrweb${shown.length ? '' : ' mr0'}"><div><div class="mrhd">${chips}</div>${shown.length ? `<div class="mrlist">${rpRows(shown, 1)}</div>` : empty}${note}</div>
    <div class="mrside">${sel ? rpDetail(sel, false) : ''}</div></div>`;
}
function rpSheet(r) {
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69;
  const p = document.createElement('div'); p.className = 'pn dlg mrsheet'; p.style.zIndex = 70;
  const draw = () => { const keep = p.querySelector('.grab'); p.innerHTML = rpDetail(r, true); if (keep) p.prepend(keep); rpWire(p); };
  const done = () => { RP.sent = null; v.remove(); p.remove(); renderProfile(); };
  draw(); G.stage.append(v, p); G.phoneSheet(p, done); rpWire(p); v.onclick = done;
  p.onclick = e => { const s = e.target.closest('[data-a="mrsend"]'); if (s) { G.S.play('click'); rpSend(p, s.dataset.id, draw); } };
  rpRead([r.id]);
}
// the Home pop-up (js/game.js) reads these: the unread answers, fixed ones first
const rpPending = () => (RP.list || []).filter(r => r.unread).sort((a, b) => (b.answer === 'fixed') - (a.answer === 'fixed'));
function rpOpen() { pfTab = 'reports'; RP.kind = 'all'; RP.sel = null; if (G.cur && G.cur() === 'profile') renderProfile(); else G.show('profile'); }

/* the picker: phones a bottom sheet, web a modal with the pick shown large on the right (option A: round art crops) */
const PFP_POP = ['Blue-Eyes White Dragon', 'Dark Magician', 'Black Luster Soldier - Envoy of the Beginning', 'Breaker the Magical Warrior', 'Sangan', 'Jinzo', 'Tsukuyomi', 'Dark Armed Dragon',
  'Black Rose Dragon', 'Stardust Dragon', 'Goyo Guardian', 'Blackwing - Shura the Blue Flame', 'Chaos Sorcerer', 'Airknight Parshath', 'Red-Eyes Black Dragon', 'Cyber Dragon', 'Judgment Dragon',
  'Elemental HERO Stratos', 'Gorz the Emissary of Darkness', 'Thought Ruler Archfiend', 'Brionac, Dragon of the Ice Barrier', 'Exodia the Forbidden One', 'Dandylion',
  'Pot of Greed', 'Monster Reborn', 'Heavy Storm', 'Mirror Force', 'Solemn Judgment', 'Torrential Tribute'];
const PFP_KIND = { spell: 1, trap: 2 }, pfpKind = c => PFP_KIND[c.k] || 0;   // monsters first, then Spells, then Traps
function pfpPicker(O = {}) {   // O (the player card's art, 2026-12-10): { title, sub, cur, use, clear, clearLabel, onUse(id), onClear() }
  if (!G.pfp || document.querySelector('.pfpdlg')) return;
  const M = G.MOBILE, all = G.pfp.cards(), byId = new Map(all.map(c => [String(c.id), c])), byName = new Map(all.map(c => [c.n, c]));
  // every alternate artwork can be picked, owned or not, like every other card (Zack, 2026-12-27: "need to have all alt arts available")
  const alts = (window.lrCards?.allArts?.() || []).map(a => { const c = byId.get(String(a.id)); return c && { ...c, id: a.scan, alt: a.i }; }).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n) || a.alt - b.alt);
  for (const c of alts) byId.set(String(c.id), c);
  const label = c => esc(c.n) + (c.alt ? `<em>Alt ${c.alt}</em>` : '');   // the number has its own line, so a long name never hides it
  let tab = 'pop', q = '', pick = O.onUse ? (O.cur || null) : pfpGet(), more = 0;
  const name = (profile && profile.username) || st().name || 'You';
  const mine = () => { const ids = new Set(); try { for (const d of JSON.parse(localStorage.getItem('lrplay:decks') || '[]')) for (const k of ['main', 'extra', 'side']) for (const id of d[k] || []) if (byId.has(String(id))) ids.add(String(id)); } catch (e) {} return [...ids].map(id => byId.get(id)).sort((a, b) => pfpKind(a) - pfpKind(b)); };
  const list = () => {
    if (q) { const w = q.toLowerCase(); return [...all, ...alts].filter(c => c.n.toLowerCase().includes(w)).sort((a, b) => a.n.toLowerCase().indexOf(w) - b.n.toLowerCase().indexOf(w) || a.n.localeCompare(b.n) || (a.alt || 0) - (b.alt || 0)); }
    if (tab === 'alt') return alts;
    if (tab === 'pop') return PFP_POP.map(n => byName.get(n)).filter(Boolean);
    if (tab === 'mine') return mine();
    if (PFP_KIND[tab]) return all.filter(c => c.k === tab).sort((a, b) => a.n.localeCompare(b.n));
    return all.filter(c => c.f.includes(tab)).sort((a, b) => pfpKind(a) - pfpKind(b) || G.pfp.crop(b.id) - G.pfp.crop(a.id) || a.n.localeCompare(b.n));
  };
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 71;
  const d = document.createElement('div'); d.className = 'pn dlg pfpdlg' + (M ? '' : ' webpop'); d.style.zIndex = 72;
  const tile = c => `<button class="pfo${String(c.id) === pick ? ' on' : ''}" data-pf="${c.id}" type="button"><i style="${G.pfp.style(c.id)}"></i><span>${esc(c.n)}</span>${c.alt ? `<em>Alt ${c.alt}</em>` : ''}</button>`;
  const grid = () => { const L = list(), cap = 48 + more * 48; const empty = q ? 'No cards match that.' : tab === 'mine' ? 'No cards in your saved decks yet.' : 'No cards match that.';
    return L.length ? L.slice(0, cap).map(tile).join('') + (L.length > cap ? `<button class="pfmore" data-a="pfmore" type="button">Show more (${L.length - cap})</button>` : '') : `<p class="amute pfnone">${empty}</p>`; };
  const side = () => { const c = pick && byId.get(pick); const kind = c ? [c.k === 'normal' ? 'Normal' : c.k[0].toUpperCase() + c.k.slice(1), c.f.map(fmtName).join(', ')].join(' · ') : '';
    return M ? (c ? `<div class="pfbar"><i style="${G.pfp.style(c.id)}"></i><b>${label(c)}</b>${key('Use this', { pri: 1, d: 'pfuse' })}</div>` : `<div class="pfbar"><span class="amute">Tap a card to pick it.</span></div>`)
      : `<div class="pfside">${c ? `<i class="pfbig" style="${G.pfp.style(c.id)}"></i><h3>${esc(c.n)}</h3><p class="pfk">${esc(c.alt ? 'Alternate art ' + c.alt : kind)}</p>${O.onUse ? '' : `<div class="pfhow">${`<span class="abadge pfimg" style="${G.pfp.style(c.id)}"></span>`}<b>${esc(name)}</b></div><p class="pfk">How others see you</p>`}` : `${O.onUse ? '' : `<i class="pfbig none">${esc(initials(name))}</i>`}<p class="pfk">Pick a card on the left.</p>`}
        <div class="pfkeys">${key(O.use || 'Use this picture', { pri: 1, d: 'pfuse', cls: 'wide' + (c ? '' : ' dis') })}${(O.onUse ? O.cur : pfpGet()) ? key(O.clearLabel || 'Remove picture', { d: 'pfclear', cls: 'wide' }) : ''}${key('Cancel', { d: 'pfx', cls: 'wide' })}</div></div>`; };
  const chips = () => [['pop', 'Popular'], ['alt', 'Alternate art'], ['spell', 'Spells'], ['trap', 'Traps'], ...FMTS.map(f => [f, fmtName(f)]), ['mine', 'My decks']].map(([k, l]) => `<button class="${tab === k && !q ? 'on' : ''}" data-pt="${k}" type="button">${l}</button>`).join('');
  d.innerHTML = `${M ? '' : `<button class="wx" type="button" data-a="pfx" aria-label="Close">${ic('x')}</button>`}<div class="pfmain"><h3 class="disp">${esc(O.title || 'Profile picture')}</h3><p class="pfsub">${esc(O.sub || "Any card's art. Search or pick one below.")}</p>
    <div class="pfsrch"><label class="pfq">${ic('search')}<input type="search" placeholder="Search cards" aria-label="Search cards" autocomplete="off"></label><div class="pseg pfchips">${chips()}</div></div>
    <div class="pfgrid">${grid()}</div></div>${M ? `<div class="pfside-m">${side()}</div>` : side()}`;
  const redraw = (g = 1) => { if (g) d.querySelector('.pfgrid').innerHTML = grid(); d.querySelector('.pfchips').innerHTML = chips(); const s0 = d.querySelector(M ? '.pfside-m' : '.pfside'); if (M) s0.innerHTML = side(); else s0.outerHTML = side(); };
  const close = () => { v.remove(); d.remove(); };
  G.stage.append(v, d); G.phoneSheet(d, close); v.onclick = close;
  const inp = d.querySelector('input'); let t0 = 0;
  inp.oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { q = inp.value.trim(); more = 0; redraw(); }, 120); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); }; inp.onkeyup = inp.onkeypress = e => e.stopPropagation();
  d.onclick = e => {
    const o = e.target.closest('[data-pf]'); if (o) { G.S.play('click'); pick = o.dataset.pf; d.querySelectorAll('.pfo.on').forEach(x => x.classList.remove('on')); o.classList.add('on'); return redraw(0); }
    const t = e.target.closest('[data-pt]'); if (t) { G.S.play('click'); tab = t.dataset.pt; q = ''; inp.value = ''; more = 0; d.querySelector('.pfgrid').scrollTop = 0; return redraw(); }
    const b = e.target.closest('[data-a]'); if (!b) return; G.S.play('click');
    if (b.dataset.a === 'pfmore') { more++; return redraw(); }
    if (b.dataset.a === 'pfx') return close();
    if (b.dataset.a === 'pfclear') { close(); if (O.onClear) return O.onClear(); pfpSet(null); return pfpDone('Picture removed.'); }
    if (b.dataset.a === 'pfuse' && pick) { close(); if (O.onUse) return O.onUse(pick); pfpSet(pick); return pfpDone('Profile picture saved.'); }
  };
  if (!M) setTimeout(() => inp.focus(), 60);
}
function pfpDone(msg) { paint(); if (G.cur && G.cur() === 'profile') renderProfile(); G.toast && G.toast(msg); }

/* ---------- start ---------- */
let watching = false;
function watch() { if (watching) return; watching = true; A.onChange(u => { if (!u && st().uid && !(TEST && !self.__lrDropped)) lostUser(); }); }
/* Firebase says nobody is signed in, and nobody pressed Sign out here. It also says that when the browser loses or can't read its saved
   sign-in for a moment, and the game used to turn the player into a guest on the spot, even during a duel (R-2763, 2026-12-27). The sign-in
   this page already holds is asked first: while it is good, the player is put back and never notices. Without a connection the account stays and
   it asks again. Only a sign-in the server refuses is signed out, and then the player is told. Guard tools/test_signin_drop.mjs */
const REFUSED = /user-not-found|user-disabled|user-token-expired|invalid-user-token|invalid-refresh-token|invalid-credential/;
let losing = false;
async function lostUser() {
  const u = user, uid = st().uid; if (losing) return; if (!u || u.uid !== uid) return signedOutHere();
  losing = true;
  try {
    for (let n = 0; ; n++) {
      await new Promise(r => setTimeout(r, n ? CHECK_WAIT[n - 1] || 120000 : 1200));   // a Sign out in another tab has cleared the account by now
      if (leaving || st().uid !== uid || auth.currentUser) return;
      try { await u.getIdToken(true); if (leaving || st().uid !== uid || auth.currentUser) return; await A.keep(u); user = auth.currentUser || u; return; }
      catch (e) { console.warn('account', e); if (REFUSED.test((e && e.code) || '')) return signedOutHere(); }
    }
  } finally { losing = false; }
}
// signed out without the player choosing to: keep this device's copy, show signed out, and say so once the duel is over
function signedOutHere() {
  if (!st().uid) return; setSt({ ...st(), uid: null, was: st().uid }); profile = null; paint();
  const tell = () => { if (st().uid) return; if (['duel', 'load'].includes(G.cur())) return setTimeout(tell, 2000); G.toast('You were signed out on this device. Sign in again to get your account back.', 8000); }; setTimeout(tell, 1500);
}
export async function initAccount(g) {
  G = g;
  G.pickArt = o => pfpPicker(o || {});   // the player card's own art (js/player.js)
  G.profileTab = (t, from) => { pfTab = t; G.show('profile'); self.__pfFrom = from || null; };   // open Profile on one tab (Ranks > Badges and titles)
  // replays of past duels (1.89, duel-simulator): the game reads the player's own saved duels from this Worker, signed in or not
  // the "Create a profile to save your decks on every device." lines open sign-up (Zack, 2026-12-12)
  const saveCta = e => { const t = e.target && e.target.closest && e.target.closest('.savecta'); if (!t || st().uid) return; if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); } signInDlg('up'); };
  document.addEventListener('click', saveCta); document.addEventListener('keydown', saveCta);
  G.signIn = () => signInDlg('in'); G.signUp = () => signInDlg('up'); G.signedIn = () => !!st().uid; G.userIc = ic('user');
  G.uid = () => st().uid || null; G.userName = () => (profile && profile.username) || st().name || '';   // the Ranks tab (js/ranks.js)   // the 1.89 pop-up's Create a profile key (js/game.js)
  if (MYREP) self.lrRep = { n: () => RP.unread, open: rpOpen };   // the phone home's bell (game-design, 2026-12-10)
  if (MYREP) G.reports = { load: rpLoad, pending: rpPending, read: rpRead, open: rpOpen, chip: rpChip };   // My reports: the Home pop-up and the forms (js/game.js)
  G.acct = { API, rewardRequest, deckNames: show => api('/me/deck-names', 'POST', { show }), signedIn: () => !!(profile && st().uid), uid: () => (auth && auth.currentUser ? auth.currentUser.uid : ""), token: async () => { try { return auth && auth.currentUser ? await auth.currentUser.getIdToken() : null; } catch (e) { return null; } } };
  paint();
  document.addEventListener('click', e => { if (e.target.closest('.mgear')) { G.S.play && G.S.play('click'); return G.show('settings'); } const k = e.target.closest('.acctk'); if (!k) return; G.S.unlock && G.S.unlock();
    if (st().uid && !G.MOBILE && k.classList.contains('acctk')) return acctMenu(k);   // web: a short menu under the key (Zack, 2026-12-03)
    if (k.dataset.a === 'profile' || (k.classList.contains('acctk') && st().uid)) return G.show('profile');
    signInDlg('in'); });
  self.lrAcct = k => { G.S.unlock && G.S.unlock(); return st().uid ? (G.MOBILE ? G.show('profile') : acctMenu(k)) : signInDlg('in'); };   // the top bar's profile picture and Sign in key
  addEventListener('lr:show', e => { if (e.detail === 'profile') renderProfile(); if (e.detail === 'settings') paint();
    /* the corner profile key on every screen but home (it has its own in the header) and the duel (Zack, 2026-12-03) */
    const c = document.querySelector('.acctk.cnr'); if (c) { c.hidden = ['title', 'duel', 'load'].includes(e.detail); c.classList.toggle('here', e.detail === 'profile'); if (!c.hidden) requestAnimationFrame(() => c.offsetWidth && G.stage.style.setProperty('--acw', c.offsetWidth + 'px')); } });
  setTimeout(() => sessionStorage.removeItem('acct:reloaded'), 5000);
  // My reports: look once the game is up (signed-in players load again below, once the account is checked)
  setTimeout(() => { if (!st().uid) rpLoad(); }, 2000);
  const t = sessionStorage.getItem('acct:toast'); if (t) { sessionStorage.removeItem('acct:toast'); setTimeout(() => G.toast(t), 600); }
  // back from Google's page (the home-screen app signs in by leaving the page): finish that sign-in, even on a device never signed in before
  const back = +localStorage.getItem(REDIR) || 0;
  if (back) { localStorage.removeItem(REDIR);
    if (Date.now() - back < 15 * 60e3) {
      try { await loadAuth(); watch();
        if (redirectErr) return G.toast(errText(redirectErr));
        const u = redirectUser || auth.currentUser; if (u) return await afterSignIn(u);
      } catch (e) { console.warn('account', e); return G.toast(errText(e)); } } }
  if (demoOn()) { try { if (await demoStart()) return; } catch (e) { console.warn('preview account', e); if (st().uid === DEMOUID || !st().uid) return; } }
  if (!st().uid && !st().was) return;   // signed out by the device (s.was): try the saved sign-in again (R-1988)
  startCheck();
}
/* Signed in before: check the sign-in is still good and bring this device up to date. One failed request here (a phone waking up, a busy
   server) used to leave saving off for the whole visit: the game looked signed in and duels counted, but no deck, setting or stat reached
   the account (R-1988, Dec 23). So it tries again until it gets an answer: after 5 s, 15 s, 45 s, then every
   2 minutes, and at once when the connection or the tab comes back. */
let checkT = 0, checkN = 0, checking = false, checked = false;
const CHECK_WAIT = [5000, 15000, 45000];
async function startCheck() {
  if (checking || checked) return;
  if (profile || (!st().uid && !st().was)) { checked = true; return; }   // signed in or out by hand meanwhile
  checking = true; clearTimeout(checkT); let done = false;
  try { done = await checkAccount(); } catch (e) { console.warn('account', e); }
  checking = false;
  if (done) { checked = true; return; }
  checkT = setTimeout(startCheck, CHECK_WAIT[checkN++] || 120000);
}
addEventListener('online', () => { if (checkT) startCheck(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && checkT) startCheck(); });
// true: answered (in, out or deleted); false or an error: no answer yet
async function checkAccount() {
  await loadAuth(); watch();
  const u = auth.test ? auth.currentUser : await new Promise(r => { const off = FB.onAuthStateChanged(auth, x => { off(); r(x); }); });
  if (profile) return true;
  if (!u) { signedOutHere(); paint(); return true; }
  user = u;
  // the account may have been deleted on another device (a player's report, 2026-12-03: deleted on the web, still signed in on the
  // phone): a fresh token fails for a deleted user, and the profile is gone either way, so sign this device out too
  const gone = async () => { try { await A.signOut(); } catch (e) {} restore(parse(raw(BACKUP), null)); put(BACKUP, null); ownedRestore(); setSt(null); user = profile = null;
    sessionStorage.setItem('acct:toast', 'That account was deleted, so you were signed out'); location.reload(); return true; };
  try { await u.getIdToken(true); } catch (e) { if (/user-not-found|user-disabled|user-token-expired|invalid-user-token/.test((e && e.code) || '')) return gone(); throw e; }
  const me = await api('/me'); if (me.status === 404 && me.needsProfile) return gone(); if (me.status !== 200) return false;
  if (profile || (!st().uid && !st().was)) return true;
  profile = me.profile; founderKeep(); paint(); rpLoad(true);
  // the save has to load before anything is written over it: until it does, this counts as no answer
  try { await loadSave(false); } catch (e) { profile = null; throw e; }
  ownedSync(); return true;
}
export const account = { st, flushOwned: () => ownReady ? ownedPush() : ownedSync(),
  cards(uid,body){
    if(!uid||auth?.currentUser?.uid!==uid||st().uid!==uid)throw Error('Account changed');
    if(body.action==='sync')return rewardRequest(uid,'/cards',body);
    return api('/cards','POST',body,body.action==='layout');
  },
  // the sign-in can still be loading, or waiting to try again (startCheck): start it now and give it a few seconds. True when it's in
  async ready(ms=8000){
    const ok=()=>!st().uid||auth?.currentUser?.uid===st().uid;
    if(!ok())startCheck();
    for(const end=Date.now()+ms;!ok()&&Date.now()<end;)await new Promise(r=>setTimeout(r,150));
    return ok();
  }, renderProfile, signInDlg, pfBack, pfOpen: t => { pfTab = t; } };
