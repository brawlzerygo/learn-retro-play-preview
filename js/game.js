/* Learn Retro Play: the game. Screens, the deck picker, and the duel: engine events (from js/worker.js) become animations on
 the 3D table (js/table.js) and the HUD; your choices go back to the engine. The engine decides every rule; this file only
 shows the duel and passes on what you pick. */
import { Table } from './table.js?v=760';
import * as S from './sfx.js?v=760';
import * as FX from './fx.js?v=760';
import { Board, layoutOf, matChoice, wideZones } from './boards.js?v=760';
import { NOTES, verLabel } from './notes.js?v=760';
import { BUGFIXES } from './bugfixes.js?v=760';
import { paintMenuBg } from './menubg.js?v=760';
import { initAccount, account as ACCT } from './account.js?v=760';
import { initRanks, xpAfterDuel, xvDemo } from './ranks.js?v=760';
import { welcome } from './welcome.js?v=760';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAVES = '.dlg,.veil,.msheet,.dlist,.czoom,.hintp,.logp,.amenu,.dial-menu,.toast,.mydecks';
{ const rm = Element.prototype.remove;
  Element.prototype.remove = function () {
    if (!REDUCED && this.isConnected && !this.dataset.leaving && this.matches && this.matches(LEAVES)) {
      this.dataset.leaving = '1'; this.removeAttribute('id'); this.classList.add('out'); setTimeout(() => rm.call(this), this.classList.contains('mpop') ? 250 : 170); return; }   // the card menu's fade is a touch longer so it reads as a fade
    return rm.call(this); }; }
const stage = $('#stage');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, document.hidden ? 0 : ms));
let scale = 1;
// touch screens and phones (Zack, 2026-11-24: "Touch + landscape"): .touch drops hover and key prompts, .phone (a touch screen
// where the stage shrinks below 0.6) scales the duel HUD and card text up from their corners (css/game.css)
const TAP = () => TOUCH ? 'tap' : 'click'; // on-screen words follow the device
const TOUCH = /[?&](touch|mobile|phone)\b/.test(location.search) || matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
/* the phone layout (Zack, 2026-11-24: "a specific mobile version/layout... doesnt need to be in landscape... could not affect the web
   experience"): phones get an upright stage 390 points wide and as tall as the screen (#stage.m, css/mobile.css), the upright Card Shop
   render and its camera, and phone screens built from the same game. Computers and tablets keep the 1920x1080 stage. ?mobile tries it. */
const FORCE_M = /[?&]mobile\b/.test(location.search);
/* tablets (Zack, 2026-12-01: "we can start with phone layout, as long as the ui works and it doesnt look/function awkwardly"): an iPad held
   upright gets the phone layout, a little wider than a phone's (TAB_W) so it isn't stretched tall; held sideways it keeps the computer
   layout with touch-sized buttons. Turning it switches layouts with a quick reload (tabletTurn): a duel in progress picks up where it was
   and an unsaved deck in the Deck Builder comes back. ?desktop keeps the computer layout. */
const TABLET = TOUCH && !FORCE_M && !/[?&](phone|desktop)\b/.test(location.search) && Math.min(screen.width, screen.height) >= 520;
const TAB_UP = TABLET && innerHeight > innerWidth;
const PHONE = FORCE_M || /[?&]phone\b/.test(location.search) || (TOUCH && Math.min(screen.width, screen.height) < 520) || TAB_UP;
// phones always get the phone UI: upright (#stage.m) or, held sideways, its landscape version (#stage.m.ml; Zack, 2026-11-25: "the landscape
// version on mobile is literally just the web ui. it needs to match the mobile ui but be formatted for landscape")
const uprightNow = () => FORCE_M || innerHeight >= innerWidth;
const MOBILE = PHONE;
// sideways phones were tried and set aside (Zack, 2026-11-25: "the landscape view looks super janky right now, lets just stick to upright"):
// LAND stays false and a phone held sideways sees "Turn your phone upright" (#rotate); the #stage.ml styles remain for a later try
let LAND = false;
let LG = { cx: 195 };     // landscape: the board's middle, for the hands
let SW = 1920, SH = 1080;
const MV = { w: 390, h: 845 };            // the upright render (1080x2340) drawn at the phone's width
// the board on phones (Zack, 2026-11-24: "a bit too much dead space between my hand and the board, lets make the board a bit bigger"):
// as wide as the phone allows (up to 106% of the render) and sitting just above the row (turn, Hint, phase) over your hand.
// In the render at full size the board with its rim spans y 215 to 510. The prompt and chain strip sit above it when there is room;
// on short phones (an SE) the board shrinks to fit under the computer's hand instead.
const sabPx = () => { const pr = $('#sabProbe'); return pr ? pr.offsetHeight : 10; };
// landscape phones: the landscape render (its board spans x 12.5-87.5% at the near edge and y 22.4-92.8%) between a left column (bars,
// prompt, chain) and a right column (turn, phase, Hint, your card's buttons), its near edge just above your hand
const LCOL = 188, RCOL = 128;
function lview() {
  const cw = SW - LCOL - RCOL; let w = cw / 0.75, h = w * 9 / 16; const maxH = (SH - 52 - 56) / 0.704; if (h > maxH) { h = maxH; w = h * 16 / 9; }
  const cx = LCOL + cw / 2; LG = { cx };
  return { w: Math.round(w), h: Math.round(h), ox: Math.round(cx - w / 2), oy: Math.round(SH - 52 - 0.928 * h), dpr: Math.min(2, (window.devicePixelRatio || 1) * scale) }; }   // 2x is as sharp as the eye sees at phone size; 3x drew 2.25 times the pixels and ran the phone hot
function mview() {
  if (LAND) return lview();
  const rowTop = SH - sabPx() - ROW_B - 48, bottom = rowTop - (SH >= 700 ? 24 : 10);   // 24 on taller phones, not 10: the board's Extra and Deck labels sit just under its zones and the key row covered them (duel look update, 2026-12-03)
  let k = Math.min(1.12, (bottom - 205) / 262); if (k < 0.9) k = Math.min(1.12, (bottom - 112) / 262);
  const w = Math.round(MV.w * k), h = Math.round(MV.h * k);
  // an upright tablet's stage is wider than the render: the 3D view spans the whole width with the same vertical framing (fw), so the
  // table and floor reach both edges and the board sits in the middle
  if (TAB_UP && SW > w) return { w: SW, h, fw: w, ox: 0, oy: Math.round(bottom - 499 * k), dpr: Math.min(2, (window.devicePixelRatio || 1) * scale) };
  return { w, h, ox: Math.round((MV.w - w) / 2), oy: Math.round(bottom - 499 * k), dpr: Math.min(2, (window.devicePixelRatio || 1) * scale) }; }
let ROW_B = 236, HW = 96;   // the row's distance above the safe bottom edge, and a hand card's width (css/mobile.css --row, .hc)
/* Hand size (game-design QoL, Dec 4): Small makes the hand about 75% and gives the height it frees to the field. Phones: smaller hand cards
   and a lower key row, so mview() draws the board bigger. Computers: the hand sits lower and the view zooms in a little. Saved per device */
const HAND_SMALL = () => SET.handSize === 'small';
const WEB_ZOOM = 1.07;
function applyHand() {
  const sm = HAND_SMALL(); stage.classList.toggle('hsm', sm);
  ROW_B = sm ? 201 : 236; HW = sm ? 72 : 96;
  fit(); if (typeof table !== 'undefined' && table && !MOBILE && table.zoomView) table.zoomView(sm ? WEB_ZOOM : 1);
  if (typeof D !== 'undefined' && D && D.disp) { renderHands(); pileCounts(); }
}
function switchLayout() {
  stage.classList.toggle('m', MOBILE); stage.classList.toggle('ml', LAND); document.documentElement.classList.toggle('m', MOBILE);
  try {
    closeSheet(); if (typeof closeCardZoom === 'function') closeCardZoom();
    if (table) rebuildTable();
    if (cur === 'build' && B.deck) renderBuilder(); if (cur === 'deck') renderDecks();
  } catch (e) { /* first call, before the game is set up */ }
}
function placeMid() { try { if (!table) return; const p = table.project(new (table.camera.position.constructor)(0, 0, 0)); stage.style.setProperty('--midy', Math.round(p.y) + 'px'); } catch (e) { /* no table yet */ } }
// the home-screen app draws under the status bar but iOS reports its height without that strip, which left a gap at the bottom
// (Zack, 2026-11-25: "only on the home screen version, lets extend this so as much space is used as possible"); there the game takes
// the phone's full screen height. In Safari the window height is right and stays as it is.
const homeApp = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
// the home-screen app draws on the whole screen, but iOS sizes the page 59 points short (the status bar's height) and clipped the game there,
// so the bottom bar was cut off (Zack, 2026-11-25: "bottom is still cut off even in duels"). There the page box is made the full screen
// height (html.hs in mobile.css) and the game fills it.
// iOS only: an installed Android app gets a window shorter than the screen (status and navigation bars), so the full screen height pushed
// the bottom row (your Life Points) off the screen there (R-1227, 2026-12-05: "too low on my screen", from the home-screen icon)
const IOSDEV = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const iosHome = () => IOSDEV && homeApp();
const phoneHeight = () => iosHome() ? Math.max(screen.height, screen.width) : innerHeight;
function fit() {
  if (PHONE) { document.documentElement.classList.toggle('hs', iosHome()); document.documentElement.classList.toggle('sideways', !uprightNow()); document.documentElement.classList.add('m'); if (!uprightNow()) return; }   // sideways: nothing to lay out until it turns back
  if (!MOBILE) { stage.style.width = stage.style.height = ''; }
  if (MOBILE) { if (LAND) { scale = innerHeight / 390; SH = 390; SW = Math.round(innerWidth / scale); } else { SW = TAB_UP ? Math.max(390, Math.min(TAB_W, Math.round(innerWidth * 800 / phoneHeight()))) : 390; scale = innerWidth / SW; SH = Math.round(phoneHeight() / scale); }
    stage.style.width = SW + 'px'; stage.style.height = SH + 'px'; stage.style.setProperty('--sw', SW + 'px');
    const v = mview(); for (const k of ['w', 'h', 'ox', 'oy']) stage.style.setProperty('--g' + k, v[k] + 'px');
    // the prompt strip: in the open band between the computer's hand and the board when there is one, else on the center line
    stage.style.setProperty('--cx', LG.cx + 'px');
    const top = v.oy + 237 * v.h / MV.h; if (!LAND && top - 112 >= 52) stage.style.setProperty('--py', Math.round(top - 26) + 'px'); else stage.style.removeProperty('--py'); stage.classList.toggle('mline', !LAND && top - 112 < 52); try { if (table) { table.setView(v); placeMid(); placeTrack(); } } catch (e) { /* the table isn't made yet */ } }
  else scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  // phones: the stage is pinned to the top-left of the real screen and fills it exactly, so the home-screen app (which runs under the status
  // bar, Zack, 2026-11-25: "pushed up and top is cut off, dead space at bottom") lines up the same as the browser; the safe-area insets
  // keep the bars clear of the notch and the home indicator
  stage.style.transform = MOBILE ? `scale(${scale})` : `translate(-50%,-50%) scale(${scale})`;
  stage.classList.toggle('m', MOBILE); stage.classList.toggle('ml', LAND); document.documentElement.classList.toggle('m', MOBILE);
  stage.classList.toggle('touch', TOUCH); stage.classList.toggle('phone', !MOBILE && TOUCH && scale < 0.6); }
const TAB_W = 600;   // the widest the phone layout gets on a tablet (phones are 390; the screens are built for up to about 430-480)
// a tablet turned the other way: reload into the other layout once the turn settles, carrying the duel (resume) or an unsaved deck
let turnT = 0;
function tabletTurn() {
  if (!TABLET || (innerHeight > innerWidth) === TAB_UP) return;
  // a draft, sealed or random run lives in this page: no reload there; a phone-layout iPad turned sideways shows the turn-upright note instead
  if (['draft', 'sealed', 'random'].includes(cur)) return;
  clearTimeout(turnT); turnT = setTimeout(() => {
    if ((innerHeight > innerWidth) === TAB_UP) return;
    try {
      if (cur === 'duel' && D && !D.over && localStorage.getItem('lrplay:resume')) sessionStorage.setItem('lrplay:turn', 'duel');
      else if (cur === 'build' && B.deck) sessionStorage.setItem('lrplay:turn', JSON.stringify({ build: B.deck, fmt: B.fmt, dirty: B.dirty }));
      else sessionStorage.setItem('lrplay:turn', JSON.stringify({ scr: cur }));
    } catch (e) {}
    location.reload();
  }, 450);
}
addEventListener('resize', () => { fit(); tabletTurn(); if (typeof placeComing === 'function') setTimeout(() => { placeComing(); if (D && table) pileCounts(); }, 50); }); fit();   // the tags re-measure against the screen edges after a re-fit
if (TABLET) { const at = document.querySelector('#a2hs .a2tag'); if (at) at.textContent = 'Recommended'; const rt = document.querySelector('#rotate'); if (rt) { rt.querySelector('b').textContent = 'Turn your iPad upright'; rt.querySelector('span').textContent = 'Finish this run first to switch to the sideways layout, or turn back upright to keep going.'; } }
// iOS reports a home-screen app's final size a moment after it opens, and again after turning: measure again then
for (const ev of ['orientationchange', 'pageshow', 'load']) addEventListener(ev, () => refit());
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
// phones: the stage is pinned to the screen, so the window itself must never scroll. iOS can leave the installed app's window scrolled
// after it was closed and reopened (Zack, 2026-11-30: "the top lines don't stick and the bottom of the page gets too high"), and coming
// back from the background fires no pageshow: snap the window back to the top and measure again whenever the app is shown or focused
// (not while typing: iOS scrolls the window on purpose to keep a text box above the keyboard; it is put back when the typing ends)
const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
function unscroll() { if (PHONE && !typing() && (scrollX || scrollY || (document.scrollingElement && document.scrollingElement.scrollTop))) { scrollTo(0, 0); if (document.scrollingElement) document.scrollingElement.scrollTop = 0; } }
addEventListener('scroll', unscroll, { passive: true });
const refit = () => { unscroll(); fit(); setTimeout(() => { unscroll(); fit(); }, 250); setTimeout(() => { unscroll(); fit(); }, 800); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) refit(); });
document.addEventListener('focusout', () => setTimeout(unscroll, 120));
addEventListener('focus', refit);
if (window.visualViewport) visualViewport.addEventListener('scroll', unscroll);
/* The stage never scrolls on purpose (overflow hidden), but the browser can still scroll it, e.g. to bring a focused button into view.
   On a phone it was left 44 px down after Brain Control's target pick: the board was drawn higher than the taps were measured, so a tap
   on a lit zone hit the row below and the duel waited forever on "Tap a lit zone" (a player's Discord report, 2026-12-05). Snap it back,
   and measure taps with any scroll counted so the board and the finger always agree */
const unscrollStage = () => { if ((stage.scrollTop || stage.scrollLeft) && !typing()) { stage.scrollTop = 0; stage.scrollLeft = 0; } };
stage.addEventListener('scroll', unscrollStage, { passive: true });
document.addEventListener('focusout', () => setTimeout(unscrollStage, 120));
const toStage = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale + stage.scrollLeft, y: (e.clientY - r.top) / scale + stage.scrollTop }; };

/* ---------- settings ---------- */
let navQuiet = 0;   // Back plays its own sound, so the screen change stays quiet
const SET = Object.assign({ vol: 50, speed: 'relaxed', hintLimit: '3', muted: false, theme: 'broadcast', table: 'rewind', share: true, undo: false, autoPass: true, cutins: 'big', zonePick: true, cpuOk: false, music: 50, vMenu: 100, vCard: 100, vEffect: 100, vBattle: 100, startWait: false, handSize: 'normal', hoverAct: true }, JSON.parse(localStorage.getItem('lrplay:set') || '{}'));
const saveSet = () => { localStorage.setItem('lrplay:set', JSON.stringify(SET)); if (SET.share === false) localStorage.removeItem('lrplay:pid'); };   // Link my duels off: forget the random id
const SPEED = { relaxed: 1.15, normal: 1.05, fast: 0.55, instant: 0.04 };   // a touch slower card moves (Zack, 2026-11-25: "slow down the card action animations just slightly")
const GAP = { relaxed: 1.6, normal: 1, fast: 0.55, instant: 0.04 };
const BEAT = { relaxed: 1100, normal: 450, fast: 160, instant: 0 };   // ms after each computer play
if (SET.musicV !== 2) { if (SET.music === 60) SET.music = 50; SET.musicV = 2; saveSet(); }   // once: the music default went from 60 to 50 (Zack, Dec 5: sound and music "at 50... for everybody"); a saved 60 was the old default
if (SET.paceV !== 2) { SET.speed = 'relaxed'; SET.paceV = 2; localStorage.setItem('lrplay:set', JSON.stringify(SET)); }   // once: everyone starts on Relaxed
S.setVolume(SET.vol / 100); S.setMuted(SET.muted); S.setMusicVolume((SET.music ?? 50) / 100); applyGroupVols(); S.load();
setTimeout(() => { musicFor(); S.loadMusic(); }, 300);   // music loads right after first paint, the menu track first (1.90)
// which music plays: the menu loop off the duel, the duel loop in it, the tense loop at 2000 LP or less; the end screen keeps its sting
function musicFor() { if (cur === 'load' || cur === 'results') return; if (cur === 'duel' && D && !D.preview) { if (D.over) return; return S.music(D.lp[0] <= 2000 || D.lp[1] <= 2000 ? 'tense' : 'duel'); } S.music('menu'); }
addEventListener('lr:show', () => musicFor());
/* per-type sound volumes (a player's ask, Dec 4): each row scales its group under the Sound effects master */
function applyGroupVols() { for (const [k, g] of [['vMenu', 'menu'], ['vCard', 'card'], ['vEffect', 'effect'], ['vBattle', 'battle']]) S.setGroupVolume(g, (SET[k] ?? 100) / 100); }
/* Custom duel keys (Discord ask, Dec 4: Attack on 1 and Confirm on Enter are too far apart for one hand). Web only. Defaults are today's keys;
   Attack's default is its number in the card menu. Saved in SET.keys; Confirm and Start turn may share a key (they never compete). */
/* Card keys (a player's ask, Zack picked option A on Dec 4; play/mockups/keys-dec4/SPEC.md): 1-9 pick your hand cards from the left, Q W E R T
   your Monster Zones and A S D F G your Spell and Trap Zones, left to right; M goes to Main Phase 2. To make room, End Phase moved from E to X,
   Sort hand from S to O and Full screen from F to L (a player's own End Phase key is kept). The fifth field of an action marks it new or moved */
const KEYACTS = [['attack', 'Attack', null], ['confirm', 'Confirm', 'Enter'], ['start', 'Start turn', 'Enter'], ['hint', 'Hint', 'h'], ['undo', 'Undo', 'z'], ['sort', 'Sort hand', 'o', 0, 'moved'], ['full', 'Full screen', 'l', 0, 'moved'],
  ['next', 'Next phase', 'ArrowRight', 1, 'new'], ['bp', 'Battle Phase', 'b', 1], ['mp2', 'Main Phase 2', 'm', 1, 'new'], ['end', 'End Phase', 'x', 1, 'moved'], ['gy', 'Your Graveyard (Shift: theirs)', 'c', 0, 'new'], ['xd', 'Your Extra Deck', 'v', 0, 'new']];   // R-1252 (Hotfix v730): G and X were taken (Spell and Trap Zone 5, End Phase)
const KEYCARDS = [...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ['h' + n, 'Hand card ' + n, String(n)]), ...'qwert'.split('').map((k, i) => ['m' + (i + 1), 'Monster Zone ' + (i + 1), k]), ...'asdfg'.split('').map((k, i) => ['s' + (i + 1), 'Spell and Trap Zone ' + (i + 1), k])];
/* Hotkey groups and changeable fixed keys (a player's video, Dec 5): Pass, Pause, Yes, No and Why get their own keys; each group (hand, field,
   Spell/Trap, these keys) turns off on its own (SET.kgOff); Esc always opens the menu and backs out */
const KEYFIX = [['pass', 'Pass', ' '], ['pause', 'Pause the computer', 'p'], ['yes', 'Yes', 'y'], ['no', 'No', 'n'], ['why', 'Why a move is greyed out', '?']];
const KEYALL = [...KEYACTS, ...KEYCARDS, ...KEYFIX];
const KEY_RESERVED = { Escape: 'Menu', Tab: 'the browser' };
const KGROUP = a => /^h\d$/.test(a) ? 'h' : /^m\d$/.test(a) ? 'm' : /^s\d$/.test(a) ? 's' : KEYFIX.some(x => x[0] === a) ? 'fix' : null;
const KGOFF = a => { const g = KGROUP(a); return !!(g && (SET.kgOff || {})[g]) || (a === 'pass' && SET.spaceAll === 'off'); };
const KEYOF = a => { const c = (SET.keys || {})[a]; return c !== undefined ? c : (KEYALL.find(x => x[0] === a) || [])[2]; };
const keyNorm = k => k && k.length === 1 ? k.toLowerCase() : k;
const HKOFF = () => SET.hotkeys === 'off';
/* the Pass key can also Attack, Confirm, Activate, say Yes and pick Attack Position, each switched on its own in Duel keys (Discord
   #suggestions, Dec 5, Hotfix v732); all off by default, they can cause misclicks. The v729 "Pass, Attack, Confirm" choice carries over */
const SPDO = () => SET.spaceDo || (SET.spaceAll === true ? { atk: true, ok: true } : {});
const SPACE = (e, w) => !!SPDO()[w] && keyIs(e, 'pass');
const SPACEALL = e => SPACE(e, 'atk') || SPACE(e, 'ok');   // Duel keys > Space: Pass, Attack and Confirm (a player's idea, Dec 5; off by default, it can cause misclicks)   // Settings > Duel keys > Hotkeys: Off turns every duel key off but Esc (a player's idea, Dec 5)
const keyIs = (e, a) => { if (e.metaKey || e.ctrlKey || e.altKey || HKOFF() || KGOFF(a)) return false; const k = KEYOF(a); if (k == null || k === '') return false; if (keyNorm(e.key) === keyNorm(k)) return true;
  return a === 'undo' && (SET.keys || {}).undo === undefined && keyNorm(e.key) === 'u'; };   // U kept working beside Z while the default is in use
const keyLab = k => k == null ? 'Menu number' : k === '' ? '' : k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k.replace(/^Arrow/, '');
const keyTag = a => HKOFF() || KGOFF(a) ? '' : keyLab(KEYOF(a));   // '' = no key: callers hide the empty key chip
/* Settings: one row per setting, ↑↓ to choose a row, ←→ to change it (Rewind's layout, Broadcast style) */
const SETROWS = [
  { k: 'speed', name: 'Duel speed', vals: ['relaxed', 'normal', 'fast', 'instant'], lab: v => v, desc: 'How fast cards move, banners play and the computer takes its turn. Relaxed gives you time to follow every play.' },
  { k: 'hintLimit', name: 'Hints per duel', vals: ['off', '1', '3', '5', 'unlimited'], lab: v => v, desc: 'A hint shows the strongest play and why it beats the next best, like the hint button on a chess site.' },
  { k: 'music', name: 'Music', vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud the menu and duel music is. 0 turns it off.' },
  { k: 'vol', name: 'Sound effects', vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud every sound effect is. The four rows below set each kind on its own.' },
  { k: 'vMenu', mname: 'Menu', name: 'Menu sounds', sub: true, vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud menu sounds (clicks, screen changes, hovers) are. 0 turns them off.' },
  { k: 'vCard', mname: 'Cards', name: 'Card sounds', sub: true, vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud card sounds (draw, place, Set, flip, summon, Synchro) are. 0 turns them off.' },
  { k: 'vEffect', mname: 'Effects', name: 'Effect sounds', sub: true, vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud effect sounds (activations and chains) are. 0 turns them off.' },
  { k: 'vBattle', mname: 'Battle', name: 'Battle and turn sounds', sub: true, vals: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], blocks: true, desc: 'How loud battle and turn sounds (attacks, hits, destroys, Life Points, turns, phases, win and lose) are. 0 turns them off.' },
  { k: 'muted', name: 'Sound', vals: [false, true], lab: v => v ? 'off' : 'on', desc: 'Turn every sound on or off.' },
  /* renamed from "Skip minor chances" (a player's question, 2026-12-03: "What does skip minor chances mean?"); same setting and values */
  { k: 'autoPass', name: 'Fewer response prompts', short: 'Once you pass, you are not asked again until the computer does something new.', tip: true, vals: [true, false], lab: v => v ? 'on' : 'off', desc: 'On: once you pass, the duel doesn\'t ask you again until something new happens. You are still asked after your opponent does something, after your own play, and when one of your effects is waiting to activate.\nOff: the duel stops and asks you at every chance to respond.' },
  /* players' asks (Dec 4): wait on a Start turn bar when the computer's turn ends, to read the board before drawing */
  { k: 'startWait', name: 'Start of your turn', short: 'Start your turn yourself, so you can read the board first.', tip: true, vals: [false, true], lab: v => v ? 'wait for me' : 'automatic', desc: 'Automatic: your turn starts as soon as the computer\'s turn ends.\nWait for me: when the computer\'s turn ends, the duel waits until you press Enter or tap Start turn, so you can read the board before you draw.' },
  /* a player's ask (Dec 3): tap OK after each computer play, so the duel can be followed at Fast speed */
  { k: 'cpuOk', name: 'Confirm computer plays', short: 'Tap OK after each computer summon or effect.', tip: true, vals: [false, true], lab: v => v ? 'on' : 'off', desc: 'On: the duel waits after every computer summon and every card or effect it activates, until you tap OK.\nOff: the computer plays on at your Duel speed.' },
  /* the big summon cut-in only for big summons by default (a player's report, 2026-12-03: it covered the board on phones for a Level 3) */
  { k: 'cutins', name: 'Summon cut-ins', short: 'The big banner with the monster\'s art when a monster is summoned.', tip: true, vals: ['big', 'all', 'off'], lab: v => ({ big: 'big only', all: 'all', off: 'off' })[v], desc: 'Big only: Synchro, Fusion, Ritual and Tribute Summons, and Special Summons of Level 7 or higher or 2500+ ATK.\nAll: every Special and Tribute Summon.\nOff: no cut-in; the card lands on the board.' },
  { k: 'undo', name: 'Undo plays', tip: true, vals: [false, 'ask', true], lab: v => v === 'ask' ? 'ask first' : v ? 'on' : 'off', desc: 'Off: no Undo button.\nAsk first: an Undo button in duels that checks with you before it takes back your last play.\nOn: Undo takes it back right away.\nYour last play is undone with everything after it, the computer\'s replies included. A pass you make counts as a play, so Undo can take back just one pass. Duels where you use Undo count in your stats but earn no bonus XP.' },
  /* a player's request, 2026-12-03 (Zack: "zone selection, on or off"): off plays a card straight into a zone, middle first */
  /* Card actions on hover (a player's ask, Dec 3): live since v615 for everyone on computers; this switch lets a player turn it off.
     On by default so nobody loses it (the spec asked for off by default; Zack decides on the card) */
  ...(TOUCH ? [] : [{ k: 'hoverAct', name: 'Card actions on hover', short: 'Show a card\'s actions when you point at it, without clicking.', tip: true, vals: [true, false], lab: v => v ? 'on' : 'off', desc: 'On: resting the pointer on a card opens its actions (Summon, Set, Activate). Clicking still works.\nOff: a card\'s actions open only when you click it.' }]),
  { k: 'handSize', name: 'Hand size', short: 'Make your hand smaller so the field cards are bigger.', tip: true, vals: ['normal', 'small'], lab: v => v, desc: 'Normal: the hand at full size.\nSmall: the hand about three quarters the size, and the field cards bigger. Saved on this device.' },
  { k: 'zonePick', name: 'Zone selection', short: 'Choose which zone a card goes in, or let it go straight in.', tip: true, vals: [true, false], lab: v => v ? 'on' : 'off', desc: 'On: when more than one zone is open, you tap the zone you want.\nOff: the card goes straight into an open zone, the middle one first, then the ones beside it.' },
  { k: 'confirmPlay', name: 'Confirm plays', short: 'Ask before a card is played, so a misclick can be taken back.', vals: [false, true], lab: v => v ? 'on' : 'off', desc: 'On: after you pick Summon, Set or Activate, the game asks first, and Cancel keeps the card where it was.\nOff: the card is played right away.' },   // a player's idea (Discord, Dec 5)
  { k: 'whyMore', name: 'Show greyed-out actions', short: 'Show the actions a card can\'t take right now, and why.', vals: [false, true], lab: v => v ? 'on' : 'off', desc: 'Off: actions a card can\'t take right now fold under More in its menu.\nOn: they always show, each with the reason and a Why? button.' },   // R-1248 (Hotfix v730); More in the card menu sets the same value
  ...[['sum', 'summons', 'a monster is summoned'], ['atk', 'attacks', 'a monster attacks'], ['eff', 'effects', 'a card or effect is activated']].map(([x, w, when]) => ({ k: 'ask_' + x, name: 'Respond to ' + w, short: `Ask me to respond when ${when}.`, vals: [true, false], lab: v => v ? 'on' : 'off', desc: `On: when ${when} and you have a card that can answer, the game stops and asks.\nOff: those chances pass by themselves for the whole duel. The Muted key on the board turns it back on.` })),   // a player's idea; game-design's call, Dec 5
  { k: 'share', name: 'Link my duels', tip: true, vals: [true, false], lab: v => v ? 'on' : 'off', desc: 'Finished duels (decks and moves) are sent to Learn Retro and used only to improve the computer\'s decisions.', link: ['https://learnretro.com/privacy/', 'More on the privacy page'] },
  /* a player's ask (Hotfix v732): turn the small key labels on cards off from Settings; the same value as Duel keys > Show the keys */
  ...(TOUCH ? [] : [{ k: 'keyCaps', name: 'Key labels on cards', short: 'The small key letters on the corners of your cards and zones.', vals: ['off', 'shift', 'always'], lab: v => ({ off: 'off', shift: 'while holding Shift', always: 'always' })[v] || 'off', desc: 'Off: no key labels on cards. The keys still work.\nWhile holding Shift: the labels show only while you hold Shift.\nAlways: every hand card and zone shows its key.' }]),
  ...(TOUCH ? [] : [{ k: 'readKeys', name: 'Card view arrow keys', short: 'The left and right arrow keys read the next card in the card view.', vals: [true, false], lab: v => v ? 'on' : 'off', desc: 'On: while a card is open in the card view, the left and right arrow keys read the card before or after it. A key you set yourself in Duel keys always comes first.\nOff: the arrow keys never move the card view. Its arrow buttons still work.' }]),
  ...(TOUCH ? [] : [{ k: 'keys', name: 'Duel keys', open: () => keysPicker(), vals: [{}], lab: v => v && Object.keys(v).length ? 'custom' : 'default', desc: 'Pick your own keys for actions, the phases, your hand cards (1 to 9) and your zones (Q W E R T, A S D F G).' }]),
  { k: 'tours', name: 'Screen tours', open: () => tourReplay(), vals: [0], lab: () => 'Show again', desc: 'The quick guided tour of each screen shows the first time you open it. Show them all again from here.' },
  { k: 'table', name: 'Table', open: () => boardPicker(), vals: ['rewind', 'rune', 'dragon', 'caster', 'fiend', 'light', 'dark'], lab: v => ({ rewind: 'Rewind', rune: 'Runestone', dragon: 'Dragon', caster: 'Spellcaster', fiend: 'Fiend', light: 'Light', dark: 'Dark' })[v] || 'Rewind', desc: 'The world your duels are played in. Every board reacts to each play.' },   // boards.js (Zack, 2026-11-26: picked Rewind and Runestone, then the themed boards but Toon; Card Shop retired, Rewind the default)
];
if (!SETROWS.find(r => r.k === 'table').vals.includes(SET.table)) SET.table = 'rewind';   // Card Shop retired (2026-11-26): its players move to Rewind
let setRow = 0, tipOpen = -1;   // tipOpen: the row whose info tooltip is open (opens on click only; Zack, 2026-11-29)
// themes share one layout; a class on the stage swaps the look (css/rewind.css)
// Rewind is in the back pocket (Zack, 2026-11-24): Broadcast always; set REWIND_PICKER true to bring back the Settings row and the T key
const REWIND_PICKER = false;
if (!REWIND_PICKER) SET.theme = 'broadcast';
function applyTheme() { stage.classList.toggle('th-rewind', SET.theme === 'rewind'); }
applyTheme();
if (HAND_SMALL()) { stage.classList.add('hsm'); ROW_B = 201; HW = 72; fit(); }   // the saved Hand size, before the table is built
const fmtDesc = t => esc(t).split('\n').map(l => l.replace(/^(Off|Ask first|On|Automatic|Wait for me|Normal|Small):/, '<b>$1:</b>')).join('<br>');
// setting values start with a capital: On, Off, Ask first (Zack, 2026-11-29: "capitalize all the options in the settings menu")
const capV = t => { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); };
function renderSettings() {
  $('#setList').innerHTML = SETROWS.map((r, i) => { const v = SET[r.k] != null ? SET[r.k] : r.vals[0];
    const val = r.blocks ? `<span class="blocks">${r.vals.slice(1).map(x => `<i class="${x <= v ? 'f' : ''}"></i>`).join('')}</span><span class="vn">${v}</span>` : `<span class="vt">${capV(r.lab(v))}</span>`;
    return `${r.grp && (i === 0 || SETROWS[i - 1].grp !== r.grp) ? `<div class="vgrp">${r.grp}</div>` : ''}<div class="vrow ${i === setRow ? 'on' : ''}${r.sub ? ' vsub' : ''}" data-i="${i}"><span>${MOBILE && r.mname ? r.mname : r.name}${r.tip ? `<span class="vtip${tipOpen === i ? ' open' : ''}" tabindex="0" role="button" aria-expanded="${tipOpen === i}" aria-label="About this setting">i<span class="vtipbox">${fmtDesc(r.desc)}${r.link ? ` <a href="${r.link[0]}" target="_blank" rel="noopener">${r.link[1]}</a>` : ''}</span></span>` : ''}</span><span class="dots"></span>${r.k === 'table' ? `<span class="bthumb" data-prev="1" style="background-image:url(${prevImg(v, 1)})"></span><span class="val tval"><span class="vt">${capV(r.lab(v))}</span><span class="bchg" data-prev="1">Change</span></span></div>` : `<span class="val"><span class="arr" data-d="-1"><svg><use href="#i-tl"/></svg></span>${val}<span class="arr" data-d="1"><svg><use href="#i-tr"/></svg></span>${r.soon ? `<span class="soonv">${r.soon}</span>` : ''}</span></div>`}`; }).join('');
  { const L = $('#setList'), on = L.querySelector('.vrow.on'); if (on && L.scrollHeight > L.clientHeight) { if (on.offsetTop < L.scrollTop) L.scrollTop = on.offsetTop; else if (on.offsetTop + on.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = on.offsetTop + on.offsetHeight - L.clientHeight; } }
  const sr = SETROWS[setRow];
  $('#setDesc').innerHTML = fmtDesc(sr.desc) + (sr.k === 'keys' ? ` Click the row${MOBILE ? '' : ' (or press Enter)'} to change them.` : '') + (sr.k === 'table' ? ` ${TAP()[0].toUpperCase() + TAP().slice(1)} the row to see every table${MOBILE ? '' : ' (or press Enter)'}.` : '') + (sr.link ? ` <a href="${sr.link[0]}" target="_blank" rel="noopener">${sr.link[1]}</a>` : '');
}
// the board preview (Zack, 2026-11-26: "a preview option in the settings so players can see a preview of the board"): a still of each table,
// the phone one on phones (assets/scenes/prev-<id>[-m].jpg, frames from tools/record.mjs duel clips)
// small: the 640 px (web) / 300 px (phone) copies for thumbnails (prev-<id>[-m]-s.jpg, ffmpeg -q:v 4), so the picker doesn't load 7 full stills
const prevImg = (v, small) => `assets/scenes/prev-${v || 'rewind'}${MOBILE ? '-m' : ''}${small ? '-s' : ''}.jpg?b=2`;
// the board picker (Zack, 2026-11-26: "when someone is looking at the preview image, they can select that board... not sure if
// arrows/cycling thru them is the best experience"; mock-up mockups/board-picker/): every table at once, the one you look at large
// with its own Use button. Web: a grid on the right, arrows move, Enter uses, Esc closes. Phones: a swipe row and a pinned button.
const BOARD_INFO = {
  rewind: 'A cozy den: plank floor, a striped rug round the board, and lights that run with every play.',
  rune: 'Carved stone with light running through its channels. Standing stones flare on big summons.',
  dragon: 'Scorched stone and dragon marks. Fire runs the lanes when a big monster lands.',
  caster: 'An arcane study table with staff and swirl marks that glow with every spell.',
  fiend: 'A dark altar of skulls and thorns. It burns red as Life Points drop.',
  light: 'Bright marble and sunbursts. Sparkles answer every summon.',
  dark: 'Moonlit black stone and ink swirls that ripple on every attack.',
};
function keysPicker() {
  if ($('#kpick')) return;
  const d = document.createElement('div'); d.id = 'kpick'; d.className = 'dlg pn kpick'; const v = document.createElement('div'); v.className = 'veil';
  let wait = null, msg = '';
  /* any action can have a number key now (Zack pressed Start building on a Discord report, Dec 5: number keys stayed locked even with
     hand cards off): an open card menu reads its numbers first (duelKey), so the two don't clash. A key in a group that is turned off
     (hand cards, zones, more keys) is free to take */
  const taken = (k, a) => { const kn = keyNorm(k); if (KEY_RESERVED[k] || KEY_RESERVED[kn]) return KEY_RESERVED[k] || KEY_RESERVED[kn];
    const o = KEYALL.find(([x]) => x !== a && !((a === 'confirm' && x === 'start') || (a === 'start' && x === 'confirm')) && !KGOFF(x) && KEYOF(x) != null && keyNorm(KEYOF(x)) === kn); return o ? o[1] : null; };
  const tag = t => t ? `<em class="ktag">${t === 'new' ? 'New' : 'Moved'}</em>` : '';
  const lab = a => keyLab(KEYOF(a)) || 'Off';
  const row = ([a, n, , , t]) => `<div class="krow${wait === a ? ' wait' : ''}${KEYOF(a) === '' ? ' off' : ''}"><span>${n}${tag(t)}</span><button class="gb sm kkey" data-a="${a}">${wait === a ? 'Press a key…' : esc(lab(a))}<span class="shine"></span></button></div>`;
  const gsw = g => `<button class="gb sm kgsw${(SET.kgOff || {})[g] ? ' off' : ''}" data-kg="${g}">${(SET.kgOff || {})[g] ? 'Off' : 'On'}<span class="shine"></span></button>`;
  const glbl = (t, g) => `<div class="klbl kglbl"><span>${t}</span>${gsw(g)}</div>`;
  const gdim = g => (SET.kgOff || {})[g] ? ' kgdim' : '';
  const caps = (pre, sub) => `<div class="kcaps${sub ? '' : ' nine'}">${KEYCARDS.filter(([a]) => a[0] === pre).map(([a, n]) => `<button class="gb sm kkey kcap${wait === a ? ' wait' : ''}" data-a="${a}" title="${n}">${wait === a ? '…' : esc(lab(a))}<span class="shine"></span></button>`).join('')}</div>`;
  const SHOW = { always: 'Always', shift: 'While holding Shift', off: 'Off' };
  const SPW = [['atk', 'Attack'], ['ok', 'Confirm'], ['act', 'Activate'], ['yes', 'Yes'], ['pos', 'Attack Position']];
  const draw = () => {
    const on = !HKOFF(), spOn = SET.spaceAll !== 'off', sp = SPDO(), PK = esc(keyLab(KEYOF('pass')) || 'Pass key');
    const sprow = ([w, n]) => `<div class="krow${spOn && sp[w] ? '' : ' off'}"><span>${n}</span><button class="gb sm kkey kgsw${spOn && sp[w] ? '' : ' off'}" data-spw="${w}">${spOn && sp[w] ? 'On' : 'Off'}<span class="shine"></span></button></div>`;
    // the note about moved keys names only the ones still on their default key (a player's panel showed it after he had changed them, Dec 5)
    const MOVED = [['end', 'End Phase'], ['sort', 'Sort hand'], ['full', 'Full screen']].filter(([a]) => (SET.keys || {})[a] === undefined).map(([a, n]) => `${n} is ${keyLab(KEYOF(a))}`);
    d.innerHTML = `<h3 class="disp">Duel keys</h3><div class="krow khk"><span>Hotkeys</span><button class="gb sm kkey" data-hk>${on ? 'On' : 'Off'}<span class="shine"></span></button></div>
      <p class="ksub">${on ? 'Click a key, then press the new one. Backspace turns that key off.' : 'Every duel key is off, except Esc for the menu.'}</p><div class="kcols${on ? '' : ' kdim'}"><div class="kcol">
        <div class="klbl">Actions</div><div class="klist">${KEYACTS.filter(x => !x[3]).map(row).join('')}</div>
        <div class="klbl">Phases</div><div class="klist">${KEYACTS.filter(x => x[3]).map(row).join('')}</div></div>
      <div class="kcol">${glbl('Hand cards', 'h')}<div class="kgbody${gdim('h')}"><p class="khelp">1 is the card furthest left in your hand.</p>${caps('h')}</div>
        ${glbl('Monster Zones', 'm')}<div class="kgbody${gdim('m')}"><p class="khelp">Left to right</p>${caps('m', 1)}</div>
        ${glbl('Spell and Trap Zones', 's')}<div class="kgbody${gdim('s')}"><p class="khelp">Left to right</p>${caps('s', 1)}</div>
        <div class="klbl">Pass key (${PK})</div><div class="klist kspace"><div class="krow"><span>Pass</span><button class="gb sm kkey kgsw${spOn ? '' : ' off'}" data-space>${spOn ? 'On' : 'Off'}<span class="shine"></span></button></div>
          <p class="khelp">${PK} also does:</p><div class="${spOn ? '' : 'kgdim'}">${SPW.map(sprow).join('')}</div></div>
        <div class="klbl">Key labels on cards</div><div class="klist"><div class="krow"><span>Show the keys</span><button class="gb sm kkey" data-show>${SHOW[SET.keyCaps || 'off']}<span class="shine"></span></button></div></div>
        ${glbl('More keys', 'fix')}<div class="klist kfixed kgbody${gdim('fix')}"><div class="krow"><span>Menu, or back out</span><span class="kfix">Esc</span></div>${KEYFIX.map(row).join('')}</div></div></div>
      <p class="kmsg">${esc(msg || (MOVED.length ? `E, S and F pick zones, so ${MOVED.join(', ')}.` : ''))}</p><div class="btns"><button class="gb" data-reset>Reset to defaults<span class="shine"></span></button><button class="gb pri" data-x>Done<span class="shine"></span></button></div>`; };
  const close = () => { document.removeEventListener('keydown', key, true); d.remove(); v.remove(); hintButton(); undoButton(); renderSettings(); keyLabels(); };
  const key = e => { e.preventDefault(); e.stopImmediatePropagation();
    if (!wait) { if (e.key === 'Escape' || e.key === 'Enter') close(); return; }
    if (e.key === 'Escape') { wait = null; msg = ''; draw(); return; }
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
    if (e.key === 'Backspace' || e.key === 'Delete') { SET.keys = { ...(SET.keys || {}), [wait]: '' }; saveSet(); msg = ''; wait = null; S.play('click'); draw(); return; }
    const t = taken(e.key, wait); if (t) { msg = `${keyLab(e.key)} is taken by ${t}.`; S.play('error'); draw(); return; }
    SET.keys = { ...(SET.keys || {}), [wait]: e.key.length === 1 ? e.key.toLowerCase() : e.key }; saveSet(); msg = ''; wait = null; S.play('click'); draw(); };
  d.onclick = e => { if (e.target.closest('[data-hk]')) { SET.hotkeys = HKOFF() ? 'on' : 'off'; saveSet(); wait = null; msg = ''; S.play('click'); draw(); return; }
    const kg = e.target.closest('[data-kg]'); if (kg) { if (HKOFF()) return; const g = kg.dataset.kg; SET.kgOff = { ...(SET.kgOff || {}), [g]: !(SET.kgOff || {})[g] }; saveSet(); wait = null; msg = ''; S.play('click'); draw(); return; }
    const b = e.target.closest('[data-a]'); if (b && (HKOFF() || (SET.kgOff || {})[KGROUP(b.dataset.a)])) return; if (b) { wait = b.dataset.a; msg = ''; S.play('click'); draw(); return; }
    if (e.target.closest('[data-space]')) { SET.spaceDo = SPDO(); SET.spaceAll = SET.spaceAll === 'off' ? false : 'off'; saveSet(); S.play('click'); draw(); return; }
    const sw = e.target.closest('[data-spw]'); if (sw) { if (SET.spaceAll === 'off') return; const w = sw.dataset.spw; SET.spaceDo = { ...SPDO(), [w]: !SPDO()[w] }; if (SET.spaceAll === true) SET.spaceAll = false; saveSet(); S.play('click'); draw(); return; }
    if (e.target.closest('[data-show]')) { const o = Object.keys(SHOW), c = SET.keyCaps || 'off'; SET.keyCaps = o[(o.indexOf(c) + 1) % o.length]; saveSet(); S.play('click'); draw(); return; }
    if (e.target.closest('[data-reset]')) { delete SET.keys; delete SET.kgOff; delete SET.spaceDo; SET.spaceAll = false; saveSet(); wait = null; msg = 'Back to the default keys.'; S.play('click'); draw(); return; } if (e.target.closest('[data-x]')) close(); };
  v.onclick = close; draw(); document.addEventListener('keydown', key, true); stage.append(v, d); S.play('select');
}
function boardPicker() {
  if ($('#bpick')) return;
  const r = SETROWS.find(x => x.k === 'table'), ids = r.vals; let f = matChoice(SET.table);
  const d = document.createElement('div'); d.id = 'bpick'; d.className = 'bpick';
  const tick = '<span class="ck"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  const draw = () => {
    const using = matChoice(SET.table), inUse = f === using;
    const btn = inUse ? `<button class="bpuse inuse" data-use><span>In use</span></button>` : `<button class="bpuse" data-use><span>Use ${esc(r.lab(f))}</span></button>`;
    d.innerHTML = `<button class="gb sm bpback" data-x><svg><use href="#i-tl"/></svg>Back<span class="shine"></span></button>
      <h2 class="bptitle">Choose your table<small>${MOBILE ? 'Tap a board to see it. Use it when it looks right.' : 'Click a board to see it big, then use it. Your duels are played on it.'}</small></h2>
      <div class="bphero"><div class="bpimg" style="background-image:url(${prevImg(f)})">${inUse ? '<div class="bptag">In use</div>' : ''}</div>
        <div class="bpcap"><div><div class="bpnm">${esc(r.lab(f))}</div><div class="bpds">${esc(BOARD_INFO[f] || '')}</div></div>${MOBILE ? '' : btn}</div></div>
      <div class="bpgal"><div class="bplbl"><span>All tables · ${ids.length}</span><span>${MOBILE ? 'Swipe for more' : 'Now: ' + esc(r.lab(using))}</span></div>
        <div class="bpgrid">${ids.map(id => `<div class="bpt${id === f ? ' on' : ''}" data-b="${id}" style="background-image:url(${prevImg(id, 1)})">${id === using ? tick : ''}<b>${esc(r.lab(id))}</b></div>`).join('')}</div></div>
      ${MOBILE ? btn : `<div class="bpkeys"><span><kbd>&#8592;&#8594;</kbd>Look through</span><span><kbd>Enter</kbd>Use this table</span><span><kbd>Esc</kbd>Back</span><span class="r">Changes take effect next duel</span></div>`}`;
    const on = d.querySelector('.bpt.on'); if (on && MOBILE) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  const look = id => { if (!id || id === f) return; f = id; S.play('hover'); const sc = MOBILE && d.querySelector('.bpgrid') ? d.querySelector('.bpgrid').scrollLeft : 0; draw(); if (MOBILE) d.querySelector('.bpgrid').scrollLeft = sc; };
  const use = () => { if (f === matChoice(SET.table)) { close(); return; } SET.table = f; saveSet(); if (table) rebuildTable(); S.play('select'); draw(); setTimeout(close, 420); };
  const close = () => { if (!d.isConnected) return; d.classList.add('out'); document.removeEventListener('keydown', key, true); setTimeout(() => d.remove(), 170); renderSettings(); };
  const key = e => { const k = e.key, i = ids.indexOf(f), cols = MOBILE ? 1 : 2;
    if (k === 'Escape') close(); else if (k === 'Enter' || k === ' ') use();
    else if (k === 'ArrowRight' || k === 'ArrowLeft') look(ids[(i + (k === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length]);
    else if (k === 'ArrowDown' || k === 'ArrowUp') look(ids[Math.max(0, Math.min(ids.length - 1, i + (k === 'ArrowDown' ? cols : -cols)))]);
    else return; e.preventDefault(); e.stopPropagation(); };
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) return close(); if (e.target.closest('[data-use]')) return use(); const t = e.target.closest('[data-b]'); if (t) look(t.dataset.b); });
  draw(); document.addEventListener('keydown', key, true); stage.appendChild(d); S.play('select');
}
function changeSetting(i, d) {
  const r = SETROWS[i]; const cur = SET[r.k] != null ? SET[r.k] : r.vals[0]; let j = r.vals.indexOf(cur); if (j < 0) j = 0;
  const nj = Math.max(0, Math.min(r.vals.length - 1, j + d)); if (nj === j) { S.play('error'); return; }
  SET[r.k] = r.vals[nj]; saveSet();
  if (r.k === 'music') S.setMusicVolume(SET.music / 100); if (r.k === 'vol') S.setVolume(SET.vol / 100); if (/^v[A-Z]/.test(r.k)) applyGroupVols(); if (r.k === 'muted') S.setMuted(SET.muted); if (r.k === 'speed' && table) table.speed = SPEED[SET.speed]; if (r.k === 'theme') applyTheme(); if (r.k === 'table' && table) rebuildTable(); if (r.k === 'cutins') FX.setCutins(SET.cutins); if (r.k === 'handSize') applyHand(); if (r.k === 'keyCaps') keyLabels();
  S.play('toggle'); renderSettings();
}
document.addEventListener('click', e => { if (tipOpen >= 0 && !e.target.closest('.vtip')) { tipOpen = -1; if ($('#setList')) renderSettings(); } }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && tipOpen >= 0) { tipOpen = -1; renderSettings(); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
$('#setList').onclick = e => { if (e.target.closest('a')) return; const row = e.target.closest('[data-i]'); if (!row) return; setRow = +row.dataset.i; if (e.target.closest('.vtipbox')) return; if (e.target.closest('.vtip')) { tipOpen = tipOpen === setRow ? -1 : setRow; renderSettings(); return; }  /* the info icon: click opens or closes its tooltip */ if (SETROWS[setRow].open) { renderSettings(); SETROWS[setRow].open(); return; } const a = e.target.closest('[data-d]'); if (a) changeSetting(setRow, +a.dataset.d); else { S.play('hover'); renderSettings(); } };
renderSettings();

/* ---------- data ---------- */
const FM = window.FORMATS, TOKEN_ART = window.TOKEN_ART;
const CARD = {}; for (const f in FM) CARD[f] = new Map(FM[f].cards.map(c => [String(c.id), c]));
const TOK = { 'tok-sheep': { n: 'Sheep Token', k: 'token', a: 'EARTH', r: 'Beast', lv: 1, atk: '0', def: '0', tx: 'A token made by Scapegoat.' }, 'tok-gorz': { n: 'Emissary of Darkness Token', k: 'token', a: 'LIGHT', r: 'Fairy', lv: 7, atk: '?', def: '?', tx: 'A token made by Gorz the Emissary of Darkness.' } };
const rec = (f, id) => id == null ? null : (CARD[f].get(String(id)) || TOK[id] || null);
// menu tile art (Zack, 2026-11-25): the art-only crop from assets/art/ (tools/build_tile_art.mjs), or the full card cropped to its art box
const TILE_ART = new Set([...(self.TILE_ART || []), 82301904, 70781052].map(Number));   // + No Banlist's Chaos Emperor Dragon and the Random pool's Summoned Skull
const tileBg = id => TILE_ART.has(+id) ? `<div class="art" style="background-image:url(assets/art/${id}.webp)"></div>` : `<div class="art framed" style="background-image:url(${artUrl(id)})"></div>`;
// profile pictures (1.89 hotfix, account.js pfpPicker): a monster's art as a round crop, the art-only file when there is one,
// else the full card zoomed to its art box (the box sits at 50..371 x 111..432 on our 421x614 card images)
const pfpStyle = id => TILE_ART.has(+id) ? `background-image:url(assets/art/${+id}.webp);background-size:cover;background-position:center 28%` : `background-image:url(${artUrl(+id)});background-size:131% auto;background-position:50% 37.9%`;
let PFPMON = null;
const pfpMonsters = () => PFPMON || (PFPMON = (() => { const m = new Map();
  for (const f in CARD) for (const c of CARD[f].values()) if (!['spell', 'trap', 'token'].includes(c.k)) { const x = m.get(c.id); if (x) x.f.push(f); else m.set(c.id, { id: c.id, n: c.n, k: c.k, f: [f] }); }
  return [...m.values()]; })());
const pfpMine = () => { try { const v = localStorage.getItem('lrplay:pfp'); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
// a token with no art of its own gets a plain drawn token card (a player's report, 2026-11-30: Insect Queen's token was a black card):
// the Rewind look, its name, Attribute, Type, Level and ATK/DEF from the engine (TOK, filled by the duel host's toks)
const TOKTILE = new Map();
function tokenTile(id) {
  if (TOKTILE.has(id)) return TOKTILE.get(id);
  const r = TOK[id] || { n: id.replace(/^tok-/, '').split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') }, W2 = 421, H2 = 614;
  const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const x = cv.getContext('2d');
  x.fillStyle = '#17120f'; x.fillRect(0, 0, W2, H2); x.strokeStyle = '#4a3c31'; x.lineWidth = 10; x.strokeRect(5, 5, W2 - 10, H2 - 10);
  x.fillStyle = '#ff5b1f'; x.fillRect(22, 26, W2 - 44, 7); x.fillStyle = '#f59e0b'; x.fillRect(22, 40, W2 - 44, 7);
  x.fillStyle = '#f59e0b'; x.font = "700 26px 'Space Mono', monospace"; x.textAlign = 'center'; x.fillText('TOKEN', W2 / 2, 100);
  x.fillStyle = '#f3ead9'; x.font = "700 44px 'Space Grotesk', sans-serif";
  const words = String(r.n || 'Token').replace(/ Token$/, '').split(' '), lines = []; let ln = '';
  for (const w of words) { const t = ln ? ln + ' ' + w : w; if (x.measureText(t).width > W2 - 60 && ln) { lines.push(ln); ln = w; } else ln = t; } if (ln) lines.push(ln);
  lines.slice(0, 4).forEach((l, i) => x.fillText(l, W2 / 2, 250 - (Math.min(lines.length, 4) - 1) * 26 + i * 52));
  x.fillStyle = '#a89c8d'; x.font = "700 22px 'Space Mono', monospace";
  if (r.a || r.r) x.fillText([r.a, r.r].filter(Boolean).join(' / ').toUpperCase(), W2 / 2, 420);
  if (r.lv) x.fillText('LEVEL ' + r.lv, W2 / 2, 456);
  x.fillStyle = '#221b16'; x.fillRect(22, 510, W2 - 44, 76); x.fillStyle = '#f3ead9'; x.font = "700 30px 'Space Mono', monospace";
  x.fillText(`ATK ${r.atk != null ? r.atk : '?'}  DEF ${r.def != null ? r.def : '?'}`, W2 / 2, 560);
  const url = cv.toDataURL('image/png'); TOKTILE.set(id, url); return url;
}
const MYS_PATHS = '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>';   // lucide-static circle-help, ISC
const MYS_IMG = 'assets/art/38723936.webp';   // the Mystery deck's picture: Question's artwork (Zack, 2026-12-01)
const MYS_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${MYS_PATHS}</svg>`;
const artUrl0 = id => id == null ? 'img/back.webp' : typeof id === 'string' && TOKEN_ART[id] ? `img/${TOKEN_ART[id][0]}.webp` : typeof id === 'string' && id.startsWith('tok-') ? tokenTile(id) : `img/${id}.webp`;
/* card pictures that fail to load (players' reports of black cards, R-1094, R-1247 and others, mostly phones): every picture the game
   shows is watched; a failed one is tried again 3 times at a fresh address (past any cached failure), and when one works, every element
   showing the old address switches to it and later uses get the working address. The table does the same for its own pictures (table.js faceMat) */
const ART_OK = new Set(), ART_TRY = new Set(), ART_ALT = new Map();
function artWatch(url) {
  if (ART_OK.has(url) || ART_TRY.has(url) || ART_ALT.has(url) || /^(data|blob):/.test(url)) return; ART_TRY.add(url);
  const go = n => { const im = new Image(), src = n ? url + (url.includes('?') ? '&' : '?') + 'r=' + n : url;
    im.onload = () => { ART_TRY.delete(url); if (!n) { ART_OK.add(url); return; } ART_ALT.set(url, src);
      for (const el of document.querySelectorAll('[style*="' + url + '"]')) if (!el.style.backgroundImage.includes(src)) el.style.backgroundImage = el.style.backgroundImage.split(url).join(src);
      for (const el of document.querySelectorAll('img[src="' + url + '"]')) el.src = src; };
    im.onerror = () => { if (n < 3) setTimeout(() => go(n + 1), [900, 2500, 6000][n]); else ART_TRY.delete(url); };   // given up: the next use tries again
    im.src = src; };
  go(0);
}
const artUrl = id => { const u = artUrl0(id); if (ART_ALT.has(u)) return ART_ALT.get(u); artWatch(u); return u; };
// a duel's pictures start loading when it starts (both decks), so a card drawn on a slow connection is already there
const artPreload = ids => { for (const id of new Set(ids)) if (id != null) artUrl(id); };

/* ---------- the duel host ---------- */
// the duel host: the rules come from YGOPro (the old engine was removed after 1.84)
const AITIME = /[?&]aitime\b/.test(location.search);   // testing only: ?aitime times every computer decision and shows the slowest in a corner
const newWorker = () => new Worker('js/worker.js?v=760' + (AITIME ? '&aitime' : '') + (window.FORMATS && window.FORMATS.pc ? '&pc=1' : '') + ((/[?&]yv=([123456])\b/.exec(location.search) || [])[1] ? '&yv=' + /[?&]yv=([123456])\b/.exec(location.search)[1] : ''));
let W = newWorker();
let READY = null, readyRes = null; const onReady = w => w.addEventListener('message', function h(e) { if (e.data.type === 'ready') { READY = e.data.formats; w.removeEventListener('message', h); readyRes(); } });
const readyP = new Promise(r => { readyRes = r; onReady(W); });
W.postMessage({ type: 'init' });
const onW = e => { const m = e.data; if (m.type === 'moments') { const r = momWait.get(m.id); if (r) { momWait.delete(m.id); r(m); } return; } if (m.type === 'why') { const r = whyWait.get(m.id); if (r) { whyWait.delete(m.id); r(m.res); } return; } if (m.type === 'costpeek') { const r = costWait.get(m.id); if (r) { costWait.delete(m.id); r(m.cost); } return; } if (m.type === 'update' && m.toks) Object.assign(TOK, m.toks); if (m.type === 'update' && m.resume && D && !RP && !D.practice) saveResume(m.resume); else if (m.type === 'update' && m.resume && D && D.practice && !D.preview) D.practice.last = m.resume;   /* practice: kept in memory so Edit setup can offer Resume */ if (m.type === 'checksetup') { const r = prChkWait.get(m.id); if (r) { prChkWait.delete(m.id); r(m.lines || []); } return; } if (m.type === 'update' && D && D.preview) prPvDraw(m); else if (m.type === 'update') duelUpdate(m); else if (m.type === 'hint') showHint(m); else if (m.type === 'rpl') replayInfo(m); else if (m.type === 'rmoves') { if (RP) { if (m.ok === false) { rpClose(); S.play('error'); return toast('This duel can\u2019t be replayed: it was played on an older version of the game.', 6000); } RP.moves = m.moves || []; rpRender(); } } else if (m.type === 'report') { if (m.for === 'save') saveDuel(m.data); else { const pre = D && D.reportPre; if (D) D.reportPre = null; reportForm(m.data, false, pre); } } else if (m.type === 'summary') { gotSummary(m.summary); } else if (m.type === 'reviewing') { const el = $('#resReview p.mute'); if (el) el.textContent = `Reviewing your duel… ${m.left} decisions left`; } else if (m.type === 'error') { console.error(m.message, m.stack); if (D && D.resuming) { clearResume(); D = null; show('title'); toast('Couldn\'t resume that duel, sorry. It was cleared.', 6000); return; } toast('Something went wrong in the engine: ' + m.message, 6000); } };
function aiTime(m) {
  let t; try { t = JSON.parse(localStorage.getItem('lrplay:aitime') || '{"ms":[],"plate":0}'); } catch (x) { t = { ms: [], plate: 0 }; }
  if (m) t.ms.push(m.ms); if (m === null) t.plate++; try { localStorage.setItem('lrplay:aitime', JSON.stringify(t)); } catch (x) {}
  const a = t.ms.slice().sort((x, y) => y - x), q = f => a.length ? (a[Math.floor(a.length * f)] / 1000).toFixed(2) + ' s' : '-';
  let el = $('#aitp'); if (!el) { el = document.createElement('div'); el.id = 'aitp'; el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:9999;background:#000c;color:#7fd;font:12px/1.35 monospace;padding:4px 7px;border-radius:6px;pointer-events:none;white-space:pre'; document.body.appendChild(el); }
  el.textContent = `CPU moves ${a.length}  1 in 10: ${q(0.1)}\n1 in 100: ${q(0.01)}  slowest: ${q(0)}  plate: ${t.plate}`;
}
if (AITIME) addEventListener('load', () => aiTime());
W.onmessage = e => { if (e.data && e.data.type === 'aitime') { aiTime(e.data); return; } if (e.data && e.data.type === 'rewindPeek') { const f = peekWait; peekWait = null; if (f) f(e.data); return; } if (e.data && e.data.type === 'side') { const f = sideWait; sideWait = null; if (f) f(e.data); return; } if (e.data && e.data.type === 'rewindList') { const f = rewindWait; rewindWait = null; if (f) f(e.data.points || []); return; } onW(e); };
/* Crash notes (Zack, 2026-12-01, after phone players reported the game closing mid-duel on 1.84 with no details): the last error the
   page or the duel host hit is kept in this browser and goes with the next Report a problem. A duel that was still running when the
   page went away without closing normally (iOS ends a page that runs out of memory without any event) is noted on the next visit.
   Nothing is sent on its own. */
const CRASH_K = 'lrplay:crash', LIVE_K = 'lrplay:induel';
const devName = () => PHONE ? 'phone' : TOUCH ? 'tablet' : 'web';
// the screen with each report: size, window, home-screen app or browser (a Goat phone report, R-1227, 2026-12-05, couldn't be placed without it)
const scrInfo = () => { try { return `${screen.width}x${screen.height} win ${innerWidth}x${innerHeight}${window.visualViewport ? ' vv ' + Math.round(visualViewport.width) + 'x' + Math.round(visualViewport.height) : ''} dpr ${devicePixelRatio} ${homeApp() ? 'home-screen app' : 'browser'} ${navigator.userAgent.slice(0, 160)}`; } catch (e) { return ''; } };
function crashNote(o) { try { localStorage.setItem(CRASH_K, JSON.stringify({ ...o, at: Date.now(), v: NOTES[0].v, dev: devName(), mem: navigator.deviceMemory || null, home: !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches) })); } catch (x) {} }
const crashRead = () => { try { const c = JSON.parse(localStorage.getItem(CRASH_K) || 'null'); return c && Date.now() - c.at < 3 * 864e5 ? c : null; } catch (x) { return null; } };
const crashLine = c => `${c.what}${c.msg ? ': ' + c.msg : ''} (${c.dev}${c.home ? ', home screen app' : ''}${c.mem ? ', ' + c.mem + ' GB' : ''}, v${c.v}, ${new Date(c.at).toISOString().slice(0, 16)})`;
addEventListener('error', e => crashNote({ what: 'page error', msg: String(e.message || '').slice(0, 160) + (e.filename ? ` at ${e.filename.split('/').pop().split('?')[0]}:${e.lineno}` : '') }));
addEventListener('unhandledrejection', e => crashNote({ what: 'page error', msg: String((e.reason && e.reason.message) || e.reason || '').slice(0, 160) }));
const wErr = e => { crashNote({ what: 'duel host error', msg: String(e.message || '').slice(0, 160) + (e.lineno ? ` at line ${e.lineno}` : '') }); wRetry(); };
W.addEventListener('error', wErr);
/* a duel host that fails to load (a card file cut off on a weak phone connection: players' crash notes on 1.88 and 1.89) starts again, up
   to twice, instead of leaving the game unable to start a duel until a reload (Zack, 2026-12-05: "so crashes are limited") */
let wTries = 0;
function wRetry() { if (READY || wTries >= 2) return; wTries++;
  setTimeout(() => { if (READY) return; const om = W.onmessage; try { W.terminate(); } catch (x) {} W = newWorker(); W.onmessage = om; onReady(W); W.addEventListener('error', wErr); W.postMessage({ type: 'init' }); }, 1500 * wTries); }
const duelLive = on => { try { if (on && D && !RP) localStorage.setItem(LIVE_K, JSON.stringify({ at: Date.now(), turn: D.turn || 0, fmt: D.fmt, level: SEL.level })); else localStorage.removeItem(LIVE_K); } catch (x) {} };
try { const d = JSON.parse(localStorage.getItem(LIVE_K) || 'null'); if (d && Date.now() - d.at < 6 * 36e5) crashNote({ what: localStorage.getItem('lrplay:resume') ? 'duel closed without ending (resume offered)' : 'duel closed without ending', msg: `turn ${d.turn}, ${d.fmt}, ${d.level}` }); localStorage.removeItem(LIVE_K); } catch (x) {}
addEventListener('pagehide', e => { if (!e.persisted) duelLive(false); });   // a normal close or reload is not a crash

/* ---------- screens ---------- */
let cur = 'title';
if (new URLSearchParams(location.search).has('mute')) S.setMuted(true);   // testing: ?mute keeps the game silent whatever Settings say (tests run muted)
const AUTO = new URLSearchParams(location.search).has('autoplay');
// testing only: ?start=goat:tournament starts a duel at once (the simulator timing runs), with ?autoplay your seat plays itself
{ const st = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]start=(goat|edison):(beginner|intermediate|advanced|tournament)\b/.exec(location.search); if (st) setTimeout(async () => { await readyP; SEL.fmt = st[1]; SEL.level = st[2]; startDuel();
  if (AUTO && !/[?&]once\b/.test(location.search)) { let last = null; setInterval(() => { if (D && D.over && D !== last) { last = D; setTimeout(() => startDuel(), 4000); } }, 2000); } }, 300); }   // autoplay: a new duel 4 s after each one ends   // testing only: your seat plays itself with the hint engine
window.__lr = { get D() { return D; }, moments: (d, c) => askMoments(d, c), rpPut: r => rpTx('readwrite', st => st.put(r)), openReport: () => openReport(), giveup: () => { W.postMessage({ type: 'giveup' }); endDuel({ winner: 1, why: 'You gave up.' }); }, report: (d, g) => g ? reportForm({ kind: 'general', v: 0, screen: 'home' }, true) : reportForm(d, false, null), respond: pr => promptRespond(pr), prompt: pr => setPrompt(pr), pin: id => pinInspect(id), sheet: id => cardSheet(id), added: (id, w, who) => oppAdded(id, w, who), keys: () => keysPicker(), pile: (p, k) => pileView(p, k), nofind: pr => promptNoFind(pr), whyAdd: res => whyAddTo(document.querySelector(".amenu"), D.menu.u, res), tap: u => cardClick(u, document.querySelector(`#hand [data-u="${u}"]`)), get SET() { return SET; }, tut: () => startTutorial(), get SEL() { return SEL; }, start: () => startDuel(), show: x => show(x), get table() { return table; }, act: k => send(k), why: (u, r) => askWhy(u, r), choose: o => choose(o), zone: (z, i) => placeInZone({ side: 1, zone: z, i }), redrawArrows: () => { arrowKey = null; drawArrows(); }, rewind: () => rewindPick(), sideTest: m => { MATCH = m; return sideScreen(); } };   // act: testing, answer the open prompt with its keys
Object.assign(window.__lr, { bAdd: (id, to) => addCard(id, to), bRemove: (id, from) => removeCard(id, from), bRec: id => rec(B.fmt, id) });   // the phone Deck Builder's quick + and - keys (skin, 2026-12-06)
// one Back button, the same spot on every screen that has one (Zack, 2026-11-24)
// XP and Ranks wait for 1.91 (Zack, 2026-12-05: "we also need to take ranks off 1.90, that is not coming out this update"): false hides the Ranks key and tab and skips XP
// Preview only since 2026-12-07 (Zack, via game-design: "Yes, preview it"): on everywhere but play.learnretro.com; ?ranksoff tries it off
const RANKS_ON = location.hostname !== 'play.learnretro.com' && !/[?&]ranksoff\b/.test(location.search);
// Rapid Retro and the 1.91 duel menus (Zack, 2026-12-06, spec notes/sessions/game-design/specs/rapid-retro.md): off until 1.91 ships,
// so the hotfixes before it keep today's screens; ?v191 tries it on localhost
const V191 = true || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (new URLSearchParams(location.search).has('v191') || localStorage.getItem('lrplay:skin') === '1')) || location.hostname === 'preview-play.learnretro.com';   // also on with the preview-only new look (visual-design, 2026-12-06: Zack reviews Rapid Retro in the new UI on the preview); never on live
const V192 = location.hostname !== 'play.learnretro.com' && !/[?&]v192off\b/.test(location.search);   // ?v192off: see the live game's look on localhost   // 1.92 (No Banlist, Install app on computers): on localhost and the preview, off on the live game until 1.92 ships
// 1.92 home and Profile (Zack, 2026-12-07: "Yeah, I love it"; mockups/home-192/): Ranks tile, the slim header, Stats and Settings inside Profile
const H192 = V192 && RANKS_ON; if (H192) document.documentElement.classList.add('h192');
// Settings > Tutorial duel (1.92): play the scripted Yugi vs Kaiba duel again, under Screen tours
if (V192) { const i = SETROWS.findIndex(r => r.k === 'tours'); SETROWS.splice(i + 1, 0, { k: 'tutorial', name: 'Tutorial duel', open: () => { if (cur !== 'settings' && D) return toast('Finish or quit this duel first.'); show('mode'); setTimeout(() => startTutorial(), 400); }, vals: [0], lab: () => 'Play it', desc: 'A quick guided duel, Yugi vs Kaiba, that teaches the basics one play at a time.' }); }
/* Settings in groups by the part of the game they change, the table first (Zack, 2026-12-07: "move the table selector to the top option in
   settings, and group all the settings into groups/categories on what parts of the game they affect"); a row not listed lands in Other */
const SETGROUPS = [['Table', ['table']], ['Sound', ['music', 'vol', 'vMenu', 'vCard', 'vEffect', 'vBattle', 'muted']],
  ['Duel pace', ['speed', 'autoPass', 'startWait', 'cpuOk', 'ask_sum', 'ask_atk', 'ask_eff', 'cutins']],
  ['Playing your cards', ['hoverAct', 'handSize', 'zonePick', 'confirmPlay', 'whyMore', 'undo']],
  ['Help and learning', ['hintLimit', 'tutorial', 'tours']], ['Keyboard', ['keys', 'keyCaps', 'readKeys']], ['Privacy', ['share']]];
if (!V192) { const i = SETROWS.findIndex(r => r.k === 'tours'); if (i >= 0) SETROWS.splice(i, 1); }   // Screen tours and grouped Settings are 1.92 (off on live until it ships)
if (V192) { const by = new Map(SETROWS.map(r => [r.k, r])), out = [];
  for (const [g, ks] of SETGROUPS) for (const k of ks) { const r = by.get(k); if (r) { r.grp = g; out.push(r); by.delete(k); } }
  for (const r of by.values()) { r.grp = 'Other'; out.push(r); }
  SETROWS.splice(0, SETROWS.length, ...out); }
const BACK = { practice: 'title', sealed: 'mode', random: 'mode', settings: 'title', mode: 'title', match: V191 ? 'mode' : 'format', format: 'mode', deck: 'match', stats: MOBILE ? 'profile' : 'title', build: 'title', draft: 'mode', profile: 'title', ranks: 'title' };
// inside Draft, Sealed and Random and Jank, Back goes one step back before leaving the mode (Zack, 2026-11-25: "it should take you to the prev screen")
function subBack() {
  if (cur === 'practice' && prView === 'edit') { PRLIVE = null; prDraftSave(); renderPractice(); return true; }   // the setup editor -> the Practice home (the setup is kept)
  // the Deck Builder's right-hand card on computers is part of the page, not a pop-up: Back goes home in one click (Zack, 2026-12-03)
  if (!(cur === 'build' && !MOBILE) && closeCardZoom()) return true;
  // the screen before: a sealed run or box -> its pool's pack page -> the Sealed home; a draft -> its theme list (classic pools) or the Draft home
  if (cur === 'sealed' && !sMenu) { const x = SD(); sMenu = true; if (x) return (renderPackPick(x.pool), true); renderSealed(true); return true; }
  if (cur === 'sealed' && sPick) { sPick = false; renderSealed(true); return true; }
  if (cur === 'draft' && !dMenu) { const x = DR(); dMenu = true; dSel = null; if (x && DPOOLS[x.pool].classic) return (renderThemePick(x.pool), true); dPick = false; renderDraft(true); return true; }
  if (cur === 'draft' && dPick) { dPick = false; renderDraft(true); return true; }
  if (cur === 'random' && rollStop) { rollStop(); renderRandom(true); return true; }   // the roll -> the theme list it came from
  if (cur === 'random' && RND.f) { if (RND.deck) RND.deck = null; else RND = { f: null }; renderRandom(true); return true; }
  return false;
}
// leaving a draft or sealed run in progress asks first and then drops it, so no run gets pinned to a menu (Zack, 2026-11-26)
function liveRun() { return cur === 'draft' && !dMenu && DR() ? 'draft' : cur === 'sealed' && !sMenu && SD() ? 'sealed' : null; }
async function leaveRun() { const k = liveRun(); if (!k) return true; if (!(await ask('Leave? Your progress will be lost.', 'Leave'))) return false; const pool = (k === 'draft' ? DR() : SD()).pool; if (k === 'draft') { saveDR(null); dSel = null; } else { saveSD(null); B.sealed = null; B.deck = null; } return pool; }
async function goBack() { const k = liveRun(), left = await leaveRun(); if (!left) return; if (typeof left === 'string') { S.play('nav'); if (k === 'draft') { dMenu = true; if (DPOOLS[left].jank) backToJank(left); else if (DPOOLS[left].classic) renderThemePick(left); else { dPick = false; renderDraft(true); } } else { sMenu = true; renderPackPick(left); } return; } if (subBack()) { S.play('nav'); return; } if (cur === 'build' && B.dirty && !(await ask('Leave without saving?', 'Leave'))) return; if (BACK[cur]) show(BACK[cur]); }
$('#gBack').onclick = () => { S.unlock(); S.play('back'); navQuiet = Date.now(); goBack(); };
/* the phone's own Back (Android's Back button or swipe in the home-screen app) closed the app or did nothing, since every screen is one
   page (a player's report R-1069, 2026-12-01: "the Back button doesn't work at times on a menu"). Away from the title, one history entry
   stands in for the screen: Back closes an open card sheet, zoom or the duel menu, opens the duel menu during a duel, and otherwise goes
   back like the on-screen Back button. On the title it is left alone, so Back there leaves the app as before. */
function armBack() { if (TOUCH && cur !== 'title' && !(history.state && history.state.lr)) try { history.pushState({ lr: 1 }, ''); } catch (e) { /* ignore */ } }
addEventListener('popstate', async () => {
  if (!TOUCH) return;
  if (closeSheet() || closeCardZoom() || (typeof closeDuelMenu === 'function' && closeDuelMenu())) { /* closed */ }
  else if (cur === 'duel') { if (D && !D.over && !$('#layer .dlg')) duelMenu(); }
  else if (cur !== 'title') await goBack();
  setTimeout(armBack, 0);
});
$('#mTabs').onclick = async e => { const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === cur) return; S.unlock(); if (!(await leaveRun())) return; if (cur === 'build' && B.dirty && !(await ask('Leave without saving?', 'Leave'))) return; show(b.dataset.tab); };
/* Home (a player's ask, 2026-12-03: "maybe a home button, so once you're all the way through everything, being able to click back home"):
   every step trail on computers starts with Home, a link back to the home screen */
function homeCrumbs() { for (const c of document.querySelectorAll('.screen .crumbs')) { if (c.querySelector('[data-home]')) continue;
  const f = c.firstElementChild; if (f && f.tagName === 'SPAN' && f.textContent.trim() === 'Home') f.remove(), c.firstElementChild && c.firstElementChild.tagName === 'I' && c.firstElementChild.remove();
  c.insertAdjacentHTML('afterbegin', '<button class="crh" data-home title="Back to the home screen">Home</button><i></i>'); } }
homeCrumbs();
// the refreshed look draws its own step trail (.skh), so its HOME is a link too (a player's Discord report, 2026-12-06: Home stopped working in 1.91)
document.addEventListener('click', async e => { if (!e.target.closest('.crumbs [data-home], .skh [data-home]')) return; S.unlock(); if (!(await leaveRun())) return; if (cur === 'build' && B.dirty && !(await ask('Leave without saving?', 'Leave'))) return; show('title'); });
function show(s) { if (DKPR && cur === 'deck' && s !== 'deck') { const X = DKPR; DKPR = null; X.restore(); if (!X.ok && s === 'match') { show('practice'); X.back(); return; } } if (s !== 'build' && typeof deckTour === 'function' && document.getElementById('tourTip')) deckTour(null); if (typeof closeDkMenu === 'function') closeDkMenu(); if (s !== 'build' && typeof closeFilters === 'function') closeFilters(); if (TABLET) setTimeout(tabletTurn, 0); if (s !== 'duel' && s !== 'load' && typeof duelLive === 'function') duelLive(false); if (UPD_ON) setTimeout(updBanner, 0); if (s !== 'random' && typeof rollStop === 'function') rollStop(); const prevScr = cur; if (s !== cur) S.play('nav'); if (s !== cur) closeDeckList(); if (s !== 'build') closeCardZoom(); cur = s; stage.dataset.scr = s; $$('#mTabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === s)); closeSheet(); $('#gBack').classList.toggle('on', !!BACK[s]); $$('.screen').forEach(e => { const on = e.id === 's-' + s; if (!on && e.classList.contains('on') && !REDUCED) { e.classList.add('leaving'); setTimeout(() => e.classList.remove('leaving'), 260); } e.classList.toggle('on', on); }); if (s === 'deck') { if (prevScr !== 'deck') { PK = { you: false, cpu: false }; LOCK = { you: false, cpu: false }; pickingOpp = false; SEL.mtab = 'you'; SEL.rpool = null; if (DKPR) DKPR.init(); } renderDecks(); } if (s === 'format') renderFormats(); if (s === 'mode') renderModes(); if (s === 'match') renderMatchPick(); if (s === 'random') { RND = { f: null }; SEL.rule = null; renderRandom(true); } if (s === 'build') { if (!B.enterSealed && B.sealed) { B.sealed = null; B.deck = null; } BACK.build = B.sealed ? 'sealed' : 'title'; $('#gBack').classList.add('on'); B.enterSealed = false; B.howto = undefined; readyP.then(openBuilder).then(() => { if (!MOBILE && !TOUCH && !B.sealed && !localStorage.getItem('lrplay:tour')) setTimeout(() => { if (cur === 'build' && (!B.view || B.view === 'build')) deckTour(0); }, 700); }); } if (s === 'sealed') { sMenu = !(prevScr === 'build' && B.sealed); if (sMenu && SD()) saveSD(null); renderSealed(true); } /* OK hides the how-to only until the next visit */ if (s === 'stats') renderStats(); if (s === 'practice' && prevScr !== 'practice') renderPractice(); if (s === 'draft') { dSel = null; dMenu = true; if (DR()) saveDR(null); renderDraft(true); } if (s === 'settings') renderSettings(); if (s === 'title') updateTicker(); if (H192) pf192(s); const gbb = $('.gbackbar'); if (gbb) gbb.hidden = ['build', 'stats', 'duel'].includes(s) || (s === 'settings' && !MOBILE);  if (typeof placeConsent === 'function') setTimeout(placeConsent, 0); setTimeout(armBack, 0); dispatchEvent(new CustomEvent('lr:show', { detail: s })); if (window.__fsUpd) window.__fsUpd(); [60, 450].forEach(t => setTimeout(() => { try { fitText(); } catch (x) {} }, t)); }
/* 1.92 (Zack, 2026-12-07: "Yeah, I love it"; mockups/home-192): Stats and Settings are Profile's Stats and Settings. They stay their own screens
   (every key, row and table works as before); on computers Profile sits under them as the frame (its header, keys and menu, the pane left
   for them), on phones Profile's header, card and tabs sit on top of them */
/* Profile's header keys on computers (#pfHr): Full screen, Install app, Dark, each passing the click to the real key */
function pfHr() { if (MOBILE || $('#pfHr')) return; const b = document.createElement('div'); b.id = 'pfHr'; stage.appendChild(b);
  const mo = new MutationObserver(() => pfHrDraw()); for (const id of ['fsCorner', 'instTop']) { const e = document.getElementById(id); if (e) mo.observe(e, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); }
  b.onclick = e => { const k = e.target.closest('[data-k]'); if (!k) return; S.unlock();
    if (k.dataset.k === 'dark') return dkToggle();
    if (k.dataset.k === 'settings') { S.play('click'); return show('settings'); }
    const r = document.querySelector(k.dataset.k); if (r) r.click(); setTimeout(pfHrDraw, 300); }; }
function dkToggle() { const on = !document.documentElement.classList.contains('skdark'); document.documentElement.classList.toggle('skdark', on); try { localStorage.setItem('lrplay:dark', on ? '1' : '0'); } catch (x) {} S.play('click'); pfHrDraw(); }
{ const t = document.createElement('button'); t.id = 'dkTgl'; t.hidden = true; t.type = 'button'; t.onclick = dkToggle; document.body.appendChild(t); }
// the Deck Builder leaves Full screen out of its keys, so its tabs sit comfortably (Zack, 2026-12-07)
function pfHrDraw() { const b = $('#pfHr'); if (!b) return; const vis = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none', dk = document.documentElement.classList.contains('skdark');
  const fs = $('#fsCorner'), ins = $('#instTop'), I = n => `<svg><use href="#i-${n}"/></svg>`;
  const h = `${fs && !fs.hidden && PFS !== 'build' ? `<button class="fsc" type="button" data-k="#fsCorner">${fs.innerHTML}</button>` : ''}${ins && !ins.hidden ? `<button class="fsc inst" type="button" data-k="#instTop">${I('mdown')}Download</button>` : ''}<button class="fsc" type="button" data-k="dark">${I(dk ? 'sun' : 'moon')}${dk ? 'Light' : 'Dark'}</button>${PFS === 'settings' ? '' : `<button class="fsc" type="button" data-k="settings">${I('cog')}Settings</button>`}`;
  if (b.innerHTML !== h) b.innerHTML = h; }
// Settings on computers is its own screen again with its own nav key (Zack, 2026-12-07: "lets move the settings back to the nav bar and back to how they used to be so the profile card doesnt push it over"); phones keep it under Profile
let PFS = ''; function pf192(s) { PFS = s; pfHr(); pfHrDraw(); const inp = s === 'stats' || (MOBILE && s === 'settings'), pf = $('#s-profile');
  pf.classList.toggle('pfu', inp && !MOBILE); if (inp && !MOBILE) pf.classList.remove('leaving');
  for (const k of ['stats', 'settings']) { const e = $('#s-' + k); e.classList.toggle('inpf', !MOBILE && s === k && k === 'stats'); e.classList.toggle('inpfm', MOBILE && s === k); }
  stage.classList.toggle('pfon', s === 'profile' || inp);
  // every other menu screen gets the home screen's nav keys too (Zack, 2026-12-07: "dark mode needs to be on every screen... needs to match the home screen nav bar")
  stage.classList.toggle('navr', !(s === 'profile' || inp) && !['title', 'duel', 'load'].includes(s));
  if (inp) { ACCT.pfFrame(s); if (MOBILE) { const sc = $('#s-' + s); sc.scrollTop = 0; for (const t of [0, 220, 600, 1300]) setTimeout(() => cur === s && pfFit(s), t); } } }
// phones: the real screen's content starts under Profile's tabs, and the whole column scrolls as one
function pfFit(s) { const sc = $('#s-' + s), f = sc && sc.querySelector(':scope > .pfm'); if (!f || !sc.classList.contains('inpfm')) return;
  const lay = sc.querySelector(':scope > .mz'), h = f.offsetTop + f.offsetHeight + 12;
  // the layer's first content (Stats' key row at 70, Settings' TV at 72) lands 12 under Profile's tabs
  const first = s === 'settings' ? lay && lay.querySelector('.tv') : lay && lay.querySelector('.stkrow'), y0 = first ? first.offsetTop : 70, dy = h - y0 + (s === 'settings' ? 8 : 0);
  sc.style.setProperty('--pfdy', dy + 'px');
  if (s === 'stats') { const b = $('#stBody'); b.style.removeProperty('margin-top'); sc.style.setProperty('--pfst', '0px'); const t0 = b.offsetTop; sc.style.setProperty('--pfst', (h + 52 - t0) + 'px'); }
  if (s === 'settings') { const tv = lay && lay.querySelector('.tv'), a = sc.querySelector(':scope > .pfacct'); if (tv && a) a.style.top = (dy + tv.offsetTop + tv.offsetHeight + 18) + 'px'; } }
// browsers keep a page silent until the first click, tap or key press (hovering doesn't count): turn sound on at the very first one, anywhere
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => S.unlock(), { capture: true, passive: true });
// an empty data-go is a panel's own button (Start from this deck, Start game), never a screen: show('') blanked the whole game (Zack, 2026-12-03)
// only a real screen: a panel's own data-go (Rewind to here carried the play's number) blanked the game as show('1') (live 1.89, phone, 2026-12-03)
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && b.dataset.go && document.getElementById('s-' + b.dataset.go)) { S.unlock(); show(b.dataset.go); } const h = e.target.closest('[data-href]'); if (h) open(h.dataset.href, '_blank'); });
// title
// the home screen's hero cards (Black Rose Dragon and Envoy) are in index.html
const menuItems = () => $$('#mainMenu .mi:not(.lock)');
$('#mainMenu').addEventListener('mouseover', e => { if (e.target.closest('#fsHome')) { $$('#mainMenu .mi').forEach(x => x.classList.toggle('on', false)); return; }   // the full screen button isn't a menu item: nothing stays lit above it (Zack, 2026-12-01)
  const m = e.target.closest('.mi:not(.lock)'); if (!m || m.classList.contains('on')) return; $$('#mainMenu .mi').forEach(x => x.classList.toggle('on', x === m)); S.play('hover'); });
addEventListener('keydown', e => {
  if (REWIND_PICKER && (e.key === 't' || e.key === 'T') && cur !== 'duel' && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { SET.theme = SET.theme === 'rewind' ? 'broadcast' : 'rewind'; saveSet(); applyTheme(); S.play('click'); if (cur === 'settings') renderSettings(); return; }
  if (cur === 'title') {
    const it = menuItems(), i = it.findIndex(x => x.classList.contains('on'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const j = (i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length; it.forEach((x, k) => x.classList.toggle('on', k === j)); S.play('hover'); }
    if (e.key === 'Enter') it[i] && it[i].click();
  } else if (cur === 'format') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { focusFmt(e.key === 'ArrowLeft' ? 'goat' : 'edison'); } if (e.key === 'Enter' && SEL.fmtFocus) chooseFmt(SEL.fmtFocus); if (e.key === 'Escape') show('mode'); }
  else if (cur === 'sealed') { if (e.key === 'Escape') { if (!closeDeckList()) goBack(); return; } const b = $$('#sealBody [data-go2]')[+e.key - 1]; if (b) b.click(); }
  else if (cur === 'random') { if (e.key === 'Escape') { if (!closeDeckList()) goBack(); return; } if ($('#dlist') || (document.activeElement && document.activeElement.tagName === 'INPUT')) return; const b = $('#rndBody [data-go2]')[+e.key - 1]; if (b) b.click(); }
  else if (cur === 'match') { if (e.key === 'Escape') show(BACK.match); if (V191) { const k = $$('#matchAlt .gg-k')[+e.key - 1]; if (k) k.click(); } else if (e.key === '1' || e.key === '2') pickMatch(e.key === '2' ? 'bo3' : 'single'); }
  else if (cur === 'mode') { if (e.key === 'Escape') show('title'); const t = V191 ? $$('#modeAlt .hm')[+e.key - 1] : $('#modeRow .fmt:not(.lock)')[+e.key - 1]; if (t) t.click(); }
  else if (cur === 'deck') { if (e.key === 'Escape') { if (!closeDeckList()) show('match'); return; } if ($('#dlist')) return; if (e.key === 'Enter') $('#duelGo').click();
    if (e.key === ' ' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test((document.activeElement || {}).tagName || '')) {   // Space locks in the picked deck, then starts the duel (a player's suggestion, 2026-12-06)
      e.preventDefault(); const ready = $('#s-deck').classList.contains(MOBILE ? 'mready-on' : 'ready'), lb = $('#lockBar'), lk = lb && !lb.hidden ? lb.querySelector('.lk') : null;
      if (ready) $('#duelGo') && $('#duelGo').click(); else if (lk && !lk.disabled && !lk.classList.contains('ghost')) lk.click(); }
    if (e.key === 'l' || e.key === 'L') $('#seeList') && $('#seeList').click(); }
  else if (cur === 'settings') { if (e.key === 'Escape') show('title'); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { setRow = (setRow + (e.key === 'ArrowDown' ? 1 : -1) + SETROWS.length) % SETROWS.length; S.play('hover'); renderSettings(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Enter') { if (SETROWS[setRow].open) SETROWS[setRow].open(); else if (e.key !== 'Enter') changeSetting(setRow, e.key === 'ArrowRight' ? 1 : -1); } }
  else if (cur === 'stats') { if (e.key === 'Escape') show('title'); }
  else if (cur === 'draft') { if (e.key === 'Escape') { if (!closeDeckList()) goBack(); return; } if ($('#dlist') || (document.activeElement && document.activeElement.tagName === 'INPUT')) return; const b = $$('#draftBody [data-go2]')[+e.key - 1]; if (b) b.click(); }
  else if (cur === 'build') { if (e.key === 'Escape' && closeCardZoom()) return; if (e.key === 'Escape') { if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); else goBack(); } }
  else if (cur === 'results') { /* R, not Enter (a player's ask, Dec 3-4: Enter started a new duel by accident) */ if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target.closest && e.target.closest('input, textarea'))) $('#resAgain').click(); }
  else if (cur === 'duel') duelKey(e);
});
$('#mainMenu').addEventListener('click', e => { const m = e.target.closest('.mi'); if (m && m.classList.contains('lock')) S.play('error'); });

/* ---------- format and decks ---------- */
const SEL = Object.assign({ fmt: 'goat', edison: { you: 'Blackwing', cpu: 'Hero Frog' }, goat: { you: 'Goat Control', cpu: 'Chaos Turbo' }, level: 'intermediate', tier: 'all' }, JSON.parse(localStorage.getItem('lrplay:sel') || '{}'));
delete SEL.rule; delete SEL.rpool;   // No Banlist and the Random pool opponent last one visit to the deck screen
const saveSel = () => localStorage.setItem('lrplay:sel', JSON.stringify(SEL));
/* default deck (a player's ask, 2026-12-03: "a default deck list that pops up in the builder and duel menu"; "the deck you're mostly playing"):
   one saved deck per format, pinned in My decks; the Deck Builder opens on it and Choose your decks starts with it picked (not locked in) */
const defDeck = f => (SEL.def || {})[f] || null;
/* deck order (Zack queued a player's ask, Dec 4: "favorites and pins sort to the top"): the Default deck first, then favorites, then your own
   decks by most recent use (a duel started with it, or saved). Prebuilt decks below keep their meta order. SEL.used[f][key] = time. */
/* Sort for your own decks (a player's Discord suggestion, Dec 7; Zack's Start building): Manual (drag in My decks), A to Z, Recently edited,
   Recently played (a deck never played counts from its last save, so a new deck isn't buried). The Default deck stays first; favorites
   come next except in Manual, where your own order wins. SEL.dsort holds the choice for every deck list. */
const DSORTS = [['played', 'Recently played', 'Played'], ['edited', 'Recently edited', 'Edited'], ['az', 'A to Z', 'A to Z'], ['manual', 'Manual', 'Manual']];   // third: the phone label
function deckOrder(f, so0) { const own = new Map(MY().filter(x => x.fmt === f).map(x => ['my:' + x.id, x])), u = (SEL.used || {})[f] || {}, def = defDeck(f), fav = new Set(FAVS()[f] || []), so = so0 || SEL.dsort || 'played';
  const rk = k => k === def ? 0 : so === 'manual' && own.has(k) ? 2 : fav.has(k) ? 1 : 2, ed = k => (own.get(k) || {}).updated || 0, at = k => Math.max(u[k] || 0, ed(k));
  const by = (a, b) => { const A = own.get(a), Bd = own.get(b);
    if (so === 'manual') return ((A.ord ?? 1e9) - (Bd.ord ?? 1e9)) || ed(b) - ed(a);
    if (so === 'az') return (A.name || '').localeCompare(Bd.name || '', undefined, { sensitivity: 'base', numeric: true });
    if (so === 'edited') return ed(b) - ed(a);
    return ((u[b] || ed(b)) - (u[a] || ed(a))); };
  return (a, b) => (rk(a) - rk(b)) || (own.has(a) && own.has(b) ? by(a, b) : rk(a) < 2 ? at(b) - at(a) : 0); }
function markUsed(f, key) { if (!key || !SEL) return; SEL.used = SEL.used || {}; const u = SEL.used[f] = SEL.used[f] || {}; u[key] = Date.now();
  const ks = Object.keys(u); if (ks.length > 80) ks.sort((a, b) => u[a] - u[b]).slice(0, ks.length - 80).forEach(k => delete u[k]); saveSel(); }
function setDefDeck(f, key) { SEL.def = SEL.def || {}; if (SEL.def[f] === key) delete SEL.def[f]; else SEL.def[f] = key; saveSel(); return SEL.def[f] === key; }
// the computer's four levels (Zack, 2026-11-24: Experienced cut)
const LEVELS = [
  ['beginner', 'Beginner', 'Learning the game. Makes plenty of mistakes and misses responses.'],
  ['intermediate', 'Intermediate', 'Knows the game and makes good plays, but still misplays now and then.'],
  ['advanced', 'Advanced', 'Steadier, fewer mistakes, and plans two-step plays in its turn.'],
  ['tournament', 'Tournament', 'Virtually no mistakes. Weighs several guesses at your hand and checks its best lines deeper, with just enough variety to stay unpredictable.'],
];
if (!LEVELS.some(l => l[0] === SEL.level)) SEL.level = { easy: 'beginner', normal: 'intermediate', hard: 'advanced', experienced: 'tournament' }[SEL.level] || 'intermediate';
/* which formats play the new computer levels (lvv 'new' in each saved duel, so the learning sweep and analytics keep new and old apart):
   Goat first, to gather duel data (Zack, 2026-12-02: "Yes, go ahead"); Edison stays on the old levels for now */
const NEWLV = { goat: 'new', edison: 'new' };   // Edison's new levels (Zack, 2026-12-03: "pass the new difficulty tuning levels to dual sim so we can get that out in the next push")
const levelName = k => (LEVELS.find(l => l[0] === k) || LEVELS[1])[1];
const readyDecks = f => READY ? allDecks(f).filter(d => deckInfo(f, d).ready).map(d => d.key) : [];
async function renderFormats() {
  await readyP;
  for (const [f, id] of [['edison', '#edReady'], ['goat', '#gtReady']]) { const n = readyDecks(f).length, all = allDecks(f).length; /* both counts include your own decks */ const t = $(id); t.textContent = n === all ? `${n} decks ready` : `${n} of ${all} decks ready`; t.className = 'tg ' + (n ? 'hot' : ''); }
  focusFmt(null);
}
// nothing is preselected: hovering (or arrow keys) highlights a format, clicking it (or Enter) goes to the deck screen
function focusFmt(f) { SEL.fmtFocus = f; $$('.fmt').forEach(x => x.classList.toggle('sel', x.dataset.fmt === f)); if (f) S.play('hover'); }
function chooseFmt(f) { if (!readyDecks(f).length) { toast('No deck in this format is ready yet.'); S.play('error'); return; } SEL.fmt = f; saveSel(); show('match'); }
$$('.fmt').forEach(x => { x.onclick = () => { S.unlock(); chooseFmt(x.dataset.fmt); }; x.onmouseenter = () => focusFmt(x.dataset.fmt); x.onmouseleave = () => focusFmt(null); });
const TIERS = { edison: ['Top 5', 'Competitive', 'Rogue', 'Casual', 'Starter'], goat: ['A', 'B', 'C', 'D', 'T'], pc: ['Top 5', 'Competitive', 'Rogue', 'Casual', 'Starter'] };   // Edison tiers since 2026-12-03 (Zack): tournament decks from TopDeck, our Casual lists and 40 Starters
const TIERNAME = { A: 'Tier A', B: 'Tier B', C: 'Tier C', D: 'Tier D', T: 'Tournament' };
let pickingOpp = false, PK = { you: false, cpu: false }, LOCK = { you: false, cpu: false };
/* Practice uses the duel's deck screen (a player's Discord suggestion, Dec 5 and 6: "choosing decks in practice mode is a bit unclear"):
   the same list, search, tabs, favorites and Mystery deck. DKPR holds the practice pick while the deck screen is open: the duel's own
   picks (SEL) are saved first and put back when it closes, so a practice pick never changes what the Duel deck screen remembers. Lock in
   both decks, then Use these decks returns the picks; Back returns with nothing changed */
let DKPR = null;
// the deck button Practice and Test hands show for each side: the deck's art and name, tap to open the deck screen
const dkPickBtn = (f, k, side, mys) => { const d = k && deckByKey(f, k); return `<button type="button" class="prdk" data-pk="${side}">${mys && d ? `<i style="background-image:url(${MYS_IMG});background-size:cover;background-position:center"></i><b>Mystery deck</b>` : d ? `<i style="${artCrop(posterId(f, d))}"></i><b>${esc(d.name)}</b>` : `<i class="none"></i><b class="mute">Pick a deck</b>`}<em>${d ? 'Change' : 'Choose'}</em></button>`; };
function dkprOpen(fmt, you, cpu, side, done, back) {
  const s0 = SEL[fmt], keep = { fmt: SEL.fmt, you: s0.you, cpu: s0.cpu, mys: SEL.mystery, mtab: SEL.mtab, level: SEL.level }, ok = k => k && deckByKey(fmt, k);
  you = ok(you) ? you : null; cpu = ok(cpu) ? cpu : null;
  DKPR = { done, back,
    init() { SEL.mystery = false; if (you) s0.you = you; if (cpu) s0.cpu = cpu; PK = { you: !!you, cpu: !!cpu }; LOCK = { you: !!you && side === 'cpu', cpu: !!cpu && side !== 'cpu' };
      pickingOpp = side === 'cpu' && !!you; SEL.mtab = pickingOpp ? 'opp' : 'you'; document.documentElement.dataset.dkpr = '1'; },
    restore() { SEL.fmt = keep.fmt; s0.you = keep.you; s0.cpu = keep.cpu; SEL.mystery = keep.mys; SEL.mtab = keep.mtab; SEL.level = keep.level; delete document.documentElement.dataset.dkpr; saveSel(); } };
  SEL.fmt = fmt; show('deck');
}
function dkprDone() { const X = DKPR, f = SEL.fmt, r = { you: SEL[f].you, cpu: SEL[f].cpu, mys: !!SEL.mystery, level: SEL.level }; X.ok = true; show('practice'); X.done(r); }   // PK: a deck is selected for that seat; LOCK: the player locked it in
// three cards to show for a deck: its signature monsters, the ones it runs most that few other decks share (its engine: Blackwings,
// Frogs, Plants...), Main Deck first (Zack, 2026-11-25: "should be their main engines/effect monsters/what theyre known for... instead of
// a lot of the same synchros"); the Extra Deck only fills in when the Main Deck has fewer than three monsters
// each prebuilt deck's signature card, the one it's known for: the same hand-picked list the Edison and Goat sites use (DECK_FACE in their
// js/app.js), so the game and the sites show the same face (Zack, 2026-12-01: "why are the thumbnail arts not the main card that deck is known for")
const DECK_FACE = {"edison": {"Blackwing": "Blackwing - Gale the Whirlwind", "Vayu Turbo": "Blackwing - Vayu the Emblem of Honor", "Hybrid": "Blackwing Armed Wing", "Hero Frog": "Elemental HERO Absolute Zero", "Junk Frog": "Junk Synchron", "Diva Zombie": "Zombie Master", "Diva Hero": "Elemental HERO Stratos", "Diva Hero Beat": "Deep Sea Diva", "Dragon Turbo": "Red-Eyes Darkness Metal Dragon", "Lightsworn": "Judgment Dragon", "Machina": "Machina Fortress", "Amaryllis": "Phoenixian Cluster Amaryllis", "Cat": "Rescue Cat", "Dragon Aggro": "Red-Eyes Wyvern", "Fairy": "Archlord Kristya", "Fish OTK": "Superancient Deepsea King Coelacanth", "Flamvell": "Flamvell Firedog", "Gladiator Beast": "Gladiator Beast Gyzarus", "Hero Beat": "Elemental HERO Neos Alius", "Norleras": "Sky Scourge Norleras", "Quickdraw Plant": "Quickdraw Synchron", "Ancient Gear": "Ancient Gear Gadjiltron Dragon", "Diva FLIP": "Deep Sea Diva", "Gemini": "Gigaplant", "Gravekeeper": "Gravekeeper's Spy", "Hopeless Dragon": "Dark Horus", "Kuraz": "Kuraz the Light Monarch", "Machina Gadget": "Green Gadget", "Machina Roid": "Armoroid", "Quickdraw Volcanic": "Volcanic Shell", "TeleDAD": "Dark Armed Dragon", "Alien": "Cosmic Fortress Gol'gar", "Anti-Meta": "Doomcaliber Knight", "Assault Mode": "Stardust Dragon Assault Mode", "Batteryman": "Batteryman AA", "Black Salvo": "Black Salvo", "Bushi": "The Immortal Bushi", "Cloudian": "Cloudian - Altus", "Codarus": "Codarus", "Crystal Beast": "Crystal Beast Sapphire Pegasus", "Dark Gaia": "Evil HERO Dark Gaia", "Earthbound Immortal": "Earthbound Immortal Aslla piscu", "Fortune Lady": "Fortune Lady Light", "Insect": "Underground Arachnid", "Koa'ki Meiru": "Koa'ki Meiru Maximus", "Neo-Spacian": "Neo-Spacian Aqua Dolphin", "Monster Mash": "The Dark Creator", "Morphtronic": "Morphtronic Boarden", "Ojama": "Ojama Yellow", "Psychic": "Overdrive Teleporter", "Relinquished": "Relinquished", "Six Samurai": "Grandmaster of the Six Samurai", "Spaceship": "Lord British Space Fighter", "Uria": "Uria, Lord of Searing Flames", "X-Saber": "XX-Saber Faultroll"}, "goat": {"Goat Control": "Scapegoat", "Chaos Turbo": "Chaos Sorcerer", "Thunder Dragon Chaos Control": "Thunder Dragon", "Chaos Control": "Black Luster Soldier - Envoy of the Beginning", "Warrior": "D.D. Warrior Lady", "Chaos Warrior": "Black Luster Soldier - Envoy of the Beginning", "Chaos Recruiter": "Shining Angel", "Burn": "Des Koala", "Lockdown Burn": "Lava Golem", "Empty Jar": "Cyber Jar", "Reasoning Gate": "Dark Magician of Chaos", "Zombie": "Vampire Lord", "Panda Burn": "Gyaku-Gire Panda", "Chaos Return": "Chaos Sorcerer", "Chaos Warrior Turbo": "Black Luster Soldier - Envoy of the Beginning", "Earth Beat": "Gigantes", "Cat OTK": "Rescue Cat", "Stein Gate Turbo": "Cyber-Stein", "Relinquished": "Relinquished", "Flip Control": "Mask of Darkness", "Cat Burn": "Rescue Cat", "Flip Warrior": "Blade Knight", "Dimension Fusion Turbo": "Dimension Fusion", "Tiger Stun": "King Tiger Wanghu", "Drain Burn": "Skill Drain", "Gearfried": "Gearfried the Iron Knight", "Stein Monarch": "Cyber-Stein", "Bazoo Return": "Bazoo the Soul-Eater", "Gravekeeper": "Gravekeeper's Spy", "Economics FTK": "Dark Magician of Chaos", "Mataza Rush": "Mataza the Zapper", "Tomato Monarch": "Mystic Tomato", "Stein OTK": "Cyber-Stein", "Library FTK": "Royal Magical Library", "Monarch": "Zaborg the Thunder Monarch", "Drain Beat": "Skill Drain", "Stall Burn": "Stealth Bird", "Warrior Control": "D.D. Assailant", "Chaos Zombie": "Vampire Lord", "Soul Control": "Mobius the Frost Monarch", "Tomato Control": "Mystic Tomato", "Clown Control": "Dream Clown", "Jar Burn": "Morphing Jar", "Stein Horus": "Horus the Black Flame Dragon LV6", "Heavy Slump": "Nightmare Penguin", "Zombie Turbo": "Pyramid Turtle", "Bazoo Burn": "Bazoo the Soul-Eater", "Chaos Monarch": "Zaborg the Thunder Monarch", "Emissary Beat": "Emissary of the Afterlife", "Last Turn": "Jowgen the Spiritualist", "Zorc Turbo": "Dark Master - Zorc", "Ben Kei OTK": "Armed Samurai - Ben Kei", "Water Return": "Roaring Ocean Snake"}};
const deckFreq = {};
function keyCards(f, d) { const k = keyCardsBy(f, d), nm = (DECK_FACE[f] || {})[d.name]; if (!nm) return k;
  const id = [...d.main, ...d.extra, ...(d.side || [])].find(i => { const r = rec(f, i); return r && r.n === nm; }); return id == null ? k : [id, ...k.filter(x => x !== id)].slice(0, 3); }
function keyCardsBy(f, d) {
  if (!deckFreq[f]) { const m = new Map(); for (const x of FM[f].decks) for (const id of new Set(x.main)) m.set(id, (m.get(id) || 0) + 1); deckFreq[f] = m; }
  const fq = deckFreq[f], N = FM[f].decks.length, count = new Map(); for (const id of d.main) count.set(id, (count.get(id) || 0) + 1);
  const mons = [...count.keys()].filter(id => { const r = rec(f, id); return r && !['spell', 'trap'].includes(r.k); });
  const score = id => { const r = rec(f, id); return count.get(id) * Math.log((N + 1) / ((fq.get(id) || 1))) + (r && r.k !== 'normal' ? 0.3 : 0) + (+(r && r.atk) || 0) / 10000; };
  mons.sort((a, b) => score(b) - score(a));
  const out = mons.slice(0, 3);
  for (const id of [...new Set(d.extra)]) { if (out.length >= 3) break; out.push(id); }
  for (const id of count.keys()) { if (out.length >= 3) break; if (!out.includes(id)) out.push(id); }
  return out;
}
let DKQ = '';   // the deck screen's search
function wireDeckSearch() { const i = $('#dkQ'), x = $('#dkQx'); if (!i || i.dataset.w) return; i.dataset.w = 1;
  i.oninput = () => { DKQ = i.value; x.hidden = !DKQ; renderDecks(); }; x.onclick = () => { i.value = DKQ = ''; x.hidden = true; S.play('click'); renderDecks(); i.focus(); }; }
async function renderDecks() {
  wireDeckSearch();
  await readyP;
  const f = SEL.fmt, decks = allDecks(f), info = new Map(decks.map(d => [d.key, deckInfo(f, d)]));
  const ok = decks.filter(d => info.get(d.key).ready).map(d => d.key); const s = SEL[f];
  if (!PK.you && !LOCK.you && defDeck(f) && ok.includes(defDeck(f))) { s.you = defDeck(f); PK.you = true; }   // your default deck comes in picked
  if (!ok.includes(s.you)) s.you = ok.find(k => !k.startsWith('my:')) || ok[0]; if (!ok.includes(s.cpu)) s.cpu = ok.filter(k => !k.startsWith('my:'))[1] || ok[0];
  if (MOBILE) pickingOpp = SEL.mtab === 'opp';
  else pickingOpp = LOCK.you && !LOCK.cpu ? true : !LOCK.you ? false : pickingOpp;   // web columns: yours first, then the computer's
  $('#deckTitle').textContent = pickingOpp ? "Computer's deck" : 'Your deck'; modeBadge();
  if (PICKFX) setTimeout(pickSteps, 0); $('#s-deck').classList.toggle('picking-opp', !!pickingOpp);
  const tabs = ['all', 'fav', 'my', ...TIERS[f]];
  if (!tabs.includes(SEL.tier)) SEL.tier = 'all';   // a Goat tier (Tournament) picked before switching to Edison left the list empty
  $('#tierTabs').innerHTML = tabs.map(t => `<button class="gb sm ${SEL.tier === t ? 'on' : ''}" data-tier="${t}">${t === 'all' ? 'All' : t === 'fav' ? 'Favorites' : t === 'my' ? 'My decks' : (TIERNAME[t] || t)}<span class="shine"></span></button>`).join('');
  $('#tierTabs').onclick = e => { const b = e.target.closest('[data-tier]'); if (b) { SEL.tier = b.dataset.tier; saveSel(); S.play('click'); renderDecks(); } };
  { let src = $('#tdSrc'); if (!src) { src = document.createElement('div'); src.id = 'tdSrc'; src.className = 'tdsrc'; $('#tierTabs').after(src); }
    src.innerHTML = srcCredit(f); src.hidden = !src.innerHTML; }
  const tierIdx = d => d.tier === 'my' ? -1 : TIERS[f].indexOf(d.tier);
  // search (a player's request, 2026-12-01: "looking for words in the title or even cards present in a deck"): a deck's name first, else a card
  // it runs; the row says which card matched. Works inside the chosen tab.
  const q = DKQ.trim().toLowerCase(), hits = new Map();
  const match = d => { if (!q) return true; if (d.name.toLowerCase().includes(q)) return true;
    for (const id of [...d.main, ...(d.extra || []), ...(d.side || [])]) { const r = rec(f, id); if (r && r.n.toLowerCase().includes(q)) { hits.set(d.key, r.n); return true; } } return false; };
  /* the duel picker keeps its own sort, apart from the Deck Builder's (a player's Discord ask, Dec 7: "manual in deck builder but recent in the
     duel selection"), and in 1.92 a folder pick under My decks, from the same folders as the Deck Builder (SEL.psort, SEL.pfold[f]) */
  const ord = deckOrder(f, SEL.psort || 'played');
  const NBR = SEL.rule === 'nobanlist', nbMine = d => !!d.custom && isNB(d.pool);
  const PROOTS = V192 ? (NBR ? ['nb', f] : [f]) : [], pf = ((SEL.pfold || {})[f]) || '', pfr = pf.split(':')[0], pfn = pf.split(':').slice(1).join(':');
  const pfOk = V192 && pf && PROOTS.includes(pfr) && FOLDERS(pfr).includes(pfn), pfTree = pfOk ? fTree(pfr, pfn) : null;
  const inPf = d => !pfOk || (d.custom && (isNB(d.pool) ? 'nb' : f) === pfr && pfTree.includes(d.folder));
  const src = $('#tdSrc');
  if (SEL.tier === 'my') { const so = DSORTS.find(x => x[0] === (SEL.psort || 'played')) || DSORTS[0], fl = pfOk ? pfn : 'All my decks';
    src.innerHTML = `${V192 ? `<button class="pkb" data-pfold><svg><use href="#i-folder"/></svg><span>${esc(fl)}</span><svg class="cv"><use href="#i-chev"/></svg></button>` : ''}<button class="pkb" data-psort><svg><use href="#i-sort"/></svg><span>${MOBILE ? so[2] : so[1]}</span><svg class="cv"><use href="#i-chev"/></svg></button>`;
    src.hidden = false; src.classList.add('pkbar');
    src.onclick = e => { const fb = e.target.closest('[data-pfold]'), sb = e.target.closest('[data-psort]'); if (!fb && !sb) return; e.stopPropagation();
      const setF = k => { SEL.pfold = { ...(SEL.pfold || {}), [f]: k === 'all' ? '' : k }; saveSel(); S.play('click'); renderDecks(); };
      const setS = k => { SEL.psort = k; saveSel(); S.play('click'); renderDecks(); };
      if (sb) { const it = DSORTS.map(x => [x[0], x[0] === (SEL.psort || 'played') ? 'check' : 'sort', x[1]]);
        return MOBILE ? phoneMenu('Sort my decks', it, setS) : mdPop('Sort my decks', it, sb, setS, 220); }
      const rows = [['all', pf ? 'grid' : 'check', 'All my decks']];
      for (const r of PROOTS) { const walk = (p, dep) => fKids(r, p).flatMap(n => [[r + ':' + n, pf === r + ':' + n ? 'check' : 'folder', (PROOTS.length > 1 && !p ? mdName(r) + ' › ' : '') + (dep ? '\u2003'.repeat(dep) : '') + esc(n)], ...walk(n, dep + 1)]); rows.push(...walk(null, 0)); }
      if (rows.length === 1) rows.push(['new', 'folder-plus', 'Make folders in the Deck Builder']);
      const run = k => k === 'new' ? (S.play('click'), toast('Open the Deck Builder, then My decks, to make folders.')) : setF(k);
      return MOBILE ? phoneMenu('Show folder', rows, run) : mdPop('Show folder', rows, fb, run, 250); }; }
  else { src.classList.remove('pkbar'); src.onclick = null; }   // No banlist decks only in No Banlist mode, listed first there (spec, Dec 7)
  const list = decks.filter(d => (NBR || !nbMine(d)) && (SEL.tier !== 'my' || inPf(d)) && (SEL.tier === 'all' || (SEL.tier === 'fav' ? isFav(f, d.key) : d.tier === SEL.tier)) && match(d)).sort((a, b) => (NBR ? nbMine(b) - nbMine(a) : 0) || (info.get(b.key).ready - info.get(a.key).ready) || ord(a.key, b.key) || tierIdx(a) - tierIdx(b) || ((b.first || 0) - (a.first || 0) || (b.share || 0) - (a.share || 0)) || (['Starter', 'Casual'].includes(a.tier) ? a.name.localeCompare(b.name) : 0));   // by meta share in a tier; Starter and Casual A to Z
  // Random pool (No Banlist spec, 2026-12-07): first in the opponent list after a Draft or Sealed deck and in No Banlist mode, picked by default
  const RPA = rpAvail(f, deckByKey(f, s.you)); if (RPA && SEL.rpool == null) { SEL.rpool = true; PK.cpu = true; LOCK.cpu = false; SEL.mystery = false; }
  const RP = RPA && SEL.rpool === true && PK.cpu, MYS0 = !!SEL.mystery && PK.cpu && !RP;
  const MYS = MYS0 || RP;   // a mystery opponent (a player's request, 2026-12-01): hidden until the duel ends; the Random pool shows the same way
  const sel = pickingOpp ? (MYS ? null : s.cpu) : s.you;
  const why = r => r.problems && r.problems.length ? ' · not legal yet' : r.missing.length ? ` · ${r.missing.length} card${r.missing.length > 1 ? 's' : ''} not playable yet` : '';
  /* Mystery opponent (Zack, 2026-12-01: "change random to 'mystery'... picks a random deck (non casual) and hides the deck name"; picked
     mock-up B, one gold rounded outline): the chip opens this panel; the pick comes from every prebuilt tier but Casual, never your deck */
  // Edison (Zack, 2026-12-03): Mystery picks from a chosen pool (Any, Top 5, Competitive, Rogue, Casual), remembered; Goat keeps every tier but Casual
  // several pools at once (Zack, 2026-12-03: "Be able to select multiple categories for mystery match"): SEL.mpool is a list; Any clears the rest
  // Favorites and My decks join the pool too (same player, 2026-12-03: "Add favorites and my decks to the options too... To put multiple categories into the pool")
  const MPOOLS = ['any', 'Top 5', 'Competitive', 'Rogue', 'Casual', 'fav', 'my'], MPNAME = { any: 'Any', fav: 'Favorites', my: 'My decks' }, PREBUILT = ['Top 5', 'Competitive', 'Rogue', 'Casual'];
  const mpList = v => { const a = (Array.isArray(v) ? v : [v]).filter(t => MPOOLS.includes(t) && t !== 'any'); return a.length ? a : ['any']; };
  const mp = mpList(SEL.mpool);
  const inMp = (L, d) => L[0] === 'any' ? PREBUILT.includes(d.tier) : (L.includes(d.tier) && d.tier !== 'my') || (L.includes('my') && d.tier === 'my') || (L.includes('fav') && isFav(f, d.key));
  const mysPool = (L = mp) => decks.filter(d => info.get(d.key).ready && d.key !== s.you && (f === 'edison' ? inMp(L, d) : d.tier !== 'my' && d.tier !== 'Casual')).map(d => d.key);
  $('#deckList').innerHTML = (list.length ? list : []).map(d => { const r = info.get(d.key); const k = posterId(f, d);
    return `<div class="dk ${d.key === sel && PK[pickingOpp ? 'cpu' : 'you'] ? 'sel' : ''} ${pickingOpp ? 'opp' : ''} ${r.ready ? '' : 'off'}" data-deck="${esc(d.key)}"><div class="strip" style="${posterBg(posterId(f, d))}"></div><div class="dkm"><div class="nm cap">${esc(d.name)}</div>${hits.has(d.key) ? `<div class="dkhit">Runs ${esc(hits.get(d.key))}</div>` : ''}${d.versions ? `<div class="vline">${MOBILE ? `<span class="tg sm ${d.tier === TIERS[f][0] ? 'hot' : ''}">${esc(d.tier)}</span>` : ''}${verChip(d, MOBILE)}</div>` : d.line ? `<div class="pl dline">${esc(d.line)}</div>` : ''}<div class="pl" ${d.versions || d.line ? 'hidden' : ''}>${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} in the ${f === 'goat' ? 'Fusion' : 'Extra'} Deck` : ''}${why(r)}</div></div><div class="tags" ${MOBILE && d.versions ? 'hidden' : ''}><span class="tg ${d.tier === 'my' || d.tier === TIERS[f][0] ? 'hot' : ''}">${nbMine(d) ? 'No banlist' : d.kind ? esc(d.kind) : d.draft ? 'Draft' : d.tier === 'my' ? 'Yours' : esc(TIERNAME[d.tier] || d.tier)}</span>${isNB(d.pool || d.draft) ? '<span class="tg nbt">No banlist</span>' : ''}${r.ready ? '' : `<span class="tg">${r.problems && r.problems.length ? 'Fix' : 'Soon'}</span>`}</div>${d.versions ? `<button class="dinfo" data-info="${esc(d.key)}" aria-label="About this version"><svg><use href="#i-info"/></svg></button>` : ''}<button class="fav ${isFav(f, d.key) ? 'on' : ''}" data-fav="${esc(d.key)}" aria-label="${isFav(f, d.key) ? 'Remove from favorites' : 'Add to favorites'}">${STAR(isFav(f, d.key))}</button></div>`; }).join('')
    || (q ? `<div class="mute" style="font-size:20px;padding:20px">No deck matches “${esc(DKQ.trim())}”${SEL.tier !== 'all' ? ' in this tab' : ''}.</div>` : '')
    || (SEL.tier === 'my' && pfOk ? `<div class="mute" style="font-size:20px;padding:20px">No decks in ${esc(pfn)} yet.</div>` : '')
    || (SEL.tier === 'my' ? '<div class="mute" style="font-size:20px;padding:20px">No decks of your own yet. Build one in the Deck Builder.</div>' : SEL.tier === 'fav' ? '<div class="mute" style="font-size:20px;padding:20px">No favorites yet. Tap the star on any deck to add it here.</div>' : '');
  $('#deckList').onclick = e => {
    const vb = e.target.closest('[data-ver]'), vd = vb && deckByKey(f, vb.dataset.ver);
    if (vd && vd.versions && vd.versions.length > 1) { e.stopPropagation(); S.play('click'); openVersions(vd, vb, () => { if (pickingOpp) { s.cpu = vd.key; PK.cpu = true; LOCK.cpu = false; SEL.mystery = false; SEL.rpool = false; } else { s.you = vd.key; PK.you = true; LOCK.you = false; } saveSel(); S.play('click'); renderDecks(); }); return; }
    const ib = e.target.closest('[data-info]'); if (ib) { e.stopPropagation(); S.play('click'); openInfo(deckByKey(f, ib.dataset.info), ib); return; }
    const fv = e.target.closest('[data-fav]'); if (fv) { e.stopPropagation(); const on = toggleFav(f, fv.dataset.fav); S.play('click'); toast(on ? 'Added to Favorites.' : 'Removed from Favorites.'); renderDecks(); return; }
    const el = e.target.closest('[data-deck]'); if (!el) return; const r = info.get(el.dataset.deck);
    if (el.classList.contains('off')) { S.play('error'); toast(r.problems && r.problems.length ? r.problems[0] : 'This deck has cards the engine can\'t play yet: ' + r.missing.slice(0, 4).join(', ') + (r.missing.length > 4 ? '…' : '')); return; }
    const dn = (deckByKey(f, el.dataset.deck) || {}).name || '';
    // tapping the deck already picked for this side unpicks it (Zack, 2026-11-29), on phones and the web
    const side = pickingOpp ? 'cpu' : 'you';
    if (PK[side] && s[side] === el.dataset.deck && !(side === 'cpu' && (MYS0 || RP))) { PK[side] = false; LOCK[side] = false; pickPop(pickingOpp, dn, true); saveSel(); S.play('click'); renderDecks(); return; }
    if (pickingOpp) { s.cpu = el.dataset.deck; PK.cpu = true; LOCK.cpu = false; SEL.mystery = false; SEL.rpool = false; }
    else { s.you = el.dataset.deck; PK.you = true; LOCK.you = false; }
    saveSel(); S.play('click'); renderDecks(); if (pickingOpp) $('#deckList').scrollTop = 0; };
  // the Mystery deck row: first in the opponent's list (Zack, 2026-12-01, picked the row: one gold rounded outline); tapping it picks a
  // random deck, tapping it again unpicks it
  if (pickingOpp && !q) {
    $('#deckList').insertAdjacentHTML('afterbegin', `<div class="dk opp mysrow ${MYS0 ? 'on' : ''}" data-mysrow><div class="strip" style="background-image:url(${MYS_IMG})"></div><div><div class="nm cap">Mystery deck</div><div class="mute">${(() => { const n = mysPool().length; return f === 'edison' && !n ? 'No decks in these picks yet' : f === 'edison' ? `${MYS0 ? 'Picked · ' : ''}${n} decks · shown after the duel` : `${MYS0 ? 'Picked' : 'Random deck'} · revealed after the duel`; })()}</div>${f === 'edison' ? `<div class="mpool">${MPOOLS.map(t => `<button class="mpc ${mp.includes(t) ? 'on' : ''}" data-mp="${t}" aria-pressed="${mp.includes(t)}">${MPNAME[t] || t}</button>`).join('')}</div>` : ''}</div><span class="mysq">${MYS0 ? '✓' : MYS_SVG}</span></div>`);
    $('#deckList').querySelector('[data-mysrow]').onclick = e => { e.stopPropagation();
      const pc = e.target.closest('[data-mp]'); if (pc) { const t = pc.dataset.mp, cur = mp[0] === 'any' ? [] : [...mp];
        const nx = t === 'any' ? ['any'] : mpList(cur.includes(t) ? cur.filter(x => x !== t) : [...cur, t]);
        SEL.mpool = nx; if (MYS0) { const o = mysPool(nx); if (o.length) s.cpu = o[Math.floor(Math.random() * o.length)]; else { PK.cpu = false; SEL.mystery = false; } } saveSel(); S.play('click'); renderDecks(); return; }
      if (MYS0) { PK.cpu = false; LOCK.cpu = false; SEL.mystery = false; saveSel(); S.play('click'); renderDecks(); return; }
      const o = mysPool(); if (!o.length) { toast(mp.includes('fav') && mp.length === 1 ? 'No favorite decks yet. Tap the star on a deck to add it.' : mp.includes('my') && mp.length === 1 ? 'No decks of your own yet. Build one in the Deck Builder.' : 'No decks in these picks yet.'); return; } s.cpu = o[Math.floor(Math.random() * o.length)]; SEL.mystery = true; SEL.rpool = false; PK.cpu = true; LOCK.cpu = false; saveSel(); S.play('shuffle'); renderDecks(); };
    if (RPA) { const fn = f === 'goat' ? 'Goat' : 'Edison', dr = (deckByKey(f, s.you) || {}).draft && !SEL.rule;
      $('#deckList').insertAdjacentHTML('afterbegin', `<div class="dk opp rprow ${RP ? 'sel' : ''}" data-rprow data-line="${dr ? `The computer drafts its own ${fn} deck, 48 picks. New every duel.` : `A random ${fn} box, built into its best 40. New every duel.`}"><div class="strip" style="${posterBg(70781052)}"></div><div class="dkm"><div class="nm cap">Random pool</div><div class="vline"><span class="tg sm hot rpnew">New</span><span class="vchip rpc" tabindex="-1"><span>${dr ? `Its own ${fn} draft, every duel` : `Its own ${fn} box, every duel`}</span></span></div></div></div>`);
      $('#deckList').querySelector('[data-rprow]').insertAdjacentHTML('afterend', '<div class="rpor">Or pick a deck</div>');
      if (!stage.classList.contains('m')) { const ms = $('#deckList').querySelector('[data-mysrow]'); if (ms) ms.after($('#deckList').querySelector('[data-rprow]')); }   // computers: first tile of the grid, under the Mystery row
      $('#deckList').querySelector('[data-rprow]').onclick = e => { e.stopPropagation(); if (RP) { PK.cpu = false; LOCK.cpu = false; SEL.rpool = false; } else { SEL.rpool = true; SEL.mystery = false; PK.cpu = true; LOCK.cpu = false; } saveSel(); S.play(RP ? 'click' : 'shuffle'); renderDecks(); };
    }
  }
  const you = deckByKey(f, s.you), cpu = deckByKey(f, s.cpu);
  if (!you || !cpu) { $('#deckSide').innerHTML = ''; return; }
  const kc = keyCards(f, you);
  $('#deckSide').innerHTML = `<div class="dk-fan">${kc.map((id, i) => `<div class="card" style="background-image:url(${artUrl(id)});left:${170 + i * 150}px;${i === 1 ? 'top:-4px;z-index:2;box-shadow:0 20px 50px rgba(0,0,0,.8)' : `transform:rotate(${i ? 10 : -10}deg)`}"></div>`).join('')}</div>
    <div class="ph">Your deck · ${you.kind ? esc(you.kind) : you.draft ? 'Draft' : you.tier === 'my' ? 'Yours' : esc(TIERNAME[you.tier] || you.tier)} · ${f === 'goat' ? 'Goat' : 'Edison'}</div><h3 class="disp">${esc(you.name)}</h3>
    <p>${you.main.length} cards in the Main Deck${you.extra.length ? `, ${you.extra.length} in the ${f === 'goat' ? 'Fusion' : 'Extra'} Deck` : ''}.${you.credit ? ' List: ' + esc(you.credit) + '.' : ''}</p>
    <div class="row"><button class="gb sm pri" id="seeList"><svg><use href="#i-list"/></svg>See the full deck list<span class="key">L</span><span class="shine"></span></button><button class="gb sm" id="seeOpp" ${PK.cpu && !MYS ? '' : 'disabled'}><svg><use href="#i-list"/></svg>Computer's list<span class="shine"></span></button></div>
    <div class="row"><span class="lb cap">Opponent</span><div style="display:flex;align-items:center;gap:12px;font-size:22px">${PK.cpu ? `<div class="card" style="width:50px;height:73px;background-image:url(${MYS ? MYS_IMG : artUrl(posterId(f, cpu))})"></div><b class="cap">${MYS ? 'Mystery deck' : esc(cpu.name)}</b>` : `<span class="mute">${pickingOpp ? 'Pick it from the list' : 'Not chosen yet'}</span>`}</div>
      <button class="gb sm" id="oppPick" style="margin-left:auto"><svg><use href="#i-cards"/></svg>${pickingOpp ? 'Picking…' : PK.cpu ? 'Change' : 'Choose'}<span class="shine"></span></button></div>
    <div class="row" style="align-items:flex-start"><span class="lb cap" style="margin-top:14px">Computer</span><div><div class="seg" id="lvl">${LEVELS.map(([k, n]) => `<button class="gb sm ${SEL.level === k ? 'pri' : ''}" data-l="${k}">${n}<span class="shine"></span></button>`).join('')}</div>
      <div class="mute" style="font-size:16px;margin-top:10px;max-width:600px">${esc(LEVELS.find(l => l[0] === SEL.level)[2])}</div></div></div>`;
  if (!PK.you) $('#deckSide').insertAdjacentHTML('beforeend', `<div class="dk-pick"><div class="ph">Step 1 of 2</div><h3 class="disp">Choose your deck</h3><p>Pick a deck from the list on the left. Then pick the computer's deck, and the computer's level.</p></div>`);
  const ready = PK.you && PK.cpu && LOCK.you && LOCK.cpu; $('#duelGo').classList.toggle('off', !ready);
  lockBar(f, s, you, cpu, MYS, ready);
  if (ready) $('#deckTitle').textContent = DKPR ? 'Decks picked' : 'Ready to duel';
  modeBadge();
  if (!MOBILE) webCols(f, s, you, cpu, MYS, ready); else mReady(f, s, you, cpu, MYS, ready);
  if (!MOBILE && DKWEB) {   // desktop: the phone's two seat tabs, so you can go back and change your deck (mock-ups ?dkweb=a|b|c)
    const th = d => `<i style="background-image:url(${artUrl(posterId(f, d))})"></i>`;
    const seat = (k, d, label, mt) => `<button class="${(mt === 'opp') === !!pickingOpp ? 'on' : ''} ${mt === 'opp' ? 'op' : ''}" data-mt="${mt}">${PK[k] ? th(d) : '<i class="empty"></i>'}<span><small>${label}</small>${PK[k] ? esc(d.name) : 'Choose'}</span>${PK[k] ? '<em>Change</em>' : ''}</button>`;
    const html = seat('you', you, 'Your deck', 'you') + (DKWEB === 'c' ? '<b class="vs">VS</b>' : '') + seat('cpu', cpu, 'Opponent', 'opp');
    let T = $('#mdTabs');
    if (DKWEB === 'b') { T.innerHTML = ''; T.className = 'mdtabs'; T = document.createElement('div'); $('#deckSide').prepend(T); }   // the right panel is redrawn each time, so its seats are a fresh element
    T.innerHTML = html; T.className = 'mdtabs web w' + DKWEB;
    T.onclick = e => { const b = e.target.closest('[data-mt]'); if (!b) return; pickingOpp = b.dataset.mt === 'opp'; S.play('click'); renderDecks(); $('#deckList').scrollTop = 0; };
  }
  if (MOBILE) {
    const thumb = d => `<i style="background-image:url(${artUrl(posterId(f, d))})"></i>`;
    const lab = (seat, label) => LOCK[seat] ? `<small class="ok">✓ Locked in</small>` : `<small>${label}</small>`;
    const tb = (seat, d, label) => seat === 'cpu' && MYS ? `<i class="mys" style="background-image:url(${mysImg()})"></i><span>${lab(seat, label)}<b>${mysNm()}</b></span>` : PK[seat] ? `<i style="${artCrop(posterId(f, d))}"></i><span>${lab(seat, label)}<b>${esc(d.name)}</b></span>` : `<i class="empty"></i><span><small>${label}</small><b>Choose</b></span>`;
    $('#mdTabs').className = 'mdtabs vsbar';
    $('#mdTabs').innerHTML = `<button class="${pickingOpp ? '' : 'on'}" data-mt="you">${tb('you', you, 'Your deck')}</button><em class="vs">VS</em><button class="${pickingOpp ? 'on op' : 'op'}" data-mt="opp">${tb('cpu', cpu, 'Opponent')}</button>`;
    $('#mdTabs').onclick = e => { const b = e.target.closest('[data-mt]'); if (!b) return; SEL.mtab = b.dataset.mt; S.play('click'); renderDecks(); $('#deckList').scrollTop = 0; };
    const cur2 = pickingOpp ? cpu : you;
    const chosen = PK[pickingOpp ? 'cpu' : 'you'];
    $('#mdTools').innerHTML = `<button class="gb sm" id="mdList" ${chosen && !(pickingOpp && MYS) ? '' : 'disabled'}><svg><use href="#i-list"/></svg>See ${pickingOpp ? "the computer's" : 'your'} deck list<span class="shine"></span></button>`;
    $('#mdList').onclick = () => pickingOpp ? deckList(f, cur2, "The computer's deck") : qeStart(f, s.you);
    $('#mdFoot').innerHTML = `<div class="lvls">${LEVELS.map(([k, n]) => `<button class="${SEL.level === k ? 'on' : ''}" data-l="${k}">${n}</button>`).join('')}</div>`;
    $('#mdFoot').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { SEL.level = b.dataset.l; saveSel(); S.play('click'); renderDecks(); } };
  }
  $('#seeList').onclick = () => qeStart(f, s.you);
  $('#seeOpp').onclick = () => deckList(f, cpu, "The computer's deck");
  $('#oppPick').onclick = () => { pickingOpp = !pickingOpp; S.play('click'); renderDecks(); };
  $('#lvl').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { SEL.level = b.dataset.l; saveSel(); S.play('click'); renderDecks(); } };
}
$('#duelGo').onclick = () => { S.unlock(); if (!(PK.you && PK.cpu && LOCK.you && LOCK.cpu)) { S.play('error'); toast(!(PK.you && LOCK.you) ? 'Lock in your deck first.' : "Lock in the computer's deck first."); return; } if (DKPR) return dkprDone(); startDuel(); };
/* Lock in (Zack, 2026-12-01: "they click a deck, then get an indicator or button where they lock in their selection (can always go back)
   which then prompts them to pick opponents deck. it needs to be clear"): the bar under the list shows the seat being picked: nothing yet,
   a selected deck with See list and Lock in, or, once yours is locked, the step to the computer's deck. Both locked: level and Duel. */
// a card's art window: the sharp 624 px art crop when we have one (Zack, 2026-12-03: "make sure that all of the card artwork ... in the deck
// selector is all high quality"), else cut from the 421 px card image
const artCrop = id => (typeof hasCrop === 'function' && hasCrop(id)) ? `background-image:url(assets/art/${id}.webp);background-size:cover;background-position:50% 35%` : `background-image:url(${artUrl(id)});background-size:135.4% auto;background-position:50% 38.3%`;
/* Web deck screen, mirrored columns (Zack, 2026-12-02: "each side... basically a full menu under the header tile... the lock-in deck
   option at the bottom... while you haven't locked it in yet, it's grayed out"; picked mock-up B, mockups/deck-web2/): your column and the
   computer's, each with its seat tile on top. The side being picked holds the real search, tabs, list and lock-in bar; the side still
   waiting shows a grayed copy; a locked side folds into one big art card with See list and Change deck. Both locked: level and Duel. */
const bigArt = (f, d, mys) => { if (mys) return `background-image:url(${mysImg()});background-size:cover;background-position:center`;
  return artCrop(posterId(f, d)); };   // the deck's poster, from the sharp crops
/* Phones, both decks locked (Zack, 2026-12-02: "after both decks are locked in, lets enlarge the card art to overtake the deck list,
   smooth animation, card art stack on top of each other with the vs in between them"; picked A, mockups/ready-phone/): the two decks
   as big art cards, yours on top, VS on the seam, each with See list and Change; they grow down over the list. Redrawn only when a deck
   changes, so the art never flashes. */
function mReady(f, s, you, cpu, MYS, ready) {
  const scr = $('#s-deck'); let R = $('#mReady');
  if (!R) { R = document.createElement('div'); R.id = 'mReady'; R.className = 'mready'; $('#mdTabs').after(R); }
  scr.classList.toggle('mready-on', !!ready);
  if (!ready) { R.hidden = true; R.dataset.sig = ''; return; }
  const sig = `${s.you}|${MYS ? (SEL.rpool === true ? 'rpool' : 'mystery') : s.cpu}`; if (R.dataset.sig === sig && !R.hidden) return;
  R.dataset.sig = sig; R.hidden = false;
  const card = (side, d, mys) => { const op = side === 'cpu', name = mys ? mysNm() : d.name;
    const meta = mys ? mysMeta() : `${d.tier === 'my' ? 'Yours' : esc(TIERNAME[d.tier] || d.tier || '')} · ${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} ${f === 'goat' ? 'Fusion' : 'Extra'}` : ''}`;
    return `<div class="big ${op ? 'op' : ''}" data-side="${side}"><i style="${bigArt(f, d, mys)}"></i><div class="in"><small>✓ ${op ? 'Opponent' : 'Your deck'}</small><b>${esc(name)}</b><div class="mu">${meta}</div><div class="row">${mys ? '' : '<button data-list>See list</button>'}<button data-chg>Change</button></div></div></div>`; };
  R.innerHTML = card('you', you, false) + '<em class="vs">VS</em>' + card('cpu', cpu, MYS);
  R.classList.remove('grow'); void R.offsetWidth; R.classList.add('grow');
  R.onclick = e => { const c = e.target.closest('[data-side]'); if (!c) return; const side = c.dataset.side;
    if (e.target.closest('[data-list]')) return side === 'cpu' ? deckList(f, cpu, "The computer's deck") : qeStart(f, s.you);
    if (e.target.closest('[data-chg]')) { LOCK[side] = false; SEL.mtab = side === 'cpu' ? 'opp' : 'you'; S.play('click'); saveSel(); renderDecks(); } };
}
function webCols(f, s, you, cpu, MYS, ready) {
  const scr = $('#s-deck'); scr.classList.add('cols');
  let C = $('#dkCols'); if (!C) { C = document.createElement('div'); C.id = 'dkCols'; C.className = 'dkcols'; C.innerHTML = '<div class="dcol" data-side="you"></div><em class="vsb">VS</em><div class="dcol op" data-side="cpu"></div>'; scr.appendChild(C);
    const R = document.createElement('div'); R.id = 'dkReady'; R.className = 'dkready'; scr.appendChild(R); }
  $('#deckTitle').textContent = ready ? 'Ready to duel' : 'Choose your decks'; modeBadge();
  const wrap = scr.querySelector('.dk-wrap:not(.ghost)'), act = pickingOpp ? 'cpu' : 'you';
  // moving the list drops the keyboard focus, so typing in its search box needed a click after every letter: put it back (a player's report, 2026-12-07)
  const fq = wrap.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement : null, fs = fq && [fq.selectionStart, fq.selectionEnd];
  scr.appendChild(wrap); const lb0 = $('#lockBar'); if (lb0) scr.appendChild(lb0);   // park the real list and bar first: redrawing a column must never wipe them
  for (const side of ['you', 'cpu']) {
    const col = C.querySelector(`[data-side="${side}"]`), d = side === 'cpu' ? cpu : you, mys = side === 'cpu' && MYS, op = side === 'cpu';
    const label = LOCK[side] ? '✓ Locked in' : op ? 'Opponent' : 'Your deck', name = PK[side] ? (mys ? mysNm() : d.name) : 'Choose';
    const state = LOCK[side] ? 'locked' : side === act ? 'live' : 'idle';
    col.className = `dcol ${op ? 'op' : ''} ${state}`;
    // redraw a column only when what it shows changes: rebuilding the locked card on every pick in the other column replayed its
    // fade-in and reloaded the art (Zack, 2026-12-02: "it makes the big selected card art flash/reload. the image needs to stay persistent")
    const sig = `${state}|${PK[side] ? (mys ? (SEL.rpool === true ? 'rpool' : 'mystery') : d.key) : ''}`;
    if (col.dataset.sig === sig && state === 'locked') continue;
    if (col.dataset.sig === sig && state === 'live') { col.appendChild(wrap); const lb = $('#lockBar'); if (lb) col.appendChild(lb); continue; }
    col.dataset.sig = sig;
    const seat =`<div class="seat"><i ${PK[side] ? `style="${bigArt(f, d, mys)}"` : 'class="empty"'}></i><span><small>${label}</small><b>${esc(name)}</b></span></div>`;
    if (state === 'locked') {
      const meta = mys ? mysMeta() : `${d.tier === 'my' ? 'Yours' : esc(TIERNAME[d.tier] || d.tier || '')} · ${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} in the ${f === 'goat' ? 'Fusion' : 'Extra'} Deck` : ''}`;
      col.innerHTML = seat + `<div class="big"><i style="${bigArt(f, d, mys)}"></i><div class="in"><small>✓ Locked in</small><b>${esc(name)}</b><div class="mu">${meta}</div><div class="row">${mys ? '' : '<button class="gb sm" data-list>See list<span class="shine"></span></button>'}<button class="gb sm" data-chg>Change deck<span class="shine"></span></button></div></div></div>`;
      col.onclick = e => { if (e.target.closest('[data-list]')) return op ? deckList(f, cpu, "The computer's deck") : qeStart(f, s.you);
        if (e.target.closest('[data-chg]')) { LOCK[side] = false; pickingOpp = op; S.play('click'); saveSel(); renderDecks(); $('#deckList').scrollTop = 0; } };
    } else if (state === 'live') {
      col.innerHTML = seat; col.onclick = null; col.appendChild(wrap); const lb = $('#lockBar'); if (lb) col.appendChild(lb);
    } else {   // waiting its turn: a grayed copy of the menu
      const g = wrap.cloneNode(true); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.querySelectorAll('.sel,.on').forEach(x => x.classList.remove('sel'));
      g.querySelectorAll('input').forEach(x => { x.value = ''; x.disabled = true; }); g.classList.add('ghost');
      col.innerHTML = seat; col.appendChild(g); col.onclick = null;
      col.insertAdjacentHTML('beforeend', `<div class="lockbar ${op ? 'op' : ''}"><div class="lt"><i class="ico"><svg><use href="#i-cards"/></svg></i><div><small>${op ? 'Opponent' : 'Your deck'}</small><b>${op ? 'Waiting for your deck' : 'Waiting'}</b></div></div><button class="lk ghost" disabled>Lock in →</button></div>`);
    }
  }
  const R = $('#dkReady'); R.hidden = !ready; scr.classList.toggle('ready', !!ready);
  if (ready) { const dg = $('#duelGo'); R.innerHTML = `<span class="lab">Computer level</span><div class="lv">${LEVELS.map(([k, n]) => `<button class="${SEL.level === k ? 'on' : ''}" data-l="${k}">${n}</button>`).join('')}</div><span class="ld">${esc(LEVELS.find(l => l[0] === SEL.level)[2])}</span>`;
    R.appendChild(dg);   // keep the one Duel button (Enter clicks it): taken before the redraw, or the redraw would wipe it
    R.onclick = e => { const b = e.target.closest('[data-l]'); if (b) { SEL.level = b.dataset.l; saveSel(); S.play('click'); renderDecks(); } }; }
  if (fq && document.activeElement !== fq) { fq.focus({ preventScroll: true }); try { fq.setSelectionRange(fs[0], fs[1]); } catch (e) {} }
}
function lockBar(f, s, you, cpu, MYS, ready) {
  let b = $('#lockBar'); if (!b) { b = document.createElement('div'); b.id = 'lockBar'; }
  if (MOBILE) { if (!b.isConnected) $('#mdTools').parentElement.insertBefore(b, $('#mdTools')); } else $('#deckSide').appendChild(b);   // web: at the foot of the deck panel
  $('#s-deck').classList.toggle('locking', !ready); b.hidden = ready; if (ready) return;
  const side = pickingOpp ? 'cpu' : 'you', d = side === 'cpu' ? cpu : you, sel = PK[side], opp = side === 'cpu', mys = opp && MYS;
  b.className = 'lockbar' + (opp ? ' op' : '');
  // nothing picked yet (Zack, 2026-12-01, mock-up A: the same size as a picked deck so nothing jumps): a card back, an arrow up to the
  // list, one line, and the Lock in button greyed out
  if (!sel) { b.innerHTML = `<span class="up" aria-hidden="true">↑</span><div class="lt"><i class="ico"><svg><use href="#i-cards"/></svg></i><div><small>${opp ? 'Opponent' : 'Your deck'}</small><b>Tap a deck above</b></div></div><button class="lk ghost" disabled>Lock in →</button>`; return; }
  if (LOCK[side]) {   // this seat is done: send them to the other one
    const other = opp ? 'you' : 'cpu';
    b.innerHTML = `<div class="lt"><i style="${mys ? `background-image:url(${mysImg()});background-size:cover` : artCrop(posterId(f, d))}"></i><div><small class="ok">✓ Locked in</small><b>${mys ? mysNm() : esc(d.name)}</b></div></div><button class="lk" data-go="${other}">${other === 'cpu' ? "Pick the computer's deck →" : 'Pick your deck →'}</button>`;
  } else if (mys && SEL.rpool === true && LOCK.you) b.innerHTML = `<div class="lt"><i style="background-image:url(${RP_IMG});background-size:cover"></i><div><small>Opponent · selected</small><b>Random pool</b></div></div><button class="lk" data-lock data-rpgo>Duel →</button>`;
  else b.innerHTML = `<div class="lt"><i style="${mys ? `background-image:url(${mysImg()});background-size:cover` : artCrop(posterId(f, d))}"></i><div><small>${opp ? 'Opponent' : 'Your deck'} · selected</small><b>${mys ? mysNm() : esc(d.name)}</b></div>${mys ? '' : '<button class="ls" data-list>See list</button>'}</div>
    <button class="lk" data-lock>Lock in${MOBILE ? ' ' + (mys ? mysNm() : esc(d.name)) : ''} →</button>`;
  b.onclick = e => {
    if (e.target.closest('[data-list]')) return opp ? deckList(f, cpu, "The computer's deck") : qeStart(f, s.you);
    const g = e.target.closest('[data-go]'); if (g) { const toOpp = g.dataset.go === 'cpu'; if (MOBILE) SEL.mtab = toOpp ? 'opp' : 'you'; pickingOpp = toOpp; S.play('click'); renderDecks(); $('#deckList').scrollTop = 0; return; }
    if (!e.target.closest('[data-lock]')) return;
    if (e.target.closest('[data-rpgo]')) { LOCK.cpu = true; saveSel(); renderDecks(); return $('#duelGo').click(); }   // the Random pool's Duel key: lock in and start
    LOCK[side] = true; S.play('summon'); const other = opp ? 'you' : 'cpu';
    if (!LOCK[other]) { if (!opp && PICKFX && MOBILE) setTimeout(() => oppHandoff(f, s.you, d.name), 0); if (MOBILE) SEL.mtab = other === 'cpu' ? 'opp' : 'you'; pickingOpp = other === 'cpu'; }
    else pickPop(opp, mys ? mysNm() : d.name);
    saveSel(); renderDecks(); $('#deckList').scrollTop = 0; };
}
// the whole list of a deck: Main Deck by card type, then the Extra (Fusion) Deck, with counts; hover a card to read it
function deckList(f, d, title, opts = {}) {
  // a quick-edit redraw swaps the list in place (no close sound, no pop-in, same scroll) and keeps QE
  const old = opts.qe && $('#dlist'), sc = old ? old.querySelector('.body').scrollTop : 0;
  if (old) { old.remove(); const ov = $('#dlVeil'); if (ov) ov.remove(); } else { closeDeckList(); S.play('click'); }
  const main = sortDeck(f, d.main), extra = sortDeck(f, d.extra), side = sortDeck(f, d.side || []), showSide = side.length || opts.qe;
  const W = 1552, H = (extra.length ? 560 : 740)   /* 1552: the panel's inner width (1640 - 2 x 36 padding - 8 scrollbar room - 8 spare); 1576 clipped the last column of a 41+ card Main Deck (Zack, 2026-12-03) */ - (showSide ? 170 : 0), m = fitCards(main.length, W, H, 8), wm = Math.min(m.w, 150);
  const e = extra.length ? fitCards(extra.length, W - 40, 150, 8) : null, we = e ? Math.min(e.w, wm, 103) : 0;
  const fresh = opts.qe ? [...QE.added] : [];   // quick edit: cards swapped or added in, marked NEW (one tile per added copy)
  const tile = (id, w, z) => { const r = rec(f, id); const nw = fresh.indexOf(+id) >= 0 ? (fresh.splice(fresh.indexOf(+id), 1), ' qnew') : ''; return `<div class="dl${nw}" data-id="${id}"${z ? ` data-z="${z}"` : ''} style="width:${w}px"><div class="card" style="background-image:url(${artUrl(id)});width:${w}px;height:${w * 614 / 421}px" title="${esc(r ? r.n : '')}"></div></div>`; };
  const nMon = main.filter(id => typeOrder(f, id) === 0).length, nSp = main.filter(id => typeOrder(f, id) === 2).length, nTr = main.filter(id => typeOrder(f, id) === 3).length;
  const v = document.createElement('div'); v.className = 'veil'; v.id = 'dlVeil'; v.style.zIndex = 59;
  const p = document.createElement('div'); p.className = 'pn dlist'; p.id = 'dlist';
  p.innerHTML = `<div class="head"><h3 class="disp" style="font-size:52px">${esc(title)}${opts.sep || ': '}${esc(d.name)}</h3>${opts.tier ? `<span class="tg">${esc(opts.tier)}</span>` : ''}<span class="tg hot">${main.length} cards</span><span class="tg">${nMon} mon · ${nSp} spell · ${nTr} trap</span>${side.length ? `<button class="tg tgside" data-goside>Side Deck ${side.length}</button>` : ''}${opts.pic ? `<button class="gb sm" id="dlPic"><svg><use href="#i-image"/></svg>Deck picture<span class="shine"></span></button>` : ''}${opts.copy ? `<button class="gb sm pri" id="dlCopy"><svg><use href="#i-cards"/></svg>Copy to Deck Builder<span class="shine"></span></button>` : ''}<button class="gb sm" id="dlClose"><svg><use href="#i-x"/></svg>Close<span class="key">Esc</span><span class="shine"></span></button></div>
    <div class="body"><div class="sec2">Main Deck</div><div class="fitgrid" style="grid-template-columns:repeat(${m.cols},${wm}px)">${main.map(id => tile(id, wm)).join('')}</div>
    ${extra.length ? `<div class="sec2" style="margin-top:14px">${f === 'goat' ? 'Fusion Deck' : 'Extra Deck'} · ${extra.length}</div><div class="fitgrid" style="grid-template-columns:repeat(${Math.max(e.cols, 1)},${we}px)">${extra.map(id => tile(id, we)).join('')}</div>${d.extraNote ? `<div class="mute" style="font-size:14px;margin-top:6px">${esc(d.extraNote)}.</div>` : ''}` : ''}
    ${showSide ? (() => { const sw = Math.min(we || wm, 103); return `<div class="sec2" style="margin-top:14px">Side Deck · ${side.length}<i class="mute" style="font-style:normal;font-size:14px;margin-left:10px">up to 15</i></div><div class="fitgrid sidegrid" style="grid-template-columns:repeat(${Math.max(1, Math.min(15, side.length + (opts.qe && side.length < 15 ? 1 : 0)))},${sw}px)">${side.map(id => tile(id, sw, 'side')).join('')}${opts.qe && side.length < 15 ? `<div class="dl qadd" data-qadd="1" style="width:${sw}px"><div class="card" style="width:${sw}px;height:${sw * 614 / 421}px"><span>+</span><b>Add</b></div></div>` : ''}</div>`; })() : ''}</div>
    <div class="pn peek hidden" id="dlPeek"></div>${opts.qe ? qeFoot() : ''}`;
  stage.append(v, p);
  if (opts.qe) { p.classList.add('qedit'); p.querySelector('.head').insertAdjacentHTML('afterend', `<div class="qhint">${TOUCH ? 'Tap' : 'Click'} a card to swap or remove it${QE.changes ? ` · ${QE.changes} change${QE.changes > 1 ? 's' : ''}` : ''}</div>`); }
  { const gs = p.querySelector('[data-goside]'); if (gs) gs.onclick = e => { e.stopPropagation(); const g = p.querySelector('.sidegrid'); if (g) g.previousElementSibling.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; }
  v.onclick = closeDeckList; p.querySelector('#dlClose').onclick = closeDeckList; if (opts.pic) p.querySelector('#dlPic').onclick = () => { closeDeckList(); opts.pic(); }; if (opts.copy) p.querySelector('#dlCopy').onclick = () => { closeDeckList(); opts.copy(); };
  if (opts.qe) { if (old) { p.style.animation = 'none'; v.style.animation = 'none'; p.querySelector('.body').scrollTop = sc; } qeWire(p); return; }
  if (!MOBILE) p.addEventListener('click', e2 => peekOver(e2, p, f));
  if (MOBILE) p.querySelector('.body').onclick = e => { if (tapAfterScroll()) return; const t = e.target.closest('[data-id]'); if (t) cardSheet(t.dataset.id, f); };
}
function closeDeckList() { const a = $('#dlist'), b = $('#dlVeil'); if (a) { a.remove(); b && b.remove(); S.play('click'); if (QE) { if (QE.changes && qeProbs().length && SEL[QE.f].you === QE.key) PK.you = false; QE = null; if (cur === 'deck') renderDecks(); } return true; } return false; }

/* ---------- quick edit in the deck list (Zack, 2026-11-29: "if player opens decklist, they can quickly swap cards in and out by clicking
   them and having a delete/swap option. this would be on mobile and web"; mock-up mockups/quick-edit/). A card opens a menu: copies -/+,
   Remove, Swap; Swap lists suggestions (cards of the same kind, most played in this format's decks first) and a search. A prebuilt deck
   is never changed: the first edit saves "<name> (edit)" to My decks and picks it; your own deck is edited in place. Undo steps back. ---------- */
let QE = null;
function qeStart(f, key) { const d = deckByKey(f, key); if (!d) return; QE = { f, key, src: d, mine: key.startsWith('my:') ? key.slice(3) : null, main: d.main.map(Number), extra: d.extra.map(Number), side: (d.side || []).map(Number), hist: [], added: [], changes: 0 }; qeDraw(); }
function qeDraw() { const name = QE.mine ? (MY().find(x => x.id === QE.mine) || QE.src).name : QE.src.name; deckList(QE.f, { name, main: QE.main, extra: QE.extra, side: QE.side }, 'Your deck', { qe: true }); }
const qeZone = id => isExtraK(rec(QE.f, id)) ? 'extra' : 'main';
const qeCount = (id, z) => QE[z || qeZone(id)].filter(x => x === +id).length;
const qeAll = id => [...QE.main, ...QE.extra, ...QE.side].filter(x => x === +id).length;   // the 3-copy limit and the banlist count Main, Extra and Side together
const qeLimit = id => limitIn(QE.src.pool || QE.src.draft, rec(QE.f, id));
const qeProbs = () => deckProblems(QE.f, { main: QE.main, extra: QE.extra, side: QE.side, pool: QE.src.pool, draft: QE.src.draft });
function qeFoot() { const probs = qeProbs();
  return `<div class="qfoot"><span class="qn ${probs.length ? 'bad' : ''}"><b>${QE.main.length}</b> / 40–60 · ${probs.length ? esc(probs[0]) : 'ready'}</span><button class="gb sm" id="qeUndo" ${QE.hist.length ? '' : 'disabled'}>Undo<span class="shine"></span></button><button class="gb sm pri" id="qeDone">Done<span class="shine"></span></button></div>`; }
function qeWire(p) {
  p.querySelector('.body').onclick = e => { if (tapAfterScroll()) return; if (e.target.closest('[data-qadd]')) return qeAddSide(); const t = e.target.closest('[data-id]'); if (t) qeMenu(+t.dataset.id, t); };
  p.addEventListener('contextmenu', e => { const t = e.target.closest('[data-id]'); if (t) { e.preventDefault(); qeMenu(+t.dataset.id, t); } });
  const u = p.querySelector('#qeUndo'); if (u) u.onclick = () => { const h = QE.hist.pop(); if (!h) return; QE.main = h.main; QE.extra = h.extra; QE.side = h.side || QE.side; QE.added = h.added; QE.changes = Math.max(0, QE.changes - 1); qeSave(); S.play('click'); qeDraw(); };
  const dn = p.querySelector('#qeDone'); if (dn) dn.onclick = () => { const pr = qeProbs(); if (pr.length) { toast(pr[0]); return; } closeDeckList(); };
}
// one change to the deck: remember the state before it, apply, save
function qeChange(fn) { QE.hist.push({ main: [...QE.main], extra: [...QE.extra], side: [...QE.side], added: [...QE.added] }); fn(); QE.changes++; qeSave(); qeDraw(); }
function qeSave() {
  const f = QE.f, all = MY();
  if (!QE.mine) { const id = Date.now().toString(36), name = `${QE.src.name} (edit)`.slice(0, 40);
    all.unshift({ id, fmt: f, name, main: [...QE.main], extra: [...QE.extra], side: [...QE.side], ...(QE.src.draft ? { draft: QE.src.draft } : {}), ...(QE.src.pool ? { pool: QE.src.pool } : {}), ...(QE.src.kind ? { kind: QE.src.kind } : {}), updated: Date.now() });
    saveMY(all); QE.mine = id; QE.key = 'my:' + id; SEL[f].you = QE.key; PK.you = true; saveSel(); qePop(name); return; }
  const d = all.find(x => x.id === QE.mine); if (d) { d.main = [...QE.main]; d.extra = [...QE.extra]; d.side = [...QE.side]; d.updated = Date.now(); saveMY(all); }
}
function qePop(name) { const old = $('#pickPop'); if (old) old.remove(); const d = document.createElement('div'); d.id = 'pickPop'; d.className = 'pickpop';
  d.innerHTML = `<span class="ck"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="tx"><i>Saved to My decks</i><b>${esc(name)}</b></span>`; stage.appendChild(d); setTimeout(() => d.classList.add('out'), 1800); setTimeout(() => d.remove(), 2200); }
// web: beside the card, flipped to its left near the right edge, kept inside the list (sizes read after it's drawn)
function qePlace(m, p, l, r, t, k) { const pr = p.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; let x = (r - pr.left) / k + 12; if (x + w > p.offsetWidth - 10) x = (l - pr.left) / k - w - 12; m.style.left = Math.max(10, x) + 'px'; m.style.top = Math.max(10, Math.min((t - pr.top) / k, p.offsetHeight - h - 10)) + 'px'; m.dataset.l = l; m.dataset.r = r; m.dataset.t = t; m.dataset.k = k; }
function qeClose() { const m = $('#qeMenu'); if (m) m.remove(); const v = $('#qeVeil'); if (v) v.remove(); $$('#dlist .dl.qsel').forEach(x => x.classList.remove('qsel')); }
function qeMenu(id, el) {
  qeClose(); S.play('click'); const r = rec(QE.f, id); if (!r) return; const z = el && el.dataset && el.dataset.z === 'side' ? 'side' : qeZone(id); QE.mz = z;
  const n = qeCount(id, z), lim = qeLimit(id), full = qeAll(id) >= lim || (z === 'main' ? QE.main.length >= 60 : QE[z].length >= 15), sideFull = QE.side.length >= 15;
  $$(`#dlist .dl[data-id="${id}"]${z === 'side' ? '[data-z="side"]' : ':not([data-z="side"])'}`).forEach(x => x.classList.add('qsel'));
  const p = $('#dlist'), m = document.createElement('div'); m.id = 'qeMenu'; m.className = 'qmenu';
  m.innerHTML = `<div class="qtop"><div class="card"${MOBILE ? ' data-q="read" role="button" aria-label="Read the card"' : ''} style="background-image:url(${artUrl(id)})"></div><div><b>${esc(r.n)}</b><span>${n} in ${z === 'side' ? 'the Side Deck' : 'this deck'}${lim < 3 ? ` · ${lim === 1 ? 'Limited' : lim === 2 ? 'Semi-Limited' : 'Forbidden'}` : ''}</span></div><button class="qx" data-q="x" aria-label="Close"><svg><use href="#i-x"/></svg></button></div>
    <div class="qstep"><button class="gb sm" data-q="minus">−<span class="shine"></span></button><span>${n} cop${n === 1 ? 'y' : 'ies'}</span><button class="gb sm" data-q="plus" ${full ? 'disabled' : ''}>+<span class="shine"></span></button></div>
    <div class="qbtns"><button class="gb sm qrm" data-q="rm">Remove<span class="shine"></span></button><button class="gb sm pri" data-q="swap">Swap<span class="shine"></span></button></div>
    <div class="qbtns"><button class="gb sm" data-q="${z === 'side' ? 'tomain' : 'toside'}" ${z !== 'side' && sideFull ? 'disabled' : ''}>${z === 'side' ? 'Move to deck' : 'Move to Side Deck'}<span class="shine"></span></button></div>`;
  if (MOBILE) { const v = document.createElement('div'); v.id = 'qeVeil'; v.className = 'qveil'; v.onclick = qeClose; p.appendChild(v); }
  p.appendChild(m);
  if (!MOBILE) { const pr = p.getBoundingClientRect(), er = el.getBoundingClientRect(), k = pr.width / p.offsetWidth; qePlace(m, p, er.left, er.right, er.top, k); }
  m.onclick = e => { const b = e.target.closest('[data-q]'); if (!b || b.disabled) return; const a = b.dataset.q;
    if (a === 'x') return qeClose();
    if (a === 'read') { qeClose(); return MOBILE ? cardSheet(id, QE.f) : null; }
    if (a === 'minus' || a === 'rm') return qeChange(() => { const arr = QE[z]; if (a === 'minus') arr.splice(arr.indexOf(id), 1); else QE[z] = arr.filter(x => x !== id); const i = QE.added.indexOf(id); if (i >= 0) QE.added.splice(i, 1); });
    if (a === 'plus') return qeChange(() => { QE[z].push(id); QE.added.push(id); });
    if (a === 'toside') return qeChange(() => { QE[z].splice(QE[z].indexOf(id), 1); QE.side.push(id); });
    if (a === 'tomain') return qeChange(() => { QE.side.splice(QE.side.indexOf(id), 1); QE[qeZone(id)].push(id); });
    if (a === 'swap') return qeSwap(id); };
}
// the picker: same-kind cards that this format's decks play most, then the rest; a search filters every playable card
function qePool(f) { qePool.c = qePool.c || {}; if (qePool.c[f]) return qePool.c[f]; const use = new Map(); for (const d of FM[f].decks) for (const x of new Set([...d.main, ...d.extra].map(Number))) use.set(x, (use.get(x) || 0) + 1);
  const ids = [...CARD[f].keys()].map(Number).filter(x => playable(f, x) && rec(f, x) && rec(f, x).k !== 'token'); ids.sort((a, b) => (use.get(b) || 0) - (use.get(a) || 0) || rec(f, a).n.localeCompare(rec(f, b).n)); return (qePool.c[f] = ids); }
const qeKind = r => isExtraK(r) ? 'extra' : r.k === 'spell' ? 'spell' : r.k === 'trap' ? 'trap' : 'mon';
// the Side Deck's + tile: the same picker, adding a card instead of swapping one out
function qeAddSide() { qeClose(); S.play('click'); const p = $('#dlist'), m = document.createElement('div'); m.id = 'qeMenu'; m.className = 'qmenu';
  if (MOBILE) { const v = document.createElement('div'); v.id = 'qeVeil'; v.className = 'qveil'; v.onclick = qeClose; p.appendChild(v); } p.appendChild(m);
  if (!MOBILE) { const t = p.querySelector('[data-qadd]'), pr = p.getBoundingClientRect(), er = t.getBoundingClientRect(), k = pr.width / p.offsetWidth; qePlace(m, p, er.left, er.right, er.top, k); }
  qeSwap(null); }
function qeSwap(id) {
  const f = QE.f, adding = id == null, r = adding ? null : rec(f, id), kind = adding ? null : qeKind(r), m = $('#qeMenu'); if (!m) return; m.classList.add('qswap');
  const z1 = adding ? 'side' : (QE.mz || qeZone(id));
  const can = x => x !== id && qeAll(x) < qeLimit(x);
  const draw = q => { const ql = q.trim().toLowerCase(); const list = qePool(f).filter(x => can(x) && (ql ? qRank(f, rec(f, x), ql) >= 0 : adding || qeKind(rec(f, x)) === kind)); if (ql) list.sort((a, b) => qRank(f, rec(f, a), ql) - qRank(f, rec(f, b), ql)); list.splice(ql ? 40 : 12);   // names and card text, names first
    m.querySelector('.qlist').innerHTML = list.length ? list.map(x => { const c = rec(f, x), l = qeLimit(x); return `<div class="qit" data-s="${x}"><div class="card" style="background-image:url(${artUrl(x)})"></div><b>${esc(c.n)}${ql && qRank(f, c, ql) === 2 ? ' <em class="intx">in text</em>' : ''}</b>${l < 3 ? `<i>${l === 1 ? 'Limited' : 'Semi'}</i>` : ''}<button class="gb sm pri" data-s="${x}">${adding ? 'Add' : 'Swap in'}<span class="shine"></span></button></div>`; }).join('') : '<div class="mute" style="padding:10px 2px">No cards match.</div>'; };
  m.innerHTML = `<div class="qtop">${adding ? '' : '<button class="qx" data-q="back" aria-label="Back"><svg><use href="#i-tl"/></svg></button>'}<div><b>${adding ? 'Add to Side Deck' : 'Swap ' + esc(r.n)}</b><span>${adding ? `${QE.side.length} of 15` : ql0()}</span></div><button class="qx" data-q="x" aria-label="Close"><svg><use href="#i-x"/></svg></button></div>
    <input class="qsearch" type="search" placeholder="Search ${f === 'goat' ? 'Goat' : 'Edison'} cards…" autocomplete="off"><div class="qlbl">Suggested</div><div class="qlist"></div>`;
  function ql0() { return qeCount(id, z1) > 1 ? `1 of ${qeCount(id, z1)}` : 'the only copy'; }
  if (!MOBILE && m.dataset.k) qePlace(m, $('#dlist'), +m.dataset.l, +m.dataset.r, +m.dataset.t, +m.dataset.k);
  const inp = m.querySelector('.qsearch'); inp.oninput = () => { m.querySelector('.qlbl').textContent = inp.value.trim() ? 'Results' : 'Suggested'; draw(inp.value); }; draw(''); if (!MOBILE && m.dataset.k) qePlace(m, $('#dlist'), +m.dataset.l, +m.dataset.r, +m.dataset.t, +m.dataset.k); if (!TOUCH) inp.focus();
  m.onclick = e => { const b = e.target.closest('[data-q],[data-s]'); if (!b) return; if (b.dataset.q === 'x') return qeClose(); if (b.dataset.q === 'back') return qeMenu(id, $('#dlist .dl[data-id="' + id + '"]'));
    if (b.dataset.s) { const nid = +b.dataset.s, z2 = z1 === 'side' ? 'side' : qeZone(nid); if (adding && QE.side.length >= 15) return; qeChange(() => { if (!adding) QE[z1].splice(QE[z1].indexOf(id), 1); QE[z2].push(nid); const i = QE.added.indexOf(id); if (i >= 0) QE.added.splice(i, 1); QE.added.push(nid); }); S.play('summon'); } };
}

/* ---------- card detail text, shared by every card list ---------- */
/* ATK and DEF on their own bold line in the hover card pop-ups, ATK in the orange accent (Zack's queue card, Dec 5: "Clearer ATK and DEF in the card pop-up") */
const statRow = r => ['spell', 'trap'].includes(r.k) ? '' : `<div class="stl"><b class="sa">ATK ${esc(r.atk ?? '?')}</b><b class="sd">DEF ${esc(r.def ?? '?')}</b></div>`;
function cardMeta(r, noStats) {
  const mon = !['spell', 'trap'].includes(r.k);
  return mon ? [r.a, r.r, r.k === 'token' ? 'Token' : null, r.lv ? `Level ${r.lv}` : null, noStats ? null : `${r.atk} / ${r.def}`].filter(Boolean).join(' · ') : `${r.k === 'spell' ? 'Spell' : 'Trap'}${r.sub && r.sub !== 'Normal' ? ' · ' + r.sub : ''}`;
}
const cardText = (f, r) => (f === 'edison' || f === 'goat') && r.ps && !/^No (rulings|Edison-Accurate)/.test(r.ps) ? r.ps : (r.tx || '');

/* ---------- a pile on the table: every card in a Graveyard, the banished cards, your Extra Deck ---------- */
// your plays on a card in this pile (Synchro Summon from the Extra Deck, a Graveyard effect): buttons under the card
function pileActs(u) { const ops = D.pileOps || {}; for (const k of PILEKINDS) if (ops[k] && ops[k].has(u)) return `<div class="dlacts">${ops[k].get(u).map(o => `<button class="gb sm wide pri" data-pk="${esc(o.key)}">${esc(o.label)}<span class="shine"></span></button>`).join('')}</div>`; return ''; }
function wirePileActs(p) { p.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (!b) return; e.stopPropagation(); const o = D.prompt && D.prompt.opts.find(x => x.key === b.dataset.pk); closeDeckList(); if (o) choose(o); }, true); }
function pileView(pi, kind) {
  if (!D || !D.view) return;
  if (kind === 'gy' || kind === 'ban') return gyView(pi, kind);
  const P = D.view.p[pi], who = pi === 0 ? 'Your' : "The computer's";
  if (kind === 'deck') { toast(`${who} Deck: ${P.deck} cards.`); return; }
  if (kind === 'extra' && pi === 1) { toast(`The computer's ${D.fmt === 'goat' ? 'Fusion' : 'Extra'} Deck: ${P.extra.length} cards, face-down.`); return; }
  const list = kind === 'extra' ? [...P.extra].sort((a, b) => exCmp(D.fmt, a.id, b.id) || ((rec(D.fmt, a.id) || {}).n || '').localeCompare((rec(D.fmt, b.id) || {}).n || '')) : [...P[kind]].reverse(); // newest first; the Extra Deck by card type
  const title = `${who} ${kind === 'gy' ? 'Graveyard' : kind === 'ban' ? 'banished cards' : (D.fmt === 'goat' ? 'Fusion Deck' : 'Extra Deck')}`;
  if (!list.length) { toast(`${title}: empty.`); return; }
  closeDeckList(); S.play('click');
  const v = document.createElement('div'); v.className = 'veil'; v.id = 'dlVeil'; v.style.zIndex = 59;
  const p = document.createElement('div'); p.className = 'pn dlist'; p.id = 'dlist';
  p.innerHTML = `<div class="head"><h3 class="disp">${esc(title)}</h3><span class="tg hot">${list.length} card${list.length > 1 ? 's' : ''}</span>${kind === 'gy' ? '<span class="mute" style="font-size:15px">Newest first</span>' : ''}<button class="gb sm" id="dlClose"><svg><use href="#i-x"/></svg>Close<span class="key">Esc</span><span class="shine"></span></button></div>
    <div class="body"><div class="grid">${list.map(c => { const r = rec(D.fmt, c.id); return `<div class="dl ${pi === 0 && pileActs(c.u) ? 'can' : ''}" data-id="${c.id}"><div class="card" style="background-image:url(${artUrl(c.id)})"></div>${esc(r ? r.n : '')}${pi === 0 ? pileActs(c.u) : ''}</div>`; }).join('')}</div></div>
    <div class="pn peek hidden" id="dlPeek"></div>`;
  $('#layer').append(v, p); wirePileActs(p); wirePileRead(p);
  v.onclick = closeDeckList; p.querySelector('#dlClose').onclick = closeDeckList;
}
/* reading a card in a pile view, one handler for every pile (a player's report, 2026-12-02: "can't read extra deck cards"; the Extra Deck view
   only had the computer's hover preview, so a tap on a phone opened nothing): phones open the card sheet, computers the preview beside the list */
function wirePileRead(p) {
  if (MOBILE) p.addEventListener('click', e => { if (!e.target.closest('.body') || e.target.closest('[data-pk]') || tapAfterScroll()) return; const t = e.target.closest('[data-id]'); if (t) cardSheet(t.dataset.id, D.fmt); });   // on the panel: the Graveyard view redraws its body
  else { p.addEventListener('click', e => peekOver(e, p, D.fmt));
    // hovering a card opens its preview too, since the full-width list covers the duel's own pop-up (a player's report, Dec 5)
    p.addEventListener('mouseover', e => { const t = e.target.closest('.body [data-id]'); if (!t || e.target.closest('[data-pk]') || t.dataset.id === p._hov) return; p._hov = t.dataset.id; peekOver(e, p, D.fmt, true); }); }
}
function gyView(pi, kind) {
  const P = D.view.p[pi], who = pi === 0 ? 'Your' : "The computer's";
  if (!P.gy.length && !P.ban.length) { toast(`${who} Graveyard is empty.`); return; }
  if (!P[kind].length) kind = kind === 'gy' ? 'ban' : 'gy';
  closeDeckList(); S.play('click');
  const v = document.createElement('div'); v.className = 'veil'; v.id = 'dlVeil'; v.style.zIndex = 59;
  const p = document.createElement('div'); p.className = 'pn dlist gyv'; p.id = 'dlist';
  const draw = () => {
    const list = [...P[kind]].reverse();
    p.innerHTML = `<div class="head"><h3 class="disp">${who} cards</h3><button class="gb sm" id="dlClose"><svg><use href="#i-x"/></svg>Close<span class="key">Esc</span><span class="shine"></span></button></div>
      <div class="gytabs"><button class="${kind === 'gy' ? 'on' : ''}" data-k="gy">Graveyard <b>${P.gy.length}</b></button><button class="${kind === 'ban' ? 'on ban' : ''}" data-k="ban">Banished <b>${P.ban.length}</b></button></div>
      <div class="body">${list.length ? `<div class="grid">${list.map(c => { const r = rec(D.fmt, c.id); return `<div class="dl ${pi === 0 && pileActs(c.u) ? 'can' : ''}" data-id="${c.id}"><div class="card" style="background-image:url(${artUrl(c.id)})"></div>${esc(r ? r.n : '')}${pi === 0 ? pileActs(c.u) : ''}</div>`; }).join('')}</div>` : `<div class="mute" style="padding:20px 4px">No ${kind === 'gy' ? 'cards in the Graveyard' : 'banished cards'}.</div>`}</div>
      <div class="pn peek hidden" id="dlPeek"></div>`;
    p.querySelector('#dlClose').onclick = closeDeckList;
    p.querySelector('.gytabs').onclick = e => { const b = e.target.closest('[data-k]'); if (b && b.dataset.k !== kind) { kind = b.dataset.k; S.play('click'); draw(); } };
  };
  draw(); $('#layer').append(v, p); wirePileActs(p); wirePileRead(p); v.onclick = closeDeckList;
}
function peekOver(e, p, f, quiet) {
  if (MOBILE) return;   // phones read a card in its own sheet (a tap); the hover preview would stay behind with no way to close it (Zack, 2026-11-25)
  const pk = p.querySelector('#dlPeek'); if (!pk) return;
  if (e.target.closest('[data-pkx]') || (!e.target.closest('[data-id]') && !e.target.closest('#dlPeek'))) { pk.classList.add('hidden'); return; }   // its X, or a click away from the cards, closes it
  const t = e.target.closest('[data-id]'); if (!t || t.closest('#dlPeek')) return; const r = rec(f, t.dataset.id); if (!r) return; pk.classList.remove('hidden'); if (!quiet) S.play('click');
  pk.innerHTML = `<button class="gb sm ico pkx" data-pkx title="Close"><svg><use href="#i-x"/></svg><span class="shine"></span></button><div class="card" style="background-image:url(${artUrl(t.dataset.id)})"></div><h4>${esc(r.n)}</h4><div class="meta">${esc(cardMeta(r, 1))}</div>${statRow(r)}<p>${esc(cardText(f, r))}</p>`;
  const right = e.clientX - stage.getBoundingClientRect().left > stage.getBoundingClientRect().width / 2; pk.style.left = right ? '40px' : ''; pk.style.right = right ? '' : '40px';
}

/* =====================================================================================================
   CUSTOM DECKS (Zack, 2026-11-24: saved in this browser for now; sign-in to keep them across devices comes later)
   ===================================================================================================== */
const MY = () => JSON.parse(localStorage.getItem('lrplay:decks') || '[]');
const saveMY = a => localStorage.setItem('lrplay:decks', JSON.stringify(a));
/* deck folders (Zack approved game-design's mock-up, Dec 4; play/mockups/deck-dec4/BUILD_SPEC.md item 3): a deck sits in at most one folder
   (deck.folder, the folder's name); each format's folder list lives in lrplay:set (SET.folders), so folders sync with the account like decks.
   A folder named on a deck but missing from the list still shows. Deleting a folder never deletes its decks. */
const FOLDERS = f => { const l = [...((SET.folders || {})[f] || [])]; for (const d of MY()) if ((isNB(d.pool) && V192 ? 'nb' : d.fmt) === f && d.folder && !l.includes(d.folder)) l.push(d.folder); return l; };   // a No banlist deck's folder belongs to No banlist (1.92)
const saveFolders = (f, l) => { SET.folders = { ...(SET.folders || {}), [f]: l }; saveSet(); };
const FOLD = {};   // the open folder per format (none = All decks)
const curFold = f => FOLD[f] === '~nb' ? '~nb' : FOLD[f] && FOLDERS(f).includes(FOLD[f]) ? FOLD[f] : null;
// the built-in No banlist folder (Zack approved game-design's v2 mock-up, Dec 7; play/mockups/nb-decks/): holds every No banlist deck by itself,
// right after All decks; not draggable, no rename or delete. FOLD[f] = '~nb' while it is open.
const inFold = (d, fc) => !fc || (fc === '~nb' ? isNB(d.pool) : d.folder === fc);
const UF = c => !!c && !!c.dataset.fold && c.dataset.fold !== '~nb';   // a player's own folder chip (the built-in one can't be moved or renamed)
function folderChips(f) { const fs = FOLDERS(f), my = MY().filter(d => d.fmt === f), c = curFold(f);
  return `<div class="dfold">${[`<button class="dfc ${c ? '' : 'on'}" data-fold=""><span>${MOBILE ? 'All' : 'All decks'}</span><i>${my.length}</i></button>`,
    `<button class="dfc nbf ${c === '~nb' ? 'on' : ''}" data-fold="~nb"><svg><use href="#i-folder"/></svg><span>No banlist</span><i>${my.filter(d => isNB(d.pool)).length}</i></button>`,
    // the open folder shows a ⋯ key for Rename / Delete, so players don't need to know about right-click or press and hold (Discord ask, Dec 7)
    ...fs.map(x => `<button class="dfc ${c === x ? 'on' : ''}" data-fold="${esc(x)}"><svg><use href="#i-folder"/></svg><span>${esc(x)}</span><i>${my.filter(d => d.folder === x).length}</i>${c === x ? '<b class="dfm" data-fmenu title="Rename or delete this folder" aria-label="Rename or delete this folder"><svg><use href="#i-dots"/></svg></b>' : ''}</button>`),
    `<button class="dfc dfnew" data-fnew><svg><use href="#i-folder-plus"/></svg><span>New folder</span></button>`].join('')}</div>${MOBILE ? '' : `<span class="dfhint">${fs.length ? 'Drag a folder to move it. Open one to rename or delete it' : 'Drag a folder to move it'}</span>`}`; }
async function newFolder(f) { const n = await askText('New folder', '', 'Folder name'), name = n && n.trim().slice(0, 30); if (!name) return null;
  const l = FOLDERS(f); if (!l.includes(name)) { saveFolders(f, [...l, name]); S.play('place'); } return name; }
function moveToFolder(id, name) { const all = MY(), d = all.find(x => x.id === id); if (!d) return; if (name) d.folder = name; else delete d.folder; saveMY(all);
  if (B.deck && B.deck.id === id) { if (name) B.deck.folder = name; else delete B.deck.folder; } toast(name ? `${d.name} moved to ${name}.` : `${d.name} is in no folder now.`); }
function openMoveFolder(f, id, anchor, done) { const d = MY().find(x => x.id === id); if (!d) return; S.play('click');
  const nbOk = V192 && !d.draft && (!d.pool || isNB(d.pool)), nb = isNB(d.pool);   // No banlist is a built-in folder: moving a deck there builds it for No banlist (Zack, 2026-12-07: "it doesnt show no banlist as an option")
  const p = deckPop('dkfold', `<div class="kick">Move to folder</div>${nbOk ? `<button class="frow nbr ${nb ? 'on' : ''}" data-nb><svg><use href="#i-folder"/></svg><span>No banlist</span>${nb ? '<b>✓</b>' : ''}</button>` : ''}${(V192 ? (() => { const r = fRoot(d), walk = (p, dep) => fKids(r, p).flatMap(n => [[n, dep], ...walk(n, dep + 1)]); return walk(null, 0); })() : FOLDERS(f).map(n => [n, 0])).map(([x, dep]) => `<button class="frow ${d.folder === x ? 'on' : ''}" data-mv="${esc(x)}" style="padding-left:${10 + dep * 18}px"><svg><use href="#i-folder"/></svg><span>${esc(x)}</span>${d.folder === x ? '<b>✓</b>' : ''}</button>`).join('')}<button class="frow ${d.folder ? '' : 'on'}" data-mv=""><span>No folder</span>${d.folder ? '' : '<b>✓</b>'}</button><button class="frow fnew" data-fnew><svg><use href="#i-folder-plus"/></svg><span>New folder…</span></button>`, anchor, 250);
  p.onclick = async e => { const m = e.target.closest('[data-mv]'); if (m) { closeDeckPop(); S.play('click'); moveToFolder(id, m.dataset.mv || null); done(); return; }
    if (e.target.closest('[data-nb]')) { closeDeckPop(); return toggleNB(f, id, done); }
    if (e.target.closest('[data-fnew]')) { closeDeckPop(); const n = await newFolder(V192 ? fRoot(d) : f); if (n) { moveToFolder(id, n); done(); } } }; }
function folderMenu(f, name, anchor, done) { S.play('click');
  const p = deckPop('dkfold', `<div class="kick">${esc(name)}</div><button class="frow" data-fa="ren"><svg><use href="#i-pencil"/></svg><span>Rename</span></button><button class="frow red" data-fa="del"><svg><use href="#i-trash"/></svg><span>Delete folder</span></button>`, anchor, 220);
  p.onclick = async e => { const b = e.target.closest('[data-fa]'); if (!b) return; closeDeckPop();
    if (b.dataset.fa === 'ren') { const n = await askText('Rename folder', name), nn = n && n.trim().slice(0, 30); if (!nn || nn === name) return;
      if (FOLDERS(f).includes(nn)) { toast(`You already have a folder called ${nn}.`); return; }
      saveFolders(f, FOLDERS(f).map(x => x === name ? nn : x)); const all = MY(); for (const d of all) if (d.fmt === f && d.folder === name) d.folder = nn; saveMY(all);
      if (B.deck && B.deck.folder === name) B.deck.folder = nn; if (FOLD[f] === name) FOLD[f] = nn; S.play('click'); done(); return; }
    const k = MY().filter(d => d.fmt === f && d.folder === name).length;
    if (!(await ask(`Delete the folder "${name}"?${k ? ` Its ${k === 1 ? 'deck stays' : k + ' decks stay'} in My decks.` : ''}`, 'Delete'))) return;
    saveFolders(f, FOLDERS(f).filter(x => x !== name)); const all = MY(); for (const d of all) if (d.fmt === f && d.folder === name) delete d.folder; saveMY(all);
    if (B.deck && B.deck.folder === name) delete B.deck.folder; if (FOLD[f] === name) FOLD[f] = null; S.play('set'); done(); }; }
// the chip row: tap opens a folder or makes one; right-click (web) or a long press (phone) opens Rename / Delete.
// Drag a folder left or right to reorder (a Discord ask, Dec 6): mouse drag on web, long press then drag on phone. All decks stays first, New folder last;
// the order saves in SET.folders, so it syncs with the account like the folders themselves.
// a tap on a folder redraws the row, which snapped a row scrolled to the right back to the start: keep its spot (a player's report, 2026-12-07)
const FOLDX = {};
function wireFold(fr, f, redraw) { let lp = 0, t = null, arm = null, drag = null, x0 = 0; const menu = c => folderMenu(f, c.dataset.fold, c, redraw);
  fr.scrollLeft = FOLDX[f] || 0; fr.addEventListener('scroll', () => { FOLDX[f] = fr.scrollLeft; }, { passive: true });
  const chips = () => [...fr.querySelectorAll('.dfc[data-fold]')].filter(UF);
  const move = x => { const r0 = fr.getBoundingClientRect(); if (x < r0.left + 30) fr.scrollLeft -= 12; else if (x > r0.right - 30) fr.scrollLeft += 12;
    const others = chips().filter(c => c !== drag), at = others.find(c => { const r = c.getBoundingClientRect(); return x < r.left + r.width / 2; }) || fr.querySelector('[data-fnew]');
    if (at && drag.nextElementSibling !== at) fr.insertBefore(drag, at); };
  const start = c => { drag = c; c.classList.add('drag'); fr.classList.add('dragging'); };
  const end = () => { if (!drag) return; const was = FOLDERS(f), now = chips().map(c => c.dataset.fold); drag.classList.remove('drag'); fr.classList.remove('dragging'); drag = null; lp = 1;
    if (now.join('\n') !== was.join('\n')) { saveFolders(f, now); S.play('place'); } redraw(); };
  fr.oncontextmenu = e => { const c = e.target.closest('[data-fold]'); if (!UF(c)) return; e.preventDefault(); if (!TOUCH) menu(c); };
  fr.addEventListener('touchstart', e => { const c = e.target.closest('[data-fold]'); lp = 0; arm = null; clearTimeout(t); if (UF(c)) t = setTimeout(() => { arm = c; c.classList.add('arm'); try { navigator.vibrate && navigator.vibrate(8); } catch {} }, 450); }, { passive: true });
  fr.addEventListener('touchmove', e => { if (!arm) { clearTimeout(t); return; } e.preventDefault(); if (!drag) start(arm); move(e.touches[0].clientX); }, { passive: false });   // held still first, so the row doesn't scroll
  fr.addEventListener('touchend', () => { clearTimeout(t); const a = arm; arm = null; if (a) a.classList.remove('arm'); if (drag) end(); else if (a) { lp = 1; menu(a); } }, { passive: true });
  fr.addEventListener('touchcancel', () => { clearTimeout(t); if (arm) arm.classList.remove('arm'); arm = null; if (drag) end(); }, { passive: true });
  fr.onmousedown = e => { const c = e.target.closest('[data-fold]'); if (TOUCH || e.button !== 0 || !UF(c)) return; x0 = e.clientX;
    const mm = ev => { if (!drag && Math.abs(ev.clientX - x0) > 6) start(c); if (drag) { ev.preventDefault(); move(ev.clientX); } };
    const mu = () => { removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); end(); };
    addEventListener('mousemove', mm); addEventListener('mouseup', mu); };
  fr.onclick = async e => { e.stopPropagation(); if (lp) { lp = 0; return; } const fm = e.target.closest('[data-fmenu]'); if (fm) { menu(fm.closest('[data-fold]')); return; }
    const c = e.target.closest('[data-fold]');
    if (c) { FOLD[f] = c.dataset.fold || null; S.play('click'); redraw(); return; }
    if (e.target.closest('[data-fnew]')) { const n = await newFolder(f); if (n) { FOLD[f] = n; redraw(); } } }; }
const isExtraK = r => r && (r.k === 'fusion' || r.k === 'synchro');
const LIMIT = r => r && r.b === 'F' ? 0 : r && r.b === 'L' ? 1 : r && r.b === 'S' ? 2 : 3;
// a card's copy limit in a deck from a draft or sealed pool: the classic pools allow Goat's Forbidden cards at 1 copy (forbiddenAs),
// and classic-only cards (cl: the Egyptian Gods and other cards outside Goat) exist only there
function limitIn(pool, r) { if (pool && typeof DPOOLS !== 'undefined' && !DPOOLS[pool] && /~nb$/.test(pool)) nbPool(pool.slice(0, -3)); const P = pool && typeof DPOOLS !== 'undefined' ? DPOOLS[pool] : null; if (r && r.cl && !(P && P.classic)) return 0;
  if (P && P.nb) return r && (LIMIT(r) > 0 || playable(P.fmt, r.id)) ? 3 : 0;   // No banlist (game-design's spec, 2026-12-07): 3 of any card the engine plays, Forbidden ones too
  const l = LIMIT(r); return l === 0 && P && P.forbiddenAs != null ? P.forbiddenAs : l; }
// No banlist twins of the Draft and Sealed pools (Zack, 2026-12-07: "approved, go with the random box"): 'goat~nb' is Goat with every card at 3,
// so the pool's ratings, packs, picks and deck checks all follow from limitIn. A format's own twin (goat~nb, edison~nb) is No Banlist mode's rule.
function nbPool(pk) { const k = pk + '~nb'; if (!DPOOLS[k] && DPOOLS[pk]) DPOOLS[k] = { ...DPOOLS[pk], nb: true, hidden: true, base: pk }; return k; }
const isNB = pool => !!pool && /~nb$/.test(pool);
const baseOf = pool => pool ? String(pool).replace(/~nb$/, '') : pool;
// crypto random for every pack, pick and box (the spec: "truly random every time", never a kept seed)
const crnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
// what's wrong with a deck under its format's rules (empty: legal)
// the empty deck shows how the builder works (Zack, 2026-11-24: "update with the new mechanics... and any other brief useful tutorial type info")
function howTo(f, xl) {
  const tip = (h, t) => `<div class="tip"><b>${h}</b><span>${t}</span></div>`;
  return `<div class="pn howto" id="howto"><h4 class="disp">Build your deck</h4>
    ${tip(TOUCH ? 'Tap a card' : 'Point at a card', TOUCH ? 'to read it, then Add to deck.' : 'to read it in the card pane.')}
    ${MOBILE ? tip('Cards and Your deck', 'are tabs at the top. Tap a card in either to read it, then add or remove it.') : TOUCH ? tip('Hold a card and drag it', 'here to add it. Hold one in your deck and drag it back to the left to remove it.') : tip('Drag a card', `here to add it. Drag one back to the cards on the left to remove it.`)}
    ${TOUCH ? '' : tip('Click or right-click', 'a card on the left to add it to the Main Deck or the Side Deck. In your deck, click removes a copy and right-click moves it to or from the Side Deck.')}
    ${tip('Search and filter', `by name or card text, or show only Monsters, Spells, Traps or ${xl} cards.`)}
    ${tip('Deck rules', `40 to 60 cards in the Main Deck, up to 15 in the ${xl} Deck, 3 copies at most. Cards marked F, L or S are Forbidden, Limited (1) or Semi-Limited (2) on the ${f === 'goat' ? 'Goat' : 'Edison'} banlist.`)}
    ${tip('Start from a deck', 'copies one of your own decks or a prebuilt one, so you can change it without touching the original.')}
    ${tip('Save', 'names your deck. It then shows up under My decks when you pick a deck to duel.')}
    <div class="hfoot"><label class="chk"><input type="checkbox" id="htOff"><span></span>Don't show this again</label><button class="gb pri" id="htOk">OK<span class="shine"></span></button></div></div>`;
}
function deckProblems(f, d) {
  const out = []; const all = [...d.main, ...d.extra, ...(d.side || [])]; const n = new Map(); for (const id of all) n.set(id, (n.get(id) || 0) + 1);
  if (d.main.length < 40) out.push(`The Main Deck needs at least 40 cards (it has ${d.main.length}).`);
  if (d.main.length > 60) out.push(`The Main Deck can hold at most 60 cards (it has ${d.main.length}).`);
  if (d.extra.length > 15) out.push(`The ${f === 'goat' ? 'Fusion' : 'Extra'} Deck can hold at most 15 cards.`);
  if ((d.side || []).length > 15) out.push('The Side Deck can hold at most 15 cards.');
  const pool = d.pool || d.draft, P = pool ? DPOOLS[pool] : null;
  for (const [id, k] of n) { const r = rec(f, id); const lim = limitIn(pool, r); if (k > lim) out.push(r && r.cl && !(P && P.classic) ? `${r.n} isn't part of the Goat card pool.` : `${r ? r.n : id}: ${lim === 0 ? 'Forbidden' : `at most ${lim}`} under the ${P && P.classic ? P.name : f === 'goat' ? 'Goat' : 'Edison'} banlist.`); }
  return out;
}
const scriptedSet = {}; function playable(f, id) { if (!scriptedSet[f]) scriptedSet[f] = new Set(READY ? READY[f].scripted : []); return scriptedSet[f].has(String(id)); }
// every deck for a format: your own first, then the prebuilt ones. key: the prebuilt name, or 'my:<id>'
function allDecks(f) {
  const mine = MY().filter(d => d.fmt === f).map(d => ({ key: 'my:' + d.id, name: d.name, tier: 'my', main: d.main, extra: d.extra, side: d.side || [], custom: true, draft: d.draft, kind: d.kind, pool: d.pool, poster: d.poster, line: d.desc || d.note, desc: d.desc, folder: d.folder }));   // a description you wrote shows under the name in the deck lists
  return [...mine, ...FM[f].decks.map(d => withVer({ ...d, key: d.key || d.name }))];
}
/* Edison deck tiers (Zack, 2026-12-03: "go with A, spec it"; game-design's spec play/mockups/deck-tiers/BUILD_SPEC.md): a tournament deck has up
   to 3 versions (the best finish first); the one a player picks is remembered per deck in this browser and used everywhere (the row, the lock
   bar, See list, the duel) */
const VERK = 'lrplay:ver';
const verMap = () => { try { return JSON.parse(localStorage.getItem(VERK) || '{}'); } catch (e) { return {}; } };
/* the pick is remembered by the version itself, not its place in the list (Zack queued a player's ask, Dec 4: "a save so a variation stays even
   if the lists update or rotate out"; spec play/mockups/deck-dec4/BUILD_SPEC.md): event | date | player | placing | build name. Old saves by
   position convert once; a pinned version that left the list falls back to the best finish with one toast. */
const vId = v => [v.event, v.date, v.player, v.standing, vName(v)].join('|'), vSame = (a, b) => a.split('|').slice(0, 4).join('|') === b.split('|').slice(0, 4).join('|');
const saveVerMap = m => { try { localStorage.setItem(VERK, JSON.stringify(m)); } catch (e) {} };
function verOf(d) {
  if (!d || !d.versions || d.versions.length < 2) return 0; const k = d.key || d.name, m = verMap(), s = m[k], vs = d.versions.slice(0, VCAP); if (s == null) return 0;
  if (typeof s === 'number' || /^\d+$/.test(s)) { const i = +s < vs.length ? +s : 0; m[k] = vId(vs[i]); saveVerMap(m); return i; }
  const i = vs.findIndex(v => vSame(vId(v), String(s))); if (i >= 0) return i;
  m[k] = vId(vs[0]); saveVerMap(m); const was = String(s).split('|')[4] || 'pinned';
  setTimeout(() => toast(`Your ${was.replace(/ build$/, '')} version of ${d.name} rotated out. Using ${vName(vs[0]).replace(/ build$/, '')}.`), 0); return 0;
}
function setVer(key, v) { const m = verMap(); m[key] = vId(v); saveVerMap(m); }
function withVer(d) { if (!d.versions) return d; const i = verOf(d), v = d.versions[i]; return { ...d, ver: i, main: v.main, extra: v.extra, side: v.side }; }
const ORD = n => !n ? 'Top' : n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dParts = iso => { const [y, m, d] = String(iso || '').split('-').map(Number); return { y, m, d }; };
const dShort = iso => { const p = dParts(iso); return p.m ? MON[p.m - 1].slice(0, 3) + ' ' + p.d : ''; };
const dLong = iso => { const p = dParts(iso); return p.m ? `${MON[p.m - 1]} ${p.d}, ${p.y}` : ''; };
const evShort = e => String(e || '').replace(/\s*-\s*Day \d+ Edison.*$/i, '').replace(/,\s*Edison World Championship Qualifier/i, ' (WCQ)');
// a player's name as given, except an all-lowercase one gets title case ("christopher lee" becomes "Christopher Lee"); names show only in the info panel
const titleName = n => /[A-Z]/.test(n || '') ? n : String(n || '').replace(/(^|[\s(\/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
/* named versions (Zack, 2026-12-03: "one core deck, but then there's like multiple variations... use the names of that version... a subtle, but
   easy to find visual indicator"): the chip names the build with a gold count of builds; the list leads each row with the build's name (Zack picked it 2026-12-03) */
const vName = v => String(v.name || '').replace(/^.+? - (?=\S)/, '') || `${ORD(v.standing)} at ${evShort(v.event)}`;   // "Blackwing - Bora the Spear build" -> "Bora the Spear build"
const VCAP = 5;   // versions shown per deck (Zack, 2026-12-03: "let's for right now cap the deck versions at 5")
function verChip(d, short) {
  const v = d.versions[verOf(d)], n = Math.min(d.versions.length, VCAP);
  if (n > 1) return `<button class="vchip vnm" data-ver="${esc(d.key || d.name)}"><svg class="vstk"><use href="#i-layers"/></svg><span>${esc(vName(v).replace(/ build$/, ''))}</span><i>${n}</i><svg class="chev"><use href="#i-chev"/></svg></button>`;
  return `<button class="vchip" data-ver="${esc(d.key || d.name)}" ${n > 1 ? '' : 'tabindex="-1"'}><b>${ORD(v.standing)}</b><span>${short ? '' : esc(evShort(v.event)) + ' · '}${dShort(v.date)}</span>${n > 1 ? `<svg class="chev"><use href="#i-chev"/></svg>${short ? '' : `<i>${verOf(d) + 1} of ${n}</i>`}` : ''}</button>`;
}
// one poster card per deck, art only (Zack via web-design, 2026-12-03): the deck's poster id, else its signature card; our art crop when we have one
/* deck pictures (Zack queued a player's ask, Dec 4: "Profile picture for decks should be able to be changed by choice, to cards found in the
   deck"): your own deck keeps its pick in deck.poster; a prebuilt deck's pick is saved in this browser by deck key */
const POSTK = 'lrplay:poster';
const POSTERS = () => { try { return JSON.parse(localStorage.getItem(POSTK)) || {}; } catch (e) { return {}; } };
function setPoster(key, id) { const m = POSTERS(); if (id) m[key] = String(id); else delete m[key]; try { localStorage.setItem(POSTK, JSON.stringify(m)); } catch (e) {} }
const posterId = (f, d) => (!d.custom && d.key && POSTERS()[d.key]) || d.poster || keyCards(f, d)[0];   // a player's pick beats a prebuilt deck's own poster; every single deck picture (picker, locked-in bar, duel badges, recent duels) uses this one, so they match (a player's Discord report, 2026-12-05)
// the picker: Default (the signature card), then the deck's own cards once each, Main, Extra/Fusion, Side; the current one ringed
function openPosterPick(f, d, onPick) {
  S.play('click'); const now = String((d.custom ? d.poster : POSTERS()[d.key]) || ''), def = d.custom ? keyCards(f, d)[0] : (d.poster || keyCards(f, d)[0]);
  const ids = [...new Set([...d.main, ...d.extra, ...(d.side || [])].map(String))];
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 79; const p = document.createElement('div'); p.className = 'pn dlg ppick' + (MOBILE ? ' msheet' : ''); p.style.zIndex = 80;
  const tile = (id, lab) => `<button class="ppc ${(lab ? !now : String(id) === now) ? 'on' : ''}" data-pp="${lab ? '' : id}" title="${esc(lab || (rec(f, id) || {}).n || '')}"><span class="card" style="background-image:url(${artUrl(id)})"></span>${lab ? `<b>${lab}</b>` : ''}</button>`;
  p.innerHTML = `${MOBILE ? '<div class="grab"></div>' : ''}<div class="pph"><h3>Deck picture</h3><button class="ix" data-x aria-label="Close"><svg><use href="#i-x"/></svg></button></div><p class="pps">Pick a card from ${esc(d.name)}.</p><div class="ppg">${tile(def, 'Default')}${ids.map(id => tile(id)).join('')}</div>`;
  stage.append(v, p); const done = () => { v.remove(); p.remove(); }; v.onclick = done; if (MOBILE) phoneSheet(p, done);
  p.onclick = e => { if (e.target.closest('[data-x]')) return done(); const b = e.target.closest('[data-pp]'); if (!b) return; done(); S.play('click'); onPick(b.dataset.pp || null); };
}
const hasCrop = id => TILE_ART.has(+id) || (self.CUT_ART || []).includes(+id);   // tile crops plus the cut-in and poster crops (data/cut-art.js)
const posterBg = id => hasCrop(id) ? `background-image:url(assets/art/${id}.webp);background-size:cover;background-position:center` : artCrop(id);
function closeDeckPop() { for (const x of $$('#dkPop, #dkPopV')) x.remove(); document.removeEventListener('mousedown', dkPopOut, true); }
function dkPopOut(e) { if (e.target.closest && e.target.closest('#dkPop, [data-ver], [data-info]')) return; closeDeckPop(); }
function deckPop(cls, html, anchor, width) {
  closeDeckPop(); const p = document.createElement('div'); p.className = 'pn dkpop ' + cls; p.id = 'dkPop'; p.innerHTML = html; stage.appendChild(p);
  if (MOBILE) { const v = document.createElement('div'); v.className = 'dkpopv'; v.id = 'dkPopV'; v.onclick = closeDeckPop; stage.insertBefore(v, p); phoneSheet(p, closeDeckPop); }
  else { const sr = stage.getBoundingClientRect(), b = anchor.getBoundingClientRect(), x = (b.left - sr.left) / scale, y = (b.bottom - sr.top) / scale + 6, W = sr.width / scale, H = sr.height / scale;
    p.style.width = width + 'px'; p.style.left = Math.max(12, Math.min(x, W - width - 12)) + 'px'; p.style.top = y + 'px';
    // the panel stays 12 px clear of the lock bars at the bottom (game-design, 2026-12-03); if it doesn't fit below its key, it opens upward
    const bars = $$('.lockbar').filter(x => x.offsetParent).map(x => (x.getBoundingClientRect().top - sr.top) / scale), floor = Math.min(H, ...bars) - 12;
    const h = p.offsetHeight; if (y + h > floor) { const up = (b.top - sr.top) / scale - h - 6; if (up >= 12) p.style.top = up + 'px'; else { p.style.top = '12px'; p.style.maxHeight = (floor - 12) + 'px'; } }
    setTimeout(() => document.addEventListener('mousedown', dkPopOut, true), 0); }
  return p;
}
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#dkPop')) { closeDeckPop(); e.stopImmediatePropagation(); } }, true);
function openVersions(d, anchor, onPick) {
  const cur = verOf(d), vs = d.versions.slice(0, VCAP);
  // a pin on each row (picking a row pins it) and Save a copy at the bottom: the pinned version into My decks, which never changes after
  const p = deckPop('dkvers', `<div class="kick">${esc(d.name)} · versions</div><div class="vpinned">Pinned: <b>${esc(vName(vs[cur]))}</b></div>` + vs.map((v, i) => `<button class="vrow ${i === cur ? 'on' : ''} named" data-vi="${i}"><b>${ORD(v.standing)}</b><span class="vn">${esc(vName(v))}</span><span class="ve">${esc(evShort(v.event))}</span><span class="vd">${dShort(v.date)}${v.record ? ' · ' + esc(v.record) : ''}</span><span class="vpin ${i === cur ? 'on' : ''}" aria-label="${i === cur ? 'Pinned' : 'Pin this version'}"><svg><use href="#i-pin"/></svg></span></button>`).join('')
    + `<button class="vsave" data-vsave title="Copies the pinned version into My decks, where it never changes"><svg><use href="#i-save"/></svg>Save a copy</button>`, anchor, 440);
  p.onclick = e => {
    if (e.target.closest('[data-vsave]')) { const v = vs[cur], f = Object.keys(FM).find(k => FM[k].decks.some(x => (x.key || x.name) === (d.key || d.name))) || 'edison', a = MY();
      a.unshift({ id: Date.now().toString(36), fmt: f, name: `${d.name} · ${vName(v).replace(/ build$/, '')}`.slice(0, 40), main: [...v.main], extra: [...v.extra], side: [...(v.side || [])], note: `${ORD(v.standing)} at ${evShort(v.event)}, ${dLong(v.date)}`, poster: POSTERS()[d.key || d.name] || d.poster || undefined });
      saveMY(a); S.play('summon'); toast('Saved to My decks.'); closeDeckPop(); onPick(); return; }
    const b = e.target.closest('[data-vi]'); if (!b) return; setVer(d.key || d.name, vs[+b.dataset.vi]); closeDeckPop(); onPick(); };
}
// Each format's deck-list credit, read from its own data (Zack, Dec 5): TopDeck.gg keeps its link (their API terms);
// any other source (Format Library for Perfect Circle) is its name as plain text, no link
function srcCredit(f) {
  const F = FM[f] || {};
  if (F.tdMeta) return 'Deck lists from <a href="https://topdeck.gg" target="_blank" rel="noopener" data-out>TopDeck.gg</a>';
  return F.srcMeta && F.srcMeta.credit ? esc(F.srcMeta.credit) : '';
}
const srcMetaOf = f => (FM[f] && (FM[f].tdMeta || FM[f].srcMeta)) || {};
function openInfo(d, anchor) {
  const df = Object.keys(FM).find(k => (FM[k].decks || []).includes(d)) || 'edison', v = d.versions[verOf(d)], M = srcMetaOf(df);
  const row = (k, val) => val ? `<div class="ir"><span>${k}</span><b>${esc(val)}</b></div>` : '';
  const p = deckPop('dkinfo', `<div class="ih"><div class="kick">About this version</div><button class="ix" data-x aria-label="Close"><svg><use href="#i-x"/></svg></button></div>
    <h3>${esc(d.name)} · ${ORD(v.standing)} at ${esc(evShort(v.event))}</h3>
    <div class="irows">${row('Player', titleName(v.player))}${row('Event', v.event)}${row('Placing', ORD(v.standing) + (v.players ? ` of ${v.players}` : ''))}${row('Record', v.record)}${row('Date', dLong(v.date))}</div>
    <div class="kick">${esc(d.name)} this month</div>
    <div class="istats"><div><b>${d.share != null ? d.share : '–'}%</b><span>of the meta</span></div><div><b>${d.winRate != null ? d.winRate : '–'}%</b><span>win rate</span></div><div><b>${d.topCut != null ? d.topCut : '–'}%</b><span>make top cut</span></div></div>
    <p class="ifoot">${FM[df] && FM[df].tdMeta && M.decks ? `${M.decks} decks in the last 30 days, to ${dLong(M.fetched)}. ` : ''}${srcCredit(df)}</p>`, anchor, 470);
  p.onclick = e => { if (e.target.closest('[data-x]')) closeDeckPop(); };
}
/* favorites (Zack, 2026-12-01: "a 'favorites' function in decks, so players can favorite prebuilt decks and their own, and see them all in one
   list in the deck builder flow and in the deck selection screen"): a star on every deck, saved in this browser per format by deck key */
const FAVK = 'lrplay:favs';
// renamed prebuilt decks keep their favorites (Dec 4: DEI Dragons became DEI/HRC Dragons)
const DECK_RENAMES = { 'DEI Dragons': 'DEI/HRC Dragons' };
const renameKey = k => typeof k !== 'string' ? k : k.replace(/^(td:)?(.*)$/, (m, p, n) => (p || '') + (DECK_RENAMES[n] || n));
const FAVS = () => { try { const a = JSON.parse(localStorage.getItem(FAVK)) || {}; for (const f in a) if (Array.isArray(a[f])) a[f] = a[f].map(renameKey); return a; } catch (e) { return {}; } };
const isFav = (f, key) => (FAVS()[f] || []).includes(key);
function toggleFav(f, key) { const a = FAVS(), l = a[f] || []; a[f] = l.includes(key) ? l.filter(k => k !== key) : [...l, key]; try { localStorage.setItem(FAVK, JSON.stringify(a)); } catch (e) {} return a[f].includes(key); }
/* favorite cards (Zack queued a player's ask, Dec 4: players bookmark cards, not decks): a star on each card in the Deck Builder's search and its
   zoom, and a Favorites tab beside the card kinds that shows only starred cards. Saved per format, like the deck favorites. */
const CFAVK = 'lrplay:cfavs';
const CFAVS = () => { try { return JSON.parse(localStorage.getItem(CFAVK)) || {}; } catch (e) { return {}; } };
const isCFav = (f, id) => (CFAVS()[f] || []).includes(String(id));
function toggleCFav(f, id) { const a = CFAVS(), l = a[f] || [], k = String(id); a[f] = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; try { localStorage.setItem(CFAVK, JSON.stringify(a)); } catch (e) {} return a[f].includes(k); }
const STAR = on => `<svg class="star" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
function deckInfo(f, d) {
  if (!d.custom) { const r = READY[f].decks.find(x => x.name === d.name); return r || { ready: false, missing: [] }; }
  const missing = [...new Set([...d.main, ...d.extra].filter(id => !playable(f, id)).map(id => (rec(f, id) || {}).n || id))];
  // No banlist (spec, 2026-12-07): in No Banlist duels any deck is checked with 3 of every card; a deck built under No banlist only plays there
  const nbRun = SEL.rule === 'nobanlist', own = d.pool || d.draft;
  const probs = isNB(own) && !nbRun ? ['Built with No banlist. Play it in No Banlist mode.'] : deckProblems(f, nbRun && !own ? { ...d, pool: nbPool(f) } : d);
  return { ready: !missing.length && !probs.length, missing, problems: probs };
}
const deckByKey = (f, k) => allDecks(f).find(d => d.key === k);

/* ---------- the builder screen ---------- */
const B = { fmt: null, deck: null, q: '', type: 'all', dirty: false };
function newDeck(f) { return { id: Date.now().toString(36), fmt: f, name: 'My new deck', main: [], extra: [], side: [] }; }
function renderLists() {
  const f = B.lfmt || B.fmt, tiers = TIERS[f], el = $('#bListsPanel'); B.ltier = B.ltier || 'all';   // its own format choice, so the deck you are building is left alone
  // the same search as the deck screen (Zack, 2026-12-01: "the deck search should also be in the decks tab"): name first, else a card it runs
  const q = (B.lq || '').trim().toLowerCase(), hits = new Map();
  const match = d => !q || d.name.toLowerCase().includes(q);   // deck names only here (Zack, 2026-12-01: "the search should just be decks, not cards")
  // best tier first (Zack, 2026-12-01: "why is tier c before tier b?"), the list's own order within a tier
  const decks = FM[f].decks.filter(d => (B.ltier === 'all' || d.tier === B.ltier) && match(d)).map((d, i) => [d, i]).sort((a, b) => (tiers.indexOf(a[0].tier) - tiers.indexOf(b[0].tier)) || ((b[0].first || 0) - (a[0].first || 0) || (b[0].share || 0) - (a[0].share || 0)) || a[1] - b[1]).map(x => withVer({ ...x[0], key: x[0].key || x[0].name }));
  const xl = f === 'goat' ? 'Fusion' : 'Extra';
  el.innerHTML = `<div class="lhead"><div class="lsrow"><div class="dksearch lsearch"><svg><use href="#i-search"/></svg><input id="lQ" type="search" placeholder="Search decks" autocomplete="off" enterkeyhint="search" value="${esc(B.lq || '')}"><button id="lQx" aria-label="Clear search" ${B.lq ? '' : 'hidden'}><svg><use href="#i-x"/></svg></button></div><div class="seg lfmt">${['goat', 'edison'].map(x => `<button class="gb sm ${x === f ? 'pri' : ''}" data-lf="${x}">${x === 'goat' ? 'Goat' : 'Edison'}<span class="shine"></span></button>`).join('')}</div></div><div class="seg ltiers">${['all', ...tiers].map(t => `<button class="gb sm ${B.ltier === t ? 'pri' : ''}" data-lt="${t}">${t === 'all' ? 'All' : (TIERNAME[t] || t)}<span class="shine"></span></button>`).join('')}</div></div>
    ${srcCredit(f) ? `<div class="tdsrc lsrc">${srcCredit(f)}</div>` : ''}
    <div class="lgrid">${decks.length ? '' : `<p class="mute" style="font-size:20px;padding:20px">No deck matches “${esc((B.lq || '').trim())}”${B.ltier !== 'all' ? ' in this tier' : ''}.</p>`}${decks.map((d, i) => { const kc = keyCards(f, d), ok = deckInfo(f, d).ready;
      return `<div class="ldeck ${ok ? '' : 'off'}" data-i="${FM[f].decks.findIndex(x => (x.key || x.name) === d.key)}"><div class="lposter" style="${posterBg(posterId(f, d))}"></div>
        <div class="lmeta"><div class="lname">${esc(d.name)}</div>${hits.has(d) ? `<div class="dkhit">Runs ${esc(hits.get(d))}</div>` : ''}${d.versions ? verChip(d, true) : `<div class="lsub">${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} ${xl}` : ''}</div>`}</div>${d.versions ? `<button class="dinfo lin" data-info="${esc(d.key)}" aria-label="About this version"><svg><use href="#i-info"/></svg></button>` : ''}<span class="tg tt${Math.max(0, tiers.indexOf(d.tier))} ${d.tier === tiers[0] ? 'hot' : ''}">${esc(TIERNAME[d.tier] || d.tier)}</span></div>`; }).join('')}</div>`;
  // typing redraws the list and puts the cursor back where it was
  // the search sits in the Goat / Edison row (Zack, 2026-12-01: "to the left of the goat and edison tabs"); typing keeps the cursor
  { const li = $('#lQ'); li.oninput = () => { B.lq = li.value; const pos = li.selectionStart; renderLists(); const n = $('#lQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} };
    $('#lQx').onclick = e => { e.stopPropagation(); B.lq = ''; S.play('click'); renderLists(); $('#lQ').focus(); }; }
  el.onclick = e => {
    const t = e.target.closest('[data-lt]'); if (t) { B.ltier = t.dataset.lt; S.play('click'); renderLists(); return; }
    const fm = e.target.closest('[data-lf]'); if (fm && fm.dataset.lf !== f) { B.lfmt = fm.dataset.lf; B.ltier = 'all'; S.play('click'); renderLists(); return; }
    const vb = e.target.closest('[data-ver]'), vd = vb && decks.find(x => x.key === vb.dataset.ver); if (vd && vd.versions.length > 1) { e.stopPropagation(); S.play('click'); openVersions(vd, vb, () => renderLists()); return; }
    const ib = e.target.closest('[data-info]'); if (ib) { e.stopPropagation(); S.play('click'); openInfo(decks.find(x => x.key === ib.dataset.info), ib); return; }
    const c = e.target.closest('[data-i]'); if (!c || tapAfterScroll()) return; const d0 = FM[f].decks[+c.dataset.i], d = d0 && withVer({ ...d0, key: d0.key || d0.name });
    deckList(f, d, f === 'goat' ? 'Goat' : 'Edison', { sep: ' · ', tier: TIERNAME[d.tier] || d.tier, pic: () => openPosterPick(f, d, id => { setPoster(d.key, id); renderLists(); toast('Deck picture set.'); }), copy: async () => { if (B.dirty && !(await ask('Replace the deck you are building with a copy of this one?', 'Copy'))) return;
      B.fmt = f; B.deck = { ...newDeck(f), name: 'My ' + d.name, main: [...d.main], extra: [...d.extra], side: [...(d.side || [])] }; B.dirty = true; setBView('build'); renderBuilder(); toast(`${d.name} copied. Change it and Save it as your own.`); } });
  };
}
// the Deck Builder's views: building (Cards and Your deck) or Deck lists
function setBView(v) { B.view = v; $('#s-build').classList.toggle('listview', v !== 'build' && !!v); if (!MOBILE && v && v !== 'build') { renderDeckGrid(); return; } if (MOBILE && v !== 'lists' && B.mtab === 'lists') B.mtab = 'pool'; if (v === 'lists') renderLists(); }
function openBuilder() {
  if (B.sealed) { const x = SD(); if (!x) { B.sealed = null; } else { B.fmt = x.fmt; B.deck = x.deck; B.deck.pool = x.pool; B.sealed.own = sealedOwn(x); B.sealed.pool = x.pool; renderBuilder(); return; } }
  B.fmt = B.fmt || SEL.fmt; if (!B.deck || B.deck.fmt !== B.fmt) { const mine = MY().filter(d => d.fmt === B.fmt), dk = mine.find(d => 'my:' + d.id === defDeck(B.fmt)) || mine[0]; B.deck = dk ? JSON.parse(JSON.stringify(dk)) : newDeck(B.fmt); B.dirty = false; }
  renderBuilder();
}
function renderBuilder() {
  const f = B.fmt; 
  /* web (Zack, 2026-12-02): Goat / Edison and the card kinds are one continuous slider each, the kinds stretched to the grid's width */
  const KINDS = [['all', 'All'], ['mon', 'Monsters'], ['spell', 'Spells'], ['trap', 'Traps'], ['extra', f === 'goat' ? 'Fusion' : 'Extra'], ['fav', 'Favorites']];
  if (!MOBILE) $('#bBar').innerHTML = `<div class="dksearch bqs"><svg><use href="#i-search"/></svg><input class="inp" id="bQ" placeholder="Search cards" value="${esc(B.q)}"></div>${fltKey()}${srtKey()}
    <div class="sl cr fmtb" id="bFmt" ${B.sealed ? 'style="display:none"' : ''}>${['goat', 'edison'].map(x => `<button class="${x === f ? 'on' : ''}" data-f="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div>
    <div class="sl" id="bType">${KINDS.map(([k, l]) => `<button class="${B.type === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>`;
  if (!MOBILE) { let lg = $('#bLegend'); if (!lg) { lg = document.createElement('div'); lg.id = 'bLegend'; lg.className = 'bweb'; $('#s-build').appendChild(lg); } lg.innerHTML = B.sealed ? '' : tagLegend() + nbTog(); lg.onclick = e => { if (e.target.closest('[data-nbsw]')) nbSwitch(); }; }
  else $('#bBar').innerHTML = `<div class="dksearch bqs"><svg><use href="#i-search"/></svg><input class="inp" id="bQ" placeholder="Search" value="${esc(B.q)}"></div>${fltKey()}${srtKey()}
    <div class="seg" id="bType">${[['all', 'All'], ['mon', 'Monsters'], ['spell', 'Spells'], ['trap', 'Traps'], ['extra', f === 'goat' ? 'Fusion' : 'Extra'], ['fav', STAR(B.type === 'fav')]].map(([k, l]) => `<button class="gb sm ${B.type === k ? 'pri' : ''}" data-t="${k}">${l}<span class="shine"></span></button>`).join('')}</div>
    <div class="seg fmtb" id="bFmt" ${B.sealed ? 'style="display:none"' : ''}>${['goat', 'edison'].map(x => `<button class="gb sm ${x === f ? 'pri' : ''}" data-f="${x}">${x === 'goat' ? 'Goat' : 'Edison'}<span class="shine"></span></button>`).join('')}</div>`;
  $('#bFmt').onclick = async e => { const b = e.target.closest('[data-f]'); if (!b || b.dataset.f === f) return; if (B.dirty && !(await ask('Leave this deck without saving?', 'Leave'))) return; B.fmt = b.dataset.f; B.deck = null; B.flt = {}; closeFilters(); S.play('click'); openBuilder(); };
  $('#bQ').oninput = e => { B.q = e.target.value; renderPool(); };
  $('#bFilt').onclick = () => { S.play('click'); $('#fltPanel') ? closeFilters() : openFilters(); };
  if ($('#bSrt')) $('#bSrt').onclick = () => { S.play('click'); sortPick($('#bSrt'), true); };   // the card pool's own Sort, beside Filters (Zack, Dec 4)
  $('#bType').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; B.type = b.dataset.t; S.play('click'); const op = !!$('#fltPanel'); renderBuilder(); if (op) openFilters(); };
  renderPool(); renderDeckSide();
  if (MOBILE) { const t = $('#mbTabs'); t.innerHTML = `<button class="${!B.mtab || B.mtab === 'pool' ? 'on' : ''}" data-mt="pool">Cards</button><button class="${B.mtab === 'deck' ? 'on' : ''}" data-mt="deck">Your deck <b id="mbN">${B.deck.main.length}</b></button>${B.sealed ? '' : `<button class="${B.mtab === 'lists' ? 'on' : ''}" data-mt="lists">Deck lists</button>`}`;
    $('#s-build').classList.toggle('deckview', B.mtab === 'deck'); stage.style.setProperty('--bt', ($('#bBoard').offsetHeight + 10) + 'px');
    t.onclick = e => { const b = e.target.closest('[data-mt]'); if (!b) return; B.mtab = b.dataset.mt; S.play('click'); closeCardZoom(); t.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('#s-build').classList.toggle('deckview', B.mtab === 'deck'); setBView(B.mtab === 'lists' ? 'lists' : 'build'); }; }
  // phones: the No banlist switch floats at the bottom right of the Cards tab, above the tab bar (v2 mock-up phone-1)
  if (MOBILE) { let nf = $('#nbFloat'); const h = nbTog(); if (!h) { if (nf) nf.remove(); } else { if (!nf) { nf = document.createElement('div'); nf.id = 'nbFloat'; nf.className = 'nbfloat'; $('#s-build').appendChild(nf); } nf.innerHTML = h; nf.onclick = e => { if (e.target.closest('[data-nbsw]')) nbSwitch(); };
    requestAnimationFrame(() => { const sb = $('#s-build'), tb = $('#mTabs'); if (!nf.isConnected || !sb || !tb) return; const r = sb.getBoundingClientRect(), k = r.height / (sb.offsetHeight || 1) || 1; nf.style.bottom = Math.max(12, (r.bottom - tb.getBoundingClientRect().top) / k + 12) + 'px'; }); } }
  if (B.view && B.view !== 'build') setBView(B.view);
  /* the deck grid's class follows the view: Sealed's Build your deck (B.view = 'build') kept the grid on screen when My decks was the last view,
     so the player landed on My decks and couldn't build (R-1340, 2026-12-07) */
  else $('#s-build').classList.remove('listview');
}
/* card search covers names AND card text (Zack, Dec 4: "lets shift entire search across pool to name and effect monster text"; replaces the
   names-only rule of 2026-11-30). Effect monsters, Spells and Traps; Normal monster flavor text is left out. Each format's own text (Edison's
   period text first). Ranks: 0 name starts with it, 1 name has it, 2 text only (shown with an "in text" hint), -1 no match */
const TXIDX = {};
function cardTxt(f, c) { const m = TXIDX[f] || (TXIDX[f] = new Map()); let t = m.get(c.id); if (t === undefined) { t = c.k === 'normal' ? '' : String(c.ps || c.tx || '').toLowerCase(); m.set(c.id, t); } return t; }
function qRank(f, c, q) { const n = c.n.toLowerCase(); return n.startsWith(q) ? 0 : n.includes(q) ? 1 : cardTxt(f, c).includes(q) ? 2 : -1; }
let TXHIT = new Set();
function poolCards() {
  const f = B.fmt, q = B.q.trim().toLowerCase();
  let cs = FM[f].cards.filter(c => playable(f, c.id) && (B.sealed ? B.sealed.own.has(String(c.id)) : !c.cl));
  if (B.type === 'mon') cs = cs.filter(c => !['spell', 'trap'].includes(c.k) && !isExtraK(c));
  else if (B.type === 'extra') cs = cs.filter(isExtraK);
  else if (B.type === 'fav') { const fv = new Set(CFAVS()[f] || []); cs = cs.filter(c => fv.has(String(c.id))); }
  else if (B.type !== 'all') cs = cs.filter(c => c.k === B.type);
  if (fltCount()) cs = cs.filter(fltPass);
  let rk = null; TXHIT = new Set();
  if (q) { rk = new Map(); cs = cs.filter(c => { const k = qRank(f, c, q); if (k < 0) return false; rk.set(c.id, k); if (k === 2) TXHIT.add(c.id); return true; }); }
  const byQ = (a, b) => rk ? rk.get(a.id) - rk.get(b.id) : 0;   // name matches first, then text-only
  const ord = c => ['spell', 'trap'].includes(c.k) ? (c.k === 'spell' ? 2 : 3) : isExtraK(c) ? 4 : (c.k === 'normal' ? 1 : 0);
  if (BSORT !== 'kind') { const mon = c => !['spell', 'trap'].includes(c.k); return cs.sort((a, b) => byQ(a, b) || (mon(b) - mon(a)) || (mon(a) ? statN(b[BSORT]) - statN(a[BSORT]) : ord(a) - ord(b)) || a.n.localeCompare(b.n)); }   // ATK/DEF sort (Sort key)
  return cs.sort((a, b) => byQ(a, b) || ord(a) - ord(b) || a.n.localeCompare(b.n));
}

/* card list filters (Zack, 2026-12-02, from a player's ask: "monster type, element, effect/normal/flip/tuner... look at dueling book"; "small tab
   next to search bar, with all relevant filters for each card type"). A Filters key beside the search opens a panel: Attribute, Type, card
   kind, Level, ATK and DEF for monsters; the kind of Spell and Trap; and the banlist. Choices in one group widen (any of them), groups narrow
   each other. With monster filters and Spell/Trap kinds both set, the list shows both. The panel follows the kind tab (Monsters, Spells...). */
const FLT_KIND = ['Normal', 'Effect', 'Tuner', 'Flip', 'Spirit', 'Toon', 'Union', 'Gemini', 'Ritual', 'Fusion', 'Synchro'];
const FLT_ATTR = ['DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'DIVINE'];
const FLT_SP = ['Normal', 'Quick-Play', 'Continuous', 'Equip', 'Field', 'Ritual'], FLT_TR = ['Normal', 'Continuous', 'Counter'];
const FLT_LIM = [['F', 'Forbidden'], ['L', 'Limited'], ['S', 'Semi-Limited'], ['U', 'Unlimited']];
const fltG = () => (B.flt = B.flt || {});
const isMonC = c => !['spell', 'trap'].includes(c.k);
const kindHit = (c, w) => w === 'Normal' ? c.k === 'normal' || /\bNormal\b/.test(c.ab || '') : w === 'Ritual' ? c.k === 'ritual' : w === 'Fusion' ? c.k === 'fusion' : w === 'Synchro' ? c.k === 'synchro' : new RegExp('\\b' + w + '\\b').test(c.ab || '');
const num = v => { const n = parseInt(v, 10); return isNaN(n) ? null : n; };
function fltMonOn() { const F = fltG(); return ['a', 'r', 'kd', 'lv'].some(k => F[k] && F[k].length) || ['atk0', 'atk1', 'def0', 'def1'].some(k => F[k] != null && F[k] !== ''); }
function fltCount() { const F = B.flt || {}; return ['a', 'r', 'kd', 'lv', 'sp', 'tr', 'lim'].reduce((n, k) => n + (F[k] ? F[k].length : 0), 0) + ['atk0', 'atk1', 'def0', 'def1'].filter(k => F[k] != null && F[k] !== '').length; }
function fltPass(c) {
  const F = B.flt || {}, has = k => F[k] && F[k].length;
  if (has('lim') && !F.lim.includes(c.b || 'U')) return false;
  const mOn = fltMonOn(), sOn = has('sp') || has('tr');
  if (!mOn && !sOn) return true;
  if (isMonC(c)) { if (!mOn) return false;
    if (has('a') && !F.a.includes(c.a)) return false; if (has('r') && !F.r.includes(c.r)) return false;
    if (has('kd') && !F.kd.some(w => kindHit(c, w))) return false; if (has('lv') && !F.lv.includes(+c.lv)) return false;
    const at = num(c.atk), df = num(c.def), lo = (v, m) => m == null || m === '' || (v != null && v >= +m), hi = (v, m) => m == null || m === '' || (v != null && v <= +m);
    return lo(at, F.atk0) && hi(at, F.atk1) && lo(df, F.def0) && hi(df, F.def1); }
  if (!sOn) return false;
  return c.k === 'spell' ? has('sp') && F.sp.includes(c.sub) : has('tr') && F.tr.includes(c.sub);
}
function srtKey() { const on = BSORT !== 'kind'; return `<button class="fltk srtk${on ? ' on' : ''}" id="bSrt" aria-label="Sort cards" title="Sort the card list"><svg><use href="#i-sort"/></svg><span>${on ? BSORT.toUpperCase() : 'Sort'}</span></button>`; }
function fltKey() { const n = fltCount(); return `<button class="fltk${n ? ' on' : ''}" id="bFilt" aria-label="Filters"><svg><use href="#i-filter"/></svg><span>Filters</span>${n ? `<b>${n}</b>` : ''}</button>`; }
function closeFilters() { const p = $('#fltPanel'); if (p) p.remove(); }
function openFilters() {
  closeFilters(); const f = B.fmt, F = fltG(), cards = FM[f].cards.filter(c => playable(f, c.id));
  const races = [...new Set(cards.filter(isMonC).map(c => c.r).filter(Boolean))].sort();
  const kinds = FLT_KIND.filter(w => cards.some(c => isMonC(c) && kindHit(c, w)) && (B.type !== 'mon' || !['Fusion', 'Synchro'].includes(w)) && (B.type !== 'extra' || ['Fusion', 'Synchro', 'Effect', 'Normal', 'Tuner'].includes(w)));
  const lvls = [...new Set(cards.filter(isMonC).map(c => +c.lv).filter(Boolean))].sort((a, b) => a - b);
  const chips = (g, list) => `<div class="fch">${list.map(v => { const [val, lab] = Array.isArray(v) ? v : [v, v]; return `<button class="${(F[g] || []).includes(val) ? 'on' : ''}" data-g="${g}" data-v="${val}">${lab}</button>`; }).join('')}</div>`;
  const rng = (g, lab) => `<div class="frng"><span>${lab}</span><input type="number" min="0" step="100" placeholder="Min" data-n="${g}0" value="${F[g + '0'] ?? ''}"><i>to</i><input type="number" min="0" step="100" placeholder="Max" data-n="${g}1" value="${F[g + '1'] ?? ''}"></div>`;
  const sec = (t, body) => `<section><h4>${t}</h4>${body}</section>`;
  const t = B.type, mon = t === 'all' || t === 'mon' || t === 'extra', sp = t === 'all' || t === 'spell', tr = t === 'all' || t === 'trap';
  const p = document.createElement('div'); p.id = 'fltPanel'; p.className = 'fltp';
  const draw = () => { p.innerHTML = `<div class="fhd"><b>Filters</b><button class="fclr" data-a="clear">Clear all</button><button class="fltx" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="fbody">
    ${mon ? sec('Attribute', chips('a', FLT_ATTR.filter(a => cards.some(c => c.a === a)))) + sec('Type', chips('r', races)) + sec('Card kind', chips('kd', kinds)) + sec('Level', chips('lv', lvls.map(String).map(Number))) + sec('ATK and DEF', rng('atk', 'ATK') + rng('def', 'DEF')) : ''}
    ${sp ? sec('Spell kind', chips('sp', FLT_SP)) : ''}${tr ? sec('Trap kind', chips('tr', FLT_TR)) : ''}${B.sealed ? '' : sec('Banlist', chips('lim', FLT_LIM))}</div>
    <div class="fft"><button class="fgo" data-a="close">Show ${poolCards().length} cards</button></div>`; };
  const apply = () => { renderPool(); const k = $('#bFilt'); if (k) k.outerHTML = fltKey(); $('#bFilt').onclick = () => { S.play('click'); $('#fltPanel') ? closeFilters() : openFilters(); }; const g = p.querySelector('.fgo'); if (g) g.textContent = `Show ${poolCards().length} cards`; };
  draw();
  p.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a) { if (a.dataset.a === 'clear') { B.flt = {}; for (const k in F) delete F[k]; draw(); apply(); } else closeFilters(); S.play('click'); return; }
    const c = e.target.closest('[data-g]'); if (!c) return; const g = c.dataset.g, v = g === 'lv' ? +c.dataset.v : c.dataset.v; F[g] = F[g] || [];
    const i = F[g].indexOf(v); if (i >= 0) F[g].splice(i, 1); else F[g].push(v); c.classList.toggle('on', i < 0); S.play('click'); apply(); });
  p.addEventListener('input', e => { const n = e.target.dataset.n; if (!n) return; F[n] = e.target.value; apply(); });
  (MOBILE ? stage : $('#s-build')).appendChild(p); if (MOBILE && typeof phoneSheet === 'function') phoneSheet(p, closeFilters);
}
document.addEventListener('mousedown', e => { const p = $('#fltPanel'); if (!p || MOBILE) return; if (e.target.closest && e.target.closest('#fltPanel, #bFilt')) return; closeFilters(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#fltPanel')) { closeFilters(); e.stopPropagation(); } }, true);
// a card's copy cap: the banlist, and in sealed the copies you pulled
function cardCap(r) { return B.sealed ? Math.min(limitIn(B.sealed.pool, r), B.sealed.own.get(String(r.id)) || 0) : limitIn(B.deck && (B.deck.pool || B.deck.draft), r); }
function inDeck(id) { return [...B.deck.main, ...B.deck.extra, ...(B.deck.side || [])].filter(x => String(x) === String(id)).length; }
const inSide = id => (B.deck.side || []).filter(x => String(x) === String(id)).length;
// phones: a tap that only stops a moving list (or lands right as it stops) isn't a pick (Zack, 2026-11-29: "when scrolling,
// sometimes it catches a card like you clicked the screen")
let scrolledAt = 0, touchStopped = false;
// any scrolling list counts (scroll events don't bubble, so listen in the capture phase): deck lists, pile views, quick edit, siding
// (Zack, 2026-12-01: "when scrolling on deck lists it selects a card, card should only be selected on click, not scroll")
document.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { capture: true, passive: true });
const tapAfterScroll = () => TOUCH && (touchStopped || performance.now() - scrolledAt < 250);
// the card pool comes in pages (Zack, 2026-11-29: "makes more sense... to do pages, rather than loading so many cards on one
// screen... most players will search for a card they want or filter"); a new search, filter, format or sealed pool starts on page 1
const POOL_PAGE = () => 40;   // full rows: 4 across on phones, 5 on the web (Zack, 2026-12-02: "only 5 cards per row in the card selector")

/* banlist and copy tags (Zack, 2026-12-02: "real icons" and "some kind of legend"; picked B's icons in A's circles, play/mockups/limit-tags/):
   Forbidden a ban sign on red, Limited a lock and 1 on orange, Semi-Limited a lock and 2 on blue; the copies in your deck a stack icon and
   the count on brand orange. A legend line under the card list explains them. */
const IC_BAN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>', IC_LOCK = '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>', IC_STACK = '<svg viewBox="0 0 24 24"><path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>';
const LIMNAME = { F: 'Forbidden', L: 'Limited: 1 copy', S: 'Semi-Limited: 2 copies' };
const limTag = b => `<span class="lim ${b}" title="${LIMNAME[b] || ''}">${b === 'F' ? IC_BAN : IC_LOCK + `<b>${b === 'L' ? 1 : 2}</b>`}</span>`;
const inTag = k => `<span class="in" title="${k} in your deck">${IC_STACK}<b>${k}</b></span>`;
// No banlist decks in the Deck Builder (Zack approved game-design's v2 mock-up, Dec 7; play/mockups/nb-decks/): the app's own switch at the bottom
// of the card pool turns a deck's banlist off (pool '<fmt>~nb'); Forbidden cards then wear a gold NB mark, and Limited/Semi-Limited marks go (3 of any card)
const bNB = () => !B.sealed && !!B.deck && isNB(B.deck.pool);
const nbCan = () => !B.sealed && !!B.deck && !B.deck.draft && (!B.deck.pool || isNB(B.deck.pool));
const NBTAG = '<span class="lim N" title="No banlist only"><b>NB</b></span>';
const poolTag = c => !c.b ? '' : bNB() ? (c.b === 'F' ? NBTAG : '') : limTag(c.b);
/* Build for (Zack, 2026-12-07: "build the mockup", option A in play/mockups/nb-copy/): a Build for switch in Your deck,
   web in Your deck at a glance, phones at the top of the Your deck tab. Turning a saved deck to No banlist asks: copy or switch. */
// the No banlist toggle at the bottom right of the card pool (Zack, 2026-12-07: "it should be in the bottom right of pool"), kept beside Build for
const nbTog = () => nbCan() ? `<div class="rpsw nbtog"><span>No banlist</span><button class="sw" role="switch" aria-checked="${bNB()}" aria-label="No banlist" data-nbsw><i></i></button></div>` : '';
const NBX = '<svg viewBox="0 0 24 24" class="nbx"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const nbMode = () => { if (!nbCan()) return ''; const nb = bNB(), fn = B.fmt === 'goat' ? 'Goat' : 'Edison';
  return MOBILE ? `<div class="nbmode m"><span class="nbl">Build for</span><div class="nbk"><button class="gb sm ${nb ? '' : 'pri'}" data-nbm="std">${fn}<span class="shine"></span></button><button class="gb sm ${nb ? 'pri' : ''}" data-nbm="nb">${NBX}No banlist<span class="shine"></span></button></div></div>`
    : `<div class="nbmode w"><span class="nbl">Build for</span><div class="sl cr"><button class="${nb ? '' : 'on'}" data-nbm="std">${fn}</button><button class="${nb ? 'on' : ''}" data-nbm="nb">${NBX}No banlist</button></div></div>`; };
document.addEventListener('click', e => { const b = e.target.closest('#s-build [data-nbm]'); if (b && (b.dataset.nbm === 'nb') !== bNB()) nbSwitch(); });
function ask3(q, more, a, b, c) {   // three answers: c (orange), b, a (Cancel); resolves 'c', 'b' or null
  return new Promise(res => { S.play('open'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd ask3'; p.style.zIndex = 70;
    p.innerHTML = `<h3 class="askq">${esc(q)}</h3><p class="askm">${esc(more)}</p><div class="btns"><button class="gb" data-n>${esc(a)}<span class="shine"></span></button><button class="gb" data-s>${esc(b)}<span class="shine"></span></button><button class="gb pri" data-y>${esc(c)}<span class="shine"></span></button></div>`;
    stage.append(v, p); const done = r => { v.remove(); p.remove(); res(r); };
    v.onclick = () => done(null); p.onclick = e => { if (e.target.closest('[data-y]')) { S.play('confirm'); done('c'); } else if (e.target.closest('[data-s]')) { S.play('confirm'); done('b'); } else if (e.target.closest('[data-n]')) { S.play('back'); done(null); } }; });
}
async function nbSwitch() { const d = B.deck, f = B.fmt; if (!nbCan()) return; S.play('click');
  if (isNB(d.pool)) {
    const names = [...new Set([...d.main, ...(d.extra || []), ...(d.side || [])].map(id => rec(f, id)).filter(r => r && r.b === 'F').map(r => r.n))];
    if (names.length) { const n = names.length, list = n > 3 ? `${names.slice(0, 3).join(', ')} and ${n - 3} more` : n > 1 ? `${names.slice(0, -1).join(', ')} and ${names[n - 1]}` : names[0];
      if (!(await ask(`Turn off No banlist? ${n} card${n > 1 ? 's' : ''} in this deck ${n > 1 ? 'are' : 'is'} Forbidden in ${f === 'goat' ? 'Goat' : 'Edison'}: ${list}. They stay marked NB until you take them out.`, 'Turn it off', 'Keep it on'))) return; }
    delete d.pool;
  } else {
    const fn = f === 'goat' ? 'Goat' : 'Edison', saved = MY().some(x => x.id === d.id), any = d.main.length + (d.extra || []).length + (d.side || []).length;
    if (saved && any) { const r = await ask3(`Build ${d.name} for No banlist?`, `No banlist decks play only in No Banlist mode. Make a copy to keep this ${fn} deck as it is, or switch this deck over.`, 'Cancel', 'Switch this deck', 'Make a No banlist copy');
      if (!r) return;
      if (r === 'c') { B.deck = { ...newDeck(f), name: (d.name + ' (No banlist)').slice(0, 40), main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])], pool: f + '~nb' }; B.dirty = true; renderBuilder(); toast('No banlist copy made. Save it to keep it.'); return; } }
    d.pool = f + '~nb'; }
  B.dirty = true; renderBuilder(); }
const tagLegend = () => bNB() ? `<div class="tlg">${NBTAG}<span>No banlist only</span>${inTag(1).replace('<b>1</b>', '')}<span>In deck</span></div>` : `<div class="tlg">${limTag('F')}<span>Forbidden</span>${limTag('L')}<span>Limited</span>${limTag('S')}<span>Semi-Limited</span>${inTag(1).replace('<b>1</b>', '')}<span>In deck</span></div>`;
function renderPool() {
  const all = poolCards(), per = POOL_PAGE(), pages = Math.max(1, Math.ceil(all.length / per)), key = [B.fmt, B.q, B.type, !!B.sealed, JSON.stringify(B.flt || {})].join('|');
  const fresh = B.pgKey !== key; if (fresh) { B.pgKey = key; B.pg = 0; } B.pg = Math.min(B.pg || 0, pages - 1);
  const cs = all.slice(B.pg * per, B.pg * per + per);
  const pager = pages > 1 ? `<div class="ppager"><button class="gb sm" data-pg="-1" ${B.pg ? '' : 'disabled'} aria-label="Previous page"><svg><use href="#i-tl"/></svg><span class="shine"></span></button><span><b>${B.pg + 1}</b> / ${pages}<i>${all.length} cards</i></span><button class="gb sm" data-pg="1" ${B.pg < pages - 1 ? '' : 'disabled'} aria-label="Next page"><svg><use href="#i-tr"/></svg><span class="shine"></span></button></div>` : '';
  const cfv = new Set(CFAVS()[B.fmt] || []);
  $('#bPool').innerHTML = (!cs.length && B.type === 'fav' ? `<div class="cfempty">${B.q.trim() || fltCount() ? 'No favorite card matches.' : `No favorite cards yet. ${MOBILE ? 'Open a card and tap its star' : 'Hover a card and click its star'} to keep it here.`}</div>` : '') + cs.map(c => { const k = inDeck(c.id), lim = cardCap(c), fv = cfv.has(String(c.id));
    return `<div class="pc ${k >= lim ? 'max' : ''}" data-id="${c.id}" draggable="true"><img class="card" loading="lazy" decoding="async" alt="" draggable="false" src="${artUrl(c.id)}">${TXHIT.has(c.id) ? '<span class="intx">in text</span>' : ''}${poolTag(c)}${B.sealed ? `<span class="in own">${k}/${Math.min(B.sealed.own.get(String(c.id)), limitIn(B.sealed.pool, c))}</span>` : k ? inTag(k) : ''}${B.sealed ? '' : `<button class="pcfav${fv ? ' on' : ''}" data-cf aria-label="${fv ? 'Remove from favorite cards' : 'Add to favorite cards'}" title="${fv ? 'Remove from favorite cards' : 'Favorite card'}">${STAR(fv)}</button>`}</div>`; }).join('') + pager + (MOBILE && !B.sealed && cs.length ? tagLegend().replace('class="tlg"', 'class="tlg plg"') : '') || '<div class="mute" style="grid-column:1/-1;font-size:20px">No cards match.</div>';
  const pool = $('#bPool');
  if (fresh) pool.scrollTop = 0;
  pool.onclick = e => { const cf = e.target.closest('[data-cf]'); if (cf) { e.stopPropagation(); const id = cf.closest('[data-id]').dataset.id, on = toggleCFav(B.fmt, id); S.play('click'); if (B.type === 'fav') renderPool(); else { cf.classList.toggle('on', on); cf.innerHTML = STAR(on); cf.title = on ? 'Remove from favorite cards' : 'Favorite card'; } return; }
    const pb = e.target.closest('[data-pg]'); if (pb) { if (pb.disabled) return; B.pg += +pb.dataset.pg; S.play('click'); renderPool(); pool.scrollTop = 0; return; } if (tapAfterScroll()) return; const t = e.target.closest('[data-id]'); if (t) { if (MOBILE || TOUCH) cardZoom(t.dataset.id, 'add'); else addCard(t.dataset.id); } };   // tablets tap to read like phones (2026-12-02)   // computers: left click adds to the Main Deck, or the Fusion/Extra Deck for those cards (Zack, 2026-12-02)
  pool.oncontextmenu = e => { e.preventDefault(); const t = e.target.closest('[data-id]'); if (!t) return; if (MOBILE) addCard(t.dataset.id, !B.sealed && B.lowTab === 'side' ? 'side' : undefined); else if (!B.sealed) addCard(t.dataset.id, 'side'); };   // computers: right click adds to the Side Deck (Zack, 2026-12-02)
}
function builderPeek(e) {
  const t = e.target.closest('[data-id]'); const pk = $('#bPeek'); if (!t) return; const r = rec(B.fmt, t.dataset.id); if (!r) return;
  pk.classList.remove('hidden'); pk.innerHTML = `<div class="card" style="background-image:url(${artUrl(t.dataset.id)})"></div><h4>${esc(r.n)}</h4><div class="meta">${esc(cardMeta(r, 1))}</div>${statRow(r)}<p>${esc(cardText(B.fmt, r))}</p>`;
  const sr = stage.getBoundingClientRect(), x = (e.clientX - sr.left) / scale; Object.assign(pk.style, x > 960 ? { left: '60px', right: '', top: '250px' } : { left: '', right: '60px', top: '250px' });
}
// the Deck Builder's undo (web): a snapshot of the deck before each add or remove; a move (remove + add) is one step.
// The history belongs to the deck object, so opening, copying or starting another deck starts it fresh.
function histPush() { if (!B.deck) return; if (B.histFor !== B.deck) { B.histFor = B.deck; B.hist = []; } const now = performance.now(); if (now - (B.histT || 0) < 40) return; B.histT = now;
  B.hist.push(deckSnap()); if (B.hist.length > 200) B.hist.shift(); B.redo = []; }
const canUndo = () => B.histFor === B.deck && B.hist && B.hist.length > 0;
const deckSnap = () => JSON.stringify({ main: B.deck.main, extra: B.deck.extra, side: B.deck.side || [] });
const canRedo = () => B.redoFor === B.deck && B.redo && B.redo.length > 0;
function deckRedo() { if (!canRedo()) return; B.hist.push(deckSnap()); const x = JSON.parse(B.redo.pop()); B.deck.main = x.main; B.deck.extra = x.extra; B.deck.side = x.side; B.dirty = true; B.histT = 0; S.play('set', { gap: 30 }); renderPool(); renderDeckSide(); }
function deckUndo() { if (!canUndo()) return; if (B.redoFor !== B.deck) { B.redoFor = B.deck; B.redo = []; } B.redo.push(deckSnap()); const x = JSON.parse(B.hist.pop()); B.deck.main = x.main; B.deck.extra = x.extra; B.deck.side = x.side; B.dirty = true; B.histT = 0; S.play('set', { gap: 30 }); renderPool(); renderDeckSide(); }
addEventListener('keydown', e => { if (MOBILE || cur !== 'build' || (B.view && B.view !== 'build') || !(e.metaKey || e.ctrlKey)) return; const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return; if (e.target.closest && e.target.closest('input, textarea')) return; e.preventDefault(); if (k === 'y' || e.shiftKey) deckRedo(); else deckUndo(); });
function addCard(id, to) {
  histPush();
  const r = rec(B.fmt, id); if (!r) return; const lim = cardCap(r);
  if (inDeck(id) >= lim) { S.play('error'); toast(B.sealed && lim < limitIn(B.sealed.pool, r) ? `You pulled ${lim === 1 ? 'one copy' : lim + ' copies'} of ${r.n}.` : lim === 0 ? `${r.n} is Forbidden.` : `${r.n}: ${lim === 3 ? 'three copies at most' : `at most ${lim} under the banlist`}.`); return; }
  if (to === 'side') { const sd = B.deck.side || (B.deck.side = []); if (sd.length >= 15) { S.play('error'); toast('The Side Deck holds at most 15 cards.'); return; } sd.push(String(id)); B.dirty = true; B.lowTab = 'side'; S.play('place', { gap: 30 }); renderPool(); renderDeckSide(); return; }
  const into = isExtraK(r) ? B.deck.extra : B.deck.main;
  if (into === B.deck.main && into.length >= 60) { S.play('error'); toast('The Main Deck holds at most 60 cards.'); return; }
  if (into === B.deck.extra && into.length >= 15) { S.play('error'); toast(`The ${B.fmt === 'goat' ? 'Fusion' : 'Extra'} Deck holds at most 15 cards.`); return; }
  into.push(String(id)); B.dirty = true; S.play('place', { gap: 30 }); renderPool(); renderDeckSide();
}
/* computers (game-design's click spec, 2026-12-02): right-click on a card in your deck moves that copy to its other place. A Main card
   goes to the Side Deck and back; a Fusion/Extra card goes to the Side Deck and back, never to Main. One undo step. */
function moveSide(id, fromSide) {
  const r = rec(B.fmt, id); if (!r) return; const sd = B.deck.side || (B.deck.side = []), home = isExtraK(r) ? B.deck.extra : B.deck.main;
  const xn = B.fmt === 'goat' ? 'Fusion' : 'Extra';
  if (!fromSide && sd.length >= 15) { S.play('error'); toast('The Side Deck holds at most 15 cards.'); return; }
  if (fromSide && home === B.deck.main && home.length >= 60) { S.play('error'); toast('The Main Deck holds at most 60 cards.'); return; }
  if (fromSide && home === B.deck.extra && home.length >= 15) { S.play('error'); toast(`The ${xn} Deck holds at most 15 cards.`); return; }
  const src = fromSide ? sd : home, i = src.lastIndexOf(String(id)); if (i < 0) return;
  histPush(); src.splice(i, 1); (fromSide ? home : sd).push(String(id)); B.dirty = true; if (!fromSide) B.lowTab = 'side';
  S.play('place', { gap: 30 }); renderPool(); renderDeckSide();
}
function removeCard(id, from) {
  histPush();
  for (const arr of from === 'side' ? [B.deck.side || []] : from === 'main' ? [B.deck.main, B.deck.extra] : [B.deck.main, B.deck.extra, B.deck.side || []]) { const i = arr.lastIndexOf(String(id)); if (i >= 0) { arr.splice(i, 1); B.dirty = true; S.play('set', { gap: 30 }); renderPool(); renderDeckSide(); return; } }
}
// card width so n cards fit a W x H box (every copy shown, so the whole deck is on screen)
function fitCards(n, W, H, gap = 5, ratio = 614 / 421) {
  let best = { w: 0, cols: 1 }; for (let cols = 1; cols <= Math.max(1, n); cols++) { const w = (W - gap * (cols - 1)) / cols, rows = Math.ceil(n / cols); if (rows * (w * ratio) + gap * (rows - 1) <= H && w > best.w) best = { w, cols }; }
  if (!best.w) { const cols = Math.max(1, n); best = { w: (W - gap * (cols - 1)) / cols, cols }; } return best;
}
const typeOrder = (f, id) => { const r = rec(f, id); return !r ? 9 : isExtraK(r) ? 4 : r.k === 'spell' ? 2 : r.k === 'trap' ? 3 : 0; };
/* Extra Deck lists group by card type: Synchros, then Fusions (Zack, Dec 6: "fusions should be after synchros"), each by Level (highest first, like the Deck Builder's sort) then name
   (Zack started a Discord #suggestions ask, Dec 6: a Fusion sat among the Synchros) */
const exKind = r => r.k === 'synchro' ? 0 : r.k === 'fusion' ? 1 : 2;
const exCmp = (f, a, b) => { const A = rec(f, a) || {}, B2 = rec(f, b) || {}; return exKind(A) - exKind(B2) || (+B2.lv || 0) - (+A.lv || 0); };
const sortDeck = (f, ids) => [...ids].sort((a, b) => typeOrder(f, a) - typeOrder(f, b) || (typeOrder(f, a) === 4 ? exCmp(f, a, b) : 0) || ((rec(f, a) || {}).n || '').localeCompare((rec(f, b) || {}).n || ''));
function renderDeckSide() {
  const f = B.fmt, d = B.deck, probs = deckProblems(f, d); if ($('#mbN')) $('#mbN').textContent = d.main.length;
  const nMon = d.main.filter(id => typeOrder(f, id) === 0).length, nSp = d.main.filter(id => typeOrder(f, id) === 2).length, nTr = d.main.filter(id => typeOrder(f, id) === 3).length;
  const okMain = d.main.length >= 40 && d.main.length <= 60;
  // the bottom bar's live count: Main and Extra/Fusion against their limits, and whether the deck is ready to duel
  const xn = f === 'goat' ? 'Fusion' : 'Extra';
  $('#bStat').innerHTML = `<span class="${okMain ? 'ok' : 'bad'}">Main ${d.main.length}<i> / 40–60</i></span><span class="${d.extra.length > 15 ? 'bad' : ''}">${xn} ${d.extra.length}<i> / 15</i></span><span class="${(d.side || []).length > 15 ? 'bad' : ''}">Side ${(d.side || []).length}<i> / 15</i></span><span class="${probs.length ? 'bad' : 'ok'}">${probs.length ? 'Not ready' : 'Ready to duel'}</span>`;
  $('#bBoard').innerHTML = `<div class="cell name" style="flex:1"><div class="k">Deck · ${f === 'goat' ? 'Goat' : 'Edison'}</div><input id="bName" value="${esc(d.name)}" maxlength="40"></div>
    <div class="cell"><div class="k">Main</div><div class="v ${okMain ? 'ok' : 'bad'}">${d.main.length}</div></div>
    <div class="cell"><div class="k">${f === 'goat' ? 'Fusion' : 'Extra'}</div><div class="v ${d.extra.length > 15 ? 'bad' : ''}">${d.extra.length}</div></div>
    <div class="cell"><div class="k">Mon</div><div class="v">${nMon}</div></div><div class="cell"><div class="k">Spell</div><div class="v">${nSp}</div></div><div class="cell"><div class="k">Trap</div><div class="v">${nTr}</div></div>
    ${B.sealed ? `<div class="act"><button class="gb sm" id="sAuto">Auto build<span class="shine"></span></button><button class="gb sm" id="sClear">Clear<span class="shine"></span></button><button class="gb sm" id="sPacks">Your pulls<span class="shine"></span></button><button class="gb sm" id="sRestart">Start over<span class="shine"></span></button><button class="gb sm pri" id="sDuel"><svg><use href="#i-swords"/></svg>${MOBILE ? 'Duel' : 'Save and duel'}<span class="shine"></span></button></div>` : `<div class="act"><div class="seg bview" id="bView"><button class="gb sm ${B.view !== 'lists' ? 'pri' : ''}" data-bv="build"><svg><use href="#i-cards"/></svg>Deck Builder<span class="shine"></span></button><button class="gb sm ${B.view === 'lists' ? 'pri' : ''}" data-bv="lists"><svg><use href="#i-list"/></svg>Deck lists<span class="shine"></span></button></div>${MOBILE ? `<div class="mtb"><button class="mk ic" id="bUndo" aria-label="Undo" ${canUndo() ? '' : 'disabled'}><svg><use href="#i-undo"/></svg></button><button class="mk ic" id="bRedo" aria-label="Redo" ${canRedo() ? '' : 'disabled'}><svg><use href="#i-redo2"/></svg></button><button class="mk" id="bTools"><svg><use href="#i-chart"/></svg>Tools<svg class="chev"><use href="#i-chev"/></svg></button><button class="mk" id="bMenu"><svg><use href="#i-list"/></svg>Deck<svg class="chev"><use href="#i-chev"/></svg></button></div><span hidden><button id="bFav"></button><button id="bMine"></button><button id="bCopy"></button><button id="bNew"></button><button id="bDel"></button></span>` : `<button class="gb sm" id="bFav">${STAR(true)}Favorites<span class="shine"></span></button><button class="gb sm" id="bMine">My decks<span class="shine"></span></button><button class="gb sm" id="bCopy">Start from a deck<span class="shine"></span></button><button class="gb sm" id="bNew">New<span class="shine"></span></button><button class="gb sm" id="bDel">Delete<span class="shine"></span></button>`}</div>`}
    <button class="savebtn" id="bSave">${B.dirty ? 'Save' : 'Saved'}</button>`;
  // the roster (right half): every card of the Main Deck and the Extra (Fusion) Deck, sized to fit without scrolling
  const main = sortDeck(f, d.main), extra = sortDeck(f, d.extra), RW = 912, xl = f === 'goat' ? 'Fusion' : 'Extra';
  const eH = extra.length > 8 ? 250 : 190, mH = 874 - 28 - 70 - eH - 40;
  const fm = fitCards(Math.max(1, main.length), RW, mH), w = Math.min(fm.w, 120);
  const fe = fitCards(Math.max(1, extra.length), RW, eH - 30), we = Math.min(fe.w, w, 100);
  const tile = id => `<div class="x" data-id="${id}" draggable="true"><img alt="" draggable="false" src="${artUrl(id)}"></div>`;
  const statLine = probs.length ? `<span style="color:#ff8a7a">${esc(probs[0])}</span>` : `<span style="color:#8dff9e">Legal under ${bNB() ? 'No banlist' : `the ${f === 'goat' ? 'Goat' : 'Edison'} banlist`} · ready to duel</span>`;
  // the how-to window (Zack, 2026-11-24: "a distinct window with an 'ok' and 'do not show me this again'"): shown over an empty deck until OK
  // (this visit) or "Don't show this again" (lrplay:howto); the ? beside Your deck opens it again
  const showHow = B.howto !== false && localStorage.getItem('lrplay:howto') !== 'off' || B.howto === true;
  /* rows of 10 (a player's request, 2026-12-01, Zack OK'd the mock-up): the Main Deck 10 to a row with the running count at the left,
     then the Extra (Fusion) Deck and the Side Deck as two tabs, each in rows of 10 with its 15 slots outlined */
  const side = sortDeck(f, d.side || []), low = B.lowTab === 'side' ? 'side' : 'extra';
  const tile10 = (id, z) => `<div class="x" data-id="${id}"${z ? ` data-s="${z}"` : ''} draggable="true"><img alt="" draggable="false" src="${artUrl(id)}"></div>`;
  const rows10 = (ids, z, slots) => { const n = Math.max(ids.length, slots || 0), rows = Math.max(1, Math.ceil(n / 10)); let h = '';
    for (let r = 0; r < rows; r++) { h += `<span class="rn">${Math.min((r + 1) * 10, Math.max(n, 10))}</span>`; for (let i = r * 10; i < r * 10 + 10; i++) h += i < ids.length ? tile10(ids[i], z) : i < n ? '<div class="x slot"></div>' : '<div class="x gap"></div>'; }
    return `<div class="r10">${h}</div>`; };
  if (!MOBILE) renderDeckWeb(f, d, probs, main, extra, side, low, rows10, nMon, nSp, nTr);
  else $('#bDeck').innerHTML = `${nbMode()}<div class="rhead"><div class="lbl">Your deck</div><button class="hq" id="htQ" title="How the Deck Builder works">?</button><div class="stat">${statLine}</div></div>
    <div class="dsec"><span class="dsl">Main Deck · ${main.length}</span><i>40 to 60</i></div>
    ${main.length ? rows10(main) : `<div class="dropme"><b>Drag cards here</b><span>or ${TAP()} a card on the left to read it and add it</span></div>`}
    ${showHow && (!main.length || B.howto === true) ? howTo(f, xl) : ''}
    <div class="ltabs"><button data-lt="extra" class="${low === 'extra' ? 'on' : ''}">${xl} Deck · ${extra.length}</button><button data-lt="side" class="${low === 'side' ? 'on' : ''}">Side Deck · ${side.length}</button><span>Up to 15 each</span></div>
    <div class="lowz ${low === 'side' ? 'sidez' : ''}">${low === 'side' ? (side.length ? rows10(side, 'side', 15) : `<div class="dropme sm"><b>No Side Deck yet</b><span>${TAP()} a card and choose Add to Side Deck${TOUCH ? '' : ', or drag it here'}</span></div>`) : rows10(extra, '', 15)}</div>`;
  if ($('#htQ')) $('#htQ').onclick = () => { B.howto = true; S.play('click'); renderDeckSide(); };
  if ($('#htOk')) $('#htOk').onclick = () => { if ($('#htOff').checked) localStorage.setItem('lrplay:howto', 'off'); B.howto = false; S.play('click'); renderDeckSide(); };
  $('#bName').oninput = e => { d.name = e.target.value; B.dirty = true; $('#bSave').textContent = 'Save'; const st = $('#bSt'); if (st) { st.className = 'bst un'; st.textContent = 'Unsaved changes'; } };
  // phones: a long deck name shrinks to fit the title instead of being cut off (a long name showed as "MY GOAT CONTRO", 2026-12-02)
  if (MOBILE) { const nm = $('#bName'), fit = () => { nm.style.removeProperty('font-size'); let fs = parseFloat(getComputedStyle(nm).fontSize); while (nm.scrollWidth > nm.clientWidth + 1 && fs > 15) { fs -= 1; nm.style.setProperty('font-size', fs + 'px', 'important'); } }; requestAnimationFrame(fit); nm.addEventListener('input', fit); }
  if ($('#bRen')) $('#bRen').onclick = () => { const n = $('#bName'); n.focus(); n.select(); };
  if ($('#bPic')) $('#bPic').onclick = () => deckPicture();
  if ($('#bDesc')) $('#bDesc').onclick = builderDesc;
  if ($('#bRedo')) $('#bRedo').onclick = deckRedo;
  if (MOBILE && $('#bUndo')) $('#bUndo').onclick = deckUndo;
  if ($('#bTools')) $('#bTools').onclick = () => phoneMenu('Tools', [['sort', 'sort', 'Sort', BSORTS[BSORT][1]], ['hand', 'hand', 'Test hand', 'Draw 5 random cards from your Main Deck'], ['stats', 'chart', 'Stats', 'What your deck is made of, and opening odds']], a => ({ sort: () => sortPick(null), hand: testHand, stats: deckStats })[a]());
  if ($('#bMenu')) $('#bMenu').onclick = e => { e.stopPropagation(); $('#dkMenu') ? closeDkMenu() : openDkMenu(); };
  $$('#bDeck [data-tool]').forEach(b => b.onclick = () => { S.play('click'); ({ sort: () => sortPick(b), hand: testHand, stats: deckStats })[b.dataset.tool](); });
  if (B.sealed) sealedBar(); else {
  $('#bSave').onclick = saveDeck; $('#bNew').onclick = async () => { if (B.dirty && !(await ask('Start a new deck without saving this one?', 'New deck'))) return; B.deck = newDeck(f); B.dirty = false; S.play('click'); renderBuilder(); };
  $('#bDel').onclick = async () => { const all = MY(); if (!all.some(x => x.id === d.id)) { B.deck = newDeck(f); B.dirty = false; renderBuilder(); return; } if (!(await ask(`Delete "${d.name}"? This can't be undone.`, 'Delete'))) return; saveMY(all.filter(x => x.id !== d.id)); B.deck = null; S.play('destroy'); openBuilder(); };
  $('#bMine').onclick = () => myDecksDialog(f);
  if (!MOBILE) { $('#bMine').onclick = null; }
  // Favorites in the builder: your own favorites open to edit, a favorite prebuilt deck starts a copy, like Start from a deck
  $('#bFav').onclick = () => pickDialog('Favorites', allDecks(f).filter(d => isFav(f, d.key)), async x => {
    if (x.custom) { const d = MY().find(y => 'my:' + y.id === x.key); if (!d) return; if (B.dirty && B.deck && B.deck.id !== d.id && !(await ask('Open this deck without saving the one you are building?', 'Open'))) return; B.deck = JSON.parse(JSON.stringify(d)); B.dirty = false; renderBuilder(); return; }
    B.deck = { ...newDeck(f), name: 'My ' + x.name, main: [...x.main], extra: [...x.extra], side: [...(x.side || [])] }; B.dirty = true; renderBuilder(); }, 'No favorites yet. Star a deck when you pick one to duel, or in Start from a deck.');
  if (!MOBILE) { $('#bFav').onclick = null; }
  // the Deck Builder and Deck lists are two tabs (Zack, 2026-11-25: "the deck builder should have its own tab")
  $('#bView').onclick = e => { const b = e.target.closest('[data-bv]'); if (!b || b.dataset.bv === (B.view || 'build') || (MOBILE && (b.dataset.bv === 'lists') === (B.view === 'lists'))) return; S.play('click'); setBView(b.dataset.bv); $$('#bView [data-bv]').forEach(x => x.classList.toggle(MOBILE ? 'pri' : 'on', x === b)); };
  // Start from a deck: your own builds first, then the prebuilt decks (a player's request, 2026-12-01: "selecting one of your own builds to make
  // different variations"); either way it starts an unsaved copy, so the original is never changed
  $('#bCopy').onclick = () => startFromPicker(f);
  }
  const dk = $('#bDeck'); dk.onclick = e => { const lt = e.target.closest('[data-lt]'); if (lt) { if (B.lowTab !== lt.dataset.lt) { B.lowTab = lt.dataset.lt; S.play('click'); renderDeckSide(); } return; }
    if (tapAfterScroll()) return; const t = e.target.closest('[data-id]'); if (t) { if (MOBILE || TOUCH) cardZoom(t.dataset.id, 'remove', t.dataset.s); else removeCard(t.dataset.id, t.dataset.s === 'side' ? 'side' : 'main'); } };
  dk.oncontextmenu = e => { e.preventDefault(); const t = e.target.closest('[data-id]'); if (!t) return; if (MOBILE) addCard(t.dataset.id); else if (!TOUCH && !B.sealed) moveSide(t.dataset.id, t.dataset.s === 'side'); };
}

/* the web Deck Builder (Zack, 2026-12-02: mock-up C, round 4, borders C; play/mockups/builder-web/): three panels, card pool on the left
   (5 a row), your deck in the middle with its own header (name, ready, start from / new / delete, Save), the card pane on the right.
   No dashed or striped edges, sliders instead of separate buttons, the phone's orange on primary keys. Phones keep renderDeckSide's own markup. */
/* the click legend (game-design's spec D, 2026-12-02): a mouse with the pressed button lit, then what it does */
const lgMouse = side => `<svg class="lgm" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="6"/><path d="M12 2.5v7.5"/><path class="on" d="${side === 'L' ? 'M12 2.5a6 6 0 0 0-6 6v1.5h6z' : 'M12 2.5a6 6 0 0 1 6 6v1.5h-6z'}"/></svg>`;
const lgItem = (side, k, t) => `<span class="lgi">${lgMouse(side)}${k ? `<b>${k}</b>` : ''}<span>${t}</span></span>`;
function poolLegend() {
  if (MOBILE || TOUCH) return; let el = $('#bLgnd'); if (!el) { el = document.createElement('div'); el.id = 'bLgnd'; $('#s-build').appendChild(el); }
  el.innerHTML = lgItem('L', 'Click', 'Add to Main') + (B.sealed ? '' : lgItem('R', 'Right-click', 'Add to Side'));
}
function renderDeckWeb(f, d, probs, main, extra, side, low, rows10, nMon, nSp, nTr) {
  poolLegend();
  const xl = f === 'goat' ? 'Fusion' : 'Extra', fn = f === 'goat' ? 'Goat' : 'Edison';
  $('#bBoard').innerHTML = `<div class="btitle">${B.sealed ? 'Sealed deck' : 'Deck Builder'}</div>${B.sealed ? '' : `<div class="sl wtabs" id="bView">
    <button data-bv="build" class="${!B.view || B.view === 'build' ? 'on' : ''}"><svg><use href="#i-wrench"/></svg>Build</button><button data-bv="lists" class="${B.view === 'lists' ? 'on' : ''}"><svg><use href="#i-list"/></svg>Deck lists</button>
    <button id="bMine" data-bv="mine" class="${B.view === 'mine' ? 'on' : ''}"><svg><use href="#i-cards"/></svg>My decks</button><button id="bFav" data-bv="favs" class="${B.view === 'favs' ? 'on' : ''}"><svg><use href="#i-star"/></svg>Favorites</button></div>`}`;
  // the tip fits whole (Zack, 2026-12-02: "fix main deck tip"); the full problem is in its title and in the card pane
  const short = d.main.length < 40 ? `Main Deck: ${d.main.length} of 40` : d.main.length > 60 ? `Main Deck: ${d.main.length} of 60` : d.extra.length > 15 ? `${xl} Deck: ${d.extra.length} of 15` : (d.side || []).length > 15 ? `Side Deck: ${d.side.length} of 15` : 'Check the banlist';
  const ready = probs.length ? `<span class="bready bad" title="${esc(probs[0])}">${esc(short)}</span>` : `<span class="bready"><svg><use href="#i-check"/></svg>Ready to duel</span>`;
  const saved = MY().some(x => x.id === d.id), stTxt = (B.dirty ? 'Unsaved changes' : saved ? 'Saved' : 'Not saved yet') + (bNB() ? ' · No banlist' : '');
  $('#bDhead').innerHTML = `${B.sealed ? '' : `<button class="bpic" id="bPic" title="Deck picture" aria-label="Change the deck picture" style="${posterBg(posterId(f, { ...d, custom: true }))}"><i><svg><use href="#i-pencil"/></svg></i></button>`}<div class="bdn"><div class="kick">${B.sealed ? `Your deck · <b>${fn}</b>` : 'Your deck'}</div><div class="bnm"><input id="bName" value="${esc(d.name)}" maxlength="40" aria-label="Deck name">${B.sealed ? '' : `<button class="bren" id="bRen" title="Rename" aria-label="Rename"><svg><use href="#i-pencil"/></svg></button><button class="bren bdsck ${d.desc ? 'on' : ''}" id="bDesc" title="${d.desc ? esc('Description: ' + d.desc + ' (click to edit)') : 'Add a description'}" aria-label="Description"><svg><use href="#i-info"/></svg></button>`}</div>${B.sealed ? '' : `<div class="bst ${B.dirty ? 'un' : ''}" id="bSt">${B.dirty ? '' : '<svg><use href="#i-check"/></svg>'}${stTxt}</div>`}</div><div class="sp"></div>
    ${B.sealed ? `<button class="wk sm" id="sAuto">Auto build</button><button class="wk sm" id="sClear">Clear</button><button class="wk sm" id="sPacks">Your pulls</button><button class="wk sm" id="sRestart">Start over</button><button class="wk sm pri" id="sDuel">Save and duel</button>`
      : `<button class="wk ic" id="bUndo" title="Undo (Ctrl+Z)" aria-label="Undo" ${canUndo() ? '' : 'disabled'}><svg><use href="#i-undo"/></svg></button><button class="wk ic" id="bRedo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" ${canRedo() ? '' : 'disabled'}><svg><use href="#i-redo2"/></svg></button><i class="tdiv"></i><button class="wk" id="bMenu" aria-haspopup="menu"><svg><use href="#i-list"/></svg>Deck<svg class="chev"><use href="#i-chev"/></svg></button><span hidden><button id="bCopy"></button><button id="bNew"></button><button id="bDel"></button></span>`}
    <button class="wk pri sv" id="bSave" ${B.sealed ? 'hidden' : ''}>${B.sealed ? 'Kept' : B.dirty || !saved ? 'Save' : 'Saved'}</button>`;
  /* Zack, 2026-12-02 (horizontal layout, play/mockups/deck-horizontal/): the Main Deck fills the panel's width, 10 across, with no row
     numbers; the Fusion (Extra) Deck and the Side Deck are one line of 15 each under it. When the Main Deck grows past 4 rows its cards shrink
     so everything still fits without scrolling. Each part is its own drop zone. */
  const IW = 858, G = 6, G2 = 5, W2 = (IW - 14 * G2) / 15, H2 = W2 * 614 / 421, rows = Math.max(4, Math.ceil(main.length / 10));
  const lowH = (B.sealed ? 1 : 2) * (26 + H2) + 24, availM = 742 - lowH; let W = (IW - 9 * G) / 10, H = W * 614 / 421;
  if (rows * H + (rows - 1) * G > availM) { H = (availM - (rows - 1) * G) / rows; W = H * 421 / 614; }
  /* once a card is in, the Main Deck is a fixed frame with a slot outline for every open spot, the same look as the Fusion and Side slots;
     it never changes size, and past 40 the cards shrink to fit (Zack, 2026-12-02: "the your deck section... needs to remain consistent";
     "leave no outlines in that section until you add a card") */
  const BOX = Math.round(availM), MP = 10;
  if (main.length) { const iw = IW - 2 - MP * 2, ih = BOX - 2 - MP * 2; H = (ih - (rows - 1) * G) / rows; W = H * 421 / 614; if (10 * W + 9 * G > iw) { W = (iw - 9 * G) / 10; H = W * 614 / 421; } }
  const dk = $('#bDeck'); dk.style.setProperty('--dw', W + 'px'); dk.style.setProperty('--dh', H + 'px'); dk.style.setProperty('--w2', W2 + 'px'); dk.style.setProperty('--h2', H2 + 'px'); dk.style.setProperty('--mh', (4 * ((IW - 9 * G) / 10) * 614 / 421 + 3 * G) + 'px');
  const tileD = (id, z) => `<div class="x" data-id="${id}"${z ? ` data-s="${z}"` : ''} draggable="true"><img alt="" draggable="false" src="${artUrl(id)}"></div>`;
  let mg = ''; for (let k = 0; k < main.length; k++) mg += tileD(main[k]); if (main.length) for (let k = main.length; k < rows * 10; k++) mg += '<div class="x slot"></div>';
  const line = (ids, z, lab, zone) => { let g = ''; for (let k = 0; k < 15; k++) g += k < ids.length ? tileD(ids[k], z) : '<div class="x slot"></div>';
    return `<div class="dline${zone === 'side' ? ' sidez' : ''}" data-zone="${zone}"><div class="dpl"><b>${lab} · ${ids.length}</b><i>of 15</i></div><div class="dlrow">${g}</div></div>`; };
  const readyLine = (B.sealed ? '' : `<span class="dtools"><button data-tool="sort" title="Sort the deck and the card search"><svg><use href="#i-sort"/></svg>Sort</button><button data-tool="hand" title="Draw a test hand"><svg><use href="#i-hand"/></svg>Test hand</button><button data-tool="stats" title="Deck stats and opening odds"><svg><use href="#i-chart"/></svg>Stats</button></span>`) + (B.sealed ? '' : ready);
  dk.innerHTML = `<div class="dhz"><div class="dsec dsecw"><span class="dsl">Main Deck <b>· ${main.length}</b></span><span class="dlegend">${lgItem('L', '', 'Remove')}${B.sealed ? '' : lgItem('R', '', 'Move to/from Side')}</span>${readyLine}</div>
    <div class="dmain2${main.length ? ' framed' : ''}" data-zone="main" style="height:${BOX}px">${main.length ? `<div class="dgm2">${mg}</div>` : (B.sealed ? `<div class="dropme dmempty2"><b>Drag cards here</b><span>or click a card on the left to add it</span></div>` : emptyStart())}</div>
    ${line(extra, '', xl + ' Deck', 'extra')}${B.sealed ? '' : line(side, 'side', 'Side Deck', 'side')}</div>`;
  // the card pane with no card picked: a card-sized slot (so nothing moves when a card opens), the deck at a glance, how it works
  const tot = Math.max(1, nMon + nSp + nTr), chk = '<svg><use href="#i-check"/></svg>';
  $('#bRead').innerHTML = `<div class="kick">Card</div>
    <div class="rslot"><div class="ib"><svg><use href="#i-cards"/></svg></div><b>Point at any card to read it here</b><small>In the list or your deck</small></div>
    <div class="rsec"><div class="kick">Your deck at a glance</div>${nbMode()}
      <div class="rbar"><i style="flex:${nMon / tot}"></i><i style="flex:${nSp / tot}"></i><i style="flex:${nTr / tot}"></i></div>
      <div class="rlg"><span>Mon <b>${nMon}</b></span><span>Spell <b>${nSp}</b></span><span>Trap <b>${nTr}</b></span></div>
      ${probs.length ? probs.slice(0, 3).map(p => `<div class="rck bad">${esc(p)}</div>`).join('') : `<div class="rck">${chk}${main.length} cards in the Main Deck (40 to 60)</div><div class="rck">${chk}Legal under ${bNB() ? 'No banlist' : `the ${fn} banlist`}</div>`}
      <div class="rck">${chk}${xl} ${extra.length} of 15${B.sealed ? '' : ` · Side ${side.length} of 15`}</div></div>
    <div class="rsec"><div class="kick">How it works</div>
      <div class="rtp">${TOUCH ? '<kbd>Tap</kbd><span>Read it and add or remove it</span><kbd>Hold, drag</kbd><span>Add, move or remove</span>' : `<kbd>Point</kbd><span>Read it here</span><kbd>Click</kbd><span>Card list: add to Main (${xl} cards: to the ${xl} Deck). Your deck: remove</span>${B.sealed ? '' : '<kbd>Right-click</kbd><span>Card list: add to Side. Your deck: move to or from Side</span>'}`}${TOUCH ? '' : '<kbd>Drag</kbd><span>Add, move or remove</span><kbd>1 2 3</kbd><span>Add that many copies</span>'}</div></div>`;
  const z = $('#czoom'); if (z) setTimeout(() => markReading(z.dataset.id));
  if ($('#bUndo')) $('#bUndo').onclick = deckUndo;
  /* Zack, 2026-12-02: the card list's title names the format ("Goat cards", "Edison cards"), and the Goat/Edison switch sits at the right
     of that title, above the search */
  { const h = $('#s-build .bpt1'); if (h) { h.querySelector('.bpn').textContent = B.sealed ? 'Your pulls' : (f === 'goat' ? 'Goat' : 'Edison') + ' cards';
    let sw = $('#bFmtD'); if (B.sealed) { if (sw) sw.remove(); } else { if (!sw) { sw = document.createElement('div'); sw.id = 'bFmtD'; sw.className = 'bweb sl cr dfmt pfmt'; $('#s-build').appendChild(sw); }
      sw.innerHTML = ['goat', 'edison'].map(x => `<button class="${x === f ? 'on' : ''}" data-f="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join(''); } } }
  if ($('#bFmtD')) $('#bFmtD').onclick = e => { const b = e.target.closest('[data-f]'); const t = b && $(`#bFmt [data-f="${b.dataset.f}"]`); if (t) t.click(); };
  // the name field is as wide as the name, so the switch sits right beside it
  { const nm = $('#bName'); if (nm) { const fit = () => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(nm).font; nm.style.width = Math.min(300, Math.ceil(c.measureText(nm.value || nm.placeholder || '').width + 8)) + 'px'; }; fit(); nm.addEventListener('input', fit); } }
}

/* My decks, option A (Zack, 2026-12-07: "Build A"; mock-up play/mockups/mydecks-v2/option-A.jpg): a folder rail on the left and the selected
   folder's decks as cards on the right (Open, Duel, a ⋯ menu, a star). Round 2 (Zack, 2026-12-07): every format and No banlist are top folders
   that hold folders of their own, folders nest inside folders, dragging shows a grip and lights the drop spot (inside, or a line above or below),
   right-click menus on decks, folders and formats; the Draft and Sealed folder is gone (those decks sit in their format with a tag).
   A deck's top folder is its format, or No banlist for a No banlist deck (fRoot). Folder lists stay in SET.folders[root] (their order);
   a folder's parent is SET.fpar[root][name]. B.md.sel: 'all' | 'fmt:<root>' | 'fold:<root>:<name>'. Phones get the same folders as a list. */
const MDFMTS = ['goat', 'edison'];   // the formats you can build decks in; a new format adds its key here and a line in MDF
const MDF = { goat: ['Goat', '#7fd39a', 'g'], edison: ['Edison', '#ff8a52', 'e'], nb: ['No banlist', '#ffcf6b', 'n'] };
const MDROOTS = () => { const all = [...MDFMTS, 'nb'], o = (SET.rootOrder || []).filter(x => all.includes(x)); return [...o, ...all.filter(x => !o.includes(x))]; };   // the player's own order of the top folders (Zack, 2026-12-07: "if they want to put no ban list on top, they can")
const saveRootOrder = l => { SET.rootOrder = l; saveSet(); };
function mdMoveRoot(r, d) { const l = MDROOTS(), i = l.indexOf(r), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; l.splice(i, 1); l.splice(j, 0, r); saveRootOrder(l); }
const mdName = r => (MDF[r] || [r])[0];
const fRoot = d => isNB(d.pool) ? 'nb' : d.fmt;
const FPAR = r => ((SET.fpar || {})[r] || {});
const saveFpar = (r, m) => { SET.fpar = { ...(SET.fpar || {}), [r]: m }; saveSet(); };
const fParent = (r, n) => { const p = FPAR(r)[n]; return p && p !== n && FOLDERS(r).includes(p) ? p : null; };
const fKids = (r, p) => FOLDERS(r).filter(n => fParent(r, n) === (p || null));
function fTree(r, n, seen = new Set()) { if (seen.has(n)) return []; seen.add(n); return [n, ...fKids(r, n).flatMap(k => fTree(r, k, seen))]; }
const fPath = (r, n) => { const out = []; let x = n, i = 0; while (x && i++ < 20) { out.unshift(x); x = fParent(r, x); } return out; };
const mdNBok = d => !d.draft && (!d.pool || isNB(d.pool));
const mdRootOf = s => /^(fmt|fold):/.test(s) ? s.split(':')[1] : null;
const mdFoldOf = s => s.startsWith('fold:') ? s.split(':').slice(2).join(':') : null;
function mdDecks() { return MDFMTS.flatMap(f => allDecks(f).filter(d => d.custom).map(d => ({ ...d, fmt: f, id: d.key.slice(3), root: isNB(d.pool) ? 'nb' : f }))); }
function mdSel() { B.md = B.md || {}; let s = B.md.sel || 'fmt:' + (B.fmt || SEL.fmt || 'goat');
  if (s === 'nb') s = 'fmt:nb'; if (s === 'ds') s = 'all';
  const r = mdRootOf(s), fo = mdFoldOf(s); if (r && !MDROOTS().includes(r)) s = 'all'; else if (fo && !FOLDERS(r).includes(fo)) s = 'fmt:' + r; return B.md.sel = s; }
function mdIn(d, s, phone) { if (s === 'all') return true; const r = mdRootOf(s); if (d.root !== r) return false; const fo = mdFoldOf(s);
  if (fo) return fTree(r, fo).includes(d.folder); return phone ? !d.folder || !FOLDERS(r).includes(d.folder) : true; }
function mdSort(list) { const so = SEL.dsort || 'played', raw = new Map(MY().map(x => [x.id, x])), R = d => raw.get(d.id) || {};
  const ed = d => R(d).updated || 0, pl = d => (((SEL.used || {})[d.fmt] || {})[d.key]) || ed(d);
  const rk = d => defDeck(d.fmt) === d.key ? 0 : so !== 'manual' && isFav(d.fmt, d.key) ? 1 : 2;
  return list.sort((a, b) => rk(a) - rk(b) || (so === 'manual' ? ((R(a).ord ?? 1e9) - (R(b).ord ?? 1e9)) || ed(b) - ed(a)
    : so === 'az' ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }) : so === 'edited' ? ed(b) - ed(a) : pl(b) - pl(a))); }
function mdAgo(t) { const m = Math.round((Date.now() - t) / 6e4); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`; const dd = Math.round(h / 24); return dd <= 1 ? 'yesterday' : `${dd} days ago`; }
function mdWhen(d) { const u = ((SEL.used || {})[d.fmt] || {})[d.key]; if (u) return 'played ' + mdAgo(u); const r = MY().find(x => x.id === d.id); return r && r.updated ? 'edited ' + mdAgo(r.updated) : ''; }
function mdCrumb(s, plain) { if (s === 'all') return 'All decks'; const r = mdRootOf(s), fo = mdFoldOf(s), sep = plain ? ' › ' : ' <span>›</span> ';
  return [mdName(r), ...(fo ? fPath(r, fo) : [])].map(esc).join(sep); }
const MDDOT = c => `<span class="mddot" style="background:${c}"></span>`;
function mdRail(all, s, phone) {
  const fold = '<svg><use href="#i-folder"/></svg>', grip = phone ? '' : '<b class="mdgr" aria-hidden="true"><svg><use href="#i-grip"/></svg></b>', sr = mdRootOf(s);
  const root = r => { const open = !phone || sr === r, sel = 'fmt:' + r;
    const tree = (p, dep) => fKids(r, p).map(n => { const k = `fold:${r}:${n}`, sub = fTree(r, n);
      return `<button class="mdfi mdsub ${s === k ? 'on' : ''}" data-s="${esc(k)}" data-drop="${esc(k)}" data-r="${r}" data-fn="${esc(n)}" style="--dep:${dep}">${grip}${fold}<span class="mdfl">${esc(n)}</span><i>${all.filter(d => d.root === r && sub.includes(d.folder)).length}</i>${s === k ? '<b class="mdfm" data-fmenu title="More for this folder" aria-label="More for this folder"><svg><use href="#i-dots"/></svg></b>' : ''}</button>` + tree(n, dep + 1); }).join('');
    return `<button class="mdfi mdfmt ${open && phone ? 'open' : phone ? 'shut' : ''} ${s === sel ? 'on' : ''}" data-s="${sel}" data-drop="${sel}" data-root="${r}">${phone ? '' : '<b class="mdgr mdrg" aria-hidden="true"><svg><use href="#i-grip"/></svg></b>'}${MDDOT(MDF[r][1])}<span class="mdfl">${mdName(r)}</span><i>${all.filter(d => d.root === r).length}</i></button>${open ? tree(null, 0) : ''}`; };
  return `${phone ? '' : '<div class="mdcap">Folders</div>'}<button class="mdfi ${s === 'all' ? 'on' : ''}" data-s="all"><svg><use href="#i-grid"/></svg><span class="mdfl">All decks</span><i>${all.length}</i></button>
    ${MDROOTS().map(root).join('')}<div class="mdsep"></div><button class="mdfi mdnew" data-new><svg><use href="#i-folder-plus"/></svg><span class="mdfl">New folder</span></button>`; }
function mdTags(d) { const k = d.kind || (d.draft ? 'Draft' : ''); return `<span class="mdtag ${MDF[d.root][2]}">${mdName(d.root)}</span>${d.root === 'nb' ? `<span class="mdtag ${MDF[d.fmt][2]}">${mdName(d.fmt)}</span>` : ''}${k ? `<span class="mdtag">${esc(k)}</span>` : ''}`; }
const mdReady = d => deckInfo(d.fmt, d).ready || (isNB(d.pool) && !deckInfo(d.fmt, d).missing.length && !deckProblems(d.fmt, d).length);
const mdAt = e => ({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }) });   // a menu at the pointer
function renderMyDecks() {
  const el = $('#bListsPanel'), s = mdSel(), q = (B.lq || '').trim().toLowerCase(), all = mdDecks();
  const list = mdSort(all.filter(d => mdIn(d, s) && (!q || d.name.toLowerCase().includes(q)))), r1 = mdRootOf(s), man = SEL.dsort === 'manual' && !q && !!r1 && r1 !== 'nb';
  const so = DSORTS.find(x => x[0] === (SEL.dsort || 'played')) || DSORTS[0], oldG = el.querySelector('.mdgrid'), keep = B.mdKey === s + '|' + q && oldG ? oldG.scrollTop : 0, railTop = (el.querySelector('.mdrail') || {}).scrollTop || 0; B.mdKey = s + '|' + q;
  const empty = q ? `No deck matches “${esc(q)}”.` : !all.length ? 'No saved decks yet. Build one and press Save.' : mdFoldOf(s) ? `No decks in ${esc(mdFoldOf(s))} yet. Drag a deck onto the folder to move it here.` : r1 === 'nb' ? 'No No banlist decks yet. Drag a deck onto No banlist to build it for No Banlist mode.' : 'No decks here yet.';
  el.innerHTML = `<div class="gpanel mdpane"><div class="mdrail">${mdRail(all, s)}<div class="mdhint">Drag a deck or folder by its grip to move it.<br>Right-click anything for more.</div></div>
    <div class="mdmain"><div class="mdbar"><div class="mdcrumb">${mdCrumb(s)}</div><span class="sp"></span><div class="dksearch gsearch"><svg><use href="#i-search"/></svg><input id="gQ" type="search" placeholder="Search decks" autocomplete="off" value="${esc(B.lq || '')}"></div><span class="mdcap">Sort</span><button class="wk sm mdsortb" data-sort>${so[1]}<svg><use href="#i-chev"/></svg></button></div>
    <div class="mdgrid">${list.length ? list.map(d => { const fav = isFav(d.fmt, d.key), isDef = defDeck(d.fmt) === d.key, ok = mdReady(d), xl = d.fmt === 'goat' ? 'Fusion' : 'Extra', w = mdWhen(d);
      return `<div class="mdk ${ok ? '' : 'off'}${isDef ? ' isdef' : ''}" data-k="${esc(d.key)}" data-f="${d.fmt}" title="Drag onto a folder to move it"><b class="mdgr mdkgr" aria-hidden="true"><svg><use href="#i-grip"/></svg></b><div class="mdart" style="${posterBg(posterId(d.fmt, d))}">${isDef ? '<span class="gdef">Default</span>' : ''}</div>
        <div class="mdtx">${man ? '<b class="ggrip" data-grip title="Drag to change the order" aria-label="Drag to change the order"><svg><use href="#i-menu"/></svg></b>' : ''}<div class="mdtags">${mdTags(d)}</div><h3>${esc(d.name)}</h3>
          <p>${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} ${xl}` : ''}${w ? ` · ${w}` : ''}${ok ? '' : ' · <b class="nrd">Not ready</b>'}</p>${d.desc ? `<p class="mddesc" title="${esc(d.desc)}">${esc(d.desc)}</p>` : ''}
          <div class="mdrow"><button class="wk sm pri" data-a="open">Open</button><button class="wk sm" data-a="duel" ${ok ? '' : 'disabled title="Finish the deck first"'}>Duel</button><button class="wk ic sm" data-a="more" title="More" aria-label="More"><svg><use href="#i-dots"/></svg></button></div></div>
        <button class="gstar mdstar ${fav ? 'on' : ''}" data-a="fav" aria-label="${fav ? 'Remove from Favorites' : 'Add to Favorites'}">${STAR(fav)}</button></div>`; }).join('') : `<p class="gempty">${empty}</p>`}</div></div></div>`;
  const gg = el.querySelector('.mdgrid'); gg.scrollTop = keep; el.querySelector('.mdrail').scrollTop = railTop;
  if (man) wireGrip(gg, '.mdk', t => t.dataset.k.slice(3), r1, renderDeckGrid);
  const gi = $('#gQ'); gi.oninput = () => { B.lq = gi.value; const pos = gi.selectionStart; renderDeckGrid(); const nI = $('#gQ'); nI.focus(); try { nI.setSelectionRange(pos, pos); } catch (x) {} };
  mdDrag(el.querySelector('.mdpane'), renderDeckGrid);
  el.oncontextmenu = e => { const at = mdAt(e), sub = e.target.closest('.mdfi.mdsub'), rt = e.target.closest('.mdfi.mdfmt'), card = e.target.closest('.mdk');
    if (sub) { e.preventDefault(); return mdFolderMenu(sub.dataset.r, sub.dataset.fn, at, renderDeckGrid); }
    if (rt) { e.preventDefault(); return mdRootMenu(rt.dataset.root, at, renderDeckGrid); }
    if (card) { e.preventDefault(); const f = card.dataset.f, d = allDecks(f).find(x => x.key === card.dataset.k), m = MY().find(x => 'my:' + x.id === card.dataset.k); if (d && m) mdMore(f, d, m, at, renderDeckGrid, true); return; }
    if (e.target.closest('.mdgrid') && !e.target.closest('input')) { e.preventDefault(); const sr = mdSel(); if (mdRootOf(sr)) mdHereMenu(sr, at, renderDeckGrid); } };
  el.onclick = async e => {
    if (el._noclick) { el._noclick = 0; return; }
    if (e.target.closest('[data-fmenu]')) { e.stopPropagation(); const c = e.target.closest('.mdfi'); return mdFolderMenu(c.dataset.r, c.dataset.fn, e.target.closest('[data-fmenu]'), renderDeckGrid); }
    const fi = e.target.closest('.mdfi[data-s]'); if (fi) { if (B.md.sel !== fi.dataset.s) { B.md.sel = fi.dataset.s; S.play('click'); renderDeckGrid(); } return; }
    if (e.target.closest('[data-new]')) return mdNewFolder(e.target.closest('[data-new]'), renderDeckGrid);
    const sb = e.target.closest('[data-sort]'); if (sb) return mdSortPop(sb, !!r1 && r1 !== 'nb', renderDeckGrid);
    if (e.target.closest('[data-grip]')) return;
    const card = e.target.closest('.mdk'); if (!card) return; const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    mdAct(b.dataset.a, card.dataset.f, card.dataset.k, b, renderDeckGrid);
  };
}
async function mdAct(a, f, key, btn, redraw, after) {
  const d = allDecks(f).find(x => x.key === key), all = MY(), mine = all.find(x => 'my:' + x.id === key); if (!d || !mine) return;
  if (a === 'fav') { const on = toggleFav(f, key); S.play('click'); toast(on ? `${d.name} added to Favorites.` : `${d.name} removed from Favorites.`); return redraw(); }
  if (a === 'open') { if (B.dirty && B.deck && B.deck.id !== mine.id && !(await ask('Open this deck without saving the one you are building?', 'Open'))) return; if (after) after();
    B.fmt = f; B.deck = JSON.parse(JSON.stringify(mine)); B.dirty = false; S.play('click'); if (!MOBILE) setBView('build'); renderBuilder(); return; }
  if (a === 'duel') { if (!mdReady({ ...d, fmt: f })) { toast(`${d.name} isn't ready to duel yet. Open it to finish it.`); return; }
    if (B.dirty && B.deck && !(await ask('Start a duel without saving the deck you are building?', 'Duel'))) return; if (after) after();
    SEL.fmt = f; SEL.rule = isNB(mine.pool) ? 'nobanlist' : null; show('deck'); SEL[f].you = key; PK.you = true; LOCK.you = true; if (MOBILE) SEL.mtab = 'opp'; else pickingOpp = true; saveSel(); renderDecks(); return; }
  if (a === 'more') return mdMore(f, d, mine, btn, redraw);
}
// a deck's menu: the ⋯ key, or right-click (which adds Open, Duel and Favorite at the top)
function mdMore(f, d, mine, btn, redraw, full) { const isDef = defDeck(f) === d.key, fav = isFav(f, d.key);
  const items = [...(full ? [['open', 'cards', 'Open'], ['duel', 'swords', 'Duel with it'], ['fav', 'star', fav ? 'Remove from Favorites' : 'Add to Favorites'], '-'] : []),
    ['ren', 'pencil', 'Rename'], ['desc', 'info', mine.desc ? 'Edit description' : 'Add a description'], ['fold', 'folder', 'Move to folder'], ['def', 'pin', isDef ? 'Default deck ✓' : 'Make default deck'], ['pic', 'image', 'Change picture'], ['copy', 'copy', 'Duplicate'], '-', ['del', 'trash', 'Delete', 1]];
  const run = async a => { if (a === 'open' || a === 'duel' || a === 'fav') return mdAct(a, f, d.key, btn, redraw);
    const all = MY(), m = all.find(x => x.id === mine.id); if (!m) return;
    if (a === 'fold') return openMoveFolder(f, m.id, btn, redraw);
    if (a === 'def') { const on = setDefDeck(f, d.key); S.play('click'); toast(on ? `${m.name} is your default deck. The Deck Builder and Choose your decks open on it.` : 'No default deck now.'); return redraw(); }
    if (a === 'pic') return openPosterPick(f, d, id => { const al = MY(), x = al.find(y => y.id === m.id); if (!x) return; if (id) x.poster = +id; else delete x.poster; saveMY(al); if (B.deck && B.deck.id === x.id) { if (id) B.deck.poster = +id; else delete B.deck.poster; } toast('Deck picture set.'); redraw(); });
    if (a === 'ren') { const n = await askText('Rename this deck', m.name); if (n == null || !n.trim()) return; const old = m.name; m.name = n.trim().slice(0, 40); deckRenamed(m, old); m.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === m.id) { B.deck.name = m.name; B.deck.was = m.was; } S.play('click'); return redraw(); }
    if (a === 'desc') { if (!(await editDesc(m))) return; m.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === m.id) { if (m.desc) B.deck.desc = m.desc; else delete B.deck.desc; } S.play('click'); return redraw(); }
    if (a === 'copy') { const n = await askText('Name the copy', (m.name + ' (copy)').slice(0, 40)); if (n == null || !n.trim()) return; const c = JSON.parse(JSON.stringify(m)); delete c.was; delete c.ord; c.id = Date.now().toString(36); c.name = n.trim().slice(0, 40); c.updated = Date.now(); all.push(c); saveMY(all); S.play('place'); toast(`Saved "${c.name}" to My decks.`); return redraw(); }
    if (a === 'del') { if (!(await ask(`Delete "${m.name}"? This can't be undone.`, 'Delete'))) return; saveMY(all.filter(x => x.id !== m.id)); if (B.deck && B.deck.id === m.id) { B.deck = newDeck(f); B.dirty = false; } S.play('set'); return redraw(); } };
  if (MOBILE) return phoneMenu(d.name, [...(full ? [] : [['fav', 'star', fav ? 'Remove from Favorites' : 'Add to Favorites']]), ...items.map(x => x === '-' ? '-' : [x[0], x[1], x[2], '', x[3]])].filter((x, i, a) => !(x === '-' && (i === 0 || a[i - 1] === '-'))), run);
  mdPop(d.name, items, btn, run); }
// one small menu for every right-click and ⋯ in My decks: [key, icon, label, red?] rows and '-' lines
function mdPop(title, items, anchor, run, w = 240) { S.play('click');
  const p = deckPop('dkfold mdmore', `<div class="kick">${esc(title)}</div>${items.map(x => x === '-' ? '<i class="mdmsep"></i>' : `<button class="frow ${x[3] ? 'red' : ''}" data-m="${esc(x[0])}">${x[1].startsWith('<') ? x[1] : `<svg><use href="#i-${x[1]}"/></svg>`}<span>${x[2]}</span></button>`).join('')}`, anchor, w);
  p.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; closeDeckPop(); run(b.dataset.m); }; return p; }
function mdSortPop(btn, single, redraw) { const so = SEL.dsort || 'played';
  if (MOBILE) return phoneMenu('Sort decks', DSORTS.map(x => [x[0], x[0] === so ? 'check' : 'sort', x[1]]), k => { SEL.dsort = k; saveSel(); redraw(); });
  mdPop('Sort', DSORTS.map(x => [x[0], x[0] === so ? 'check' : 'sort', x[1]]), btn, k => { SEL.dsort = k; saveSel(); S.play('click'); redraw();
    if (k === 'manual') toast(single ? 'Drag a deck by its grip to put it where you want.' : 'Open Goat or Edison to drag decks into your own order.'); }, 220); }
// a new folder: at the top of a format or No banlist, or inside a folder
async function mdMakeFolder(r, parent, redraw) { const n = await askText(parent ? `New folder in ${parent}` : `New folder in ${mdName(r)}`, '', 'Folder name'), name = n && n.trim().slice(0, 30); if (!name) return;
  if (FOLDERS(r).includes(name)) { toast(`You already have a folder called ${name} in ${mdName(r)}.`); return; }
  saveFolders(r, [...FOLDERS(r), name]); if (parent) saveFpar(r, { ...FPAR(r), [name]: parent }); S.play('place');
  B.md = B.md || {}; B.md.sel = `fold:${r}:${name}`; toast(`Folder ${name} made in ${parent || mdName(r)}.`); redraw(); }
function mdNewFolder(btn, redraw) { const s = mdSel(), r = mdRootOf(s), fo = mdFoldOf(s);
  mdPop('New folder in', [...(fo ? [['in', 'folder', `Inside ${esc(fo)}`], '-'] : []), ...MDROOTS().map(x => ['r:' + x, MDDOT(MDF[x][1]), mdName(x)])], btn, k => k === 'in' ? mdMakeFolder(r, fo, redraw) : mdMakeFolder(k.slice(2), null, redraw), 230); }
function mdRootMenu(r, at, redraw) { const l = MDROOTS(), i = l.indexOf(r);
  mdPop(mdName(r), [['new', 'folder-plus', `New folder in ${mdName(r)}`], ...(i > 0 || i < l.length - 1 ? ['-'] : []), ...(i > 0 ? [['up', 'mvup', 'Move up']] : []), ...(i < l.length - 1 ? [['down', 'mvdown', 'Move down']] : [])], at,
    k => k === 'new' ? mdMakeFolder(r, null, redraw) : (mdMoveRoot(r, k === 'up' ? -1 : 1), S.play('place'), redraw())); }
function mdHereMenu(s, at, redraw) { const r = mdRootOf(s), fo = mdFoldOf(s); mdPop(fo || mdName(r), [['new', 'folder-plus', fo ? `New folder inside ${esc(fo)}` : `New folder in ${mdName(r)}`]], at, () => mdMakeFolder(r, fo, redraw)); }
function mdFolderMenu(r, name, at, redraw) {
  mdPop(name, [['new', 'folder-plus', 'New folder inside'], ['ren', 'pencil', 'Rename'], '-', ['del', 'trash', 'Delete folder', 1]], at, async a => {
    if (a === 'new') return mdMakeFolder(r, name, redraw);
    const par = { ...FPAR(r) }, up = fParent(r, name);
    if (a === 'ren') { const n = await askText('Rename folder', name), nn = n && n.trim().slice(0, 30); if (!nn || nn === name) return;
      if (FOLDERS(r).includes(nn)) { toast(`You already have a folder called ${nn}.`); return; }
      saveFolders(r, FOLDERS(r).map(x => x === name ? nn : x)); const np = {}; for (const [k, v] of Object.entries(par)) np[k === name ? nn : k] = v === name ? nn : v; saveFpar(r, np);
      const all = MY(); for (const d of all) if (fRoot(d) === r && d.folder === name) d.folder = nn; saveMY(all); if (B.deck && B.deck.folder === name && fRoot(B.deck) === r) B.deck.folder = nn;
      if (B.md && B.md.sel === `fold:${r}:${name}`) B.md.sel = `fold:${r}:${nn}`; S.play('click'); return redraw(); }
    const k = MY().filter(d => fRoot(d) === r && d.folder === name).length, kids = fKids(r, name).length, to = up || mdName(r);
    if (!(await ask(`Delete the folder "${name}"?${k || kids ? ` Its ${[k ? (k === 1 ? 'deck' : k + ' decks') : '', kids ? (kids === 1 ? 'folder' : kids + ' folders') : ''].filter(Boolean).join(' and ')} move to ${esc(to)}.` : ''}`, 'Delete'))) return;
    for (const c of fKids(r, name)) { if (up) par[c] = up; else delete par[c]; } delete par[name]; saveFpar(r, par); saveFolders(r, FOLDERS(r).filter(x => x !== name));
    const all = MY(); for (const d of all) if (fRoot(d) === r && d.folder === name) { if (up) d.folder = up; else delete d.folder; } saveMY(all);
    if (B.deck && B.deck.folder === name && fRoot(B.deck) === r) { if (up) B.deck.folder = up; else delete B.deck.folder; }
    if (B.md && B.md.sel === `fold:${r}:${name}`) B.md.sel = up ? `fold:${r}:${up}` : 'fmt:' + r; S.play('set'); redraw(); }); }
// put a deck in a folder without a toast (after a No banlist switch)
function mdSetFolder(id, to) { const all = MY(), x = all.find(y => y.id === id); if (!x) return; if (to) x.folder = to; else delete x.folder; saveMY(all); if (B.deck && B.deck.id === id) { if (to) B.deck.folder = to; else delete B.deck.folder; } }
// No banlist as a top folder: moving a deck in builds it for No Banlist mode, moving it out puts it back on its format's banlist (both ask first)
async function toggleNB(f, id, done) { const all0 = MY(), d = all0.find(x => x.id === id); if (!d) return; const nb = isNB(d.pool), fn = mdName(f);
  if (!mdNBok(d)) { toast(`${d.name} keeps its own card pool, so it can't go in No banlist.`); return; }
  if (!(await ask(nb ? `Take ${d.name} out of No banlist? It goes back to the ${fn} banlist, so any Forbidden cards in it need to come out before a duel.` : `Move ${d.name} to No banlist? It plays only in No Banlist mode, with 3 of any card allowed.`, nb ? 'Take it out' : 'Move it'))) return;
  const all = MY(), x = all.find(y => y.id === id); if (!x) return; if (nb) delete x.pool; else x.pool = f + '~nb'; delete x.folder; saveMY(all);
  if (B.deck && B.deck.id === id) { if (nb) delete B.deck.pool; else B.deck.pool = f + '~nb'; delete B.deck.folder; }
  S.play('place'); toast(nb ? `${x.name} uses the ${fn} banlist again.` : `${x.name} moved to No banlist.`); done(); }
// drag (mouse or pen): a deck card onto a folder or a top folder; a folder onto another folder (inside it) or between two (a line shows where).
// Whatever you hold shows a grip and a grab hand; the spot it will land on lights up, and spots it can't go are dimmed.
function mdDrag(pane, redraw) { if (TOUCH) return;
  pane.addEventListener('pointerdown', e => { if (e.button) return; const card = e.target.closest('.mdk'), fo = e.target.closest('.mdfi.mdsub'), ro = !card && !fo ? e.target.closest('.mdfi.mdfmt') : null;
    if (ro) return mdDragRoot(pane, ro, e, redraw);
    if (!(card || fo) || e.target.closest('button:not(.mdfi), input, [data-grip], [data-fmenu]')) return;
    const src = card || fo, x0 = e.clientX, y0 = e.clientY; let ghost = null, hov = null, zone = null;
    const r0 = fo ? fo.dataset.r : null, n0 = fo ? fo.dataset.fn : null, sub0 = fo ? fTree(r0, n0) : [];
    const dk = card ? mdDecks().find(x => x.key === card.dataset.k) : null;
    const okDeck = t => { const tr = t.dataset.root || t.dataset.r; return tr === dk.root || (tr === 'nb' && mdNBok(dk)) || (dk.root === 'nb' && tr === dk.fmt); };
    const okFold = t => t.dataset.r ? t.dataset.r === r0 && !sub0.includes(t.dataset.fn) : t.dataset.root === r0;
    const targets = () => [...pane.querySelectorAll('.mdfi[data-drop]')];
    const clear = () => pane.querySelectorAll('.mdfi.hov,.mdfi.dropb,.mdfi.dropa').forEach(x => x.classList.remove('hov', 'dropb', 'dropa'));
    const mv = ev => { if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        ghost = src.cloneNode(true); ghost.className = (card ? 'mdk' : 'mdfi mdsub') + ' mdghost' + (card ? '' : ' mdfghost'); ghost.removeAttribute('style');
        ghost.querySelectorAll('.mdrow,.mdstar,.ggrip,.mddesc,.mdfm,.mdgr').forEach(x => x.remove()); if (card) { const p = ghost.querySelector('.mdtx p'); if (p) p.textContent = 'Drop on a folder to move it'; }
        stage.appendChild(ghost); src.classList.add('dragsrc'); pane.classList.add('mddragging'); document.body.classList.add('mdgrabbing');
        for (const t of targets()) if (card ? !okDeck(t) : !okFold(t)) t.classList.add('mdno'); S.play('click'); }
      const r = stage.getBoundingClientRect(); ghost.style.left = ((ev.clientX - r.left) / scale - (card ? 60 : 30)) + 'px'; ghost.style.top = ((ev.clientY - r.top) / scale - (card ? 50 : 20)) + 'px';
      const t = targets().find(x => { const b = x.getBoundingClientRect(); return !x.classList.contains('mdno') && ev.clientX >= b.left && ev.clientX <= b.right && ev.clientY >= b.top && ev.clientY <= b.bottom; }) || null;
      let z = null; if (t) { if (fo && t.dataset.r) { const b = t.getBoundingClientRect(), y = (ev.clientY - b.top) / b.height; z = y < .28 ? 'dropb' : y > .72 ? 'dropa' : 'hov'; } else z = 'hov'; }
      if (t !== hov || z !== zone) { clear(); hov = t; zone = z; if (t) t.classList.add(z); } };
    const up = async () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!ghost) return; pane.parentElement._noclick = 1; setTimeout(() => { if (pane.parentElement) pane.parentElement._noclick = 0; }, 0);
      ghost.remove(); src.classList.remove('dragsrc'); pane.classList.remove('mddragging'); document.body.classList.remove('mdgrabbing'); pane.querySelectorAll('.mdno').forEach(x => x.classList.remove('mdno'));
      const t = hov, z = zone; clear(); if (!t) return;
      if (fo) { const par = { ...FPAR(r0) }, list = FOLDERS(r0).filter(x => x !== n0);
        if (!t.dataset.r) { delete par[n0]; list.push(n0); }
        else { const tn = t.dataset.fn;
          if (z === 'hov') { par[n0] = tn; const last = fTree(r0, tn).filter(x => !sub0.includes(x)).pop(); list.splice(list.indexOf(last) + 1, 0, n0); }
          else { const tp = fParent(r0, tn); if (tp) par[n0] = tp; else delete par[n0]; list.splice(list.indexOf(tn) + (z === 'dropa' ? 1 : 0), 0, n0); } }
        saveFolders(r0, list); saveFpar(r0, par); S.play('place'); if (z === 'hov' && t.dataset.r) toast(`${n0} is inside ${t.dataset.fn} now.`); return redraw(); }
      const dr = t.dataset.drop, tr = mdRootOf(dr), to = mdFoldOf(dr), f = dk.fmt, id = dk.id;
      if (tr === dk.root) { if ((dk.folder || null) === (to || null)) return; moveToFolder(id, to || null); S.play('place'); return redraw(); }
      if (tr === 'nb' || (dk.root === 'nb' && tr === f)) return toggleNB(f, id, () => { if (to) mdSetFolder(id, to); redraw(); });
      toast(`${dk.name} is ${f === 'edison' ? 'an' : 'a'} ${mdName(f)} deck, so it can only go in ${mdName(f)} or No banlist folders.`); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); }); }
// drag a top folder (Goat, Edison, No banlist) above or below another to reorder them
function mdDragRoot(pane, src, e, redraw) { const x0 = e.clientX, y0 = e.clientY, r0 = src.dataset.root; let ghost = null, hov = null, zone = null;
  const targets = () => [...pane.querySelectorAll('.mdfi.mdfmt')].filter(t => t !== src);
  const clear = () => pane.querySelectorAll('.mdfi.dropb,.mdfi.dropa').forEach(x => x.classList.remove('dropb', 'dropa'));
  const mv = ev => { if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      ghost = src.cloneNode(true); ghost.className = 'mdfi mdfmt mdghost mdfghost'; ghost.querySelectorAll('.mdgr').forEach(x => x.remove());
      stage.appendChild(ghost); src.classList.add('dragsrc'); pane.classList.add('mddragging'); document.body.classList.add('mdgrabbing');
      pane.querySelectorAll('.mdfi[data-drop]').forEach(t => { if (!t.classList.contains('mdfmt')) t.classList.add('mdno'); }); S.play('click'); }
    const r = stage.getBoundingClientRect(); ghost.style.left = ((ev.clientX - r.left) / scale - 30) + 'px'; ghost.style.top = ((ev.clientY - r.top) / scale - 20) + 'px';
    const t = targets().find(x => { const b = x.getBoundingClientRect(); return ev.clientX >= b.left && ev.clientX <= b.right && ev.clientY >= b.top - 6 && ev.clientY <= b.bottom + 6; }) || null;
    const z = t ? ((ev.clientY - t.getBoundingClientRect().top) / t.getBoundingClientRect().height < .5 ? 'dropb' : 'dropa') : null;
    if (t !== hov || z !== zone) { clear(); hov = t; zone = z; if (t) t.classList.add(z); } };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!ghost) return; pane.parentElement._noclick = 1; setTimeout(() => { if (pane.parentElement) pane.parentElement._noclick = 0; }, 0);
    ghost.remove(); src.classList.remove('dragsrc'); pane.classList.remove('mddragging'); document.body.classList.remove('mdgrabbing'); pane.querySelectorAll('.mdno').forEach(x => x.classList.remove('mdno'));
    const t = hov, z = zone; clear(); if (!t) return; const l = MDROOTS().filter(x => x !== r0); l.splice(l.indexOf(t.dataset.root) + (z === 'dropa' ? 1 : 0), 0, r0); saveRootOrder(l); S.play('place'); redraw(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); }
// phones (option A's phone mock-up): one full panel, the folder list on top (the open top folder shows its folders), then that folder's decks.
// Press and hold a folder or a top folder for its menu (new folder inside, rename, delete); ⋯ on a deck for everything else.
function myDecksDialog(f) {
  if (!V192) return myDecksDialogOld(f);
  S.play('click'); B.md = B.md || {}; if (!B.md.sel) B.md.sel = 'fmt:' + f; let q = '', srch = false;
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 59; const p = document.createElement('div'); p.className = 'pn mydecks mdphone'; p.style.zIndex = 60;
  const paint = () => { const s = mdSel(), all = mdDecks(), ql = q.trim().toLowerCase(), r1 = mdRootOf(s), man = SEL.dsort === 'manual' && !ql && !!r1 && r1 !== 'nb';
    const list = mdSort(all.filter(d => (ql ? true : mdIn(d, s, true)) && (!ql || d.name.toLowerCase().includes(ql))));
    const lab = ql ? `Matching “${esc(q.trim())}”` : r1 && !mdFoldOf(s) ? `${mdName(r1)} · not in a folder` : mdCrumb(s, true);
    const so = DSORTS.find(x => x[0] === (SEL.dsort || 'played')) || DSORTS[0], sc = p.querySelector('.mdsc'), top = sc ? sc.scrollTop : 0;
    p.innerHTML = `<div class="mdph"><button class="mk ic" data-x aria-label="Back"><svg><use href="#i-back"/></svg></button><h3>My decks</h3><button class="mk ic ${srch ? 'on' : ''}" data-q aria-label="Search"><svg><use href="#i-search"/></svg></button></div>
      <div class="mdtabs"><button class="mk" data-mt="pool">Cards</button><button class="mk" data-mt="deck">Your deck</button><button class="mk on" data-mt="mine">My decks</button></div>
      ${srch ? `<div class="mdqs"><div class="dksearch"><svg><use href="#i-search"/></svg><input id="mdQ" type="search" placeholder="Search decks" autocomplete="off" value="${esc(q)}"></div></div>` : ''}
      <div class="mdsc">${ql ? '' : `<div class="mdcap">Folders</div><div class="mdfl2">${mdRail(all, s, true)}</div>`}
      <div class="mdlab"><span class="mdcap">${lab}</span><button class="mdsortb" data-sort>${so[2]}<svg><use href="#i-chev"/></svg></button></div>
      <div class="mdl2">${list.length ? list.map(d => { const ok = mdReady(d), isDef = defDeck(d.fmt) === d.key, fav = isFav(d.fmt, d.key);
        return `<div class="mdpr ${ok ? '' : 'off'}" data-k="${esc(d.key)}" data-f="${d.fmt}">${man ? '<b class="mdgrip" data-grip aria-label="Drag to move"><svg><use href="#i-menu"/></svg></b>' : ''}<div class="mdart" style="${posterBg(posterId(d.fmt, d))}"></div>
          <div class="mdtx"><h3>${fav ? `<span class="mdfav">${STAR(true)}</span>` : ''}${esc(d.name)}</h3><p>${s === 'all' || r1 === 'nb' || ql ? `${mdName(d.fmt)} · ` : ''}${d.main.length} cards · ${ok ? '<b class="rdy">Ready</b>' : '<b class="nrd">Not ready</b>'}${isDef ? ' · Default' : ''}</p></div>
          <button class="wk sm pri" data-a="open">Open</button><button class="wk ic sm" data-a="more" aria-label="More"><svg><use href="#i-dots"/></svg></button></div>`; }).join('')
        : `<p class="mdempty">${ql ? `No deck matches “${esc(q.trim())}”.` : !all.length ? 'No saved decks yet. Build one and tap Save.' : mdFoldOf(s) ? `No decks in ${esc(mdFoldOf(s))} yet. Use ⋯ on a deck to move it here.` : 'No decks here yet.'}</p>`}</div></div>`;
    p.querySelector('.mdsc').scrollTop = top; if (man) wireGrip(p.querySelector('.mdl2'), '.mdpr', r => r.dataset.k.slice(3), r1, paint);
    const qi = p.querySelector('#mdQ'); if (qi) { qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; paint(); const n = p.querySelector('#mdQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} }; } };
  paint(); stage.append(v, p); const close = () => { v.remove(); p.remove(); }; v.onclick = close;
  const hold = c => c.dataset.r ? mdFolderMenu(c.dataset.r, c.dataset.fn, c, paint) : mdRootMenu(c.dataset.root, c, paint);
  let lp = null, held = 0;
  p.addEventListener('touchstart', e => { const c = e.target.closest('.mdfi.mdsub, .mdfi.mdfmt'); held = 0; clearTimeout(lp); if (c) lp = setTimeout(() => { held = 1; hold(c); }, 500); }, { passive: true });
  p.addEventListener('touchmove', () => clearTimeout(lp), { passive: true }); p.addEventListener('touchend', () => clearTimeout(lp));
  p.oncontextmenu = e => { const c = e.target.closest('.mdfi.mdsub, .mdfi.mdfmt'); if (!c) return; e.preventDefault(); if (!TOUCH) hold(c); };
  p.onclick = e => { if (held) { held = 0; return; }
    if (e.target.closest('[data-x]')) return close();
    const mt = e.target.closest('.mdtabs [data-mt]'); if (mt) { if (mt.dataset.mt === 'mine') return; close(); const tb = $(`#mbTabs [data-mt="${mt.dataset.mt}"]`); if (tb) tb.click(); return; }
    if (e.target.closest('[data-q]')) { srch = !srch; if (!srch) q = ''; paint(); const qi = p.querySelector('#mdQ'); if (qi) qi.focus(); return; }
    if (e.target.closest('[data-fmenu]')) { const c = e.target.closest('.mdfi'); return mdFolderMenu(c.dataset.r, c.dataset.fn, c, paint); }
    const fi = e.target.closest('.mdfi[data-s]'); if (fi) { B.md.sel = fi.dataset.s; S.play('click'); paint(); const l = p.querySelector('.mdlab'); if (l && fi.classList.contains('mdsub')) l.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (e.target.closest('[data-new]')) return mdNewFolder(e.target.closest('[data-new]'), paint);
    const sb = e.target.closest('[data-sort]'); if (sb) return mdSortPop(sb, !!mdRootOf(mdSel()) && mdRootOf(mdSel()) !== 'nb', paint);
    if (e.target.closest('[data-grip]')) return;
    const row = e.target.closest('.mdpr'), b = e.target.closest('[data-a]'); if (!row || !b) return;
    mdAct(b.dataset.a, row.dataset.f, row.dataset.k, b, paint, close); };
}
/* the web's deck views (Zack, 2026-12-02: "3 decks per row and make them bigger so its not as noisy on the screen"; "cant favorite a deck in
   deck lists"; My decks and Favorites are their own screens): one panel, a header with search and sliders, big tiles 3 across, a star on every
   tile. One scrolling list, no pages (Zack, 2026-12-03: "get rid of the pages in the deck lists in the deck builder... the better experience
   would just be people scrolling"): three rows fill the panel, the rest scroll; off-screen tiles skip drawing (content-visibility). */
function renderDeckGrid() {
  if (B.view === 'mine' && V192) return renderMyDecks();
  const v = B.view, f = B.lfmt || B.fmt, tiers = TIERS[f], el = $('#bListsPanel'), xl = f === 'goat' ? 'Fusion' : 'Extra'; B.ltier = B.ltier || 'all';
  const q = (B.lq || '').trim().toLowerCase(), match = d => !q || d.name.toLowerCase().includes(q);
  let list;
  if (v === 'lists') list = FM[f].decks.filter(d => (B.ltier === 'all' || d.tier === B.ltier) && match(d)).map((d, i) => [d, i]).sort((a, b) => (tiers.indexOf(a[0].tier) - tiers.indexOf(b[0].tier)) || ((b[0].first || 0) - (a[0].first || 0) || (b[0].share || 0) - (a[0].share || 0)) || a[1] - b[1]).map(x => withVer({ ...x[0], key: x[0].key || x[0].name }));
  else if (v === 'mine') { const ord = deckOrder(f), fc = curFold(f); list = allDecks(f).filter(d => d.custom && match(d) && inFold(d, fc)).sort((a, b) => ord(a.key, b.key)); }
  else { const ord = deckOrder(f); list = allDecks(f).filter(d => isFav(f, d.key) && match(d)).sort((a, b) => ord(a.key, b.key)); }
  const fc = v === 'mine' ? curFold(f) : null, gk = [v, f, B.ltier, q, fc].join('|'), oldGrid = el.querySelector('.ggrid'), keepTop = B.gKey === gk && oldGrid ? oldGrid.scrollTop : 0; B.gKey = gk;
  const shown = list, man = v === 'mine' && SEL.dsort === 'manual' && !q;   // Manual: tiles get a grip to drag (not while searching)
  const title = { lists: 'Deck lists', mine: 'My decks', favs: 'Favorites' }[v];
  const empty = q ? `No deck matches “${esc(q)}”.` : v === 'mine' ? (fc ? `No decks in ${esc(fc)} yet. Use the folder button on a deck to move it here.` : 'No saved decks yet. Build one and press Save.') : v === 'favs' ? 'No favorites yet. Tap the star on any deck to add it here.' : 'No decks in this tier.';
  const tag = d => d.custom ? `<span class="tg tt5">${esc(isNB(d.pool) ? 'No banlist' : d.kind || 'My deck')}</span>` : `<span class="tg tt${Math.max(0, tiers.indexOf(d.tier))}">${esc(TIERNAME[d.tier] || d.tier)}</span>`;
  el.innerHTML = `<div class="gpanel"><div class="ghead"><div class="gt"><div class="kick">${f === 'goat' ? 'Goat' : 'Edison'}</div><div class="gtn">${title}</div></div>
      <div class="dksearch gsearch"><svg><use href="#i-search"/></svg><input id="gQ" type="search" placeholder="Search decks" autocomplete="off" value="${esc(B.lq || '')}"></div>
      <div class="sl cr gfmt">${['goat', 'edison'].map(x => `<button class="${x === f ? 'on' : ''}" data-lf="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div>
      ${v === 'lists' ? `<div class="sl gtiers">${['all', ...tiers].map(t => `<button class="${B.ltier === t ? 'on' : ''}" data-lt="${t}">${t === 'all' ? 'All' : (TIERNAME[t] || t)}</button>`).join('')}</div>` : v === 'mine' ? `<div class="sp"></div><div class="gsortw"><span class="cap">Sort</span><div class="sl gtiers gsort">${DSORTS.map(([k, n]) => `<button class="${(SEL.dsort || 'played') === k ? 'on' : ''}" data-gs="${k}">${n}</button>`).join('')}</div></div>` : '<div class="sp"></div>'}</div>
    ${v === 'mine' ? `<div class="gfoldrow">${folderChips(f)}</div>` : ''}<div class="ggrid">${shown.length ? shown.map(d => { const kc = keyCards(f, d), ok = deckInfo(f, d).ready || (isNB(d.pool) && !deckInfo(f, d).missing.length && !deckProblems(f, d).length), fav = isFav(f, d.key);
      const isDef = d.custom && defDeck(f) === d.key;
      return `<div class="gdeck ${ok ? '' : 'off'}${isDef ? ' isdef' : ''}" data-k="${esc(d.key)}"><div class="gposter" data-a="pic" title="Change the deck picture" style="${posterBg(posterId(f, d))}">${isDef ? '<span class="gdef">Default</span>' : ''}<i class="gpic"><svg><use href="#i-pencil"/></svg></i></div>
        <div class="gmeta">${man ? '<b class="ggrip" data-grip title="Drag to move" aria-label="Drag to move"><svg><use href="#i-menu"/></svg></b>' : ''}${tag(d)}<div class="gname">${esc(d.name)}</div>${d.custom && d.desc ? `<div class="gdesc" title="${esc(d.desc)}">${esc(d.desc)}</div>` : ''}${d.versions ? verChip(d, false) : ''}<div class="gsub" ${d.versions ? 'hidden' : ''}>${d.main.length} cards${d.extra.length ? ` · ${d.extra.length} ${xl}` : ''}${d.side && d.side.length ? ` · ${d.side.length} Side` : ''}</div>
          <div class="gacts">${d.custom ? `<button class="wk sm" data-a="open">Open</button><button class="wk ic sm gpin${isDef ? ' on' : ''}" data-a="def" title="${isDef ? 'Your default deck: the Deck Builder and Choose your decks open on it. Click to unpin.' : 'Make this your default deck'}" aria-label="Default deck"><svg><use href="#i-pin"/></svg></button><button class="wk ic sm${d.folder ? ' on' : ''}" data-a="fold" title="${d.folder ? `In ${esc(d.folder)}. Move to folder` : 'Move to folder'}" aria-label="Move to folder"><svg><use href="#i-folder"/></svg></button><button class="wk ic sm" data-a="ren" title="Rename" aria-label="Rename"><svg><use href="#i-pencil"/></svg></button><button class="wk ic sm${d.desc ? ' on' : ''}" data-a="desc" title="${d.desc ? 'Edit the description' : 'Add a description'}" aria-label="Description"><svg><use href="#i-info"/></svg></button><button class="wk ic sm" data-a="copy" title="Copy" aria-label="Copy"><svg><use href="#i-copy"/></svg></button><button class="wk ic sm" data-a="del" title="Delete" aria-label="Delete"><svg><use href="#i-trash"/></svg></button>` : `<button class="wk sm" data-a="view">See list</button><button class="wk sm" data-a="build">Copy to build</button>`}</div></div>
        ${d.versions ? `<button class="dinfo gin" data-info="${esc(d.key)}" aria-label="About this version"><svg><use href="#i-info"/></svg></button>` : ''}<button class="gstar ${fav ? 'on' : ''}" data-a="fav" aria-label="${fav ? 'Remove from Favorites' : 'Add to Favorites'}">${STAR(fav)}</button></div>`; }).join('') : `<p class="gempty">${empty}</p>`}</div>
    <div class="gpager"><span><i>${list.length} ${list.length === 1 ? 'deck' : 'decks'}${fc ? ` in ${fc === '~nb' ? 'No banlist' : esc(fc)}` : ''}</i></span>${v === 'lists' && srcCredit(f) ? `<span class="tdsrc gsrc">${srcCredit(f)}</span>` : ''}</div></div>`;
  // three rows fill the panel's height (the tiles keep their 3 x 3 size); a filter change starts at the top, a star or rename keeps the spot
  const gg = el.querySelector('.ggrid'); if (gg) { gg.style.gridAutoRows = Math.max(120, Math.floor((gg.clientHeight - 32) / 3)) + 'px'; gg.scrollTop = keepTop; }
  { const fr = el.querySelector('.dfold'); if (fr) wireFold(fr, f, renderDeckGrid); }
  if (man && gg) wireGrip(gg, '.gdeck', t => t.dataset.k.slice(3), f, renderDeckGrid);
  const gi = $('#gQ'); gi.oninput = () => { B.lq = gi.value; const pos = gi.selectionStart; renderDeckGrid(); const n = $('#gQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} };
  el.onclick = async e => {
    const t = e.target.closest('[data-lt]'); if (t) { B.ltier = t.dataset.lt; S.play('click'); renderDeckGrid(); return; }
    const gs = e.target.closest('[data-gs]'); if (gs) { SEL.dsort = gs.dataset.gs; saveSel(); S.play('click'); renderDeckGrid(); if (SEL.dsort === 'manual') toast('Drag a deck by its grip to put it where you want.'); return; }
    if (e.target.closest('[data-grip]')) return;
    const fm = e.target.closest('[data-lf]'); if (fm) { if (fm.dataset.lf !== f) { B.lfmt = fm.dataset.lf; B.ltier = 'all'; S.play('click'); renderDeckGrid(); } return; }
    const vb = e.target.closest('[data-ver]'), vd = vb && allDecks(f).find(x => x.key === vb.dataset.ver); if (vd && vd.versions && vd.versions.length > 1) { e.stopPropagation(); S.play('click'); openVersions(vd, vb, () => renderDeckGrid()); return; }
    const ib = e.target.closest('[data-info]'); if (ib) { e.stopPropagation(); S.play('click'); openInfo(allDecks(f).find(x => x.key === ib.dataset.info), ib); return; }
    const card = e.target.closest('[data-k]'); if (!card) return; const d = allDecks(f).find(x => x.key === card.dataset.k) || FM[f].decks.find(x => x.name === card.dataset.k); if (!d) return;
    const a = (e.target.closest('[data-a]') || {}).dataset?.a || (d.custom ? 'open' : 'view');
    if (a === 'fav') { const on = toggleFav(f, d.key || d.name); S.play('click'); toast(on ? `${d.name} added to Favorites.` : `${d.name} removed from Favorites.`); renderDeckGrid(); return; }
    if (a === 'pic') return openPosterPick(f, d, id => { if (d.custom) { const all = MY(), m = all.find(x => 'my:' + x.id === d.key); if (!m) return; if (id) m.poster = +id; else delete m.poster; saveMY(all); if (B.deck && B.deck.id === m.id) { if (id) B.deck.poster = +id; else delete B.deck.poster; } } else setPoster(d.key, id); toast('Deck picture set.'); renderDeckGrid(); });
    if (a === 'view') { deckList(f, d, f === 'goat' ? 'Goat' : 'Edison', { sep: ' · ', tier: TIERNAME[d.tier] || d.tier, pic: () => openPosterPick(f, d, id => { setPoster(d.key, id); toast('Deck picture set.'); renderDeckGrid(); }), copy: () => gridCopy(f, d) }); return; }
    if (a === 'build') return gridCopy(f, d);
    const all = MY(), mine = d.custom ? all.find(x => 'my:' + x.id === d.key) : null; if (!mine) return;
    if (a === 'open') { if (B.dirty && B.deck && B.deck.id !== mine.id && !(await ask('Open this deck without saving the one you are building?', 'Open'))) return; B.fmt = f; B.deck = JSON.parse(JSON.stringify(mine)); B.dirty = false; S.play('click'); setBView('build'); renderBuilder(); return; }
    if (a === 'fold') return openMoveFolder(f, mine.id, e.target.closest('[data-a]'), () => renderDeckGrid());
    if (a === 'def') { const on = setDefDeck(f, d.key); S.play('click'); toast(on ? `${mine.name} is your default deck. The Deck Builder and Choose your decks open on it.` : 'No default deck now.'); renderDeckGrid(); return; }
    if (a === 'ren') { const n = await askText('Rename this deck', mine.name); if (n == null || !n.trim()) return; const old = mine.name; mine.name = n.trim().slice(0, 40); deckRenamed(mine, old); mine.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === mine.id) { B.deck.name = mine.name; B.deck.was = mine.was; } S.play('click'); renderDeckGrid(); return; }
    if (a === 'desc') { if (!(await editDesc(mine))) return; mine.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === mine.id) { if (mine.desc) B.deck.desc = mine.desc; else delete B.deck.desc; } S.play('click'); renderDeckGrid(); return; }
    if (a === 'copy') { const n = await askText('Name the copy', (mine.name + ' (copy)').slice(0, 40)); if (n == null || !n.trim()) return; const c = JSON.parse(JSON.stringify(mine)); delete c.was; c.id = Date.now().toString(36); c.name = n.trim().slice(0, 40); c.updated = Date.now(); all.push(c); saveMY(all); S.play('place'); toast(`Saved "${c.name}" to My decks.`); renderDeckGrid(); return; }
    if (a === 'del') { if (!(await ask(`Delete "${mine.name}"? This can't be undone.`, 'Delete'))) return; saveMY(all.filter(x => x.id !== mine.id)); if (B.deck && B.deck.id === mine.id) { B.deck = newDeck(f); B.dirty = false; } S.play('set'); renderDeckGrid(); return; }
  };
}
async function gridCopy(f, d) { if (B.dirty && !(await ask('Replace the deck you are building with a copy of this one?', 'Copy'))) return;
  B.fmt = f; B.deck = { ...newDeck(f), name: ('My ' + d.name).slice(0, 40), main: [...d.main], extra: [...d.extra], side: [...(d.side || [])] }; B.dirty = true; setBView('build'); renderBuilder(); toast(`${d.name} copied. Change it and Save it as your own.`); }
/* the Deck Builder's card view (Zack, 2026-11-24: "rather than the card showing up on the right when hovering... left click enlarges the card over
   the left pane where they can read it, and then have the option to add to deck with another click"): a click on a card in the pool opens it large
   over the pool with Add to deck; a click on a card in your deck opens it over your deck with Remove from deck. Right-click still adds or removes at once. */
// browsing cards in the Deck Builder plays a quiet tick (a player's ask, Dec 3: the click on every card was a bit much while browsing)
const SOFT = 0.3;
function cardZoom(id, mode, zone, quiet) {
  closeCardZoom(); const r = rec(B.fmt, id); if (!r) return; if (!quiet) S.play('click', { gain: SOFT });
  const z = document.createElement('div'); z.className = 'pn czoom ' + (mode === 'add' ? 'left' : 'right'); z.id = 'czoom';
  const paint = () => { const k = inDeck(id), lim = cardCap(r), full = mode === 'add' ? k >= lim : k <= 0, sideFull = (B.deck.side || []).length >= 15;
    const side = B.sealed ? '' : mode === 'add' ? `<button class="gb" data-z="side" ${full || sideFull ? 'disabled' : ''}>Add to Side Deck<span class="shine"></span></button>`
      : zone === 'side' ? `<button class="gb" data-z="tomain">Move to deck<span class="shine"></span></button>` : `<button class="gb" data-z="toside" ${sideFull ? 'disabled' : ''}>Move to Side Deck<span class="shine"></span></button>`;
    z.innerHTML = `${MOBILE ? '<div class="grab" aria-hidden="true"></div>' : ''}<img class="zc" alt="" src="${artUrl(id)}"><div class="zi"><h3 class="disp">${esc(r.n)}${B.sealed ? '' : `<button class="zfav${isCFav(B.fmt, id) ? ' on' : ''}" data-z="fav" aria-label="Favorite card" title="${isCFav(B.fmt, id) ? 'Remove from favorite cards' : 'Favorite card'}">${STAR(isCFav(B.fmt, id))}</button>`}</h3><div class="meta">${esc(cardMeta(r, !MOBILE))}</div>${MOBILE ? '' : statRow(r)}
      <p>${esc(cardText(B.fmt, r))}</p>
      <div class="cnt">${lim === 0 ? 'Forbidden under this banlist' : `In your deck: <b>${k}</b> of ${lim}${inSide(id) ? ` (${inSide(id)} in the Side Deck)` : ''}${r.b ? ` (${r.b === 'L' ? 'Limited' : 'Semi-Limited'})` : ''}`}</div>
      <div class="btns"><button class="gb pri" data-z="go" ${full ? 'disabled' : ''}>${mode === 'add' ? 'Add to deck' : zone === 'side' ? 'Remove from Side' : 'Remove from deck'}<span class="shine"></span></button>${side}
      <button class="gb" data-z="x">Close<span class="key">Esc</span><span class="shine"></span></button></div></div>`; };
  paint();
  // phones: the card and text scroll in .zs and the buttons stay in their own row at the bottom (Zack, 2026-11-29)
  if (MOBILE) { const zs = document.createElement('div'); zs.className = 'zs'; const btns = z.querySelector('.btns'); [...z.children].filter(c => !c.classList.contains('grab')).forEach(c => zs.appendChild(c)); z.appendChild(zs); if (btns) z.appendChild(btns); }
  z.dataset.id = id; $('#s-build').appendChild(z); if (MOBILE) sheetSwipe(z, closeCardZoom); else markReading(id);
  z.onclick = e => { const b = e.target.closest('[data-z]'); if (!b || b.disabled) return; const a = b.dataset.z; if (a === 'x') return closeCardZoom();
    if (a === 'fav') { const on = toggleCFav(B.fmt, id); S.play('click'); toast(on ? `${r.n} added to favorite cards.` : `${r.n} removed from favorite cards.`); paint(); renderPool(); return; }
    if (a === 'side') addCard(id, 'side');
    else if (a === 'toside') { if ((B.deck.side || []).length < 15) { removeCard(id, 'main'); addCard(id, 'side'); } }
    else if (a === 'tomain') { removeCard(id, 'side'); addCard(id); }
    else if (mode === 'add') addCard(id); else removeCard(id, zone === 'side' ? 'side' : 'main'); if (MOBILE) closeCardZoom(); else { paint(); markReading(id); } };  // one add or remove, then back to the list (Zack, 2026-11-24)
}
// phones: a sheet with a grab bar slides down to close (Zack, 2026-11-29: "the line at the top that allows it to be slid
// down to close"). A drag starts from the bar, or anywhere while the sheet is scrolled to its top; past 90 px (or a quick flick) it closes.
/* Every bottom sheet on phones gets the grab bar on top and swipes down to close (Zack, 2026-11-30: "add the line at the top and give
   them the swipe up and down animation. This logic should apply to other cards/panes like that that we add in the future"). They slide
   up on open and down on close through the .dlg/.pmenu/.msheet animations in css/mobile.css. Any new sheet calls phoneSheet(el, close). */
// on computers the same panels are centered popups with a close button in the corner (Zack, 2026-11-30: "their own dedicated web
// popup that makes sense for a web ui"); Esc and clicking outside still close them
function webClose(el, close) {
  if (MOBILE || !el || el.querySelector(':scope > .wx')) return;
  el.classList.add('webpop'); el.insertAdjacentHTML('afterbegin', '<button class="wx" type="button" aria-label="Close"><svg><use href="#i-x"/></svg></button>');
  el.querySelector(':scope > .wx').addEventListener('click', e => { e.stopPropagation(); S.play('click'); close(); });
}
function phoneSheet(el, close) {
  webClose(el, close);
  if (!MOBILE || !el) return; el.classList.add('psheet');
  if (!el.querySelector(':scope > .grab')) el.insertAdjacentHTML('afterbegin', '<div class="grab" aria-hidden="true"></div>');
  sheetSwipe(el, close);
}
function sheetSwipe(z, close) {
  let y0 = 0, dy = 0, t0 = 0, on = false;
  // a drag that starts on a button, a text box, or inside a list that is scrolled down does its own thing; the grab bar always drags
  const canScroll = t => { for (let n = t; n && n !== z.parentNode; n = n.parentNode) if (/auto|scroll/.test(getComputedStyle(n).overflowY) && (n.scrollTop > 0 || n.scrollHeight - n.clientHeight > n.clientHeight * 0.25)) return true; return false; };   // a list that is scrolled, or long, keeps its own drag
  const scrolled = t => { for (let n = t; n && n !== z.parentNode; n = n.parentNode) if (n.scrollTop > 0) return true; return false; };
  z.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; const fromBar = !!e.target.closest('.grab');
    /* only the grab line or the sheet's top strip (its title) drags it closed; a drag in the list below only scrolls it (a player's video,
       2026-12-03: "as soon as you scroll down, it's hard to scroll back up because then the menu drops down") */
    const top = z.getBoundingClientRect().top, fromHead = e.touches[0].clientY - top < 64 * scale;
    /* a sheet whose content doesn't scroll drags from anywhere, buttons included (a tap still taps; Zack, 2026-12-05, Test hands: "can't swipe down on this") */
    const still = !fromBar && !fromHead && !e.target.closest('textarea, input') && !canScroll(e.target);
    if (!fromBar && !still && (!fromHead || e.target.closest('button, textarea, input, select'))) return; on = true; y0 = e.touches[0].clientY; dy = 0; t0 = performance.now(); z.style.transition = 'none'; }, { passive: true });
  z.addEventListener('touchmove', e => { if (!on) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 0 && e.cancelable) e.preventDefault(); z.style.transform = `translateY(${dy}px)`; }, { passive: false });
  const end = () => { if (!on) return; on = false; const fast = dy > 40 && dy / (performance.now() - t0) > 0.6; z.style.transition = 'transform .2s ease';
    // already off screen: skip the pop-out leave animation, which ran from 110% back up to 10px and flashed the card up the screen (Zack, 2026-11-29)
    if (dy > 90 || fast) { z.style.transform = 'translateY(110%)'; setTimeout(() => { z.dataset.leaving = '1'; close(); }, 190); S.play('click'); } else z.style.transform = ''; };
  z.addEventListener('touchend', end); z.addEventListener('touchcancel', end);
}
// on computers the card pane swaps at once: the fade-out lost the pane's id, so the old card flew to the .czoom.left spot over the card
// list and faded there (Zack, 2026-12-02: "a big flash animation in the card pool... trying to load an entirely other popup")
function closeCardZoom() { const z = $('#czoom'); if (!MOBILE) markReading(null); if (z) { if (!MOBILE && cur === 'build') z.dataset.leaving = '1'; z.remove(); return true; } return false; }
// web: the card being read in the right pane is outlined wherever it shows (pool or deck)
function markReading(id) { $$('#s-build .reading').forEach(e => e.classList.toggle('reading', false)); if (id != null) $$(`#bPool [data-id="${id}"], #bDeck [data-id="${id}"]`).forEach(e => e.classList.add('reading')); }



/* the pool's right-click menu on computers (Zack, 2026-12-02: "right click when looking at a card in a card pool to give somebody the option to do
   main deck, extra deck if applicable, or side deck"): each line shows the count it changes; a line that can't take the card is dimmed */
function addMenu(id, x, y, zone) {
  if (zone) return deckMenu(id, x, y, zone);
  closeAddMenu(); const r = rec(B.fmt, id); if (!r) return; const xl = B.fmt === 'goat' ? 'Fusion' : 'Extra', ex = isExtraK(r), d = B.deck, k = inDeck(id), lim = cardCap(r), full = k >= lim;
  const into = ex ? d.extra : d.main, cap = ex ? 15 : 60, side = d.side || [];
  const line = (a, label, n, max, off) => `<button data-a="${a}" ${off ? 'disabled' : ''}>${label}<span>${n} → ${n + 1}</span></button>`;
  const m = document.createElement('div'); m.className = 'addmenu'; m.id = 'addMenu';
  m.innerHTML = `<div class="amh"><i style="background-image:url(${artUrl(id)})"></i><div><b>${esc(r.n)}</b><small>${lim === 0 ? 'Forbidden' : `In your deck: ${k} of ${lim}`}</small></div></div>
    ${line('main', `Add to ${ex ? xl : 'Main'} Deck`, into.length, cap, full || into.length >= cap)}${B.sealed ? '' : line('side', 'Add to Side Deck', side.length, 15, full || side.length >= 15)}<button data-a="read">Read card</button>`;
  $('#s-build').appendChild(m);
  const sr = stage.getBoundingClientRect(), px = (x - sr.left) / scale, py = (y - sr.top) / scale;
  m.style.left = Math.min(px + 6, 1920 - m.offsetWidth - 20) + 'px'; m.style.top = Math.min(py + 6, 1080 - m.offsetHeight - 20) + 'px';
  m.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; closeAddMenu();
    if (a === 'read') cardZoom(id, 'add'); else addCard(id, a === 'side' ? 'side' : undefined); };
  S.play('click', { gain: SOFT });
}

// a card in your deck, clicked or right-clicked (Zack, 2026-12-02): the same menu, with what you can do to that copy
function deckMenu(id, x, y, zone) {
  closeAddMenu(); const r = rec(B.fmt, id); if (!r) return; const xl = B.fmt === 'goat' ? 'Fusion' : 'Extra', ex = isExtraK(r), d = B.deck, k = inDeck(id), lim = cardCap(r), full = k >= lim;
  const side = d.side || [], inSd = zone === 'side', part = inSd ? side : ex ? d.extra : d.main, partName = inSd ? 'Side' : ex ? xl : 'Main', cap = inSd ? 15 : ex ? 15 : 60;
  const ln = (a, label, txt, off) => `<button data-a="${a}" ${off ? 'disabled' : ''}>${label}<span>${txt}</span></button>`;
  const moveTo = inSd ? (ex ? xl : 'Main') : 'Side', moveCap = inSd ? (ex ? d.extra.length >= 15 : d.main.length >= 60) : side.length >= 15;
  const m = document.createElement('div'); m.className = 'addmenu'; m.id = 'addMenu';
  m.innerHTML = `<div class="amh"><i style="background-image:url(${artUrl(id)})"></i><div><b>${esc(r.n)}</b><small>In your deck: ${k} of ${lim}</small></div></div>
    ${ln('copy', `Add a copy to ${partName}`, `${part.length} → ${part.length + 1}`, full || part.length >= cap)}${B.sealed ? '' : ln('move', `Move to ${moveTo} Deck`, '', moveCap)}${ln('rem', `Remove from ${partName}`, `${part.length} → ${part.length - 1}`, false)}<button data-a="read">Read card</button>`;
  $('#s-build').appendChild(m);
  const sr = stage.getBoundingClientRect(), px = (x - sr.left) / scale, py = (y - sr.top) / scale;
  m.style.left = Math.min(px + 6, 1920 - m.offsetWidth - 20) + 'px'; m.style.top = Math.min(py + 6, 1080 - m.offsetHeight - 20) + 'px';
  m.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; closeAddMenu();
    if (a === 'read') return cardZoom(id, 'remove', zone === 'side' ? 'side' : undefined);
    if (a === 'copy') return addCard(id, inSd ? 'side' : undefined);
    if (a === 'rem') return removeCard(id, inSd ? 'side' : 'main');
    if (a === 'move') { if (inSd) { removeCard(id, 'side'); addCard(id); } else { removeCard(id, 'main'); addCard(id, 'side'); } } };
  S.play('click', { gain: SOFT });
}
function closeAddMenu() { const m = $('#addMenu'); if (m) { m.remove(); return true; } return false; }
addEventListener('pointerdown', e => { if ($('#addMenu') && !e.target.closest('#addMenu')) closeAddMenu(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && closeAddMenu()) { e.stopImmediatePropagation(); } }, true);

/* quick add on computers (a player's request, 2026-12-02: "if the cursor is over the card pressing the number key for how many"): with the
   mouse over a card in the pool, 1, 2 or 3 adds that many copies (to the Main or Fusion/Extra Deck; hold Shift for the Side Deck);
   over a card in your deck, the number adds copies to that part of the deck */
let hoverCard = null;
document.addEventListener('mouseover', e => { if (MOBILE || cur !== 'build') return; const t = e.target.closest && e.target.closest('#bPool [data-id], #bDeck [data-id]'); hoverCard = t ? { id: t.dataset.id, pool: !!t.closest('#bPool'), side: t.dataset.s === 'side' } : null; });
addEventListener('keydown', e => {
  if (MOBILE || cur !== 'build' || (B.view && B.view !== 'build') || !hoverCard || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest && e.target.closest('input, textarea')) return; const n = +({ Digit1: 1, Digit2: 2, Digit3: 3 }[e.code] || 0); if (!n) return;
  e.preventDefault(); const id = hoverCard.id, to = hoverCard.pool ? (e.shiftKey ? 'side' : undefined) : (hoverCard.side ? 'side' : undefined);
  for (let i = 0; i < n; i++) addCard(id, to);
});


/* computers: point at a card to read it, click to add a copy (a player's request, Zack 2026-12-02: "yes try it"). Resting the mouse on a card
   in the list or your deck for a moment shows it in the card pane; it stays there until you point at another card, so the pane's own
   buttons (Remove, Move to Side Deck) can still be reached. Click adds a copy (in your deck, to that part); right-click opens the add menu
   in the list and removes from your deck; Undo steps back a misclick. */
/* computers: point at a card to read it and set its copies (Zack, 2026-12-02: mock-up B as a hover, play/mockups/add-popup/B-hover-*.jpg).
   Resting on a card in the list or your deck fills the card pane on the right and opens the counters beside the card: Main (or Fusion/
   Extra) and Side, each with − count +, and "In your deck: K of L". The pop-up stays while the mouse is on the card or on it, and closes
   once it leaves both. A click or right-click opens it at once. The 1 2 3 keys and dragging still work. Phones keep tap-to-read. */
let hpAnchor = null, hpHide = null;
function hoverPop(t, now) {
  if (MOBILE || TOUCH || !t || !t.dataset.id) return; clearTimeout(hpHide);
  const id = t.dataset.id, r = rec(B.fmt, id); if (!r) return; const inPool = !!t.closest('#bPool');
  if (now || !$('#czoom') || $('#czoom').dataset.id !== id) cardZoom(id, inPool ? 'add' : 'remove', inPool ? undefined : t.dataset.s, true);
  return;   // pointing only fills the card pane; the copy-counter pop-up is gone (Zack OK'd game-design's click spec, 2026-12-02, play/mockups/click-legend/)
  const sr = stage.getBoundingClientRect(), b = t.getBoundingClientRect();
  // which side it opens on follows the card's column (Zack, 2026-12-02: "placement... based on where the card is in the layout"): cards in
  // the left part of their list or row open it to the right, cards in the right part open it to the left, so it covers the side away from the pane's edge
  const box = (t.closest('#bPool, [data-zone]') || t.parentElement).getBoundingClientRect(), frac = (b.left + b.width / 2 - box.left) / Math.max(1, box.width);
  hpAnchor = { id, pool: inPool, flip: frac > 0.55, x1: (b.left - sr.left) / scale, x2: (b.right - sr.left) / scale, y: (b.top + b.height / 2 - sr.top) / scale };
  paintPop();
}
function paintPop() {
  if (!hpAnchor || !B.deck) return; const id = hpAnchor.id, r = rec(B.fmt, id); if (!r) return; const d = B.deck, xl = B.fmt === 'goat' ? 'Fusion' : 'Extra', ex = isExtraK(r);
  const k = inDeck(id), lim = cardCap(r), into = ex ? d.extra : d.main, side = d.side || [], nIn = into.filter(x => String(x) === String(id)).length, nSd = inSide(id);
  const full = k >= lim, lt = lim === 1 ? ' · Limited' : lim === 2 ? ' · Semi-Limited' : '';
  // cues (Zack, 2026-12-02, play/mockups/add-popup/cues-3-states.jpg): not in your deck / K of L / full, the next press lit
  const limTxt = lim === 0 ? 'Forbidden' : full ? `${k} of ${lim} · Full` : `${k} of ${lim} in deck${lt}`;
  const row = (part, label, n, total, cap) => `<div class="hpr"><b>${label}${hpAnchor.pool && !(part === 'side' && B.sealed) ? `<i class="hpk"><svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7"/>${part === 'side' ? '<path class="hpf2" d="M12 3h0a6 6 0 0 1 6 6v1h-6z"/>' : '<path class="hpf2" d="M12 3h0a6 6 0 0 0-6 6v1h6z"/>'}</svg>${part === 'side' ? 'Right-click' : 'Click'}</i>` : ''}</b><div class="hpc"><button data-hp="-" data-part="${part}" class="${n ? 'lit' : ''}" ${n ? '' : 'disabled'} aria-label="Remove a copy">−</button><em>${n}</em><button data-hp="+" data-part="${part}" ${full || total >= cap ? 'disabled' : ''} aria-label="Add a copy">+</button></div></div>`;
  let m = $('#hpop'); if (!m) { m = document.createElement('div'); m.id = 'hpop'; m.className = 'hpop'; $('#s-build').appendChild(m);
    m.addEventListener('mouseenter', () => clearTimeout(hpHide)); m.addEventListener('mouseleave', () => hidePopSoon());
    m.addEventListener('click', e => { const bt = e.target.closest('[data-hp]'); if (!bt || bt.disabled) return; const part = bt.dataset.part;
      if (bt.dataset.hp === 'x') { hpSkip = true; return closePop(); }   // the card under the mouse once it closes doesn't reopen it
      if (bt.dataset.hp === '+') addCard(hpAnchor.id, part === 'side' ? 'side' : undefined); else removeCard(hpAnchor.id, part === 'side' ? 'side' : 'main'); paintPop(); });
    m.addEventListener('contextmenu', e => e.preventDefault()); }
  m.innerHTML = `<button class="hpx" data-hp="x" aria-label="Close" title="${hpAnchor.pool ? 'Close' : 'Close (or click the card)'}"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button><div class="hpl${full && lim ? ' full' : ''}">${limTxt}</div>${row('main', ex ? xl : 'Main', nIn, into.length, ex ? 15 : 60)}${B.sealed ? '' : row('side', 'Side', nSd, side.length, 15)}`;
  const w = m.offsetWidth || 190, h = m.offsetHeight || 120, right = hpAnchor.flip ? hpAnchor.x1 - 10 - w < 20 : hpAnchor.x2 + 10 + w < 1900;
  m.classList.toggle('lft', !right); m.style.left = (right ? hpAnchor.x2 + 6 : hpAnchor.x1 - 6 - w) + 'px'; m.style.top = Math.max(120, Math.min(1080 - h - 20, hpAnchor.y - h / 2)) + 'px';
  m.style.setProperty('--ny', (hpAnchor.y - parseFloat(m.style.top)) + 'px');
}
// closes almost at once once the mouse is off the card and the pop-up (Zack, 2026-12-02: "needs to disappear instantly"); 90 ms only bridges the gap between them
function hidePopSoon() { clearTimeout(hpHide); hpHide = setTimeout(closePop, 90); }
function closePop() { const m = $('#hpop'); if (m) m.remove(); hpAnchor = null; popEl = null; }
/* Zack, 2026-12-02 ("lets go with hover in deck build"): resting on a card opens the small counters beside it; they close at once when the
   mouse leaves the card and the pop-up. Clicks in the list are quick adds (left: Main or Fusion/Extra, right: Side). */
let popEl = null, hpSkip = false;
function clickPop(t) { if (MOBILE || TOUCH) return; if ($('#hpop') && hpAnchor && hpAnchor.id === t.dataset.id && !hpAnchor.pool) { closePop(); return; } closePop(); popEl = t; hoverPop(t, true); }   // a click on a deck card closes its open pop-up
(function builderHover() {
  let tm = null, onKey = null;
  document.addEventListener('mouseover', e => { if (MOBILE || TOUCH || cur !== 'build' || (B.view && B.view !== 'build')) return;
    if (e.target.closest && e.target.closest('#hpop')) { clearTimeout(tm); clearTimeout(hpHide); return; }
    const t = e.target.closest && e.target.closest('#bPool [data-id], #bDeck [data-id]');
    if (!t) { clearTimeout(tm); onKey = null; if ($('#hpop')) hidePopSoon(); markReading(null); return; }   // off a card: its outline goes too (Zack, 2026-12-02)
    const key = t.dataset.id + (t.closest('#bPool') ? 'p' : t.dataset.s || 'm'); if (key === onKey) { clearTimeout(hpHide); return; } onKey = key; clearTimeout(tm); markReading(null);
    if (hpSkip) { hpSkip = false; return; }
    if ($('#hpop')) hidePopSoon();
    tm = setTimeout(() => { if (t.isConnected && onKey === key) hoverPop(t); }, 220); });
  document.addEventListener('mousedown', e => { if (!$('#hpop')) return; if (e.target.closest && e.target.closest('#hpop, #bPool [data-id], #bDeck [data-id]')) return; closePop(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#hpop')) { closePop(); e.stopPropagation(); } }, true);
  // the pane redraws after every change; the pop-up keeps its spot and its numbers follow
  const re = () => { if ($('#hpop')) paintPop(); };
  for (const sel of ['#bDeck', '#bPool']) new MutationObserver(re).observe($(sel), { childList: true });
})();
/* drag and drop in the Deck Builder (Zack, 2026-11-24: "support drag and dropping for both adding and removing, which skips the enlarge and add steps"):
   drag a card from the pool onto your deck to add it, or from your deck onto the pool to remove it. Bound once; the panes keep their elements. */
(function builderDrag() {
  const pool = $('#bPool'), deck = $('#bDeck'); let drag = null, hot = null;
  const zoneOk = (zone, id) => { const r = rec(B.fmt, id), ex = isExtraK(r); return zone === 'side' ? !B.sealed : zone === 'extra' ? ex : zone === 'main' ? !ex : false; };
  const label = z => z === 'side' ? 'Side Deck' : z === 'extra' ? (B.fmt === 'goat' ? 'Fusion' : 'Extra') + ' Deck' : 'Main Deck';
  const setHot = z => { if (hot === z) return; hot = z; $$('#bDeck [data-zone]').forEach(el => { el.classList.toggle('hot', el.dataset.zone === z); const l = el.querySelector(':scope > .dzl'); if (l) l.remove(); if (el.dataset.zone === z) el.insertAdjacentHTML('beforeend', `<div class="dzl">${drag.from === 'pool' ? 'Add to' : 'Move to'} ${label(z)}</div>`); }); };
  const start = (from) => e => { const t = e.target.closest('[data-id]'); if (!t) return; closeCardZoom(); closeAddMenu(); closePop(); drag = { id: t.dataset.id, from, src: from === 'deck' ? (t.closest('[data-zone]') || {}).dataset?.zone : null };
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.dataset.id); const img = t.querySelector('img'); if (img) e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2);
    t.classList.add('dragging'); if (from === 'deck') pool.classList.add('droppable');
    $$('#bDeck [data-zone]').forEach(el => el.classList.toggle('nogo', !zoneOk(el.dataset.zone, drag.id) || el.dataset.zone === drag.src)); };
  const end = e => { const t = e.target.closest && e.target.closest('[data-id]'); if (t) t.classList.remove('dragging'); pool.classList.remove('droppable', 'over'); deck.classList.remove('droppable', 'over');
    $$('#bDeck [data-zone]').forEach(el => { el.classList.remove('hot', 'nogo'); const l = el.querySelector(':scope > .dzl'); if (l) l.remove(); }); drag = null; hot = null; };
  deck.addEventListener('dragover', e => { if (!drag) return; const z = (e.target.closest && e.target.closest('[data-zone]') || {}).dataset?.zone;
    if (!z || !zoneOk(z, drag.id) || z === drag.src) { setHot(null); return; } e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setHot(z); });
  deck.addEventListener('dragleave', e => { if (!deck.contains(e.relatedTarget)) setHot(null); });
  deck.addEventListener('drop', e => { if (!drag) return; const z = (e.target.closest && e.target.closest('[data-zone]') || {}).dataset?.zone; if (!z || !zoneOk(z, drag.id) || z === drag.src) return; e.preventDefault();
    const id = drag.id, from = drag.from, src = drag.src; end(e);
    if (from === 'pool') return addCard(id, z === 'side' ? 'side' : undefined);
    if (z === 'side') { if ((B.deck.side || []).length >= 15) { S.play('error'); toast('The Side Deck holds at most 15 cards.'); return; } removeCard(id, 'main'); addCard(id, 'side'); }
    else { removeCard(id, 'side'); addCard(id); } });
  pool.addEventListener('dragstart', start('pool')); deck.addEventListener('dragstart', start('deck'));
  pool.addEventListener('dragend', end); deck.addEventListener('dragend', end);
  pool.addEventListener('dragover', e => { if (!drag || drag.from !== 'deck') return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; pool.classList.add('over'); });
  pool.addEventListener('dragleave', e => { if (!pool.contains(e.relatedTarget)) pool.classList.remove('over'); });
  pool.addEventListener('drop', e => { if (!drag || drag.from !== 'deck') return; e.preventDefault(); const id = drag.id, src = drag.src; end(e); removeCard(id, src === 'side' ? 'side' : 'main'); });
})();

/* touch drag in the Deck Builder (Zack, 2026-11-24: touch): phones and tablets have no HTML drag and drop, so holding a card
   for a moment picks it up (a quick swipe still scrolls the list), it follows your finger, and letting go over the other
   pane adds or removes it, the same as a mouse drag. */
(function builderTouchDrag() {
  scrolledAt = 0;
  const pool = $('#bPool'), deck = $('#bDeck'); let hold = null, drag = null;
  const paneAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && (el.closest('#bPool') || el.closest('#bDeck')); };
  const block = e => { if (drag) e.preventDefault(); };   // only while dragging: otherwise scrolling never waits on us (Zack, 2026-11-29: "scrolling is choppy")
  const cancel = () => { if (hold) clearTimeout(hold.t); hold = null; document.removeEventListener('touchmove', block); if (drag) { drag.g.remove(); drag.src.classList.remove('dragging'); pool.classList.remove('droppable', 'over'); deck.classList.remove('droppable', 'over'); } drag = null; };
  const startHold = from => e => {
    if (e.touches.length !== 1) return cancel(); const t = e.target.closest('[data-id]'); if (!t) return;
    if (performance.now() - scrolledAt < 250) { touchStopped = true; return; } touchStopped = false;
    const p0 = e.touches[0]; hold = { x: p0.clientX, y: p0.clientY, t: setTimeout(() => {
      closeCardZoom(); const g = document.createElement('div'); g.className = 'tdrag'; g.style.backgroundImage = `url(${artUrl(t.dataset.id)})`;
      const s = toStage({ clientX: hold.x, clientY: hold.y }); g.style.left = s.x + 'px'; g.style.top = s.y + 'px'; stage.appendChild(g);
      drag = { id: t.dataset.id, from, g, src: t, side: t.dataset.s === 'side' }; t.classList.add('dragging'); (from === 'pool' ? deck : pool).classList.add('droppable');
      document.addEventListener('touchmove', block, { passive: false });
      S.play('hover', { gain: SOFT / 2, rate: .75 }); if (navigator.vibrate) navigator.vibrate(15); }, 260) };   // softer, lower pick-up tick (a player's report, Dec 5)
  };
  const move = e => {
    if (!hold && !drag) return; const p = e.touches[0];
    if (!drag) { if (Math.hypot(p.clientX - hold.x, p.clientY - hold.y) > 10) cancel(); return; }
    const s = toStage(p); drag.g.style.left = s.x + 'px'; drag.g.style.top = s.y + 'px';
    const target = drag.from === 'pool' ? deck : pool; target.classList.toggle('over', paneAt(p.clientX, p.clientY) === target);
  };
  const end = e => {
    if (!drag) return cancel(); const p = e.changedTouches[0], d = drag, over = paneAt(p.clientX, p.clientY); cancel();
    const toSide = (() => { const el = document.elementFromPoint(p.clientX, p.clientY); return !!(el && el.closest('.sidez')); })();
    if (d.from === 'pool' && over === deck) addCard(d.id, toSide ? 'side' : null); else if (d.from === 'deck' && over === pool) removeCard(d.id, d.side ? 'side' : 'main');
    e.preventDefault();
  };
  for (const [el, from] of [[pool, 'pool'], [deck, 'deck']]) {
    el.addEventListener('touchstart', startHold(from), { passive: true }); el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('scroll', () => { scrolledAt = performance.now(); if (!drag) cancel(); }, { passive: true });
    el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', cancel);
  }
  // a long press would also bring up the browser's own menu or a right-click: neither belongs here
  for (const el of [pool, deck]) el.addEventListener('contextmenu', e => { if (TOUCH) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
})();

/* Add to home screen, phones only (Zack, 2026-11-25: "on mobile only is it possible to add a one click 'add to home screen' button?").
   Android's Chrome hands us an install prompt (beforeinstallprompt), so one tap installs; iPhones allow no website to do that, so the
   same button shows the two steps (Share, then Add to Home Screen). Hidden once the game is opened from the home screen. */
(function addToHome() {
  const b = $('#a2hs'); let evt = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const upd = () => { b.hidden = !PHONE || installed() || localStorage.getItem('lrplay:a2hs') === 'done'; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; upd(); updI(); });
  addEventListener('appinstalled', () => { localStorage.setItem('lrplay:a2hs', 'done'); localStorage.setItem('lrplay:installed', '1'); upd(); updI(); toast(PHONE ? 'Learn Retro Play is on your home screen.' : 'Learn Retro Play is installed. Open it from your Dock, Start menu or apps.'); });
  /* Install app on computers (v1.92, spec install-app.md, option A): a key at the left of the home top bar. Chrome and Edge get the
     browser's own install box (the held beforeinstallprompt); Safari on Mac 17+ gets the Add to Dock steps; Firefox can't install, so no key */
  const ib = $('#instTop'), ua = navigator.userAgent;
  const coarse = matchMedia('(pointer: coarse)').matches || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const fakeSaf = /[?&]safmac\b/.test(location.search);   // ?safmac: test the Safari steps from another browser
  const chromium = !fakeSaf && /Chrome\/|Edg\//.test(ua) && !/Firefox|FxiOS/.test(ua), safMac = fakeSaf || (!chromium && /Macintosh/.test(ua) && +((/Version\/(\d+)/.exec(ua) || [])[1] || 0) >= 17);
  const inApp = () => installed() || matchMedia('(display-mode: window-controls-overlay)').matches || matchMedia('(display-mode: minimal-ui)').matches;
  // Chrome and Edge: the key shows only while the browser holds an install prompt, so a click always opens the install box right there (Zack,
  // 2026-12-07: "i liked the other one where it prompted the download right there"). Chrome offers the prompt again after the app is removed.
  function updI() { if (ib) ib.hidden = !V192 || PHONE || coarse || inApp() || !(safMac || (chromium && evt)); }
  updI();
  if (ib) ib.onclick = async () => {
    S.unlock(); S.play('click');
    if (evt) { const e0 = evt; evt = null; updI(); try { await e0.prompt(); const r = await e0.userChoice.catch(() => null); if (r && r.outcome === 'accepted') { localStorage.setItem('lrplay:installed', '1'); updI(); } return; } catch (e) {} }   // a refused prompt falls back to the steps
    const st = (n, icon, h) => `<div class="instep"><b>${n}</b><span>${h}</span><svg><use href="#i-${icon}"/></svg></div>`;
    const how = safMac ? st(1, 'filemenu', 'In Safari’s menu bar at the top of the screen, click <b>File</b>.') + st(2, 'dock', 'Click <b>Add to Dock</b>, then <b>Add</b>.') + st(3, 'mdown', 'Open <b>Learn Retro Play</b> from your Dock or Launchpad.')
      : st(1, 'mdown', 'Click the <b>install icon</b> at the right end of the address bar, then <b>Install</b>.') + st(2, 'dock', 'Open <b>Learn Retro Play</b> from your Dock, Start menu or apps.');
    const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 60;
    const p = document.createElement('div'); p.className = 'pn dlg instdlg';
    p.innerHTML = `<h3 class="disp">Install the app</h3><p class="instln">Learn Retro Play opens in its own window ${safMac ? 'from your Dock' : 'on your computer'}, like an app. Free, nothing to download, and your decks and stats come with it.</p>${how}${chromium && localStorage.getItem('lrplay:installed') === '1' ? '<p class="instln">Already installed? Open it from your Dock, Start menu or apps. If you removed it, reload this page and press Install app again.</p>' : ''}<div class="btns"><button class="gb pri" data-ok>Got it<span class="shine"></span></button></div>`;
    const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.querySelector('[data-ok]').onclick = () => { S.play('click'); close(); };
    $('#stage').append(v, p); };
  // the offline helper (sw.js) on the real sites only: never on localhost, where it could hide edits
  if ('serviceWorker' in navigator && V192 && /^(preview-)?play\.learnretro\.com$/.test(location.hostname)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  upd();
  const ios = /[?&]ios\b/.test(location.search) || /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  b.onclick = async () => {
    S.unlock(); S.play('click');
    if (evt) { evt.prompt(); const r = await evt.userChoice.catch(() => null); evt = null; if (r && r.outcome === 'accepted') { localStorage.setItem('lrplay:a2hs', 'done'); upd(); } return; }
    // the share sheet a website can open leaves out Add to Home Screen (on Zack's iPhone it offered Ask Gemini instead; 2026-11-25), so the
    // guide walks through the browser's own menu: Share, View More, Add to Home Screen. Chrome on iPhone and Safari name it the same way.
    const step = (n, icon, html) => `<div class="a2step"><b>${n}</b><span>${html}</span>${icon ? `<svg><use href="#i-${icon}"/></svg>` : ''}</div>`;
    const chromeIOS = /CriOS/.test(navigator.userAgent);
    const how = ios
      ? (chromeIOS ? step(1, 'share', 'Tap the <b>Share</b> button next to the address bar.')
                   : step(1, 'share', 'Tap <b>Share</b> in Safari’s toolbar. On newer iPhones, tap the <svg class="ii"><use href="#i-safmenu"/></svg> button to the left of the address bar, then <b>Share</b>.'))
        + step(2, 'viewmore', 'Tap <b>View More</b> and scroll down the list.') + step(3, 'addhome', 'Tap <b>Add to Home Screen</b>, then <b>Add</b>.')
      : step(1, 'dots', 'Open your browser’s menu, the three dots by the address bar.') + step(2, 'addhome', 'Tap <b>Install app</b> or <b>Add to Home screen</b>.');
    const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 60;
    const p = document.createElement('div'); p.className = 'pn dlg a2dlg'; p.style.zIndex = 61;
    p.innerHTML = `<h3 class="disp">Add to home screen</h3><div class="sub">Learn Retro Play opens full screen from its own icon, like an app. Free, nothing to download.</div>${how}<div class="btns"><button class="gb pri" data-x>Got it<span class="shine"></span></button></div>`;
    stage.append(v, p); const close = () => { v.remove(); p.remove(); S.play('click'); }; v.onclick = close; p.querySelector('[data-x]').onclick = close;

  };
})();

/* full screen on touch screens that allow it (Android); on an iPhone, Add to Home Screen opens the game full screen */
(function fullBtn() {
  const b = $('#gFull'); const can = TOUCH && document.fullscreenEnabled && document.documentElement.requestFullscreen;
  if (!can) return; const upd = () => { b.hidden = !!document.fullscreenElement; }; upd();
  document.addEventListener('fullscreenchange', upd);
  b.onclick = () => { S.play('click'); document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); };
})();

/* full screen on the web (Zack, 2026-12-01: "on web we should offer a full screen mode, with one button... so its clear its available";
   picked B and C): a button under the home menu and one in the duel's tool row, plus the F key anywhere; both hide while full screen */
(function webFull() {
  if (TOUCH || !document.fullscreenEnabled || !document.documentElement.requestFullscreen) return;
  const btns = [$('#fsHome'), $('#tFull'), $('#fsTop')], upd = () => { for (const b of btns) if (b) b.hidden = !!document.fullscreenElement; };
  const go = () => { S.unlock(); S.play('click'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('Your browser blocked full screen.')); };
  /* every other screen gets the same key in its top-right corner (Zack, 2026-12-02: "a full screen option in the corner of every screen if
     on web and not in full screen"); home has it in its header and the duel in its tool row, so the corner key skips those two */
  const fc = document.createElement('button'); fc.id = 'fsCorner'; fc.className = 'fsc'; fc.innerHTML = `<svg><use href="#i-full"/></svg>Full screen<kbd>${keyTag('full')}</kbd>`; for (const k of document.querySelectorAll('#fsTop kbd, #fsBtn .key')) k.textContent = keyTag('full'); fc.onclick = go; stage.appendChild(fc);
  btns.push(fc); const upd2 = upd; window.__fsUpd = () => { upd2(); fc.hidden = !!document.fullscreenElement || ['title', 'duel', 'load'].includes(cur); };
  $('#fsBtn').onclick = go; $('#tFull').onclick = go; $('#fsTop').onclick = go; document.addEventListener('fullscreenchange', window.__fsUpd); window.__fsUpd();
  addEventListener('keydown', e => { if (keyIs(e, 'full') && !$('#kpick') && !(cur === 'deck' && keyNorm(e.key) === 'l') && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) go(); });
})();

/* My decks (Zack, 2026-11-24: "a rename and delete option"; no scroll bar): open, rename or delete each saved deck in this format */
// the phone My decks before 1.92 (the live game until 1.92 ships)
function myDecksDialogOld(f) {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 59; const p = document.createElement('div'); p.className = 'pn dlg mydecks'; p.style.zIndex = 60;
  const paint = () => { const ord = deckOrder(f), fc = curFold(f), list = MY().filter(x => x.fmt === f && inFold(x, fc)).sort((a, b) => ord('my:' + a.id, 'my:' + b.id));
    const so = SEL.dsort || 'played', man = so === 'manual';
    p.innerHTML = `<h3 class="disp">My decks</h3><div class="mdfold">${folderChips(f)}</div><div class="mdsort"><span class="cap">Sort</span>${DSORTS.map(([k, n, sh]) => `<button class="dfc ${so === k ? 'on' : ''}" data-sort="${k}" title="${n}"><span>${MOBILE ? sh : n}</span></button>`).join('')}${man && !MOBILE ? '<span class="dfhint">Drag the grip to move a deck</span>' : ''}</div><div class="mdl ${man ? 'man' : ''}">${list.length ? list.map(x => `<div class="mdr" data-id="${esc(x.id)}">${man ? '<b class="mdgrip" data-grip title="Drag to move" aria-label="Drag to move"><svg><use href="#i-menu"/></svg></b>' : ''}<button class="gb wide" data-a="open"><span class="mdnm"><span class="lbl">${esc(x.name)}</span>${isNB(x.pool) ? '<span class="mdd">No banlist</span>' : x.desc ? `<span class="mdd">${esc(x.desc)}</span>` : ''}</span><span class="mute">${x.main.length} cards</span><span class="shine"></span></button>
      <button class="gb sm mdfld ${x.folder ? 'in' : ''}" data-a="fold" aria-label="Move to folder"><svg><use href="#i-folder"/></svg><span class="shine"></span></button><button class="gb sm mdfav ${isFav(f, 'my:' + x.id) ? 'on' : ''}" data-a="fav" aria-label="Favorite">${STAR(isFav(f, 'my:' + x.id))}<span class="shine"></span></button><button class="gb sm mdpin ${defDeck(f) === 'my:' + x.id ? 'on' : ''}" data-a="def" aria-label="Default deck"><svg><use href="#i-pin"/></svg><span class="shine"></span></button><button class="gb sm" data-a="copy">Copy<span class="shine"></span></button><button class="gb sm" data-a="ren">Rename<span class="shine"></span></button><button class="gb sm mddsc ${x.desc ? 'on' : ''}" data-a="desc" aria-label="Description" title="${x.desc ? 'Edit the description' : 'Add a description'}"><svg><use href="#i-info"/></svg><span class="shine"></span></button><button class="gb sm" data-a="del">Delete<span class="shine"></span></button></div>`).join('') : `<p class="mute">${fc ? `No decks in ${esc(fc)} yet. Tap the folder button on a deck to move it here.` : 'No saved decks yet.'}</p>`}</div>
      <div class="btns"><button class="gb" data-a="x">Close<span class="shine"></span></button></div>`;
    const fr = p.querySelector('.dfold'); if (fr) wireFold(fr, f, paint); if (man) wireGrip(p.querySelector('.mdl'), '.mdr', r => r.dataset.id, f, paint); };
  paint(); stage.append(v, p); const close = () => { v.remove(); p.remove(); };
  v.onclick = close;
  p.onclick = async e => { const sb = e.target.closest('[data-sort]'); if (sb) { SEL.dsort = sb.dataset.sort; saveSel(); S.play('click'); return paint(); }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'x') return close();
    const id = b.closest('[data-id]').dataset.id, all = MY(), d = all.find(x => x.id === id); if (!d) return;
    if (a === 'fold') return openMoveFolder(f, id, b, paint);
    if (a === 'def') { const on = setDefDeck(f, 'my:' + id); S.play('click'); toast(on ? `${d.name} is your default deck.` : 'No default deck now.'); paint(); return; }
    if (a === 'open') { if (B.dirty && B.deck && B.deck.id !== id && !(await ask('Open this deck without saving the one you are building?', 'Open'))) return; close(); B.deck = JSON.parse(JSON.stringify(d)); B.dirty = false; S.play('click'); renderBuilder(); }
    // favorite your own decks and copy one to make a variation (a player's request, 2026-12-01)
    if (a === 'fav') { const on = toggleFav(f, 'my:' + id); S.play('click'); toast(on ? 'Added to Favorites.' : 'Removed from Favorites.'); return paint(); }
    if (a === 'desc') { if (!(await editDesc(d))) return; d.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === id) { if (d.desc) B.deck.desc = d.desc; else delete B.deck.desc; renderDeckSide(); } S.play('click'); return paint(); }
    if (a === 'copy') { const n = await askText('Name the copy', (d.name + ' (copy)').slice(0, 40)); if (n == null || !n.trim()) return;
      const c = JSON.parse(JSON.stringify(d)); delete c.was; c.id = Date.now().toString(36); c.name = n.trim().slice(0, 40); c.updated = Date.now(); all.push(c); saveMY(all); S.play('place'); toast(`Saved "${c.name}" to My decks.`); return paint(); }
    if (a === 'ren') { const n = await askText('Rename this deck', d.name); if (n == null || !n.trim()) return; const old = d.name; d.name = n.trim().slice(0, 40); deckRenamed(d, old); d.updated = Date.now(); saveMY(all); if (B.deck && B.deck.id === id) { B.deck.name = d.name; B.deck.was = d.was; renderDeckSide(); } S.play('click'); paint(); }
    if (a === 'del') { if (!(await ask(`Delete "${d.name}"? This can't be undone.`, 'Delete'))) return; saveMY(all.filter(x => x.id !== id)); if (B.deck && B.deck.id === id) { B.deck = newDeck(f); B.dirty = false; renderBuilder(); } S.play('set'); paint(); }
  };
}
/* Manual sort: press the grip and drag a deck onto another to swap the two (mouse or finger), in the My decks sheet (rows) or the gallery (tiles). Only the
   decks shown move; their new order is written as d.ord on every deck of this format, so a folder's order and the full list agree. */
function wireGrip(box, sel, idOf, f, paint) {
  box.addEventListener('pointerdown', e => { const g = e.target.closest('[data-grip]'); if (!g || !box.contains(g)) return; e.preventDefault(); e.stopPropagation(); const it = g.closest(sel); it.classList.add('drag'); S.play('click');
    const grid = getComputedStyle(box).display === 'grid';
    let tgt = null;   // like a card album (a Discord ask, Dec 7): drop a deck on another and the two swap places; nothing else moves
    const move = ev => { it.style.pointerEvents = 'none'; const over = document.elementFromPoint(ev.clientX, ev.clientY), t = over && over.closest(sel); it.style.pointerEvents = '';
      const nt = t && t !== it && box.contains(t) ? t : null; if (nt !== tgt) { if (tgt) tgt.classList.remove('swapt'); tgt = nt; if (tgt) tgt.classList.add('swapt'); }
      const b = box.getBoundingClientRect(); if (ev.clientY < b.top + 40) box.scrollTop -= 14; else if (ev.clientY > b.bottom - 40) box.scrollTop += 14; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); it.classList.remove('drag');
      if (!tgt) return; tgt.classList.remove('swapt'); const mk = document.createComment(''); box.replaceChild(mk, tgt); box.replaceChild(tgt, it); box.replaceChild(it, mk);
      const shown = [...box.querySelectorAll(sel)].map(idOf), all = MY(), ord = deckOrder(f), mine = all.filter(x => x.fmt === f).sort((a, b) => ord('my:' + a.id, 'my:' + b.id));
      const set = new Set(shown); let k = 0; const seq = mine.map(x => set.has(x.id) ? shown[k++] : x.id);
      seq.forEach((id, i) => { const d = all.find(x => x.id === id); if (d) d.ord = i; }); saveMY(all); S.play('place'); paint(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); });   // on the window: moving the tile in the page drops its pointer capture
}
function askText(title, value, ph = '', o = {}) {   // o.area: a wrapping box for longer text (the deck description), o.max: its length
  return new Promise(res => {
    const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg'; p.style.zIndex = 70;
    p.innerHTML = `<h3 class="disp" style="font-size:28px">${esc(title)}</h3>${o.area ? `<textarea class="inp tinp tarea" rows="3" maxlength="${o.max || 140}" placeholder="${esc(ph)}">${esc(value)}</textarea>${o.sub ? `<p class="sub">${esc(o.sub)}</p>` : ''}` : `<input class="inp tinp" maxlength="40" value="${esc(value)}" placeholder="${esc(ph)}">`}<div class="btns"><button class="gb" data-n>Cancel<span class="shine"></span></button><button class="gb pri" data-y>Save<span class="shine"></span></button></div>`;
    stage.append(v, p); const inp = p.querySelector('input,textarea'); inp.focus(); inp.select();
    const done = r => { v.remove(); p.remove(); res(r); };
    v.onclick = () => done(null); inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); done(inp.value); } if (e.key === 'Escape') done(null); };
    p.onclick = e => { if (e.target.closest('[data-y]')) done(inp.value); else if (e.target.closest('[data-n]')) done(null); };
  });
}

// a new deck's first save: its name and a folder to put it in, or a new folder made right there (Zack, 2026-12-07: "when theyre naming the deck,
// they should have the option pick a folder to save it to, or create a new folder"). Resolves { name, folder } or null.
function nameDeckDlg(f, value, cur) {
  return new Promise(res => {
    const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg ndlg'; p.style.zIndex = 70;
    let pick = cur || '', fresh = ''; const fs = () => [...FOLDERS(f), ...(fresh && !FOLDERS(f).includes(fresh) ? [fresh] : [])];
    const chips = () => `<button class="dfc ${pick ? '' : 'on'}" data-fp=""><span>No folder</span></button>${fs().map(x => `<button class="dfc ${pick === x ? 'on' : ''}" data-fp="${esc(x)}"><svg><use href="#i-folder"/></svg><span>${esc(x)}</span></button>`).join('')}<button class="dfc dfnew" data-fn><svg><use href="#i-folder-plus"/></svg><span>New folder</span></button>`;
    p.innerHTML = `<h3 class="disp" style="font-size:28px">Name your deck</h3><input class="inp tinp" maxlength="40" value="${esc(value)}" placeholder="e.g. My Goat Control">
      <div class="nfcap">Save it in a folder</div><div class="nfold">${chips()}</div><div class="nfnew" hidden><input class="inp" maxlength="30" placeholder="Folder name"><button class="gb" data-fa>Add</button></div>
      <div class="btns"><button class="gb" data-n>Cancel</button><button class="gb pri" data-y>Save<span class="shine"></span></button></div>`;
    stage.append(v, p); const inp = p.querySelector('.tinp'), row = p.querySelector('.nfold'), nw = p.querySelector('.nfnew'), ni = nw.querySelector('input'); inp.focus(); inp.select();
    const paint = () => { row.innerHTML = chips(); };
    const addNew = () => { const n = ni.value.trim().slice(0, 30); if (!n) { ni.focus(); return; } fresh = n; pick = n; nw.hidden = true; ni.value = ''; paint(); S.play('place'); };
    const done = r => { v.remove(); p.remove(); res(r); };
    v.onclick = () => done(null);
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done({ name: inp.value, folder: pick }); } if (e.key === 'Escape') done(null); };
    ni.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); addNew(); } if (e.key === 'Escape') { nw.hidden = true; inp.focus(); } };
    p.onclick = e => { const c = e.target.closest('[data-fp]'); if (c) { pick = c.dataset.fp; S.play('click'); paint(); return; }
      if (e.target.closest('[data-fn]')) { nw.hidden = false; ni.focus(); S.play('click'); return; }
      if (e.target.closest('[data-fa]')) { addNew(); return; }
      if (e.target.closest('[data-y]')) done({ name: inp.value, folder: pick }); else if (e.target.closest('[data-n]')) done(null); };
  });
}
// a deck's short description (a player's Discord suggestion, Dec 7): to tell versions of a deck apart and note why cards are in it
async function editDesc(d) { const t = await askText('Deck description', d.desc || '', 'e.g. Plant version with 3 Brionac, sided for Blackwings', { area: true, max: 140, sub: 'A short note to tell your decks apart. It shows under the name in My decks.' });
  if (t == null) return false; const v = t.trim().replace(/\s+/g, ' ').slice(0, 140); if (v) d.desc = v; else delete d.desc; return true; }
function builderDesc() { const d = B.deck; editDesc(d).then(ch => { if (!ch) return; B.dirty = true; S.play('click'); renderDeckSide(); toast(d.desc ? 'Description added. Save to keep it.' : 'Description removed. Save to keep it.'); }); }

/* the first save shows where decks live (Zack, 2026-11-24: "a popup notice... where they have to say 'ok' and a 'do not show me this again' checkbox") */
function saveNotice() {
  if (localStorage.getItem('lrplay:savenote') === 'off') return;
  if (ACCT.st().uid) return;   // signed in: decks save to the account, so the toast's "Saved" is all they need (Zack, 2026-12-07: "this should only show if someone is not signed in")
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg snote'; p.style.zIndex = 70;
  p.innerHTML = `<h3 class="disp">Saved in this browser</h3><p>Your decks, stats and settings are saved in this browser on this device. Clearing cookies and site data deletes them, and they don't carry over to another browser or device.</p>
    <label class="chk"><input type="checkbox" id="snOff"><span></span>Don't show this again</label><div class="btns"><button class="gb pri" data-ok>OK<span class="shine"></span></button></div>`;
  stage.append(v, p);
  p.querySelector('[data-ok]').onclick = () => { if (p.querySelector('#snOff').checked) localStorage.setItem('lrplay:savenote', 'off'); v.remove(); p.remove(); S.play('click'); };
}

/* Your deck toolbar, option B with C's tools (Zack, 2026-12-02: "lets build B and add the C features", play/mockups/deck-toolbar/):
   the name with a rename pencil and the save status under it; Undo, Redo, one Deck menu (New deck, Start from a deck, Duplicate, Rename,
   Import a list, Export a list, Clear all cards, Delete deck) and Save. Sort, Test hand and Stats sit on the Main Deck line. */
function closeDkMenu() { const m = $('#dkMenu'); if (m) m.remove(); }
// phones: a menu as a bottom sheet (grab line, swipe down to close), one big row per choice with a line saying what it does
function phoneMenu(title, items, run) {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 79; const p = document.createElement('div'); p.className = 'pn dlg msheet pmenu2'; p.style.zIndex = 80;
  p.innerHTML = `<h3>${esc(title)}</h3>${items.map(x => x === '-' ? '<i></i>' : `<button data-a="${x[0]}" class="${x[4] ? 'red' : ''}"><svg><use href="#i-${x[1]}"/></svg><span><b>${x[2]}</b>${x[3] ? `<small>${x[3]}</small>` : ''}</span></button>`).join('')}`;
  stage.append(v, p); const done = () => { v.remove(); p.remove(); }; v.onclick = done; phoneSheet(p, done);
  p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; done(); S.play('click'); run(b.dataset.a); });
}
function dkAction(a) {
  if (a === 'new') $('#bNew').click(); else if (a === 'copy') $('#bCopy').click(); else if (a === 'del') $('#bDel').click(); else if (a === 'fav') $('#bFav').click(); else if (a === 'mine') $('#bMine').click();
  else if (a === 'ren') { const n = $('#bName'); n.focus(); n.select(); }
  else if (a === 'pic') deckPicture();
  else if (a === 'desc') builderDesc();
  else if (a === 'dup') { const d = B.deck; B.deck = { ...newDeck(B.fmt), name: (d.name + ' (copy)').slice(0, 40), main: [...d.main], extra: [...d.extra], side: [...(d.side || [])] }; B.dirty = true; renderBuilder(); toast('Copy made. Save it to keep it.'); }
  else if (a === 'clr') clearDeck(); else if (a === 'imp') importDeck(); else if (a === 'exp') exportDeck();
}
function deckPicture() { const d = B.deck; if (!d.main.length && !d.extra.length) { toast('Add cards first, then pick one as the picture.'); return; }
  openPosterPick(B.fmt, { ...d, custom: true }, id => { if (id) d.poster = +id; else delete d.poster; B.dirty = true; renderBuilder(); toast('Picture set. Save to keep it.'); }); }
function openDkMenu() {
  if (MOBILE) return phoneMenu('Deck', [['fav', 'star', 'Favorites'], ['mine', 'cards', 'My decks'], '-', ['new', 'plus', 'New deck'], ['copy', 'list', 'Start from a deck'], ['dup', 'copy', 'Duplicate'], ['ren', 'pencil', 'Rename'], ['desc', 'info', 'Description'], ['pic', 'image', 'Deck picture'], '-', ['imp', 'upload', 'Import a list'], ['exp', 'download', 'Export a list'], '-', ['clr', 'eraser', 'Clear all cards'], ['del', 'trash', 'Delete deck', '', 1]], dkAction);
  closeDkMenu(); const b = $('#bMenu'); if (!b) return; const sr = stage.getBoundingClientRect(), r = b.getBoundingClientRect();
  const it = (a, i, l, k, red) => `<button data-a="${a}" class="${red ? 'red' : ''}"><svg><use href="#i-${i}"/></svg><span>${l}</span>${k ? `<small>${k}</small>` : ''}</button>`;
  const m = document.createElement('div'); m.id = 'dkMenu'; m.className = 'dkmenu';
  m.innerHTML = it('new', 'plus', 'New deck') + it('copy', 'list', 'Start from a deck') + it('dup', 'copy', 'Duplicate') + it('ren', 'pencil', 'Rename') + it('desc', 'info', 'Description') + it('pic', 'image', 'Deck picture') + '<i></i>' + it('imp', 'upload', 'Import a list') + it('exp', 'download', 'Export a list') + '<i></i>' + it('clr', 'eraser', 'Clear all cards') + it('del', 'trash', 'Delete deck', '', 1);
  $('#s-build').appendChild(m); m.style.left = ((r.right - sr.left) / scale - m.offsetWidth) + 'px'; m.style.top = ((r.bottom - sr.top) / scale + 8) + 'px';
  m.onclick = e => { const x = e.target.closest('[data-a]'); if (!x) return; closeDkMenu(); S.play('click'); dkAction(x.dataset.a); };
}
document.addEventListener('mousedown', e => { if ($('#dkMenu') && !(e.target.closest && e.target.closest('#dkMenu, #bMenu'))) closeDkMenu(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#dkMenu')) { closeDkMenu(); e.stopPropagation(); } }, true);
// a plain dialog for the deck tools; returns the panel and its close
function toolDlg(title, html, btns, cls = '') {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg tdlg ' + cls; p.style.zIndex = 70;
  p.innerHTML = `<div class="tdh"><h3>${esc(title)}</h3><button class="tdx" data-x aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="tdb">${html}</div><div class="tdf">${btns || ''}</div>`;
  stage.append(v, p); const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
  const done = () => { v.remove(); p.remove(); document.removeEventListener('keydown', key, true); };
  document.addEventListener('keydown', key, true); v.onclick = done; if (MOBILE) phoneSheet(p, done); p.addEventListener('click', e => { if (e.target.closest('[data-x]')) done(); });
  return { p, done };
}
async function clearDeck() { const d = B.deck; if (!d.main.length && !d.extra.length && !(d.side || []).length) return toast('This deck is already empty.');
  if (!(await ask('Clear every card from this deck? Undo can bring them back.', 'Clear'))) return; histPush(); d.main = []; d.extra = []; d.side = []; B.dirty = true; S.play('destroy'); renderPool(); renderDeckSide(); }
// Sort: monsters (highest Level first), then Spells, then Traps, by name inside each; the Extra Deck by kind and Level.
// ATK or DEF (a player's idea, Dec 4): monsters by that stat, highest first ("?" counts as 0), ties by name; Spells and Traps after them
// as before. The pick is remembered (lrplay:bsort) and also orders the card search results
const BSORTS = { kind: ['Card kind', 'Monsters by Level, then Spells, then Traps'], atk: ['ATK, highest first', 'Monsters by ATK, then Spells and Traps'], def: ['DEF, highest first', 'Monsters by DEF, then Spells and Traps'] };
let BSORT = (() => { try { const v = localStorage.getItem('lrplay:bsort'); return BSORTS[v] ? v : 'kind'; } catch (e) { return 'kind'; } })();
const statN = v => { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; };
function deckSort(mode = BSORT) {
  const f = B.fmt, d = B.deck, R = id => rec(f, id) || {}, grp = r => r.k === 'spell' ? 2 : r.k === 'trap' ? 3 : 1, kx = r => r.k === 'fusion' ? 0 : r.k === 'synchro' ? 1 : 2;
  const st = mode === 'kind' ? null : mode, byStat = (x, y) => st ? statN(y[st]) - statN(x[st]) : 0;
  const cmp = (a, b) => { const x = R(a), y = R(b); return grp(x) - grp(y) || (grp(x) === 1 ? (st ? byStat(x, y) : (+y.lv || 0) - (+x.lv || 0)) : 0) || String(x.n).localeCompare(String(y.n)); };
  const before = deckSnap(); const main = [...d.main].sort(cmp), extra = [...d.extra].sort((a, b) => st ? byStat(R(a), R(b)) || String(R(a).n).localeCompare(String(R(b).n)) : kx(R(a)) - kx(R(b)) || (+R(b).lv || 0) - (+R(a).lv || 0) || String(R(a).n).localeCompare(String(R(b).n))), side = [...(d.side || [])].sort(cmp);
  if (JSON.stringify({ main, extra, side }) === before) return toast('Already sorted.');
  histPush(); d.main = main; d.extra = extra; d.side = side; B.dirty = true; S.play('set', { gap: 30 }); renderDeckSide(); toast(`Sorted: ${st ? `monsters by ${st.toUpperCase()}, highest first, then Spells and Traps` : 'monsters by Level, then Spells, then Traps'}.`);
}
// the Sort key opens its choices; picking one sorts the deck and the card search
function sortPick(anchor, poolOnly) {
  const p = deckPop('dksort', `<div class="kick">Sort by</div>${Object.entries(BSORTS).map(([k, [t, sub]]) => `<button class="frow${k === BSORT ? ' on' : ''}" data-sk="${k}"><svg><use href="#i-sort"/></svg><span><b>${t}</b><small>${sub}</small></span></button>`).join('')}`, anchor || document.querySelector('#bTools') || stage, 280);
  p.onclick = e => { const b = e.target.closest('[data-sk]'); if (!b) return; closeDeckPop(); BSORT = b.dataset.sk; try { localStorage.setItem('lrplay:bsort', BSORT); } catch (er) {} renderPool(); const k = $('#bSrt'); if (k) { k.outerHTML = srtKey(); $('#bSrt').onclick = () => { S.play('click'); sortPick($('#bSrt'), true); }; }
    if (poolOnly) toast(`Card list sorted by ${BSORTS[BSORT][0].replace(', highest first', ', highest first')}.`); else deckSort(BSORT); };   // the pool's Sort orders the card list only; the deck's Sort does both
}
// Test hand: 5 random cards from the Main Deck, Draw 1 more, New hand
function testHand() {
  const d = B.deck; if (d.main.length < 5) return toast('Add at least 5 cards to the Main Deck first.');
  let pile = [], hand = []; const deal = () => { pile = [...d.main]; for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; } hand = pile.splice(0, 5); };
  deal(); const { p, done } = toolDlg('Test hand', '', `<button class="tbtn" data-a="draw"><svg><use href="#i-plus"/></svg>Draw 1 more</button><button class="tbtn" data-a="new"><svg><use href="#i-hand"/></svg>New hand</button><button class="tbtn pri" data-a="duel"><svg><use href="#i-play"/></svg>Duel with this hand</button>`, 'thand');
  const draw = () => { p.querySelector('.tdb').innerHTML = `<div class="thc">${hand.map(id => `<img alt="" src="${artUrl(id)}">`).join('')}</div><div class="thn">${hand.length} in hand · ${pile.length} left in your deck</div>`; p.querySelector('[data-a=draw]').disabled = !pile.length || hand.length >= 10; };
  // Duel with this hand (Practice, 1.90): the hand shown goes into a Test hands duel against any deck, not counted
  draw(); p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'duel') { done(); return testHandsPick({ fmt: B.fmt, hand: [...hand], handDeck: { name: d.name || 'Your deck', main: [...d.main], extra: [...d.extra] }, first: 0 }); } S.play(b.dataset.a === 'new' ? 'draw' : 'draw'); if (b.dataset.a === 'new') deal(); else if (pile.length) hand.push(pile.shift()); draw(); });
}
// Stats: what the Main Deck is made of, and the odds of opening with a card
function deckStats() {
  const f = B.fmt, d = B.deck, N = d.main.length; if (!N) return toast('Add cards to the Main Deck first.');
  const R = id => rec(f, id) || {}, rs = d.main.map(R), mon = rs.filter(r => !['spell', 'trap'].includes(r.k)), sp = rs.filter(r => r.k === 'spell'), tr = rs.filter(r => r.k === 'trap');
  const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  const odds = (k, h) => N >= h ? 1 - C(N - k, h) / C(N, h) : 1, pct = x => Math.round(x * 100) + '%';
  const bar = (l, n, col) => `<div class="sbar"><span>${l}</span><i><b style="width:${N ? n / N * 100 : 0}%;background:${col}"></b></i><em>${n}</em></div>`;
  const cnt = arr => { const m = new Map(); arr.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
  const chips = list => `<div class="schips">${list.map(([k, n]) => `<span>${esc(String(k))} <b>${n}</b></span>`).join('')}</div>`;
  const lv = cnt(mon.map(r => r.lv ? 'Level ' + r.lv : 'No Level')).sort((a, b) => parseInt(a[0].slice(6)) - parseInt(b[0].slice(6)));
  const by = cnt(d.main.map(String)), rows = by.map(([id, k]) => `<tr><td>${esc(R(id).n || id)}</td><td>${k}</td><td>${pct(odds(k, 5))}</td><td>${pct(odds(k, 6))}</td></tr>`).join('');
  toolDlg('Deck stats', `<div class="scols"><div><h4>Main Deck · ${N}</h4>${bar('Monsters', mon.length, '#e07b0f')}${bar('Spells', sp.length, '#2fa38c')}${bar('Traps', tr.length, '#b54a8a')}
    <h4>Monster Levels</h4>${chips(lv)}<h4>Attributes</h4>${chips(cnt(mon.map(r => r.a).filter(Boolean)))}<h4>Types</h4>${chips(cnt(mon.map(r => r.r).filter(Boolean)))}
    <h4>Other parts</h4>${chips([[(f === 'goat' ? 'Fusion' : 'Extra') + ' Deck', d.extra.length], ['Side Deck', (d.side || []).length]])}</div>
    <div><h4>Chance to open with it</h4><div class="stbl"><table><thead><tr><th>Card</th><th>Copies</th><th>Going first (5)</th><th>Going second (6)</th></tr></thead><tbody>${rows}</tbody></table></div></div></div>`, '', 'tstats');
}
// Export: the list as text (copy it) or a .ydk file other simulators read
function exportDeck() {
  const f = B.fmt, d = B.deck, R = id => rec(f, id) || {}, xl = f === 'goat' ? 'Fusion' : 'Extra';
  const part = (t, arr) => { if (!arr.length) return ''; const m = new Map(); arr.forEach(id => m.set(String(id), (m.get(String(id)) || 0) + 1)); return `${t} (${arr.length})\n` + [...m].map(([id, k]) => `${k} ${R(id).n || id}`).join('\n') + '\n'; };
  const txt = [part('Main Deck', d.main), part(xl + ' Deck', d.extra), part('Side Deck', d.side || [])].filter(Boolean).join('\n').trim();
  const { p } = toolDlg('Export a list', `<p class="tnote">Copy the list to share it, or download a .ydk file for other duel simulators.</p><textarea class="tta" readonly>${esc(txt)}</textarea>`, `<button class="tbtn" data-a="ydk"><svg><use href="#i-download"/></svg>Download .ydk</button><button class="tbtn pri" data-a="copy"><svg><use href="#i-copy"/></svg>Copy list</button>`);
  p.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(txt); toast('List copied.'); } catch { p.querySelector('textarea').select(); document.execCommand('copy'); toast('List copied.'); } }
    else { const y = `#created by Learn Retro\n#main\n${d.main.join('\n')}\n#extra\n${d.extra.join('\n')}\n!side\n${(d.side || []).join('\n')}\n`; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([y], { type: 'text/plain' })); a.download = (d.name || 'deck').replace(/[^\w -]+/g, '').trim() + '.ydk'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } });
}
// Import: paste a list ("3 Card Name", "Card Name x3", section lines) or a .ydk; cards this format can't play are listed and left out
function importDeck() {
  const f = B.fmt, xl = f === 'goat' ? 'Fusion' : 'Extra';
  const { p, done } = toolDlg('Import a list', `<p class="tnote">Paste a deck list, one card a line ("3 Pot of Greed" or "Pot of Greed x3"), with Main, ${xl} and Side lines if you have them. A .ydk file's text works too. It replaces this deck's cards; Undo brings them back.</p><textarea class="tta" placeholder="Main Deck&#10;3 Sangan&#10;1 Pot of Greed&#10;...&#10;Side Deck&#10;2 Nobleman of Crossout"></textarea><div class="tmsg"></div>`, `<button class="tbtn" data-a="file"><svg><use href="#i-upload"/></svg>${MOBILE ? 'Open .ydk' : 'Open a .ydk file'}</button><button class="tbtn pri" data-a="go"><svg><use href="#i-check"/></svg>Import</button><input type="file" accept=".ydk,.txt" hidden>`);
  const ta = p.querySelector('textarea'), fi = p.querySelector('input[type=file]'); setTimeout(() => ta.focus(), 50);
  fi.onchange = async () => { const x = fi.files[0]; if (x) ta.value = await x.text(); };
  p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'file') return fi.click();
    const byName = new Map(), byId = new Map(); FM[f].cards.filter(c => playable(f, c.id) && !c.cl).forEach(c => { byName.set(c.n.toLowerCase(), c); byId.set(String(c.id), c); });
    const out = { main: [], extra: [], side: [] }, miss = []; let sec = 'main';
    for (let line of ta.value.split(/\r?\n/)) { line = line.trim(); if (!line) continue; const lo = line.toLowerCase();
      if (/^[#!]?\s*(main)/.test(lo) && !/^\d/.test(lo)) { sec = 'main'; continue; } if (/^[#!]?\s*(extra|fusion)/.test(lo)) { sec = 'extra'; continue; } if (/^[#!]?\s*side/.test(lo)) { sec = 'side'; continue; } if (/^#/.test(lo)) continue;
      let n = 1, name = line, m; if ((m = line.match(/^(\d+)\s*x?\s+(.+)$/i))) { n = +m[1]; name = m[2]; } else if ((m = line.match(/^(.+?)\s+x\s*(\d+)$/i))) { n = +m[2]; name = m[1]; }
      const c = /^\d{4,9}$/.test(name) ? byId.get(String(+name)) : byName.get(name.trim().toLowerCase()); if (!c) { miss.push(name.trim()); continue; }
      const to = sec === 'side' ? 'side' : isExtraK(c) ? 'extra' : 'main'; for (let i = 0; i < Math.min(n, 3); i++) out[to].push(String(c.id)); }
    if (!out.main.length && !out.extra.length && !out.side.length) { p.querySelector('.tmsg').textContent = miss.length ? `No cards found. Not found: ${miss.slice(0, 6).join(', ')}${miss.length > 6 ? '...' : ''}` : 'Paste a list first.'; S.play('error'); return; }
    histPush(); Object.assign(B.deck, out); B.dirty = true; done(); renderPool(); renderDeckSide(); S.play('summon');
    toast(miss.length ? `Imported. ${miss.length} card${miss.length > 1 ? 's' : ''} not found in ${f === 'goat' ? 'Goat' : 'Edison'}: ${miss.slice(0, 4).join(', ')}${miss.length > 4 ? '...' : ''}` : 'Imported.', 6000); });
}

/* the empty Main Deck on computers (Zack, 2026-12-02: picked A, play/mockups/empty-deck/A-three-ways.jpg): "How do you want to start?" with
   three ways (Start from a deck, Import a list, Build from scratch) and a link to the Deck Builder tour. It is still a drop zone. */
function emptyStart() {
  const t = (a, i, h, d, pri) => `<button class="estile${pri ? ' pri' : ''}" data-es="${a}"><span class="esi"><svg><use href="#i-${i}"/></svg></span><b>${h}</b><small>${d}</small></button>`;
  return `<div class="estart"><div class="eskick">New deck</div><div class="esh">How do you want to start?</div>
    <div class="estiles">${t('copy', 'list', 'Start from a deck', 'Copy a prebuilt deck or one of yours, then make it your own.', 1)}${t('imp', 'upload', 'Import a list', 'Paste a deck list or open a .ydk file.')}${t('scratch', 'back', 'Build from scratch', 'Click or drag cards from the list on the left.')}</div>
    <button class="estour" data-es="tour"><svg><use href="#i-next"/></svg>New here? <b>Take the 30-second tour</b></button></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#bDeck [data-es]'); if (!b) return; S.play('click'); const a = b.dataset.es;
  if (a === 'copy') $('#bCopy').click(); else if (a === 'imp') importDeck(); else if (a === 'tour') deckTour(0);
  else { const q = $('#bQ'); if (q) q.focus(); const p = $('#s-build .bp1'); if (p) { p.classList.remove('espulse'); void p.offsetWidth; p.classList.add('espulse'); } } });
/* the Deck Builder tour (Zack, 2026-12-02: "a quick little interactive tutorial on the deck builder, just highlighting where everything is...
   the first thing... the deck dropdown"): five steps, each spotlighting one part with a note; Next, Skip tour, Esc. Runs once on a first
   visit to the web Deck Builder (lrplay:tour), and again from "Take the 30-second tour". */
const TOUR = [
  ['#bMenu', 'Start here', 'The Deck menu starts a new deck, copies a prebuilt one, imports a list and saves copies. Most players start with <b>Start from a deck</b>.'],
  ['#s-build .bp1', 'The card list', 'Every card in this format. Search by name, filter by type, Attribute, Level and more, and switch between Goat and Edison at the top.'],
  ['#s-build .bp2', 'Your deck', 'Your Main Deck on top, then the Fusion (Extra) and Side Decks. Drag cards in, or click a card in the list to add it.'],
  ['#s-build .bp3', 'Read any card', 'Point at a card, in the list or in your deck, and it shows here, full size, with its text.'],
  ['#bSave', 'Save it', 'Save keeps your deck in My decks, ready to pick before a duel. Undo and Redo sit just to its left.']];
function deckTour(i) {
  const old = $('#tourHole'); if (old) old.remove(); const ot = $('#tourTip'); if (ot) ot.remove(); closeDkMenu(); closePop();
  if (i == null || i >= TOUR.length) { localStorage.setItem('lrplay:tour', '1'); return; }
  const [sel, h, txt] = TOUR[i], el = $(sel); if (!el) return deckTour(i + 1);
  const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 8, X = v => (v - sr.left) / scale, Y = v => (v - sr.top) / scale;
  const box = { l: X(r.left) - pad, t: Y(r.top) - pad, w: r.width / scale + pad * 2, h: r.height / scale + pad * 2 };
  const hole = document.createElement('div'); hole.id = 'tourHole'; hole.className = 'tourhole'; Object.assign(hole.style, { left: box.l + 'px', top: box.t + 'px', width: box.w + 'px', height: box.h + 'px' });
  const tip = document.createElement('div'); tip.id = 'tourTip'; tip.className = 'tourtip';
  tip.innerHTML = `<div class="ttk">Step ${i + 1} of ${TOUR.length}</div><div class="tth">${h}</div><div class="ttx">${txt}</div><div class="ttf">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}<span></span><button data-t="skip">${i === TOUR.length - 1 ? '' : 'Skip tour'}</button><button class="go" data-t="next">${i === TOUR.length - 1 ? 'Done' : 'Next'}</button></div>`;
  $('#s-build').append(hole, tip);
  // the note sits below the spotlight when there's room, otherwise beside it, always on screen
  const tw = 420, th = tip.offsetHeight || 200; let left = box.l + box.w / 2 - tw / 2, top = box.t + box.h + 16, side = 'b';
  if (top + th > 1060) { top = Math.max(120, box.t + box.h / 2 - th / 2); if (box.l + box.w + 16 + tw < 1900) { left = box.l + box.w + 16; side = 'r'; } else { left = box.l - 16 - tw; side = 'l'; } }
  left = Math.max(20, Math.min(1900 - tw, left)); tip.style.left = left + 'px'; tip.style.top = top + 'px'; tip.dataset.side = side;
  tip.style.setProperty('--ax', Math.max(20, Math.min(tw - 20, box.l + box.w / 2 - left)) + 'px'); tip.style.setProperty('--ay', Math.max(20, Math.min(th - 20, box.t + box.h / 2 - top)) + 'px');
  tip.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.play('click'); deckTour(b.dataset.t === 'next' ? i + 1 : null); };
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#tourTip')) { e.stopPropagation(); deckTour(null); } }, true);
/* First-time screen tours (Zack, 2026-12-07: "a guided screen tutorial tour (similar to deck builder) when they open the game for the first
   time, on every screen"; approved mock-up play/mockups/screen-tours/A-spotlight-tours.jpg, "just needs to say 'new to learn retro'"):
   the first visit to Home, Duel modes, Practice and Ranks spotlights each part with a note (Next, Skip tour, Esc). Home opens with a
   welcome card. Seen screens are kept in lrplay:tours; Settings > Screen tours shows them all again. The Deck Builder keeps deckTour. */
const STQ = q => $$(q).filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed');
const STT = (q, re) => STQ(q).filter(e => re.test(e.textContent));
const STtile = re => STT('.screen.on .case, .screen.on .tile, .screen.on [data-c]', re).sort((a, b) => { const A = a.getBoundingClientRect(), B2 = b.getBoundingClientRect(); return B2.width * B2.height - A.width * A.height; }).slice(0, 1);
const ST_STEPS = {
  title: () => [
    [STQ('.screen.on .scr').slice(0, 1).concat(STT('.screen.on .k', /^\s*PLAY NOW\s*$/i)), 'Duel the computer', `${MOBILE ? 'Tap' : 'Press'} <b>Play now</b> to pick Goat or Edison, your deck and how good the computer is.`],
    [STtile(/^\s*Decks/), 'Decks', 'Build your own decks, browse 100+ tournament lists and save your favorites.'],
    [STtile(/Ranks/), 'Ranks', 'Every duel earns XP. Unlock badges and climb the weekly leaderboard.'],
    [STtile(/^\s*Practice/), 'Practice', 'Set up any hand and board, then play it out against the computer.'],
    MOBILE ? [STQ('.screen.on .k.ic[data-mode]'), 'Dark mode', 'Switch dark mode on or off here. Your decks, stats and sign-in live under <b>Profile</b>.']
      : (() => {   // every top key that's showing, named in the note (Zack, Dec 7: the step lit only Dark when signed in and Download was hidden)
        const top = e => e.getBoundingClientRect().top < 120, fs = STT('.screen.on .k', /Full screen/).filter(top), inst = STQ('.screen.on .k.inst').filter(top),
          dk = STT('.screen.on .k', /^\s*(Dark|Light|DarkLight)\s*$/).filter(top), ac = STQ('.screen.on .acctk, .screen.on [data-c=".acctk.cnr"]').filter(top), on = !!document.querySelector('.acctk.in');
        const t = [fs.length && '<b>Full screen</b> hides the browser bars', inst.length && '<b>Download</b> puts the game on your computer like an app', dk.length && '<b>Dark</b> switches dark mode',
          ac.length && (on ? 'your <b>profile</b> holds your decks, stats and rank' : '<b>Sign in</b> keeps your decks and stats on every device')].filter(Boolean);
        return [fs.concat(inst, dk, ac), 'Your keys', t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] + '.' : (t[0] || '') + '.']; })(),
    [STQ('.screen.on [data-c="#cfReport"], .screen.on [data-c="#cfIdea"]').filter(e => e.getBoundingClientRect().width > 60), 'Tell us', 'Found a bug or want a feature? Send it here. We read every one.']],
  mode: () => [
    ...(STQ('#tuChip').length ? [[STQ('#tuChip'), 'Learn the basics', `New to Yu-Gi-Oh!, or been a while? ${MOBILE ? 'Tap' : 'Click'} here for one quick duel that teaches the basics.`]] : []),
    [STQ('.screen.on .case.rel').filter(e => /Retro/.test(e.textContent)), 'How long a duel runs', '<b>Standard Retro</b> is a full 8000 Life Point duel. <b>Rapid Retro</b> starts at 4000 for quicker games.'],
    [STQ('.screen.on .case.rel').filter(e => /Draft|Sealed|Random|No Banlist/.test(e.textContent)), 'Other ways to play', '<b>Draft</b> and <b>Sealed</b> build a deck from packs, <b>Random & Jank</b> deals you a wild deck, and <b>No Banlist</b> lets you play 3 of any card.']],
  practice: () => [
    [STT('.screen.on button', /^\s*Test hands\s*$/).map(b => b.closest('section,.pn,.card,div[class]') || b), 'Test hands', 'Draw opening hands from any deck to see how it starts.'],
    [STT('.screen.on button', /^\s*New setup\s*$/).map(b => b.closest('section,.pn,.card,div[class]') || b), 'Set up a board', 'Put any cards in each hand, field and Graveyard, then duel the computer from that spot.']],
  ranks: () => [
    [STQ('.screen.on .xv-bk'), 'Badges', `Win in special ways to unlock badges. ${MOBILE ? 'Tap' : 'Click'} one to see how to earn it.`],
    [STQ('.screen.on .xv-sel').map(e => e.closest('.xv-pn') || e), 'Leaderboard', 'See who earned the most XP this week or of all time. Your XP and level sit at the top.']] };
const stSeen = () => { try { return JSON.parse(localStorage.getItem('lrplay:tours')) || {}; } catch (e) { return {}; } };
const stDone = s => { const o = stSeen(); o[s] = 1; localStorage.setItem('lrplay:tours', JSON.stringify(o)); };
function stClear() { $$('#stHole,#stTip,#stVeil').forEach(x => x.remove()); }
function screenTour(s, i, list) {
  stClear(); if (cur !== s) return;
  if (i == null) { stDone(s); return; }
  if (i < 0) {   // the welcome card, home only
    const v = document.createElement('div'); v.id = 'stVeil'; v.className = 'stveil';
    const p = document.createElement('div'); p.id = 'stTip'; p.className = 'tourtip stw'; p.dataset.side = 'n'; const W = stage.offsetWidth, tw = Math.min(520, W - 32);
    p.style.cssText = `width:${tw}px;left:${(W - tw) / 2}px;top:${stage.offsetHeight / 2 - 150}px`;
    p.innerHTML = `<div class="ttk">Welcome</div><div class="tth">New to Learn Retro?</div><div class="ttx">Take a quick tour of the home screen. It shows where to start a duel, build decks, practice and track your rank. You can replay it any time from Settings.</div><div class="ttf"><span></span><button data-t="skip">Skip</button><button class="go" data-t="next">Take the tour</button></div>`;
    p.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.play('click'); screenTour(s, b.dataset.t === 'next' ? 0 : null, list); };
    stage.append(v, p); return; }
  list = list || ST_STEPS[s]().filter(x => x[0].length);
  if (i >= list.length) return screenTour(s, null);
  const [els, h, txt] = list[i], n = list.length, last = i === n - 1;
  const sr = stage.getBoundingClientRect(), k = sr.width / stage.offsetWidth; let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
  els.forEach(e => { const x = e.getBoundingClientRect(); l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom); });
  const pad = 8, box = { l: (l - sr.left) / k - pad, t: (t - sr.top) / k - pad, w: (r - l) / k + pad * 2, h: (b - t) / k + pad * 2 };
  const hole = document.createElement('div'); hole.id = 'stHole'; hole.className = 'tourhole'; Object.assign(hole.style, { left: box.l + 'px', top: box.t + 'px', width: box.w + 'px', height: box.h + 'px' });
  const tip = document.createElement('div'); tip.id = 'stTip'; tip.className = 'tourtip';
  tip.innerHTML = `<div class="ttk">Step ${i + 1} of ${n}</div><div class="tth">${h}</div><div class="ttx">${txt}</div><div class="ttf">${list.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}<span></span><button data-t="skip">${last ? '' : 'Skip tour'}</button><button class="go" data-t="next">${last ? 'Got it' : 'Next'}</button></div>`;
  stage.append(hole, tip);
  // below the spotlight when there's room; else above (phones) or beside it; always on screen
  const W = stage.offsetWidth, H = stage.offsetHeight, tw = Math.min(420, W - 24); tip.style.width = tw + 'px'; const th = tip.offsetHeight || 200;
  let left = box.l + box.w / 2 - tw / 2, top = box.t + box.h + 16, side = 'b';
  if (top + th > H - 16) { if (box.t - 16 - th > 16 && W < 800) { top = box.t - 16 - th; side = 't'; } else { top = Math.max(110, box.t + box.h / 2 - th / 2); if (box.l + box.w + 16 + tw < W - 16) { left = box.l + box.w + 16; side = 'r'; } else if (box.l - 16 - tw > 16) { left = box.l - 16 - tw; side = 'l'; } else { top = Math.max(16, box.t - 16 - th); side = 't'; } } }
  left = Math.max(12, Math.min(W - 12 - tw, left)); top = Math.max(12, Math.min(H - 12 - th, top)); tip.style.left = left + 'px'; tip.style.top = top + 'px'; tip.dataset.side = side;
  tip.style.setProperty('--ax', Math.max(20, Math.min(tw - 20, box.l + box.w / 2 - left)) + 'px'); tip.style.setProperty('--ay', Math.max(20, Math.min(th - 20, box.t + box.h / 2 - top)) + 'px');
  tip.onclick = e => { const bt = e.target.closest('[data-t]'); if (!bt) return; S.play('click'); screenTour(s, bt.dataset.t === 'next' ? i + 1 : null, list); };
}
// starts a moment after the screen opens, once nothing else is up (the welcome intro, a pop-up, a sheet); tests and replays never see it
function stMaybe(s, tries = 0) {
  if (!V192 || cur !== s || !ST_STEPS[s] || stSeen()[s] || $('#stTip') || navigator.webdriver || /[?&](replay|board|demo|notour)\b/.test(location.search)) return;
  if ($('#welcome') || $('.veil') || $('.dlg') || $('#tourTip')) { if (tries < 40) setTimeout(() => stMaybe(s, tries + 1), 1500); return; }
  screenTour(s, s === 'title' ? -1 : 0);
}
addEventListener('lr:show', e => { stClear(); setTimeout(() => stMaybe(e.detail), 900); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#stTip')) { e.stopPropagation(); screenTour(cur, null); } }, true);
/* Tutorial chip on Pick a mode (Zack, 2026-12-07: "option A top middle on web but need ability to x it out. i like tutorial icon in top right
   on mobile"; mock-ups play/mockups/tutorial-chip/): web, a chip in the header row's middle with an X that hides it for good (lrplay:tuchip);
   phones, a graduation-cap key in the header's empty top-right corner, which the Pick a mode tour points at first. 1.92 only (V192).
   Until the tutorial duel is built, it says it's coming soon. */
const TUT_READY = () => typeof startTutorial === 'function';
function tutChip() {
  const s = $('#s-mode'); if (!s) return; let c = $('#tuChip');
  const off = !V192 || (!MOBILE && localStorage.getItem('lrplay:tuchip') === 'x');
  if (off) { if (c) c.remove(); return; }
  if (!c) { c = document.createElement('div'); c.id = 'tuChip'; c.className = 'tuchip' + (MOBILE ? ' m' : ''); c.setAttribute('role', 'button'); c.tabIndex = 0;
    c.innerHTML = MOBILE ? `<svg class="ic"><use href="#i-cap"/></svg>` : `<svg class="ic"><use href="#i-cap"/></svg><span>New to Yu-Gi-Oh!, or been a while? <b>Try the tutorial</b></span><svg class="ar"><use href="#i-next"/></svg><button class="tux" aria-label="Hide this"><svg><use href="#i-x"/></svg></button>`;
    if (MOBILE) c.setAttribute('aria-label', 'Tutorial duel');
    c.addEventListener('click', e => { S.play('click');
      if (e.target.closest('.tux')) { localStorage.setItem('lrplay:tuchip', 'x'); c.remove(); return; }
      if (TUT_READY()) startTutorial(); else toast('The tutorial duel is coming soon.'); });
    s.append(c); }
}
addEventListener('lr:show', e => { if (e.detail === 'mode') tutChip(); });
/* ---------- The tutorial duel (1.92; Zack, 2026-12-07: "fully scripted to effectively teach and leave no room for error"; coach bubble,
   option B, mock-ups play/mockups/tutorial/B-*.jpg; Rapid Retro, 4000 LP; turn list verified by game-engine, notes/sessions/game-design/specs/
   tutorial-duel-final.md, and engine-ygo/tests/tutorial-duel.mjs). Starter Deck Yugi (you) vs Starter Deck Kaiba from a preset board. The host
   (js/worker.js, tutorial flag) plays Kaiba's scripted steps and offers you only your step's one option; the coach bubble says what to do and
   why, everything else is dimmed, and a tap on a dimmed card says why not yet. After the win: the Graduate badge, then a duel against the
   Beginner computer with Hints on, or the Deck Builder. Never counted (no stats, XP or saved duel). */
const TUT_SDY = ['Mystical Elf','Feral Imp','Winged Dragon, Guardian of the Fortress #1','Summoned Skull','Beaver Warrior','Dark Magician','Gaia The Fierce Knight','Curse of Dragon','Celtic Guardian','Mammoth Graveyard','Great White','Silver Fang','Giant Soldier of Stone','Dragon Zombie','Doma The Angel of Silence','Ansatsu','Witty Phantom','Claw Reacher','Mystic Clown','Sword of Dark Destruction','Book of Secret Arts','Dark Hole','Dian Keto the Cure Master','Ancient Elf','Magical Ghost','Fissure','Trap Hole','Two-Pronged Attack','De-Spell','Monster Reborn','Reinforcements','Change of Heart','The Stern Mystic','Wall of Illusion','Neo the Magic Swordsman','Baron of the Fiend Sword','Man-Eating Treasure Chest','Sorcerer of the Doomed','Last Will','Waboku','Soul Exchange','Card Destruction','Trap Master','Dragon Capture Jar','Yami','Man-Eater Bug','Reverse Trap','Remove Trap','Castle Walls','Ultimate Offering'];
const TUT_SDK = ['Blue-Eyes White Dragon','Hitotsu-Me Giant','Ryu-Kishin','The Wicked Worm Beast','Battle Ox','Koumori Dragon','Judge Man','Rogue Doll','Kojikocy','Uraby','Gyakutenno Megami','Mystic Horseman','Terra the Terrible','Dark Titan of Terror','Dark Assailant','Master & Expert','Unknown Warrior of Fiend','Mystic Clown','Ogre of the Black Shadow','Dark Energy','Invigoration','Dark Hole','Ookazi','Ryu-Kishin Powered','Swordstalker','La Jinn the Mystical Genie of the Lamp','Rude Kaiser','Destroyer Golem','Skull Red Bird','D. Human','Pale Beast','Fissure','Trap Hole','Two-Pronged Attack','De-Spell','Monster Reborn','The Inexperienced Spy','Reinforcements','Ancient Telescope','Just Desserts','Lord of D.','The Flute of Summoning Dragon','Mysterious Puppeteer','Trap Master','Sogen','Hane-Hane','Reverse Trap','Remove Trap','Castle Walls','Ultimate Offering'];
const TUT_BOARD = [{ hand: ['Celtic Guardian', 'Dark Magician', 'Gaia The Fierce Knight', 'Trap Hole', 'Dian Keto the Cure Master', 'Remove Trap'], deckTop: ['Summoned Skull', 'Neo the Magic Swordsman', 'Mystical Elf', 'Monster Reborn', 'Fissure'] },
  { hand: ['Mystic Horseman', 'Reinforcements', 'Dark Hole', 'Blue-Eyes White Dragon', 'The Flute of Summoning Dragon'], deckTop: ['Ookazi', 'La Jinn the Mystical Genie of the Lamp', 'Rogue Doll', 'Battle Ox', 'Castle Walls'] }];
// the script (engine-ygo/tests/tutorial-duel.json): who, what, the card, its target
const TUT_STEPS = [['you','ns','Celtic Guardian'],['you','setst','Trap Hole'],['you','end'],['kaiba','a','Ookazi'],['kaiba','set','Mystic Horseman'],['kaiba','setst','Reinforcements'],['kaiba','end'],
  ['you','ns','Summoned Skull'],['you','pick','Celtic Guardian'],['you','bp'],['you','atk','Summoned Skull','Mystic Horseman'],['you','endbp'],['you','end'],
  ['kaiba','a','Dark Hole'],['kaiba','ns','La Jinn the Mystical Genie of the Lamp'],['you','a','Trap Hole'],['kaiba','end'],
  ['you','ns','Neo the Magic Swordsman'],['you','bp'],['you','atk','Neo the Magic Swordsman','direct'],['you','endbp'],['you','end'],
  ['kaiba','ns','Rogue Doll'],['kaiba','bp'],['kaiba','atk','Rogue Doll','Neo the Magic Swordsman'],['kaiba','a','Reinforcements'],['kaiba','pick','Rogue Doll'],['kaiba','endbp'],['kaiba','end'],
  ['you','set','Mystical Elf'],['you','end'],
  ['kaiba','ns','Battle Ox'],['kaiba','bp'],['kaiba','atk','Battle Ox','Mystical Elf'],['kaiba','endbp'],['kaiba','end'],
  ['you','a','Monster Reborn'],['you','pick','Summoned Skull'],['you','choose','Attack Position'],['you','bp'],['you','atk','Summoned Skull','Battle Ox'],['you','endbp'],['you','end'],
  ['kaiba','pos','Rogue Doll'],['kaiba','setst','Castle Walls'],['kaiba','end'],
  ['you','a','Fissure'],['you','bp'],['you','atk','Summoned Skull','direct']];
const TC = n => `<span class="tcn">${n}</span>`, TAP2 = () => TOUCH ? 'Tap' : 'Click';
// the coach's lines. A step: t title, l what to do, w why, n the short "do this first" line for a dimmed card; pre: lines before it (each with
// Next); after: a line once it has happened. Kaiba's steps have only after lines. Written from the cards' Goat text, in plain words.
const TUT_COACH = {
  0: { pre: [
      { t: 'Welcome to your first duel', l: 'You\'re Yugi and the computer is Kaiba. You each start with 4000 Life Points.', w: 'Take Kaiba\'s Life Points to 0 and you win. Do the play the coach points at; the other cards stay dimmed until they\'re needed.' },
      { at: 'hand', t: 'Card colors', l: 'Yellow cards are monsters, green cards are Spells and pink cards are Traps.', w: () => `Orange monsters have effects; yellow ones don't. ${TOUCH ? 'Hold' : 'Point at'} any card to read its text.` },
      { at: 'phase', t: 'Every turn has phases', l: 'Draw, Standby, Main 1, Battle, Main 2, End.', w: 'You play cards in your Main Phase and attack in the Battle Phase. Whoever goes first skips the first draw and can\'t attack on turn 1.' }],
    t: 'Summon your first monster', l: () => `Pick ${TC('Celtic Guardian')}, then a Monster Zone.`, w: 'It\'s Level 4, so it needs no Tribute. You get one Normal Summon a turn. Dark Magician is Level 7 and needs 2 Tributes, so it waits.', n: () => `Summon ${TC('Celtic Guardian')} first.` },
  1: { t: 'Set a Trap', l: () => `Pick ${TC('Trap Hole')}, then Set it in a Spell & Trap Zone.`, w: 'A Set Trap waits face-down for your opponent\'s turn. Trap Hole destroys a monster with 1000 or more ATK the moment it\'s Normal Summoned.', n: () => `Set ${TC('Trap Hole')} first.` },
  2: { t: 'End your turn', l: () => `${TAP2()} End.`, w: 'You can\'t attack on turn 1, so you\'re done. Kaiba plays next.', n: 'End your turn first.' },
  3: { after: { t: 'Kaiba plays a Spell', l: 'Ookazi deals 800 damage to you. You\'re at 3200.', w: 'A Spell like this works right away, then goes to the Graveyard.' } },
  4: { after: { t: 'Kaiba Sets a monster', l: 'He put a monster face-down in Defense Position.', w: 'A face-down monster hides what it is. You find out when you attack it.' } },
  5: { after: { t: 'Kaiba Sets a card', l: 'He put a Spell or Trap face-down too.', w: 'Keep an eye on it: a Set card can be a Trap that springs when you least expect it.' } },
  7: { t: 'Tribute Summon', l: () => `You drew ${TC('Summoned Skull')}. Pick it and Normal Summon it.`, w: 'It\'s Level 6, so it needs 1 Tribute: one of your monsters goes to the Graveyard to make room. Level 5 or 6 needs 1 Tribute, Level 7 or more needs 2.', n: () => `Summon ${TC('Summoned Skull')} first.` },
  8: { t: 'Pick the Tribute', l: () => `Choose ${TC('Celtic Guardian')}.`, w: 'Celtic Guardian goes to your Graveyard, and Summoned Skull takes the field with 2500 ATK.', n: () => `Tribute ${TC('Celtic Guardian')} first.` },
  9: { t: 'Go to battle', l: () => `${TAP2()} Battle.`, w: 'Monsters attack in the Battle Phase, once each per turn.', n: 'Start the Battle Phase first.' },
  10: { t: 'Attack the Set monster', l: () => `Pick ${TC('Summoned Skull')} and attack Kaiba's face-down monster.`, w: 'An attacked face-down monster flips face-up. If your ATK beats its DEF, it\'s destroyed.', n: () => `Attack with ${TC('Summoned Skull')} first.`,
    after: { t: 'It was Mystic Horseman', l: 'Its 1550 DEF was lower than Skull\'s 2500 ATK, so it was destroyed.', w: 'Kaiba took no damage: a monster in Defense Position keeps its owner\'s Life Points safe.' } },
  11: { t: 'Leave the Battle Phase', l: () => `${TAP2()} Main 2.`, w: 'Skull has attacked, so the battle is over for this turn.', n: 'Leave the Battle Phase first.' },
  12: { t: 'End your turn', l: () => `${TAP2()} End.`, w: 'Your Set Trap Hole is still waiting for Kaiba\'s turn.', n: 'End your turn first.' },
  13: { after: { at: 'gy', t: 'Kaiba plays Dark Hole', l: 'It destroys every monster on the field, so Summoned Skull is gone.', w: () => `Destroyed cards go to the Graveyard, the pile beside your Deck. ${TAP2()} it any time to see what's in it.` } },
  15: { t: 'Spring your Trap', l: () => `Kaiba Normal Summoned ${TC('La Jinn the Mystical Genie of the Lamp')}, 1800 ATK. Activate ${TC('Trap Hole')}.`, w: 'This is what Trap Hole waits for: a monster with 1000 or more ATK was just Normal Summoned. Traps can be used on your opponent\'s turn.', n: () => `Activate ${TC('Trap Hole')} first.`,
    after: { t: 'La Jinn is destroyed', l: 'Trap Hole destroyed it, and both went to the Graveyard.', w: 'Kaiba already used his Normal Summon this turn, so his field stays empty.' } },
  17: { t: 'Summon Neo', l: () => `You drew ${TC('Neo the Magic Swordsman')}. Normal Summon it.`, w: 'It\'s Level 4, so no Tribute. Kaiba\'s field is empty.', n: () => `Summon ${TC('Neo the Magic Swordsman')} first.` },
  18: { t: 'Go to battle', l: () => `${TAP2()} Battle.`, w: 'With no monsters in the way, you can attack Kaiba directly.', n: 'Start the Battle Phase first.' },
  19: { t: 'Attack directly', l: () => `Pick ${TC('Neo the Magic Swordsman')} and attack Kaiba directly.`, w: 'A direct attack takes its full ATK off your opponent\'s Life Points.', n: () => `Attack with ${TC('Neo the Magic Swordsman')} first.`,
    after: { t: 'Direct hit', l: 'Neo dealt 1700 damage. Kaiba is at 2300.', w: 'Kaiba had no monster to block the attack.' } },
  20: { t: 'Leave the Battle Phase', l: () => `${TAP2()} Main 2.`, w: 'Neo has attacked, so the battle is over for this turn.', n: 'Leave the Battle Phase first.' },
  21: { t: 'End your turn', l: () => `${TAP2()} End.`, w: 'Neo stays on the field in Attack Position.', n: 'End your turn first.' },
  22: { after: { t: 'Kaiba summons Rogue Doll', l: 'Rogue Doll has 1600 ATK, less than Neo\'s 1700.', w: 'So why summon it? Kaiba still has that Set card from his first turn.' } },
  26: { after: { t: 'Kaiba\'s Trap: Reinforcements', l: 'Rogue Doll attacked Neo, and Reinforcements gave it 500 ATK: 2100 against 1700.', w: 'Neo was destroyed and you took the 400 difference. That\'s why he Set it: battle damage is the gap between the two monsters\' ATK.' } },
  29: { t: 'Set a monster', l: () => `You drew ${TC('Mystical Elf')}. Set it face-down.`, w: 'Elf has only 800 ATK, but 2000 DEF. Set face-down in Defense Position, it can stop Rogue Doll\'s attack.', n: () => `Set ${TC('Mystical Elf')} first.` },
  30: { t: 'End your turn', l: () => `${TAP2()} End.`, w: 'Mystical Elf guards your Life Points.', n: 'End your turn first.' },
  31: { after: { t: 'Kaiba summons Battle Ox', l: 'Battle Ox has 1700 ATK.', w: 'He doesn\'t know what your face-down monster is.' } },
  33: { after: { t: 'Your Set monster held', l: 'Battle Ox attacked your face-down Mystical Elf. It flipped face-up, and its 2000 DEF beat 1700 ATK.', w: 'Elf survived, and Kaiba took the 300 difference: hitting a higher DEF costs the attacker. Rogue Doll didn\'t dare attack.' } },
  36: { t: 'Bring back Summoned Skull', l: () => `You drew ${TC('Monster Reborn')}. Activate it.`, w: 'You play Spells from your hand in your Main Phase. Monster Reborn Special Summons a monster from either Graveyard.', n: () => `Activate ${TC('Monster Reborn')} first.` },
  37: { t: 'Pick from the Graveyard', l: () => `Choose ${TC('Summoned Skull')}.`, w: 'It\'s the strongest monster in either Graveyard, with 2500 ATK.', n: () => `Choose ${TC('Summoned Skull')} first.` },
  38: { t: 'Attack Position', l: 'Pick Attack Position.', w: 'Only monsters in Attack Position can attack. In Defense Position they guard.', n: 'Pick Attack Position first.' },
  39: { t: 'Go to battle', l: () => `${TAP2()} Battle.`, w: 'You can attack Kaiba\'s monsters with Summoned Skull.', n: 'Start the Battle Phase first.' },
  40: { t: 'Attack Battle Ox', l: () => `Pick ${TC('Summoned Skull')} and attack ${TC('Battle Ox')}.`, w: '2500 ATK against 1700 ATK: Battle Ox is destroyed and Kaiba takes the 800 difference.', n: () => `Attack with ${TC('Summoned Skull')} first.` },
  41: { t: 'Leave the Battle Phase', l: () => `${TAP2()} Main 2.`, w: 'Mystical Elf has only 800 ATK, so it stays back.', n: 'Leave the Battle Phase first.' },
  42: { t: 'End your turn', l: () => `${TAP2()} End.`, w: 'Kaiba is down to 1200 Life Points.', n: 'End your turn first.' },
  43: { after: { t: 'Kaiba switches to Defense', l: 'He changed Rogue Doll to Defense Position.', w: 'In Defense, battle damage can\'t reach his Life Points. A monster can change position once a turn, in the Main Phase.' } },
  44: { after: { t: 'Kaiba Sets a card', l: 'Another face-down card in his Spell & Trap Zone.', w: 'It stays there until he uses it.' } },
  46: { t: 'Clear the way', l: () => `You drew ${TC('Fissure')}. Activate it.`, w: 'Fissure destroys your opponent\'s face-up monster with the lowest ATK. Rogue Doll is his only one.', n: () => `Activate ${TC('Fissure')} first.` },
  47: { t: 'Go for the win', l: () => `${TAP2()} Battle.`, w: 'Kaiba has 1200 Life Points and nothing left to block.', n: 'Start the Battle Phase first.' },
  48: { t: 'Finish it', l: () => `Pick ${TC('Summoned Skull')} and attack directly.`, w: '2500 damage is more than his 1200 Life Points.', n: () => `Attack with ${TC('Summoned Skull')} first.` } };
// why a dimmed card can't be used right now
const TUT_NOT = { 'Dark Magician': 7, 'Gaia The Fierce Knight': 7, 'Dian Keto the Cure Master': 'It gives you 1000 Life Points. Save it for when you need them.', 'Remove Trap': 'It destroys a face-up Trap, and there isn\'t one to hit.',
  'Summoned Skull': 6, 'Mystical Elf': 'It\'s better saved for later.', 'Neo the Magic Swordsman': 'It\'s better saved for later.', 'Monster Reborn': 'It\'s better saved for later.', 'Fissure': 'It\'s better saved for later.', 'Trap Hole': 'It\'s better saved for later.' };
const TUT_HOW = { ns: n => `${TAP2()} ${n} in your hand, then Normal Summon, then a lit Monster Zone.`, set: n => `${TAP2()} ${n} in your hand, then Set, then a lit Monster Zone.`, setst: n => `${TAP2()} ${n} in your hand, then Set, then a lit Spell & Trap Zone.`,
  a: n => `${TAP2()} ${n}, then Activate.`, pick: n => `${TAP2()} ${n} to choose it.`, choose: () => `${TAP2()} Attack Position.`, atk: (n, t) => t === 'direct' ? `${TAP2()} ${n}, then Direct attack.` : `${TAP2()} ${n}, then Attack, then ${t}.`,
  bp: () => `${TAP2()} Battle on the phase bar${MOBILE ? ', or the phase key above your hand' : ''}.`, endbp: () => `${TAP2()} Main 2 on the phase bar.`, end: () => `${TAP2()} End on the phase bar.` };
const tutV = v => typeof v === 'function' ? v() : v || '';
const TI = { redo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', skip: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  cap: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>' };
const tic = (n, s = 18) => `<svg viewBox="0 0 24 24" style="width:${s}px;height:${s}px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${TI[n]}</svg>`;
const TUT_TURNS = 11, TUT_K = 'lrplay:tutdone', TUT_CAP = 'M256 89.61L22.486 177.18 256 293.937l111.22-55.61-104.337-31.9A16 16 0 0 1 256 208a16 16 0 0 1-16-16 16 16 0 0 1 16-16l-2.646 8.602 18.537 5.703a16 16 0 0 1 .008.056l27.354 8.365L455 246.645v12.146a16 16 0 0 0-7 13.21 16 16 0 0 0 7.293 13.406C448.01 312.932 448 375.383 448 400c16 10.395 16 10.775 32 0 0-24.614-.008-87.053-7.29-114.584A16 16 0 0 0 480 272a16 16 0 0 0-7-13.227v-25.42L413.676 215.1l75.838-37.92L256 89.61zM119.623 249L106.5 327.74c26.175 3.423 57.486 18.637 86.27 36.627 16.37 10.232 31.703 21.463 44.156 32.36 7.612 6.66 13.977 13.05 19.074 19.337 5.097-6.288 11.462-12.677 19.074-19.337 12.453-10.897 27.785-22.128 44.156-32.36 28.784-17.99 60.095-33.204 86.27-36.627L392.375 249h-6.25L256 314.063 125.873 249h-6.25z';   // game-icons graduate-cap (Delapouite, CC BY 3.0)
function tutIds(names) { const by = new Map(); for (const c of FM.goat.cards) if (!by.has(c.n)) by.set(c.n, c.id); return names.map(n => by.get(n)).filter(x => x != null).map(Number); }
function tutDecks(full) {   // the two Starter Decks; for the scripted duel, minus the cards the preset board puts in each hand and on top of each Deck
  const less = (list, b) => { const r = list.slice(); if (!full) for (const n of [...b.hand, ...b.deckTop]) { const i = r.indexOf(n); if (i >= 0) r.splice(i, 1); } return r; };
  return { you: { name: 'Yugi', main: tutIds(less(TUT_SDY, TUT_BOARD[0])), extra: [] }, cpu: { name: 'Starter Deck', main: tutIds(less(TUT_SDK, TUT_BOARD[1])), extra: [] } };
}
// the start card (B-*-1-entry): the two decks, then Start the duel
function startTutorial() {
  if (D && !D.over && cur === 'duel') return toast('Finish or quit this duel first.');
  $$('#tutStart,#tutStartV').forEach(x => x.remove()); S.play('open'); const M = MOBILE;
  const v = document.createElement('div'); v.id = 'tutStartV'; v.className = 'tveil'; const p = document.createElement('div'); p.id = 'tutStart'; p.className = 'tz tpanel tsheet' + (M ? ' m' : '');
  const deck = (id, who, name, col) => `<div style="flex:1;min-width:0;text-align:center"><div style="position:relative;aspect-ratio:1/1;border-radius:12px;overflow:hidden;border:2px solid ${col};box-shadow:0 8px 24px rgba(0,0,0,.5)"><img src="assets/art/${id}.webp" alt="" style="width:100%;height:100%;object-fit:cover;display:block"><div style="position:absolute;left:0;right:0;bottom:0;padding:${M ? '18px 8px 7px' : '28px 10px 10px'};background:linear-gradient(transparent,rgba(10,7,5,.75) 35%,rgba(10,7,5,.95))"><div class="mono" style="font-size:${M ? 10 : 12}px;font-weight:700;letter-spacing:.14em;color:${col};text-shadow:0 1px 3px #000,0 0 8px #000">${who}</div><div style="font-weight:700;font-size:${M ? 14 : 18}px">${name}</div></div></div></div>`;
  const body = `<div class="kick" style="display:flex;align-items:center;gap:8px">${tic('cap', 16)}Tutorial · new to the game?</div>
    <div style="font-weight:700;font-size:${M ? 26 : 34}px;line-height:1.1;margin:${M ? 8 : 10}px 0 ${M ? 6 : 8}px">Learn to duel: Yugi vs Kaiba</div>
    <div style="font-size:${M ? 15 : 17}px;line-height:1.45;color:#d8c8b0">One quick duel that teaches the basics, with the two classic starter decks. Every draw and move is set up, so you learn one play at a time and why it works.</div>
    <div style="display:flex;align-items:center;gap:${M ? 10 : 16}px;margin:${M ? 16 : 22}px 0">${deck(46986414, 'YOU', 'Yugi\'s deck', '#ff5b1f')}<div class="mono" style="font-weight:700;font-size:${M ? 16 : 20}px;color:#b9a68c">VS</div>${deck(89631139, 'COMPUTER', 'Kaiba\'s deck', '#5aa9ff')}</div>
    <div style="display:flex;gap:${M ? 8 : 10}px;flex-wrap:wrap;margin-bottom:${M ? 16 : 22}px">
      <span class="tkey ghost" style="height:auto;padding:0;gap:6px;color:#f3e6d2;font-size:${M ? 14 : 15}px;cursor:default">${tic('book', 16)}Learn as you play</span><span style="color:#5a4a3d">·</span>
      <span class="tkey ghost" style="height:auto;padding:0;gap:6px;color:#f3e6d2;font-size:${M ? 14 : 15}px;cursor:default">${tic('swords', 16)}Then a real duel</span></div>
    <div style="display:flex;gap:10px;${M ? 'flex-direction:column-reverse' : 'justify-content:flex-end'}"><button class="tkey" data-t="no" style="${M ? 'height:50px;font-size:16px' : ''}">Not now</button><button class="tkey pri" data-t="go" style="${M ? 'height:54px;font-size:17px' : 'padding:0 22px'}">Start the duel${tic('arrow', 18)}</button></div>`;
  p.innerHTML = M ? `<div class="tgrab"></div><div style="padding:8px 18px 26px">${body}</div>` : `<div class="tstripes"></div><div style="padding:26px 30px 28px">${body}</div>`;
  const close = () => { v.remove(); p.remove(); };
  v.onclick = () => { S.play('click'); close(); }; p.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.play('click'); close(); if (b.dataset.t === 'go') tutGo(); };
  stage.append(v, p); if (M) try { phoneSheet(p, close); } catch (e) {}
}
async function tutGo() {
  await readyP; const d = tutDecks(false);
  if (d.you.main.length < 30 || d.cpu.main.length < 30) return toast('The tutorial decks could not load. Reload the game and try again.');
  startDuel(null, { fmt: 'goat', you: { ...d.you, name: 'Starter Deck Yugi' }, cpu: { ...d.cpu, name: 'Starter Deck Kaiba' }, first: 0, tutorial: { board: TUT_BOARD.map(b => ({ ...b, lp: 4000 })), steps: TUT_STEPS } });
}
const tutL = () => { let l = $('#tutL'); if (!l) { l = document.createElement('div'); l.id = 'tutL'; stage.appendChild(l); } return l; };
function tutClear() { const l = $('#tutL'); if (l) l.innerHTML = ''; $$('.tutglow').forEach(x => x.classList.remove('tutglow')); }
const tutProg = n => `<div class="tprog">${Array.from({ length: TUT_TURNS }, (_, i) => `<i class="${i < n - 1 ? 'on' : i === n - 1 ? 'now' : ''}"></i>`).join('')}</div>`;
// where the coach points: a hand card (its tilted outline), a card on the table, a phase key, a button in a pick
function tutRect(el) { const sr = stage.getBoundingClientRect(), k = sr.width / stage.offsetWidth, r = el.getBoundingClientRect(); return { l: (r.left - sr.left) / k, t: (r.top - sr.top) / k, w: r.width / k, h: r.height / k }; }
function tutHandPoly(el) { const sr = stage.getBoundingClientRect(), k = sr.width / stage.offsetWidth, r = el.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight;
  const m = new DOMMatrix(getComputedStyle(el).transform), a = Math.atan2(m.b, m.a), cx = (r.left + r.width / 2 - sr.left) / k, cy = (r.top + r.height / 2 - sr.top) / k;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const px = x * W / 2, py = y * H / 2; return [cx + px * Math.cos(a) - py * Math.sin(a), cy + px * Math.sin(a) + py * Math.cos(a)]; }); }
function tutCardPoly(u) { if (!table || !table.has(u)) return null; const t = table.cardScreen(u, -1), b = table.cardScreen(u, 1); if (!t || !b) return null; const c = table.cards.get(u), half = (c && c.def ? table.CH : table.CW) / 2;
  const v = c.g.position.clone(), ex = table.project(v.clone().setX(v.x + half)), mid = { x: (t.x + b.x) / 2 }, hw = Math.abs(ex.x - mid.x) || 30;
  return [[mid.x - hw, t.y], [mid.x + hw, t.y], [mid.x + hw, b.y], [mid.x - hw, b.y]]; }
const tutBox = poly => { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) }; };
const rectPoly = (r, pad = 0) => [[r.l - pad, r.t - pad], [r.l + r.w + pad, r.t - pad], [r.l + r.w + pad, r.t + r.h + pad], [r.l - pad, r.t + r.h + pad]];
const tutVis = el => el && el.offsetParent && el.getBoundingClientRect().width > 4;
function tutTarget(pr, at) {
  if (at === 'hand') { const cs = $$('#hand .hc'); if (!cs.length) return null; const ps = cs.flatMap(tutHandPoly), b = tutBox(ps); return { poly: rectPoly({ l: b.l, t: b.t, w: b.r - b.l, h: b.b - b.t }, 6), hand: true }; }
  if (at === 'phase') { const els = $$('#phTrack .pht').filter(tutVis); if (!els.length) return null;   // the bar's two halves of phase names (the track itself covers the whole screen)
    const rs = els.map(tutRect), l = Math.min(...rs.map(r => r.l)), t = Math.min(...rs.map(r => r.t)), r2 = Math.max(...rs.map(r => r.l + r.w)), b = Math.max(...rs.map(r => r.t + r.h)); return { poly: rectPoly({ l, t, w: r2 - l, h: b - t }, 8) }; }
  if (at === 'gy') { const el = pileEls['1:gy']; if (tutVis(el)) return { poly: rectPoly(tutRect(el), 8) }; return null; }
  if (!pr || !pr.opts || !pr.opts.length) return null; const o = pr.opts[0], key = o.key;
  if (['bp', 'endbp', 'end', 'm2'].includes(key) || o.kind === 'phase') { const el = [$(`#phTrack [data-k="${key}"]`), $('#phNext'), $('#dial')].find(tutVis); return el ? { poly: rectPoly(tutRect(el), 6), el } : null; }
  const btn = [...document.querySelectorAll(`#stage [data-k="${CSS.escape(key)}"]`)].find(tutVis);
  if (btn && btn.closest('.dlg')) return { poly: rectPoly(tutRect(btn), 4), el: btn, dlg: true };
  const hc = o.u != null && $(`#hand .hc[data-u="${o.u}"]`); if (tutVis(hc)) return { poly: tutHandPoly(hc), el: hc, hand: true, u: o.u };
  const cp = o.u != null && tutCardPoly(o.u); if (cp) return { poly: cp, u: o.u };
  if (btn) return { poly: rectPoly(tutRect(btn), 4), el: btn };
  return null;
}
// draw the coach: veil with a hole round the target, the bubble, its tail and the coach's mark
function tutDraw(o) {
  const L = tutL(); L.innerHTML = ''; const W = stage.offsetWidth, H = stage.offsetHeight, M = MOBILE;
  const busy = !!($('#amenu') || (D && D.zoneMode) || (D && D.atkMode)); const tg = busy ? null : o.tg; const tgB = tg && tutBox(tg.poly);
  if (tg && !tg.dlg) { const P = tg.poly, cx = (tgB.l + tgB.r) / 2, cy = (tgB.t + tgB.b) / 2, g = P.map(([x, y]) => [cx + (x - cx) * 1.06, cy + (y - cy) * 1.045].join(',')).join(' ');
    L.insertAdjacentHTML('beforeend', `<svg class="tveilsvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><filter id="tglo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${M ? 5 : 9}"/></filter></defs>
      <path fill="rgba(10,7,5,.66)" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${P.map(p => p.join(' ')).join(' L')}Z"/>${`<polygon points="${g}" fill="none" stroke="#ff5b1f" stroke-width="${M ? 6 : 10}" filter="url(#tglo)" opacity=".95"/>
      <polygon points="${g}" fill="none" stroke="#ffb21f" stroke-width="${M ? 2.5 : 3.5}" stroke-linejoin="round"/>`}</svg>`); }
  else if (o.dim) L.insertAdjacentHTML('beforeend', `<div class="tveilflat"></div>`);
  if (tg && tg.dlg && tg.el) tg.el.classList.add('tutglow');
  let muteB = null; if (o.mute) { const P = o.mute, b = tutBox(P), cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, w = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), h = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]);
    muteB = { cx, top: cy - h / 2 - (M ? 8 : 14) }; L.insertAdjacentHTML('beforeend', `<div class="tmute" style="left:${cx - w / 2}px;top:${muteB.top}px;width:${w}px;height:${h}px"></div>`); }
  const keys = o.next ? `<button class="tkey pri" data-t="next">${o.nextLab || 'Next'}${tic('arrow', 16)}</button><button class="tkey ghost tskip" data-t="skip">Skip tutorial${tic('skip', 15)}</button>`
    : `<button class="tkey" data-t="repeat">${tic('redo', 16)}Repeat</button><button class="tkey" data-t="hint">${tic('bulb', 16)}Hint</button><button class="tkey ghost tskip" data-t="skip">Skip tutorial${tic('skip', 15)}</button>`;
  const b = document.createElement('div'); b.className = 'tz tpanel tbub' + (M ? ' m' : ''); b.id = 'tutBub';
  b.innerHTML = `<div class="tbh"><div class="kick">Coach</div><div class="tbp">${tutProg(Math.max(1, Math.min(TUT_TURNS, (D && D.turn) || 1)))}</div></div>
    <div class="tbt${o.no ? ' no' : ''}">${o.t}</div>${o.l ? `<div class="tbl">${o.l}</div>` : ''}${o.w ? `<div class="tbw">${o.w}</div>` : ''}<div class="tbk">${keys}</div>`;
  b.onclick = e => { const k = e.target.closest('[data-t]'); if (!k) return; S.play('click'); if (o.on) o.on(k.dataset.t); };
  L.appendChild(b); const bw = M ? W - 20 : 470, bh = b.offsetHeight; b.style.width = bw + 'px';
  const BH = b.offsetHeight; let left, top, tx = null, ty = null, below = false;
  const pt = muteB || (tgB && { cx: (tgB.l + tgB.r) / 2, top: tgB.t, bottom: tgB.b });
  if (M) { left = 10;
    if (busy) top = 8;
    else if (pt && !(tg && tg.dlg)) { tx = pt.cx + (muteB ? 0 : 8); if (pt.top - 100 - BH > 8) { top = pt.top - 100 - BH; ty = pt.top - 2; } else { top = Math.min(H - BH - 8, (pt.bottom || pt.top) + 60); ty = (pt.bottom || pt.top) + 2; below = true; } }
    else if (tg && tg.dlg) top = 8; else top = o.low ? H - BH - 96 : Math.max(8, H * .4 - BH / 2); }
  else { if (busy || (tg && tg.dlg)) { left = 40; top = 110; }
    else if (pt) { const hand = (tg && tg.hand) || muteB; tx = muteB ? pt.cx : pt.cx + 40;
      left = muteB ? tx - 45 : Math.min(tx + 100, W - bw - 40);
      if (pt.top - 85 - BH > 20 || hand) { top = Math.max(20, pt.top - 85 - BH); ty = pt.top + 2; } else { top = Math.min(H - BH - 20, (pt.bottom || pt.top) + 60); ty = (pt.bottom || pt.top) - 2; below = true; }
      left = Math.max(20, Math.min(W - bw - 20, left)); }
    else { left = W - bw - 60; top = Math.round(H * .48); } }
  b.style.left = left + 'px'; b.style.top = top + 'px';
  if (tx != null) { const by = below ? top : top + BH, A = M ? Math.max(left + 20, Math.min(left + bw - 52, tx - 40)) : Math.max(left + 20, Math.min(left + bw - 90, left + 40)), C = A + (M ? 32 : 70);
    L.insertAdjacentHTML('beforeend', `<svg class="ttail" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="M${A} ${by} L${tx} ${ty} L${C} ${by}Z" fill="#1c1612" stroke="#ff5b1f" stroke-width="2" stroke-linejoin="round"/><rect x="${A + 1.5}" y="${by - 2.5}" width="${C - A - 3}" height="5" fill="#1c1612"/></svg>`); }
  L.insertAdjacentHTML('beforeend', M ? `<div class="tmark m" style="left:${left + 6}px;top:${top - 40}px"><img src="assets/logo-t4.png" alt=""></div>`
    : `<div class="tmark" style="left:${left - 54}px;top:${top - 58}px"><div class="tmk"><img src="assets/logo-t4.png" alt=""></div><div class="mono tmkl">COACH</div></div>`);
}
// the bubble for the step you're on: its lines before (each with Next), then the play itself
function tutStepLines(i) { const c = TUT_COACH[i] || {}, st = TUT_STEPS[i] || [], nm = st[2] || '';
  return { t: c.t || (st[1] === 'end' ? 'End your turn' : 'Your move'), l: tutV(c.l) || (TUT_HOW[st[1]] ? TUT_HOW[st[1]](nm, st[3]) : ''), w: tutV(c.w), n: tutV(c.n) }; }
function tutShow(pr) {
  if (!D || !D.tut || D.over) return; const T = D.tut;
  if (!pr || pr.tut == null) { if (!T.narr) tutClear(); return; }
  const i = pr.tut; if (T.i !== i) { T.i = i; T.pre = 0; T.hint = false; T.no = null; }
  const c = TUT_COACH[i] || {}, pre = c.pre || [];
  if (T.pre < pre.length) { const p = pre[T.pre]; T.drawn = () => tutDraw({ t: p.t, l: tutV(p.l), w: tutV(p.w), next: true, dim: !p.at, tg: p.at ? tutTarget(pr, p.at) : null, mute: null, low: true,
    on: k => { if (k === 'skip') return tutSkip(); T.pre++; tutShow(D.prompt); } }); T.drawn(); return; }
  const s = tutStepLines(i), st = TUT_STEPS[i];
  const why = T.hint ? `<b class="thw">How:</b> ${TUT_HOW[st[1]] ? TUT_HOW[st[1]](st[2] || '', st[3]) : s.l}` : s.w;
  T.drawn = () => {
    if (T.no) { const nm = T.no.name; tutDraw({ t: `Not yet: ${nm}`, no: true, l: T.no.why, w: s.n || s.l, tg: tutTarget(pr), mute: T.no.poly, on: tutKeyAct }); return; }
    tutDraw({ t: s.t, l: s.l, w: why, tg: tutTarget(pr), on: tutKeyAct }); };
  T.drawn();
}
function tutKeyAct(k) { const T = D && D.tut; if (!T) return;
  if (k === 'skip') return tutSkip();
  if (k === 'repeat') { T.no = null; T.hint = false; T.pre = 0; const b = $('#tutBub'); tutShow(D.prompt); const nb = $('#tutBub'); if (nb) { nb.classList.remove('tpulse'); void nb.offsetWidth; nb.classList.add('tpulse'); } }
  if (k === 'hint') { T.no = null; T.hint = true; tutShow(D.prompt); const nb = $('#tutBub'); if (nb) nb.classList.add('tpulse'); }
}
// Kaiba's plays and what yours did: a line with Next, read before the duel goes on (the host has already moved on; the game waits here)
function tutNarrate(i) {
  const c = TUT_COACH[i]; if (!c || !c.after || !D || !D.tut) return Promise.resolve();
  const a = c.after, T = D.tut; T.narr = true;
  return new Promise(res => { T.drawn = () => tutDraw({ t: a.t, l: tutV(a.l), w: tutV(a.w), next: true, tg: a.at ? tutTarget(null, a.at) : null, low: true, dim: false,
    on: k => { if (k === 'skip') return tutSkip(); T.narr = false; T.drawn = null; tutClear(); res(); } }); T.drawn(); });
}
async function tutSkip() { if (!(await ask('Leave the tutorial? You can play it again any time from Settings.', 'Leave'))) return;
  tutClear(); W.postMessage({ type: 'giveup' }); clearResume(); duelLive(false); D = null; show('title'); }
// while the coach is reading a line with Next (or narrating a play), no card can be played yet (Zack, 2026-12-07: "highlighting celtic during another tutorial step allows summon")
function tutLocked() { const T = D && D.tut; if (!T || D.over) return false; const pre = (TUT_COACH[T.i] || {}).pre || []; return !!T.narr || T.pre < pre.length; }
// a dimmed hand card: why not yet, its outline white, the step's line under it
function tutNotYet(u, el) { const T = D.tut, h = D.disp && D.disp.p[0].hand.find(x => x.u === u), id = h && h.id, c = id != null && FM.goat.cards.find(x => String(x.id) === String(id)), nm = c ? c.n : 'This card';
  const r = TUT_NOT[nm], mons = D.view ? D.view.p[0].m.filter(Boolean).length : 0;
  const why = typeof r === 'number' ? `It's Level ${r}, so it needs ${r >= 7 ? 2 : 1} Tribute${r >= 7 ? 's' : ''}, and you have ${mons ? (mons === 1 && r >= 7 ? 'only 1 monster' : 'used your Normal Summon') : 'no monsters'} to Tribute yet.` : r || 'Not this card right now.';
  T.no = { name: nm, why, poly: tutHandPoly(el) }; S.play('error'); if (T.drawn) T.drawn(); clearTimeout(T.noT); T.noT = setTimeout(() => { if (D && D.tut === T && T.no) { T.no = null; tutShow(D.prompt); } }, 6000); }
$('#hand').addEventListener('click', e => { if (!D || !D.tut || D.over) return; const c = e.target.closest('.hc'); if (!c) return; const u = +c.dataset.u;
  if (tutLocked()) { e.stopImmediatePropagation(); e.preventDefault(); const nb = $('#tutBub'); if (nb) { nb.classList.toggle('tpulse', false); void nb.offsetWidth; nb.classList.add('tpulse'); } return; }
  const ok = D.prompt && D.prompt.opts && D.prompt.opts.some(o => o.u === u); if (ok) { D.tut.no = null; return; } e.stopImmediatePropagation(); e.preventDefault(); tutNotYet(u, c); }, true);
// redraw on resize and while a card's menu or a zone pick opens and closes (the veil steps aside so the menu and lit zones stay clear)
let tutTick = null; function tutWatch(on) { clearInterval(tutTick); tutTick = null; if (!on) return; let last = '';
  tutTick = setInterval(() => { if (!D || !D.tut) return tutWatch(false); const k = [!!$('#amenu'), !!(D.zoneMode), !!D.atkMode, !!$('.dlg'), stage.offsetWidth, stage.offsetHeight, ($('#hand') || {}).childElementCount].join(); if (k !== last) { last = k; if (D.tut.drawn && $('#tutBub')) D.tut.drawn(); } }, 300); }
// the end card (B-*-5-end): what you learned, the badge, then a duel against Beginner (Hints on) or the Deck Builder
function tutEnd(win) {
  tutClear(); tutWatch(false); if (!win) { D = null; show('title'); return; }
  const first = !localStorage.getItem(TUT_K); try { localStorage.setItem(TUT_K, String(Date.now())); } catch (e) {} const M = MOBILE;
  const L = ['Normal Summon a monster, and when one needs a Tribute', 'Attack, and how battle damage comes off Life Points', 'Set a Trap and spring it on your opponent\'s turn', 'Clear the field with a Spell like Dark Hole', 'Win by taking your opponent to 0 Life Points'];
  const v = document.createElement('div'); v.className = 'tveil'; v.style.background = 'rgba(10,7,5,.8)'; const p = document.createElement('div'); p.className = 'tz tpanel tsheet tend' + (M ? ' m' : '');
  const body = `<div style="display:flex;align-items:center;gap:14px;margin-bottom:${M ? 12 : 16}px"><div style="width:${M ? 48 : 60}px;height:${M ? 48 : 60}px;flex:none;border-radius:14px;background:linear-gradient(#ffcf5a,#ffb21f);color:#1a120c;display:flex;align-items:center;justify-content:center">${tic('trophy', M ? 26 : 32)}</div>
      <div><div class="kick" style="color:#ffb21f">Tutorial complete</div><div style="font-weight:700;font-size:${M ? 25 : 34}px;line-height:1.1;margin-top:4px">You won your first duel</div></div></div>
    <div style="margin-bottom:${M ? 14 : 18}px">${tutProg(TUT_TURNS + 1)}</div>
    <div class="mono" style="font-size:11px;letter-spacing:.14em;color:#b9a68c;margin-bottom:10px">WHAT YOU LEARNED</div>
    <ul class="tbul" style="${M ? 'gap:8px' : ''}">${L.map(x => `<li style="${M ? 'font-size:15px' : ''}"><span class="ck">${tic('check', 15)}</span>${x}</li>`).join('')}</ul>
    <div class="tebadge"><span class="tebi"><svg viewBox="0 0 512 512"><path d="${TUT_CAP}"/></svg></span><span><span class="mono">${first ? 'NEW BADGE' : 'BADGE'}</span><b>Graduate</b></span></div>
    <div class="mono" style="font-size:11px;letter-spacing:.14em;color:#b9a68c;margin:${M ? 18 : 24}px 0 6px">NEXT</div><div style="font-size:${M ? 14 : 15}px;color:#d8c8b0;margin-bottom:10px">Now try it on your own: same decks, no script, against the Beginner computer.</div>
    <div style="display:flex;gap:10px;${M ? 'flex-direction:column' : ''}"><button class="tkey pri" data-t="free" style="flex:${M ? 'none' : 1};height:${M ? 54 : 52}px;font-size:17px">${tic('swords', 18)}Duel the Beginner computer</button><button class="tkey" data-t="build" style="flex:${M ? 'none' : 1};height:${M ? 50 : 52}px;font-size:16px">${tic('layers', 18)}Build your own deck</button></div>
    <div style="text-align:center;margin-top:12px"><button class="tkey ghost" data-t="again" style="height:auto;font-size:14px;gap:6px">${tic('redo', 14)}Replay the tutorial</button></div>`;
  p.innerHTML = M ? `<div class="tgrab"></div><div style="padding:8px 18px 22px">${body}</div>` : `<div class="tstripes"></div><div style="padding:26px 30px 22px">${body}</div>`;
  p.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.play('click'); v.remove(); p.remove(); const t = b.dataset.t; D = null;
    if (t === 'free') { const d = tutDecks(true); SEL.level = 'beginner'; startDuel(null, { fmt: 'goat', you: { ...d.you, name: 'Starter Deck Yugi' }, cpu: { ...d.cpu, name: 'Starter Deck Kaiba' }, hintsOn: true }); }
    else if (t === 'build') show('build'); else if (t === 'again') tutGo(); };
  stage.append(v, p);
}

function tourReplay() { localStorage.removeItem('lrplay:tours'); localStorage.removeItem('lrplay:tour'); toast('Tours will show again on each screen.'); show('title'); }
async function saveDeck() {
  const d = B.deck;
  // a deck's first save asks for its name (Zack, 2026-11-24: "when clicking save for the first time on a deck, we should prompt them to name it")
  if (!MY().some(x => x.id === d.id)) { const r = await nameDeckDlg(d.fmt || B.fmt, d.name === 'My new deck' ? '' : d.name, d.folder || (FOLD[d.fmt || B.fmt] && FOLD[d.fmt || B.fmt] !== '~nb' ? FOLD[d.fmt || B.fmt] : '')); if (r == null) return; if (!r.name.trim()) { toast('Give your deck a name to save it.'); S.play('error'); return; } d.name = r.name.trim().slice(0, 40);
    if (r.folder) { const fl = FOLDERS(d.fmt || B.fmt); if (!fl.includes(r.folder)) saveFolders(d.fmt || B.fmt, [...fl, r.folder]); d.folder = r.folder; } else delete d.folder; }
  d.name = (d.name || '').trim() || 'My deck'; d.updated = Date.now(); const prev = MY().find(x => x.id === d.id); if (prev) { d.was = prev.was; if (prev.ord != null) d.ord = prev.ord; else delete d.ord; deckRenamed(d, prev.name); }
  const all = MY().filter(x => x.id !== d.id); all.unshift(JSON.parse(JSON.stringify(d))); saveMY(all); B.dirty = false; S.play('summon');
  toast(deckProblems(d.fmt, d).length ? `Saved "${d.name}". Fix the problems listed before dueling with it.` : `Saved "${d.name}". Pick it under My decks before a duel.`); renderDeckSide(); saveNotice();
}
function ask(text, yes = 'Yes', no = 'Cancel', space = null) {
  return new Promise(res => {
    S.play('open'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg'; p.style.zIndex = 70;
    // the question is the heading, anything after it a muted line (game-design, 2026-12-02: no all-caps heading on confirm dialogs)
    const m = /^(.*?[?.!])\s+(.+)$/s.exec(text), q = m ? m[1] : text, more = m ? m[2] : '';
    p.classList.add('askd'); p.innerHTML = `<h3 class="askq">${esc(q)}</h3>${more ? `<p class="askm">${esc(more)}</p>` : ''}<div class="btns"><button class="gb" data-n>${esc(no)}<span class="shine"></span></button><button class="gb pri" data-y>${esc(yes)}<span class="shine"></span></button></div>`;
    // Confirm plays: the Pass key says yes when its Activate (or Confirm) switch is on (Duel keys, Hotfix v732)
    const sk = e => { if (!p.isConnected) return document.removeEventListener('keydown', sk, true); if (space && SPACE(e, space)) { e.preventDefault(); e.stopImmediatePropagation(); S.play('confirm'); done(true); } };
    if (space) document.addEventListener('keydown', sk, true);
    stage.append(v, p); const done = r => { document.removeEventListener('keydown', sk, true); v.remove(); p.remove(); res(r); };
    v.onclick = () => done(false); p.onclick = e => { if (e.target.closest('[data-y]')) { S.play('confirm'); done(true); } else if (e.target.closest('[data-n]')) { S.play('back'); done(false); } };
  });
}
/* Start from a deck (game-design's spec play/mockups/start-from/, Zack OK'd 2026-12-03): tabs (My decks, Favorites, the format's tiers),
   poster tiles with version chips, a Start from this deck bar; web a centered panel, phones a bottom sheet. Each tab shows only its own tier
   (Zack: the mock-up's Top 5 showed a Competitive deck). The copy takes the picked version's Main, Extra and Side. */
const SF = { fmt: null, tab: null, q: '', sel: null };
function startFromPicker(f0) {
  SF.fmt = f0; SF.q = ''; SF.sel = null;
  SF.tab = 'all';   // opens on All (Zack, 2026-12-03)
  for (const x of $$('#sfPanel, #sfVeil')) x.remove();
  const v = document.createElement('div'); v.id = 'sfVeil'; v.className = 'sfveil'; const p = document.createElement('div'); p.id = 'sfPanel'; p.className = 'pn sfpanel';
  stage.append(v, p);
  const close = () => { for (const x of $$('#sfPanel, #sfVeil')) x.remove(); closeDeckPop(); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape' && !$('#dkPop') && !$('.dlist')) { e.preventDefault(); e.stopImmediatePropagation(); close(); } };   // a deck list open on top closes first
  document.addEventListener('keydown', key, true); v.onclick = close;
  const start = d => { if (!d) return; const own = !!d.custom; const fx = SF.fmt;
    B.fmt = fx; B.deck = { ...newDeck(fx), name: (own ? d.name + ' (copy)' : 'My ' + d.name).slice(0, 40), main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])] }; B.dirty = true;
    close(); S.play('click'); setBView('build'); renderBuilder(); toast(`${d.name} copied. Change it and Save it as your own.`); };
  const draw = keep => {
    const g0 = p.querySelector('.sfg'), top = keep && g0 ? g0.scrollTop : 0;
    const f = SF.fmt, tiers = TIERS[f], q = SF.q.trim().toLowerCase(), all = allDecks(f);
    const match = d => !q || d.name.toLowerCase().includes(q);   // deck names only (Zack, 2026-12-03: "not search by cards, only deck names")
    const inTab = d => SF.tab === 'all' ? true : SF.tab === 'my' ? d.custom : SF.tab === 'fav' ? !d.custom && isFav(f, d.key) || d.custom && isFav(f, d.key) : !d.custom && d.tier === SF.tab;
    const tierAt = d => d.custom ? -1 : tiers.indexOf(d.tier);   // All (Zack, 2026-12-03: "start from a deck should have an 'all' option"): your decks, then the tiers in order
    const list = all.filter(d => inTab(d) && match(d)).sort((a, b) => (SF.tab === 'all' ? tierAt(a) - tierAt(b) : 0) || ((b.first || 0) - (a.first || 0) || (b.share || 0) - (a.share || 0)) || (['Starter', 'Casual'].includes(a.tier) || a.custom ? a.name.localeCompare(b.name) : 0));
    if (SF.sel && !list.some(d => d.key === SF.sel)) SF.sel = null;
    const sel = SF.sel && all.find(d => d.key === SF.sel);
    const tabs = [['all', 'All'], ['my', 'My decks'], ['fav', 'Favorites'], ...tiers.map(t => [t, TIERNAME[t] || t])];
    const tile = d => { const n = d.main.length, meta = d.share != null ? `${d.share}% of the meta · ${n} cards` : `${n} cards`;
      return `<div class="sftile ${d.key === SF.sel ? 'on' : ''}" data-k="${esc(d.key)}" role="button" tabindex="0"><span class="sfp" style="${posterBg(posterId(f, d))}"></span><span class="sfm"><span class="tg sm ${d.tier === tiers[0] ? 'hot' : ''}">${d.custom ? 'Yours' : esc(TIERNAME[d.tier] || d.tier)}</span><b>${esc(d.name)}</b>${d.versions ? verChip(d, MOBILE) : ''}${MOBILE ? '' : `<i>${meta}</i>`}</span></div>`; };
    const empty = SF.tab === 'my' ? 'No decks of your own yet.' : SF.tab === 'fav' ? 'No favorites yet. Tap the star on any deck to add it here.' : q ? `No deck matches “${esc(SF.q.trim())}” in this tab.` : 'No decks in this tier.';
    p.innerHTML = `<div class="sfh"><div><div class="kick">Deck Builder · ${f === 'goat' ? 'Goat' : 'Edison'}</div><h3>Start from a deck</h3></div>${MOBILE ? '' : '<button class="sfx" data-x aria-label="Close"><svg><use href="#i-x"/></svg></button>'}</div>
      <div class="sfs"><div class="dksearch"><svg><use href="#i-search"/></svg><input id="sfQ" type="search" placeholder="Search decks" autocomplete="off" value="${esc(SF.q)}"></div><div class="sff">${['goat', 'edison'].map(x => `<button class="${x === f ? 'on' : ''}" data-f="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div></div>
      <div class="sft">${tabs.map(([k, n]) => `<button class="${SF.tab === k ? 'on' : ''}" data-t="${esc(k)}">${esc(n)}</button>`).join('')}${MOBILE ? '' : '<span class="sfn">Makes a copy. The original never changes.</span>'}</div>
      ${srcCredit(f) ? `<div class="tdsrc sfsrc">${srcCredit(f)}</div>` : ''}
      <div class="sfg">${list.length ? list.map(tile).join('') : `<p class="sfe">${empty}</p>`}</div>
      <div class="sfb">${sel ? `<span class="sfbp" style="${posterBg(posterId(f, sel))}"></span><span class="sfbn"><small>Selected</small><b>${esc(sel.name)}</b></span>` : '<span class="sfbn"><small>Selected</small><b class="mute">Pick a deck above</b></span>'}<span class="sp"></span>${MOBILE ? '' : `<button class="sfk" data-list ${sel ? '' : 'disabled'}>See list</button>`}<button class="sfk pri" data-go ${sel ? '' : 'disabled'}>Start from this deck →</button></div>`;
    const qi = p.querySelector('#sfQ'); qi.oninput = () => { SF.q = qi.value; const pos = qi.selectionStart; draw(); const n = p.querySelector('#sfQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} };
    if (top) p.querySelector('.sfg').scrollTop = top;
  };
  p.onclick = e => {
    if (e.target.closest('[data-x]')) { close(); return; }
    const fb = e.target.closest('[data-f]'); if (fb) { if (fb.dataset.f !== SF.fmt) { SF.fmt = fb.dataset.f; SF.sel = null; SF.tab = 'all'; S.play('click'); draw(); } return; }
    const tb = e.target.closest('[data-t]'); if (tb) { SF.tab = tb.dataset.t; SF.sel = null; S.play('click'); draw(); p.querySelector('.sfg').scrollTop = 0; return; }
    const vb = e.target.closest('[data-ver]'), vd = vb && allDecks(SF.fmt).find(x => x.key === vb.dataset.ver); if (vd && vd.versions && vd.versions.length > 1) { e.stopPropagation(); S.play('click'); openVersions(vd, vb, () => { SF.sel = vd.key; draw(true); }); return; }
    const sel = SF.sel && allDecks(SF.fmt).find(d => d.key === SF.sel);
    if (e.target.closest('[data-go]')) { start(sel); return; }
    if (e.target.closest('[data-list]')) { if (sel) deckList(SF.fmt, sel, SF.fmt === 'goat' ? 'Goat' : 'Edison', { sep: ' · ', tier: sel.custom ? 'Yours' : TIERNAME[sel.tier] || sel.tier, copy: () => start(sel) }); return; }
    const t = e.target.closest('[data-k]'); if (t) { if (SF.sel === t.dataset.k && !MOBILE && e.detail > 1) { start(sel); return; } SF.sel = t.dataset.k; S.play('click'); draw(true); }
  };
  p.ondblclick = e => { const t = e.target.closest('[data-k]'); if (t && !MOBILE) { SF.sel = t.dataset.k; start(allDecks(SF.fmt).find(d => d.key === SF.sel)); } };
  draw(); if (MOBILE) phoneSheet(p, close);
}
function pickDialog(title, list, onPick, empty) {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 59; const p = document.createElement('div'); p.className = 'pn dlg'; p.style.zIndex = 60;
  p.innerHTML = `<h3 class="disp">${esc(title)}</h3><div class="opts" style="max-height:640px;overflow:auto">${list.length ? list.map((x, i) => `<button class="gb wide" data-i="${i}"><span class="lbl">${esc(x.name)}</span><span class="mute" style="margin-left:auto;font-size:14px;text-transform:none;letter-spacing:0">${x.sub ? esc(x.sub) + ' · ' : ''}${x.main.length} cards</span><span class="shine"></span></button>`).join('') : `<div class="mute">${esc(empty || '')}</div>`}</div><div class="btns"><button class="gb sm" data-x>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const close = () => { v.remove(); p.remove(); };
  v.onclick = close; p.onclick = e => { if (e.target.closest('[data-x]')) return close(); const b = e.target.closest('[data-i]'); if (b) { close(); onPick(list[+b.dataset.i]); S.play('click'); } };
}
// in the middle of a best of three, Rematch (and Enter) on Results and the home Continue card go on to siding for the next game, like
// the end-of-duel bar; they used to call startDuel straight away, skipping siding and the loser's choice of who goes first (2026-12-02)
const matchNext = () => !!(MATCH && typeof MATCH === 'object' && !MATCH.done && !RP);
function nextGame() { if (matchNext()) { show('title'); sideScreen(); } else startDuel(); }
$('#resAgain').onclick = () => nextGame();
$('#resLog').onclick = () => logDialog(); $('#resRew').onclick = () => rewindPick();

/* =====================================================================================================
   THE DUEL
   ===================================================================================================== */
let table = null, camData = null, D = null; // D: the duel's client state
const CAMS = {};
async function ensureTable() {
  if (table) return;
  /* the first board of a visit goes through the same retry as a rebuild: a browser that refuses a 3D context once ("Error creating WebGL
     context") threw out of startDuel and left a dead duel screen (a player's report R-1360, 2026-12-08: "the game keeps crashing") */
  await makeTableRetry();
}
async function makeTable() {
  const key = MOBILE && !LAND ? 'shop-m' : 'shop';
  camData = CAMS[key] || (CAMS[key] = await (await fetch(`assets/scenes/${key}-camera.json`)).json());
  // desktop camera mock-ups (Zack, 2026-12-01: "make the board view angle less angled and close to straight down... make them look smaller by
  // making it seem like we are further away"): ?cam=a|b|c lifts the camera (pitch above the table) and backs it off with a longer lens
  const CAMV = { a: { pitch: 58, dist: 7.0, lens: 26, ty: -0.2 }, b: { pitch: 66, dist: 9.0, lens: 32, ty: -0.35 }, c: { pitch: 75, dist: 11.5, lens: 40, ty: -0.45 } }[new URLSearchParams(location.search).get('cam') || 'c'];   // C is the pick (Zack, 2026-12-01: "i like C"); ?cam=old is the old camera
  if (CAMV && !MOBILE) { const r = CAMV.pitch * Math.PI / 180, t = [0, CAMV.ty, 0]; camData = { ...camData, lens: CAMV.lens, target: t, loc: [0, t[1] - CAMV.dist * Math.cos(r), CAMV.dist * Math.sin(r)] }; }
  // the duel board (boards.js): none is today's Card Shop scene
  const MAT = matChoice(SET.table), WIDE = !MOBILE && !!MAT && new URLSearchParams(location.search).has('wide'); if (WIDE) wideZones();   // wide zones tried and turned down (Zack, 2026-12-01: "lets flip that back"); ?wide shows them
  table = new Table($('#gl'), camData, { tokenArt: TOKEN_ART, tokenTile, phone: MOBILE, lite: GL_LITE, view: MOBILE ? mview() : undefined, layout: MAT ? layoutOf(MAT) : null, defS: WIDE ? 1 : 0 });
  $('#scene').classList.toggle('mat', !!MAT);
  if (MAT) $('#stage').dataset.mat = MAT; else delete $('#stage').dataset.mat;   // the duel screen's plates and keys match the board (css/boards-ui.css)
  if (MAT) new Board(table, MAT, { phone: MOBILE, rec: id => rec(D ? D.fmt : SEL.fmt, id) });
  table.speed = SPEED[SET.speed]; if (!MOBILE && HAND_SMALL()) table.zoomView(WEB_ZOOM);
  table.bindPointer($('#gl'), toStage);
  table.onHover = h => { $('#gl').classList.toggle('point', !!(h && (h.u != null || h.pile || h.zone))); if (!D) return; if (h && h.u != null) { inspectU(h.u); hoverAct(h.u); } else { hoverLeave(); if (h && h.pile) hoverPile(h.pile); else unhover(); } };
  table.onClick = h => { if (D && !MOBILE && h && h.u != null) { const c = findU(h.u); if (c && c.id != null) pinInspect(c.id); } if (D && !tutLocked()) fieldClick(h); if (!h) hideInspect(); };
  table.onFrame = frameOverlay;
  FX.init({ table, layer: $('#layer'), artUrl, rec, MOBILE, REDUCED, fmt: () => D ? D.fmt : SEL.fmt, sleep: ms => waitMs(ms) }); FX.setCutins(SET.cutins);
  // turn medallion and phase dial sit on the board's center line, just outside the mat
  const half = camData.board.BOARD_W / 2 + 0.62, L = table.project(new (table.camera.position.constructor)(-half, 0, 0)), R = table.project(new (table.camera.position.constructor)(half, 0, 0));
  if (!MOBILE) { Object.assign($('#turnm').style, { left: L.x + 'px', top: L.y + 'px' }); Object.assign($('#dial').style, { left: R.x + 'px', top: R.y + 'px' }); }
  if (!MOBILE) { $('#turnm').style.removeProperty('display'); } else { $('#turnm').style.left = $('#turnm').style.top = $('#dial').style.left = $('#dial').style.top = ''; }
  if (TOUCH) mobileDuelInput();
  if (MOBILE) placeMid();
}
// turning a phone mid-duel: a fresh table (and canvas) for the new layout's camera, then every card, pile and highlight put back
// the 3D table lost its graphics context and it didn't come back (table.js): build a new one in place, at most once every 10 s
// on phones and tablets a drop switches to the light board (table.js lite) for the rest of the visit, and a reload keeps it (R-1267)
let GL_LITE = (() => { try { return sessionStorage.getItem('lrplay:gllite') === '1'; } catch (e) { return false; } })();
function goLite() { if (GL_LITE || !TOUCH) return; GL_LITE = true; try { sessionStorage.setItem('lrplay:gllite', '1'); } catch (e) { /* ignore */ } }
// a second drop inside the 10 s window used to be thrown away, so the board stayed blank for good with nothing to tap (R-1138, retested
// 2026-12-06: drop, rebuild, drop again = empty field): it now waits for the window to end and rebuilds then; 3 drops in 2 minutes offer a reload
let glRebuiltAt = 0, glLater = 0, glDrops = [], glAsked = false;
addEventListener('lr:gllost', () => {
  if (!table) return;
  const wait = glRebuiltAt + 10000 - Date.now();
  if (wait > 0) { if (!glLater) glLater = setTimeout(() => { glLater = 0; if (table && table.lost && !table.dead) dispatchEvent(new CustomEvent('lr:gllost')); }, wait + 50); return; }
  glRebuiltAt = Date.now(); glDrops = glDrops.filter(t => glRebuiltAt - t < 120000); glDrops.push(glRebuiltAt);
  goLite(); toast('Reloading the board…', 3000);
  if (glDrops.length >= 3 && !glAsked && cur === 'duel') { glAsked = true; ask("This device keeps dropping the board's graphics. Reload the game? Your duel is saved and picks up where you left it.", 'Reload', 'Keep playing').then(y => { if (y) location.reload(); }); }
  rebuildTable();
});
// a phone that just dropped the 3D context (low memory, or the app sent to the background) can refuse a new one for a while: building the
// table then throws and left table = null for good, so the next board update crashed and the duel screen stayed blank (a player's report
// R-1153, 2026-12-04, "Blank duel screen"; likely R-1138's white field too). Try again once the page is visible, a fresh canvas each time.
async function makeTableRetry() {
  for (let n = 0; ; n++) {
    try { await makeTable(); return; } catch (e) {
      console.error('table', e); if (table) { try { table.dispose(); } catch (e2) {} table = null; }
      goLite(); if (n === 2) toast('Reloading the board…', 4000);
      // still no graphics after several tries (R-1267: it hung on that message): offer a reload, which picks the duel up where it was
      if (n === 4 && cur === 'duel') ask("The board can't get its graphics back on this device right now. Reload the game? Your duel is saved and picks up where you left it.", 'Reload', 'Keep trying').then(y => { if (y) location.reload(); });
      await new Promise(r => { const go = () => setTimeout(r, Math.min(10000, 1500 * (n + 1))); if (document.visibilityState === 'visible') go(); else document.addEventListener('visibilitychange', function f() { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', f); go(); }); });
      const c = document.createElement('canvas'); c.id = 'gl'; $('#gl').replaceWith(c);
    }
  }
}
async function rebuildTable() {
  const old = table; table = null; old.dispose();
  const c = document.createElement('canvas'); c.id = 'gl'; $('#gl').replaceWith(c);
  for (const el of [...badges.values()]) el.remove(); badges.clear(); for (const k in pileEls) { pileEls[k].remove(); delete pileEls[k]; }
  await makeTableRetry(); table.speed = SPEED[SET.speed];
  if (D && D.view) { D.piles = {}; reconcile(D.view); renderChain(); if (D.prompt) setPrompt(D.prompt); }
}
/* Google Analytics (Zack, 2026-11-29: "how can we see users who are playing? ... total players, new players, average daily/monthly"):
   learnretro.com's consent.js (loaded in index.html) shows the cookie banner and loads GA only after Accept, only on the live game.
   Two events count duels: duel_start and duel_finish, with the format, level and result only (no player id, nothing personal).
   Nothing is sent when GA isn't loaded (declined, preview, localhost) or for replays. */
function gaEvent(name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params); } catch (e) {} }
// the banner sits above the phone tab bar and hides during a duel or in the Deck Builder, so it never covers a control
function placeConsent() {
  const tabs = $('#mTabs'), r = tabs && getComputedStyle(tabs).display !== 'none' ? tabs.getBoundingClientRect() : null;
  document.documentElement.style.setProperty('--lrcb', (r && r.height ? Math.round(innerHeight - r.top + 8) : 8) + 'px');
  document.documentElement.dataset.scr = cur || '';
}
addEventListener('resize', () => setTimeout(placeConsent, 50));
// consent.js adds the banner after the page loads: place it as soon as it appears
new MutationObserver(() => { if (document.getElementById('lr-consent')) placeConsent(); }).observe(document.body, { childList: true });
setTimeout(placeConsent, 0);
async function startDuel(rp, again) {   // again: { fmt, you, cpu } replays the same decks (Restart duel), whatever the deck screen holds
  PRLIVE = null;   // a new duel replaces a practice duel left for Edit setup
  togglePause(false); pauseKey();   // a new duel never starts paused
  prPvOff(true);
  const PRX = !rp && again && again.practice || null, TUT = !rp && again && again.tutorial || null;   // TUT: the scripted tutorial duel (startTutorial)   // a Practice or Test hands duel (prPlay, testHandsGo): never counted
  if (!rp) clearResume();   // a new duel replaces the one waiting to be resumed
  // best of three (1.87): a match starts from the deck screen when Best of three was picked; the next games come back with again.match
  if (rp) MATCH = null; else if (!again && SEL.bo3) MATCH = 'new'; else if (PRX && PRX.bo3 && !again.match) MATCH = 'new'; else if (!again || !again.match) MATCH = null;   // Practice best of three (Discord #suggestions, Dec 7)
  const f = rp ? rp.format : again ? again.fmt : SEL.fmt, s = SEL[f];
  if (!rp && !again) markUsed(f, s.you);   // Default, favorites, then most recent first in the deck lists (deckOrder)
  const youDeck = rp ? rp.decks[0] : again ? again.you : deckByKey(f, s.you), cpuDeck0 = rp ? rp.decks[1] : again ? again.cpu : deckByKey(f, s.cpu); if (!youDeck || !cpuDeck0) { show('deck'); return; }
  // the Random pool (No Banlist spec): a new box or draft for the computer every duel, the next games of a match keep it
  const RPOOL = !rp && !PRX && !TUT && !(again && again.match) && SEL.rpool === true && rpAvail(f, youDeck), cpuDeck = RPOOL ? rpDeck(f, youDeck) : cpuDeck0;
  const RULE = rp ? rp.rule || null : PRX || TUT ? null : SEL.rule === 'nobanlist' || isNB(youDeck.pool || youDeck.draft) || (cpuDeck.rpool && isNB(cpuDeck.rpool)) ? 'nobanlist' : null;
  const mys0 = PRX ? !!(PRX.test && PRX.test.mys) : TUT ? false : !rp && !!SEL.mystery && !RPOOL && !(again && again.match); show('load'); $('#loadTxt').textContent = 'Shuffling…'; $('#loadSub').textContent = `${youDeck.name} vs ${mys0 ? 'a mystery deck' : cpuDeck.name} · ${f === 'goat' ? 'Goat' : 'Edison'} · ${levelName(SEL.level)}${MATCH && MATCH !== 'new' ? ` · Game ${MATCH.game}` : SEL.bo3 && !again && !rp ? ' · Best of three' : ''}`;
  if (TUT) $('#loadSub').textContent = 'Yugi vs Kaiba · Tutorial · 4000 Life Points';
  S.play('shuffle');
  await ensureTable();
  // ?demo (recordings of the duel's look, tools/record.mjs): you go first from a set-up Goat board, so a clip shows summons, attacks and a destroy at once
  const DEMO = f === 'goat' && new URLSearchParams(location.search).has('demo') ? [
    { hand: ['Black Luster Soldier - Envoy of the Beginning', 'Jinzo', 'Mystical Space Typhoon', 'Sinister Serpent'], m: ['Sangan'], gy: ['Shining Angel', 'Mystic Tomato'], turn: 2 },
    { m: ['Airknight Parshath', { n: 'Spirit Reaper', pos: 'def' }], st: [{ n: 'Sakuretsu Armor', pos: 'set' }], hand: ['Scapegoat', 'Book of Moon'] }] : null;
  // ?board=<JSON [yours, theirs]> (testing only: reproduce a reported position, the engine's cfg.board format; you go first)
  let BOARD = rp ? rp.board : PRX ? PRX.board : TUT ? TUT.board : DEMO; if (!rp && !PRX && !TUT) try { const b = new URLSearchParams(location.search).get('board'); if (b) BOARD = JSON.parse(b); } catch (e) { toast('That board is not valid JSON.'); }
  if (MATCH === 'new') MATCH = { id: Date.now().toString(36), fmt: f, level: SEL.level, lp: modeLP(), you: { ...youDeck, side: [...(youDeck.side || [])] }, cpu: { ...cpuDeck, side: [...(cpuDeck.side || [])] }, game: 1, score: [0, 0], games: [], ...(PRX ? { pr: { x: PRX } } : {}) };   // pr: a practice match, never counted; x is game 1's setup for Play again
  const first = rp ? rp.first || 0 : again && again.first != null ? again.first : BOARD ? 0 : Math.random() < 0.5 ? 0 : 1;
  const coin = $('#coin'); coin.className = 'coin ' + (first === 0 ? 'heads' : 'tails'); coin.style.animation = 'none'; void coin.offsetWidth; coin.style.animation = ''; S.play('coin');
  await sleep(1450); $('#loadTxt').textContent = first === 0 ? 'You go first' : 'The computer goes first'; S.play('turn');
  await sleep(1100);
  // Starting Life Points (I-1294, Dec 6): 8000, or 4000 for a short duel; a match keeps its own, a replay plays what was saved, practice is always 8000
  const LP0 = rp ? (rp.lp === 4000 ? 4000 : 8000) : PRX ? 8000 : TUT ? 4000 : MATCH && MATCH.lp ? MATCH.lp : modeLP();
  // reset the duel
  D = { seen: new Set(), fmt: f, you: youDeck.name, cpu: cpuDeck.name, youDeck, cpuDeck, first, q: [], busy: false, prompt: null, view: null, disp: null, lp: [LP0, LP0], lp0: LP0, turn: 0, phase: '', tp: first,
    chain: [], log: [], stats: { summons: 0, synchro: 0, destroyed: 0, biggest: 0, dealt: 0, chains: 0, mvp: new Map(), lastAtk: null }, over: null, sel: null, zoneMode: null, picks: null, skip: [0, 0] };
  D.xpt = xpTrack({ min: LP0, tStart: LP0 }); D.mystery = mys0; D.rule = RULE; D.rpool = RPOOL; if (!rp) gaEvent(PRX ? 'practice_start' : TUT ? 'tutorial_start' : 'duel_start', { format: f, level: SEL.level });
  D.seed = rp ? rp.seed : PRX && PRX.seed != null ? PRX.seed : Math.floor(Math.random() * 2 ** 31);
  if (PRX) { D.practice = PRX; D.rewound = true; D.recorded = true; }
  if (again && again.hintsOn) D.hintsOn = true;   // the duel after the tutorial: Hints on even when Settings has them off
  if (TUT) { D.tut = { i: -1, pre: 0 }; D.rewound = true; D.recorded = true; D.hintShown = true; }   // the tutorial: never counted, no first-moves tip
  $('#s-duel').classList.toggle('tutm', !!TUT); tutClear(); tutWatch(!!TUT);   // practice: no stats, XP, Ranks, match record or saved duel
  table.clearField(new Set()); for (const side of [1, -1]) for (const k of ['deck', 'extra', 'gy', 'ban']) table.setPile(side, k, 0, null); table.pruneTex();
  table.setPile(1, 'deck', youDeck.main.length, null); table.setPile(-1, 'deck', cpuDeck.main.length, null); if (table.board) table.board.reset();
  table.setPile(1, 'extra', youDeck.extra.length, null); table.setPile(-1, 'extra', cpuDeck.extra.length, null);
  $('#s-duel').classList.remove('lbox');   // the cinematic bars could stay on from the last duel and cover your Life Points
  $('#hand').innerHTML = ''; $('#ohand').innerHTML = ''; $('#ov').innerHTML = ''; $('#layer').innerHTML = ''; $('#chainp').classList.add('hidden'); $('#inspect').classList.add('hidden');
  D.disp = { p: [{ hand: [], deck: youDeck.main.length }, { hand: [], deck: cpuDeck.main.length }] };
  setLP(0, LP0, true); setLP(1, LP0, true); if (table.board) { table.board.lp(1, LP0); table.board.lp(-1, LP0); }
  $('#emMe').style.backgroundImage = `url(${artUrl(posterId(f, youDeck))})`; $('#emOp').style.backgroundImage = `url(${D.mystery ? MYS_IMG : D.rpool ? RP_IMG : artUrl(posterId(f, cpuDeck))})`;
  $('#whoMe').textContent = 'You · ' + youDeck.name; $('#whoOp').textContent = TUT ? 'Kaiba · Starter Deck' : 'Computer · ' + (D.mystery ? 'Mystery deck' : cpuDeck.name); if (TUT) $('#whoMe').textContent = 'You · Yugi';
  // the tutorial: Yugi's picture is Dark Magician, Kaiba's is Blue-Eyes White Dragon (Zack, 2026-12-07)
  if (TUT) { $('#emMe').style.backgroundImage = `url(${artUrl(46986414)})`; $('#emOp').style.backgroundImage = `url(${artUrl(89631139)})`; }
  // replays show the player's profile picture in their emblem (profile pictures, 1.89 hotfix); duels keep the deck's card
  { const pf = stage.classList.contains('rpl') && pfpMine(); $('#emMe').classList.toggle('pfem', !!pf); if (pf) $("#emMe").setAttribute("style", pfpStyle(pf)); else { $("#emMe").style.backgroundSize = ""; $("#emMe").style.backgroundPosition = ""; } }
  $('#hcMe').textContent = 0; $('#hcOp').textContent = 0; $('#turnNo').textContent = 1; $('#phaseTxt').textContent = 'Draw';
  D.hintsUsed = 0; hintButton();
  setPrompt(null);
  show('duel'); D.canUndo = false; undoButton(); D.match = MATCH ? MATCH.game : 0; matchChip();
  try { artPreload([...(youDeck.main || []), ...(youDeck.extra || [])]); } catch (e) { /* only a head start */ }   // your own deck only: the computer's cards stay unseen until played
  W.postMessage({ type: 'start', format: f, you: { name: youDeck.name, main: youDeck.main, extra: youDeck.extra }, cpu: { name: cpuDeck.name, main: cpuDeck.main, extra: cpuDeck.extra }, level: rp ? rp.level : SEL.level, lvv: NEWLV[f], board: BOARD, seed: D.seed, first, ...(RULE ? { rule: RULE } : {}), ...(LP0 !== 8000 ? { lp: LP0 } : {}), ...(PRX && PRX.start ? { start: PRX.start } : {}), ...(PRX ? { noReview: true, showCpu: !!PRX.showCpu } : {}), ...(TUT ? { tutorial: { steps: TUT.steps } } : {}), lite: MOBILE, ssZone: SET.zonePick !== false ? 0 : null, replay: rp ? { history: rp.history, pzs: rp.pzs, ssZone: rp.ssZone != null ? rp.ssZone : null, standbyWin: !!rp.standbyWin, drawWin: !!rp.drawWin, ...(rp.lp ? { lp: rp.lp } : {}), yv: rp.yv || 1, nofind: !!rp.nofind, lvv: rp.lvv || null, reveal: !!rp.reveal, expect: rp.turn ? { turn: rp.turn, winner: rp.winner, why: rp.why || '' } : null } : null });
  duelLive(true);   // a duel is running: if the page dies before it ends, the next visit notes it (crash notes)
  if (rp) replayBar(rp);
  if (PRX) toast(PRX.test ? 'Test hands: not counted. Restart deals the same hand; the menu has New hand.' : 'Practice: not counted. Restart and Edit setup are in the menu.', 3800);
}

/* ---------- resume a duel (Zack, 2026-12-01: "implement picking a duel up after a crash ... and overall allowing a resume if they
   left their phone idle"). The host sends the duel's setup and moves whenever it's your choice; the latest copy stays in this browser
   until the duel ends or you quit it. On the next visit the game offers to pick it up: the host rebuilds it from its seed and moves,
   exactly as Undo does. Only duels against the computer; a copy older than a day, or from a different game version, is dropped. */
const RESUME_K = 'lrplay:resume';   // { kind: 'duel', ... } today; a best-of-3 match can wrap it later as { kind: 'match', score, duel }
const CACHE_V = (import.meta.url.match(/[?&]v=(\d+)/) || [])[1] || null;   // the ?v= build, stamped on the save with the version players see
function saveResume(r) { try { localStorage.setItem(RESUME_K, JSON.stringify({ kind: 'duel', at: Date.now(), v: NOTES[0].v, cv: CACHE_V, fmt: D.fmt, you: D.youDeck, cpu: D.cpuDeck, first: D.first, match: MATCH || null, hintsUsed: D.hintsUsed || 0, turn: r.turn || D.turn || 0, xpt: D.xpt || null, data: r })); } catch (x) { /* storage full: no resume */ } }
function clearResume() { try { localStorage.removeItem(RESUME_K); } catch (x) {} }
function readResume() { try { const r = JSON.parse(localStorage.getItem(RESUME_K) || 'null'); if (!r || !(r.kind === 'duel' && r.data || r.kind === 'side' && r.match) || Date.now() - r.at > 864e5 || r.v !== NOTES[0].v) { if (r) clearResume(); return null; } return r; } catch (x) { clearResume(); return null; } }
async function resumeDuel(r) {
  const f = r.fmt, youDeck = r.you, cpuDeck = r.cpu;
  show('load'); $('#loadTxt').textContent = 'Picking your duel back up…'; $('#loadSub').textContent = `${youDeck.name} vs ${cpuDeck.name} · ${f === 'goat' ? 'Goat' : 'Edison'} · ${levelName(r.data.setup.level)}`;
  await ensureTable();
  D = { seen: new Set(), fmt: f, you: youDeck.name, cpu: cpuDeck.name, youDeck, cpuDeck, first: r.first, q: [], busy: false, prompt: null, view: null, disp: null, lp: [r.data.setup.lp || 8000, r.data.setup.lp || 8000], lp0: r.data.setup.lp || 8000, turn: 0, phase: '', tp: r.first,
    chain: [], log: [], stats: { summons: 0, synchro: 0, destroyed: 0, biggest: 0, dealt: 0, chains: 0, mvp: new Map(), lastAtk: null }, over: null, sel: null, zoneMode: null, picks: null, skip: [0, 0], resuming: true }; D.xpt = xpTrack(r.xpt);
  SEL.level = r.data.setup.level || SEL.level; MATCH = r.match || null; if (r.practice) { D.practice = r.practice; D.rewound = true; D.recorded = true; }
  table.clearField(new Set()); for (const side of [1, -1]) for (const k of ['deck', 'extra', 'gy', 'ban']) table.setPile(side, k, 0, null); table.pruneTex(); if (table.board) table.board.reset();
  $('#s-duel').classList.remove('lbox');   // the cinematic bars could stay on from the last duel and cover your Life Points
  $('#hand').innerHTML = ''; $('#ohand').innerHTML = ''; $('#ov').innerHTML = ''; $('#layer').innerHTML = ''; $('#chainp').classList.add('hidden'); $('#inspect').classList.add('hidden');
  D.disp = { p: [{ hand: [], deck: youDeck.main.length }, { hand: [], deck: cpuDeck.main.length }] };
  $('#emMe').style.backgroundImage = `url(${artUrl(posterId(f, youDeck))})`; $('#emOp').style.backgroundImage = `url(${artUrl(posterId(f, cpuDeck))})`;
  $('#whoMe').textContent = 'You · ' + youDeck.name; $('#whoOp').textContent = 'Computer · ' + cpuDeck.name;
  D.hintsUsed = r.hintsUsed || 0; hintButton(); setPrompt(null);
  show('duel'); D.canUndo = false; undoButton(); D.match = MATCH ? MATCH.game : 0; matchChip();
  W.postMessage({ type: 'start', format: f, level: r.data.setup.level, lite: !!PHONE, resume: r.data, ...(r.practice ? { noReview: true, showCpu: !!r.practice.showCpu } : {}) });
  duelLive(true); gaEvent('duel_resume', { format: f });
}
// on the first visit after a crash or a closed tab: offer the duel back (never during a replay or a test board)
// a tablet that was turned on a menu screen or in the Deck Builder comes back to it (tabletTurn); a duel is handled by resume below
readyP.then(() => { let t = null; try { t = sessionStorage.getItem('lrplay:turn'); } catch (e) {} if (!t || t === 'duel') return;
  try { sessionStorage.removeItem('lrplay:turn'); t = JSON.parse(t); } catch (e) { return; }
  if (t.build) { B.fmt = t.fmt; B.deck = t.build; B.dirty = !!t.dirty; B.view = 'build'; show('build'); return; }
  if (['mode', 'format', 'deck', 'stats', 'settings'].includes(t.scr)) show(t.scr); });
readyP.then(async () => { const r = !RPL && !new URLSearchParams(location.search).has('board') && readResume(); if (!r) return;
  // a tablet that was just turned mid-duel goes straight back into it, no question (tabletTurn)
  let turned = null; try { turned = sessionStorage.getItem('lrplay:turn'); } catch (e) {}
  if (turned === 'duel') { try { sessionStorage.removeItem('lrplay:turn'); } catch (e) {} resumeDuel(r); return; }
  resumeCard(); });
/* the duel in progress sits as a card right under Play now until you resume it, discard it, or start a new duel (Zack, 2026-12-01: "should
   stick as a tab right under the play button until action is taken on it... not as a popup that may get closed and not accessed again").
   Phones: under the Duel hero (the Continue row hides while it shows). Computers and tablets held sideways: under Duel in the menu. */
function resumeCard() {
  const c = $('#rsCard'); if (!c) return; const r = !RPL && readResume();
  if (!MOBILE && c.parentElement.id !== 'mainMenu') { const duel = $('#mainMenu .mi[data-go="mode"]'); if (duel) duel.after(c); }
  heroResume(r);   // the Duel hero itself (option B, Zack, 2026-12-01: "keeps everything sectioned off"); the web home has the hero too since 2026-12-02
  if (!r || MOBILE || $('#mHero')) { c.hidden = true; return; }
  const k = posterId(r.fmt, r.you); c.querySelector('.th').style.backgroundImage = `url(${k != null && TILE_ART.has(+k) ? `assets/art/${k}.webp` : artUrl(k)})`;
  c.querySelector('b').textContent = `${r.you.name} vs ${r.cpu.name}`;
  c.querySelector('i').textContent = resumeLine(r);
  c.hidden = false;
  c.querySelector('.rsgo').onclick = e => { e.stopPropagation(); goResume(); };
  c.querySelector('.rsx').onclick = e => { e.stopPropagation(); discardResume(); };
}
const resumeLine = r => r.kind === 'side' ? `Best of three · You ${r.match.score[0]}–${r.match.score[1]} · Game ${r.match.game} next`
  : `${r.fmt === 'goat' ? 'Goat' : 'Edison'} · ${levelName((r.data.setup || {}).level || SEL.level)} · ${r.match ? `Game ${r.match.game} · ` : ''}Turn ${Math.max(1, r.turn || 1)}`;
function goResume() { S.unlock(); S.play('click'); const r = readResume(); if (r && r.kind === 'side') { MATCH = r.match; SEL.level = MATCH.level || SEL.level; show('title'); sideScreen(); } else if (r) resumeDuel(r); else resumeCard(); }
async function discardResume() { S.play('click'); if (await ask('Discard this duel? It can\u2019t be picked back up.', 'Discard')) { clearResume(); resumeCard(); try { phoneHome(); } catch (x) {} } }
// the Duel hero while a duel waits: "Duel in progress", the decks and turn, Resume duel as the big key, New duel and Discard under it;
// with nothing to resume it is the normal Duel hero again, and the Continue row comes back
function heroResume(r) {
  const h = $('#mHero'); if (!h) return; const t = h.querySelector('.t'), sub = h.querySelector('.s'), b = h.querySelector('.mplay');
  if (!h.dataset.t0) { h.dataset.t0 = t.textContent; h.dataset.s0 = sub.textContent; h.dataset.b0 = b.textContent; }
  let row = h.querySelector('.hrrow');
  if (!r) { h.classList.remove('resume'); t.textContent = h.dataset.t0; sub.textContent = h.dataset.s0; b.textContent = h.dataset.b0; b.dataset.go = 'mode'; b.onclick = null; if (row) row.remove(); return; }
  h.classList.add('resume'); t.textContent = 'Duel in progress'; sub.textContent = `${r.you.name} vs ${r.cpu.name} · ${resumeLine(r)}`; b.textContent = 'Resume duel';
  delete b.dataset.go; b.onclick = e => { e.stopPropagation(); goResume(); };
  if (!row) { row = document.createElement('div'); row.className = 'hrrow'; row.innerHTML = '<button class="hrnew" data-go="mode">New duel</button><button class="hrx">Discard</button>'; b.after(row); }
  row.querySelector('.hrx').onclick = e => { e.stopPropagation(); discardResume(); };
  const mc = $('#mCont'); if (mc) mc.hidden = true;
}

/* ---------- replays (1.89; Zack picked the study panel, 2026-12-02: "yes with share links"; play/mockups/replays/BUILD_SPEC.md) ----------
   Every finished duel keeps its replay in this browser (IndexedDB): the last 30, plus up to 20 starred ones that are never dropped.
   A replay is the duel's setup and moves, played back on the real board by the duel host, so it shows exactly what happened. The
   player is a panel on the left (web) or a bar at the bottom (phones) over today's board; the board itself is unchanged.
   ?replay=<id> opens a shared link (permanent); on localhost ?replay=<saved duel> still opens play/.duels/<id>.json (tools/duels.mjs). */
const RP_KEEP = 30, RP_STARS = 20;
const rpDB = (() => { let p = null; return () => p || (p = new Promise((res, rej) => { try { const q = indexedDB.open('lrplay-replays', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } })); })();
function rpTx(mode, fn) { return rpDB().then(db => new Promise((res, rej) => { const t = db.transaction('r', mode), q = fn(t.objectStore('r')); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); })); }
const rpGet = id => rpTx('readonly', s => s.get(id)).catch(() => null);
const rpAll = () => rpTx('readonly', s => s.getAll()).then(a => a || []).catch(() => []);
let RPIDS = new Map();   // id -> starred, for the Stats and Profile rows (filled at load and after every change)
const rpIndex = () => rpAll().then(a => { RPIDS = new Map(a.map(r => [r.id, !!r.star])); return a; });
readyP.then(rpIndex);
// the fields a replay needs (the host's setup plus every move); review notes and the log are left out
const rpData = d => { const o = {}; for (const k of ['format', 'level', 'decks', 'seed', 'first', 'board', 'standbyWin', 'drawWin', 'lp', 'ssZone', 'yv', 'nofind', 'lvv', 'engine', 'v', 'history', 'pzs', 'winner', 'turn', 'why']) if (d[k] !== undefined) o[k] = d[k]; return o; };
async function storeReplay(data, id, over) {
  if (!id || !data || !Array.isArray(data.history)) return; const m = MATCHES().find(x => x.id === id) || {};
  const r = { id, at: m.at || Date.now(), mid: m.mid || null, fmt: data.format, you: m.you || data.decks[0].name, cpu: m.cpu || data.decks[1].name, level: data.level, result: over.winner === 0 ? 'win' : over.winner === -1 ? 'draw' : 'loss', turns: m.turns || 0, star: false, data: rpData(data) };
  try { await rpTx('readwrite', s => s.put(r));
    const all = (await rpAll()).sort((a, b) => b.at - a.at); let n = 0; const drop = all.filter(x => !x.star && ++n > RP_KEEP).map(x => x.id);
    if (drop.length) await rpTx('readwrite', s => { drop.forEach(k => s.delete(k)); return null; });
    await rpIndex(); if (cur === 'stats') renderStats(); } catch (e) { console.error('replay save', e); }
}
// a star keeps a replay out of the rolling 30 (a player's ask, 2026-12-03); a best-of-three match is starred as one, all its games
async function rpStar(id) {
  const all = await rpAll(), r = all.find(x => x.id === id); if (!r) return toast('This replay isn’t saved on this device.');
  const grp = r.mid ? all.filter(x => x.mid === r.mid) : [r], on = !r.star;
  if (on && all.filter(x => x.star).length + grp.length > RP_STARS) { S.play('error'); return toast(`You can star up to ${RP_STARS} replays. Unstar one first.`); }
  await rpTx('readwrite', s => { grp.forEach(x => s.put({ ...x, star: on })); return null; }); await rpIndex(); S.play('click');
  toast(on ? 'Starred. This replay won’t be dropped.' : 'Unstarred. It goes back to the last 30.'); return on;
}
function rpFileName(r) { const d = new Date(r.at || Date.now()).toISOString().slice(0, 10), clean = x => String(x || '').replace(/[^\w -]+/g, '').trim().slice(0, 30); return `Learn Retro replay ${clean(r.you)} vs ${clean(r.cpu)} ${d}.json`; }
function rpDownload(r) {
  const body = JSON.stringify({ lrReplay: 1, meta: { you: r.you, cpu: r.cpu, fmt: r.fmt, level: r.level, result: r.result, at: r.at, turns: r.turns }, data: r.data });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' })); a.download = rpFileName(r); document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); S.play('click'); toast('Replay file saved. Open it any time with Open a replay file in Stats.');
}
// a replay file: picked with Open a replay file, or dropped anywhere on the game
function rpOpenFile(f) {
  if (!f) return; const rd = new FileReader();
  rd.onload = () => { let j = null; try { j = JSON.parse(rd.result); } catch (e) {} if (!j || !j.lrReplay || !j.data || !Array.isArray(j.data.history)) { S.play('error'); return toast('That file isn’t a Learn Retro replay.'); }
    playReplay(j.data, { from: cur === 'duel' ? 'title' : cur || 'title', meta: { ...j.meta, file: true } }); };
  rd.readAsText(f);
}
function rpPickFile() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => rpOpenFile(i.files[0]); i.click(); }
addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (!f || !/json/i.test(f.type + f.name)) return; e.preventDefault(); if (cur === 'duel' && D && !D.over && !RP) return toast('Finish or quit this duel first.'); rpOpenFile(f); });
// a share link (permanent, Zack 2026-12-03): the replay goes to the report Worker (POST /share) and comes back as a short id
async function rpShare(r) {
  if (SET.share === false) return toast('Turn on Link my duels in Settings to share a replay.');
  S.play('click'); let id = r.shareId || null;
  if (!id) { try { const x = await fetch(REPORT_URL + '/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meta: { you: r.you, cpu: r.cpu, fmt: r.fmt, level: r.level, result: r.result, at: r.at }, data: r.data }) }); const j = await x.json(); id = x.ok && j.id; } catch (e) { id = null; }
    if (!id) { S.play('error'); return toast('Couldn’t make a link right now. Download the file instead.', 5000); }
    r.shareId = id; if (r.id) rpGet(r.id).then(x => x && rpTx('readwrite', s => s.put({ ...x, shareId: id }))); }
  const link = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}?replay=${id}`;
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 79; const p = document.createElement('div'); p.className = 'pn dlg rpshare'; p.style.zIndex = 80;
  p.innerHTML = `${MOBILE ? '' : '<button class="wx" type="button" data-x aria-label="Close"><svg><use href="#i-x"/></svg></button>'}<h3 class="disp">Share this replay</h3><p class="mute">Anyone with the link can watch this duel. It shows the board the way you saw it.</p>
    <div class="rplink"><input readonly value="${esc(link)}" aria-label="Replay link"><button class="gb pri" data-copy><svg><use href="#i-copy"/></svg>Copy<span class="shine"></span></button></div>
    <div class="rpkeep"><span>Want your own copy?</span><button class="gb sm" data-dl><svg><use href="#i-download"/></svg>Download file<span class="shine"></span></button></div>`;
  stage.append(v, p); const close = () => { v.remove(); p.remove(); }; v.onclick = close; phoneSheet(p, close);
  p.onclick = async e => { if (e.target.closest('[data-x]')) return close(); if (e.target.closest('[data-dl]')) return rpDownload(r);
    if (e.target.closest('[data-copy]')) { const inp = p.querySelector('input'); try { await navigator.clipboard.writeText(link); toast('Link copied.'); } catch (x) { inp.select(); toast('Select the link and copy it.'); } S.play('click'); } };
}
/* past duels from Learn Retro's saved duels (1.89; Zack, 2026-12-03: "old duels" watchable as replays): every duel sent with Link my duels on
   is kept with this browser's random id, and signed in with the account, so it can be read back here or on any device you sign in on.
   A row in Stats or Profile is matched to its saved duel by decks, result, turns and time. */
let RPREM = null, RPREMP = null;
// the player's saved duels on the server, asked again once signed in: a first ask before sign-in finished loading used only this
// browser's id and found nothing for a duel tied to the account (Zack, 2026-12-03), and a cached answer is kept for 2 minutes at most
let RPREMTOK = false, RPREMAT = 0;
async function rpRemote(force) {
  const acct = G_ACCT(); let tok = null; try { tok = acct ? await acct.token() : null; } catch (e) {}
  if (RPREM && !force && (RPREMTOK || !tok) && Date.now() - RPREMAT < 120000) return RPREM; if (RPREMP) return RPREMP;
  let pid = null; try { pid = localStorage.getItem('lrplay:pid'); } catch (e) {}
  RPREMP = (async () => { try { if (!acct || (!pid && !tok)) return (RPREM = []);
      const x = await fetch(acct.API + '/duels/mine', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ pid }) });
      const j = x.ok ? await x.json() : {}; RPREM = (j.duels || []).map(d => ({ ...d, t: Date.parse(d.created) })); RPREMTOK = !!tok; RPREMAT = Date.now(); } catch (e) { RPREM = RPREM || []; } finally { RPREMP = null; } return RPREM; })();
  return RPREMP;
}
const G_ACCT = () => (typeof ACCTG !== 'undefined' && ACCTG.acct) || null;
function rpMatchRemote(m) { if (!RPREM || !m) return null; let best = null, bd = 6e5;
  for (const d of RPREM) { if (d.you !== m.you || d.cpu !== m.cpu || d.result !== m.result || (d.turns && m.turns && d.turns !== m.turns)) continue; const dt = Math.abs(d.t - (m.at || 0)); if (dt < bd) { bd = dt; best = d; } }
  return best; }
async function rpFetchRemote(d) { const acct = G_ACCT(); if (!acct) return null; let pid = null; try { pid = localStorage.getItem('lrplay:pid'); } catch (e) {}
  try { const tok = await acct.token(); const x = await fetch(acct.API + '/duels/one', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ id: d.id, pid }) });
    return x.ok ? (await x.json()).data : null; } catch (e) { return null; } }
// open a saved replay: from Results, Stats or the Profile duel rows; a duel with no replay in this browser is looked up in your saved duels
async function watchReplay(id, from) {
  let r = await rpGet(id);
  if (!r) { const m = MATCHES().find(x => x.id === id); await rpRemote(); const d = rpMatchRemote(m);
    if (d) { toast('Loading the replay…', 1500); const data = await rpFetchRemote(d); if (data) return playReplay(data, { from, meta: { id: null, you: m.you, cpu: m.cpu, fmt: m.fmt, level: m.level, result: m.result, at: m.at, turns: m.turns, remote: d.id } }); } }
  if (!r) { S.play('error'); return toast(MATCHES().some(m => m.id === id && m.at < RP_SINCE) ? 'This duel was played before replays existed.' : 'This replay isn’t saved on this device. Replays stay in the browser that played them.', 5000); }
  playReplay(r.data, { from, meta: r });
}
const RP_SINCE = 1796342400000;   // 2026-12-04: duels before this have no replay
let RP = null, RPPREV = null;
async function playReplay(data, o) {
  if (!data || !Array.isArray(data.history) || !data.decks) return toast('That replay can’t be opened.');
  if (data.engine !== 'ygo') return toast('This duel was saved before 1.84, on the old engine, so it can no longer be replayed.', 6000);
  if (D && !D.over && !RP) return toast('Finish or quit this duel first.');
  S.unlock(); if (!RP) RPPREV = { D, MATCH, scr: o.from || cur || 'title' };
  RP = { ...data, play: false, info: null, moves: [], reveal: false, speed: 1, from: o.from || 'title', meta: o.meta || {}, shared: !!o.shared, shareId: o.shareId || (o.meta && o.meta.shareId) || null };
  stage.classList.add('rpl'); startDuel(RP);
}
function rpClose() {
  if (!RP) return; const back = RPPREV || { scr: 'title' }; RP.play = false; RP = null; stage.classList.remove('rpl', 'rpreveal');
  for (const id of ['rpPanel', 'rpBar', 'rpEnd']) { const el = $('#' + id); if (el) el.remove(); }
  W.postMessage({ type: 'giveup' }); duelLive(false);
  D = back.D || null; MATCH = back.MATCH || null; RPPREV = null; if (D) D.rpWatched = true;   // the host now holds the replay, so Rewind of the duel you just played is gone
  const rw = $('#resRew'); if (rw && D) rw.hidden = true;
  if (location.search.includes('replay=')) history.replaceState(null, '', location.pathname);
  S.play('click'); show(['results', 'stats', 'profile', 'title', 'settings'].includes(back.scr) ? (back.scr === 'results' && !D ? 'title' : back.scr) : 'title');
  if (back.scr === 'stats') renderStats();
}
const rpWho = () => RP && RP.shared ? 'Player' : 'You';
const rpResult = () => { const w = RP.meta.result || (RP.winner === 0 ? 'win' : RP.winner === 1 ? 'loss' : RP.winner === -1 ? 'draw' : null); return w === 'win' ? `${rpWho()} won` : w === 'loss' ? `${rpWho()} lost` : w === 'draw' ? 'Draw' : ''; };
function replayBar(rp) {   // the player, built once the duel host has started the replay
  for (const id of ['rpPanel', 'rpBar', 'rplBar']) { const el = $('#' + id); if (el) el.remove(); }
  const ic = n => `<svg><use href="#i-${n}"/></svg>`, track = `<div class="rptrack" data-rp="seek"><div class="rpticks"></div><div class="rpfill"></div><i class="rpknob"></i></div>`;
  const el = document.createElement('div'); el.className = 'pn ' + (MOBILE ? 'rpb' : 'rpp'); el.id = MOBILE ? 'rpBar' : 'rpPanel';
  if (MOBILE) el.innerHTML = `<div class="rpt"><b class="rppos">Replay</b><span class="rpph"></span><span class="rplp"></span></div>${track}
    <div class="rpkeys"><button class="gb ico" data-rp="restart" aria-label="Restart">${ic('redo2')}</button><button class="gb pri rpwide" data-rp="play">${ic('play')}<span>Play</span></button><button class="gb rpwide" data-rp="next">${ic('next')}<span>Next</span></button><button class="gb ico" data-rp="ten" aria-label="Ten moves">x10</button><button class="gb ico" data-rp="more" aria-label="More">${ic('dots')}</button></div>`;
  else el.innerHTML = `<div class="rph"><div><small class="rpk">Replay${rpResult() ? ' · ' + rpResult() : ''}</small><b>${esc(rp.decks[0].name)}</b><b><i>vs</i> ${esc(rp.decks[1].name)}</b></div><button class="rpx" data-rp="close" aria-label="Close replay (Esc)">${ic('x')}</button></div>
    ${track}<div class="rpkeys"><button class="gb ico" data-rp="restart" aria-label="Restart (Home)" title="Restart (Home)">${ic('redo2')}</button><button class="gb pri rpwide" data-rp="play" title="Play or pause (Space)">${ic('play')}<span>Play</span></button><button class="gb" data-rp="next" title="Next move (Right arrow)">${ic('next')}<span>Next</span></button><button class="gb" data-rp="ten" title="Ten moves (Shift + Right arrow)">x10</button></div>
    <div class="rpspd" role="group" aria-label="Speed">${[1, 2, 4].map(s => `<button data-spd="${s}" class="${s === 1 ? 'on' : ''}">${s}x</button>`).join('')}</div>
    <div class="rpsw"><button class="sw" role="switch" aria-checked="false" data-rp="reveal"><i></i></button><span>Show both hands <small>for study</small></span></div><div class="rpset"></div>
    <small class="rpk">Moves</small><div class="rpmoves"></div>
    <div class="rpfoot">${!rp.shared ? `<button class="gb" data-rp="dl">${ic('download')}<span>Download</span></button>` : ''}${rp.meta && (rp.meta.id || rp.meta.remote) && SET.share !== false ? `<button class="gb" data-rp="share">${ic('share')}<span>Share</span></button>` : ''}</div>`;
  $('#s-duel').appendChild(el);
  el.addEventListener('click', e => { const s = e.target.closest('[data-spd]'); if (s) { RP.speed = +s.dataset.spd; el.querySelectorAll('[data-spd]').forEach(b => b.classList.toggle('on', b === s)); S.play('click'); return; }
    const mv = e.target.closest('[data-mi]'); if (mv) return rpSeek(RP.moves[+mv.dataset.mi].to);
    const k = e.target.closest('[data-rp]'); if (!k) return;
    if (k.dataset.rp === 'seek') { const b = k.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); return rpSeek(Math.round(f * ((RP.info && RP.info.total) || RP.history.length))); }
    replayCmd(k.dataset.rp); });
  rpRender();
}
addEventListener('keydown', e => { if (!RP || cur !== 'duel' || e.target.closest && e.target.closest('input,textarea')) return;
  const k = e.key === 'ArrowRight' ? (e.shiftKey ? 'ten' : 'next') : e.key === ' ' ? 'play' : e.key === 'Home' ? 'restart' : e.key === 'Escape' ? 'close' : null;
  if (!k) { if (/^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); e.stopImmediatePropagation(); } return; }   // the duel's own keys (Hint, Undo...) do nothing in a replay
  e.preventDefault(); e.stopImmediatePropagation(); replayCmd(k); }, true);
const rpCur = () => (RP && RP.info ? RP.info.i : 0);
function rpSeek(n) { if (!RP) return; RP.play = false; if (D) { D.over = null; D.q = []; } const end = $('#rpEnd'); if (end) end.remove(); S.play('click'); W.postMessage({ type: 'seek', to: n }); rpRender(); }
function replayCmd(k) {
  if (!RP) return; const mv = RP.moves, i = rpCur(), total = (RP.info && RP.info.total) || RP.history.length;
  if (k === 'close') return rpClose();
  if (k === 'restart') return rpSeek(0);
  if (k === 'reveal') { RP.reveal = !RP.reveal; stage.classList.toggle('rpreveal', RP.reveal); W.postMessage({ type: 'reveal', on: RP.reveal }); S.play('click'); return rpRender(); }
  if (k === 'share') { if (!RP.meta.data) RP.meta.data = rpData(RP); return rpShare(RP.meta); }   // a replay loaded from the account (meta.remote) shares too
  if (k === 'dl') return rpDownload({ ...RP.meta, data: rpData(RP) });
  if (k === 'more') return rpSheet();
  if (k === 'play') { if (i >= total) rpSeek(0); RP.play = !RP.play; S.play('click'); rpRender(); if (RP.play) replayTick(); return; }
  if (k === 'ten') { const j = mv.findIndex(x => x.i >= i), t = j < 0 ? total : (mv[Math.min(mv.length - 1, j + 9)] || {}).to || total; RP.play = false; return rpSeek(j < 0 || j + 9 >= mv.length ? total : t); }
  if (k === 'next') { RP.play = false; rpRender(); rpNext(); }
}
function rpNext() { const i = rpCur(), total = (RP.info && RP.info.total) || RP.history.length; if (i >= total || (D && (D.busy || D.q.length))) return false;
  const m = RP.moves.find(x => x.i >= i), n = Math.max(1, (m ? m.to : total) - i); W.postMessage({ type: 'step', n }); return true; }
function replayTick() { if (!RP || !RP.play) return; const total = (RP.info && RP.info.total) || RP.history.length;
  if (rpCur() >= total) { RP.play = false; return rpRender(); }
  if (D && !D.busy && !D.q.length) rpNext();
  setTimeout(replayTick, Math.round(900 / (RP.speed || 1))); }
function replayInfo(m) { if (!RP) return; RP.info = m; rpRender(); if (m.over || m.i >= m.total) rpEndCard(); }
// the end of a replay: the result, and Play now on a shared link
function rpEndCard() { if (!RP || $('#rpEnd')) return; RP.play = false; rpRender();
  if (!RP.shared && !MOBILE) return;
  const c = document.createElement('div'); c.id = 'rpEnd'; c.className = 'pn rpend'; c.innerHTML = `<b class="disp">${esc(rpResult() || 'Replay over')}</b>${RP.shared ? '<p>Learn Retro Play is free. Duel the computer in Edison and Goat.</p>' : ''}<div class="btns">${RP.shared ? '<button class="gb pri" data-e="play">Play now<span class="shine"></span></button>' : ''}<button class="gb" data-e="again">${'Watch again'}<span class="shine"></span></button><button class="gb" data-e="close">Close<span class="shine"></span></button></div>`;
  $('#s-duel').appendChild(c);
  c.onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; c.remove(); if (b.dataset.e === 'again') return rpSeek(0); if (b.dataset.e === 'play' && RPPREV) RPPREV.scr = 'title'; rpClose(); };
}
const PHN = p => PH[p] || p || '';
function rpMovesHTML() { const mv = RP.moves, i = rpCur(); let at = -1; mv.forEach((x, k) => { if (x.i < i) at = k; }); let g = '', h = '';
  mv.forEach((x, k) => { const gk = `T${x.turn} · ${PHN(x.phase)}`; if (gk !== g) { g = gk; h += `<div class="rpg">${esc(gk)}</div>`; }
    h += `<button class="rpm${k === at ? ' cur' : k > at ? ' fut' : ''}" data-mi="${k}"><b class="${x.p ? 'op' : 'me'}">${x.p ? 'Computer' : rpWho()}</b><span>${esc(x.text)}</span></button>`; });
  return h || '<p class="mute">Loading the moves…</p>'; }
function rpRender() {
  if (!RP) return; const el = $('#rpPanel') || $('#rpBar'); if (!el) return; const inf = RP.info || { i: 0, total: RP.history.length }, total = inf.total || 1, f = Math.min(1, inf.i / total);
  el.querySelector('.rpfill').style.transform = `scaleX(${f})`; el.querySelector('.rpknob').style.left = (f * 100) + '%';
  const tk = el.querySelector('.rpticks'); const key = RP.moves.length + '/' + total; if (tk.dataset.k !== key) { tk.dataset.k = key; const seen = new Set();
    tk.innerHTML = RP.moves.filter(x => !seen.has(x.turn) && seen.add(x.turn)).map(x => `<i style="left:${(x.i / total * 100).toFixed(2)}%">${MOBILE ? '' : `<em>T${x.turn}</em>`}</i>`).join(''); }
  const pb = el.querySelector('[data-rp="play"]'); if (pb) pb.innerHTML = `<svg><use href="#i-${RP.play ? 'pause' : 'play'}"/></svg><span>${RP.play ? 'Pause' : 'Play'}</span>`;
  const mvIdx = RP.moves.filter(x => x.i < inf.i).length;
  if (MOBILE) { el.querySelector('.rpph').textContent = inf.turn ? `T${inf.turn} · ${PHN(inf.phase)}` : ''; el.querySelector('.rplp').innerHTML = D && D.view ? `${rpWho()} <b>${D.view.p[0].lp}</b>` : ''; el.querySelector('.rppos').textContent = `Move ${mvIdx}/${RP.moves.length}`; }
  const ml = document.querySelector('.rpmoves'); if (ml) { const k = RP.moves.length + ':' + mvIdx; if (ml.dataset.k !== k) { ml.dataset.k = k; ml.innerHTML = rpMovesHTML(); const c = ml.querySelector('.cur'); if (c && (c.offsetTop < ml.scrollTop + 30 || c.offsetTop + c.offsetHeight > ml.scrollTop + ml.clientHeight)) ml.scrollTop = c.offsetTop - ml.clientHeight / 3; } }
  const sw = document.querySelector('[data-rp="reveal"]'); if (sw) sw.setAttribute('aria-checked', String(!!RP.reveal));
  document.querySelectorAll('.rpset').forEach(s => { const ids = RP.reveal && inf.cpuSetIds ? inf.cpuSetIds.filter(x => x != null) : [];
    s.innerHTML = ids.length ? `<small>Computer's Set cards</small><div>${ids.map(id => `<i style="background-image:url(${artUrl(id)})" title="${esc((rec(D.fmt, id) || {}).n || '')}"></i>`).join('')}</div>` : ''; s.hidden = !ids.length; });
}
// phones: the ⋯ sheet holds the moves, Share, Download and Show both hands
function rpSheet() { S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg rpsheet'; p.style.zIndex = 70;
  p.innerHTML = `<div class="rpsw"><button class="sw" role="switch" aria-checked="${!!RP.reveal}" data-rp="reveal"><i></i></button><span>Show both hands <small>for study</small></span></div><div class="rpset"></div><small class="rpk">Moves</small><div class="rpmoves"></div>
    <div class="rpfoot">${RP.meta && (RP.meta.id || RP.meta.remote) && SET.share !== false ? `<button class="gb" data-rp="share"><svg><use href="#i-share"/></svg><span>Share link</span></button>` : ''}${!RP.shared ? `<button class="gb" data-rp="dl"><svg><use href="#i-download"/></svg><span>Download file</span></button>` : ''}<button class="gb" data-rp="close"><svg><use href="#i-x"/></svg><span>Close replay</span></button></div>`;
  $('#s-duel').append(v, p); const close = () => { v.remove(); p.remove(); }; v.onclick = close; phoneSheet(p, close);
  p.onclick = e => { const mv = e.target.closest('[data-mi]'); if (mv) { close(); return rpSeek(RP.moves[+mv.dataset.mi].to); } const k = e.target.closest('[data-rp]'); if (!k) return; if (k.dataset.rp !== 'reveal') close(); replayCmd(k.dataset.rp); };
  rpRender(); }
// a shared link, or (localhost) a saved duel from tools/duels.mjs
const RPL = new URLSearchParams(location.search).get('replay');
if (RPL) (async () => {
  await readyP; await sleep(300);
  try {
    if (/^[A-Za-z0-9]{10}$/.test(RPL)) { const x = await fetch(REPORT_URL + '/share/' + RPL); if (x.status === 410 || x.status === 404) return rpExpired(); const j = await x.json(); return playReplay(j.data, { from: 'title', shared: true, meta: j.meta || {}, shareId: RPL }); }
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return rpExpired();
    const r = await (await fetch('.duels/' + encodeURIComponent(RPL) + '.json?t=' + Date.now())).json(); const d = r.data ? JSON.parse(r.data) : r;
    playReplay(d, { from: 'title', meta: { result: d.result } });
  } catch (e) { toast('Could not load that replay: ' + e.message, 8000); }
})();
function rpExpired() { history.replaceState(null, '', location.pathname); const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg rpshare';
  p.innerHTML = `<h3 class="disp">This replay isn’t available</h3><p class="mute">The link may be mistyped, or the replay was removed. Ask for the downloaded file instead.</p><div class="btns"><button class="gb pri" data-go="mode">Play a duel<span class="shine"></span></button><button class="gb" data-x>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.onclick = e => { if (e.target.closest('[data-x],[data-go]')) close(); }; phoneSheet(p, close); }

/* ---------- updates from the host, one at a time ---------- */
/* the computer is thinking (Zack, 2026-12-02: the new Goat Tournament can take several seconds on a slow phone): when the computer is choosing
   and nothing has moved for 0.7 s, a small "Computer is thinking" plate shows under its Life Points until its next move arrives */
let thinkT = null;
function thinking(on) {
  clearTimeout(thinkT); thinkT = null; let el = $('#thinkp');
  if (!on) { if (el) el.classList.remove('on'); return; }
  const check = () => { if (!D || D.over || RP) return; if (D.busy || D.q.length) { thinkT = setTimeout(check, 300); return; }
    if (!el || !el.isConnected) { el = document.createElement('div'); el.id = 'thinkp'; el.className = 'thinkp'; el.innerHTML = '<i></i><i></i><i></i><span>Computer is thinking</span>'; $('#layer').appendChild(el); }
    if (AITIME && !el.classList.contains('on')) aiTime(null); el.classList.add('on'); };
  thinkT = setTimeout(check, 700);
}
/* card use for Stats (Zack, Dec 6, a Discord #suggestions ask: "drawn played win%"): which of your cards were drawn (or added from the Deck)
   and which you played (summoned, activated, or put on the field from your hand) this duel. Counted by card instance, so Undo's replayed
   events don't count twice; saved with the duel by recordMatch as cu: { id: [drawn, played] } */
function trackUse(ev) {
  if (RP || !D || D.preview) return; const U = D.use || (D.use = { ids: new Map(), d: new Map(), p: new Map() });
  if (ev.u != null && ev.id != null && /^\d+$/.test(ev.id)) U.ids.set(ev.u, +ev.id);
  const add = (m, u, id) => { if (id == null) return; (m.get(id) || m.set(id, new Set()).get(id)).add(u); };
  if (ev.type === 'move' && ev.owner === 0) {
    if (ev.from === 'deck' && ev.to === 'hand') add(U.d, ev.u, U.ids.get(ev.u));
    if (ev.from === 'hand' && ['m', 'st', 'fz'].includes(ev.to)) add(U.p, ev.u, U.ids.get(ev.u));
  } else if (ev.type === 'summon' && ev.p === 0) for (const u of ev.us || []) add(U.p, u, U.ids.get(u));
  else if (ev.type === 'chain' && ev.p === 0) add(U.p, ev.u, ev.id != null && /^\d+$/.test(ev.id) ? +ev.id : U.ids.get(ev.u));
}
function useOf(d) { if (!d || !d.use) return null; const o = {}; for (const [id, us] of d.use.d) o[id] = [us.size, 0]; for (const [id, us] of d.use.p) (o[id] || (o[id] = [0, 0]))[1] = us.size; return o; }
function duelUpdate(m) { if (!D) return; thinking(!m.prompt && !m.over && !RP); for (const ev of m.events) if (typeof ev.id === 'number' || /^\d+$/.test(ev.id)) { D.seen.delete(+ev.id); D.seen.add(+ev.id); } for (const ev of m.events) trackUse(ev); D.q.push(m); if (!D.busy) pump(); }
async function pump() {
  D.busy = true;
  while (D.q.length) {
    const m = D.q.shift(); const myD = D;
    D.beat = Date.now(); D.upPr = m.prompt || null;   // the window this batch ends on: the phase bar holds the phase being left while the new phase's events play (shownPhase)
    D.endWin = !!m.endWin;   // the computer's End Phase window you passed can still be reopened (the Start turn bar's Set cards)
    // the 3D table is being rebuilt (lost graphics context, makeTableRetry): wait for it instead of drawing onto nothing (R-1153)
    while (!table) { await new Promise(r => setTimeout(r, 250)); if (D !== myD) return; }
    if (m.fullLog) D.log = []; const revealed = [], mine = [];
    for (const l of m.log) { D.log.push(l); const dm = /^Computer declared (?!an attack)(.+?)\.?$/.exec(l); if (dm) declPop(dm[1]); const rv = /^Computer revealed (.+)\.$/.exec(l); if (rv) revealed.push(revealIds(rv[1])); const yv = /^You revealed (.+)\.$/.exec(l); if (yv) mine.push(revealIds(yv[1])); }
    clearInteract();
    for (const ev of m.events) { await pauseGate(); if (D !== myD) return; D.beat = Date.now(); D.lastEv = ev.type; try { await anim(ev); } catch (e) { console.error('anim', e, ev); } if (D !== myD) return; if (D.abortBatch) break; drawArrows();
      // a beat after each computer play: summons, activations, attacks, flips, position changes, cards put on the field
      const play = ['summon', 'chain', 'attack', 'flip', 'pos'].includes(ev.type) || (ev.type === 'move' && ['m', 'st', 'fz'].includes(ev.to));
      if (play && (ev.p === 1 || (ev.p == null && D.tp === 1)) && BEAT[SET.speed]) await sleep(BEAT[SET.speed]);
      if (SET.cpuOk && !AUTO && !RP && !D.tut && ev.p === 1 && (ev.type === 'summon' || ev.type === 'chain')) { await cpuConfirm(ev); if (D !== myD) return; } }
    if (D.abortBatch) { D.abortBatch = false; continue; }   // Undo pressed on the Start turn bar: this batch is being taken back
    // a card the computer revealed that no move showed (a player's report R-1087, 2026-12-02: Super-Nimble Mega Hamster Special Summoned
    // Ryko face-down from the Deck and only the log named it): shown the same way as a searched card
    // a reveal of more than a few cards (Nobleman of Crossout on a Flip monster checks the whole Deck) is one look at all of them, not one card at a
    // time (a player's report, Instagram 2026-12-03: after Nobleman banished Gravekeeper's Spy the game showed the computer's Deck card by card)
    // both players revealing at once (Cyber Jar shows the top 5 of each Deck; game-design, 2026-12-04): one panel, a row per player
    if (mine.length && revealed.length && mine[0].length && revealed[0].length) { if (D !== myD) return; const a = mine.shift(), b = revealed.shift();
      await oppShowsMany(null, 'Both players revealed cards', [{ label: `You · ${a.length}`, ids: a, mine: true }, { label: `Computer · ${b.length}`, ids: b }]); }
    for (const ids of revealed) { if (D !== myD) return; if (ids.length > 3) { await oppShowsMany(ids, `The computer revealed ${ids.length} cards`); continue; }
      for (const id of ids) { if (D !== myD) return; if (!(D.shownAt && Date.now() - (D.shownAt.get(String(id)) || 0) < 5000)) await oppAdded(id, '', 'Computer revealed'); } }
    // an undo or rewind redraws the board from the view: attack and target marks from the undone plays go too (a player's report R-1125, 2026-12-03)
    if (m.reset) { D.barHi = null; D.chain = []; renderChain(); table.ringsOff(); D.arrows = []; arrowKey = null; drawArrows(); if (m.reopened) toast("Back to the computer's End Phase. Use your card now."); else if (!m.rewound) toast(m.log && m.log[0] && /^You (took back|backed out)/.test(m.log[0]) ? m.log[0] : 'You took back your last play.'); }
    if (m.resumed) { D.resuming = false; D.chain = []; renderChain(); toast('Duel resumed. Pick up where you left off.'); }
    miniLog(); muteChip(); reconcile(m.view); D.canUndo = !!m.undo;
    if (m.tutSay != null && D.tut && !m.over) { await tutNarrate(m.tutSay); if (D !== myD) return; }   // the coach's line about the play that just happened
    if (m.over) { D.busy = false; return endDuel(m.over); }
    if (m.prompt) setPrompt(m.prompt);
    else setPrompt(null);
  }
  D.busy = false; undoButton();
}
/* the mini log (a player's ask, 2026-12-03: "maybe a mini log just above... the last two or three actions or so, so you don't have to click
   here every time"; "if I can make this disappear"): on computers the last 3 plays sit above your Life Points, newest at the bottom, shown
   once each play has played out; the X folds it down to its header (remembered), and tapping the header or the duel menu opens it again. Phones keep the Log key: no room on the board */
/* muted cards can be asked about again (same player, 2026-12-03: "the silent/mute feature for certain cards needs to be turned on and off. Once you
   click it, you can't turn it off and choose to use the card"): while a card is muted this turn, a small key names it and Ask again unmutes it */
/* Don't ask again, one card at a time (a player's ask, Discord Dec 4: muting all for the whole turn was too much). Each card in the Play now
   box has its own mute, and a muted card stays out of the box for the rest of the turn; "Don't ask again this turn" mutes every card in it
   (a player's video, Dec 4: muting Super Rejuvenation left it in the box beside Brionac and Red-Eyes; Zack: "lets fix") */
// a mute lasts the current phase only and asks again at the next one (a player's ask, Discord Dec 7; Zack pressed Start building)
const muteAt = () => D ? D.turn + ':' + (D.phase === 'start' ? 'draw' : D.phase || '') : '';
function muteOne(id) { if (!D.mute || D.mute.at !== muteAt()) D.mute = { at: muteAt(), ids: new Set() }; D.mute.ids.add(+id); }
// which kind of response window this is, from the engine's own question (Respond to the summon? / X is attacking. Respond? / X was activated. Respond?)
const ASKK = { sum: 'Summons', atk: 'Attacks', eff: 'Effects' };
function askKind(pr) { const t = pr.text || ''; return /Respond to the summon\?$/.test(t) ? 'sum' : /is attacking\. Respond\?$/.test(t) ? 'atk' : /was activated.*Respond\?$/.test(t) ? 'eff' : null; }
const kindsOff = () => Object.keys(ASKK).filter(k => SET['ask_' + k] === false);
function muteChip() {
  let b = $('#muteChip'); const cards = !!(D && D.mute && D.mute.at === muteAt() && D.mute.ids.size), ko = D ? kindsOff() : [], on = D && !D.over && !RP && (cards || ko.length);
  if (!on) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'muteChip'; b.className = 'pn'; $('#s-duel').appendChild(b);
    b.onclick = e => { const uk = e.target.closest('[data-unkind]'); if (uk) { SET['ask_' + uk.dataset.unkind] = true; saveSet(); S.play('click'); toast(`You will be asked about ${ASKK[uk.dataset.unkind].toLowerCase()} again.`); return muteChip(); }
      if (!e.target.closest('[data-unmute]')) return; D.mute = null; S.play('click'); toast('You will be asked about these cards again.'); muteChip(); }; }
  const names = cards ? [...D.mute.ids].map(id => (rec(D.fmt, id) || {}).n).filter(Boolean) : [], k = names.join('|') + '/' + ko.join('|') + (MOBILE ? 'm' : '');
  if (b.dataset.k !== k) { b.dataset.k = k;
    b.innerHTML = (cards ? `<div class="mrw"><svg class="mci"><use href="#i-mute"/></svg><span class="mct"><small>Muted this phase</small><b title="${esc(names.join(', '))}">${esc(names[0] || 'Cards')}${names.length > 1 ? ` +${names.length - 1}` : ''}</b></span><button class="gb sm" data-unmute>Ask again<span class="shine"></span></button></div>` : '')
      + ko.map(x => `<div class="mrw"><svg class="mci"><use href="#i-mute"/></svg><span class="mct"><small>Not asking</small><b>${ASKK[x]}</b></span><button class="gb sm" data-unkind="${x}">Ask again<span class="shine"></span></button></div>`).join(''); }
  if (!MOBILE) { const ml = $('#miniLog'); b.style.bottom = (ml ? 208 + ml.offsetHeight + 12 : 208) + 'px'; }
}
/* Minimize, never close (a player's ask, Dec 3; game-design, 2026-12-04): a panel over the board tucks into a slim tab on the screen edge it
   sits on ('l' or 'r'), and tapping the tab brings it back. A panel the game removes (a hint after the next prompt) takes its tab with it. */
function minTab(el, edge, label) {
  S.play('click'); el.hidden = true; const t = document.createElement('button'); t.type = 'button'; t.className = 'mintab ' + edge; t.title = 'Show ' + label;
  t.innerHTML = `<svg><use href="#i-${edge === 'l' ? 'tr' : 'tl'}"/></svg><span>${esc(label)}</span>`;
  t.onclick = () => { S.play('click'); clearInterval(w); t.remove(); el.hidden = false; };
  const w = setInterval(() => { if (!el.isConnected) { clearInterval(w); t.remove(); } }, 400);
  $('#s-duel').appendChild(t);
}
function miniLog() {
  // the X folds it down to its header and the header opens it again, saved across reloads (a player's Discord report, 2026-12-04: the X hid it
  // for good and they couldn't find the menu button); false is the old "hidden" setting and now means folded too
  let b = $('#miniLog'); if (MOBILE || !D) { if (b) b.remove(); return; }
  const folded = SET.minilog === false || SET.minilog === 'min';
  const lines = (D.log || []).filter(l => !/^—/.test(l) && l.trim() && !/entered the (Draw|Standby|Main) Phase/.test(l)).slice(-5);   // last 5 actions (Zack's hotfix pick, Dec 4); phase steps that need no answer are left out; Battle and End stay if (!lines.length) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'miniLog'; b.className = 'pn'; $('#s-duel').appendChild(b);
    b.onclick = e => { if (e.target.closest('.mlh')) { const f = SET.minilog === false || SET.minilog === 'min'; SET.minilog = f ? true : 'min'; saveSet(); S.play('click'); b.dataset.k = ''; miniLog(); muteChip(); } else if (e.target.closest('.mll')) $('#tLog').onclick(); }; }
  const k = (folded ? 'min|' : '') + lines.join('\n'); if (b.dataset.k === k) return; b.dataset.k = k; b.classList.toggle('min', folded);
  b.innerHTML = `<div class="mlh"><span>Recent plays</span><button class="mlx" title="${folded ? 'Show' : 'Minimize'} recent plays" aria-expanded="${!folded}"><svg><use href="#i-${folded ? 'tr' : 'tl'}"/></svg></button></div>${folded ? '' : lines.map((l, i) => `<div class="mll${i === lines.length - 1 ? ' new' : ''}" title="${esc(l)}">${esc(l)}</div>`).join('')}`;
}
const side = p => p === 0 ? 1 : -1;
const handPoint = (p, u) => {
  const sr = stage.getBoundingClientRect(), mid = MOBILE ? (LAND ? LG.cx : SW / 2) : 960;
  const at = el => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2 - sr.left) / scale, y: (r.top + r.height * 0.45 - sr.top) / scale }; };
  if (p === 0) { const el = u != null && $(`#hand [data-u="${u}"]`); const pt = el ? at(el) : { x: mid, y: MOBILE ? SH - 110 : 1020 }; return table.screenToWorld(pt.x, Math.min(pt.y, (MOBILE ? SH : 1080) - 30), MOBILE ? 1.1 : 1.5); }
  const cs = $$('#ohand .card'), el = cs[cs.length - 1]; const pt = el ? at(el) : { x: mid, y: MOBILE ? 40 : 40 };
  return table.screenToWorld(pt.x, Math.max(pt.y, 12), MOBILE ? 1.1 : 1.5);
};
const pileKind = z => ({ deck: 'deck', deckTop: 'deck', extra: 'extra', gy: 'gy', ban: 'ban' }[z]);
const waitMs = ms => sleep(ms * GAP[SET.speed]);

async function anim(ev) {
  // a new turn or phase gets its banner first
  if (ev.turn != null && ev.turn !== D.turn && ev.turn > 0) { if (SET.startWait && (ev.turn % 2 === 1 ? D.first : 1 - D.first) === 0 && ev.turn > 1 && !AUTO && !RP) { const myD = D; await startTurnWait(); if (D !== myD || D.abortBatch) return; }   /* waits on the computer's finished board, before the turn changes */
    D.turn = ev.turn; duelLive(true); D.tp = ev.turn % 2 === 1 ? D.first : 1 - D.first; if (D.skip && D.skip[D.tp] > 0) { D.skip[D.tp]--; pileCounts(); } if (D.xpt) D.xpt.tStart = D.lp[1]; $('#turnNo').textContent = ev.turn; if (table.board) table.board.turn(side(D.tp)); await turnBanner(); }
  if (ev.phase && ev.phase !== D.phase) { stepShow(null); arrowsOff('attack'); D.phase = ev.phase; setPhase(ev.phase); if (table.board) table.board.phase(ev.phase, side(D.tp)); if (ev.phase === 'battle') await banner('Battle Phase', `Turn ${Math.max(1, D.turn || 1)} · ${D.tp === 0 ? 'You' : 'Computer'}`, D.tp !== 0); /* it may still not attack (a report, 2026-11-30: "said cpu is attacking when it wasnt") */  }
  const t = ev.type;
  if (t === 'move') { if (['m', 'st', 'fz'].includes(ev.from)) arrowsOff(null, null, ev.u); return animMove(ev); }
  if (t === 'nofind') { if (ev.p === 1 && !AUTO) cpuNoFind(ev); return; }
  if (t === 'coin' || t === 'dice') { const who = ev.p === 0 ? 'You' : 'Computer', n = ev.res.length;   // R-1111: a toss used to show only in the log
    if (!AUTO) { S.play(t); toast(t === 'coin' ? `${who} tossed ${n > 1 ? n + ' coins' : 'a coin'}: ${ev.res.join(', ')}` : `${who} rolled a die: ${ev.res.join(', ')}`, 2600); await waitMs(650); } return; }   // yours comes as the Fail to find prompt
  if (t === 'summon') {
    for (const u of ev.us) { const p = table.where(u); if (!p) continue; const big = ['synchro', 'fusion', 'ritual'].includes(ev.how);
      if (table.board) table.board.summon(p, (table.cards.get(u) || {}).id, big); else { table.burst(p, big ? 0xffd080 : 0xff9a50, big ? 1.5 : 1); if (big) table.pillar(p); } const r = rec(D.fmt, (table.cards.get(u) || {}).id) || {};   // summons sound by kind (1.90): Normal, Tribute (Level 5+), Synchro, by effect
      S.play(big || r.k === 'synchro' || r.k === 'fusion' ? 'synchro' : ev.how === 'special' ? 'special' : ev.how === 'normal' && r.lv >= 5 ? 'tribute' : 'summon'); }
    setAct(ev.p, { k: 'summon', how: ev.how, u: ev.us[0], id: idOnTable(ev.us[0]) });
    D.stats.summons += ev.p === 0 ? 1 : 0; if (ev.p === 0 && ev.how === 'synchro') D.stats.synchro++;
    if (ev.p === 0 && D.xpt && ['synchro', 'fusion', 'ritual'].includes(ev.how)) D.xpt.bigTurn = D.turn;
    /* one cut-in per card name (Zack, 2026-12-02: Scapegoat's 4 tokens showed it 4 times): copies summoned together, or one right after
       another by the same effect (within 2.5 s), share one; each still lands and lights its zone above */
    if (FX.on()) { const now = performance.now();
      for (const u of ev.us) { const id = (table.cards.get(u) || {}).id, k = id + '|' + ev.how + '|' + ev.p;
        if (D.lastCut && D.lastCut.k === k && now - D.lastCut.t < 2500) continue; D.lastCut = { k, t: now }; await FX.summon(u, id, ev.how, ev.p); D.lastCut.t = performance.now(); }
      return; }
    return waitMs(ev.how === 'synchro' || ev.how === 'fusion' ? 520 : 260);
  }
  if (t === 'flip') { S.play('flip'); return table.flip(ev.u, ev.id, true); }
  if (t === 'pos') {
    if (ev.pos === 'set') { S.play('set'); await table.flip(ev.u, null, false); return table.turnTo(ev.u, !ev.fdAtk); }
    S.play('flip'); const c = table.cards.get(ev.u); if (c && !c.up && ev.id != null) await table.flip(ev.u, ev.id, true); return table.turnTo(ev.u, ev.pos === 'def');
  }
  if (t === 'attack') {
    D.stats.lastAtk = ev.a; D.atkT = Date.now(); S.play('attack');
    const to = ev.t != null && table.where(ev.t) ? table.where(ev.t) : (table.directAt(ev.a) || table.screenToWorld(960, ev.p === 0 ? 90 : 1000, 0.3));
    if (ev.t != null) table.ringOn(ev.t, ev.p === 0 ? 0xff7a30 : 0x7fb8ff);
    stepShow('battle'); arrowsOff('attack'); addArrow(ev.a, ev.t != null ? ev.t : 'lp' + (1 - ev.p), ev.p, 'attack'); setAct(ev.p, { k: 'attack', u: ev.a, id: idOnTable(ev.a), t: ev.t });
    if (table.board) table.board.attack(table.where(ev.a), ev.t != null ? table.where(ev.t) : null, side(ev.p));
    if (FX.on()) await FX.attackStart(ev.a, ev.t, ev.p);
    /* the hit sound and flash land when the cards meet (Zack, 2026-11-30: "make sure the strike hit is timed up on impact"): each sound starts
       early by how far into its file the hit is (clash 0.16 s, after the slash; direct 0.05 s), measured on the files */
    const kind = ev.t != null ? 'clash' : 'direct', lead = kind === 'clash' ? 157 : 52;
    await table.lunge(ev.a, to, { strike: ms => { setTimeout(() => S.play(kind), Math.max(0, ms - lead)); if (FX.on()) setTimeout(() => FX.attackHit(ev.a, ev.t, ev.p, ev.t == null), ms); } }); table.ringsOff(); FX.attackEnd(); return;
  }
  if (t === 'damage') {
    const before = D.lp[ev.p]; D.lpSub = ev.battle ? 'Battle damage' : 'Effect damage'; setLP(ev.p, ev.lp); if (table.board) table.board.damage(side(ev.p), ev.n, ev.lp); if (Date.now() - (D.atkT || 0) > 1500) S.play('hit'); /* battle damage already had its clash or hit */  const pl = ev.p === 0 ? $('#lpMe') : $('#lpOp');
    pl.classList.remove('shake'); void pl.offsetWidth; pl.classList.add('shake');
    FX.damage(ev.p, ev.n, pl);   // the number itself is the big one in the middle (lpDrop, from setLP)
    if (ev.p === 1) { D.stats.dealt += ev.n; D.stats.biggest = Math.max(D.stats.biggest, ev.n); if (ev.battle && D.stats.lastAtk != null) D.stats.mvp.set(D.stats.lastAtk, (D.stats.mvp.get(D.stats.lastAtk) || 0) + ev.n); }
    if (ev.battle) arrowsOff('attack');
    if (before - ev.lp >= 1000) table.shakeCam(0.06);
    return waitMs(420);
  }
  if (t === 'chain') {
    if (ev.p === 0) D.stats.chains++;
    if (ev.link === 1) { D.arrows = (D.arrows || []).filter(x => x.kind !== 'target'); table.ringsOff(); }   /* a new chain starts clean: no target marks from an earlier one */
    D.chain.push(ev); renderChain(); setAct(ev.p, { k: 'chain', u: ev.u, id: ev.id, link: ev.link }); for (const tu of ev.targets || []) addArrow(ev.u, tu, ev.p, 'target', ev.link); S.play(ev.link > 1 ? 'chain' : (rec(D.fmt, ev.id) || {}).k === 'trap' ? 'trap' : 'activate'); FX.activate(ev.u, ev.id, ev.p, ev.link);
    const c = table.cards.get(ev.u); if (c && table.board) table.board.activate(c.g.position, ev.id);
    if (c && !c.up) await table.flip(ev.u, ev.id, true);
    else if (c && !table.board) table.burst(c.g.position, 0xffc070, 0.7);
    for (const tu of ev.targets || []) table.ringOn(tu, ev.p === 0 ? 0xff7a30 : 0x7fb8ff);
    if (ev.link >= 2) await banner(ev.name, `Chain link ${ev.link} · ${ev.p === 0 ? 'You' : 'Computer'}`, ev.p !== 0); else await waitMs(650);
    return;
  }
  if (t === 'target') {   // targets picked after the activation (Brain Control, a player's report R-1053, 2026-12-01)
    const L = D.chain.find(x => x.link === ev.link); if (L) { L.targets = [...new Set([...(L.targets || []), ...ev.us])]; renderChain(); for (const tu of ev.us) addArrow(L.u, tu, L.p, 'target', L.link); }
    for (const tu of ev.us) table.ringOn(tu, ev.p === 0 ? 0xff7a30 : 0x7fb8ff);
    return waitMs(250);
  }
  if (t === 'resolve') {
    const L = D.chain.find(x => x.link === ev.link); if (L) { L.res = true; renderChain(); }
    const RL = L && L.u === ev.u ? L : [...D.chain].reverse().find(x => x.u === ev.u);   // the resolving link, matched by its card
    if (RL && !ev.negated && SKIP_DP[RL.id]) { D.skip[RL.p] = Math.max(D.skip[RL.p] || 0, SKIP_DP[RL.id]); pileCounts(); }
    S.play(ev.negated ? 'negate' : 'resolve'); await waitMs(420);
    D.chain = D.chain.filter(x => x.link !== ev.link); renderChain(); arrowsOff('target', ev.link); if (!D.chain.length) { table.ringsOff(); arrowsOff('target'); }
    return;
  }
}
// the hand card flies over the table to its zone: from its own spot, growing or shrinking to the zone's size, turning for Defense
// Position, showing its face or back as it will land; then the table card appears in the same place
function stageBox(r) { const sr = stage.getBoundingClientRect(); return { x: (r.left - sr.left) / scale, y: (r.top - sr.top) / scale, w: r.width / scale, h: r.height / scale }; }
function pileBox(sd, kind) { const c = table.pileTop(sd, kind), q = table.project(c), e = table.project(c.clone().setX(c.x + table.CW / 2)); const w = Math.abs(e.x - q.x) * 2; return { cx: q.x, cy: q.y, w }; }
// a flat card flying over everything: from a box (stage pixels) to a centre point and width, turning by rot, its picture changing halfway
// flying cards (Zack, 2026-11-25: "make sure the gameplay is extremely smooth when cards are in the hands, being played"): both pictures are
// loaded before the card moves, so nothing pops in mid-flight, and a card that changes sides turns over in 3D on the way rather than
// swapping its picture. The flight is one eased arc; a draw first lifts off the top of the Deck.
const imgReady = new Map();
function preload(src) {
  if (!src) return Promise.resolve(); if (imgReady.has(src)) return imgReady.get(src);
  const pr = new Promise(res => { const im = new Image(); im.onload = im.onerror = () => res(); im.src = src; if (im.decode) im.decode().then(res, res); });
  imgReady.set(src, pr); return pr;
}
async function fly2D(b, to, o = {}) {
  const a1 = o.from || 'img/back.webp', a2 = o.to || a1, flip = a2 !== a1;
  await Promise.race([Promise.all([preload(a1), preload(a2)]), sleep(220)]);
  // the card is drawn at the larger of its two sizes and scaled down from there, so it stays sharp the whole way (never blown up)
  const W = Math.max(b.w, to.w), H = W * 614 / 421, sx = b.x + b.w / 2, sy = b.y + b.h / 2, s0 = b.w / W, s1 = to.w / W;
  const fly = document.createElement('div'); fly.className = 'flyc';
  fly.innerHTML = `<div class="fin"><i style="background-image:url(${a1})"></i>${flip ? `<i class="bk" style="background-image:url(${a2})"></i>` : ''}</div>`;
  Object.assign(fly.style, { left: (sx - W / 2) + 'px', top: (sy - H / 2) + 'px', width: W + 'px', height: H + 'px' }); $('#layer').appendChild(fly);
  const dx = to.cx - sx, dy = to.cy - sy, rot = o.rot || 0, dur = (o.dur || 440) * SPEED[SET.speed], arc = o.arc != null ? o.arc : 26;
  const kf = [{ transform: `translate(0px,0px) scale(${s0}) rotate(0deg)`, offset: 0 }];
  if (o.lift) kf.push({ transform: `translate(0px,${-o.lift}px) scale(${s0 * 1.06}) rotate(0deg)`, offset: 0.22, easing: 'ease-out' });
  kf.push({ transform: `translate(${dx * 0.5}px,${dy * 0.5 - arc}px) scale(${(s0 + s1) / 2 * 1.04}) rotate(${rot / 2}deg)`, offset: o.lift ? 0.6 : 0.5 });
  kf.push({ transform: `translate(${dx}px,${dy}px) scale(${s1}) rotate(${rot}deg)`, offset: 1 });
  const an = fly.animate(kf, { duration: dur, easing: o.settle ? 'cubic-bezier(.25,.75,.35,1)' : 'cubic-bezier(.33,.66,.3,1)', fill: 'forwards' });
  if (flip) fly.firstChild.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: o.lift ? 0.25 : 0.12 }, { transform: 'rotateY(180deg)', offset: 0.85 }, { transform: 'rotateY(180deg)' }],
    { duration: dur, easing: 'ease-in-out', fill: 'forwards' });
  await an.finished.catch(() => {}); if (!o.keep) fly.remove(); return fly;
}
async function flyFromHand(r, ev, toSide) {
  const zone = ev.to === 'fz' ? 'fz' : ev.to, up = ev.pos !== 'set', def = ev.to === 'm' && (ev.pos === 'def' || (ev.pos === 'set' && !ev.fdAtk));
  const c = table.slot(toSide, zone, ev.zi), q = table.project(c), e = table.project(c.clone().setX(c.x + table.CW / 2));
  const w1 = Math.abs(e.x - q.x) * 2 * (def ? table.DEF_S : 1), opp = toSide !== 1;
  const start = ev.owner === 0 && ev.id != null ? artUrl(ev.id) : 'img/back.webp', end = up && ev.id != null ? artUrl(ev.id) : 'img/back.webp';
  S.play(up ? 'place' : 'set');
  const fly = await fly2D(stageBox(r), { cx: q.x, cy: q.y, w: w1 }, { from: start, to: end, rot: (opp ? 180 : 0) - (def ? 90 : 0), dur: 560, arc: 30, keep: true });   // turned the same way the table card lies (the 3D table turns counterclockwise for Defense Position), so a Set monster never lands the wrong way round and corrects itself (Zack, 2026-11-25)
  await table.place(ev.u, toSide, zone, ev.zi, { id: ev.id, up, pos: ev.pos, from: c.clone().setY(0.06), fromUp: up, fromRotY: table.pose(toSide, def), dur: 90, lift: 0 });
  fly.remove();
}
// a card the computer must show you before it goes to its hand: big in the middle with what happened, then gone (R-1010, 2026-11-30)
// the card ids behind a "Computer revealed A, B." log line; names can hold commas ("Brionac, Dragon of the Ice Barrier"), so the
// pieces are joined back until they make a known name
function revealIds(txt) {
  const f = (D && D.fmt) || SEL.fmt, cards = FM[f] ? FM[f].cards : [], by = new Map(cards.map(c => [c.n, c.id]));
  const parts = txt.split(', '), out = [];
  for (let i = 0; i < parts.length; i++) { let nm = parts[i], j = i; while (!by.has(nm) && j + 1 < parts.length) nm += ', ' + parts[++j]; if (by.has(nm)) { out.push(by.get(nm)); i = j; } }
  return out;
}
// Start of your turn: Wait for me (Settings; players' asks, Dec 4): when the computer's turn ends the duel waits on a lower-third bar until
// Enter, Space or Start turn, so the board can be read before the draw. Client-side only; Menu works, and Undo takes back your last play.
/* Your own cards on the Start turn bar (a player's videos, Dec 5): the computer's End Phase window has already passed when the bar shows,
   so a click did nothing and Undo was the only way out. Clicking one of your cards now starts the turn and opens that card's moves
   at your next window (the Draw Phase chance comes first when you have something to activate) */
let stGo = null;
const myCardU = u => !!(D && D.view && u != null && [...D.view.p[0].m, ...D.view.p[0].st, D.view.p[0].fz, ...(D.view.p[0].hand || [])].some(c => c && c.u === u));
function stCard(u) { if (!stGo || !myCardU(u)) return false; D.pendingU = u;
  if (D.endWin) { const { close, done } = stGo; D.endWin = false; close(); S.play('click'); D.reopen = true; D.abortBatch = true; D.q = []; W.postMessage({ type: 'reopenEnd' }); done(); return true; }
  stGo(); return true; }
async function startTurnWait() {
  while ($('#addp') || $('#addVeil')) await sleep(150);   // a computer reveal still up: the bar comes after it closes
  return new Promise(done => {
    $('#stWait') && $('#stWait').remove();
    const b = document.createElement('div'); b.className = 'cpuok stwait'; b.id = 'stWait';
    const canU = SET.undo && D.canUndo && !RP;
    b.innerHTML = `<p><b>Your turn.</b> ${TOUCH ? 'Tap Start turn to draw.' : keyTag('start') ? `Press ${keyTag('start')} to draw.` : 'Click Start turn to draw.'} ${D.endWin ? `${TOUCH ? 'Tap' : 'Click'} a Set card to use it in the computer's End Phase.` : `${TOUCH ? 'Tap' : 'Click'} a Set card to use it in your Draw Phase.`}</p>${canU ? `<button class="gb" data-undo><svg><use href="#i-undo"/></svg>Undo<span class="shine"></span></button>` : ''}<button class="gb pri" data-ok>Start turn${TOUCH ? '' : `<span class="key">${keyTag('start')}</span>`}<span class="shine"></span></button>`;
    const close = () => { document.removeEventListener('keydown', key, true); b.remove(); stGo = null; };
    const go = () => { close(); S.play('click'); done(); };
    const key = e => { if ($('#layer .dlg')) return; if (keyIs(e, 'start')) { e.preventDefault(); e.stopImmediatePropagation(); go(); } };
    b.querySelector('[data-ok]').onclick = go;
    stGo = go; go.close = close; go.done = done;
    const u = b.querySelector('[data-undo]'); if (u) u.onclick = async () => {
      if (SET.undo === 'ask' && !(await ask('Take back your last play? Everything after it is undone too.', 'Undo'))) return;
      close(); S.play('click'); D.undos = (D.undos || 0) + 1; D.canUndo = false; if (D.statMarks && D.statMarks.length) D.stats = D.statMarks.pop();
      D.abortBatch = true; D.q = []; undoButton(); W.postMessage({ type: 'undo' }); done(); };
    document.addEventListener('keydown', key, true); $('#s-duel').appendChild(b);
  });
}
// Confirm computer plays (Settings): a small bar names the computer's summon or activation and waits for OK (Space, Enter or a tap)
const HOW_WORD = { synchro: 'Synchro Summoned', fusion: 'Fusion Summoned', ritual: 'Ritual Summoned', tribute: 'Tribute Summoned', flip: 'Flip Summoned', special: 'Special Summoned', normal: 'Normal Summoned' };
function cpuConfirm(ev) {
  const id = ev.type === 'summon' ? idOnTable(ev.us[0]) : ev.id, r = rec(D.fmt, id); if (!r) return;
  let line;
  if (ev.type === 'summon') line = `The computer ${HOW_WORD[ev.how] || 'summoned'} ${r.n}.`;
  else { const tn = (ev.targets || []).map(u => { const c = findU(u); return c && c.id != null && (c.up !== false && !c.fd) ? (rec(D.fmt, c.id) || {}).n : null; });
    const tw = tn.length ? ` targeting ${tn.map(n => n || 'a Set card').join(', ')}` : '';
    line = `The computer activated ${['spell', 'trap'].includes(r.k) ? r.n : r.n + "'s effect"}${tw}.`; }
  return new Promise(done => {
    $('#cpuOk') && $('#cpuOk').remove();
    const b = document.createElement('div'); b.className = 'cpuok'; b.id = 'cpuOk';
    b.innerHTML = `<div class="art" style="background-image:url(${artUrl(id)})"></div><p>${esc(line)}</p><button class="gb pri" data-ok>OK${TOUCH ? '' : '<span class="key">Space</span>'}<span class="shine"></span></button>`;
    const close = () => { document.removeEventListener('keydown', key, true); b.remove(); S.play('click'); done(); };
    const key = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    b.querySelector('[data-ok]').onclick = close; b.querySelector('.art').onclick = () => MOBILE ? cardSheet(id) : inspect(id);
    document.addEventListener('keydown', key, true); $('#s-duel').appendChild(b);
  });
}
// who: the panel's top line ("Computer revealed" for a reveal; the opponent's revealed cards stay up until closed, a player's ask, Dec 3)
function oppAdded(id, where, who) {
  const r = rec(D.fmt, id); if (!r || AUTO || RP) return who ? oppShows(id, '', 'The computer revealed this') : oppShows(id, where);
  if (D) (D.shownAt || (D.shownAt = new Map())).set(String(id), Date.now());   // autoplay tests and replays keep the timed look
  const res = [...(D.chain || [])].reverse().find(x => x.res) || (D.chain || [])[D.chain.length - 1], rr = res && rec(D.fmt, res.id);
  const how = rr ? (['spell', 'trap'].includes(rr.k) ? rr.n : `${rr.n}'s effect`) : '';
  return new Promise(done => {
    const v = document.createElement('div'); v.className = 'addv'; v.id = 'addVeil';   // not .veil: clearInteract clears those
    const p = document.createElement('div'); p.className = 'addp'; p.id = 'addp';
    p.innerHTML = `<div class="who">${esc(who || 'Computer added to its hand')}</div><div class="card" style="background-image:url(${artUrl(id)})"></div><h3>${esc(r.n)}</h3><div class="from">${esc([where.replace(/^from its /, 'From its '), how].filter(Boolean).join(' · '))}</div><p class="ctext" hidden>${esc(cardText(D.fmt, r))}</p><div class="keys"><button class="gb" data-read>Read card<span class="shine"></span></button><button class="gb pri" data-ok>OK<span class="shine"></span></button></div>`;
    const close = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); if (p._peek) p._peek.remove(); S.play('click'); done(); };
    const key = e => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    p.querySelector('[data-ok]').onclick = close;
    p.querySelector('[data-read]').onclick = () => { S.play('click'); if (MOBILE) cardSheet(id); else { const t = p.querySelector('.ctext'); t.hidden = !t.hidden; } };
    document.addEventListener('keydown', key, true); $('#layer').append(v, p); S.play('flip');
    peekable(p, v, { text: r.n, opts: [] }, 0, who || 'Added to its hand', [id]);   // See board, like every other window (a player's video, Dec 5)
  });
}
// many cards at once (a whole Deck checked by Nobleman of Crossout): one panel with every card, closed by a tap or after a few seconds
// groups: [{ label, ids, mine }] shows one labeled row per player inside the same panel (Cyber Jar)
async function oppShowsMany(ids, cap, groups) {
  const d = document.createElement('div'); d.className = 'oppshow many' + (groups ? ' grp' : '');
  const imgs = l => l.map(id => `<img src="${artUrl(id)}" alt="">`).join('');
  d.innerHTML = `<div class="cap">${esc(cap)}</div><div class="grid">${groups ? groups.map(g => `<div class="gl${g.mine ? ' me' : ''}">${esc(g.label)}</div>${imgs(g.ids)}`).join('') : imgs(ids)}</div><div class="hint">${TAP()} here to continue</div>`;
  $('#layer').appendChild(d); S.play('flip');
  // a grid too tall for the screen scrolls like the Graveyard view and waits for the player (a Discord suggestion, 2026-12-03); taps on the grid don't close it
  const g = d.querySelector('.grid'), scroll = g.scrollHeight > g.clientHeight + 4; if (scroll) d.classList.add('scroll');
  await new Promise(res => { let t; const key = e => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
    const done = e => { if (scroll && e && e.target && e.target.closest && e.target.closest('.grid')) return; clearTimeout(t); d.onclick = null; document.removeEventListener('keydown', key, true); res(); }; d.onclick = done; document.addEventListener('keydown', key, true); if (!scroll && (AUTO || RP)) t = setTimeout(done, Math.max(2500, 4000 * GAP[SET.speed])); });
  d.classList.add('out'); await waitMs(180); d.remove();
}
async function oppShows(id, where, cap) {
  if (D) (D.shownAt || (D.shownAt = new Map())).set(String(id), Date.now());
  const d = document.createElement('div'); d.className = 'oppshow';
  d.innerHTML = `<img src="${artUrl(id)}" alt=""><div class="cap">${esc(cap || 'The computer added this ' + where)}</div>`;
  $('#layer').appendChild(d); S.play('flip'); await waitMs(1500); d.classList.add('out'); await waitMs(180); d.remove();
}
async function animMove(ev) {
  const p = ev.owner, fromSide = side(ev.prevCtrl != null && ['m', 'st', 'fz'].includes(ev.from) ? ev.prevCtrl : p), toSide = side(['m', 'st', 'fz'].includes(ev.to) ? ev.ctrl : p);
  const dp = D.disp.p; const fast = ev.reason === 'deal';
  // where it starts
  let from = null, trailFrom = null;
  if (['m', 'st', 'fz'].includes(ev.from)) from = table.where(ev.u);
  else if (ev.from === 'hand' && ['m', 'st', 'fz'].includes(ev.to)) {
    const el = p === 0 ? $(`#hand [data-u="${ev.u}"]`) : $$('#ohand .card').pop();
    const r = el && el.getBoundingClientRect(); if (el && p === 0) el.style.visibility = 'hidden'; dropHand(p, ev.u);
    if (r && r.width) { await flyFromHand(r, ev, toSide); return; }
    from = handPoint(p, ev.u);
  }
  else if (ev.from === 'hand' && pileKind(ev.to)) {
    // a discard (or any card from a hand to a pile): the hand card itself flies to the pile
    const el = p === 0 ? $(`#hand [data-u="${ev.u}"]`) : $$('#ohand .card').pop(); const r = el && el.getBoundingClientRect();
    if (el && p === 0) el.style.visibility = 'hidden'; dropHand(p, ev.u);
    if (r && r.width) {
      const k = pileKind(ev.to), shows = (k === 'gy' || k === 'ban') && ev.id != null;
      S.play('set'); const a1 = p === 0 && ev.id != null ? artUrl(ev.id) : 'img/back.webp'; await fly2D(stageBox(r), pileBox(toSide, k), { from: a1, to: shows ? artUrl(ev.id) : a1, rot: toSide === 1 ? 0 : 180, dur: 440 });
      bumpPile(toSide, k, +1, ev.u, ev.id); return;
    }
    from = handPoint(p, ev.u);
  }
  else if (ev.from === 'hand') { from = handPoint(p, ev.u); dropHand(p, ev.u); }
  else if (pileKind(ev.from)) { from = table.pileTop(fromSide, pileKind(ev.from)); bumpPile(fromSide, pileKind(ev.from), -1, ev.u); }
  if (ev.destroyed && table.has(ev.u)) { S.play('destroy'); const at = table.where(ev.u); if (table.board) table.board.destroy(at); if (!(await FX.shatter(ev.u))) { await table.shatter(ev.u); await table.remove(ev.u, null); } trailFrom = at; from = null; if (ev.owner === 1) D.stats.destroyed++; }   /* FX: the pieces fall, then the card flies from its spot to the pile (Zack, 2026-11-30: "it should go from its current position to its new one") */
  // where it goes
  if (['m', 'st', 'fz'].includes(ev.to)) {
    const up = ev.pos !== 'set';
    S.play(up ? 'place' : 'set');
    await table.place(ev.u, toSide, ev.to === 'fz' ? 'fz' : ev.to, ev.zi, { id: ev.id, up, pos: ev.pos, from, fromUp: ev.from === 'hand' && p === 0 ? true : up, dur: ev.from === 'hand' ? 580 : 460 });
    return;
  }
  if (ev.to === 'hand') {
    // the computer added a card it must show (a search from its Deck, or a card back from the Graveyard): show it for a moment first
    if (p === 1 && ev.id != null && (ev.shown || ev.from === 'gy' || ev.from === 'ban')) await oppAdded(ev.id, ev.from === 'gy' ? 'from its Graveyard' : ev.from === 'ban' ? 'from its banished cards' : ev.from === 'extra' ? 'from its Extra Deck' : 'from its Deck');
    const to = handPoint(p, null);
    if (table.has(ev.u)) await table.remove(ev.u, to, { up: p === 0, dur: 360 });
    else if (from && pileKind(ev.from)) {
      // a draw: the card's place in the hand is made first (hidden), and the card flies from the Deck straight into it
      addHand(p, { u: ev.u, id: p === 0 ? ev.id : null });
      const el = p === 0 ? $(`#hand [data-u="${ev.u}"]`) : $$('#ohand .card').pop();
      if (el) { el.style.visibility = 'hidden'; S.play(fast ? 'deal' : 'draw');
        // the draw lifts off the top of the Deck (the pile's top card, at its size), then flies into its own place in the hand
        // it lands exactly where the card will rest: the new hand card skips its own rise-in, and the flight ends at its centre, its true
        // (unturned) width and its tilt in the fan, so nothing overshoots or pops when the real card takes over (Zack, 2026-11-25)
        el.classList.remove('in'); el.style.animation = 'none';
        const pb = pileBox(fromSide, pileKind(ev.from)), ph = pb.w * 614 / 421, tb = stageBox(el.getBoundingClientRect());
        const tilt = parseFloat((el.style.transform.match(/rotate\((-?[\d.]+)deg\)/) || [0, 0])[1]) || 0;
        await fly2D({ x: pb.cx - pb.w / 2, y: pb.cy - ph / 2, w: pb.w, h: ph }, { cx: tb.x + tb.w / 2, cy: tb.y + tb.h / 2, w: el.offsetWidth },
          { from: 'img/back.webp', to: p === 0 && ev.id != null ? artUrl(ev.id) : 'img/back.webp', rot: tilt, dur: fast ? 320 : 520, arc: 16, lift: fast ? 8 : 14, settle: true });
        el.style.visibility = ''; }
      if (fast) await waitMs(40);
      return;
    }
    else if (from) { S.play(fast ? 'deal' : 'draw'); await table.fly(p === 0 ? ev.id : null, from, to, { up: false, toUp: p === 0 && ev.id != null, rotY: p === 0 ? 0 : Math.PI, dur: fast ? 200 : 340, lift: 0.4 }); }
    addHand(p, { u: ev.u, id: p === 0 ? ev.id : null });
    if (fast) await waitMs(40);
    return;
  }
  const k = pileKind(ev.to);
  if (k) {
    const to = table.pileTop(toSide, k); const up = k === 'gy' || k === 'ban';
    if (!trailFrom && k === 'gy') S.play('gy', { gap: 120 });   // sent to the GY without being destroyed (1.90)
    if (trailFrom) { /* destroyed: it shattered, and now just appears in the pile (Zack, 2026-11-30: "scrap the light send animation... make the card shatter, and then appear wherever its going") */ }
    else if (table.has(ev.u) && ['m', 'st', 'fz'].includes(ev.from)) await table.vanish(ev.u);   /* a resolved Spell, a Tribute, Synchro Material: a quick fade, then it's in the pile (Zack's pick, 2026-11-30) */
    else if (table.has(ev.u)) await table.remove(ev.u, to, { up, rotY: toSide === 1 ? 0 : Math.PI, dur: 380 });
    else if (from) await table.fly(ev.id, from, to, { up: ev.from !== 'deck' && ev.id != null && ev.from !== 'hand' || (ev.from === 'hand' && p === 0), toUp: up && ev.id != null, rotY: toSide === 1 ? 0 : Math.PI, dur: 360 });
    bumpPile(toSide, k, +1, ev.u, ev.id);
    return;
  }
  if (ev.to === 'gone') { if (table.has(ev.u)) { await table.shatter(ev.u); await table.remove(ev.u, null); } }
}
// the display between full updates: hand cards and pile counts move with each event
function dropHand(p, u) { const h = D.disp.p[p].hand; const i = h.findIndex(x => x.u === u); if (i >= 0) h.splice(i, 1); else if (p === 1) h.pop(); renderHands(); }
function addHand(p, c) { D.disp.p[p].hand.push(c); renderHands(c.u); }
function bumpPile(s, k, d, u, id) {
  const key = s + ':' + k; D.piles = D.piles || {}; const pl = D.piles[key] || (D.piles[key] = { n: table.piles.get(key) ? table.piles.get(key).n : 0, top: null });
  pl.n = Math.max(0, pl.n + d); if (d > 0 && id != null && (k === 'gy' || k === 'ban')) pl.top = id;
  table.setPile(s, k, pl.n, k === 'gy' || k === 'ban' ? pl.top : null); pileCounts();
}

/* ---------- the authoritative view after each update ---------- */
/* Coming up (duel batch 2a, game-design option B, play/mockups/coming-up/): a key above your Life Points (phones: above the key row) reads
   "Coming up: N at End Phase" when something is due this phase or the next; it opens a panel of what the cards on the field are expected to
   do. It closes on a second click, Esc or a phase change. game-engine's E.upcoming supplies the items. */
const CU_ICON = { draw: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  discard: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  damage: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  return: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  other: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' };   // Lucide icons (ISC): layers, trash-2, zap, undo-2, clock
const cuSvg = k => `<svg viewBox="0 0 24 24">${CU_ICON[k] || CU_ICON.other}</svg>`;
function renderComing(v) {
  const secs = (v.upcoming || []).filter(x => x.items && x.items.length), sec = secs[0]; let key = $('#cuKey');
  if (!sec || RP) { if (key) key.hidden = true; closeComing(); return; }
  if (!key) { key = document.createElement('button'); key.id = 'cuKey'; key.className = 'cukey'; $('#s-duel').appendChild(key); key.onclick = e => { e.stopPropagation(); S.play('click'); if ($('#cuPan')) closeComing(); else openComing(); }; }
  key.hidden = false; key.title = `Coming up: ${sec.items.length} at ${sec.name}`; key.innerHTML = `${cuSvg('other')}<b class="cun">${sec.items.length}</b><span>Coming up: ${sec.items.length} at ${esc(sec.name)}</span><svg class="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>`;
  const ph = v.phase + ':' + v.turn; if (D.cuPh && D.cuPh !== ph) closeComing(); D.cuPh = ph;
  if ($('#cuPan')) openComing();   // keep an open panel current
  placeComing();
}
/* the key keeps a 12 px gap above what it sits on, measured from where that really is (game-design, 2026-12-02: it overlapped your Life
   Points plate): your Life Points plate on computers, the duel key row on phones; the open panel sits 8 px above the key */
function placeComing() {
  const key = $('#cuKey'); if (!key || key.hidden) return;
  const mline = MOBILE && stage.classList.contains('mline'); key.classList.toggle('chip', mline);
  if (mline) { const op = $('#lpOp'), sr = stage.getBoundingClientRect(), ob = op ? (op.getBoundingClientRect().bottom - sr.top) / scale : 56;
    key.style.top = (ob + 8) + 'px'; key.style.bottom = 'auto'; const p = $('#cuPan'); if (p) { p.style.top = (ob + 8 + key.offsetHeight + 8) + 'px'; p.style.bottom = 'auto'; } return; }
  const base = MOBILE ? ($('#dial') || $('#lpMe')) : $('#lpMe'); if (!base) return;
  const sr = stage.getBoundingClientRect(), top = (base.getBoundingClientRect().top - sr.top) / scale, H = sr.height / scale;
  const kb = H - (top - 12); key.style.bottom = kb + 'px'; key.style.top = 'auto';
  const p = $('#cuPan'); if (p) { p.style.bottom = (kb + key.offsetHeight + 8) + 'px'; p.style.top = 'auto'; }
}
function openComing() {
  const secs = ((D && D.view && D.view.upcoming) || []).filter(x => x.items && x.items.length); if (!secs.length) return closeComing();
  let p = $('#cuPan'); if (!p) { p = document.createElement('div'); p.id = 'cuPan'; p.className = 'cupan'; $('#s-duel').appendChild(p); $('#cuKey').classList.add('on'); }
  p.innerHTML = secs.map(sc => `<div class="cuh">${cuSvg('other')}Coming up · ${esc(sc.name)}${sc.current ? '' : sc.turn !== D.view.turn ? ' · next turn' : ''}</div>` + sc.items.map(it => `<div class="cui">${cuSvg(it.kind)}<div><b>${esc(it.name)}</b><span>${esc(String(it.text).replace(/\((You|CPU|Computer) /g, (m, w) => '(' + (w === 'You' ? 'you' : 'the computer') + ' '))}</span></div></div>`).join('')).join('') + '<div class="cuf">Expected from the cards on the field. It can change.</div>';
  placeComing();
}
function closeComing() { const p = $('#cuPan'); if (p) p.remove(); const k = $('#cuKey'); if (k) k.classList.remove('on'); }
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#cuPan')) { closeComing(); e.stopImmediatePropagation(); } }, true);
function reconcile(v) {
  D.view = v; const keep = new Set(); renderComing(v); if (!D.tagFit) { D.tagFit = 1; setTimeout(() => { if (D) pileCounts(); }, 400); if (document.fonts) document.fonts.ready.then(() => { if (D) pileCounts(); }); }   // again once the tag font has loaded (it widens the tags)
  v.p.forEach((P, pi) => {
    const s = side(pi);
    const put = (c, zone, i) => { if (!c) return; keep.add(c.u); const t = table.cards.get(c.u); const def = zone === 'm' && (c.pos === 'def' || (c.pos === 'set' && !c.fdAtk));
      if (!t || t.zone !== zone || t.i !== i || t.side !== s || t.def !== def || t.up !== c.up || (c.id != null && t.id !== c.id)) table.place(c.u, s, zone, i, { id: c.id, up: c.up, pos: c.pos, dur: 220 }); };
    P.m.forEach((c, i) => put(c, 'm', i)); P.st.forEach((c, i) => put(c, 'st', i)); put(P.fz, 'fz', 0);
    D.piles = D.piles || {};
    for (const k of ['gy', 'ban']) { const top = P[k].length ? P[k][P[k].length - 1].id : null; table.setPile(s, k, P[k].length, top); D.piles[s + ':' + k] = { n: P[k].length, top }; }
    table.setPile(s, 'deck', P.deck, P.deckTop != null ? P.deckTop : null); D.piles[s + ':deck'] = { n: P.deck, top: P.deckTop != null ? P.deckTop : null };   // deckTop: Convulsion of Nature shows each Deck's top card (R-1228)
    table.setPile(s, 'extra', P.extra.length, null); D.piles[s + ':extra'] = { n: P.extra.length, top: null };
    D.disp.p[pi].hand = P.hand.map(h => ({ u: h.u, id: h.id != null ? h.id : null }));
    if (D.lp[pi] !== P.lp) setLP(pi, P.lp);
  });
  table.clearField(keep);
  D.turn = v.turn; D.tp = v.tp; $('#turnNo').textContent = Math.max(1, v.turn);
  if (v.phase !== D.phase) { D.phase = v.phase; setPhase(v.phase); } stepShow(v.phase === 'battle' ? v.step : null);
  $('#lpMe').classList.toggle('turn', v.tp === 0); $('#lpOp').classList.toggle('turn', v.tp === 1);
  if (!v.chain.length && D.chain.length) { D.chain = []; renderChain(); table.ringsOff(); }
  renderHands(); pileCounts(); buildStats(); buildTags();
}

/* ---------- HUD pieces ---------- */
// a clean fanned hand (Zack, 2026-11-26: "i dont like them directly next to each other, need a clean fanned look"; live in v1.68; ?level shows the old level hand):
// every card sits on one arc around a point far below the hand, turned to match, so the tops form a smooth curve and the cards overlap
// evenly. fanAt gives card i of n its offset from the hand's middle along the arc (x), its drop (y) and its turn (a, degrees).
const FAN = !new URLSearchParams(location.search).has('level');
function handSwipeUI(on, n) {
  let lab = $('#hswLab'), bar = $('#hswBar'); const el = $('#hand');
  if (!lab) { lab = document.createElement('div'); lab.id = 'hswLab'; lab.className = 'hswlab'; bar = document.createElement('div'); bar.id = 'hswBar'; bar.className = 'hswbar'; bar.innerHTML = '<i></i>'; el.after(lab, bar);
    el.addEventListener('scroll', () => hswThumb(), { passive: true }); }
  lab.hidden = bar.hidden = !on; if (!on) { el.scrollLeft = 0; return; }
  lab.textContent = `${n} in hand · swipe`; requestAnimationFrame(hswThumb);
}
function hswThumb() { const el = $('#hand'), t = $('#hswBar i'); if (!t || !el.classList.contains('swipe')) return; const w = el.scrollWidth, v = el.clientWidth, f = Math.min(1, v / Math.max(1, w));
  t.style.width = (f * 100) + '%'; t.style.left = (w > v ? el.scrollLeft / (w - v) * (1 - f) * 100 : 0) + '%'; }
function fanAt(i, n, step, R) { const a = (i - (n - 1) / 2) * step / R; return { x: R * Math.sin(a), y: R * (1 - Math.cos(a)), a: a * 180 / Math.PI }; }
/* your hand keeps the order cards arrived in (a player's video, 2026-12-03: the hand reshuffled itself, "it gets a little messy refinding
   the cards, or I might misclick a card"): new cards go on the right, cards that leave drop out, nothing else moves. Sort puts it in
   monster / Spell / Trap order, by name, once, when you press it. */
function stableHand(h) { const o = D.handOrder || (D.handOrder = []); const have = new Set(h.map(c => c.u));
  D.handOrder = o.filter(u => have.has(u)); for (const c of h) if (!D.handOrder.includes(c.u)) D.handOrder.push(c.u);
  const pos = new Map(D.handOrder.map((u, i) => [u, i])); return h.slice().sort((a, b) => pos.get(a.u) - pos.get(b.u)); }
function sortHand() { if (!D || !D.disp) return; const h = D.disp.p[0].hand; const k = c => { const r = rec(D.fmt, c.id) || {}; return (r.k === 'spell' ? 1 : r.k === 'trap' ? 2 : 0) + ':' + (r.n || ''); };
  // the button switches between Sort and Shuffle on each press (players' asks, Dec 3-4): sort, then a random order, then sort again
  const shuf = D.sortNext === 'shuffle';
  if (shuf) { const o = h.map(c => c.u); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } D.handOrder = o; }
  else D.handOrder = h.slice().sort((a, b) => k(a).localeCompare(k(b))).map(c => c.u);
  D.sortNext = shuf ? 'sort' : 'shuffle'; S.play(shuf ? 'deal' : 'click'); renderHands(); sortLabel(); toast(shuf ? 'Hand shuffled.' : 'Hand sorted.'); }
function sortLabel() { const nx = D && D.sortNext === 'shuffle' ? 'Shuffle' : 'Sort'; const b = $('#tSort'); if (b) b.title = `${nx} your hand (S)`;
  const m = $('#pauseMenu [data-a="sort"] .lbl'); if (m) m.textContent = `${nx} my hand`; }
function renderHands(newU) {
  D.disp.p[0].hand = stableHand(D.disp.p[0].hand);
  const h = D.disp.p[0].hand, n = h.length;
  // phones: 86-point cards fanned across the bottom, overlapping more as the hand grows
  const hw = LAND ? 74 : HW, hx = LAND ? LG.cx : SW / 2, room = LAND ? SW - LCOL - RCOL + 40 : SW - 36;
  const step = MOBILE ? Math.min(LAND ? 60 : 74, (room - hw) / Math.max(1, n - 1)) : Math.min(150, 900 / Math.max(1, n)), x0 = MOBILE ? hx - hw / 2 - (step * (n - 1)) / 2 : 550 - (step * (n - 1)) / 2 - 70;
  const el = $('#hand'); const old = new Map([...el.children].map(c => [+c.dataset.u, c]));
  // phones: more than 7 cards turn the fan into a flat row of full-size cards you swipe sideways (a player's request, 2026-12-01)
  const SWIPE = MOBILE && !LAND && n > 9, SWC = 80, SWS = Math.round(SWC * 0.62); el.classList.toggle('swipe', SWIPE); if (SWIPE) el.style.setProperty('--hsw', (12 + (n - 1) * SWS + SWC) + 'px');   // SWC: the row's card width (72 pt on screen), SWS: its step
  handSwipeUI(SWIPE, n);
  // the fan's step: on phones, as wide as fits once the outer cards' tilted corners are counted, so the fan never leaves the screen
  const hk = !LAND && HAND_SMALL() ? 0.75 : 1, wcw = 180 * hk;   // Small hand: the fan's spacing shrinks with its cards (wcw: a computer's hand card width)
  let fanStep = MOBILE ? Math.min((LAND ? 52 : 56) * hk, (room - hw) / Math.max(1, n - 1)) : Math.min(122 * hk, 860 * hk / Math.max(1, n));
  if (FAN && MOBILE && n > 1) { const ch = hw * 614 / 421, half = room / 2;
    for (let k = 0; k < 40; k++) { const f = fanAt(n - 1, n, fanStep, 1000), r = f.a * Math.PI / 180; if (f.x + hw / 2 * Math.cos(r) + ch / 2 * Math.sin(r) <= half) break; fanStep *= 0.95; } }
  h.forEach((c, i) => {
    let d = old.get(c.u); if (!d) { d = document.createElement('div'); d.className = 'hc in'; d.dataset.u = c.u; d.innerHTML = '<i class="hshine"><b></b></i>'; el.appendChild(d); }
    old.delete(c.u);
    d.style.backgroundImage = `url(${artUrl(c.id)}), url(img/back.webp)`; d.style.left = (x0 + i * step) + 'px';   // the card back shows under it until the picture arrives (never a black card)
    if (SWIPE) { d.style.left = (12 + i * SWS) + 'px'; d.style.translate = ''; d.style.transform = 'rotate(0deg)'; }
    else if (FAN) { const f = fanAt(i, n, fanStep, MOBILE ? 1000 : 1500);
      d.style.left = ((MOBILE ? hx : 555) + f.x - (MOBILE ? hw : wcw) / 2) + "px"; d.style.translate = `0 ${f.y}px`; d.style.transform = `rotate(${f.a}deg)`; }
    else { d.style.transform = 'rotate(0deg)'; d.style.translate = ''; }   // the level hand (?level), v1.62 to v1.67
    d.style.zIndex = i + 1; d.style.setProperty('--hd', (((c.u * 7) % 9) * 0.37 + 0.2).toFixed(2) + 's');   // each playable card shimmers on its own beat, so the hand never reads as one wave (Zack, 2026-11-30: "the shimmer should work on each individual card... not one big shine")
  });
  for (const d of old.values()) { d.classList.add('gone'); d.removeAttribute('data-u'); setTimeout(() => d.remove(), 240); }
  $('#hcMe').textContent = n; keyLabels();
  const on = D.disp.p[1].hand.length, oe = $('#ohand'); /* the computer's hand keeps its cards between updates, so they slide and turn smoothly into their new places instead of being redrawn */
  const os = MOBILE ? Math.min(30, 230 / Math.max(1, on)) : Math.min(92, 520 / Math.max(1, on)), ox = MOBILE ? (LAND ? LG.cx : SW / 2) - (os * (on - 1)) / 2 - 20 : 300 - (os * (on - 1)) / 2 - 48;
  while (oe.children.length > on) oe.lastElementChild.remove();
  while (oe.children.length < on) { const c = document.createElement('div'); c.className = 'card in'; oe.appendChild(c); }
  [...oe.children].forEach((c, i) => {
    if (FAN) { const f = fanAt(i, on, MOBILE ? Math.min(26, 220 / Math.max(1, on)) : Math.min(78, 460 / Math.max(1, on)), MOBILE ? 420 : 1100), cw = c.offsetWidth || (MOBILE ? 40 : 96);
      c.style.left = ((MOBILE ? (LAND ? LG.cx : SW / 2) : 300) + f.x - cw / 2) + 'px'; c.style.translate = `0 ${-f.y}px`; c.style.transform = `rotate(${-f.a}deg) translateZ(0)`; }
    else { c.style.left = (ox + i * os) + 'px'; c.style.translate = ''; c.style.transform = 'rotate(0deg) translateZ(0)'; }
    const hv = (RP && RP.reveal || D.practice && D.practice.showCpu) && D.view && D.view.p[1].hand[i], id = hv && hv.id != null ? hv.id : null; let a = c.querySelector('.rva');   // replays: Show both hands
    if (id != null) { if (!a) { a = document.createElement('i'); a.className = 'rva'; c.appendChild(a); } a.style.backgroundImage = `url(${artUrl(id)})`; } else if (a) a.remove(); });
  $('#hcOp').textContent = on;
}
$('#hand').addEventListener('mouseover', e => { const c = e.target.closest('.hc'); if (c) { const h = D && D.disp.p[0].hand.find(x => x.u === +c.dataset.u); if (h) inspect(h.id); } });
/* phones: press and hold a hand card (about 250 ms), drag it, and let go on a lit zone to play it (game-design's call, Dec 5, from a
   player's idea I-1246). It uses the card's first play (the menu's top action), lights its zones like a tap does, and letting go anywhere
   else cancels. Tapping works as before. */
if (MOBILE) { let hold = null, drag = null;
  const stop = () => { if (hold) clearTimeout(hold.t); hold = null; };
  const end = () => { if (!drag) return; const g = drag.g; drag = null; g.remove(); document.removeEventListener('touchmove', block, { passive: false }); $('#hand').classList.remove('dragging'); };
  const block = e => { if (!drag) return; e.preventDefault(); const t = e.touches[0], p = toStage({ clientX: t.clientX, clientY: t.clientY }); drag.g.style.left = p.x + 'px'; drag.g.style.top = p.y + 'px'; drag.x = t.clientX; drag.y = t.clientY; };
  $('#hand').addEventListener('touchstart', e => { const c = e.target.closest('.hc'); stop(); if (!c || !D || !D.prompt || D.prompt.type !== 'idle' || D.tp !== 0 || RP || D.zoneMode || e.touches.length > 1) return;
    const u = +c.dataset.u, os = (D.byU && D.byU.get(u)) || [], o = os.find(x => ['ns', 'set', 'act', 'setst'].includes(x.kind) && !(x.kind === 'ns' && /^Tribute/.test(x.label || '')));
    if (!o || o !== os[0]) return; const z = zoneFor(o); if (!z) return; const free = D.view.p[0][z].map((x, i) => x ? -1 : i).filter(i => i >= 0); if (free.length < 2) return;
    const t0 = e.touches[0]; hold = { x: t0.clientX, y: t0.clientY, t: setTimeout(() => { hold = null; if (!D || D.zoneMode || SET.zonePick === false) return;
      closeMenu(); choose({ ...o, ok2: true }); if (!D.zoneMode) return;   // lights the zones, as after a tap
      const g = document.createElement('div'); g.className = 'tdrag'; g.style.backgroundImage = `url(${artUrl(idAnyU(u))})`; const p = toStage({ clientX: t0.clientX, clientY: t0.clientY }); g.style.left = p.x + 'px'; g.style.top = p.y + 'px'; stage.appendChild(g);
      drag = { g, x: t0.clientX, y: t0.clientY }; $('#hand').classList.add('dragging'); $('#prompt').innerHTML = `Drop <b>${esc(nameOfU(u))}</b> on a lit zone`; document.addEventListener('touchmove', block, { passive: false }); S.play('hover', { gain: SOFT / 2, rate: .75 }); if (navigator.vibrate) navigator.vibrate(15); }, 250) }; }, { passive: true });
  $('#hand').addEventListener('touchmove', e => { if (hold && Math.hypot(e.touches[0].clientX - hold.x, e.touches[0].clientY - hold.y) > 10) stop(); }, { passive: true });
  document.addEventListener('touchend', e => { stop(); if (!drag) return; const { x, y } = drag; end(); e.preventDefault(); const h = table && table.pickAt ? table.pickAt({ clientX: x, clientY: y }) : null, zm = D && D.zoneMode;
    let zn = h && h.zone; if (!zn && h && h.u == null) zn = null;
    if (zm && zn && zn.side === 1 && zn.zone === zm.z && D.view.p[0][zm.z][zn.i] == null) { const go = () => placeInZone(zn); if (SET.confirmPlay) ask(`${zm.o.label || 'Play'}: ${nameOfU(zm.o.u)}?`, zm.o.label || 'Play').then(ok => ok ? go() : cancelZone()); else go(); }
    else cancelZone(); }, { passive: false });
  document.addEventListener('touchcancel', () => { stop(); if (drag) { end(); cancelZone(); } }); }
$('#hand').addEventListener('click', e => { const c = e.target.closest('.hc'); if (c && D) { if (!MOBILE) { const h = D.disp.p[0].hand.find(x => x.u === +c.dataset.u); if (h) pinInspect(h.id); } cardClick(+c.dataset.u, c); } });
$('#hand').addEventListener('mouseout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('#hand .hc')) unhover(); });
let hovT = null, hovOut = null, hovU = null, quietMenu = false;
const hoverOk = () => !TOUCH && !MOBILE && SET.hoverAct !== false && D && D.prompt && D.prompt.type === 'idle' && !D.atkMode && !D.zoneMode && !D.busy && cur === 'duel' && !tutLocked();
function hoverAct(u, el, at) {
  if (!hoverOk()) return; clearTimeout(hovOut); if (hovU === u) return; hovU = u; clearTimeout(hovT);
  if (D.menu && !D.menu.hover) return;   // a menu opened by a click stays until you click elsewhere
  const os = D.byU && D.byU.get(u); if (!os || !os.length) { if (D.menu && D.menu.hover) hovOut = setTimeout(hoverClose, 250); return; }
  hovT = setTimeout(() => { if (!hoverOk() || hovU !== u || (D.menu && !D.menu.hover) || (D.menu && D.menu.u === u)) return;
    quietMenu = true; try { openMenu(u, os, el && el.isConnected ? el : null, el ? null : at || table.cardScreen(u, -1)); } finally { quietMenu = false; }
    if (D.menu) { D.menu.hover = true; const m = $('#amenu'); if (m) { m.addEventListener('mouseenter', () => clearTimeout(hovOut)); m.addEventListener('mouseleave', hoverLeave); } } }, 150);
}
function hoverLeave() { hovU = null; clearTimeout(hovT); if (!D || !D.menu || !D.menu.hover) return; clearTimeout(hovOut); hovOut = setTimeout(hoverClose, 250); }
function hoverClose() { const m = $('#amenu'); if (D && D.menu && D.menu.hover && !(m && m.matches(':hover')) && hovU !== D.menu.u) closeMenu(); }
$('#hand').addEventListener('mouseover', e => { const c = e.target.closest('.hc'); if (c) hoverAct(+c.dataset.u, c); });
$('#hand').addEventListener('mouseout', e => { const c = e.target.closest('.hc'); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) hoverLeave(); });
function setLP(p, v, instant) {
  const el = p === 0 ? $('#lpMeN') : $('#lpOpN'); const from = D ? D.lp[p] : v; if (D) D.lp[p] = v; if (D && !D.preview && cur === 'duel' && !D.over) musicFor();
  if (D && D.xpt && p === 0 && !RP) { if (v < from) D.xpt.lost += from - v; D.xpt.min = Math.min(D.xpt.min, v); }
  const bar = p === 0 ? $('#barMe') : $('#barOp'); const seg = (D && D.lp0 || 8000) / 8; bar.innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${v > i * seg ? 'f' : ''}"></i>`).join('');   // 8 bars of the starting LP (4000 duels: 500 each)
  if (instant || from === v) { el.textContent = v; return; }
  el.classList.add(v < from ? 'hit' : 'heal'); if (v > from) { S.play('heal'); popNum(p, '+' + (v - from), true); }
  const t0 = performance.now(), dur = 650 * SPEED[SET.speed] + 50;
  const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); el.textContent = Math.round(from + (v - from) * k); if (k < 1) requestAnimationFrame(step); else { el.textContent = v; setTimeout(() => el.classList.remove('hit', 'heal'), 300); } };
  requestAnimationFrame(step); if (v < from && V192) { S.play('lpdrain', { gap: 200 }); if (D && !D.preview) lpDrop(p, from - v); }   // 1.92 (off on live until it ships)
}
/* the Life Point loss in the middle of the screen (Zack, 2026-12-07: "a minus life point animation in the middle of the screen and a sound effect to all duels"):
   "-1500" big over the board with whose Life Points under it, in, a beat, then it slides toward that player's Life Points and fades. Every loss: battle, effects, costs */
function lpDrop(p, n) { const L = document.getElementById('layer'); if (!L) return; for (const o of L.querySelectorAll('.lpdrop')) o.remove();
  const d = document.createElement('div'); d.className = 'lpdrop ' + (p === 0 ? 'me' : 'op'); const who = p === 0 ? 'Your Life Points' : (D && D.tut ? "Kaiba's Life Points" : "Computer's Life Points");
  d.innerHTML = `<b>-${n}</b><span>${who}</span>`; if (D && D.lpSub) { d.insertAdjacentHTML('beforeend', `<i>${esc(D.lpSub)}</i>`); D.lpSub = null; }
  L.appendChild(d); setTimeout(() => d.remove(), 1700 * Math.max(.6, SPEED[SET.speed] || 1)); }
/* the damage and heal number (Zack OK'd 2026-12-03, duel look update; play/mockups/duel-2b/BUILD_SPEC.md 4): "-500" with a small "Battle damage"
   line, right-aligned just under the computer's Life Points or just above yours, so it never covers the board or a hand */
function popNum(p, txt, heal, sub) { for (const o of document.querySelectorAll('#layer .pop')) o.remove(); const d = document.createElement('div'); d.className = 'pop lr' + (heal ? ' heal' : '') + (p === 0 ? ' me' : ' op');
  d.innerHTML = `<b>${esc(txt)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; const pl = document.querySelector(p === 0 ? '#lpMe' : '#lpOp'), sr = stage.getBoundingClientRect(), k = sr.width / (MOBILE ? 390 : 1920);
  if (pl) { const r = pl.getBoundingClientRect();
    if (p === 0) { d.style.bottom = ((sr.bottom - r.top) / k + 8) + 'px'; if (MOBILE) d.style.right = Math.max(12, (sr.right - r.right) / k) + 'px'; else d.style.left = ((r.left - sr.left) / k) + 'px'; }
    else { d.style.top = ((r.bottom - sr.top) / k + 8) + 'px'; d.style.right = Math.max(12, (sr.right - r.right) / k) + 'px'; } }
  document.getElementById('layer').appendChild(d); setTimeout(() => d.remove(), 1300); }
const PH = { draw: 'Draw', standby: 'Standby', main1: 'Main 1', battle: 'Battle', main2: 'Main 2', end: 'End', start: 'Draw' };
// duel bar layout mock-ups (Zack, 2026-12-01: "make me a few mockups of what that button layout can look like"): ?bar=a|b|c on phones;
// in B the Phase key also carries the turn number
{ const v = (new URLSearchParams(location.search).get('dkart') || 'a').toLowerCase();   // A, the snug square, is the pick (Zack, 2026-12-01)
  if (['a', 'b', 'c'].includes(v)) stage.dataset.dkart = v; }   // deck row art mock-ups (2026-12-01)
const BAR = (new URLSearchParams(location.search).get('bar') || 'b').toLowerCase(); if (['a', 'b', 'c'].includes(BAR)) stage.dataset.bar = BAR;   // B is the pick (Zack, 2026-12-01: "B is much better")
const barTurn = () => { if (BAR === 'b' && D) { const e = $('#dial .s'); if (e) e.textContent = D.step === 'damage' ? 'Damage Step' : D.step === 'battle' ? 'Battle Step' : 'Turn ' + Math.max(1, D.turn || 1); } };   // the Battle Phase step shows in place of the turn
new MutationObserver(barTurn).observe($('#turnNo'), { childList: true, characterData: true, subtree: true });
/* the Battle Phase step on the phase key (a player's ask, 2026-12-03: "a pop up telling us which step of the phase we are in, including the
   damage step"): under "Battle" the key reads Battle Step or Damage Step instead of the turn, and glows while in the Damage Step, when only
   Counter Traps and some effects can be used */
function stepShow(st) { if (!D) return; if (D.step === st) return; D.step = st; const s = $('#dial .s'); $('#dial').classList.toggle('dmgstep', st === 'damage');
  barTurn(); }
/* the phase track (a player's ask, 2026-12-03: "have the phases listed out, like in this middle bar, and you can click through each next
   phase as you go through"): the six phases in the tape window, Draw, Standby and Main 1 left of the dial, Battle, Main 2 and End right of
   it; the current one is lit in the turn player's color, and on your turn the phases you can move to are keys (same as B and E) */
const TRACK = [['draw', 'Draw', 'DP'], ['standby', 'Standby', 'SP'], ['main1', 'Main 1', 'M1'], ['battle', 'Battle', 'BP'], ['main2', 'Main 2', 'M2'], ['end', 'End', 'EP']];   // phones show the short names players use; the Phase key below says it in full
const TRACK_KEY = { battle: 'bp', main2: 'endbp', end: 'end' };
/* Next phase (players' asks, Dec 5: Discord #suggestions "a next phase key" and in-game I-1231 "one button to move between phases"): one key
   (the right arrow by default, Settings > Duel keys) and one button under the phase dial move to the next phase on your turn: Main 1 to Battle
   (or End when there is no Battle Phase), Battle to Main 2, Main 2 to End. The dial's own menu still offers every phase you can go to */
const NEXT_NAME = { bp: 'Battle', endbp: 'Main 2', end: 'End turn' };
function nextPhaseKey() { const pr = D && D.prompt; if (!pr || pr.type !== 'idle' || D.tp !== 0 || D.over || RP) return null; const has = k => pr.opts.some(o => o.key === k);
  if (D.phase === 'battle') return has('endbp') ? 'endbp' : has('end') ? 'end' : null;
  if (D.phase === 'main1' && has('bp')) return 'bp'; return has('end') ? 'end' : has('endbp') ? 'endbp' : null; }
function nextBtn() { const d = MOBILE && !LAND ? $('#s-duel .tools') : $('#dial'); if (!d) return; let b = $('#phNext');   // phones: in the key row beside Hint
  if (!b) { b = document.createElement('button'); b.id = 'phNext'; b.className = 'gb sm phnext';
    b.onclick = e => { e.stopPropagation(); const k = nextPhaseKey(); if (k) send([k]); else S.play('error'); }; } if (b.parentNode !== d) d.appendChild(b);
  const k = nextPhaseKey(); b.hidden = !k; if (k) { const kc = !MOBILE && !TOUCH ? `<span class="key">${esc(keyTag('next'))}</span>` : ''; b.innerHTML = `${NEXT_NAME[k]}<svg><use href="#i-tr"/></svg>${kc}<span class="shine"></span>`; b.title = `Next phase: ${NEXT_NAME[k]}${kc ? ` (${keyTag('next')})` : ''}`; } }
function phaseTrack() {
  nextBtn();
  if (!D || !table) return; let t = $('#phTrack');
  if (!t) { t = document.createElement('div'); t.id = 'phTrack'; t.innerHTML = '<div class="pht l"></div><div class="pht r"></div>'; $('#gl').after(t);
    t.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || !D || !D.prompt || tutLocked()) return; e.stopPropagation(); if (D.prompt.opts.some(o => o.key === b.dataset.k)) send([b.dataset.k]); }; }
  const pr = D.prompt, ph = shownPhase(), at = TRACK.findIndex(x => x[0] === ph);
  if ($('#phaseTxt')) $('#phaseTxt').textContent = PH[ph] || ph;
  const can = k => pr && pr.type === 'idle' && D.tp === 0 && pr.opts.some(o => o.key === k);
  // every phase change pulses the phase it arrives in once, on either turn, so each move shows on the bar (your own moves open no window for you to blink on; a player's Discord report, 2026-12-06)
  const arr = D.phAt ? Date.now() - D.phAt : 1e9;
  // in Battle, End turn ends the turn straight from the Battle Phase
  const html = list => list.map(([k, n0, sh], i0) => { const n = MOBILE ? sh : n0; const i = TRACK.findIndex(x => x[0] === k), key = TRACK_KEY[k], go = key && i > at && can(key) ? key : null;
    const ka = { battle: 'bp', main2: 'mp2', end: 'end' }[k], kc = ka && !MOBILE && !TOUCH ? `<kbd class="phk">${esc(keyTag(ka))}</kbd>` : '';   // the phase's own key beside its name (card keys, option A); dimmed when you can't go there
    return `${i0 ? '<i class="phd"></i>' : ''}${go ? `<button class="phs go" data-k="${go}" title="Go to ${n0}${ka ? ` (${keyTag(ka)})` : ''}">${n}${kc}</button>` : `<span class="phs${i === at ? ' on' : i < at ? ' past' : ''}${i === at && arr < 900 ? ' arrive" style="animation-delay:-' + arr + 'ms' : ''}">${n}${kc}</span>`}`; }).join('');
  t.querySelector('.l').innerHTML = html(TRACK.slice(0, 3)); t.querySelector('.r').innerHTML = html(TRACK.slice(3));
  t.classList.toggle('op', D.tp !== 0); const mv = D.prompt && D.prompt.type === 'respond' && /moving from its (Draw Phase|Standby Phase|Main Phase 1|Battle Phase|Main Phase 2|End Phase) to /.exec(D.prompt.text || '');
  // the phase being left blinks: your last chance before the next one; also when the window opens while still in it (the computer's Standby Phase, end of its Main Phase; a player's Discord report, 2026-12-06)
  t.classList.toggle('leaving', ph !== (D.phase === 'start' ? 'draw' : D.phase) || !!mv && PHKEY[mv[1]] === ph);
  placeTrack();
}
/* ---------- card keys (option A): pick hand cards and zones with the keyboard; computers only ---------- */
const CARDKEYS = () => !TOUCH && !MOBILE;
// the keys show on the opponent's zones only while you pick there: attack targets, a target pick on their side, a summon onto their field
function keyOpp() { if (!D || !D.view) return false; if (D.atkMode) return true; const pr = D.prompt; if (!pr) return false;
  if (D.zoneMode && D.zoneMode.spots) return D.zoneMode.spots.every(o => o.spot.side !== 0);
  if (pr.type !== 'pick') return false; const on = s => [...D.view.p[s].m, ...D.view.p[s].st].filter(Boolean).map(c => c.u), mine = new Set(on(0)), theirs = new Set(on(1));
  const us = pr.opts.map(o => o.u).filter(u => u != null); return us.some(u => theirs.has(u)) && !us.some(u => mine.has(u)); }
// k: 0-4 counted left to right as you see the board; the opponent's zones are mirrored
const keyZone = (opp, z, k) => ({ s: opp ? 1 : 0, side: opp ? -1 : 1, z, i: opp ? 4 - k : k });
function cardKey(e) {
  if (!CARDKEYS() || !D || !D.view || !D.prompt || cur !== 'duel' || D.over) return false;
  const a = KEYCARDS.find(([x]) => keyIs(e, x)); if (!a) return false;
  if ($('#layer .dlg') || $('#kpick')) return false;   // a list or window is open: its own keys work there
  e.preventDefault(); const id = a[0], n = +id.slice(1);
  if (id[0] === 'h') { const h = D.disp.p[0].hand[n - 1]; if (!h) return true; const el = document.querySelector(`#hand .hc[data-u="${h.u}"]`); pinInspect(h.id); cardClick(h.u, el); return true; }
  const zn = keyZone(keyOpp(), id[0] === 'm' ? 'm' : 'st', n - 1), c = D.view.p[zn.s][zn.z][zn.i];
  table.onClick(c ? { u: c.u } : { zone: { side: zn.side, zone: zn.z, i: zn.i } }); return true;
}
// the key labels: on hand cards (top-left corner, the fan covers their right side) and on the zones (bottom-right corner), web only.
// Settings > Duel keys > Show the keys: Always, While holding Shift, Off
function keyLabels() {
  const st = stage; st.classList.toggle('kcaps-off', !CARDKEYS() || HKOFF() || (SET.keyCaps || 'off') === 'off'); st.classList.toggle('hk-off', HKOFF()); st.classList.toggle('kcaps-shift', SET.keyCaps === 'shift');
  const fk = keyTag('full'); for (const k of document.querySelectorAll('#fsTop kbd, #fsCorner kbd, #fsBtn .key')) k.textContent = fk;   // Full screen's key can move now
  const ts = $('#tSort'); if (ts) ts.title = `Sort your hand (${keyTag('sort')})`;
  if (!D || !D.disp || !table || !CARDKEYS() || cur !== 'duel') { const z = $('#zKeys'); if (z) z.innerHTML = ''; return; }
  for (const [i, h] of D.disp.p[0].hand.entries()) { const el = document.querySelector(`#hand .hc[data-u="${h.u}"]`); if (!el) continue; let b = el.querySelector('.hkey');
    const k = i < 9 ? KEYOF('h' + (i + 1)) : null; if (k == null) { if (b) b.remove(); continue; } if (!b) { b = document.createElement('b'); b.className = 'hkey'; el.appendChild(b); } b.textContent = keyLab(k); }
  let w = $('#zKeys'); if (!w) { w = document.createElement('div'); w.id = 'zKeys'; $('#gl').after(w); }
  const opp = keyOpp(), V = table.camera.position.constructor, out = [];
  for (const z of ['m', 'st']) for (let k = 0; k < 5; k++) { const zn = keyZone(opp, z, k), key = KEYOF((z === 'm' ? 'm' : 's') + (k + 1)); if (key == null) continue;
    const c = table.slot(zn.side, z, zn.i), hx = table.CW / 2, hz = table.CH / 2;
    const ps = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].map(([dx, dz]) => table.project(new V(c.x + dx, 0, c.z + dz)));
    const x = Math.max(...ps.map(p => p.x)), y = Math.max(...ps.map(p => p.y));
    out.push(`<kbd class="zkey${opp ? ' op' : ''}" style="left:${(x - 6).toFixed(0)}px;top:${(y - 6).toFixed(0)}px">${esc(keyLab(key))}</kbd>`); }
  w.innerHTML = out.join('');
}
addEventListener('keydown', e => { if (e.key === 'Shift') stage.classList.add('shifton'); });
addEventListener('keyup', e => { if (e.key === 'Shift') stage.classList.remove('shifton'); });
addEventListener('blur', () => stage.classList.remove('shifton'));
function placeTrack() {
  const t = $('#phTrack'); if (!t || !table) return; const V = table.camera.position.constructor, X = x => table.project(new V(x, 0, 0));
  const inner = MATCH && MATCH !== 'new' && D && D.match ? 0.8 : MOBILE ? 0.5 : 0.42, o = MOBILE ? 1.84 : 2.02, y = X(0).y;   // phones: clear of the pile labels at the reel   // between the dial (and the match score beside it) and the reels; 0.8 in a match so the current phase never touches the score (a player's Discord report, 2026-12-07: M1 sat on it)
  const [a, b, c, d] = [X(-o), X(-inner), X(inner), X(o)].map(p => p.x);
  Object.assign(t.querySelector('.l').style, { left: a.toFixed(0) + 'px', width: (b - a).toFixed(0) + 'px', top: y.toFixed(0) + 'px' });
  Object.assign(t.querySelector('.r').style, { left: c.toFixed(0) + 'px', width: (d - c).toFixed(0) + 'px', top: y.toFixed(0) + 'px' });
  // small boards (the smallest iPhones): the keys shrink to fit between the reel and the dial instead of running over them (Zack, 2026-12-03)
  keyLabels();
  if (MOBILE) for (const h of t.querySelectorAll('.pht')) { h.style.fontSize = ''; h.style.setProperty('--trk-fs', ''); const need = [...h.children].reduce((w, k) => w + k.offsetWidth + 1, 6), over = need / Math.max(1, h.clientWidth);
    if (over > 1) h.style.setProperty('--trk-fs', Math.max(7, Math.floor(11 / over * 10) / 10) + 'px'); }
}
window.addEventListener('resize', () => setTimeout(placeTrack, 120));
/* the opponent's "is moving from its Main Phase 1 to Battle Phase" window comes before the new phase is played, so the bar and the
   phase label still show the phase being left until it closes (a player's Discord report, 2026-12-05: it already said Battle) */
const PHKEY = { 'Draw Phase': 'draw', 'Standby Phase': 'standby', 'Main Phase 1': 'main1', 'Battle Phase': 'battle', 'Main Phase 2': 'main2', 'End Phase': 'end' };
/* the new phase's events play before its "moving from" window opens (YGOPro opens it at the start of the new phase), so while a batch
   plays the bar reads the window it ends on (D.upPr) and stays, blinking, on the phase being left; it never shows the next phase
   first and steps back (Daniel, Instagram Dec 6: v732 stopped the back-and-forth but lost the blink and showed the next phase early) */
function shownPhase() { const pr = D && (D.prompt || D.upPr), m = pr && pr.type === 'respond' && /moving from its (Draw Phase|Standby Phase|Main Phase 1|Battle Phase|Main Phase 2|End Phase) to /.exec(pr.text || '');
  const cur = D.phase === 'start' ? 'draw' : D.phase, ix = k => TRACK.findIndex(x => x[0] === k);
  const ph = m && ix(PHKEY[m[1]]) <= ix(cur) ? PHKEY[m[1]] : cur;   // the earlier of the two: a batch's early events (Draw) still show their own phase
  /* never backward within a turn (Daniel's video, Dec 5): the bar had already shown Main 1 when the "moving from its Standby Phase"
     window opened, so showing the phase being left stepped it back to Standby and then on to Main 1 again */
  const i = TRACK.findIndex(x => x[0] === ph), key = D.turn + ':' + D.tp;
  if (i < 0) return ph; if (D.barHi && D.barHi.key === key && i < D.barHi.i) return TRACK[D.barHi.i][0];
  D.barHi = { key, i }; return ph; }
function setPhase(ph) { if (D) { D.phAt = Date.now(); if (D.mute && D.mute.at !== muteAt()) { D.mute = null; muteChip(); } } barTurn(); $('#phaseTxt').textContent = PH[ph] || ph; phaseTrack(); $('#dial').classList.toggle('op', D.tp !== 0); if (ph !== 'start') S.play('phase', { gap: 300 }); }
/* phase, chain and result banners: a straight Rewind plate with the stripes on top (Zack, 2026-12-03: "banner A"; duel look update),
   a Space Mono kick line over the title; no skew */
async function banner(txt, sub, op) {
  const b = document.createElement('div'); b.className = 'banner banner2' + (op ? ' op' : ''); b.innerHTML = `<div class="b2"><i class="b2s"></i>${sub ? `<div class="b2k">${esc(sub)}</div>` : ''}<div class="b2t">${esc(txt)}</div></div>`;
  $('#layer').appendChild(b); const ms = 1300 * Math.max(0.35, SPEED[SET.speed]); b.style.animationDuration = ms + 'ms';
  await sleep(ms * 0.62); setTimeout(() => b.remove(), ms * 0.4);
}
async function turnBanner() { S.play('turn'); $('#dial').classList.toggle('op', D.tp !== 0); if (await FX.turn(D.tp === 0, D.turn)) return; await banner(D.tp === 0 ? 'Your Turn' : "Computer's Turn", `Turn ${D.turn}`, D.tp !== 0); }
function renderChain() {
  const el = $('#chainp'); $('#s-duel').classList.toggle('chaining', !!D.chain.length); if (!D.chain.length) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="ph">Chain · resolves top down</div>` + [...D.chain].reverse().map(L => `<div class="link ${L.p === 0 ? '' : 'op'} ${L.res ? 'res' : ''}" data-id="${L.id}"><div class="no disp">${L.link}</div><div class="card" style="background-image:url(${artUrl(L.id)})"></div><div><div class="t">${esc(L.name)}</div><div class="s">${L.p === 0 ? 'You' : 'Computer'}${L.res ? ' · resolving' : ''}</div><div class="s2">Activated${(L.targets || []).length ? ' · targets ' + esc(L.targets.map(tName).join(', ')) : ''}</div></div></div>`).join('');
}
/* ---------- what the computer did, and arrows (a player's asks, Zack approved 2026-12-02; game-design's build spec,
   the build spec in mockups/) ---------- */
const idOnTable = u => { const c = table && table.cards.get(u); return c && c.id != null ? c.id : (findU(u) || {}).id; };
// the last thing each side did that a response window can be about: only the computer's is shown, so your own play clears it
function setAct(p, a) { D.act = p === 1 ? { ...a, p } : null; }
// a card named the way its owner's opponent may see it: "your Sangan", "its Set card"; a face-down card is never named (Dec 1 rule)
// the respond line names the computer's effect and its targets ("Unifrog's effect targets your Set card. Respond?"), from the chain the
// player sees, never an older line about its attack (players' asks, Discord Dec 4)
/* phones: the phase prompt names two phases now (Zack, 2026-12-04), so on the narrow bar "Main Phase 2" reads "Main 2" and no phase
   name breaks across lines ("Main Phase / 2" did at 375 px) */
function phoneAsk(s) { if (!$('#stage').classList.contains('m')) return s; return s.replace(/Main Phase (\d)/g, 'Main\u00a0$1').replace(/\b(Draw|Standby|Battle|End) Phase\b/g, '$1\u00a0Phase'); }
function cpuAsk(pr) {
  const top = D.chain && D.chain.length ? D.chain[D.chain.length - 1] : null, txt = pr.text || '';
  if (!top || top.p !== 1 || top.res || !(/was activated/.test(txt) || /is attacking/.test(txt) || /^Activate a card/.test(txt))) return txt;
  const r = rec(D.fmt, top.id); if (!r) return txt; const what = ['spell', 'trap'].includes(r.k) ? r.n : `${r.n}'s effect`;
  const t = (top.targets || []).map(tName);
  return `The computer activated ${what}${t.length ? `, targeting ${t.length > 2 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t.join(' and ')}` : ''}. Respond?`;
}
function tName(u) {
  const own = D.view ? D.view.p.findIndex(P => [...P.m, ...P.st, P.fz].some(c => c && c.u === u)) : -1, c = findU(u), tc = table && table.cards.get(u);
  const who = own === 1 ? 'its' : 'your', mon = D.view && own >= 0 && D.view.p[own].m.some(x => x && x.u === u);
  // a target in a Graveyard or banished (Debris Dragon, Monster Reborn): name it there, not "your Set card" (a player's Discord report, 2026-12-07)
  if (!c && D.view) for (let i = 0; i < D.view.p.length; i++) { const P = D.view.p[i];
    for (const [k, w] of [['gy', 'Graveyard'], ['ban', 'banished']]) { const g = (P[k] || []).find(x => x && x.u === u), gr = g && g.id != null && rec(D.fmt, g.id);
      if (gr) return `${gr.n} (${i === 1 ? 'its' : 'your'} ${w === 'banished' ? 'banished card' : w})`; } }
  const down = (c && (c.pos === 'set' || c.id == null)) || (tc && !tc.up), r = !down && rec(D.fmt, (c && c.id) != null ? c.id : tc && tc.id);
  return down || !r ? `${who} Set ${mon ? 'monster' : 'card'}` : `${who} ${r.n}`;
}
const SUMMONED = { normal: 'Normal Summoned', special: 'Special Summoned', flip: 'Flip Summoned', synchro: 'Synchro Summoned', fusion: 'Fusion Summoned', ritual: 'Ritual Summoned' };
// the panel replaces the one-line prompt whenever you can respond to something the computer did (style 1B)
function actPanel(pr) {
  const a = D.act, top = D.chain && D.chain.length ? D.chain[D.chain.length - 1] : null, txt = pr.text || '';
  let L = null, act = null, tgts = [];
  // the computer's link on top of the chain wins over an older line (a player's ask, Dec 4: Unifrog's effect came while the prompt still said it attacked)
  if ((/was activated/.test(txt) || (top && !top.res)) && top && top.p === 1) { L = top; const r = rec(D.fmt, L.id); act = `Activated ${r ? r.n : L.name}${r && !['spell', 'trap'].includes(r.k) ? "'s effect" : ''}`; tgts = (L.targets || []).map(tName); }
  else if (/is attacking/.test(txt) && a && a.k === 'attack') { const r = rec(D.fmt, a.id); L = a; act = `${r ? r.n : 'A monster'} attacks`; tgts = [a.t != null ? tName(a.t) : 'your Life Points'];  }
  else if (/summon/i.test(txt) && a && a.k === 'summon') { const r = rec(D.fmt, a.id); L = a; act = `${SUMMONED[a.how] || 'Summoned'} ${r ? r.n : 'a monster'}`; }
  if (!L || L.id == null) return null;
  const r = rec(D.fmt, L.id); if (!r) return null;
  const el = document.createElement('div'); el.id = 'actp'; el.className = 'actp';
  el.innerHTML = `<div class="art" style="background-image:url(${artUrl(L.id)})"></div><div class="tx"><div class="who">Computer${L.link ? ' · chain link ' + L.link : ''}</div><div class="act">${esc(act)}</div>${tgts.length ? `<div class="tgts">${tgts.map(t => `<span class="tg">${L.k === 'attack' ? 'Attack' : 'Target'}</span><span class="tn">${esc(t)}</span>`).join('')}</div>` : ''}${L.k === 'attack' || L.k === 'summon' ? (r.atk != null ? `<div class="et adl">ATK ${esc(r.atk)} / DEF ${esc(r.def)}</div>` : '') : `<div class="et">${esc(cardText(D.fmt, r))}</div>`}</div>`;
  /* Hide (a player's video, Dec 5: the pop-up covered his Set cards while he decided whether to respond): hides this panel and the response box together */
  el.insertAdjacentHTML('afterbegin', '<button class="aphide" data-aphide aria-label="View the field"><svg><use href="#i-eye"/></svg>View field</button>');
  el.onclick = e => { if (e.target.closest('[data-aphide]')) { e.stopPropagation(); respPeek(true); return; } S.play('click'); if (MOBILE) cardSheet(L.id); else pinInspect(L.id); };
  if (MOBILE && !LAND) { const oh = $('#ohand'), sr = stage.getBoundingClientRect(), b = oh && oh.getBoundingClientRect(); el.style.top = (b && b.height ? Math.round((b.bottom - sr.top) / scale) + 4 : 110) + 'px'; }
  $('#layer').appendChild(el); $('#s-duel').classList.add('acting-p');
  if (MOBILE && !LAND) { const cp = $('#chainp'), b = el.getBoundingClientRect(), sr = stage.getBoundingClientRect(); cp.classList.toggle('under', D.chain.length > 1); cp.style.setProperty('--cpt', Math.round((b.bottom - sr.top) / scale) + 6 + 'px'); }
  return r.n;
}
// arrows: one per target or attack, from the card to its target, the computer's blue and yours orange, drawn above everything
// with the tip ending on top of the target card (Zack, 2026-12-02: "make sure the tip of the arrow is always on top of the card")
function addArrow(from, to, p, kind, link) { if (!D) return; D.arrows = (D.arrows || []).filter(x => !(x.from === from && x.to === to && x.kind === kind)); D.arrows.push({ from, to, p, kind, link, at: performance.now() }); }
function arrowsOff(kind, link, u) { if (!D || !D.arrows) return; D.arrows = D.arrows.filter(x => !((kind == null || x.kind === kind) && (link == null || x.link === link) && (u == null || x.from === u || x.to === u))); drawArrows(); }
function cardBox(u) {
  const c = table && table.cards.get(u); if (!c) return null; const v = c.g.position, q = table.project(v), half = (c.def ? table.CH : table.CW) / 2;
  const ex = table.project(v.clone().setX(v.x + half)), t = table.cardScreen(u, -1), b = table.cardScreen(u, 1);
  return { x: q.x, y: q.y, hw: Math.abs(ex.x - q.x), hh: Math.abs(b.y - t.y) / 2 };
}
function lpBox(p) { const box = p === 0 ? $('#lpMe') : $('#lpOp'), el = box && (box.querySelector('.num') || box); /* the number itself: on phones the Life Points bar is the full width, under the hand */ if (!el) return null; const r = stageBox(el.getBoundingClientRect()); return r.w ? { x: r.x + r.w / 2, y: r.y + r.h / 2, hw: r.w / 2, hh: r.h / 2 } : null; }
let arrowKey = null;   // null forces the next drawArrows to draw: '' is also the key of an empty list, so resetting to '' left old marks on screen (a player's Discord report, 2026-12-04: Debris Dragon's target mark stayed after both monsters became Synchro Material)
/* attack and target marks, option B (Zack, 2026-12-03: "I like B. I like the target brackets, and I like the chevron"; game-design's spec
   play/mockups/arrows2/): a straight trail of notched chevrons marching to the target, corner brackets around it with a solid Attack/Target
   plate, and for a direct attack no trail: the defender's Life Points light up with a "Direct attack" plate. The add/remove logic is unchanged. */
function drawArrows() {
  if (!D || !table) return; let svg = $('#arrows');
  const list = (D.arrows || []).map(a => ({ a, s: cardBox(a.from), t: typeof a.to === 'string' ? null : cardBox(a.to), lp: typeof a.to === 'string' ? +a.to.slice(2) : null })).filter(x => x.s && (x.t || x.lp != null));
  const key = list.map(x => [x.a.from, x.a.to, x.a.kind, Math.round(x.s.x), Math.round(x.s.y), x.t ? Math.round(x.t.x) : 'lp', x.t ? Math.round(x.t.y) : x.lp].join()).join('|');
  if (svg && key === arrowKey && svg._d === D) return; arrowKey = key;
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'arrows'; svg.setAttribute('aria-hidden', 'true'); $('#layer').appendChild(svg); }
  svg._d = D; if (svg.parentNode !== $('#layer') || svg.nextSibling) $('#layer').appendChild(svg);
  for (const x of $$('.lp.dirhit')) x.classList.remove('dirhit', 'dop'); for (const x of $$('.dirtag')) x.remove();
  const sz = MOBILE ? 0.6 : 1, out = [], labelled = new Set(), sr = stage.getBoundingClientRect();
  for (const { a, s, t, lp } of list) {
    const col = a.p === 0 ? '#ff5b1f' : '#5aa8ff', fresh = performance.now() - a.at < 300 ? ' in' : '';
    if (!t) {   // a direct attack: no trail; the defender's Life Points get an outline and a plate, the attacker a soft ring
      const box = lp === 0 ? $('#lpMe') : $('#lpOp'); if (box) { box.classList.add('dirhit'); box.classList.toggle('dop', a.p !== 0); box.style.setProperty('--dc', col);
        const tg = document.createElement('div'); tg.className = 'dirtag'; tg.style.background = col; tg.textContent = 'Direct attack'; $('#layer').appendChild(tg);
        const r = box.getBoundingClientRect(), cx = (r.left + r.width / 2 - sr.left) / scale, top = (r.top - sr.top) / scale, bot = (r.bottom - sr.top) / scale;
        tg.style.left = cx + 'px'; if (lp === 0) { tg.style.top = (top - 10) + 'px'; tg.style.translate = '-50% -100%'; } else { tg.style.top = (bot + 10) + 'px'; tg.style.translate = '-50% 0'; } }
      out.push(`<circle class="ring${fresh}" cx="${s.x}" cy="${s.y}" r="${Math.max(s.hw, s.hh) + (MOBILE ? 6 : 14)}" fill="none" stroke="${col}" stroke-width="${MOBILE ? 2 : 4}" opacity=".55"/>`);
      continue;
    }
    // the trail: from the source's center to the target's edge
    let dx = t.x - s.x, dy = t.y - s.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const edge = Math.min(t.hw / Math.max(Math.abs(dx), 1e-3), t.hh / Math.max(Math.abs(dy), 1e-3)) + 10 * sz, L = Math.max(0, len - edge);
    const step = (MOBILE ? 40 : 100), n = Math.max(4, Math.floor(L / step)), gap = L / n, ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const cl = MOBILE ? 15.6 : 42, cw = MOBILE ? 24 : 64,   /* web scaled 1.6x from the phone base (game-design, 2026-12-03) */ chev = `M${cl / 2},0 L${-cl / 2},${cw / 2} L${-cl / 6},0 L${-cl / 2},${-cw / 2} Z`;
    let marks = ''; for (let i = 1; i <= n; i++) { const d = gap * i - gap / 2; marks += `<path d="${chev}" transform="translate(${d},0)" opacity="${(0.45 + 0.55 * i / n).toFixed(2)}" fill="${col}" stroke="rgba(0,0,0,.6)" stroke-width="1.5" stroke-linejoin="round"/>`; }
    out.push(`<g class="trail${fresh}" transform="translate(${s.x},${s.y}) rotate(${ang})"><g class="march" style="--gap:${gap}px">${marks}</g></g>`);
    // brackets 6 px outside the card, arms about 14 px
    const o = MOBILE ? 4.2 : 9, arm = MOBILE ? 9.8 : 22, x0 = t.x - t.hw - o, x1 = t.x + t.hw + o, y0 = t.y - t.hh - o, y1 = t.y + t.hh + o, bw = MOBILE ? 3 : 5;
    const br = `M${x0},${y0 + arm} L${x0},${y0} L${x0 + arm},${y0} M${x1 - arm},${y0} L${x1},${y0} L${x1},${y0 + arm} M${x1},${y1 - arm} L${x1},${y1} L${x1 - arm},${y1} M${x0 + arm},${y1} L${x0},${y1} L${x0},${y1 - arm}`;
    out.push(`<path class="brk${fresh}" style="transform-origin:${t.x}px ${t.y}px" d="${br}" fill="none" stroke="${col}" stroke-width="${bw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (!labelled.has(a.to)) { labelled.add(a.to);
      const lab = a.kind === 'attack' ? 'Attack' : 'Target', fs = MOBILE ? 12 : 22, lw = lab.length * fs * 0.62 + (MOBILE ? 16 : 30), lh = MOBILE ? fs + 10 : 40;
      let ly = y0 - 10 - lh; const H = sr.height / scale; if (ly < 70 || ly < ((MOBILE ? 60 : 150))) ly = y1 + 10; if (ly + lh > H - 12) ly = y0 - 10 - lh;
      out.push(`<g class="lab${fresh}"><rect x="${t.x - lw / 2}" y="${ly}" width="${lw}" height="${lh}" rx="${MOBILE ? 4 : 7}" fill="${col}"/><text x="${t.x}" y="${ly + lh / 2 + fs * 0.36}" text-anchor="middle" fill="#16110e" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="${fs}">${lab}</text></g>`); }
  }
  svg.innerHTML = out.join('');
}
addEventListener('resize', () => { arrowKey = null; if (D && D.arrows && D.arrows.length) setTimeout(drawArrows, 60); });

// ATK/DEF badges under monsters, counts on piles
const badges = new Map();
function buildStats() {
  const want = new Map(); if (D.view) D.view.p.forEach(P => P.m.forEach(c => { if (c && c.up && c.atk != null) want.set(c.u, c); }));
  for (const [u, el] of badges) if (!want.has(u)) { el.remove(); badges.delete(u); }
  for (const [u, c] of want) {
    let el = badges.get(u); if (!el) { el = document.createElement('div'); el.className = 'st'; $('#ov').appendChild(el); badges.set(u, el); }
    const r = rec(D.fmt, c.id), batk = r && +r.atk, bdef = r && +r.def;
    // short phones (375x553, Zack 2026-12-03: "go with b"): one number, ATK in Attack Position, DEF in Defense Position; larger screens keep both
    const one = MOBILE && stage.classList.contains('mline'), dpos = c.pos === 'def';
    // effects negated right now (Skill Drain, Fiendish Chain, a Vayu Synchro...; the engine's flag, game-engine Dec 4): a crossed-out bolt on the plate
    el.innerHTML = (c.nameAs ? `<em class="as">as ${esc(c.nameAs)}</em>` : '') + (c.negated ? `<span class="ngm" title="Effects negated${c.negBy ? ' by ' + esc(c.negBy) : ''}"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5"/><path d="M4.7 15.3 15.3 4.7"/></svg></span>` : '') + (one ? (dpos ? `<span class="dv">${c.def}</span>` : `<b>${c.atk}</b>`) : `<b>${c.atk}</b><i>/</i>${c.def}`); el.classList.toggle('one', one); el.classList.toggle('up', batk != null && c.atk > batk); el.classList.toggle('down', batk != null && c.atk < batk);
  }
}
// counters ("Spell 2") and turns left ("2 turns left") as small tags on face-up cards, monsters and Spells/Traps alike
const tagEls = new Map();
const cardTags = c => [...(c.ctrs || []).map(x => `${x.n} ${x.k}`), ...(c.turns != null ? [`${c.turns} turn${c.turns === 1 ? '' : 's'} left`] : [])];
function buildTags() {
  /* a Spell/Trap's tags sit in the middle of the card: on its top edge they covered the ATK of the monster above it in the same
     column (a player's report R-1255, 2026-12-05: Ancient Gear Castle). Monsters keep theirs on the top edge */
  const want = new Map(), stU = new Set(); if (D.view) D.view.p.forEach(P => [...P.m, ...P.st, P.fz].forEach(c => { if (c && c.up && cardTags(c).length) { want.set(c.u, c); if (!P.m.includes(c)) stU.add(c.u); } }));
  for (const [u, el] of tagEls) if (!want.has(u)) { el.remove(); tagEls.delete(u); }
  for (const [u, c] of want) { let el = tagEls.get(u); if (!el) { el = document.createElement('div'); el.className = 'ctag'; $('#ov').appendChild(el); tagEls.set(u, el); }
    el.classList.toggle('mid', stU.has(u)); el.innerHTML = cardTags(c).map(t => `<b>${esc(t)}</b>`).join(''); }
}
/* "Targeted" tags (game-design hand-off, Zack's Start building, Dec 6): during a pick on the field, a card an earlier chain link already
   targets gets a small orange "Targeted" tag on its top edge, with the chain link when the chain has more than one link with targets
   ("Targeted · CL1"). Only information: the card can still be picked if it is legal */
const tgtEls = new Map();
function targetTags(on) {
  const want = new Map();
  if (on && D.chain) { const links = D.chain.filter(x => !x.res && (x.targets || []).length); const many = links.length > 1;
    for (const L of links) for (const u of L.targets) if (table.has(u)) { const w = want.get(u) || []; w.push(L.link); want.set(u, w); }
    for (const [u, ls] of want) want.set(u, many || ls.length > 1 ? 'Targeted · ' + ls.sort((x, y) => x - y).map(l => 'CL' + l).join(', ') : 'Targeted'); }
  for (const [u, el] of tgtEls) if (!want.has(u)) { el.remove(); tgtEls.delete(u); }
  for (const [u, t] of want) { let el = tgtEls.get(u); if (!el) { el = document.createElement('div'); el.className = 'tgtag'; $('#ov').appendChild(el); tgtEls.set(u, el); }
    el.innerHTML = `<b><svg><use href="#i-target"/></svg>${esc(t)}</b>`; el.classList.toggle('hasc', tagEls.has(u)); }
  placeTargetTags();
}
function placeTargetTags() { if (!tgtEls.size) return; const midY = MOBILE ? table.project(new (table.camera.position.constructor)(0, 0, 0)).y : 0;
  // phones: an opponent's card shows its ATK on its top edge, so its tag goes on the bottom edge instead
  for (const [u, el] of tgtEls) { let p = table.cardScreen(u, -1); const low = !!(MOBILE && p && p.y < midY); if (low) p = table.cardScreen(u, 1); el.classList.toggle('low', low); if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.display = ''; } else el.style.display = 'none'; } }
let pileEls = {};
/* cards that make a player skip Draw Phases, and how many (game-design QoL, Dec 4: Reckless Greed draws 2, then its player skips their
   next 2 Draw Phases). When one resolves, that player's Deck gets a "Skip N Draws" badge that counts down as each of their turns
   starts (its Draw Phase is skipped). Another skip-draw card joins this list */
const SKIP_DP = { 37576645: 2 };
let skipEls = [];
function skipBadges() {
  for (const pi of [0, 1]) {
    const n = (D && D.skip && D.skip[pi]) || 0, s = pi === 0 ? 1 : -1; let el = skipEls[pi];
    if (!el) { el = skipEls[pi] = document.createElement('div'); el.className = 'skipdp';
      el.onclick = e => { e.stopPropagation(); S.play('click'); toast(el.title); }; }
    if (!el.isConnected) $('#ov').appendChild(el);
    el.hidden = !n; if (!n) continue;
    el.innerHTML = MOBILE ? `<i>Skip</i>${n}` : `<i>Skip</i>${n} Draw${n > 1 ? 's' : ''}`;   // phones: the Deck sits at the screen edge, so the badge is short
    el.title = `Reckless Greed: ${pi === 0 ? 'you skip your' : 'the computer skips its'} next ${n > 1 ? n + ' Draw Phases' : 'Draw Phase'}.`;
    // on the Deck card's outer edge (the one away from the middle line), so it never sits on the Deck count tag
    const top = table.pileTop(s, 'deck'), c = top.clone(); c.z += s * table.CH * 0.36; const q = table.project(c);
    el.style.left = q.x + 'px'; el.style.top = q.y + 'px'; el.classList.toggle('op', s < 0);
    // kept 6 px inside the screen
    const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), W = sr.width / scale, l = (r.left - sr.left) / scale, rt = (r.right - sr.left) / scale;
    if (l < 6) el.style.left = (q.x + 6 - l) + 'px'; else if (rt > W - 6) el.style.left = (q.x - (rt - (W - 6))) + 'px';
  }
}
function pileCounts() {
  // the duel board can be gone by the time a late update arrives (after a win, on the results screen): nothing to count then (R-1200, 2026-12-04)
  if (!D || !D.piles || !$('#ov')) return;
  skipBadges();
  for (const [pi, s] of [[0, 1], [1, -1]]) { const pl = D.piles[s + ':ban'], n = pl ? pl.n : 0, b = $(pi === 0 ? '#banMe' : '#banOp'); if (b) { b.hidden = !n; b.querySelector('b').textContent = n; } }
  for (const s of [1, -1]) for (const k of ['deck', 'extra', 'gy', 'ban']) {
    const key = s + ':' + k, pl = D.piles[key]; let el = pileEls[key];
    if (!el) { el = document.createElement('div'); el.className = 'ct'; $('#ov').appendChild(el); pileEls[key] = el; }
    if (!el.isConnected) $('#ov').appendChild(el);
    const n = pl ? pl.n : 0, lab = { deck: 'Deck', gy: 'GY', ban: 'Ban', extra: D.fmt === 'goat' ? 'Fusion' : 'Extra' }[k];
    el.innerHTML = `<i>${lab}</i>${n}`; el.classList.toggle('zero', !n); el.classList.toggle('lbl', !(MOBILE && k === 'ban'));
    // phones: the banished pile's column is past the screen edge, so its count turned into an unlabeled sliver (a player's report R-1076,
    // 2026-12-01). It becomes a labeled tag on the Graveyard pile's inner corner that opens the banished cards
    if (MOBILE && k === 'ban') {
      if (!el.classList.contains('banct')) { el.classList.add('banct'); el.onclick = e => { e.stopPropagation(); S.play('click'); pileView(s === 1 ? 0 : 1, 'ban'); }; }
      // it sits ON the Graveyard card, centered at its outer edge, short ("Ban 2"): beside the pile it reached over the nearest Monster
      // zone and covered a monster while picking targets (a player's report R-1148, 2026-12-04, Lava Golem's Tributes)
      el.innerHTML = `<i>Ban</i>${n}`; el.hidden = !n;
      const g0 = table.pileTop(s, 'gy').clone(); g0.z += s * table.CH * 0.36; const q = table.project(g0);
      el.style.left = q.x + 'px'; el.style.top = q.y + 'px';
      if (!el.hidden) { const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), W = sr.width / scale, l = (r.left - sr.left) / scale, rt = (r.right - sr.left) / scale;
        if (l < 4) el.style.left = (q.x + 4 - l) + 'px'; else if (rt > W - 4) el.style.left = (q.x - (rt - (W - 4))) + 'px'; }
      continue;
    }
    /* duel batch 2a (game-design, 2026-12-02): the count sits at a fixed inner corner of its zone, the bottom corner nearest the board's
       middle, inside the card's lower frame (never over its art), labeled "Deck 40", "GY 2" */
    const top = table.pileTop(s, k), inner = top.x > 0 ? -1 : 1, corner = top.clone(); corner.x += inner * table.CW / 2; corner.z += s < 0 ? table.CH / 2 : -table.CH / 2; const pt = table.project(corner);   // the corner nearest the center line: the bottom one on the computer's side, the top one on yours
    el.style.left = pt.x + 'px'; el.style.top = pt.y + 'px'; el.classList.toggle('inl', inner > 0); el.classList.toggle('inr', inner < 0); el.classList.toggle('op', s < 0); el.classList.toggle('me', s > 0);
    el.hidden = !n && k !== 'deck';   // game-design (2026-12-02): an empty Graveyard, banished pile or Fusion/Extra Deck shows no tag; the Deck always does
    // every tag stays at least 6 px inside the screen (a phone's left Fusion tag ran off the edge)
    if (!el.hidden) { const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), W = sr.width / scale, l = (r.left - sr.left) / scale, rt = (r.right - sr.left) / scale;
      const wMax = Math.max(r.width / scale, MOBILE ? 48 : 96), x0 = inner > 0 ? pt.x - wMax : pt.x;   // "inl" tags reach left from the corner, "inr" ones reach right   // the widest the tag gets once its font loads
      if (l < 12) el.style.left = (pt.x + 12 - l) + 'px'; else if (x0 + wMax > W - 12) el.style.left = (pt.x - (x0 + wMax - (W - 12))) + 'px'; }   // 12 px from the screen edges (Zack's fit rule, 2026-12-03)
  }
}
function frameOverlay() {
  if (!D) return; if (D.arrows && D.arrows.length) drawArrows();
  const mline = MOBILE && stage.classList.contains('mline');
  // short phones (zones about 26 px apart): neighbors' stat plates are staggered, inside the top edge in even zones and inside the bottom edge
  // in odd ones, so they never touch (Zack's fit rule, 2026-12-03)
  // phones: the computer's plates sit inside its cards' top edge, over the (upside-down) text box, off the art and clear of the phase
  // track (Zack, 2026-12-03 and Dec 5). Class oppt, not 'up': .st.up colors a raised ATK green
  const midY = MOBILE ? table.project(new (table.camera.position.constructor)(0, 0, 0)).y : 0;
  for (const [u, el] of badges) { const c = table.cards.get(u), top = false; el.classList.toggle('stt', !!top); let p = table.cardScreen(u, top ? -1 : 1); const opp = !!(MOBILE && p && p.y < midY); if (opp) p = table.cardScreen(u, -1); if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.display = ''; el.classList.toggle('oppt', opp); } else el.style.display = 'none'; }
  placeTargetTags();
  for (const [u, el] of tagEls) { const p = table.cardScreen(u, el.classList.contains('mid') ? 0 : -1); if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.display = ''; } else el.style.display = 'none'; }
}

/* ---------- inspect ---------- */
let lastId = null;
function inspect(id) {
  if (id == null) return; lastId = id; const r = rec(D.fmt, id); if (!r) return; const el = $('#inspect');
  const mon = !['spell', 'trap'].includes(r.k);
  const meta = cardMeta(r, 1);
  const text = (D.fmt === 'edison' || D.fmt === 'goat') && r.ps && !/^No (rulings|Edison-Accurate)/.test(r.ps) ? r.ps : (r.tx || '');
  el.innerHTML = `<div class="ph">Card</div>${inspPin != null ? '<button class="ix" type="button" aria-label="Close"><svg><use href="#i-x"/></svg></button>' : ''}<div class="card" style="background-image:url(${artUrl(id)})"></div><h4>${esc(r.n)}</h4>${asLine(id)}<div class="meta">${esc(meta)}</div>${statRow(r)}<p>${esc(text)}</p>`;
  el.classList.remove('hidden');
  const x = el.querySelector('.ix'); if (x) x.onclick = e => { e.stopPropagation(); S.play('click'); hideInspect(); };
  if (inspPin != null) readNav(el, id, nid => { inspPin = nid; inspect(nid); });
}
/* the card panel (Zack, 2026-12-01: "the last card you hovered over stays pinned... if hovered it should close automatically, if clicked it can
   stick but should be an option to x out of the card... or if the card is clicked again it closes the pane"): hovering shows a card and moving
   off hides it; clicking a card pins it with an X; clicking the pinned card again closes it */
let inspPin = null;
function hideInspect() { inspPin = null; readStep = null; $('#inspect').classList.add('hidden'); }
function unhover() { if (inspPin != null) inspect(inspPin); else $('#inspect').classList.add('hidden'); }
function pinInspect(id) { if (id == null) return; if (inspPin === id) { hideInspect(); return; } inspPin = id; inspect(id); }
function inspectU(u) { const c = findU(u); if (c && c.id != null) inspect(c.id); }
function findU(u) { if (!D.view) return null; for (const P of D.view.p) { for (const c of [...P.m, ...P.st, P.fz]) if (c && c.u === u) return c; } return null; }
// a face-up card that plays under another name right now (Elemental HERO Prisma as "Gladiator Beast Bestiari" until the End Phase; game-engine,
// 2026-12-01): the card view says so under the printed name
function asLine(id) {
  if (!D || !D.view || id == null) return ''; let out = '';
  for (const P of D.view.p) for (const c of [...P.m, ...P.st, P.fz]) if (c && c.up && c.id === id) {
    if (c.nameAs && !out.includes('Plays as')) out += `<div class="asline">Plays as: <b>${esc(c.nameAs)}</b></div>`;
    if (c.negated && !out.includes('Effects negated')) out += `<div class="asline negline">Effects negated${c.negBy ? ` by <b>${esc(c.negBy)}</b>` : ''}</div>`;
    const t = cardTags(c); if (t.length) out += `<div class="asline tagline">${t.map(x => `<b>${esc(x)}</b>`).join(' · ')}</div>`; }
  return out;
}
function hoverPile(p) { const P = D.view && D.view.p[p.side === 1 ? 0 : 1]; if (!P) return; if ((p.kind === 'gy' || p.kind === 'ban') && P[p.kind].length) inspect(P[p.kind][P[p.kind].length - 1].id); }
$('#gl').addEventListener('mouseleave', () => {});

/* ---------- prompts: what you can do right now ---------- */
function clearInteract() {
  if (table) table.prefer = null; if (tgtEls.size) targetTags(false);
  $$('#hand .hc').forEach(c => c.classList.remove('play', 'pick', 'up', 'keep', 'dim')); table && (table.unglowAll(), table.lightZones([]));
  closeMenu(); $('#hand').classList.remove('low'); $('#dial').classList.remove('ready'); { const nb = $('#phNext'); if (nb) nb.hidden = true; } D.sel = null; D.zoneMode = null; $('#s-duel').classList.remove('spotpick'); D.atkMode = null; D.picks = null; D.keepUI = null; $$('#layer .keepbar').forEach(e => e.remove());
  D.pileOps = {}; for (const k in pileEls) pileEls[k].classList.remove('act'); $('#banMe').classList.remove('act');
  $$('#layer .dlg, #layer .veil, #layer .respond, #layer .peekbar, #actp').forEach(e => { if (!e.dataset.hold) e.remove(); }); $('#s-duel').classList.remove('acting-p'); $('#chainp').classList.remove('under'); $('#s-duel').classList.remove('rpeek'); { const sb = $('#rShow'); if (sb) sb.remove(); }
  if (!D || !D.keepHint) $$('#layer .hintp').forEach(e => e.remove());
}
function setPrompt(pr) {
  if (D && D.tut) setTimeout(() => { if (D && D.tut && D.prompt === pr && !D.tut.narr) tutShow(pr); }, 80);
  D.prompt = pr; if (pr && D.pkHold && !(pr.type === 'pick' && pr.oneAtATime)) pkDrop(); clearInteract();
  if (pr && pr.type === 'respond') phaseTrack();   // the phase bar follows a response window too: it kept Battle while the window said Main Phase 1 was still being left (a player's videos, Dec 5)
  const rib = $('#prompt');
  if (!pr) { rib.className = 'prompt wait'; rib.innerHTML = D.tp === 1 ? 'The computer is playing…' : 'Resolving…'; rib.classList.toggle('hidden', !D.view); return; }
  rib.className = 'prompt'; rib.style.top = '';
  if (AUTO) setTimeout(() => { if (D && D.prompt === pr) W.postMessage({ type: 'hint' }); }, 250);
  if (pr.type !== 'idle') { const tp = $('.pn.toast.tip'); if (tp) tp.remove(); }   // the first-moves tip never sits over a pick or a question
  setTimeout(keyLabels, 0);   // card keys: the opponent's zones show keys only while you pick there
  if (pr.type === 'idle') return promptIdle(pr);
  if (pr.type === 'respond') return promptRespond(pr);
  /* a card name to declare (Mind Crush, Prohibition): the YGOPro engine asks it as a pick, which opened the plain card list with every name
     and no search (a player's idea I-1256, v729, phone: "had to scroll every card"); it opens the name search box like the old engine's did */
  if (pr.declare) return promptDeclare(pr);
  if (pr.type === 'pick') return promptPick(pr);
  if (pr.type === 'choose' && pr.opts.length && pr.opts.every(o => o.spot)) return promptSpot(pr);
  if (pr.type === 'yesno' || pr.type === 'choose') return promptChoose(pr);
}
/* Pick the zone for a Special Summon (Zack's queue, Dec 4; engine side by game-engine): when Zone selection is on, a monster an effect
   Special Summons asks which open Monster Zone, on either field, one pick per monster. The open zones light up and a tap answers, the same
   as a Normal Summon's zone; it can't be cancelled (the summon is already happening) */
function promptSpot(pr) {
  const side = sp => sp.side === 0 ? 1 : -1;
  $('#hand').classList.add('low'); D.zoneMode = { spots: pr.opts }; $('#s-duel').classList.add('spotpick');   // phones: the instruction shows in place of the chain panel
  table.lightZones(pr.opts.map(o => ({ side: side(o.spot), zone: o.spot.z, i: o.spot.i })));
  const opp = pr.opts.some(o => o.spot.side !== 0), mine = pr.opts.some(o => o.spot.side === 0);
  const where = opp && !mine ? ' on your opponent\'s field' : '';
  $('#prompt').innerHTML = `${esc(pr.text.replace(/^Choose a zone/, TOUCH ? (MOBILE ? 'Tap a lit zone' : 'Choose a zone') : 'Choose a zone'))}${where}`;
}
function optsByU(pr) { const m = new Map(); for (const o of pr.opts) if (o.u != null) { if (!m.has(o.u)) m.set(o.u, []); m.get(o.u).push(o); } return m; }
// plays on cards in your Extra Deck, Graveyard or banished pile (Synchro and Fusion Summons, Vayu, Plaguespreader, Necro Gardna...):
// the pile lights up and its view lists each play under its card (2026-11-26 launch reports: these had no way to be picked)
const PILEKINDS = ['extra', 'gy', 'ban'];
function pileOpts(by) {
  const out = {}; if (!D.view) return out;
  for (const k of PILEKINDS) for (const c of D.view.p[0][k]) { const os = by.get(c.u); if (os && !(table && table.has(c.u))) (out[k] || (out[k] = new Map())).set(c.u, os); }
  return out;
}
function markPiles(by) {
  D.pileOps = pileOpts(by);
  for (const k of PILEKINDS) { const el = pileEls['1:' + k]; if (el) el.classList.toggle('act', !!D.pileOps[k]); }
  if (D.pileOps.ban && !$('#banMe').hidden) $('#banMe').classList.add('act');
  // each pile named in the hint is a button that opens it (2026-11-27 report: on short iPhones the Extra Deck pile is tiny and its
  // glowing count sits under the monsters' stats, so "Tap your Extra Deck" had nothing clear to tap)
  const names = PILEKINDS.filter(k => D.pileOps[k]).map(k => `<button class="pilego" data-pv="${k}">${k === 'extra' ? (D.fmt === 'goat' ? 'Fusion Deck' : 'Extra Deck') : k === 'gy' ? 'Graveyard' : 'banished cards'}</button>`);
  return names.length ? ` <span class="pilehint">${TOUCH ? 'Tap' : 'Click'} your ${names.join(' or ')} to use ${names.length > 1 ? 'them' : 'it'}</span>` : '';
}
$('#prompt').addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (!b || !D) return; e.stopPropagation(); pileView(0, b.dataset.pv); });
function promptIdle(pr) {
  if (D.mute && D.mute.at !== muteAt()) D.mute = null; muteChip();
  /* a free action means nothing is happening: every attack and target mark goes (a player's report, 2026-12-03: "Targeting is a bit too
     residual... the last thing to be targeted lasts until the next thing is targeted"); marks show only while an effect or attack is live */
  if (!(D.chain && D.chain.length)) { D.arrows = []; table.ringsOff(); arrowKey = null; } arrowsOff('attack'); drawArrows(); phaseTrack();
  const by = optsByU(pr); D.byU = by;
  const battle = pr.text === 'Battle Phase';
  const pileH = markPiles(by), rib = $('#prompt');
  rib.innerHTML = (MOBILE ? (battle ? 'Battle Phase: pick an attacker, or tap Phase to end it' : `${esc(pr.text)}: play a card, or tap Phase to move on`) : battle ? 'Battle Phase: pick a monster to attack with, or pick Main 2 or End in the center bar' : `${esc(pr.text)}: play a card, or pick the next phase in the center bar`) + pileH;
  /* shorter phones (most iPhones in Safari, even the big ones; Zack, 2026-12-03: "the phase tracker needs to absolutely show on every single
     device"): the phase track keeps the center line, so the free-move line is hidden there; a play from a pile keeps its "Tap your Extra
     Deck" link, pinned just under the computer's hand so its cards never sit on it */
  rib.classList.add('idle');
  if (MOBILE && stage.classList.contains('mline') && pileH) { const sr = stage.getBoundingClientRect(), bot = el => el ? (el.getBoundingClientRect().bottom - sr.top) / scale : 0;
    const ob = Math.max(bot($('#lpOp')), ...[...document.querySelectorAll('#ohand > *')].map(bot), 56);
    rib.innerHTML = pileH; rib.classList.add('pin'); rib.style.top = Math.round(ob + 13) + 'px'; }
  $$('#hand .hc').forEach(c => c.classList.toggle('play', by.has(+c.dataset.u)));
  for (const u of by.keys()) if (table.has(u)) table.glow(u, battle ? 0xff5030 : 0xff7a30);
  if (pr.opts.some(o => o.kind === 'phase')) $('#dial').classList.add('ready'); nextBtn();
  if (D.pendingU != null) { const u = D.pendingU; D.pendingU = null; const os = by.get(u); if (os) { const el = $(`#hand [data-u="${u}"]`); if (el) openMenu(u, os, el); else if (table.has(u)) openMenu(u, os, null, table.cardScreen(u, -1)); } }
  /* the first-moves tip (Zack, 2026-12-03: "its intrusive"): only in a player's first 3 duels, only at a free move (never over a pick or a
     question), once per duel */
  let tipN = 0; try { tipN = +localStorage.getItem('lrplay:tipn') || 0; } catch (e) {}
  if (SET.hintLimit !== 'off' && pr.type === 'idle' && D.turn <= 2 && !D.hintShown && tipN < 3 && !RP && !AUTO && !(MOBILE && stage.classList.contains('mline'))) { D.hintShown = true; try { localStorage.setItem('lrplay:tipn', tipN + 1); } catch (e) {} toast(`Tip: ${TAP()} a glowing card to play it. ${MOBILE ? 'The phase button moves' : 'Click a phase in the center bar to move'} to the next phase.`, 4200); const tp = $$('.pn.toast').pop(); if (tp) { tp.classList.add('tip'); placeTip(tp); } }
}
// every response button names its card (2026-12-01, a player's reports R-1054 and an Instagram DM: two Set Traps both read "Activate",
// so the second Trap to chain to Heavy Storm and a second Super Rejuvenation couldn't be told apart); a label that already names it is left alone
function respName(o) { if (o.u == null) return ''; const n = nameOfU(o.u); return n && n !== 'this card' && n !== 'card' && !String(o.label).includes(n) ? esc(n) + ': ' : ''; }
// button text always fits its button (Zack, 2026-12-02, from a player's video where "Super Rejuvenation: Activate" spilled out of the phone
// response buttons: "the words should never be bigger than the button, and they should all fit comfortably snug based off of how long or
// short the card text is"): each action button keeps its normal size when the label fits in at most 3 lines, and otherwise steps its own
// font down until every word sits inside the button, never below 10px. Runs on every action menu as it appears and on resize.
function fitBtn(b) {
  b.style.fontSize = '';
  const cs = getComputedStyle(b); let size = parseFloat(cs.fontSize);
  const texts = []; const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3 && c.textContent.trim()) texts.push(c); else if (c.nodeType === 1 && !c.matches('.key,.shine,svg')) walk(c); } }; walk(b);
  if (!texts.length) return;
  const over = () => {
    const br = b.getBoundingClientRect(), s = getComputedStyle(b);
    const lo = br.left + parseFloat(s.paddingLeft) - 1, hi = br.right - parseFloat(s.paddingRight) + 1; const tops = new Set();
    for (const t of texts) { const r = document.createRange(); r.selectNodeContents(t); for (const q of r.getClientRects()) { if (!q.width) continue; if (q.left < lo || q.right > hi) return true; tops.add(Math.round(q.top / 4)); } }
    return tops.size > 3;
  };
  const base = size, ico = b.querySelector(':scope > svg'); if (ico) ico.style.display = '';
  while (size > 12 && over()) { size -= 0.5; b.style.fontSize = size + 'px'; }
  // still too long at 12px: drop the button's icon to give the words its room, then shrink again from the normal size
  if (ico && over()) { ico.style.display = 'none'; size = base; b.style.fontSize = ''; while (size > 10 && over()) { size -= 0.5; b.style.fontSize = size + 'px'; } }
  else while (size > 10 && over()) { size -= 0.5; b.style.fontSize = size + 'px'; }
}
const FITSEL = '.amenu .gb, .dial-menu .gb';
/* text always fits its box (Zack, 2026-12-03, from a player's Stats photo: the win-loss record ran off its tile after many duels): one-line
   labels, numbers, tags, pills and tabs on every screen shrink to fit their box (scaled by how far over they are, never under 35%); a debounced watcher on the stage
   re-fits whatever a screen re-renders, so new screens are covered without extra calls */
const FITTXT = '.sttiles .n, .sttiles .l, .tile .n, .tg, .pill, .chip, .seg .gb, .seg button, .kswitch button, .mdtabs button span, .sl button, .res-hero .disp, .lp .num, .vt, .dsl, .nm, .gname, .lname';
function fitText(root) {
  const els = [...(root || stage).querySelectorAll(FITTXT)];
  for (const e of els) { if (!e.isConnected || !e.clientWidth) continue;
    if (e.dataset.fitBase) e.style.removeProperty('font-size'); if (e.scrollWidth <= e.clientWidth + 1) continue;
    const cs = getComputedStyle(e); if (cs.whiteSpace !== 'nowrap' && cs.whiteSpace !== 'pre') continue;   // only one-line labels; wrapping text is laid out by its own rules
    const base = parseFloat(cs.fontSize); e.dataset.fitBase = base; let k = 1;
    k = Math.max(0.35, e.clientWidth / e.scrollWidth * 0.97); e.style.setProperty('font-size', (base * k).toFixed(1) + 'px', 'important');
    while (k > 0.35 && e.scrollWidth > e.clientWidth + 1) { k -= 0.04; e.style.setProperty('font-size', (base * k).toFixed(1) + 'px', 'important'); } }
}
let fitT = 0; new MutationObserver(() => { clearTimeout(fitT); fitT = setTimeout(() => { try { fitText(); } catch (x) {} }, 120); }).observe(document.getElementById('stage'), { childList: true, subtree: true });
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => fitText(), 150); });
function fitBtns(root) {
  const bs = root.matches && root.matches(FITSEL) ? [root] : [...root.querySelectorAll(FITSEL)]; bs.forEach(fitBtn);
  // a row whose label would drop under 13px gets two buttons across instead of three, then fits again (roomier beats tiny)
  if (!MOBILE) return;
  new Set(bs.map(b => b.closest('.amenu,.dial-menu'))).forEach(m => { if (!m || m.classList.contains('roomy')) return; const g = [...m.querySelectorAll(':scope .gb')];
    if (g.length >= 3 && g.some(b => b.style.fontSize && parseFloat(b.style.fontSize) < 13)) { m.classList.add('roomy'); g.forEach(fitBtn); } });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('.amenu,.dial-menu') || n.querySelector('.amenu,.dial-menu') || n.matches(FITSEL))) requestAnimationFrame(() => fitBtns(n.isConnected ? n : document)); }).observe(document.body, { childList: true, subtree: true });
addEventListener('resize', () => requestAnimationFrame(() => fitBtns(document)));
function respPeek(on) { const sd = $('#s-duel'); sd.classList.toggle('rpeek', on); S.play('click'); let b = $('#rShow');
  if (on && !b) { b = document.createElement('button'); b.id = 'rShow'; b.className = 'rshow'; b.innerHTML = '<svg><use href="#i-tl"/></svg>Back to response'; b.onclick = () => respPeek(false); $('#layer').appendChild(b); }
  if (!on && b) b.remove(); }
function promptRespond(pr) {
  const reopen = D.reopen || !!D.tut; D.reopen = false;   // (the tutorial never passes by itself) the End Phase window reopened from the Start turn bar is always asked
  if (D.phase === 'battle' && /^Damage Step/.test(pr.text || '')) stepShow('damage');
  if ($('#s-duel').classList.contains('rpeek')) { $('#s-duel').classList.remove('rpeek'); const sb = $('#rShow'); if (sb) sb.remove(); }
  // a minor chance (nothing new since the last one, or right after your own play) passes by itself when Skip minor chances is on (Zack's call, game-engine 2026-12-01)
  /* Chain key (Zack, 2026-12-08, after players asked for smoother responses; the Master Duel / Duel Links model): Auto (default) skips the
     box after your own plays, On is the old behavior, Off never asks; holding the board in any mode stops at your next chance (D.holdStop) */
  const CH = V192 ? SET.chain || 'auto' : 'on', held = !!D.holdStop; if (held) { D.holdStop = false; holdChip(); }   // the Chain key is 1.92 only (off on live until it ships)
  const quiet = !(D.chain && D.chain.length) && !askKind(pr) && D.step !== 'damage';   // nothing happened to answer: an open window or a phase change
  // Auto: never after your own plays; on the computer's turn only when it summons, attacks or activates, plus its Battle Phase and End Phase
  if (!AUTO && !reopen && !held && !pr.trig && (CH === 'off' || (CH === 'auto' && quiet && (D.tp === 0 || !/to Battle Phase\.|ending its turn/.test(pr.text || ''))))) { setTimeout(() => { if (D && D.prompt === pr) send(['pass']); }, 0); return; }
  if (pr.minor && SET.autoPass !== false && !AUTO && !reopen && !held) { setTimeout(() => { if (D && D.prompt === pr) send(['pass']); }, 0); return; }
  /* Don't ask again this turn (a player's video, 2026-12-03: Super Rejuvenation asked at every chance; "hover the card, mute interaction"):
     cards muted on the bar are not offered again until the turn ends; a window where every option is muted passes by itself */
  if (D.mute && D.mute.at !== muteAt()) D.mute = null;
  muteChip();
  const muted = o => D.mute && o.id != null && D.mute.ids.has(+o.id);
  const offer = pr.opts.filter(o => o.key !== 'pass');
  { const k = askKind(pr); if (k && SET['ask_' + k] === false && !AUTO && !pr.trig && !reopen && !held) { setTimeout(() => { if (D && D.prompt === pr) send(['pass']); }, 0); return; } }   // Settings > Respond to summons, attacks, effects
  if (D.mute && offer.length && offer.every(muted) && !AUTO && !reopen && !held) { setTimeout(() => { if (D && D.prompt === pr) send(['pass']); }, 0); return; }
  const by = optsByU(pr); D.byU = by;
  const mine = D.tp === 0; // on your own turn this window is optional: any other card you click keeps you playing
  const dmg = D.step === 'damage';
  $('#prompt').innerHTML = mine ? `${dmg ? 'Damage Step: only some effects can be used now. Use one, or ' + TAP() + ' any card to keep playing' : `You can use an effect now, or ${TAP()} any card to keep playing`}${TOUCH ? '' : ' <span class="key">Space</span> Continue'}` : `${esc(phoneAsk(cpuAsk(pr)))}${TOUCH ? '' : ' <span class="key">Space</span> Pass'}`;
  const about = actPanel(pr);
  $$('#hand .hc').forEach(c => c.classList.toggle('play', by.has(+c.dataset.u)));
  for (const u of by.keys()) if (table.has(u)) table.glow(u, 0x7fd3ff);
  const box = document.createElement('div'); box.className = 'pn amenu respond'; Object.assign(box.style, { right: '36px', bottom: aboveKeys() + 'px', position: 'absolute' });
  markPiles(by);   // a Graveyard effect (Necro Gardna) is in this list too, named, since its card isn't on the table
  const inPile = o => PILEKINDS.some(k => D.pileOps[k] && D.pileOps[k].has(o.u));
  // nothing on the chain yet on your own turn (right after your summon): you start something new, not a response (2026-11-27, a player read
  // the old "Respond" box as Black Whirlwind being activated in a chain like a Quick-Play)
  const fresh = mine && !(D.chain && D.chain.length);
  const shown = offer.filter(o => !muted(o));   // a card muted this turn stays out of the box
  if (about && !fresh) box.classList.add('about'); if (shown.length > 1) box.classList.add('multi');
  // phones: the respond bar covers the row with the Undo button, so the bar carries its own (a player's report, 2026-12-03: couldn't undo past a response prompt)
  const rUndo = MOBILE && SET.undo && D.canUndo && !RP ? `<button class="gb sm rundo" data-undo aria-label="Undo"><svg><use href="#i-undo"/></svg><span class="lbl">Undo</span></button>` : '';
  const muteAll = shown.some(o => o.id != null) ? `<button class="rmute" data-muteall title="Stop asking about these cards until the next phase"><svg><use href="#i-mute"/></svg>Don't ask again this phase</button>` : '';
  // phones: each card's mute is its own key left of its button, never inside it (a player's report, 2026-12-07: a tap near the right
  // of Activate muted the card)
  // Hide is on every response box, web too (a player's Discord report, 2026-12-05: pop-ups still couldn't be minimized)
  box.innerHTML = `<div class="ph">${pr.trig ? 'Your effect can activate' : dmg ? 'Damage Step' : fresh ? 'Play now' : about ? 'Respond to ' + esc(about) : 'Respond'}<button class="rhide" data-hide aria-label="View the field"><svg><use href="#i-eye"/></svg>View field</button>${muteAll}</div>` + shown.map((o, i) => `${MOBILE ? (o.id != null ? `<i class="omute side" data-muteid="${esc(String(o.id))}" role="button" aria-label="Don't ask about this card again this phase" title="Don't ask about this card again this phase"><svg><use href="#i-mute"/></svg></i>` : '') : ''}<button class="gb sm wide" data-k="${esc(o.key)}"><svg><use href="#i-bolt"/></svg><span class="lbl">${about && !fresh && /^Activate$/i.test(o.label) && respName(o) ? esc(nameOfU(o.u)) : respName(o) + esc(o.label)}</span>${MOBILE ? '' : (o.id != null ? `<i class="omute" data-muteid="${esc(String(o.id))}" role="button" aria-label="Don't ask about this card again this turn" title="Don't ask about this card again this turn"><svg><use href="#i-mute"/></svg></i>` : '')}<span class="key">${i + 1}</span><span class="shine"></span></button>`).join('')
    + rUndo
    + `<button class="gb sm wide pri" data-k="pass"><svg><use href="#i-pass"/></svg>${mine ? 'Continue' : 'Pass'}${keyTag('pass') ? `<span class="key">${esc(keyTag('pass'))}</span>` : ''}<span class="shine"></span></button>`;
  /* phones: Hide puts the computer's panel and this bar away so the whole board shows; Show brings them back (a player's report, 2026-12-03:
     "you can't minimize the pop up menus to view the board" while asked to respond) */
  box.onclick = e => { if (e.target.closest('[data-muteall]')) { e.stopPropagation(); for (const o of shown) if (o.id != null) muteOne(o.id); S.play('click'); toast('Not asking about these cards again this phase.'); muteChip(); send(['pass']); return; }
    const mu = e.target.closest('[data-muteid]'); if (mu) { e.stopPropagation(); const id = mu.dataset.muteid; muteOne(id); S.play('click'); toast(`Not asking about ${(rec(D.fmt, id) || {}).n || 'this card'} again this phase.`); muteChip();
      if (offer.every(muted)) { send(['pass']); return; } for (const o of offer) if (+o.id === +id) { const b = box.querySelector(`[data-k="${CSS.escape(o.key)}"]`); if (b) b.remove(); } box.classList.toggle('multi', box.querySelectorAll('[data-k]:not([data-k="pass"])').length > 1); return; } if (e.target.closest('[data-hide]')) { respPeek(true); return; } if (e.target.closest('[data-undo]')) { askUndo(); return; } const b = e.target.closest('[data-k]'); if (b) { if (b.dataset.k === 'pass') D.userPass = true; send([b.dataset.k]); } };
  box.onmouseover = e => { const b = e.target.closest('[data-k]'); const o = b && pr.opts.find(x => x.key === b.dataset.k); if (o && o.id != null) inspect(o.id); };
  $('#layer').appendChild(box);
  // a card name too long for the row beside Pass (Compulsory Evacuation Device) stacks the keys full width, so the whole name shows
  if (MOBILE && box.classList.contains('about') && [...box.querySelectorAll('.gb:not(.pri) .lbl')].some(l => l.scrollWidth > l.clientWidth + 1)) box.classList.add('multi');
  if (D.pendingU != null) { const u = D.pendingU; D.pendingU = null; const os = by.get(u); if (os && table.has(u)) openMenu(u, os, null, table.cardScreen(u, -1)); }   // a Set card clicked on the Start turn bar
}
const ZONE_NAME = { hand: 'Hand', gy: 'Graveyard', deck: 'Deck', ban: 'Banished', extra: 'Extra Deck', m: 'Field', st: 'Field', fz: 'Field' };
const PICK_GLOW = 0x9ae8ff;   // the cards you can pick: a bright ice blue, stronger than a normal glow
/* a one-at-a-time pick (Future Fusion) keeps every card in the spot it started in: picked cards used to jump to the front of the list
   (a player's Instagram DM, Dec 5, v731). The order is the first window's, by card; cards that weren't in it go at the end */
function pkOrder(pr) {
  const all = [...(pr.unpick || []).map(o => [o, true]), ...pr.opts.map(o => [o, false])];
  if (!pr.oneAtATime) return all;
  const us = all.map(([o]) => o.u).filter(u => u != null);
  if (!(pr.unpick || []).length || !D.pkOrd || !us.every(u => D.pkOrd.includes(u))) D.pkOrd = (pr.unpick || []).length && D.pkOrd ? [...D.pkOrd, ...us.filter(u => !D.pkOrd.includes(u))] : us;
  const at = o => { const k = D.pkOrd.indexOf(o.u); return k < 0 ? 1e9 : k; };
  return all.map((x, i) => [x, i]).sort((a, b) => at(a[0][0]) - at(b[0][0]) || a[1] - b[1]).map(([x]) => x);
}
function promptPick(pr) {
  // Cancel in a one-at-a-time pick (Future Fusion, Hotfix v730) puts every picked card back, one step each
  if (D.clearPicks && pr.oneAtATime && pr.unpick && pr.unpick.length) { send([pr.unpick[0].key]); return; } D.clearPicks = false; D.stage = null;
  const held = D.pkHold; pkDrop(true);
  const n = pr.min === pr.max ? pr.min : `${pr.min} to ${pr.max}`;
  $('#prompt').innerHTML = `${esc(pr.text)} <span class="mute">(${pr.oneAtATime ? 'tap a card' : 'choose ' + n})</span>`;
  D.picks = new Set();
  const onField = pr.opts.every(o => o.u != null && table.has(o.u));
  const handOnly = pr.opts.every(o => o.zone === 'hand' && o.owner === 0);
  // a big discard from your hand (more than 3: the End Phase hand limit, or an effect) starts as "pick the cards to keep"; the game sends
  // the others as the discard, so the engine still gets a normal list (a player's request, 2026-12-01)
  const keepN = handOnly && !pr.oneAtATime && pr.min === pr.max && pr.min > 3 && pr.opts.length > pr.min && /discard/i.test(pr.text) ? pr.opts.length - pr.min : 0;
  if (keepN) { D.keepUI = { n: keepN, keep: true, set: new Set(), pr }; for (const o of pr.opts) { const h = $(`#hand [data-u="${o.u}"]`); if (h) h.classList.add('pick'); } table.prefer = new Set(pr.opts.map(o => o.u)); keepBar(); return; }
  /* a pick on the field (a cost like Icarus Attack's Tribute, or an effect's targets) names the cards you can pick and lights them up
     brighter (R-1170, Dec 4: a player stopped at "Choose a monster to Tribute", not seeing which card to tap) */
  if (onField) { const nm = pr.opts.map(o => o.label || nameOfU(o.u));
    if (pr.opts.length <= 2) $('#prompt').innerHTML = `${esc(pr.text)}: <b>${nm.map(esc).join(pr.max === 1 ? ' or ' : ', ')}</b> <span class="mute">(${TOUCH ? 'tap' : 'click'} the glowing card${pr.max > 1 ? 's' : ''})</span>`;
    else $('#prompt').innerHTML = `${esc(pr.text)} <span class="mute">(${TOUCH ? 'tap' : 'click'} the glowing cards · choose ${n})</span>`; }
  if (onField) targetTags(true);
  if (onField || handOnly) {
    for (const o of pr.opts) { if (table.has(o.u)) table.glow(o.u, PICK_GLOW, 1.8); const h = $(`#hand [data-u="${o.u}"]`); if (h) h.classList.add('pick'); }
    table.prefer = new Set(pr.opts.map(o => o.u));
    if (pr.max > 1 || pr.min !== 1 || MOBILE || pr.cancel || pr.back) confirmBar(pr);
    return;
  }
  // cards in a Deck or Graveyard: show them laid out to pick from
  const v = document.createElement('div'); v.className = 'veil'; $('#layer').appendChild(v);
  const dl = document.createElement('div'); dl.className = 'pn dlg';
  // when the choices come from more than one place (hand or Graveyard, yours or theirs), each says where it is (2026-11-30 report R-1030: two
  // Red-Eyes Darkness Metal Dragon targets looked the same, so the hand copy was easy to take by mistake)
  const whereOf = o => o.zone ? `${o.owner === 1 ? "Opponent's " : ''}${ZONE_NAME[o.zone] || o.zone}` : '';
  const mixed = new Set(pr.opts.map(whereOf)).size > 1;
  dl.innerHTML = `<button class="gb sm seeb" data-see aria-label="See the board"><svg><use href="#i-eyeoff"/></svg>See board<span class="shine"></span></button><h3 class="disp">${esc(pr.text)}</h3><div class="sub">${pr.oneAtATime ? (pr.last ? 'Tap a card to pick it, then Confirm.' : pr.min ? 'Tap a card to pick it.' : 'Tap a card to pick it, or Done to finish.') + (pr.unpick && pr.unpick.length ? ' Tap a picked card to put it back.' : '') : `Choose ${n}.`}</div><div class="picks">${pkOrder(pr).map(([o, pk]) => pk ? `<div class="pk on picked" data-k="${esc(o.key)}" title="Picked: tap to put it back">${o.id != null ? `<div class="card" style="background-image:url(${artUrl(o.id)})"></div>` : `<div class="tile">${esc(o.label)}</div>`}<span class="pkwhere pkok"><svg><use href="#i-check"/></svg>Picked</span><div>${esc(o.label)}</div></div>` : `<div class="pk" data-k="${esc(o.key)}">${o.id != null ? `<div class="card" style="background-image:url(${artUrl(o.id)})"></div>` : `<div class="tile">${esc(o.label)}</div>`}${mixed && whereOf(o) ? `<span class="pkwhere">${esc(whereOf(o))}</span>` : ''}<div>${esc(o.label)}</div></div>`).join('')}${(pr.shown || []).map(id => `<div class="pk off" title="Revealed, can't be chosen"><div class="card" style="background-image:url(${artUrl(id)})"></div><span class="pkwhere">Can't choose</span><div>${esc((rec(D.fmt, id) || {}).n || '')}</div></div>`).join('')}</div>
    <div class="btns"><button class="gb pri" data-ok disabled><svg><use href="#i-check"/></svg>${pr.oneAtATime && !pr.last ? 'Done' : 'Confirm'}<span class="key">${keyTag('confirm')}</span><span class="shine"></span></button>${pr.oneAtATime && !pr.cancel && !pr.back && ((pr.unpick || []).length || pr.last) ? '<button class="gb" data-pkx><svg><use href="#i-x"/></svg>Cancel<span class="shine"></span></button>' : ''}${pr.cancel || pr.back ? '<button class="gb" data-pkc><svg><use href="#i-x"/></svg>Cancel<span class="shine"></span></button>' : ''}</div>`;
  if (held) { v.classList.add('noanim'); dl.classList.add('noanim'); }
  dlgUndo(dl); $('#layer').appendChild(dl);
  const okB = dl.querySelector('[data-ok]');
  if (pr.oneAtATime && !pr.min) okB.disabled = false;
  { const cb = dl.querySelector('[data-pkc]'); if (cb) cb.onclick = e => { e.stopPropagation(); pickCancel(pr); }; }
  peekable(dl, v, pr, n);
  dl.onclick = e => {
    if (dl.dataset.hold) { const k = e.target.closest('[data-k]'), o = k && [...pr.opts, ...(pr.unpick || [])].find(x => x.key === k.dataset.k);
      if (o && o.u != null) { const un = k.classList.contains('picked'); (D.pkQ = D.pkQ || []).push({ u: o.u, un }); k.classList.toggle('on', !un); k.classList.toggle('picked', !un); S.play('click'); } return; }
    if (e.target.closest('[data-see]')) { S.play('click'); peek(dl, v, true); return; }
    if (e.target.closest('[data-pkx]')) { S.play('click'); D.stage = null; if (pr.unpick && pr.unpick.length) { D.clearPicks = true; send([pr.unpick[0].key]); } else { dl.querySelectorAll('.pk.on').forEach(x => x.classList.remove('on')); okB.disabled = pr.min > 0; } return; }
    const k = e.target.closest('[data-k]'); if (k && pr.oneAtATime) { S.play('click'); const key = k.dataset.k;
      // the last pick of a set ends the pick in the engine, so it waits here until Confirm; a second tap takes it back
      if (pr.last && !(pr.unpick || []).some(o => o.key === key)) { D.stage = D.stage === key ? null : key; dl.querySelectorAll('.pk:not(.picked)').forEach(x => x.classList.toggle('on', x.dataset.k === D.stage)); okB.disabled = !D.stage && pr.min > 0; return; }
      const pk = !k.classList.contains('picked'); k.classList.toggle('on', pk); k.classList.toggle('picked', pk); dl.dataset.hold = v.dataset.hold = '1'; D.pkHold = { dl, v }; send([key]); return; } if (k) { togglePick(k.dataset.k, pr); k.classList.toggle('on', D.picks.has(k.dataset.k)); okB.disabled = !(D.picks.size >= pr.min && D.picks.size <= pr.max); if (pr.max === 1 && pr.min === 1 && D.picks.size === 1) send([...D.picks]); }
    if (e.target.closest('[data-ok]') && !okB.disabled) send(pr.oneAtATime && D.stage ? [D.stage] : [...D.picks]);
  };
  dl.onmouseover = e => { const k = e.target.closest('[data-k]'); const o = k && pr.opts.find(x => x.key === k.dataset.k); if (o && o.id != null) inspect(o.id); };
  if (pr.oneAtATime) while (D.pkQ && D.pkQ.length) { const q = D.pkQ.shift(), o = (q.un ? pr.unpick || [] : pr.opts).find(x => x.u === q.u), el = o && dl.querySelector(`[data-k="${CSS.escape(o.key)}"]`);
    if (el) { el.click(); break; } }
}
/* one-at-a-time picks (Future Fusion for Chimeratech Overdragon, a player's Discord report, 2026-12-06: "requiring you to input multiple
   times"): each tap goes to the engine on its own, and the window used to close and pop back in after every tap, so a quick second tap
   landed on nothing. Now the window stays up (data-hold) until the next pick replaces it without the pop-in, and taps made while it waits
   are kept in D.pkQ and replayed in order. Any other prompt drops the held window and the queue. */
function pkDrop(keepQ) { const h = D.pkHold; D.pkHold = null; if (!keepQ) D.pkQ = null; if (h) for (const e of [h.dl, h.v]) { e.dataset.leaving = '1'; e.remove(); } }
/* See board (a player's request, 2026-12-01): a pick from a Deck or Graveyard covers the field, so See board slides the window down to a slim
   bar (the card's name, how many to choose, small pictures of the choices) and Back to the cards brings it back. The pick waits; swiping the
   window down on a phone hides it the same way, never cancels it. */
function peekable(dl, v, pr, n, sub, ids) {
  const bar = document.createElement('div'); bar.className = 'pn peekbar'; bar.hidden = true;
  const src = D.chain && D.chain.length ? D.chain[D.chain.length - 1] : null, name = src ? (rec(D.fmt, src.id) || {}).n : '';
  const pics = ids || pr.opts.map(o => o.id).filter(x => x != null);
  bar.innerHTML = `<div class="grab"></div><div class="pkt"><div><b>${esc(name || pr.text)}</b><span>${sub || `Choose ${n} · ${pr.opts.length} to pick from`}</span></div><div class="pkth">${pics.slice(0, 4).map(id => `<i style="background-image:url(${artUrl(id)})"></i>`).join('')}</div></div>`
    + `<button class="gb pri wide" data-back><svg><use href="#i-up"/></svg>${sub ? "Back to the choice" : "Back to the cards"}<span class="shine"></span></button>`;
  bar.onclick = e => { if (e.target.closest('[data-back]') || e.target.closest('.pkt')) { S.play('click'); peek(dl, v, false); } };
  // any window: the See board button at its top right (the card pick writes its own into its markup)
  if (!dl.querySelector('[data-see]')) dl.insertAdjacentHTML('afterbegin', '<button class="gb sm seeb" data-see aria-label="See the board"><svg><use href="#i-eyeoff"/></svg>See board<span class="shine"></span></button>');
  dl.addEventListener('click', e => { if (e.target.closest('[data-see]')) { e.stopPropagation(); S.play('click'); peek(dl, v, true); } }, true);
  $('#layer').appendChild(bar); dl._peek = bar;
  if (!MOBILE) return;
  let y0 = null, dy = 0;
  // only a pull from a list already at its top hides the window: the list that scrolls is inside the window (.body), so checking the
  // window alone hid it when a player dragged down to scroll back up (a player's report R-1329, 2026-12-07)
  const atTop = t => { for (let n = t; n && n !== dl.parentNode; n = n.parentNode) if (n.scrollTop > 0) return false; return true; };
  dl.addEventListener('touchstart', e => { y0 = atTop(e.target) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  dl.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) dl.style.transform = `translateY(${dy}px)`; }, { passive: true });
  dl.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; dl.style.transform = ''; if (dy > 90) peek(dl, v, true); });
}
function peek(dl, v, hide) { dl.hidden = hide; v.hidden = hide; if (dl._peek) dl._peek.hidden = !hide; }
function togglePick(k, pr) { if (D.picks.has(k)) D.picks.delete(k); else { if (D.picks.size >= pr.max) { if (pr.max === 1) D.picks.clear(); else return; } D.picks.add(k); } S.play('click'); }
// a pick that may end with nothing chosen (one card at a time, "or none to finish": Brionac's discards, Synchro materials) starts with
// Done ready; it was greyed out until a card was picked and un-picked (2026-12-01, a player's Instagram report on Brionac)
function keepBar() {
  const K = D.keepUI, pr = K.pr; $$('#layer .keepbar').forEach(e => e.remove()); $$('#layer .respond').forEach(e => e.remove());
  const end = D.phase === 'end' ? 'End of turn: ' : '';
  $('#prompt').innerHTML = K.keep ? `${end}tap the ${K.n} cards to keep <span class="mute">(${K.set.size} of ${K.n} picked; the rest go to the Graveyard)</span>`
    : `${end}tap the ${pr.min} cards to discard <span class="mute">(${D.picks.size} of ${pr.min} picked)</span>`;
  const box = document.createElement('div'); box.className = 'pn amenu respond keepbar';
  if (!MOBILE) Object.assign(box.style, { right: '36px', bottom: '120px', position: 'absolute' });
  const left = K.keep ? K.n - K.set.size : pr.min - D.picks.size, ready = left === 0;
  const lbl = K.keep ? (ready ? `Keep these ${K.n}` : `Keep ${left} more`) : (ready ? `Discard these ${pr.min}` : `Discard ${left} more`);
  box.innerHTML = `<div class="kswitch"><button data-km="d" class="${K.keep ? '' : 'on'}">Discard</button><button data-km="k" class="${K.keep ? 'on' : ''}">Keep</button></div>`
    + `<button class="gb pri wide" data-ok${ready ? '' : ' disabled'}><svg><use href="#i-check"/></svg><span class="cl">${lbl}</span><span class="shine"></span></button>`;
  box.onclick = e => {
    const m = e.target.closest('[data-km]'); if (m) { const k = m.dataset.km === 'k'; if (k !== K.keep) { S.play('click'); K.keep = k; K.set.clear(); D.picks = new Set(); keepMarks(); keepBar(); } return; }
    const b = e.target.closest('[data-ok]'); if (!b || b.disabled) return;
    send(K.keep ? pr.opts.filter(o => !K.set.has(o.key)).map(o => o.key) : [...D.picks]);
  };
  $('#layer').appendChild(box);
}
function keepMarks() {
  const K = D.keepUI, chosen = K.keep ? K.set : D.picks;
  for (const o of K.pr.opts) { const h = $(`#hand [data-u="${o.u}"]`); if (!h) continue; const on = chosen.has(o.key);
    h.classList.toggle('keep', K.keep && on); h.classList.toggle('play', !K.keep && on); h.classList.toggle('pick', !on); h.classList.toggle('dim', K.keep && !on && K.set.size > 0); }
}
function keepTap(o) {
  const K = D.keepUI; if (K.set.has(o.key)) K.set.delete(o.key); else { if (K.set.size >= K.n) { S.play('error'); return; } K.set.add(o.key); }
  S.play('click'); keepMarks(); keepBar();
}
function confirmBar(pr) {
  const box = document.createElement('div'); box.className = 'pn amenu respond'; Object.assign(box.style, { right: '36px', bottom: aboveKeys() + 'px', position: 'absolute' });
  box.innerHTML = `<div class="ph">Chosen: <b id="pickN">0</b></div><button class="gb pri wide" data-ok${pr.min > 0 ? ' disabled' : ''}><svg><use href="#i-check"/></svg><span class="cl">${pr.min === 0 ? 'Done' : MOBILE ? (pr.max === 1 ? 'Tap a target' : `Choose ${pr.min || 1}`) : 'Confirm'}</span><span class="key">${keyTag('confirm')}</span><span class="shine"></span></button>`;
  if (pr.cancel || pr.back) box.insertAdjacentHTML('beforeend', `<button class="gb wide" data-pkc><svg><use href="#i-x"/></svg><span class="cl">Cancel</span><span class="shine"></span></button>`);
  // field picks list the cards you can pick by name; a name works like tapping its glowing card (R-1170, Dec 4)
  if (pr.opts.length <= 6 && pr.opts.every(o => o.u != null && table.has(o.u))) box.querySelector('.ph').insertAdjacentHTML('afterend', `<div class="pkopts">${pr.opts.map(o => `<button class="pko" data-pku="${o.u}">${esc(o.label || nameOfU(o.u))}</button>`).join('')}</div>`);
  box.onclick = e => { const c = e.target.closest('[data-pku]'); if (c) { S.play('click'); pickU(+c.dataset.pku); return; } if (e.target.closest('[data-pkc]')) { pickCancel(pr); return; } const b = e.target.closest('[data-ok]'); if (b && !b.disabled) send([...D.picks]); };
  $('#layer').appendChild(box);
}
/* backing out of a pick (players' reports R-1098 and R-1102, 2026-12-03: no way out of choosing Tributes or an Equip Spell's target):
   the engine marks a pick the core can cancel (cancel: true, answered with ['cancel']) and one that comes straight from your own play
   (back: true), which the duel host takes back like an Undo, without counting it as one */
function pickCancel(pr) {
  if (!D || D.prompt !== pr) return;
  if (pr.cancel) { send(['cancel']); return; }
  if (pr.back && D.canUndo && !D.busy) { S.play('click'); clearInteract(); D.canUndo = false; if (D.statMarks && D.statMarks.length) D.stats = D.statMarks.pop(); undoButton(); W.postMessage({ type: 'undo', back: true }); }
}
function pickU(u) {
  const pr = D.prompt; const un = (pr.unpick || []).find(x => x.u === u); if (un) { S.play('click'); send([un.key]); return true; } const o = pr.opts.find(x => x.u === u); if (!o) return false;
  if (D.keepUI && D.keepUI.keep) { keepTap(o); return true; }
  // one card per step (Future Fusion's Machines, some costs and Synchro materials): each tap is that step's answer, so a second tap can't
  // replace the first and lose a pick (a player's report, 2026-12-01)
  if (pr.oneAtATime) { S.play('click'); send([o.key]); return true; }
  togglePick(o.key, pr);
  if (table.has(u)) table.glow(u, D.picks.has(o.key) ? 0xff7a30 : PICK_GLOW, 1.8);
  for (const c of $$('#layer [data-pku]')) c.classList.toggle('on', D.picks.has((pr.opts.find(x => x.u === +c.dataset.pku) || {}).key));
  const h = $(`#hand [data-u="${u}"]`); if (h) { h.classList.toggle('play', D.picks.has(o.key)); h.classList.toggle('pick', !D.picks.has(o.key)); }
  if (pr.max === 1 && pr.min === 1 && !MOBILE) { send([o.key]); return true; }
  // phones: a single target waits for Confirm, which names the card, so a mis-tap never resolves anything
  if (MOBILE && pr.max === 1) { for (const x of pr.opts) if (x.key !== o.key && table.has(x.u)) table.glow(x.u, PICK_GLOW, 1.8); const b = $('#layer [data-ok]'); if (b) { const nm = D.picks.size ? (o.label || nameOfU(u)) : ''; b.querySelector('.cl').textContent = nm ? `Confirm: ${nm}` : 'Confirm'; } }
  const n = $('#pickN'); if (n) n.textContent = D.picks.size; const ok = $('#layer [data-ok]'); if (ok) ok.disabled = !(D.picks.size >= pr.min && D.picks.size <= pr.max);
  if (MOBILE && pr.max > 1 && ok) { const need = (pr.min || 1) - D.picks.size; ok.querySelector('.cl').textContent = need > 0 ? `Choose ${need} more` : `Confirm (${D.picks.size})`; }
  if (pr.min === 0 && ok && !D.picks.size) ok.querySelector('.cl').textContent = 'Done';   // nothing picked: finish
  else if (pr.min === 0 && ok && !MOBILE) ok.querySelector('.cl').textContent = 'Confirm';
  if (D.keepUI) { keepMarks(); keepBar(); }
  return true;
}
// Undo inside a choice sheet or dialog: a misclicked play that opens one covers the Undo button in the row (2026-11-30 report R-1032)
function dlgUndo(dl) {
  if (!SET.undo || !D || !D.canUndo || RP) return;
  const b = document.createElement('button'); b.className = 'gb sm dlgundo'; b.innerHTML = '<svg><use href="#i-undo"/></svg>Undo my last play<span class="shine"></span>';
  b.onclick = e => { e.stopPropagation(); askUndo(); }; dl.appendChild(b);
}
/* a search that found nothing (duel batch 2a, game-design 2026-12-02, play/mockups/coming-up/): yours opens your Deck with a "No valid
   cards" tag, what the card would have added and your Deck faded below; Fail to find is the only way on. The computer's is a short blue
   note; its Deck is never shown. */
function promptNoFind(pr) {
  const nf = pr.nofind, where = nf.from === 'gy' ? 'Graveyard' : 'Deck', deck = pr.deck || [];
  const lk = nf.why; // a Summon lock (Scapegoat and the like), not an empty search: say so (a player's report, Dec 5)
  $('#prompt').innerHTML = esc(lk ? `${nf.name} couldn't Special Summon` : `${nf.name} found nothing`);
  const v = document.createElement('div'); v.className = 'veil'; $('#layer').appendChild(v);
  const dl = document.createElement('div'); dl.className = 'pn dlg nofind';
  dl.innerHTML = `<div class="nfh"><h3>Your ${where}</h3><span class="nftag">${lk ? 'Summons blocked' : 'No valid cards'}</span></div>
    <div class="nfl"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><div><b>${esc(lk ? `${nf.name} couldn't Special Summon` : `${nf.name} found nothing`)}</b>${nf.what ? `<div class="nftx"><i>Card text</i>${esc(nf.what)}</div>` : ''}<p class="nfours">${lk ? `${esc(lk)} stops Summons this turn, so nothing can be Special Summoned.` : `There's no valid card in your ${where}, so nothing is added.`}</p></div></div>
    ${where === 'Deck' && deck.length ? `<div class="nfdeck">${deck.map(id => `<img src="${artUrl(id)}" alt="" loading="lazy">`).join('')}</div>` : ''}
    <div class="nfk"><button class="gb pri" data-k="ftf">Fail to find${TOUCH ? '' : '<span class="key">Space</span>'}<span class="shine"></span></button></div>`;
  const go = () => { document.removeEventListener('keydown', key, true); S.play('click'); send(['ftf']); };
  // Space, Enter or Esc closes it (Discord ask, Dec 4): the empty search view has only one way on
  const key = e => { if (!dl.isConnected) return document.removeEventListener('keydown', key, true); if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); go(); } };
  dl.onclick = e => { if (e.target.closest('[data-k]')) go(); };
  document.addEventListener('keydown', key, true); $('#layer').appendChild(dl);
  peekable(dl, v, { text: nf.name, opts: [] }, 0, lk ? 'Summons blocked' : 'Found nothing', []);   // See board shrinks it to a bar (a player's idea, Dec 5)
}
function cpuNoFind(ev) {
  const old = $('#cpunf'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'cpunf'; d.id = 'cpunf';
  d.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><div><i>Computer</i>${ev.why ? `<b>Its Summon was blocked</b><span>${esc(ev.name || 'Its card')} couldn't Special Summon: ${esc(ev.why)} stops Summons this turn.</span>` : `<b>Its search found no valid cards</b><span>${esc(ev.name || 'Its card')} added nothing. Its Deck stays hidden.</span>`}</div>`;
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = close; $('#layer').appendChild(d); setTimeout(close, 2500);
}
function promptChoose(pr) {
  const nums = pr.opts.length <= 9 && pr.opts.every(o => /^[1-9]$/.test(String(o.label).trim())) && new Set(pr.opts.map(o => String(o.label).trim())).size === pr.opts.length;
  const numKey = i => nums ? String(pr.opts[i].label).trim() : i + 1;
  if (pr.nofind) return promptNoFind(pr);
  if (pr.declare) return promptDeclare(pr);
  $('#prompt').innerHTML = esc(pr.text);
  const v = document.createElement('div'); v.className = 'veil'; $('#layer').appendChild(v);
  const dl = document.createElement('div'); dl.className = 'pn dlg';
  dl.innerHTML = `<h3 class="disp">${esc(pr.text)}</h3>${pr.reveal && pr.reveal.length ? `<div class="reveal">${pr.reveal.map(id => `<img src="${artUrl(id)}" alt="">`).join('')}</div>` : ''}<div class="opts${pr.opts.length > 8 && pr.opts.every(o => o.u == null) ? ' many' : ''}">${pr.opts.map((o, i) => `<button class="gb ${i === 0 && pr.type === 'yesno' ? 'pri' : ''} wide" data-k="${esc(o.key)}">${o.u != null && idAnyU(o.u) != null ? `<i class="optart" style="background-image:url(${artUrl(idAnyU(o.u))})"></i>` : ''}<span class="lbl">${esc(o.label)}</span><span class="key">${pr.type === 'yesno' ? (o.key === 'y' ? 'Y' : 'N') : numKey(i)}</span><span class="shine"></span></button>`).join('')}</div>`;
  dl.onclick = e => { const b = e.target.closest('[data-k]'); if (b) send([b.dataset.k]); };
  // number keys pick by the key shown on each option; when every option is a number (Card Trooper's 1, 2 or 3), that number is its key
  // (a Discord suggestion, 2026-12-06: pressing 3 picked the first option, which was 3, not the option 3)
  if (pr.type === 'choose') { const nk = e => { if (!dl.isConnected) return document.removeEventListener('keydown', nk, true);
      if (!/^[1-9]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || HKOFF() || $('.askd')) return; const i = pr.opts.findIndex((o, j) => String(numKey(j)) === e.key);
      if (i < 0) return; e.preventDefault(); e.stopImmediatePropagation(); send([pr.opts[i].key]); };
    document.addEventListener('keydown', nk, true); }
  dlgUndo(dl); $('#layer').appendChild(dl);
  peekable(dl, v, pr, 1, pr.type === 'yesno' ? 'Yes or no' : `Choose one · ${pr.opts.length} options`, [...(pr.reveal || []), ...pr.opts.map(o => o.u != null ? idAnyU(o.u) : null).filter(x => x != null)]);
}

// declaring a card name (Mind Crush, Prohibition, Cloak and Dagger): a search box over every name in the format, the likely names first
function promptDeclare(pr) {
  $('#prompt').innerHTML = esc(pr.text);
  const v = document.createElement('div'); v.className = 'veil'; $('#layer').appendChild(v);
  const dl = document.createElement('div'); dl.className = 'pn dlg declare';
  dl.innerHTML = `<h3 class="disp">${esc(pr.text)}</h3><input class="dsearch" type="search" placeholder="Search card names" autocomplete="off"><div class="opts"></div>`;
  const list = dl.querySelector('.opts'), inp = dl.querySelector('input');
  // the cards seen this duel (both fields, both Graveyards, banished), the opponent's first: the names you most likely want
  const seenNames = []; try { const V = D.view; for (const pi of [1, 0]) { const P = V.p[pi]; for (const c of [...P.m, ...P.st, P.fz, ...(P.gy || []), ...(P.ban || [])]) { if (!c || c.id == null || (c.up === false && !(P.gy || []).includes(c))) continue; const r = rec(D.fmt, c.id); if (r && r.n && !seenNames.includes(r.n)) seenNames.push(r.n); } } } catch (e) {}
  const seen = seenNames.map(n => pr.opts.find(o => o.label === n)).filter(Boolean);
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    // names that start with the search first, then the rest that contain it; with no search, the cards seen this duel lead
    // (a player's report R-1058, 2026-12-01: picking a name for Prohibition on a phone was very hard)
    const hits = q ? [...pr.opts.filter(o => o.label.toLowerCase().startsWith(q)), ...pr.opts.filter(o => !o.label.toLowerCase().startsWith(q) && o.label.toLowerCase().includes(q))]
      : [...seen, ...pr.opts.slice(0, Math.max(pr.suggested, 12)).filter(o => !seen.includes(o))];
    const btn = o => `<button class="gb wide" data-k="${esc(o.key)}"><span class="lbl">${esc(o.label)}</span><span class="shine"></span></button>`;
    list.innerHTML = (!q && seen.length ? `<p class="dhead">Seen this duel</p>${seen.map(btn).join('')}<p class="dhead">Common picks</p>${hits.slice(seen.length, seen.length + 12).map(btn).join('')}` : hits.slice(0, 60).map(btn).join(''))
      || '<p class="none">No card by that name.</p>';
  };
  inp.oninput = draw; draw();
  dl.onclick = e => { const b = e.target.closest('[data-k]'); if (b) send([b.dataset.k]); };
  dlgUndo(dl); $('#layer').appendChild(dl); setTimeout(() => inp.focus(), 50); peekable(dl, v, pr, 1, 'Name a card');
}

/* Why can't I do this? (live rulings, option B; Zack picked it Dec 4, built for Hotfix v695). The engine says why (E.why, game-engine
   Dec 5: a reason code, the card causing it and the numbers); the plain words live here. A card's menu keeps the actions it could
   normally take but can't right now, greyed with a lock, plus a Why? key (? on a keyboard) that opens a short rules check and rings the
   stopping card. What the game said is saved with the duel and goes with Report a problem. It replaced the 1.8x client guess (whyBlocked). */
let whyN = 0; const whyWait = new Map();
// Report a problem, round 2: a saved duel's key moments for one card (or, with no card, the cards you saw in it), from the duel host
const momWait = new Map(), RPT_MS = []; let momN = 0;
function askMoments(data, cid) { const id = ++momN; return new Promise(res => { momWait.set(id, res); W.postMessage({ type: 'moments', id, data, cid }); setTimeout(() => { if (momWait.has(id)) { momWait.delete(id); res(null); } }, 30000); }); }
function askWhy(u, record) { const id = ++whyN; return new Promise(res => { whyWait.set(id, res); W.postMessage({ type: 'why', id, u, record: !!record }); setTimeout(() => { if (whyWait.has(id)) { whyWait.delete(id); res(null); } }, 3000); }); }
const LOCK_SVG = '<svg viewBox="0 0 24 24" class="lk"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const HELP_SVG = '<svg viewBox="0 0 24 24" class="lk"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>';
const WHY_LAB = { ns: 'Summon', set: 'Set', sp: 'Special Summon', syn: 'Synchro Summon', act: 'Activate', setst: 'Set', atk: 'Attack', pos: 'Change position', flip: 'Flip Summon' };
const WHY_VERB = { ns: 'summon', set: 'Set', sp: 'Special Summon', syn: 'Synchro Summon', act: 'activate', setst: 'Set', atk: 'attack with', pos: 'change the position of', flip: 'Flip Summon' };
// the locked actions worth showing: the engine named a reason (code 'unknown' means it couldn't, so no lock and no Why?)
const whyLocked = res => res && res.acts ? res.acts.filter(a => !a.ok && a.why && a.why.some(w => w.code !== 'unknown') && !(res.mixed && a.why.every(w => w.code === 'wrong_phase'))) : [];
// beside legal plays, a lock that only means "not this phase" (Attack in a Main Phase) is noise: those show only when nothing else can be done
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// one reason in plain words: { t: the sentence, by: the card causing it (to ring and read) }; null when there's nothing to say
function whyWords(w, res) {
  const n = w.n || {}, by = w.by, who = by ? (by.p === 0 ? 'Your' : "Your opponent's") : '', B = by ? `${who} <b>${esc(by.n)}</b>` : '', me = `<b>${esc(res.n)}</b>`;
  const r = res.id != null ? rec(whyFmt(), res.id) : null;
  switch (w.code) {
    case 'extra_none': { const nm = (n.names || []).map(x => `<b>${esc(x)}</b>`).join(' and '); return { t: nm ? `${nm} must be ${n.kind === 'Synchro' ? 'Synchro' : 'Fusion'} Summoned, so ${me} can't Special Summon ${(n.names || []).length > 1 ? 'them' : 'it'}. You have no other ${esc(n.kind)} Monster in your Extra Deck.` : `You have no ${esc(n.kind)} Monster in your Extra Deck for ${me} to Special Summon.` }; }
    case 'ns_blocks_effect': return { t: `You already Normal Summoned this turn. ${me} can't be used the turn you Normal Summon or Set.` };
    case 'ns_used': return { t: 'You already used your Normal Summon or Set this turn. You get one each turn.' };
    case 'wrong_phase': return { t: n.need === 'battle' ? 'Attacks only happen in the Battle Phase.' : 'You can only do that in your Main Phase.' };
    case 'first_turn_attack': return { t: 'The player who goes first can\'t attack on the first turn.' };
    case 'not_your_turn': return { t: 'On your opponent\'s turn you can only use Quick effects and Trap Cards.' };
    case 'set_this_turn': return { t: n.kind === 'quickplay' ? 'A Quick-Play Spell can\'t be activated the turn it was Set.' : 'A Trap Card can\'t be activated the turn it was Set.' };
    case 'summoned_this_turn': return { t: n.flip ? 'A monster can\'t be Flip Summoned the turn it was Set.' : 'A monster can\'t change its position the turn it arrived.' };
    case 'pos_changed': return { t: 'A monster can only change its position once a turn.' };
    case 'already_attacked': return { t: `${me} already attacked this turn.` };
    case 'def_pos': return { t: 'Monsters in Defense Position can\'t attack.' };
    case 'once_per_turn': return { t: 'You already used this effect this turn. It works once per turn.' };
    case 'wrong_timing': return { t: 'This effect only works at the time written on the card.' };
    case 'spell_speed': return { t: 'Its Spell Speed is too low to add to this chain.' };
    case 'zones_full': return { t: n.zone === 'spelltrap' ? 'All 5 of your Spell & Trap Zones are full.' : 'All 5 of your Monster Zones are full.' };
    case 'tributes_needed': return { t: `${me}${r && r.lv ? ` is Level ${r.lv} and` : ''} needs ${plural(n.need, 'Tribute')}. You have ${plural(n.have || 0, 'monster')} you can Tribute.` };
    case 'cost_cant_pay': return { t: n.what === 'lp' ? `It costs ${n.need} Life Points and you have ${n.have}.` : n.what === 'discard' ? `It needs ${plural(n.need, 'card')} to discard and you have ${n.have}.` : n.what === 'monster' ? `Its cost sends ${n.need === 1 ? 'a' : n.need} face-up ${n.race} monster${n.need === 1 ? '' : 's'} you control to the Graveyard with it, and you control ${n.have || 'none'}.` : 'You can\'t pay its cost right now.' };
    case 'field_spell_needed': return { t: 'In Goat it can only be activated while a Field Spell is on the field (the goatformat.com ruling). There is none right now.' };
    case 'deck_short': return { t: `It draws ${plural(n.need, 'card')}, so your Deck needs at least ${n.need}. You have ${n.have}.` };
    case 'gy_needed': return { t: `It needs ${plural(n.need, 'monster')} in your Graveyard. You have ${n.have}.` };
    case 'no_targets': { const cs = n.candidates || []; if (!cs.length) return { t: 'There\'s no card it can target right now.' };
      const f = cs.find(c => c.why === 'protected' && c.by); if (f) return null;   // cant_target says it, with the card
      return { t: cs.slice(0, 2).map(c => `<b>${esc(c.n)}</b> ${({ face_down: 'is face-down, so it can\'t be targeted', no_switch: 'can\'t change control (its own text says so)', yours: 'is yours, and it targets your opponent\'s monster', theirs: 'is your opponent\'s, and it targets your own card' })[c.why] || 'isn\'t the right kind of card'}.`).join(' ') + (cs.length ? ' Nothing else can be targeted.' : '') }; }
    case 'cant_target': return { t: by && by.n === n.target ? `${B} can't be targeted by card effects, and nothing else can be.` : `${B} stops <b>${esc(n.target || 'that card')}</b> from being targeted by card effects, and nothing else can be.`, by };
    case 'synchro_materials': return { t: `It needs a face-up Tuner plus non-Tuner monsters whose Levels add up to exactly ${n.level}. You have ${plural(n.tuners || 0, 'Tuner')} and ${plural(n.nonTuners || 0, 'non-Tuner')}.` };
    case 'summon_condition': { const R = n.rule;
      if (R === 'special_only') return { t: `${me} can't be Normal Summoned or Set. It only comes out the way its text says.` };
      if (R === 'opp_only') return { t: `${me} needs only your opponent to control a monster. You control ${plural(n.mine || 0, 'monster')}.` };
      if (R === 'no_monsters') return { t: `${me} needs you to control no monsters.` };
      if (R === 'exactly_3_dark') return { t: `${me} needs exactly 3 DARK monsters in your Graveyard. You have ${n.dark || 0}.` };
      if (R === 'light_dark') return { t: `${me} needs 1 LIGHT and 1 DARK monster in your Graveyard to banish. You have ${n.light || 0} LIGHT and ${n.dark || 0} DARK.` };
      if (R === 'lightsworn_4') return { t: `${me} needs 4 or more Lightsworn monsters with different names in your Graveyard. You have ${n.have || 0}.` };
      if (R === 'hand_monster') return { t: `${me} needs you to send 1 other monster from your hand to the Graveyard. You have no other monster in your hand.` };
      return { t: `${me}'s own summon condition isn't met. Read the card for what it needs.` }; }
    case 'no_tribute': return { t: `${B} is face-up: monsters can't be Tributed.`, by, need: n.need };
    case 'no_special_summon': return { t: `${B} stops Special Summons.`, by };
    case 'no_ss_lightdark': return { t: `${B} stops LIGHT and DARK monsters from being Special Summoned.`, by };
    case 'no_normal_summon': return { t: `${B} stops Normal Summons.`, by };
    case 'no_banish': return { t: `${B} stops cards from being banished.`, by };
    case 'no_pos_change': return { t: `${B} stops monsters from changing their position.`, by };
    case 'effects_negated': return { t: `${B} negates ${me}'s effects.`, by };
    case 'cant_activate_trap': return { t: `${B} stops Trap Cards from being activated.`, by };
    case 'cant_activate_spell': return { t: `${B} stops Spell Cards from being activated.`, by };
    // the ATK and Level wording only for the cards that lock by them; a lock the core puts on the monster itself names that monster, so it
    // says "a card effect" instead of blaming the monster (a Discord report, 2026-12-05: "Jain stops monsters with 1800 or more ATK")
    case 'no_attack': { const nm = by && by.n, self = !by || nm === res.n;
      return { t: n.forcedDef ? `${self ? 'A card effect' : B} keeps ${self ? me : 'monsters'} in Defense Position.` : self ? `${me} can't attack right now because of a card effect on it.`
        : nm === 'Messenger of Peace' ? `${B} stops monsters with 1500 or more ATK from attacking.` : nm === 'Gravity Bind' ? `${B} stops Level 4 or higher monsters from attacking.` : `${B} stops ${me} from attacking.`, by: self ? null : by }; }
    default: return null;
  }
}
// the steps for a card's locked actions: each distinct sentence once, a Tribute lock led by what the card needs
let WHYF = null;   // the format a saved duel's Why text is read in (Report a problem from the home screen); the live duel's otherwise
const whyFmt = () => WHYF || (D && D.fmt) || SEL.fmt;
function whySteps(res) {
  const out = [], seen = new Set(), add = x => { if (x && !seen.has(x.t)) { seen.add(x.t); out.push(x); } };
  const r = res.id != null ? rec(whyFmt(), res.id) : null;
  for (const a of whyLocked(res)) for (const w of a.why) { const x = whyWords(w, res); if (!x) continue;
    if (w.code === 'no_tribute' && x.need) add({ t: `<b>${esc(res.n)}</b>${r && r.lv ? ` is Level ${r.lv}, so it` : ''} needs ${plural(x.need, 'Tribute')}.`, self: true });
    add(x); }
  return out;
}
function whyTitle(res) { const L = whyLocked(res).map(a => a.act), v = [...new Set(L.map(a => WHY_VERB[a]))];
  const verb = L.includes('ns') && L.includes('set') && v.length === 2 ? 'summon or Set' : v.length === 1 ? v[0] : 'use';
  return `Why can't I ${verb} ${esc(res.n)}?`; }
const whyLockBtns = res => whyLocked(res).filter((a, i, l) => l.findIndex(x => WHY_LAB[x.act] === WHY_LAB[a.act]) === i).map(a => `<button class="gb sm wide lockd" data-lock="${a.act}" aria-disabled="true" title="Locked right now">${LOCK_SVG}<span class="lbl">${esc(WHY_LAB[a.act] || 'Use')}</span><span class="shine"></span></button>`).join('')
  + `<button class="gb sm wide whyk" data-why="1" title="Why can't I?">${HELP_SVG}<span class="lbl">Why?</span>${TOUCH ? '' : '<span class="key">?</span>'}<span class="shine"></span></button>`;
// a card with nothing legal right now (your Main Phase or Battle Phase): its menu with the locked actions and the Why? key, else the error sound
function whyTap(u, el, at) { const pr = D.prompt; if (!pr || pr.type !== 'idle' || D.tp !== 0 || RP) return false;
  const pr0 = pr; askWhy(u, true).then(res => { if (!D || D.prompt !== pr0) return;
    if (!res || !whyLocked(res).length) { if (at == null) S.play('error'); else showCard(u); return; }
    res.id = idAnyU(u); D.toldU = u; openMenu(u, [], el, at, res); });
  return true; }
// the locked keys and Why? added to a menu that has legal plays too (image 7 of the mock-ups), once the engine answers
function whyAddTo(m, u, res, place) { if (res) res.mixed = true; if (!res || !whyLocked(res).length || !m.isConnected || !D.menu || D.menu.u !== u) return false;
  res.id = idAnyU(u); D.menu.why = res; const row = m.querySelector('.mprow') || m, rd = row.querySelector('.rd');
  // the locked keys fold into a last row, More (N), shut by default; open, each shows its short reason, and the menu remembers it was left
  // open (game-design's call, Dec 5, from a player's idea); ? still opens the full Why
  const L = whyLocked(res).filter((a, i, l) => l.findIndex(x => WHY_LAB[x.act] === WHY_LAB[a.act]) === i);
  const why1 = a => { const w = a.why.find(x => x.code !== 'unknown'), x = w && whyWords(w, res); return x ? x.t.replace(/<[^>]+>/g, '') : ''; };
  const box = document.createElement('div'); box.className = 'whymbox';
  box.innerHTML = `<button class="gb sm wide whymore" title="What you can't do right now, and why"><span class="lbl">More (${L.length})</span><svg><use href="#i-chev"/></svg><span class="shine"></span></button>
    <div class="whymlist">${L.map(a => `<button class="gb sm wide lockd" data-lock="${a.act}" aria-disabled="true">${LOCK_SVG}<span class="lbl">${esc(WHY_LAB[a.act] || 'Use')}<small>${esc(why1(a))}</small></span><span class="shine"></span></button>`).join('')}
    <button class="gb sm wide whyk" data-why="1">${HELP_SVG}<span class="lbl">Why?</span>${TOUCH ? '' : '<span class="key">?</span>'}<span class="shine"></span></button></div>`;
  const set = on => { box.classList.toggle('open', on); if (place) place(); };
  box.querySelector('.whymore').onclick = e => { e.stopPropagation(); S.play('click'); SET.whyMore = !box.classList.contains('open'); saveSet(); set(SET.whyMore); };
  box.classList.toggle('open', !!SET.whyMore); row.appendChild(box); return true; }
function whyClose() { const p = $('#whyPanel'); if (!p) return false; p.remove(); stage.classList.remove('whyon'); const v = $('#whyVeil'); if (v) v.remove(); $$('.whytag').forEach(t => t.remove()); if (D && D.whyRing != null) { table.unglow(D.whyRing); D.whyRing = null; } return true; }
// the Rules check's closing line, shared by the Why panel and Report a problem's rules check (option A, Dec 6)
function whyAfter(res, steps) {
  const stopBy = steps.find(x => x.by) || null;
  // a lock left by a card that's gone (Blizzard Dragon in the Graveyard) lasts on its own: no "once it leaves the field" (Discord report, 2026-12-05)
  const gone = stopBy && stopBy.by && stopBy.by.zone && !['m', 'st', 'fz'].includes(stopBy.by.zone);
  const after = gone ? `This is the rule, not a bug. The effect of <b>${esc(stopBy.by.n)}</b> stays on <b>${esc(res.n)}</b> for as long as the card says, even though <b>${esc(stopBy.by.n)}</b> left the field.` : stopBy && stopBy.by ? `This is the rule, not a bug. Once <b>${esc(stopBy.by.n)}</b> leaves the field, you can ${esc(WHY_VERB[whyLocked(res)[0].act] || 'use')} <b>${esc(res.n)}</b>.` : 'This is the rule, not a bug.';
  return { after, stopBy };
}
function whyOpen(res) {
  closeMenu(); whyClose(); if (!D || !res) return; S.play('click');
  if (D.toldU !== res.u) { D.toldU = res.u; askWhy(res.u, true); }   // the record of what the game told the player (sent with a report)
  const steps = whySteps(res); if (!steps.length) return;
  const stop = steps.find(x => x.by && table.has(x.by.u)) || null, stopBy = steps.find(x => x.by) || null;
  const art = x => { const id = x.self ? res.id : x.by ? idAnyU(x.by.u) : res.id; return id != null ? `<i class="wart" style="background-image:url(${artUrl(id)})"></i>` : '<i class="wart"></i>'; };
  const { after } = whyAfter(res, steps);
  const p = document.createElement('div'); p.className = 'pn whypanel'; p.id = 'whyPanel';
  p.innerHTML = `<div class="kick">${HELP_SVG}Rules check</div><h3 class="disp">${whyTitle(res)}</h3>
    <ol class="wsteps">${steps.map((x, i) => `<li>${art(x)}<span class="wn">${i + 1}</span><p>${x.t}</p></li>`).join('')}</ol>
    <p class="wafter">${after}</p>
    <div class="btns">${stopBy && stopBy.by && idAnyU(stopBy.by.u) != null ? `<button class="gb" data-w="read"><span class="lbl">Read the card</span><span class="shine"></span></button>` : ''}<button class="gb pri" data-w="ok"><span class="lbl">Got it</span><span class="shine"></span></button></div>
    ${REPORT_URL ? '<p class="wrep">Still think it\'s wrong? <button class="mrlnk" type="button" data-w="report">Report it</button></p>' : ''}`;
  if (MOBILE) { const v = document.createElement('div'); v.className = 'veil'; v.id = 'whyVeil'; v.onclick = whyClose; $('#layer').appendChild(v); }
  $('#layer').appendChild(p); phoneSheet(p, whyClose); stage.classList.add('whyon');   // web: it takes the card panel's place
  if (stop) { D.whyRing = stop.by.u; table.glow(stop.by.u, 0xf5b544, 1.4); const sp = table.cardScreen(stop.by.u, MOBILE ? 1 : -1);   // phones: under the card, clear of the prompt bar
    if (sp) { const t = document.createElement('div'); t.className = 'whytag' + (MOBILE ? ' below' : ''); t.textContent = `Stopping ${res.n}`; t.style.left = sp.x + 'px'; t.style.top = sp.y + 'px'; $('#layer').appendChild(t); } }
  p.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
    if (w === 'ok') { S.play('click'); whyClose(); }
    if (w === 'read') { const id = idAnyU(stopBy.by.u); if (MOBILE) cardSheet(id); else { whyClose(); inspPin = null; pinInspect(id); S.play('click'); } }   // web: the card panel on the left, where the Rules check sat
    if (w === 'report') { whyClose(); D.reportPre = { card: res.n, said: steps.map(x => x.t.replace(/<[^>]+>/g, '')).join(' ') + ' ' + after.replace(/<[^>]+>/g, '') }; openReport(); } };
}
// computers: the response box and the pick bar sit 12 px above the duel keys column in the bottom-right corner, never on it (Zack's fit rule,
// 2026-12-03; the keys became a column in 1.87, under the box's old spot)
function aboveKeys() {
  if (MOBILE || stage.classList.contains('phone')) return 120; const t = $('#s-duel .tools'); if (!t || !t.offsetParent) return 120;
  const sr = stage.getBoundingClientRect(), H = sr.height / scale, top = (t.getBoundingClientRect().top - sr.top) / scale; return Math.max(120, Math.round(H - top + 12));
}
/* clicking things */
function cardClick(u, el) {
  if (stCard(u)) return;
  const pr = D.prompt; if (!pr) return;
  if (D.atkMode) { cancelAtk(); return; }
  if (pr.type === 'pick') { pickU(u); return; }
  if (D.zoneMode) { cancelZone(); return; }
  if (D.menu && D.menu.u === u) { if (D.menu.hover) { D.menu.hover = false; clearTimeout(hovOut); S.play('click'); return; } closeMenu(); S.play('click'); return; }   // a click on a hovered card keeps its menu open
  const os = D.byU && D.byU.get(u);
  if ((!os || !os.length) && pr.type === 'respond' && D.tp === 0) { D.pendingU = u; send(['pass']); return; }
  if (!os || !os.length) { if (!whyTap(u, el)) S.play('error'); return; }
  // a quiet chance on your own turn (nothing new to respond to, e.g. right after you Set a card): a hand card gets its full menu, Set
  // included, by passing first, rather than activating at once (2026-12-03 reports R-1103, R-1104: Scapegoat and Shrink played when tapped)
  // ...except the priority window right after your own summon: a card with an effect there is used like in any other window, so a tap
  // uses it, and never hands the opponent the first response (a Discord report, 2026-12-06: Edison priority looked skipped; edison-engine traced it here)
  const ipWin = /^You summoned\. Use an effect before/.test(pr.text || '');
  if (!ipWin && pr.type === 'respond' && D.tp === 0 && /^main/.test(D.phase || '') && !(D.chain && D.chain.length)) { D.pendingU = u; send(['pass']); return; }   // the open window after your own Set or summon in a Main Phase, no chain: duel-simulator checked it in a browser duel (2026-12-03), the host doesn't send minor
  if (pr.type === 'respond' && os.length === 1) { send([os[0].key]); return; }
  openMenu(u, os, el);
}
// a card you can't act on right now: show what it is (your own Set cards included; the engine sends their names to you only)
function showCard(u) { const id = idAnyU(u); if (id == null) { S.play('error'); return; } if (MOBILE) cardSheet(id); else S.play('click'); }   // desktop: table.onClick has already pinned it in the card panel
function fieldClick(h) {
  if (h && !h.pile && stCard(h.u)) return;
  const pr = D.prompt;
  // piles open while you choose cards too (discards, costs, effect picks; a player's request, 2026-12-01): the choice waits underneath
  // with your picks kept. Not while choosing a zone, and a pile whose top card is one of the choices still picks it
  if (h && h.pile && !D.zoneMode && !(pr && pr.type === 'pick' && h.u != null && pr.opts.some(o => o.u === h.u))) { pileView(h.pile.side === 1 ? 0 : 1, h.pile.kind); return; }
  if (!pr) { if (h && h.u != null) showCard(h.u); return; }
  if (D.atkMode) { const ao = h && h.u != null && D.atkMode.os.find(x => x.t === h.u); if (ao) { D.atkMode = null; send([ao.key]); } else cancelAtk(); return; }
  if (D.zoneMode) { let z = h && h.zone;
    // a Synchro's lit zone still shows its material until the summon: tapping that card picks its zone (R-1237, 2026-12-05)
    if (!z && h && h.u != null && D.zoneMode.free) { const t = table.cards.get(h.u); if (t && t.side === 1 && t.zone === D.zoneMode.z && D.zoneMode.free.includes(t.i)) z = { side: 1, zone: t.zone, i: t.i }; }
    if (z) placeInZone(z); else cancelZone(); return; }
  if (!h) { closeMenu(); return; }
  if (h.u != null) {
    if (pr.type === 'pick') { pickU(h.u); return; }
    if (D.menu && D.menu.u === h.u) { if (D.menu.hover) { D.menu.hover = false; clearTimeout(hovOut); S.play('click'); return; } closeMenu(); S.play('click'); return; }
    if (D.menu) { const ao = D.menu.os.flatMap(o => o.atk || [o]).find(o => o.kind === 'atk' && o.t === h.u); if (ao) { closeMenu(); send([ao.key]); return; } }   // the attack menu is open: clicking a target attacks it
    const os = D.byU && D.byU.get(h.u);
    if (!os && pr.type === 'respond' && D.tp === 0) { D.pendingU = h.u; send(['pass']); return; }
    if (!os) { if (pr.type === 'idle' && D.view && [...D.view.p[0].m, ...D.view.p[0].st, D.view.p[0].fz].some(c => c && c.u === h.u) && whyTap(h.u, null, table.cardScreen(h.u, -1))) return; showCard(h.u); return; }
    if (pr.type === 'respond' && os.length === 1) { send([os[0].key]); return; }
    const p = table.cardScreen(h.u, -1); openMenu(h.u, os, null, p);
  }
}
const ICON = { ns: 'i-up', sp: 'i-up', syn: 'i-up', cf: 'i-up', set: 'i-set', setst: 'i-set', flip: 'i-turn', pos: 'i-turn', act: 'i-bolt', atk: 'i-swords', gem: 'i-up' };
// several attack targets with the same name (face-down monsters, two copies) say where each one sits, counted from the left of
// your screen (2026-11-30 report R-1025: three "Attack the face-down monster" buttons with nothing to tell them apart)
function atkLabels(os) {
  const groups = new Map(); for (const o of os) if (o.kind === 'atk' && o.t != null) (groups.get(o.label) || groups.set(o.label, []).get(o.label)).push(o);
  const ORD = ['1st', '2nd', '3rd', '4th', '5th'], out = new Map();
  for (const [, g] of groups) { if (g.length < 2) continue; const xs = g.map(o => { const p = table.cardScreen(o.t, -1); return { o, x: p ? p.x : 0 }; }).sort((a, b) => a.x - b.x);
    xs.forEach(({ o }, i) => out.set(o.key, { i, label: o.label === 'Attack the face-down monster' ? `Attack face-down: ${g.length === 2 ? (i ? 'right' : 'left') : ORD[i] + ' from left'}` : `${o.label} (${g.length === 2 ? (i ? 'right' : 'left') : ORD[i] + ' from left'})` })); }
  if (!out.size) return os;
  // the buttons of a group read left to right, in the spot where the group's first button was
  const res = [], done = new Set();
  for (const o of os) { if (!out.has(o.key)) { res.push(o); continue; } if (done.has(o.label)) continue; done.add(o.label);
    os.filter(x => x.label === o.label && out.has(x.key)).sort((a, b) => out.get(a.key).i - out.get(b.key).i).forEach(x => res.push({ ...x, label: out.get(x.key).label })); }
  return res;
}
function openMenu(u, os, el, at, why) {
  // attacks on monsters become one Attack key that lights the targets on the board to tap (Zack, 2026-11-30: "we should allow them to click on
  // their opponents card and not just give text options above their card, that can lead to misplays"); a direct attack keeps its own key
  const atk = os.filter(o => o.kind === 'atk' && o.t != null && table.has(o.t));
  if (atk.length) { const i = os.indexOf(atk[0]); os = os.filter(o => !atk.includes(o)); os.splice(i, 0, { key: '__atk', kind: 'atk', label: 'Attack', u, atk }); }
  os = atkLabels(os);
  closeMenu(); if (!quietMenu) S.play('click');
  const m = document.createElement('div'); m.className = 'pn amenu'; m.id = 'amenu'; m.style.position = 'absolute';
  // every legal action is orange: only the first one was, so a second Summon or an effect looked locked (a player's report, 2026-12-07)
  m.innerHTML = os.map((o, i) => `<button class="gb sm wide pri" data-k="${esc(o.key)}"><svg><use href="#${ICON[o.kind] || 'i-bolt'}"/></svg><span class="lbl">${esc(o.label)}</span><span class="key">${o.kind === 'atk' && KEYOF('attack') != null ? keyTag('attack') : i + 1}</span><span class="shine"></span></button>`).join('');
  { const id = idAnyU(u); m.classList.add('mrow'); if (MOBILE && id != null) m.insertAdjacentHTML('beforeend', `<button class="gb sm wide rd" data-read="${id}">Read<span class="shine"></span></button>`);
    if (!MOBILE) m.classList.add('mweb');   // web: the same pop-up, its buttons in one row (Zack, 2026-12-01: "make sure all this design logic is updating in web too")
    if (why) { m.classList.add('mlocked'); m.insertAdjacentHTML(MOBILE ? 'afterbegin' : 'beforeend', whyLockBtns(why)); }   // nothing legal: the locked keys and Why? only
    m.onclick = e => { const r = e.target.closest('[data-read]'); if (r) { cardSheet(r.dataset.read); return; } if (e.target.closest('[data-lock]')) { S.play('error'); return; } if (e.target.closest('[data-why]')) { whyOpen(D.menu && D.menu.why); return; } const b = e.target.closest('[data-k]'); if (b) choose(os.find(o => o.key === b.dataset.k)); };
    // a pop-up on the card itself (Zack, 2026-12-01, option A; three players asked for the menu on the card): above the tapped hand or field
    // card with a pointer at it, below the card when there is no room above
    m.classList.remove('mrow'); m.classList.add('mpop'); { const nm = nameOfU(u); if (nm && nm !== 'this card') m.insertAdjacentHTML('afterbegin', `<div class="mpcap">${esc(nm)}</div>${menuStats(u)}`); } if (!MOBILE) { const row = document.createElement('div'); row.className = 'mprow'; m.querySelectorAll(':scope > .gb').forEach(b => row.appendChild(b)); m.appendChild(row); } m.insertAdjacentHTML('beforeend', '<i class="mparr"></i>'); const rd = m.querySelector('.rd'); if (rd) rd.firstChild.textContent = 'Read card';
    m.style.visibility = 'hidden'; $('#layer').appendChild(m); D.menu = { u, os, why: why || null }; if (el) el.classList.add('up');
    // the arrow's tip rests on the card's top edge (Zack, 2026-12-01: "touching the top of the card not overlapping"); a hand card lifts
    // when tapped, so the menu is placed again once the lift has finished
    const TIP = 9;   // how far the arrow reaches below the menu
    // where a tapped hand card ends up: its lift is still animating, so the menu goes straight to the card's final spot and fades in
    // there (Zack, 2026-12-01: "starts lower and then snaps higher... should appear from its ending spot")
    // an invisible copy of the card, already at its lifted spot with no animation, gives the card's final edges (2026-12-01)
    let fin = null; if (el) { const ghost = el.cloneNode(false); ghost.classList.add('up'); ghost.style.cssText = el.style.cssText + ';transition:none!important;animation:none!important;visibility:hidden;pointer-events:none';
      el.parentNode.appendChild(ghost); fin = ghost.getBoundingClientRect(); ghost.remove(); }
    const place = () => { if (!m.isConnected) return; const sr = stage.getBoundingClientRect(); let cx, top, bot;
      if (el) { const r = fin; cx = (r.left + r.width / 2 - sr.left) / scale; top = (r.top - sr.top) / scale; bot = (r.bottom - sr.top) / scale; }
      else { cx = at.x; top = at.y; const lo = table.cardScreen(u, 1); bot = lo ? lo.y : top + 90; }
      const W0 = m.offsetWidth, H0 = m.offsetHeight, left = Math.max(8, Math.min((MOBILE ? SW : 1920) - W0 - 8, cx - W0 / 2));
      const above = top - H0 - TIP >= (MOBILE ? 56 : 110); m.classList.toggle('below', !above);
      m.style.left = left + 'px'; m.style.top = (above ? top - H0 - TIP : bot + TIP) + 'px'; m.style.setProperty('--px', Math.max(16, Math.min(W0 - 16, cx - left)) + 'px'); m.style.visibility = ''; };
    place();
    // a card with legal plays: its locked ones join the row when the engine says why (your own Main or Battle Phase only)
    if (!why && D.prompt && D.prompt.type === 'idle' && D.tp === 0 && !RP) { const pr0 = D.prompt; askWhy(u, false).then(res => { if (D && D.prompt === pr0 && whyAddTo(m, u, res, place)) place(); }); }
    return; }
  let x, y; if (el) { const r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect(); x = (r.left - sr.left) / scale + 70 - 150; y = 1080 - 190 - os.length * 54 - 30; }
  else { x = at.x - 150; y = at.y - 30 - os.length * 54; }
  if (el) {   // a hand card: the menu sits centered above it, clear of the card, with an orange glow (styles A, B, C)
    const AM = (new URLSearchParams(location.search).get('amenu') || 'b').toLowerCase(); m.classList.add('above', 'v' + (['a', 'b', 'c'].includes(AM) ? AM : 'b'));   // B, one row, is the pick (Zack, 2026-12-01: "lets go B")
    m.style.visibility = 'hidden'; $('#layer').appendChild(m);
    const r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cx = (r.left + r.width / 2 - sr.left) / scale, top = (r.top - sr.top) / scale - (el.matches(':hover') || el.classList.contains('up') ? 0 : 46);   // the card's top once it has lifted
    const w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(20, Math.min(1900 - w, cx - w / 2)) + 'px'; m.style.top = Math.max(120, top - h - 22) + 'px'; m.style.visibility = '';
    m.onclick = e => { const b = e.target.closest('[data-k]'); if (b) choose(os.find(o => o.key === b.dataset.k)); };
    D.menu = { u, os }; el.classList.add('up'); return;
  }
  m.style.left = Math.max(stage.classList.contains('phone') ? 650 : 20, Math.min(stage.classList.contains('phone') ? 1450 : 1600, x)) + 'px';   // on phones it clears the card text on the left
  m.style.top = Math.max(150, y) + 'px';   // was stuck behind the comment above, so the menu sat at the top of the screen (a player's report, 2026-11-29)
  m.onclick = e => { const b = e.target.closest('[data-k]'); if (b) choose(os.find(o => o.key === b.dataset.k)); };
  $('#layer').appendChild(m); D.menu = { u, os }; if (el) el.classList.add('up');
}
function closeMenu() { const m = $('#amenu'); if (m) m.remove(); $('#s-duel').classList.remove('acting'); $$('#hand .hc.up').forEach(c => c.classList.remove('up')); if (D) D.menu = null; }
const PLAYK = new Set(['ns', 'set', 'sp', 'syn', 'act', 'setst', 'flip']);
function choose(o) {
  closeMenu();
  if (o.key === '__atk') return atkTarget(o);
  if (SET.confirmPlay && !o.ok2 && PLAYK.has(o.kind) && !AUTO) { const pr0 = D.prompt;   // Confirm plays: one more yes before it lands
    return ask(`${o.label || 'Play'}: ${nameOfU(o.u)}?`, o.label || 'Play', 'Cancel', o.kind === 'act' ? 'act' : 'ok').then(y => { if (y && D && D.prompt === pr0) choose({ ...o, ok2: true }); }); }
  const z = zoneFor(o);
  if (z) { // the player picks the zone; the engine places it there (E.act's zone hint)
    const P = D.view.p[0], free = P[z].map((c, i) => c ? -1 : i).filter(i => i >= 0);
    if (free.length > 1 && SET.zonePick === false) { const zi = [2, 1, 3, 0, 4].find(i => free.includes(i)); return send([o.key], { u: o.u, to: z, zi: zi != null ? zi : free[0] }); }
    /* one cost check at a time, and its answer only counts while the same choice is still open: a second tap on Special Summon while the
       first check ran came back after the cost and lit the zones over the position choice, and a zone tap there sent the summon again,
       which froze the duel (a player's report, R-1178, 2026-12-04) */
    /* a Synchro Summon's zone is picked after its materials: they leave the field first, so their zones are open too (a player's report, R-1237, 2026-12-05) */
    if (o.kind === 'syn' && SET.zonePick !== false) { send([o.key]); D.zoneAfter = { u: o.u, z, gone: [] }; return; }
    // a Tribute Summon or Set picks its zone after the Tributes too, so their zones are open (a player's report, R-1139)
    if (SET.zonePick !== false && (o.kind === 'ns' && /^Tribute/.test(o.label || '') || o.kind === 'set' && z === 'm' && ((rec(D.fmt, idAnyU(o.u)) || {}).lv || 0) >= 5 && P.m.some(Boolean))) { send([o.key]); D.zoneAfter = { u: o.u, z, gone: [] }; return; }
    if (free.length > 1 && o.kind === 'sp' && !o.peeked) { if (D.peeking) return; const pr0 = D.prompt; D.peeking = true; peekCost([o.key]).then(cost => { if (D) D.peeking = false; if (!D || !D.prompt || D.prompt !== pr0) return; if (cost) { send([o.key]); D.zoneAfter = { u: o.u, z }; } else choose({ ...o, peeked: true }); }); return; }
    if (free.length > 1) { $('#hand').classList.add('low'); D.zoneMode = { o, z }; table.lightZones(free.map(i => ({ side: 1, zone: z, i }))); $('#prompt').innerHTML = TOUCH ? `${MOBILE ? 'Tap a lit zone' : 'Choose a zone'} for <b>${esc(nameOfU(o.u))}</b> <button class="pcx" id="zCancel">Cancel</button>` : `Choose a zone for <b>${esc(nameOfU(o.u))}</b> <span class="key">Esc</span> Cancel`; if ($('#zCancel')) $('#zCancel').onclick = e => { e.stopPropagation(); cancelZone(); }; S.play('click'); return; }
    if (free.length === 1) return send([o.key], { u: o.u, to: z, zi: free[0] });
  }
  send([o.key]);
}
// a monster Special Summoned to the opponent's field (Lava Golem): the game's own zone step lit YOUR zones, so it looked like it could only
// come out on your side (a player's report R-1303, 2026-12-06); skip it and the engine asks for a zone on their side (or places it, zone pick off)
const toOppField = u => { const h = D.disp.p[0].hand.find(x => x.u === u), r = h && rec(D.fmt, h.id); return !!r && /Special Summon(ed| this card)? \(from your hand\) (to|on) your opponent's (field|side of the field)/i.test(r.ps || r.tx || ''); };
function zoneFor(o) {
  if (o.kind === 'sp' && toOppField(o.u)) return null;
  // a Tribute Summon picks its zone too, after its Tributes (Zack, 2026-12-07: "all duel mechanic need to be able to select any open zone for a tribute/special/synchro summon"); the label test only keeps effects named 'Tribute ...' out
  if ((V192 && ['ns', 'set'].includes(o.kind)) || (['ns', 'set', 'sp', 'syn', 'cf'].includes(o.kind) && !/Tribute/.test(o.label))) return 'm';   // the Tribute zone pick is 1.92 (off on live until it ships)
  const h = D.disp.p[0].hand.find(x => x.u === o.u); const r = h && rec(D.fmt, h.id);
  if (r && ['spell', 'trap'].includes(r.k) && r.sub !== 'Field' && (o.kind === 'setst' || o.kind === 'act')) return 'st';
  return null;
}
function placeInZone(zn) { const zm = D.zoneMode;
  if (zm && zm.spots) { const o = zm.spots.find(x => (x.spot.side === 0 ? 1 : -1) === zn.side && x.spot.z === zn.zone && x.spot.i === zn.i); if (!o) return;
    table.lightZones([]); $('#hand').classList.remove('low'); D.zoneMode = null; $('#s-duel').classList.remove('spotpick'); return send([o.key]); }
  if (!zm || zn.side !== 1 || zn.zone !== zm.z || (zm.free && !zm.free.includes(zn.i))) return; table.lightZones([]); $('#hand').classList.remove('low'); D.zoneMode = null;
  if (zm.keys) { D.zoneKeep = { u: zm.u, to: zm.z, zi: zn.i }; return send(zm.keys, D.zoneKeep); }
  send([zm.o.key], { u: zm.o.u, to: zm.z, zi: zn.i }); }
/* Pay the cost first, then pick the zone (a player's ask, Dec 3): a Special Summon that asks for a cost (the card to banish, Tribute or
   discard) is sent without a zone; once the cost is picked the lit zones come up, and the zone rides along with the cost answer (and any
   further picks for the same summon), since the core places the card after its cost */
let costN = 0; const costWait = new Map();
function peekCost(keys) { const id = ++costN; return new Promise(res => { costWait.set(id, res); W.postMessage({ type: 'costpeek', id, keys }); setTimeout(() => { if (costWait.has(id)) { costWait.delete(id); res(false); } }, 4000); }); }
function zoneAfterCost(keys) {
  const za = D.zoneAfter; D.zoneAfter = null; const P = D.view.p[0], left = new Set((za.gone || []).map(k => +String(k).replace(/^u/, ''))), free = P[za.z].map((c, i) => c && !left.has(c.u) ? -1 : i).filter(i => i >= 0);   // gone: Synchro materials, whose zones open as they leave
  if (free.length <= 1 || SET.zonePick === false) { const zi = [2, 1, 3, 0, 4].find(i => free.includes(i)); D.zoneKeep = { u: za.u, to: za.z, zi: zi != null ? zi : free[0] }; return send(keys, D.zoneKeep); }
  $$('#layer > .veil, #layer > .pn.dlg, #layer .keepbar').forEach(e => e.remove());   // the cost pick's window goes while the zones light
  $('#hand').classList.add('low'); D.zoneMode = { keys, u: za.u, z: za.z, o: { key: keys[0], u: za.u }, free }; table.lightZones(free.map(i => ({ side: 1, zone: za.z, i })));
  $('#prompt').innerHTML = `${TOUCH ? (MOBILE ? 'Tap a lit zone' : 'Choose a zone') : 'Choose a zone'} for <b>${esc(nameOfU(za.u))}</b>`; S.play('click');
}
// attack targeting: the monsters it can attack glow on the board; tapping one attacks it, tapping anything else cancels
function atkTarget(o) {
  D.atkMode = { u: o.u, os: o.atk }; S.play('click');
  for (const a of o.atk) table.glow(a.t, 0xff5a3c); table.prefer = new Set(o.atk.map(a => a.t));
  $('#prompt').innerHTML = `${TOUCH ? 'Tap' : 'Click'} a monster to attack with <b>${esc(nameOfU(o.u))}</b> <button class="pcx" id="aCancel">Cancel</button>`;
  const c = $('#aCancel'); if (c) c.onclick = e => { e.stopPropagation(); cancelAtk(); }; keyLabels();
}
function cancelAtk() { if (!D.atkMode) return; D.atkMode = null; S.play('click'); setPrompt(D.prompt); }
function cancelZone() { if (D.zoneMode && (D.zoneMode.spots || D.zoneMode.keys)) return;   // a Special Summon's zone pick has no Cancel, nor one picked after its cost or materials (the cost is already chosen; cancelling left the pick half-open)
  $('#hand').classList.remove('low'); D.zoneMode = null; table.lightZones([]); S.play('click'); promptIdle(D.prompt); }
/* ATK and DEF under the name in the card menu (R-1220, R-1248; Hotfix v730): a monster's current stats on the field, its printed stats
   in the hand or a pile; nothing for Spells, Traps or a face-down monster the player can't see */
function menuStats(u) {
  let c = findU(u), r = null, atk, def;
  if (c) { const mine = D.view.p[0].m.includes(c); if (!c.up && !mine) return ''; r = rec(D.fmt, c.id); atk = c.up && c.atk != null ? c.atk : r && r.atk; def = c.up && c.def != null ? c.def : r && r.def; }
  else { const h = D.disp.p[0].hand.find(x => x.u === u) || PILEKINDS.flatMap(k => D.view.p[0][k] || []).find(x => x.u === u); r = h && rec(D.fmt, h.id); atk = r && r.atk; def = r && r.def; }
  if (!r || !isMon(r)) return '';
  return `<div class="stl mpstl"><b class="sa">ATK ${esc(atk ?? '?')}</b><b class="sd">DEF ${esc(def ?? '?')}</b></div>`;
}
function nameOfU(u) { const h = D.disp.p[0].hand.find(x => x.u === u); const r = h ? rec(D.fmt, h.id) : null; if (r) return r.n; const c = findU(u); const r2 = c && rec(D.fmt, c.id); if (r2) return r2.n; for (const k of PILEKINDS) for (const x of D.view.p[0][k]) if (x.u === u) return (rec(D.fmt, x.id) || {}).n || 'card'; return 'this card'; }
// the duel's own stats (damage, summons...) at each of your plays, so Rewind and Undo put them back too (a player's report, 2026-12-01)
const statSnap = st => ({ ...st, mvp: new Map(st.mvp) });
function send(keys, pz) { if (!D.prompt) return;
  // a key the open choice doesn't have (a stale tap) is dropped, never sent: the engine ignores it and the screen would wait forever (R-1178)
  if (Array.isArray(D.prompt.opts) && D.prompt.opts.length && !keys.every(k => D.prompt.opts.some(o => o.key === k) || (D.prompt.unpick || []).some(o => o.key === k) || (k === 'cancel' && D.prompt.cancel))) { console.warn('dropped a stale action', keys); return; }
  if (!pz && D.prompt.type === 'pick') { if (D.zoneAfter && !D.zaMore) { const za = D.zoneAfter; return peekCost(keys).then(more => { if (!D || D.zoneAfter !== za) return; if (za.gone) za.gone.push(...keys); if (more) { D.zaMore = true; send(keys); D.zaMore = false; } else zoneAfterCost(keys); }); } if (D.zoneKeep) pz = D.zoneKeep; }
  else if (!pz && D.zoneKeep && (D.prompt.type === 'choose' || D.prompt.type === 'yesno')) pz = D.zoneKeep;   // the position choice comes before the card is placed
  else if (D.prompt.type !== 'pick') { D.zoneAfter = null; D.zoneKeep = null; } /* Undo one pass (a player's video, Dec 5): a pass you chose yourself (the Pass button or Space, never an automatic one) is its own undo step */
  const up = !RP && D.prompt.type === 'respond' && keys[0] === 'pass' && !!D.userPass; D.userPass = false;
  if (!RP && (D.prompt.type === 'idle' || up || (D.prompt.type === 'respond' && keys[0] !== 'pass'))) (D.statMarks = D.statMarks || []).push(statSnap(D.stats)); S.play('click'); clearInteract(); D.prompt = null; D.upPr = null; setPrompt(null); undoButton(); phaseTrack(); W.postMessage({ type: 'act', keys, pz: pz || null, ...(up ? { up: 1 } : {}) }); }

// the phase dial
$('#dial').onclick = e => {
  e.stopPropagation(); if (!D || !D.prompt) return;
  const ph = D.prompt.opts.filter(o => o.kind === 'phase'); if (!ph.length) { S.play('error'); return; }
  closeMenu(); S.play('click');
  const m = document.createElement('div'); m.className = 'dial-menu'; m.id = 'amenu';
  const r = $('#dial'); if (MOBILE) m.classList.add('mrow'); else { m.style.left = (parseFloat(r.style.left) - 120) + 'px'; m.style.top = (parseFloat(r.style.top) + 70) + 'px'; }
  m.innerHTML = ph.map(o => `<button class="gb sm" data-k="${o.key}"><svg><use href="#${o.key === 'bp' ? 'i-swords' : 'i-end'}"/></svg>${esc(o.label)}<span class="key">${keyTag(o.key === 'bp' ? 'bp' : 'end')}</span><span class="shine"></span></button>`).join('');
  m.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) send([b.dataset.k]); };
  $('#layer').appendChild(m);
};
function duelKey(e) {
  // Enter or Esc on the end-of-duel bar presses its main key: Side Deck in the middle of a match, else See results (a player's report, 2026-12-02: Enter after game 1 ended the match)
  if (D && D.over && $('#postBar') && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); const k = $('#postBar .gb.pri'); return k ? k.click() : goResults(); }
  const pr = D && D.prompt;
  if (HKOFF() && e.key !== 'Escape') return;
  // an open card menu reads its numbers before any duel key, so a number given to another action never steals a menu pick
  if (D && D.menu && D.prompt && /^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { const o = D.menu.os[+e.key - 1]; if (o) { e.preventDefault(); return choose(o); } }
  if (e.key === 'Escape' && whyClose()) return; if (keyIs(e, 'why') && D && D.menu && D.menu.why) { e.preventDefault(); return whyOpen(D.menu.why); }
  if (e.key === 'Escape' && closeDeckList()) return; if (keyIs(e, 'hint')) return askHint(); if (keyIs(e, 'pause') && D && cur === 'duel') return togglePause(); if (keyIs(e, 'sort') && D && cur === 'duel') return sortHand(); if (D && D.view && cur === 'duel' && !$('.dlg') && keyIs(e, 'gy')) return pileView(e.shiftKey ? 1 : 0, 'gy'); if (D && D.view && cur === 'duel' && !$('.dlg') && keyIs(e, 'xd')) return pileView(0, 'extra'); if (SET.undo && keyIs(e, 'undo')) return askUndo();
  if (!pr) return;
  if (e.key === 'Escape') { if (closeDeckList()) return; if (closeDuelMenu()) return; if (D.zoneMode) return cancelZone(); if (D.atkMode) return cancelAtk(); if ($("#amenu")) return closeMenu(); return duelMenu(); }
  if (pr.type === 'respond' && (keyIs(e, 'pass') || keyIs(e, 'confirm'))) { e.preventDefault(); D.userPass = true; return send(['pass']); }
  if (pr.type === 'yesno' && SPACE(e, 'yes') && !$('.askd')) { e.preventDefault(); return send(['y']); }
  if (pr.type === 'yesno' && (keyIs(e, 'yes') || keyIs(e, 'no'))) return send([keyIs(e, 'yes') ? 'y' : 'n']);
  if (pr.type === 'choose' && SPACE(e, 'pos') && !$('.askd')) { const o = pr.opts.find(x => x.label === 'Attack Position'); if (o) { e.preventDefault(); return send([o.key]); } }
  if (pr.type === 'idle' && keyIs(e, 'next')) { const k = nextPhaseKey(); if (k) { e.preventDefault(); return send([k]); } }
  if (pr.type === 'idle') { const k = keyIs(e, 'bp') ? 'bp' : keyIs(e, 'end') ? (pr.opts.some(o => o.key === 'endbp') ? 'endbp' : 'end') : keyIs(e, 'mp2') && D.phase === 'battle' ? 'endbp' : null; if (k && pr.opts.some(o => o.key === k)) return send([k]); }
  if (D.menu && (keyIs(e, 'attack') || SPACE(e, 'atk'))) { const o = D.menu.os.find(x => x.kind === 'atk'); if (o) { e.preventDefault(); return choose(o); } }
  if (D.menu && SPACE(e, 'act')) { const o = D.menu.os.find(x => x.kind === 'act'); if (o) { e.preventDefault(); return choose(o); } }
  if (D.menu && /^[1-9]$/.test(e.key)) { const o = D.menu.os[+e.key - 1]; if (o) return choose(o); }
  // the Play now / Respond box: its numbered keys pick its cards (before the hand keys, which share 1-9)
  if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { const b = [...document.querySelectorAll('#layer .amenu.respond:not(.keepbar) [data-k]:not([data-k="pass"])')][+e.key - 1]; if (b) { e.preventDefault(); return b.click(); } }
  if (cardKey(e)) return;
  if (keyIs(e, 'confirm') || SPACE(e, 'ok')) { const ok = $('#layer [data-ok]'); if (ok && !ok.disabled) { e.preventDefault(); ok.click(); } }
}

/* ---------- tools ---------- */
$('#tHint').onclick = askHint;
/* undo (Zack, 2026-11-29, a player's request; off by default, Settings > Undo): takes back your last choice and everything after it */
$('#tUndo').onclick = askUndo;
const CHAINS = [['auto', 'Auto', 'Asks when the computer summons, attacks or activates a card, and at its Battle and End Phase. Not after your own plays.'], ['on', 'On', 'Asks at every chance, after your own plays too (how it worked before).'], ['off', 'Off', 'Never asks. Hold the board to stop at your next chance.']];
function chainButton() { const b = $('#tChain'); if (!b) return; if (!V192) { b.remove(); return; } const c = CHAINS.find(x => x[0] === (SET.chain || 'auto')) || CHAINS[0]; b.querySelector('.lbl').textContent = 'Chain: ' + c[1]; b.classList.toggle('chon', c[0] !== 'auto'); }
$('#tChain').onclick = e => { e.stopPropagation(); const cur = SET.chain || 'auto', set = k => { SET.chain = k; saveSet(); S.play('click'); chainButton(); const c = CHAINS.find(x => x[0] === k); toast(`Chain: ${c[1]}. ${c[2]}`); };
  if (MOBILE) return phoneMenu('When to ask you to respond', CHAINS.map(x => [x[0], x[0] === cur ? 'check' : 'link2', x[1], x[2]]), set);
  mdPop('When to ask you to respond', CHAINS.map(x => [x[0], x[0] === cur ? 'check' : 'link2', `<b>${x[1]}</b><small class="chdesc">${x[2]}</small>`]), $('#tChain'), set, 300); };
chainButton();
// hold the board (empty space, not a card or a key) for 0.4 s: the duel stops at your next chance to respond, in every Chain setting
function holdChip() { let c = $('#holdChip'); const on = D && D.holdStop && !D.over;
  if (!on) { if (c) c.remove(); return; } if (!c) { c = document.createElement('div'); c.id = 'holdChip'; c.className = 'pn holdchip'; $('#s-duel').appendChild(c);
    c.onclick = () => { D.holdStop = false; S.play('click'); holdChip(); }; }
  c.innerHTML = '<svg><use href="#i-pause"/></svg><span>Stopping at your next chance</span><b>Cancel</b>'; }
{ let ht = null, hx = 0, hy = 0, ring = null; const stopH = () => { clearTimeout(ht); ht = null; if (ring) { ring.remove(); ring = null; } };
  $('#s-duel').addEventListener('pointerdown', e => { if (!V192 || !D || D.over || RP || (e.button && e.button !== 0)) return; const cpuTurn = D.tp === 1;   // on the computer's turn a hold anywhere stops (holding a card still opens it too; Zack held Griggle, 2026-12-08)
    if (e.target.closest(cpuTurn ? 'button, .pn, input, a, [data-k]' : 'button, .pn, #hand, .hc, input, a, [data-k]')) return;
    { const h = table && table.pickAt ? table.pickAt(e) : null; if (!cpuTurn && h != null && (typeof h !== 'object' || h.u != null || h.pile)) return; }   // a card or a pile opens its own menu; an empty zone or the mat holds
    hx = e.clientX; hy = e.clientY; stopH();
    const r = stage.getBoundingClientRect(); ring = document.createElement('div'); ring.className = 'holdring'; Object.assign(ring.style, { left: ((hx - r.left) / scale) + 'px', top: ((hy - r.top) / scale) + 'px' }); $('#s-duel').appendChild(ring);
    ht = setTimeout(() => { stopH(); D.holdStop = true; S.play('click'); if (navigator.vibrate) navigator.vibrate(15); holdChip(); }, 400); }, true);   // capture: the table's own handlers stop the event
  addEventListener('pointermove', e => { if (ht && Math.hypot(e.clientX - hx, e.clientY - hy) > 14) stopH(); });
  addEventListener('pointerup', () => { if (ht) stopH(); }); addEventListener('pointercancel', () => { if (ht) stopH(); }); }
function undoButton() { const b = $('#tUndo'); if (!b) return; const uk = b.querySelector('.key'); if (uk) uk.textContent = keyTag('undo'); b.title = `Undo your last play (${keyTag('undo')})`; b.hidden = !(SET.undo || (D && D.practice)) || !!RP; b.disabled = !(D && D.canUndo && D.prompt && !D.busy && !D.over); }
async function askUndo() {
  if (!(SET.undo || (D && D.practice)) || !D || D.over || RP) return; if (!D.canUndo || !D.prompt || D.busy) { S.play('error'); return; }
  if (SET.undo === 'ask') { const myD = D; if (!(await ask('Take back your last play? Everything after it is undone too.', 'Undo'))) return; if (D !== myD || !D.canUndo || !D.prompt || D.busy) return; }   // Zack, 2026-11-29: an "are you sure?" option
  S.play('click'); D.undos = (D.undos || 0) + 1; D.canUndo = false; if (D.statMarks && D.statMarks.length) D.stats = D.statMarks.pop(); undoButton(); W.postMessage({ type: 'undo' });
}
/* the speed key opens a small menu of the four speeds (a player's video, 2026-12-03: cycling "accidentally go[es] to instant and then miss[es]
   more stuff"); the current one is checked, a click picks it and closes the menu */
function speedMenu() { let m = $('#spdMenu'); if (m) { m.remove(); return; } S.play('click');
  m = document.createElement('div'); m.id = 'spdMenu'; m.className = 'pn spdmenu';
  const NAMES = { relaxed: ['Relaxed', 'Time to follow every play'], normal: ['Normal', 'The usual pace'], fast: ['Fast', 'Quick moves, short pauses'], instant: ['Instant', 'No animations'] };
  m.innerHTML = `<div class="k">Duel speed</div>` + Object.keys(NAMES).map(k => `<button class="${SET.speed === k ? 'on' : ''}" data-sp="${k}"><b>${NAMES[k][0]}</b><small>${NAMES[k][1]}</small>${SET.speed === k ? '<svg><use href="#i-check"/></svg>' : ''}</button>`).join('');
  const b = $('#tSpeed'), sr = stage.getBoundingClientRect(), r = b.getBoundingClientRect();
  m.style.right = Math.max(12, (sr.right - r.right) / scale) + 'px'; m.style.bottom = ((sr.bottom - r.top) / scale + 10) + 'px';
  $('#layer').appendChild(m);
  m.onclick = e => { const x = e.target.closest('[data-sp]'); if (!x) return; SET.speed = x.dataset.sp; saveSet(); table.speed = SPEED[SET.speed]; S.play('click'); m.remove(); toast('Duel speed: ' + NAMES[SET.speed][0]); };
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!e.target.closest('#spdMenu, #tSpeed')) { const mm = $('#spdMenu'); if (mm) mm.remove(); } document.removeEventListener('pointerdown', off, true); }, true), 0); }
$('#tSpeed').onclick = speedMenu;
/* Pause (a player's ask, 2026-12-03: "playing on fast mode... a pause button/key might be nice, so you can pause and read cards and actions"):
   a Pause key (P), at every speed since a later video, holds the duel between moves; cards can still be read while paused. Resume with the key or P again. */
let PAUSED = false, pauseWake = null;
function pauseGate() { return PAUSED ? new Promise(r => { pauseWake = r; }) : null; }
/* frozen-screen safety net (Zack, 2026-12-06: "Yes, build it", after two reports R-1268 Android and R-1270 iPhone where the duel itself
   was fine and waiting on the player, but the screen stopped answering). The duel is saved after every update (lrplay:resume), so the
   board can always be redrawn from it: automatically when a batch of plays has been stuck on one step for 15 s while the page is in
   view (an animation that never finished), and by hand from the duel menu (Fix a frozen screen). Reports carry what the screen was doing. */
function screenState() { if (!D) return null; const el = document.elementFromPoint(innerWidth / 2, innerHeight * 0.6);
  return { busy: !!D.busy, stuck: D.busy && D.beat ? Math.round((Date.now() - D.beat) / 1000) : 0, q: D.q ? D.q.length : 0, ev: D.lastEv || '', prompt: D.prompt ? D.prompt.type : '', paused: !!PAUSED,
    veils: document.querySelectorAll('.veil').length, top: el ? (el.id || el.className || el.tagName).toString().slice(0, 40) : '', table: !!table, fixed: D.fixes || 0, hidden: document.hidden }; }
async function fixScreen(auto) { const r = readResume(); if (!D || D.over || RP || D.practice || !r) { if (!auto) toast("Couldn't redraw this duel. Reload the game to pick it back up."); return false; }
  const n = (D.fixes || 0) + 1; closeDuelMenu(); if (PAUSED) togglePause(false);
  await resumeDuel(r); if (D) D.fixes = n; toast(auto ? 'The screen got stuck, so the board was redrawn. Your duel picks up where it was.' : 'Board redrawn. Your duel picks up where it was.'); return true; }
// waiting on the player (Start turn bar, Confirm computer plays OK, any open window) is never a frozen screen: the clock restarts then
setInterval(() => { if (cur !== 'duel' || !D || !D.busy || D.over || RP || PAUSED || document.hidden || !D.beat) return;
  if (document.querySelector('#stWait, .cpuok, .dlg, .askd, #amenu')) { D.beat = Date.now(); return; }
  if (Date.now() - D.beat > 15000 && (D.fixes || 0) < 3) { D.beat = Date.now(); fixScreen(true); } }, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && D) D.beat = Date.now(); });   // time in the background doesn't count as stuck
function pauseKey() { const b = $('#tPause'); if (!b) return; b.hidden = false; }   // at every speed (the player's video: "I'm on normal... a pause might be nice")
function togglePause(force) { const on = force != null ? force : !PAUSED; if (on === PAUSED) return; PAUSED = on; S.play('click');
  const b = $('#tPause'); if (b) { b.classList.toggle('pz', on); b.title = on ? 'Resume the duel (P)' : 'Pause the duel (P)'; b.querySelector('use').setAttribute('href', on ? '#i-play' : '#i-pause'); }
  $('#s-duel').classList.toggle('paused', on); let pl = $('#pausePlate');
  if (on && !pl) { pl = document.createElement('div'); pl.id = 'pausePlate'; pl.innerHTML = `<b>Paused</b><span>${MOBILE ? 'Tap Resume to carry on' : 'Press P or the play key to carry on'}</span>`; $('#layer').appendChild(pl); }
  if (!on) { if (pl) pl.remove(); if (pauseWake) { const w = pauseWake; pauseWake = null; w(); } pauseKey(); } }
$('#tPause').onclick = () => togglePause();
$('#tSort').onclick = () => sortHand();
const soundIcon = () => $('#tSound use').setAttribute('href', SET.muted ? '#i-mute' : '#i-sound');
$('#tSound').onclick = () => { SET.muted = !SET.muted; S.setMuted(SET.muted); saveSet(); soundIcon(); S.play('click'); }; soundIcon();
$('#tLog').onclick = () => {
  const old = $('#logp'); if (old) { old.remove(); return; } S.play('click');
  const p = document.createElement('div'); p.className = 'pn logp'; p.id = 'logp';
  p.innerHTML = `<button class="gb sm ico x" data-x title="Close"><svg><use href="#i-x"/></svg><span class="shine"></span></button><div class="ph">Duel log</div><div class="lines">${D.log.map(l => `<div class="${/^— Turn/.test(l) ? 'turn' : ''}">${esc(l)}</div>`).join('')}</div>`;
  $('#layer').appendChild(p); const ln = p.querySelector('.lines'); ln.scrollTop = ln.scrollHeight;
  p.querySelector('[data-x]').onclick = () => { p.remove(); S.play('click'); };
};
// the duel menu (Zack, 2026-11-24: "a menu/settings/quit option in the duel... adjust settings and quit to main menu during a game. will ask if youre sure")
// Restart keeps a best-of-three match going (a player's report, 2026-12-06): it replays the current game with the same decks and
// match score; game 2 and 3 keep who goes first. Without match, startDuel dropped the match and the duel became a single game.
function restartSetup() { const m = MATCH && typeof MATCH === 'object' && !MATCH.done; return { fmt: D.fmt, you: D.youDeck, cpu: D.cpuDeck, ...(m ? { match: true, ...(MATCH.game > 1 ? { first: D.first } : {}) } : {}) }; }
function duelMenu() {
  if ($('#pauseMenu')) return closeDuelMenu();
  if ($('#amenu')) closeMenu();   // a card's action menu sat over the Esc menu (a player's report, 2026-12-06)
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.id = 'pauseVeil'; const dl = document.createElement('div'); dl.className = 'pn dlg pmenu'; dl.id = 'pauseMenu';
  const rows = () => SETROWS.map((r, i) => [r, i]).filter(([r]) => !r.open).map(([r, i]) => { const v2 = SET[r.k] != null ? SET[r.k] : r.vals[0];
    const val = r.blocks ? `<span class="blocks">${r.vals.slice(1).map(x => `<i class="${x <= v2 ? 'f' : ''}"></i>`).join('')}</span><span class="vn">${v2}</span>` : `<span class="vt">${capV(r.lab(v2))}</span>`;
    return `<div class="vrow${r.short ? ' hasub' : ''}" data-i="${i}"><span>${r.name}${r.short ? `<small class="vsub">${esc(r.short)}</small>` : ''}</span><span class="dots"></span><span class="val"><span class="arr" data-d="-1"><svg><use href="#i-tl"/></svg></span>${val}<span class="arr" data-d="1"><svg><use href="#i-tr"/></svg></span></span></div>`; }).join('');
  const main = () => { if (D && D.practice) return prMenu(dl); dl.innerHTML = `<h3 class="disp">Menu</h3><div class="opts">
      <button class="gb wide pri" data-a="resume"><span class="lbl">Resume</span><span class="key">Esc</span><span class="shine"></span></button>
      ${MOBILE && V192 && hintLimit() !== 0 ? `<button class="gb wide" data-a="hint"${hintsLeft() ? '' : ' disabled'}><svg><use href="#i-bulb"/></svg><span class="lbl">Hint${hintLimit() === Infinity ? '' : ` (${hintsLeft()} left)`}</span><span class="shine"></span></button>` : ''}
      <button class="gb wide" data-a="settings"><svg><use href="#i-cog"/></svg><span class="lbl">Settings</span><span class="shine"></span></button>
      ${REPORT_URL ? '<button class="gb wide" data-a="report"><span class="lbl">Report a problem</span><span class="shine"></span></button>' : ''}
      <button class="gb wide" data-a="sort"><svg><use href="#i-sort"/></svg><span class="lbl">${D && D.sortNext === 'shuffle' ? 'Shuffle' : 'Sort'} my hand</span><span class="shine"></span></button>
      ${!MOBILE && (SET.minilog === false || SET.minilog === 'min') ? '<button class="gb wide" data-a="minilog"><span class="lbl">Show recent plays</span><span class="shine"></span></button>' : ''}
      <button class="gb wide" data-a="fixscreen"><span class="lbl">Fix a frozen screen</span><span class="shine"></span></button>
      <button class="gb wide" data-a="restart"><svg><use href="#i-redo"/></svg><span class="lbl">Restart duel</span><span class="shine"></span></button>
      <button class="gb wide" data-a="giveup"><span class="lbl">Give up the duel</span><span class="shine"></span></button>
      <button class="gb wide" data-a="home"><svg><use href="#i-home"/></svg><span class="lbl">Quit to main menu</span><span class="shine"></span></button></div>`; };
  const settings = () => { const ps = dl.querySelector('.pset'), st = ps ? ps.scrollTop : 0; dl.innerHTML = `<h3 class="disp">Settings</h3><div class="pset">${rows()}</div><div class="btns"><button class="gb" data-a="back"><svg><use href="#i-back"/></svg>Back<span class="shine"></span></button>${TOUCH ? '' : '<button class="gb" data-a="keys">Duel keys<span class="shine"></span></button>'}</div>`; const p2 = dl.querySelector('.pset'); if (p2) p2.scrollTop = st; };
  main(); $('#layer').append(v, dl); v.onclick = closeDuelMenu;
  dl.onclick = async e => {
    const ar = e.target.closest('[data-d]'), row = e.target.closest('[data-i]');
    if (ar && row) { changeSetting(+row.dataset.i, +ar.dataset.d); return settings(); }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'resume') return closeDuelMenu();
    if (a === 'sort') { closeDuelMenu(); return sortHand(); }
    if (a === 'hint') { closeDuelMenu(); return askHint(); }   // phones, 1.92: Hint moved from the bar to this menu (Zack, 2026-12-08)
    if (a === 'minilog') { SET.minilog = true; saveSet(); closeDuelMenu(); return miniLog(); }
    if (a === 'report') { closeDuelMenu(); return openReport(); }
    if (a === 'fixscreen') return fixScreen(false);
    if (a === 'settings') { S.play('click'); return settings(); }
    if (a === 'back') { S.play('click'); return main(); }
    if (a === 'keys') { closeDuelMenu(); return keysPicker(); }   // change keys mid-duel against the computer (a player's idea, Dec 5)
    if (a.startsWith('pr')) { closeDuelMenu(); return prMenuAct(a); }
    const live = D && !D.over;
    const confirm = async (q, y) => { if (!live) return true; dl.style.visibility = 'hidden'; const ok = await ask(q, y); dl.style.visibility = ''; return ok; };
    // Restart duel (a player's request, 2026-12-01: "concede and restart the game against the same deck without having to quit"): asks
    // first, counts as a loss like Give up, then a new duel with the same decks and level, no results screen
    if (a === 'restart') { if (!(await confirm('Restart with the same decks? This duel counts as a loss.', 'Restart'))) return; closeDuelMenu(); W.postMessage({ type: 'giveup' });
      if (live) endDuel({ winner: 1, why: 'You gave up and restarted.', restart: true }); else startDuel(null, restartSetup()); return; }
    if (a === 'giveup') { if (!(await confirm('Give up this duel? It counts as a loss.', 'Give up'))) return; closeDuelMenu(); W.postMessage({ type: 'giveup' }); endDuel({ winner: 1, why: 'You gave up.' }); }
    if (a === 'home') { if (!(await confirm('Quit to the main menu? This duel will end and won\'t be saved.', 'Quit'))) return; closeDuelMenu(); W.postMessage({ type: 'giveup' }); clearResume(); duelLive(false); D = null; show('title'); }
  };
}
function closeDuelMenu() { const a = $('#pauseMenu'), b = $('#pauseVeil'); if (a) { a.remove(); b && b.remove(); S.play('click'); return true; } return false; }
$('#tMenu').onclick = duelMenu;

/* the home screen's two cards change every day, like the website's monsters (Zack, 2026-11-29: "swaps out the home screen cards of the sim
   every day, swaps through goat and edison staples and iconic cards"): one Edison card in front, one Goat card behind, each walking
   through its list a day at a time in a fixed shuffled order (the same for everyone on a given day). A card without art in the game
   is skipped. */
const HOME_CARDS = {
  edison: ['Black Rose Dragon', 'Stardust Dragon', 'Brionac, Dragon of the Ice Barrier', 'Goyo Guardian', 'Colossal Fighter', 'Thought Ruler Archfiend', 'Red Dragon Archfiend', 'Dark Armed Dragon',
    'Blackwing - Kalut the Moon Shadow', 'Blackwing - Gale the Whirlwind', 'Blackwing - Shura the Blue Flame', 'Plaguespreader Zombie', 'Lonefire Blossom', 'Quickdraw Synchron', 'Gladiator Beast Gyzarus',
    'Gladiator Beast Bestiari', 'Judgment Dragon', 'Honest', 'Caius the Shadow Monarch', 'Elemental HERO Stratos', 'Dandylion', 'Debris Dragon', 'Solemn Judgment', 'Bottomless Trap Hole', 'Monster Reborn',
    'Allure of Darkness', 'Charge of the Light Brigade', 'Royal Oppression', 'Magical Android', 'Mist Wurm', 'Ally of Justice Catastor', 'Arcanite Magician', 'Krebons', 'Celestia, Lightsworn Angel', 'Elemental HERO Neos Alius'],
  goat: ['Black Luster Soldier - Envoy of the Beginning', 'Chaos Emperor Dragon - Envoy of the End', 'Jinzo', 'Breaker the Magical Warrior', 'Tribe-Infecting Virus', 'Sinister Serpent', 'Scapegoat', 'Thousand-Eyes Restrict',
    'Airknight Parshath', 'Magician of Faith', 'Sangan', 'Mirror Force', 'Torrential Tribute', 'Ring of Destruction', 'Call of the Haunted', 'Heavy Storm', 'Snatch Steal', 'Delinquent Duo', 'Graceful Charity',
    'Pot of Greed', 'Book of Moon', 'Nobleman of Crossout', 'Morphing Jar', 'Exiled Force', 'D.D. Warrior Lady', 'Spirit Reaper', 'Mystic Tomato', 'Dark Magician', 'Blue-Eyes White Dragon', 'Chaos Sorcerer',
    'Metamorphosis', 'Gearfried the Iron Knight', 'Dark Magician of Chaos', 'Zaborg the Thunder Monarch', 'Thunder Dragon', 'Premature Burial', 'Swords of Revealing Light', 'Raigeki Break', 'Monster Reborn'],
};
function homeCards() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  const pick = (f, salt) => { const F = self.FORMATS && self.FORMATS[f]; if (!F) return null; const by = new Map(F.cards.map(c => [c.n, c.id]));
    const ids = HOME_CARDS[f].map(n => by.get(n)).filter(Boolean); if (!ids.length) return null;
    let r = salt; const order = ids.map((id, i) => [id, (r = (r * 16807 + i) % 2147483647)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);   // a fixed shuffle
    return order[day % order.length]; };
  const set = (sel, id) => { const el = $(sel); if (el && id) el.style.backgroundImage = `url(${artUrl(id)})`; };
  set('#s-title .heroes .h1', pick('edison', 7)); set('#s-title .heroes .h2', pick('goat', 11));
}
homeCards();

/* the website's daily monsters behind the menus (css/site.css, js/bg-monsters.js) */
for (const bg of $$('.menubg')) (self.LR_BG_TODAY || []).forEach((src, i) => { const m = document.createElement('div'); m.className = 'rwm rwm' + i; const im = new Image(); im.alt = ''; im.decoding = 'async'; im.onerror = () => m.remove(); im.src = src; m.appendChild(im); bg.appendChild(m); });

/* ---------- report a problem (Zack, 2026-11-29) ----------
   Sends the duel itself (decks, seed, every move) so it can be replayed exactly, plus a note and an optional card. The receiver
   is play/server/report-worker.js on Cloudflare; with no address set, the buttons stay hidden. */
const REPORT_URL = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('report')) || 'https://learn-retro-report.brawlzerygo.workers.dev';
{ const b = $('#resReport'); if (b) { b.hidden = !REPORT_URL; b.onclick = () => openReport(); } }
// the results screen's replay keys (1.89): the replay is saved a moment after the duel ends, so each key waits for it
{ const go = async (k, tries = 0) => { const id = D && D.recId; if (!id) return; const r = await rpGet(id); if (!r) { if (tries < 6) return setTimeout(() => go(k, tries + 1), 300); return toast('This duel has no replay.'); }
    if (k === 'w') watchReplay(id, 'results'); else if (k === 's') rpShare(r); else rpDownload(r); };
  const w = $('#resWatch'), sh = $('#resShare'), dl = $('#resDl'); if (w) w.onclick = () => go('w'); if (sh) sh.onclick = () => go('s'); if (dl) dl.onclick = () => go('d'); }
// saved duels (Zack, 2026-11-29: "yes build it with the random id"): every finished duel goes to the same Worker (POST /duel) unless
// (Zack, 2026-11-29: "if its on, we get their duels and random id, but if its off, no random id"): Settings > Link my duels adds pid,
// a random id made once in this browser, so one player's duels can be read together; off sends the duel with no id and forgets the id
// local copies (tests, recordings) only save to a local receiver given with ?report=, never to the live one
// the installed app (home screen): a class for the few places it differs from the browser (the status bar sits over the page)
if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true) stage.classList.add('pwa');
const SAVE_OK = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !!new URLSearchParams(location.search).get('report');
function playerId() { let id = localStorage.getItem('lrplay:pid'); if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); localStorage.setItem('lrplay:pid', id); } return id; }
/* XP (1.90, js/ranks.js): what the duel's XP needs, tracked as it's played (D.xpt) and sent with the saved duel as xpf; the server counts it */
function xpTrack(o) { return { lost: 0, min: 8000, tStart: 8000, bigTurn: -1, ...(o || {}) }; }
const xpKey = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 24).replace(/[^a-z0-9]/gi, 'x'); };
function xpFacts(over) {
  const t = D.xpt || xpTrack(), win = over.winner === 0, y = D.youDeck || {}, why = over.why || '';
  // v2 (1.92): the format and every mode the duel counts for (a board each); source is cpu here, only the online server writes online duels
  const modes = [y.kind === 'Sealed' || y.sealed ? 'sealed' : y.draft ? 'draft' : y.kind === 'Random' || y.kind === 'Jank' ? 'random' : '', D.rule === 'nobanlist' ? 'nobanlist' : '', D.lp0 === 4000 ? 'rapid' : ''].filter(Boolean);
  const yourTurns = D.first === 0 ? Math.ceil(D.turn / 2) : Math.floor(D.turn / 2);
  const q = new URLSearchParams(location.search), practice = q.has('board') || q.has('demo') || AUTO || !!D.practice;
  return { result: win ? 'win' : over.winner === -1 ? 'draw' : 'loss', gaveUp: /gave up/i.test(why), level: SEL.level, fmt: D.fmt, modes, source: 'cpu', practice,
    undos: D.undos || 0, hints: D.hintsUsed || 0, lpLost: t.lost, minLp: t.min, yourTurns,
    alt: win && !!why && !/0 LP|couldn't draw|gave up/i.test(why),
    second: D.first !== 0, turn: D.turn || 0, lpLeft: Math.max(0, D.lp[0] || 0) };
}
function saveDuel(data) {
  const over = D && D.saveOver; if (!over) return; D.saveOver = null;
  const xh = D.xpH, xpf = D.xpf; D.xpH = null;
  storeReplay(data, D.recId, over); if (!REPORT_URL || !SAVE_OK) { if (xh) xh.claim(null); return; }
  const body = { ...data, ...(D.explained ? { explained: D.explained } : {}), pid: SET.share !== false ? playerId() : '', level: SEL.level, result: over.winner === 0 ? 'win' : over.winner === -1 ? 'draw' : 'loss', why: over.why || '', device: PHONE ? 'phone' : TOUCH ? 'tablet' : 'web', ...(xpf ? { xpf } : {}) };
  // the saved duel's id lets a signed-in player's XP be counted on the server (js/ranks.js); xpf.xk proves the duel is theirs
  fetch(REPORT_URL + '/duel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: body.history.length < 2500 })
    .then(r => r.json()).then(j => { if (xh) xh.claim(j && j.id, xpf && xpf.xk); }).catch(() => { if (xh) xh.claim(null); });
}
function openReport() { if (!D || !REPORT_URL) return; S.play('click'); W.postMessage({ type: 'report' }); }
function seenCards() {
  const ids = [...D.seen];
  if (D.view) for (const P of D.view.p) for (const c of [...P.m, ...P.st, P.fz, ...P.gy, ...P.ban, ...P.hand]) if (c && c.id != null && /^\d+$/.test(String(c.id))) ids.push(+c.id);
  return [...new Set(ids.reverse())].filter(id => rec(D.fmt, id)).slice(0, 24);
}
function reportClose() { const v = $('#reportVeil'), p = $('#reportDlg'); if (v) v.remove(); if (p) p.remove(); }
// general (the home screen's Report a problem, Zack, 2026-11-30: "this should be a text box that allows them to type which then sends to cloudflare"):
// the same form with no card pick and no duel attached; the server stores it as a 'general' report
const BUG_CATS = ['Crash or freeze', 'Cards & rules', 'Screens', 'Decks & saving', 'Other'];
// the duel form's chips (Zack, 2026-12-01: "add 'crash' in the report a problem submission options"): sent as cat, beside the card pick
const DUEL_CATS = ['Crash or freeze', 'Cards & rules', 'Computer', 'Screens', 'Other'];
// My reports (Zack, 2026-12-04; game-design's spec): signed out, the home forms say where answers show, with a Sign in link
const rpSignLine = () => ACCTG.reports && ACCTG.signedIn && !ACCTG.signedIn() && ACCTG.signIn ? `<div class="mrsign"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><p><button class="mrlnk" type="button" data-r="signin">Sign in</button> to hear back on any device when it's fixed. Without signing in, answers show on this device only, in Profile, Reports.</p></div>` : '';
const rpSent = () => { if (!ACCTG.reports) return ''; setTimeout(() => ACCTG.reports.load(true), 800); return ' Our answer shows up in Profile, Reports.'; };
function reportForm(data, general, pre) {
  if ((!general && !D) || $('#reportDlg')) return;
  const v = document.createElement('div'); v.className = 'veil repveil'; v.id = 'reportVeil';
  const dl = document.createElement('div'); dl.className = 'pn dlg pmenu report repdlg'; dl.id = 'reportDlg';
  const cards = general ? [] : seenCards();
  // optional area chips on the home form only (Zack, 2026-11-30): they sort reports that come with no duel; "Crash or freeze" flags the
  // game-breaking ones. Sent in the card column, like an idea's category. The duel form sends the duel and a card pick instead.
  const chk = !pre;   // the rules check (option A, Dec 6): picking a card shows why it's locked, or its text and rulings, first
  /* round 2 (Zack approved, Dec 6; play/mockups/report-rules ?flow=after / ?flow=home): on the results screen a card pick replays the saved duel
     in the duel host and lists that card's key moments (momentsOf in worker.js); from the home screen, Cards & rules first asks Which duel?
     (the last 5 saved replays, or Not from a duel: a card search with text and rulings only), and a picked duel goes with the report */
  const after = !general && !!(D && D.over);
  let fmt = general ? SEL.fmt : D.fmt, duelData = after ? data : null, notDuel = false, duelRow = null, moms = [], pin = null; WHYF = null;
  const pickRow = cards.length ? `<label>Which card? <span class="opt">(optional)</span></label><div class="repcards">${cards.map(id => { const r = rec(D.fmt, id); return `<button class="repcard" data-card="${esc(r.n)}" data-cid="${id}" title="${esc(r.n)}"><i style="background-image:url(${artUrl(id)})"></i><span>${esc(r.n)}</span></button>`; }).join('')}</div>` : '';
  dl.innerHTML = `<h3 class="disp">Report a problem</h3>
    <div class="ideacats">${(general ? BUG_CATS : DUEL_CATS).map(c => `<button class="ideacat" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    ${chk ? '<div class="rduel" hidden></div><div class="rpick">' + (general ? '' : pickRow) + '</div><div class="rchk" hidden></div><div class="rchk1" hidden></div>' : ''}
    <div class="rwrite">${pre ? `<div class="wtold"><b>What the game told you</b><p>${esc(pre.said)}</p></div>` : ''}<label for="repText">${pre ? 'What did you expect instead?' : 'What went wrong?'}</label>
    <textarea id="repText" maxlength="600" rows="3" placeholder="${general ? 'Example: Pot of Greed didn\'t let me draw three cards' : 'Example: Mirror Force didn\'t destroy their attacking monster'}"></textarea>
    ${chk ? '' : pickRow}
    <p class="sub">Describe what happened and what you expected instead. ${general ? 'The report also includes the game version and your device type.' : 'The report also includes this duel\'s moves so we can replay it.'}</p>
    <p class="err" hidden></p>${general ? rpSignLine() : ''}
    <div class="btns"><button class="gb" data-r="cancel"><span class="lbl">Cancel</span><span class="shine"></span></button><button class="gb pri" data-r="send"><span class="lbl">Send report</span><span class="shine"></span></button></div></div>`;
  const where = cur === 'duel' && !general ? $('#layer') : stage; where.append(v, dl);
  phoneSheet(dl, reportClose);
  const ta = dl.querySelector('textarea'); ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') reportClose(); };
  if (!PHONE) setTimeout(() => ta.focus(), 60);
  v.onclick = reportClose;
  let card = '', cat = '', said = '', chkN = 0;
  /* the rules check (option A, Dec 6): a locked card shows the live Why (the engine's answer, as in the Why panel) with That explains it and
     Still wrong, report it; a card with nothing stopping it shows its text and Edison rulings. Still wrong folds the check into one line
     that's sent with the report. */
  const chkBox = dl.querySelector('.rchk'), chkOne = dl.querySelector('.rchk1'), wr = dl.querySelector('.rwrite');
  const rshow = mode => { if (!chk) return; chkBox.hidden = mode !== 'check'; chkOne.hidden = mode !== 'write' || !(said || pin); chkOne.classList.toggle('pinned', !!pin); wr.hidden = mode === 'check';
    const lab = wr.querySelector('label'), cb = wr.querySelector('[data-r=cancel]');
    lab.textContent = mode === 'write' && pin ? 'What should have happened?' : mode === 'write' && said ? 'What did you expect instead?' : 'What went wrong?';
    cb.dataset.r = mode === 'write' && (said || pin) ? 'back2' : 'cancel'; cb.querySelector('.lbl').textContent = mode === 'write' && (said || pin) ? 'Back' : 'Cancel';
    if (mode === 'write' && !PHONE) setTimeout(() => ta.focus(), 60); };
  const uOf = id => { if (!D) return null; const h = D.disp.p[0].hand.find(x => +x.id === id); if (h) return h.u; for (const [u, c] of table.cards || []) if (c && +c.id === id) return u; return null; };
  const rulesOf = async id => { if (fmt !== 'edison') return []; try { const r = await fetch(`data/rulings/edison/${id}.json?v=${CACHE_V || 0}`); if (!r.ok) return []; const j = await r.json(); return [...(j.ru || []), ...(j.rb || [])]; } catch (x) { return []; } };
  const rulesHTML = (id, list, open) => { const r = rec(fmt, id) || {}, kind = r.k === 'spell' ? 'Spell' : r.k === 'trap' ? 'Trap' : r.k === 'synchro' ? 'Synchro Monster' : r.k === 'fusion' ? 'Fusion Monster' : 'Monster';
    return `<div class="rcrul${open ? ' open' : ''}"><button class="rcrulh" type="button" data-rc="rules"><svg viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg><b>Card text and rulings</b>${list.length ? `<small>${plural(list.length, 'ruling')}</small>` : ''}<svg class="chev"><use href="#i-chev"/></svg></button>
      <div class="rcrulb"><div class="rctext"><i style="background-image:url(${artUrl(id)})"></i><div><small>${esc(r.n)} · ${kind}</small><p>${esc(cardText(fmt, r))}</p></div></div>
      ${list.length ? `<small class="rch">Rulings</small><ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div></div>`; };
  const rcheck = async id => {
    const n = ++chkN; said = ''; pin = null; if (id == null) { chkBox.hidden = true; chkOne.hidden = true; wr.hidden = false; rshow('none'); return; }
    if (duelData || notDuel) return rmoments(id, n);
    chkBox.hidden = false; wr.hidden = true; chkOne.hidden = true; chkBox.innerHTML = '<p class="rcwait">Checking the rules…</p>';
    const u = uOf(id), [res, list] = await Promise.all([u != null ? askWhy(u, true) : null, rulesOf(id)]); if (n !== chkN || !dl.isConnected) return;
    const nm = (rec(D.fmt, id) || {}).n || '';
    const locked = !!(res && whyLocked(res).length); chkBox.classList.toggle('plain', !locked);
    if (locked) { res.id = id; const steps = whySteps(res), { after } = whyAfter(res, steps);
      const art = x => { const aid = x.self ? id : x.by ? idAnyU(x.by.u) : id; return `<i class="wart" style="background-image:url(${aid != null ? artUrl(aid) : ''})"></i>`; };
      said = steps.map(x => x.t.replace(/<[^>]+>/g, '')).join(' ') + ' ' + after.replace(/<[^>]+>/g, '');
      chkBox.innerHTML = `<div class="rck"><span>${HELP_SVG}Rules check</span><small>Right now in this duel</small></div><h4>${whyTitle(res)}</h4>
        <ol class="wsteps">${steps.map((x, i) => `<li>${art(x)}<span class="wn">${i + 1}</span><p>${x.t}</p></li>`).join('')}</ol><p class="wafter">${after}</p>${rulesHTML(id, list, false)}`;
      chkOne.innerHTML = `${HELP_SVG}<p><b>Rules check:</b> ${steps[0] ? steps[0].t : esc(said)}</p><small>Sent with your report</small>`;
    } else {
      said = `Nothing was stopping ${nm}; the card text${list.length ? ' and rulings were' : ' was'} shown.`;
      chkBox.innerHTML = `<div class="rck"><span>${HELP_SVG}Card text and rulings</span></div><h4>Nothing is stopping <b>${esc(nm)}</b> right now.</h4><p class="rcsub">Here is how the card works.</p>${rulesHTML(id, list, true)}`;
      chkOne.innerHTML = `${HELP_SVG}<p><b>Rules check:</b> nothing was stopping <b>${esc(nm)}</b>; you read its text${list.length ? ' and rulings' : ''}.</p><small>Sent with your report</small>`;
    }
    chkBox.insertAdjacentHTML('beforeend', `<div class="btns"><button class="gb" data-rc="report"><svg><use href="#i-bug"/></svg><span class="lbl">Still wrong, report it</span><span class="shine"></span></button><button class="gb pri" data-rc="ok"><svg><use href="#i-check"/></svg><span class="lbl">That explains it</span><span class="shine"></span></button></div>`);
    rshow('check'); };
  const okBtns = () => `<div class="btns"><button class="gb" data-rc="report"><svg><use href="#i-bug"/></svg><span class="lbl">Still wrong, report it</span><span class="shine"></span></button><button class="gb pri" data-rc="ok"><svg><use href="#i-check"/></svg><span class="lbl">That explains it</span><span class="shine"></span></button></div>`;
  // one moment as a sentence (the worker sends facts; the words live here, like the Why panel's)
  const momText = x => { const B = t => `<b>${esc(t)}</b>`;
    if (x.k === 'act') return `${x.p === 0 ? 'You' : 'Your opponent'} activated ${B(x.n)}${x.cost ? ` and paid ${x.cost.n} Life Points (${x.cost.from} to ${x.cost.to})` : ''}.`;
    if (x.k === 'neg') return `${B(x.n)} was negated.`;
    if (x.k === 'stop') { const r = rec(fmt, x.tid) || {}; return x.act === 'atk' ? `${B(x.n)} stopped ${B(x.tgt)}${x.atk != null ? ` (${x.atk} ATK)` : r.atk != null ? ` (${r.atk} ATK)` : ''} from attacking.`
      : `${B(x.n)} stopped you from ${{ ns: 'summoning', set: 'Setting', sp: 'Special Summoning', syn: 'Synchro Summoning', act: 'activating', setst: 'Setting', pos: 'changing the position of', flip: 'flipping' }[x.act] || 'using'} ${B(x.tgt)}.`; }
    if (x.k === 'lock') { WHYF = fmt; const st = whySteps(x.res); return `You couldn't ${WHY_VERB[x.res.acts[0].act] || 'use'} ${B(x.n)}. ${st[0] ? st[0].t : ''}`; }
    return ''; };
  const PHN = { draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' };
  const chip = x => `<span class="mchip">Turn ${x.turn}${PHN[x.phase] ? ' · ' + PHN[x.phase] : ''}</span>`;
  const momArt = x => artUrl(x.k === 'stop' ? x.tid : x.res ? x.res.id : momId);
  let momId = null;
  const rmoments = async (id, n) => {
    momId = id; const nm = (rec(fmt, id) || {}).n || ''; chkBox.hidden = false; wr.hidden = true; chkOne.hidden = true; chkBox.classList.remove('plain');
    chkBox.innerHTML = notDuel ? '<p class="rcwait">Loading the card…</p>' : `<p class="rcwait"><span class="spin"></span>Checking your duel…</p>`;
    const [mm, list] = await Promise.all([notDuel ? null : askMoments(duelData, id), rulesOf(id)]); if (n !== chkN || !dl.isConnected) return;
    moms = mm && mm.list || [];
    if (mm && mm.ms != null) RPT_MS.push(mm.ms);
    if (moms.length) {
      said = moms.map(x => `Turn ${x.turn} ${PHN[x.phase] || x.phase}: ${momText(x).replace(/<[^>]+>/g, '')}`).join(' | ');
      chkBox.innerHTML = `<div class="rck"><span>${HELP_SVG}Duel replay</span><small>From your saved duel</small></div><h4>What happened with <b>${esc(nm)}</b></h4>
        <ol class="mlist">${moms.map((x, i) => `<li><i class="wart" style="background-image:url(${momArt(x)})"></i>${chip(x)}<p>${momText(x)}</p><button class="mwrong" type="button" data-pin="${i}">This one's wrong</button></li>`).join('')}</ol>${rulesHTML(id, list, false)}${okBtns()}`;
    } else {
      chkBox.classList.add('plain');
      said = notDuel ? `Not from a duel; the card text${list.length ? ' and rulings were' : ' was'} shown.` : `Nothing stood out for ${nm} in this duel; the card text${list.length ? ' and rulings were' : ' was'} shown.`;
      chkBox.innerHTML = `<div class="rck"><span>${HELP_SVG}Card text and rulings</span></div>${notDuel ? `<h4><b>${esc(nm)}</b></h4>` : `<h4>Nothing stood out for <b>${esc(nm)}</b> in this duel.</h4>`}<p class="rcsub">Here is how the card works.</p>${rulesHTML(id, list, true)}${okBtns()}`;
    }
    chkOne.innerHTML = `${HELP_SVG}<p><b>${moms.length ? 'Duel replay' : 'Card text'}:</b> ${moms.length ? momText(moms[0]) : `you read the text of <b>${esc(nm)}</b>.`}</p><small>Sent with your report</small>`;
    rshow('check'); };
  // Which duel? (home, Cards & rules): the last 5 saved replays, newest first, and Not from a duel
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`; };
  const duelBox = dl.querySelector('.rduel'), pickBox = dl.querySelector('.rpick');
  const resTag = r => `<em class="rres ${r.result}">${r.result === 'win' ? 'Won' : r.result === 'loss' ? 'Lost' : 'Draw'}</em>`;
  const duelFace = r => { const d = r.data && r.data.decks && r.data.decks[0], id = d && d.main && d.main[0]; return id != null ? artUrl(id) : ''; };
  const showDuels = async () => {
    const all = (await rpAll()).filter(r => r.data && r.data.engine === 'ygo').sort((a, b) => b.at - a.at).slice(0, 5); if (!dl.isConnected) return;
    duelData = null; notDuel = false; WHYF = null; card = ''; pickBox.innerHTML = ''; chkBox.hidden = true; chkOne.hidden = true; wr.hidden = true; duelBox.hidden = false;
    duelBox.innerHTML = `<label>Which duel?</label><div class="rdgrid">${all.map(r => `<button class="rdl" type="button" data-duel="${esc(r.id)}"><i style="background-image:url(${duelFace(r)})"></i><span><b>${esc(r.you)}</b><small>vs ${esc(levelName(r.level))}</small><small>${resTag(r)} ${ago(r.at)}</small></span></button>`).join('')}
      <button class="rdl nd" type="button" data-duel=""><i class="bk"><svg viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg></i><span><b>Not from a duel</b><small>Look up any card</small><small>Cards &amp; rules only</small></span></button></div>
      <p class="sub">${all.length ? 'Picking a duel sends its moves with your report, so we can replay it.' : 'No saved duels on this device yet. Pick Not from a duel to look up a card.'}</p>`;
    duelRow = all; };
  const pickDuel = async key => {
    const r = key ? duelRow.find(x => x.id === key) : null; card = ''; chkN++;
    if (r) { duelData = { ...r.data, v: r.data.v || 0 }; notDuel = false; fmt = r.fmt || r.data.format; WHYF = fmt;
      duelBox.innerHTML = `<div class="rdbar"><i style="background-image:url(${duelFace(r)})"></i><p><b>${esc(r.you)}</b> vs ${esc(levelName(r.level))} · ${resTag(r)} · ${ago(r.at)}</p><button class="mwrong" type="button" data-r="chg">Change</button></div>`;
      pickBox.innerHTML = '<p class="rcwait"><span class="spin"></span>Loading the duel…</p>'; chkBox.hidden = true; wr.hidden = true;
      const tok = duelData, mm = await askMoments(duelData, null); if (!dl.isConnected || duelData !== tok) return;
      const ids = (mm && mm.seen || []).filter(id => rec(fmt, id)).slice(0, 30);
      pickBox.innerHTML = ids.length ? `<label>Which card? <span class="opt">(optional)</span></label><div class="repcards">${ids.map(id => { const c = rec(fmt, id); return `<button class="repcard" data-card="${esc(c.n)}" data-cid="${id}" title="${esc(c.n)}"><i style="background-image:url(${artUrl(id)})"></i><span>${esc(c.n)}</span></button>`; }).join('')}</div>` : '';
      rshow('none'); wr.hidden = false; return; }
    duelData = null; notDuel = true; fmt = SEL.fmt; WHYF = null;
    duelBox.innerHTML = `<div class="rdbar nd"><p><b>Not from a duel</b> · cards and rules only</p><button class="mwrong" type="button" data-r="chg">Change</button></div>`;
    pickBox.innerHTML = `<label>Which card?</label><div class="rfind"><div class="fmtsw2">${['edison', 'goat'].map(f => `<button type="button" data-rf="${f}" class="${fmt === f ? 'on' : ''}">${f === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div><input type="search" placeholder="Search a card name" autocomplete="off"></div><div class="repcards rfres"></div>`;
    const inp = pickBox.querySelector('input'), out = pickBox.querySelector('.rfres');
    const find = () => { const q = inp.value.trim().toLowerCase(); if (q.length < 2) { out.innerHTML = ''; return; }
      const hits = FM[fmt].cards.filter(c => c.n.toLowerCase().includes(q)).sort((a, b) => a.n.toLowerCase().indexOf(q) - b.n.toLowerCase().indexOf(q)).slice(0, 12);
      out.innerHTML = hits.length ? hits.map(c => `<button class="repcard" data-card="${esc(c.n)}" data-cid="${c.id}" title="${esc(c.n)}"><i style="background-image:url(${artUrl(c.id)})"></i><span>${esc(c.n)}</span></button>`).join('') : `<p class="sub">No card matches.</p>`; };
    inp.oninput = find; inp.onkeydown = e => e.stopPropagation(); if (!PHONE) setTimeout(() => inp.focus(), 60);
    pickBox.querySelector('.fmtsw2').onclick = e => { const b = e.target.closest('[data-rf]'); if (!b) return; fmt = b.dataset.rf; pickBox.querySelectorAll('[data-rf]').forEach(x => x.classList.toggle('on', x === b)); find(); };
    rshow('none'); wr.hidden = false; };
  if (pre) { card = pre.card || ''; cat = 'Cards & rules'; dl.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x.dataset.cat === cat)); dl.querySelectorAll('[data-card]').forEach(x => x.classList.toggle('on', x.dataset.card === card)); }
  dl.onclick = async e => {
    const k = e.target.closest('[data-cat]');
    if (k) { cat = cat === k.dataset.cat ? '' : k.dataset.cat; dl.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x.dataset.cat === cat)); S.play('click');
      if (general && chk) { if (cat === 'Cards & rules') showDuels(); else { duelData = null; notDuel = false; card = ''; chkN++; duelBox.hidden = true; pickBox.innerHTML = ''; chkBox.hidden = true; chkOne.hidden = true; pin = null; rshow('none'); wr.hidden = false; } }
      return; }
    const dk = e.target.closest('[data-duel]'); if (dk) { S.play('click'); return pickDuel(dk.dataset.duel); }
    const pn = e.target.closest('[data-pin]'); if (pn) { S.play('click'); pin = moms[+pn.dataset.pin];
      chkOne.innerHTML = `<div class="mpin"><small>The moment you're reporting</small><div><i class="wart" style="background-image:url(${momArt(pin)})"></i><span>${chip(pin)}<p>${momText(pin)}</p></span></div></div>`; return rshow('write'); }
    const c = e.target.closest('[data-card]');
    if (c) { card = card === c.dataset.card ? '' : c.dataset.card; dl.querySelectorAll('[data-card]').forEach(x => x.classList.toggle('on', x.dataset.card === card)); if (chk) rcheck(card ? +c.dataset.cid : null); return S.play('click'); }
    const w = e.target.closest('[data-rc]');
    if (w) { S.play('click'); const k = w.dataset.rc;
      if (k === 'ok') { if (D && !general) D.explained = (D.explained || 0) + 1; return reportClose(); }   // That explains it: counted with the saved duel, no report
      if (k === 'report') { pin = null; return rshow('write'); }
      if (k === 'back') return rshow('check');
      if (k === 'rules') { const r = dl.querySelector('.rcrul'); if (r) r.classList.toggle('open'); return; } }
    const b = e.target.closest('[data-r]'); if (!b) return;
    if (b.dataset.r === 'back2') { S.play('click'); pin = null; return rshow('check'); }
    if (b.dataset.r === 'chg') { S.play('click'); return showDuels(); }
    if (b.dataset.r === 'cancel' || b.dataset.r === 'done') { S.play('click'); return reportClose(); }
    if (b.dataset.r === 'signin') { S.play('click'); reportClose(); return ACCTG.signIn(); }
    const text = ta.value.trim(), err = dl.querySelector('.err');
    if (!text && (general || !card)) { err.hidden = false; err.textContent = general ? 'Write a few words first.' : 'Write a few words or pick the card first.'; return; }
    S.play('click'); b.disabled = true; b.querySelector('.lbl').textContent = 'Sending…'; err.hidden = true;
    const crash = crashRead();   // the last crash this browser saw goes with the report (both forms)
    // a duel that closed mid-way is still saved for Resume: send it with a home-screen report, as a duel report we can replay (R-1205, 2026-12-04:
    // "Keeps crashing" came with only a crash note). Read raw, not readResume(), which clears a save from an older version.
    const rs = general && crash && /^duel closed/.test(crash.what || '') ? (() => { try { const r = JSON.parse(localStorage.getItem(RESUME_K) || 'null'); return r && r.kind === 'duel' && r.data && r.data.setup && Array.isArray(r.data.history) ? r : null; } catch (x) { return null; } })() : null;
    const crashDuel = rs ? { ...rs.data.setup, v: +(rs.cv || CACHE_V) || 0, history: rs.data.history, pzs: rs.data.pzs || [], turn: rs.data.turn || rs.turn || 0, text: (text + '\n[crash note] ' + crashLine(crash)).slice(0, 600), card: '', cat, crash, device: devName(), pid: playerId(), fromCrash: true } : null;
    try {
      const res = await fetch(REPORT_URL + '/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(crashDuel && JSON.stringify(crashDuel).length < 110000 ? crashDuel : general && !duelData ? { ...data, text: crash ? (text + '\n[crash note] ' + crashLine(crash)).slice(0, 600) : text, card: general && notDuel && card ? card : cat, device: devName(), scr: scrInfo(), pid: playerId(), ...(general && notDuel ? { text: (text + (card ? '\n[not from a duel] card: ' + card : '')).slice(0, 700) } : {}) } : { ...(general ? { ...duelData, fromSaved: true } : data), text: (pre ? text + '\n[the game told them] ' + pre.said : (text + (pin ? `\n[pinned moment] Turn ${pin.turn} ${PHN[pin.phase] || pin.phase}: ${momText(pin).replace(/<[^>]+>/g, '')}` : '') + (said && !(pin && moms.length < 2) ? '\n[rules check shown] ' + said : ''))).slice(0, 1100), ...(pin ? { pin: { turn: pin.turn, phase: pin.phase, k: pin.k, n: pin.n } } : {}), card, cat, crash, device: devName(), scr: scrInfo(), scrd: screenState(), pid: playerId() }) });
      const out = await res.json().catch(() => ({})); if (!res.ok || !out.id) throw new Error(out.error || 'no answer');
      if (crash) try { localStorage.removeItem(CRASH_K); } catch (x) {}
      dl.innerHTML = `${MOBILE ? '' : '<button class="wx" type="button" data-r="done" aria-label="Close"><svg><use href="#i-x"/></svg></button>'}<h3 class="disp">Report sent</h3><p>${general ? 'Thanks, we\'ll look at it.' : 'Thanks, we\'ll replay this duel and look at it.'}</p><p class="sub">Report ${esc(out.id)}.${rpSent()}</p>
        <div class="btns"><button class="gb pri" data-r="done"><span class="lbl">${D && !D.over ? 'Back to the duel' : 'Done'}</span><span class="shine"></span></button></div>`;
    } catch (x) { b.disabled = false; b.querySelector('.lbl').textContent = 'Send report'; err.hidden = false; err.textContent = `Couldn't send (${x.message}). Try again.`; }
  };
}
/* Suggest a feature (Zack, 2026-11-30: option A, "alongside the new bug report, we should add a feature request option ... sent to
   cloudflare and we monitor it in sweeps, and log/add to roadmap"): the home screen's second key. The idea goes to the same Worker as
   reports (kind 'idea', the category in the card column); the bug-fixes sweeps read them and log them for the roadmap. */
const IDEA_CATS = ['Cards & decks', 'Duels', 'Game modes', 'Look & feel', 'Other'];
function ideaForm() {
  if ($('#reportDlg')) return;
  const v = document.createElement('div'); v.className = 'veil repveil'; v.id = 'reportVeil';
  const dl = document.createElement('div'); dl.className = 'pn dlg pmenu report idea repdlg'; dl.id = 'reportDlg';
  dl.innerHTML = `<h3 class="disp">Suggest a feature</h3>
    <div class="ideacats">${IDEA_CATS.map(c => `<button class="ideacat" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <label for="repText">What would you like to see?</label>
    <textarea id="repText" maxlength="600" rows="3" placeholder="Example: make me draw all five pieces of Exodia on turn one"></textarea>
    <p class="sub">Describe the idea and why it would help. We read every one, and popular ideas go on the roadmap.</p>
    <p class="err" hidden></p>${rpSignLine()}
    <div class="btns"><button class="gb" data-r="cancel"><span class="lbl">Cancel</span><span class="shine"></span></button><button class="gb pri" data-r="send"><span class="lbl">Send idea</span><span class="shine"></span></button></div>`;
  stage.append(v, dl); phoneSheet(dl, reportClose);
  const ta = dl.querySelector('textarea'); ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') reportClose(); };
  if (!PHONE) setTimeout(() => ta.focus(), 60);
  v.onclick = reportClose;
  let cat = '';
  dl.onclick = async e => {
    const c = e.target.closest('[data-cat]');
    if (c) { cat = cat === c.dataset.cat ? '' : c.dataset.cat; dl.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x.dataset.cat === cat)); return S.play('click'); }
    const b = e.target.closest('[data-r]'); if (!b) return;
    if (b.dataset.r === 'cancel' || b.dataset.r === 'done') { S.play('click'); return reportClose(); }
    if (b.dataset.r === 'signin') { S.play('click'); reportClose(); return ACCTG.signIn(); }
    const text = ta.value.trim(), err = dl.querySelector('.err');
    if (!text) { err.hidden = false; err.textContent = 'Write a few words first.'; return; }
    S.play('click'); b.disabled = true; b.querySelector('.lbl').textContent = 'Sending…'; err.hidden = true;
    try {
      const res = await fetch(REPORT_URL + '/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'idea', v: +(new URL(import.meta.url).searchParams.get('v')) || 0, screen: PHONE ? 'phone home' : 'home', text, card: cat, device: PHONE ? 'phone' : TOUCH ? 'tablet' : 'web', pid: playerId() }) });
      const out = await res.json().catch(() => ({})); if (!res.ok || !out.id) throw new Error(out.error || 'no answer');
      dl.innerHTML = `${MOBILE ? '' : '<button class="wx" type="button" data-r="done" aria-label="Close"><svg><use href="#i-x"/></svg></button>'}<h3 class="disp">Idea sent</h3><p>Thanks! We read every idea, and the popular ones go on the roadmap.</p><p class="sub">Idea ${esc(out.id)}.${rpSent()}</p>
        <div class="btns"><button class="gb pri" data-r="done"><span class="lbl">Done</span><span class="shine"></span></button></div>`;
    } catch (x) { b.disabled = false; b.querySelector('.lbl').textContent = 'Send idea'; err.hidden = false; err.textContent = `Couldn't send (${x.message}). Try again.`; }
  };
}
$('#banMe').onclick = () => pileView(0, 'ban'); $('#banOp').onclick = () => pileView(1, 'ban');

/* ---------- phone duel input (the phone layout) ----------
   Hold a card (in your hand, on the field or a pile top) to read it in a sheet that slides up; a tap still plays. */
function idAnyU(u) { if (!D) return null; const h = D.disp.p[0].hand.find(x => x.u === u); if (h && h.id != null) return h.id; return D.view ? idOfU(u) : null; }
function cardSheet(id, fmt) {   // fmt: the format of the list the card sits in (an Edison deck list after a Goat duel read the Goat cards and opened nothing)
  if (id == null) return; const f = fmt || (D ? D.fmt : B.fmt), r = rec(f, id); if (!r) return; closeSheet(); S.play('click');
  const v = document.createElement('div'); v.className = 'veil msv'; v.id = 'msVeil';
  const p = document.createElement('div'); p.className = 'msheet'; p.id = 'msheet';
  const mon = !['spell', 'trap'].includes(r.k);
  p.innerHTML = `<div class="grab"></div><div class="mtop"><div class="card" style="background-image:url(${artUrl(id)})"></div><div class="mh"><h3>${esc(r.n)}</h3>${asLine(id)}<div class="meta">${esc(cardMeta(r))}</div>${mon && r.atk != null ? `<div class="num disp">${esc(r.atk)}<i> / ${esc(r.def)}</i></div>` : ''}</div></div><p>${esc(cardText(f, r))}</p><button class="gb wide" data-x>Close<span class="shine"></span></button>`;
  (cur === 'duel' ? $('#layer') : stage).append(v, p);
  const close = () => closeSheet(); v.onclick = close; p.querySelector('[data-x]').onclick = close;
  if (cur === 'duel' && !fmt) readNav(p, id, nid => cardSheet(nid));
  let y0 = null; p.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  p.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0 && p.scrollTop <= 0) p.style.transform = `translateY(${dy}px)`; }, { passive: true });
  p.addEventListener('touchend', e => { const dy = e.changedTouches[0].clientY - (y0 == null ? 0 : y0); y0 = null; if (dy > 90 && p.scrollTop <= 0) close(); else p.style.transform = ''; });
}
/* arrows to read the cards beside the one you're reading (a player's report R-1220, Dec 5; Hotfix v732): in a duel the pinned card panel
   (web) and the card sheet (phones) step through the cards you can see, in board order: the computer's back row and monsters, your
   monsters and back row, then your hand, each left to right. Left and right arrow keys step too while the panel is pinned */
function readList() { if (!D || !D.view || cur !== 'duel') return []; const O = D.view.p[1], M = D.view.p[0], out = [];
  for (const c of [O.fz, ...O.st, ...O.m, ...M.m, ...M.st, M.fz, ...M.hand]) if (c && c.id != null && !out.includes(c.id)) out.push(c.id);
  return out; }
let readStep = null;
function readNav(el, id, go) { readStep = null; const L = readList(), i = L.indexOf(id); if (L.length < 2 || i < 0) return;
  const step = d => { S.play('hover'); go(L[(i + d + L.length) % L.length]); }; readStep = step;
  const n = document.createElement('div'); n.className = 'rnav'; n.innerHTML = `<button class="gb sm" data-rv="-1" aria-label="Card before"><svg><use href="#i-back"/></svg><span class="shine"></span></button><span>${i + 1} of ${L.length}</span><button class="gb sm" data-rv="1" aria-label="Next card"><svg style="transform:scaleX(-1)"><use href="#i-back"/></svg><span class="shine"></span></button>`;
  n.onclick = e => { const b = e.target.closest('[data-rv]'); if (!b) return; e.stopPropagation(); step(+b.dataset.rv); };
  const c = el.querySelector('.mtop') || el.querySelector('.card'); if (c) c.after(n); else el.prepend(n); }
/* the arrow keys can be switched off (Settings > Card view arrow keys), and a key you set yourself in Duel keys (Undo on the left arrow,
   a player's ask on Discord, Dec 6) always wins over them */
addEventListener('keydown', e => { if (!readStep || SET.readKeys === false || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || $('.dlg')) return;
  if (Object.entries(SET.keys || {}).some(([a, k]) => k === e.key && !KGOFF(a))) return;
  const open = inspPin != null && !$('#inspect').classList.contains('hidden') || !!$('#msheet'); if (!open) { readStep = null; return; }
  e.preventDefault(); e.stopImmediatePropagation(); readStep(e.key === 'ArrowRight' ? 1 : -1); }, true);
function closeSheet() { const a = $('#msheet'), b = $('#msVeil'); if (a) { a.remove(); b && b.remove(); return true; } return false; }
let mobileBound = false;
function mobileDuelInput() {
  if (mobileBound) return; mobileBound = true;
  let hold = null, ate = false;
  const start = (e, idFn) => { if (!MOBILE || (e.pointerType === 'mouse' && !FORCE_M)) return; const x = e.clientX, y = e.clientY;
    hold = { x, y, t: setTimeout(() => { const id = idFn(); hold = null; if (id != null) { ate = true; if (navigator.vibrate) navigator.vibrate(12); cardSheet(id); } }, 430) }; };
  const cancel = () => { if (hold) clearTimeout(hold.t); hold = null; };
  const moveC = e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) cancel(); };
  $('#hand').addEventListener('pointerdown', e => { const c = e.target.closest('.hc'); if (c) start(e, () => idAnyU(+c.dataset.u)); });
  const duel = $('#s-duel');
  duel.addEventListener('pointerdown', e => { if (e.target.id === 'gl') start(e, () => lastId); });  // the table's own pointerdown (on the canvas) has just set lastId
  for (const el of [$('#hand'), duel]) { el.addEventListener('pointermove', moveC); el.addEventListener('pointerup', cancel); el.addEventListener('pointercancel', cancel); el.addEventListener('contextmenu', e => e.preventDefault()); }
  // the click that ends a hold only opened the sheet: it must not also play the card
  addEventListener('click', e => { if (ate) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true);
  // tapping a chain link reads its card
  $('#chainp').addEventListener('click', e => { const l = e.target.closest('[data-id]'); if (l) cardSheet(l.dataset.id); });
}

// a deck picked (Zack, 2026-11-29: "a little popup with a checkmark and the deck that was selected... indicate if it was yours or
// opponents"): a check, who it's for, and the deck's name, for a moment
// what the computer declares (Reasoning's Level, a card name, a Type...) shows on screen, not only in the log (2026-11-30 report R-1027)
function declPop(what) {
  const old = $('#declPop'); if (old) old.remove();
  const d = document.createElement('div'); d.id = 'declPop'; d.className = 'pickpop opp decl';
  d.innerHTML = `<span class="tx"><i>Computer declared</i><b>${esc(what)}</b></span>`;
  ($('#layer') || stage).appendChild(d); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 3600);
}
/* the hand-off to the opponent's pick, mock-ups (Zack, 2026-12-01: "a cleaner/clearer transition once you select your deck, that clearly
   signals youre now selecting your opponents deck"); ?pickfx=a|b|c:
   A slide: the list slides away and the computer's list slides in, under a blue "Now pick the computer's deck" bar
   B hand-off card: your deck locks in on a card in the middle of the screen, then it turns to the computer's side
   C stepper: a two-step bar over the tabs (1 Your deck, 2 Opponent) that fills in, and the screen turns blue */
const DKWEB = (() => { const v = (new URLSearchParams(location.search).get('dkweb') || 'a').toLowerCase(); return ['a', 'b', 'c'].includes(v) ? v : 'a'; })();   // A, seats above the list, is the pick (Zack, 2026-12-01)
const PICKFX = (() => { const v = (new URLSearchParams(location.search).get('pickfx') || 'b').toLowerCase(); return ['a', 'b', 'c'].includes(v) ? v : 'b'; })();   // B, the locked-in card (Zack, 2026-12-01: "lets try B")
if (PICKFX) stage.dataset.pickfx = PICKFX;
function oppHandoff(f, key, name) {
  const d = deckByKey(f, key), art = d ? artUrl(posterId(f, d)) : '';
  if (PICKFX === 'a') {
    const l = $('#deckList'); l.classList.remove('slidein'); void l.offsetWidth; l.classList.add('slidein');
    const old = $('#oppBar'); if (old) old.remove(); const b = document.createElement('div'); b.id = 'oppBar'; b.className = 'oppbar';
    b.innerHTML = `<span class="ck"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span><i>Your deck: ${esc(name)}</i><b>Now pick the computer's deck</b></span>`;
    $('#tierTabs').insertAdjacentElement('beforebegin', b); setTimeout(() => b.classList.add('out'), 2600); setTimeout(() => b.remove(), 3000);
  }
  if (PICKFX === 'b') {
    const v = document.createElement('div'); v.className = 'handoff';
    v.innerHTML = `<div class="ho-card"><div class="ho-art" style="background-image:url(${art})"></div><small>Your deck</small><b>${esc(name)}</b><div class="ho-lock"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Locked in</div></div><div class="ho-next"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>Now pick the computer's deck</div>`;
    stage.appendChild(v); setTimeout(() => v.classList.add('out'), 1500); setTimeout(() => v.remove(), 1900);
  }
  if (PICKFX === 'c') { const st = $('#pickSteps'); if (st) { st.classList.remove('flash'); void st.offsetWidth; st.classList.add('flash'); } }
}
function pickSteps() {   // style C's two-step bar, kept in sync with the picks
  if (PICKFX !== 'c') return; let st = $('#pickSteps'); if (!st) { st = document.createElement('div'); st.id = 'pickSteps'; st.className = 'picksteps'; $('#tierTabs').insertAdjacentElement('beforebegin', st); }
  const f = SEL.fmt, s = SEL[f], you = PK.you && deckByKey(f, s.you), cpu = PK.cpu && deckByKey(f, s.cpu);
  st.className = 'picksteps' + (pickingOpp ? ' opp' : '') + (st.classList.contains('flash') ? ' flash' : '');
  // each step shows its deck's art in a small rounded square once picked, and tapping a step goes back to that pick (Zack, 2026-12-01:
  // "need to be able to click back on your deck and go back to change yours... small monster art rounded thumbnail")
  const mark = (d, n) => d ? `<b class="art" style="background-image:url(${artUrl(posterId(f, d))})"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></b>` : `<b>${n}</b>`;
  st.innerHTML = `<button class="sp ${pickingOpp ? 'done' : 'now'}" data-step="you">${mark(you, 1)}<span><small>Your deck</small>${you ? esc(you.name) : 'Choose'}</span></button><i class="ln"></i><button class="sp ${pickingOpp ? 'now opp' : cpu ? 'done' : ''}" data-step="opp">${mark(cpu, 2)}<span><small>Opponent</small>${cpu ? esc(cpu.name) : 'Choose'}</span></button>`;
  st.onclick = e => { const b = e.target.closest('[data-step]'); if (!b) return; const opp = b.dataset.step === 'opp'; if (opp === !!pickingOpp) return;
    if (MOBILE) SEL.mtab = opp ? 'opp' : 'you'; pickingOpp = opp; S.play('click'); renderDecks(); $('#deckList').scrollTop = 0; };
}
function pickPop(opp, name, cleared) {
  const old = $('#pickPop'); if (old) old.remove(); if (!name) return;
  const d = document.createElement('div'); d.id = 'pickPop'; d.className = 'pickpop' + (opp ? ' opp' : '') + (cleared ? ' cleared' : '');
  d.innerHTML = `<span class="ck"><svg viewBox="0 0 24 24"><path d="${cleared ? 'M6 12h12' : 'M5 12.5l4.5 4.5L19 7.5'}"/></svg></span><span class="tx"><i>${opp ? 'Opponent' : 'Your deck'}${cleared ? ' · unselected' : ''}</i><b>${esc(name)}</b></span>`;
  stage.appendChild(d); setTimeout(() => d.classList.add('out'), 1500); setTimeout(() => d.remove(), 1900);
}
/* the first-moves tip clears every pile tag (game-design, 2026-12-03): on computers it sits under the prompt inside the zone columns
   (css .toast.tip); on phones it sits in the open band above the prompt, 12 px from the computer's bar, never over your rows */
function placeTip(d) {
  if (!MOBILE || LAND) return; const pr = $('#prompt'), op = $('#lpOp'); if (!pr) return;
  const sr = stage.getBoundingClientRect(), y = v => (v - sr.top) / scale, pt = y(pr.getBoundingClientRect().top), ob = op ? y(op.getBoundingClientRect().bottom) : 0, h = d.offsetHeight;
  const hand = $('#ohand'), hb = hand ? y(hand.getBoundingClientRect().bottom) : ob, top = pt - 12 - h;
  if (top >= Math.max(ob, hb) + 12) { d.style.bottom = 'auto'; d.style.top = top + 'px'; }
}
function toast(t, ms = 2600) {
  for (const o of $$('.pn.toast')) o.remove();   // one notice at a time (Zack's fit rule, 2026-12-03): a new one replaces the last
  const d = document.createElement('div'); d.className = 'pn toast'; d.textContent = t; (cur === 'duel' ? $('#layer') : stage).appendChild(d); setTimeout(() => d.remove(), ms);
  // phones in a duel: the notice sits 12 px above the Coming up key (or the key row when it's hidden), never over them (Zack, 2026-12-03)
  if (cur === 'duel' && MOBILE && !LAND) { const k = $('#cuKey'), base = k && !k.hidden ? k : $('#dial'); if (base) { const sr = stage.getBoundingClientRect(), H = sr.height / scale, top = (base.getBoundingClientRect().top - sr.top) / scale; d.style.top = 'auto'; d.style.bottom = (H - top + 12) + 'px'; } }
}


/* ---------- hints (Zack, 2026-11-24): the strongest play and why, with a per-duel limit set in Settings ---------- */
const hintLimit = () => D && D.hintsOn && SET.hintLimit === 'off' ? 3 : SET.hintLimit === 'unlimited' ? Infinity : SET.hintLimit === 'off' ? 0 : +SET.hintLimit;
function hintsLeft() { return D ? Math.max(0, hintLimit() - (D.hintsUsed || 0)) : 0; }
function hintButton() { const b = $('#tHint'); if (!b) return; b.classList.toggle('inmenu', MOBILE && V192 && !(D && D.practice)); if (D && D.practice) { b.innerHTML = `<svg><use href="#i-redo"/></svg><span class="lbl">Restart</span><span class="key">${keyTag('hint')}</span><span class="shine"></span>`; b.disabled = false; b.title = 'Restart this practice duel'; return; } const n = hintsLeft(); b.innerHTML = `<svg><use href="#i-bulb"/></svg><span class="lbl">Hint</span>${hintLimit() === Infinity ? '' : ` <span class="left"><b>${n}</b> left</span>`}<span class="key">${keyTag('hint')}</span><span class="shine"></span>`; b.disabled = hintLimit() === 0 || n === 0; }
function askHint() {
  if (D && D.practice) return prRestart();   // practice: Restart sits in the Hint spot (option B)
  if (!D || !D.prompt) return; if (!AUTO) { if (hintLimit() === 0) { toast('Hints are off. Turn them on in Settings.'); return; } if (!hintsLeft()) { toast('No hints left this duel.'); S.play('error'); return; } }
  S.play('click'); D.hintAsk = promptSig(D.prompt); W.postMessage({ type: 'hint' }); $('#prompt').innerHTML = 'Thinking about your best play…';
}
const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
// the review in plain words (Zack, 2026-11-30: the old lines read like engine notes): what you did, in the past tense
const pastTense = w => { const t = String(w || ''), r = t
  .replace(/^attacking with (.+?) into (.+)$/, 'attacked $2 with $1').replace(/^attacking with (.+?) directly$/, 'attacked directly with $1')
  .replace(/^Normal Summoning /, 'Normal Summoned ').replace(/^activating /, 'activated ').replace(/^Setting /, 'Set ')
  .replace(/^ending your turn$/, 'ended your turn').replace(/^ending the Battle Phase$/, 'ended the Battle Phase').replace(/^going to the Battle Phase$/, 'went to the Battle Phase')
  .replace(/^passing$/, 'passed').replace(/^not responding$/, "didn't respond"); return 'You ' + (r === t ? `chose "${t}"` : r); };
// the review describes what you did ("Normal Summoning X"); a hint says what to do ("Normal Summon X")
const imperative = w => cap(String(w || '')
  .replace(/^attacking with (.+?) into (.+)$/, 'attack $2 with $1').replace(/^attacking with (.+?) directly$/, 'attack directly with $1')
  .replace(/^Normal Summoning /, 'Normal Summon ').replace(/^activating /, 'activate ').replace(/^Setting /, 'Set ')
  .replace(/^ending your turn$/, 'end your turn').replace(/^ending the Battle Phase$/, 'end the Battle Phase').replace(/^going to the Battle Phase$/, 'go to the Battle Phase')
  .replace(/^not responding$/, "don't respond").replace(/^passing$/, 'pass'));
// a hint answers the choice it was asked on; one that arrives after the player moved on (it is worked out in the worker, behind the
// player's own move) is dropped, and no hint is used up (a player's report R-1164, 2026-12-04: a hint asked on the Main Phase opened
// over Enemy Controller's next choice on a phone)
const promptSig = p => p ? p.type + '|' + (p.text || '') + '|' + (p.opts || []).map(o => o.key).join(',') : '';
function showHint(m) {
  if (!D || !D.prompt) return;
  if (AUTO) { send(m.keys); return; }
  if (D.hintAsk != null && D.hintAsk !== promptSig(D.prompt)) { D.hintAsk = null; setPrompt(D.prompt); return; }
  D.hintAsk = null;
  D.hintsUsed = (D.hintsUsed || 0) + 1; hintButton(); S.play('activate');
  const p = document.createElement('div'); p.className = 'pn hintp';
  const why = (m.why || []).length ? `<div class="ph">Why</div><ul>${m.why.map(w => `<li>${esc(cap(w.replace(/^it /, 'It ')))}.</li>`).join('')}</ul>` : `<div class="ph">Why</div><ul><li>It leaves you in the strongest position the computer can find from here.</li></ul>`;
  p.innerHTML = `<button class="gb sm ico x" data-x title="Minimize" aria-label="Minimize"><svg><use href="#i-tr"/></svg><span class="shine"></span></button><div class="ph">Hint</div><div class="play">${esc(imperative(m.words || m.label))}</div>${why}${m.then ? `<div class="nx">Then: ${esc(imperative(m.then))}</div>` : m.next ? `<div class="nx">Next best: ${esc(imperative(m.next))}</div>` : ''}`;
  p.querySelector('[data-x]').onclick = () => minTab(p, 'r', 'Hint');
  // redraw the prompt first, then add the panel: setPrompt clears old hints, and a cleared hint fades out and is removed 170 ms later
  // (LEAVES), so a panel added before it vanished at once (a player's report, 2026-11-30: "disappears after a split second")
  setPrompt(D.prompt); $('#layer').appendChild(p);
  if (m.u != null) { if (table.has(m.u)) table.glow(m.u, 0x8dff9e); const h = $(`#hand [data-u="${m.u}"]`); if (h) h.classList.add('up'); }
}

/* ---------- the post-match review ---------- */
function renderReview(sm) {
  const el = $('#resReview'); if (!el) return;
  if (!sm) { el.innerHTML = `<div class="ph">Your duel review</div><p class="mute">Reviewing your duel…</p>`; return; }
  const win = sm.winner === 0, P = n => n === 1 ? '' : 's';
  const tp = sm.turning; let turnTxt = '';
  if (tp) {
    const parts = [];
    if (tp.lost[1]) parts.push(`${tp.lost[1] > 1 ? tp.lost[1] + ' of the computer\'s cards were' : '1 of the computer\'s cards was'} destroyed`);
    if (tp.lost[0]) parts.push(`you lost ${tp.lost[0]} card${P(tp.lost[0])}`);
    if (tp.dmg[1]) parts.push(`the computer took ${tp.dmg[1]} damage`);
    if (tp.dmg[0]) parts.push(`you took ${tp.dmg[0]} damage`);
    const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    if (tp.acts[0].length) parts.push(`you played ${list([...new Set(tp.acts[0])].slice(0, 3))}`);
    if (tp.acts[1].length) parts.push(`the computer played ${list([...new Set(tp.acts[1])].slice(0, 3))}`);
    turnTxt = `The duel turned on turn ${tp.turn} (${tp.tp === 0 ? 'your' : "the computer's"} turn)${parts.length ? ': ' + parts.join('; ') : ''}.`;
  }
  const t = sm.totals || {};
  const cardsUp = (t.lostTheirs || 0) - (t.lostMine || 0);
  const why = win ? `You won in ${sm.turns} turn${P(sm.turns)}. ${turnTxt}` : sm.winner === -1 ? `A draw after ${sm.turns} turn${P(sm.turns)}. ${turnTxt}` : `You lost in ${sm.turns} turn${P(sm.turns)}. ${turnTxt}`;
  const wellList = [...sm.good.map(g2 => `<span class="t">Turn ${g2.turn}:</span> ${esc(pastTense(g2.did))}. Right call${g2.why && g2.why.length ? `: ${esc(g2.why.join(' and '))}` : ''}.`)];
  if (t.dealt) wellList.push(`You dealt ${t.dealt} damage in total.`);
  if (cardsUp > 0) wellList.push(`You destroyed ${t.lostTheirs} of the computer's cards and lost ${t.lostMine}: ahead by ${cardsUp} in trades.`);
  const art = id => id != null ? `style="background-image:url(${artUrl(id)})"` : '';
  const badList = sm.mistakes.map(x => `<div class="revpair"><i class="was" ${art(x.didId)}></i><em>→</em><i ${art(x.betterId)}></i></div><div><span class="t">Turn ${x.turn}</span>${esc(pastTense(x.did))}. Better: <strong>${esc(imperative(x.better))}</strong>${x.why && x.why.length ? `, because ${esc(x.why.join(' and '))}` : ''}.</div>`);
  if (cardsUp < 0) badList.push(`You lost ${t.lostMine} cards to the computer's ${t.lostTheirs}: it won the trades by ${-cardsUp}.`);
  // the advantage line: above the middle is your advantage
  const cv = sm.curve || []; let svg = '';
  if (cv.length > 1) { const W2 = 740, H = 110, mx = Math.max(3000, ...cv.map(c => Math.abs(c.v))); const pts = cv.map((c, i) => `${(i / (cv.length - 1) * W2).toFixed(1)},${(H / 2 - c.v / mx * (H / 2 - 6)).toFixed(1)}`).join(' ');
    svg = `<h4>Advantage, turn by turn</h4><svg class="curve" viewBox="0 0 ${W2} ${H}" preserveAspectRatio="none"><line x1="0" y1="${H / 2}" x2="${W2}" y2="${H / 2}" stroke="rgba(255,255,255,.2)" stroke-dasharray="4 6"/><polyline points="${pts}" fill="none" stroke="#e8692e" stroke-width="3"/></svg><div class="mute" style="font-size:14px">Above the line you were ahead, below it the computer was.</div>`; }
  el.innerHTML = `<div class="ph">Your duel review</div><p>${esc(why)}</p>
    <h4>What went well</h4>${wellList.length ? `<ul>${wellList.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="mute">Nothing stood out this time.</p>'}
    <h4>Better plays</h4>${badList.length ? `<ul class="revbad">${badList.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p>No clear mistakes. Well played.</p>'}
    ${svg}<p class="mute" style="font-size:14px;margin-top:12px">Checked ${sm.reviewedCount} of your decisions with the Tournament-level computer. Only plays that cost about a card or more are listed.</p>`;
}

/* ---------- match records and stats (saved in this browser; Zack, 2026-11-24) ---------- */
const MATCHES = () => JSON.parse(localStorage.getItem('lrplay:matches') || '[]');
/* Stats follow a saved deck through renames (a player's Discord report, 2026-12-06: a renamed deck showed as a new deck with fresh stats).
   Each saved duel keeps the deck's id (yid, from Hotfix v747); a renamed deck keeps its old names in "was", so duels saved before the id
   existed still count for it. A copy is a new deck: it gets a new id and no old names. */
function deckRenamed(d, old) { if (!old || old === d.name) return; d.was = [...new Set([...(d.was || []), old])].filter(x => x !== d.name).slice(-12); }
function statName() { const my = MY(), byId = new Map(my.map(d => [d.id, d.name])), byOld = new Map();
  for (const d of my) for (const w of d.was || []) if (!my.some(x => x.fmt === d.fmt && x.name === w)) byOld.set(d.fmt + '|' + w, d.name);
  return (fmt, name, yid) => (yid && byId.get(yid)) || byOld.get(fmt + '|' + name) || name; }
const STAT_MATCHES = () => { const nm = statName(); return MATCHES().map(m => { const n = nm(m.fmt, m.you, m.yid); return n === m.you ? m : { ...m, you: n }; }); };
function recordMatch(over, sm) {
  if (!D || D.recorded) return; D.recorded = true;
  const yid = D.youDeck && D.youDeck.id && MY().some(x => x.id === D.youDeck.id) ? D.youDeck.id : null;
  const r = { id: Date.now().toString(36), at: Date.now(), fmt: D.fmt, you: D.you, ...(yid ? { yid } : {}), cpu: D.cpu, level: SEL.level, result: over.winner === 0 ? 'win' : over.winner === -1 ? 'draw' : 'loss',
    why: over.why || '', gaveUp: /gave up/.test(over.why || ''), turns: D.turn, acts: sm ? sm.acts : null, first: D.first === 0, lp: D.lp[0], oppLp: D.lp[1],
    undos: D.undos || 0, cu: useOf(D), ...(D.lp0 === 4000 ? { lp0: 4000 } : {}), ...(D.rule ? { rule: D.rule } : {}), ...(MATCH && MATCH !== 'new' && MATCH.id ? { mid: MATCH.id, mscore: [...MATCH.score], mgame: MATCH.games.length } : {}), dealt: sm ? sm.totals.dealt : D.stats.dealt, taken: sm ? sm.totals.taken : null, mistakes: sm ? sm.mistakes.length : null, summary: sm || null };
  const all = MATCHES(); all.unshift(r); all.forEach((m, i) => { if (i >= 30) m.summary = null; }); localStorage.setItem('lrplay:matches', JSON.stringify(all.slice(0, 400)));
  D.recId = r.id; PENDREC = sm ? null : r.id;
}
/* the computer's review of a finished game (a player's report, 2026-12-03: a best-of-three showed "Match 1-1" after he won 2-1): every game is
   saved the moment it ends, and the review is added to that saved game when it arrives, even if the next game of the match has already
   started. Before, a game whose review came after the next game began was never saved, and its review landed on the new game. */
let PENDREC = null;
function gotSummary(sm) {
  if (!sm) return; const here = D && D.over && D.recId && D.recId === PENDREC, id = here ? D.recId : PENDREC;
  // the review can finish before the results screen: the worker sends it right after the duel's last update, which waits in the animation
  // queue, so it landed while D.over was still unset and was dropped, leaving "Reviewing your duel..." for good (Zack, 2026-12-06, a best
  // of three's last game). Keep it on the duel; endDuel shows it and saves it with the game. PENDREC set = it belongs to an earlier game.
  if (D && !D.over && !PENDREC && !RP) { D.summary = sm; return; }
  if (D && D.over) { D.summary = sm; renderReview(sm); }
  if (!id) return; PENDREC = null;
  const all = MATCHES(), r = all.find(x => x.id === id); if (!r || r.summary) return;
  Object.assign(r, { summary: all.indexOf(r) < 30 ? sm : null, acts: sm.acts, taken: sm.totals.taken, dealt: sm.totals.dealt, mistakes: sm.mistakes.length });
  localStorage.setItem('lrplay:matches', JSON.stringify(all)); if (cur === 'stats') renderStats();
}
/* Stats > Recent duels: Watch, a star, and ⋯ (Share link, Download, Review) on each duel that has a replay; a best-of-three row plays its last game, ⋯ lists every game */
function rpCell(m, games) {
  const has = RPIDS.has(m.id) || !!rpMatchRemote(m), star = (games || [m]).some(g => RPIDS.get(g.id));
  if (!has) return `<td class="rpc"><span class="rpold">${m.at && m.at < RP_SINCE ? 'Played before replays existed' : ''}</span></td>`;
  const ids = (games || []).map(g => g.id).join(','), watch = `<button class="rpw" data-rw="watch" data-id="${m.id}" title="Watch the replay"><svg><use href="#i-play"/></svg>${MOBILE ? '' : '<span>Watch</span>'}</button>`;
  if (!RPIDS.has(m.id)) return `<td class="rpc">${watch}</td>`;   // a past duel from your saved duels: watch only (star and download once it's opened)
  return `<td class="rpc">${watch}<button class="rps${star ? ' on' : ''}" data-rw="star" data-id="${m.id}" title="${star ? 'Starred: kept' : 'Star to keep it'}" aria-label="Star"><svg><use href="#i-star"/></svg></button><button class="rpd" data-rw="more" data-id="${m.id}" data-g="${ids}" aria-label="More"><svg><use href="#i-dots"/></svg></button></td>`;
}
async function rpMore(id, games) {
  S.play('click'); const r = await rpGet(id); if (!r) return toast('This replay isn’t saved on this device.'); const m = MATCHES().find(x => x.id === id) || {};
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg rpmore'; p.style.zIndex = 70;
  const gs = games.length > 1 ? games.map((g, k) => RPIDS.has(g) ? `<button class="gb wide" data-o="watch" data-id="${g}"><svg><use href="#i-play"/></svg><span class="lbl">Watch game ${k + 1}</span><span class="shine"></span></button>` : '').join('') : '';
  p.innerHTML = `<h3 class="disp">${esc(r.you)} vs ${esc(r.cpu)}</h3><div class="opts">${gs}
    ${SET.share !== false ? '<button class="gb wide" data-o="share"><svg><use href="#i-share"/></svg><span class="lbl">Share link</span><span class="shine"></span></button>' : ''}
    <button class="gb wide" data-o="dl"><svg><use href="#i-download"/></svg><span class="lbl">Download</span><span class="shine"></span></button>
    ${m.summary ? '<button class="gb wide" data-o="review"><svg><use href="#i-chart"/></svg><span class="lbl">Review</span><span class="shine"></span></button>' : ''}</div><div class="btns"><button class="gb" data-x>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const close = () => { v.remove(); p.remove(); }; v.onclick = close; phoneSheet(p, close);
  p.onclick = e => { const b = e.target.closest('[data-o],[data-x]'); if (!b) return; close(); const o = b.dataset.o;
    if (o === 'watch') return watchReplay(b.dataset.id, cur); if (o === 'share') return rpShare(r); if (o === 'dl') return rpDownload(r);
    if (o === 'review') return statReview(id); };
}
let stFmt = 'all';
let stRecentN = 12;
/* Recent duels search and filters (Zack queued a player's ask, Dec 4): a deck name (yours or the opponent's), Format, Result and Level */
const stRF = { q: '', fmt: 'all', res: 'all', lvl: 'all' };
/* the top stat boxes (same day): each can be turned off from the Boxes key; at least one stays on. lrplay:sthide lists the hidden ones */
const ST_TILES = [['duels', 'Duels'], ['bo3', 'Best-of-three matches'], ['wl', 'Wins–losses'], ['rate', 'Win rate'], ['cur', 'Current streak'], ['best', 'Best win streak'], ['turns', 'Avg turns to win'], ['moves', 'Avg moves to win'], ['mist', 'Clear mistakes a duel']];
const stHidden = () => { try { return new Set(JSON.parse(localStorage.getItem('lrplay:sthide')) || []); } catch (e) { return new Set(); } };
/* Stats > By your deck > a deck's Cards (Zack, Dec 6: "drawn played win%"): each card from that deck's counted duels, how many duels you
   drew it in, how many times you played it, and your win rate in the duels you drew it; least played first, so cards that sit in the
   hand stand out. Counting started Dec 6, so older duels aren't in it. */
function cardUse(deck, ms) {
  const rs = ms.filter(m => m.you === deck && m.cu), n = rs.length, f = (rs[0] || {}).fmt || 'edison', C = new Map();
  for (const m of rs) for (const [id, [d, p]] of Object.entries(m.cu)) { const c = C.get(id) || { dn: 0, dw: 0, pt: 0, pn: 0 }; if (d) { c.dn++; if (m.result === 'win') c.dw++; } c.pt += p; if (p) c.pn++; C.set(id, c); }
  const rows = [...C.entries()].map(([id, c]) => ({ id: +id, r: rec(f, +id) || {}, ...c })).filter(x => x.r.n).map(x => ({ ...x, ex: isExtraK(x.r) })).sort((a, b) => a.ex - b.ex || a.pt / n - b.pt / n || a.dn - b.dn || a.r.n.localeCompare(b.r.n));
  closeDeckList(); S.play('click');
  const v = document.createElement('div'); v.className = 'veil'; v.id = 'dlVeil'; v.style.zIndex = 59;
  const p = document.createElement('div'); p.className = 'pn dlist cuse'; p.id = 'dlist';
  p.innerHTML = `<div class="head"><h3 class="disp">${esc(deck)}: cards</h3><span class="tg hot">${n} duel${n === 1 ? '' : 's'}</span><button class="gb sm" id="dlClose"><svg><use href="#i-x"/></svg>Close<span class="key">Esc</span><span class="shine"></span></button></div>
    <div class="body"><p class="mute cunote">Least played first, Extra Deck last. Counted from Dec 6, 2026.</p><table class="sttab cutab"><tr><th>Card</th><th class="num">Drawn in</th><th class="num">Played</th><th class="num">Win % when drawn</th></tr>${rows.map(x => `<tr data-id="${x.id}"><td><span class="cun"><span class="cuimg" style="background-image:url(${artUrl(x.id)})"></span>${esc(x.r.n)}</span></td><td class="num">${x.ex ? '—' : x.dn + ' of ' + n}</td><td class="num">${x.pt}</td><td class="num">${!x.ex && x.dn ? Math.round(x.dw / x.dn * 100) + '%' : '—'}</td></tr>`).join('')}</table></div>`;
  stage.append(v, p);
  p.addEventListener('click', e => { const t = e.target.closest('tr[data-id]'); if (t) cardSheet(t.dataset.id, f); });
  v.onclick = closeDeckList; p.querySelector('#dlClose').onclick = closeDeckList;
}
/* a saved duel's review, from its row or from the ⋯ menu's Review (the menu's Review did nothing for a best-of-three game, which has no row of its own; a player's report R-1292, 2026-12-06) */
function statReview(id) { const m = MATCHES().find(x => x.id === id); if (!m || !m.summary) return; S.play('click');
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 59; const p = document.createElement('div'); p.className = 'pn dlg streview'; p.style.cssText = 'z-index:60;width:900px;max-width:calc(100vw - 24px);max-height:min(900px, calc(100dvh - 24px));overflow:auto';
  p.innerHTML = `<div class="review" id="resReview" style="position:static;width:auto;padding:0"></div><div class="btns"><button class="gb sm" data-x>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const prev = $('#s-results #resReview'); if (prev) prev.id = 'resReviewMain'; renderReview(m.summary); p.querySelector('.review').id = 'stReview'; if (prev) prev.id = 'resReview';
  const close = () => { v.remove(); p.remove(); }; v.onclick = close; p.querySelector('[data-x]').onclick = close; }
const RPILL = '<span class="lp4k"><svg><use href="#i-zap"/></svg>Rapid Retro</span>', NBPILL = '<span class="lp4k nbk"><svg><use href="#i-x"/></svg>No banlist</span>';   // No Banlist's Stats tag (v1.92)
function renderStats() {
  $('#stFmt').innerHTML = [['all', 'All'], ['goat', 'Goat'], ['edison', 'Edison']].map(([k, l]) => `<button class="gb sm ${stFmt === k ? 'pri' : ''}" data-f="${k}">${l}<span class="shine"></span></button>`).join('')
    + `<button class="gb sm stbx" data-boxes aria-label="Choose the stat boxes"><svg><use href="#i-filter"/></svg><span class="lbl">Boxes</span><span class="shine"></span></button>`;
  $('#stFmt').onclick = e => { if (e.target.closest('[data-boxes]')) { S.play('click'); return stBoxes(); } const b = e.target.closest('[data-f]'); if (b) { stFmt = b.dataset.f; S.play('click'); renderStats(); } };
  const inFmt = STAT_MATCHES().filter(m => stFmt === 'all' || m.fmt === stFmt), ms = inFmt, undone = inFmt.filter(m => m.undos).length;   // duels where Undo was used count in Stats now (Zack's note on the queue card, Dec 5: "make undo duels count for stats, just no xp"; they didn't count from 2026-11-29)
  if (!ms.length) { $('#stBody').innerHTML = `<div class="stbox pn"><p style="font-size:20px">No duels yet${stFmt !== 'all' ? ' in this format' : ''}. Play one and your record starts here.</p></div>`; return; }
  const W = m => m.result === 'win', pct = (w, n) => n ? Math.round(w / n * 100) + '%' : '—';
  const wins = ms.filter(W).length, losses = ms.filter(m => m.result === 'loss').length, draws = ms.length - wins - losses;
  let cur = 0, curType = null; for (const m of ms) { if (m.result === 'draw') break; if (curType == null) curType = m.result; if (m.result !== curType) break; cur++; }
  let best = 0, run = 0; for (const m of [...ms].reverse()) { if (W(m)) { run++; best = Math.max(best, run); } else run = 0; }
  const wonMs = ms.filter(W), avg = (a, f) => a.length ? (a.reduce((x, m) => x + (f(m) || 0), 0) / a.length) : null;
  const avgTurns = avg(wonMs, m => m.turns), avgActs = avg(wonMs.filter(m => m.acts != null), m => m.acts), reviewedMs = ms.filter(m => m.mistakes != null), avgMist = avg(reviewedMs, m => m.mistakes);
  const tile = (n, l) => `<div class="tile pn"><div class="n disp">${n}</div><div class="l">${l}</div></div>`;
  const group = key => { const m = new Map(); for (const x of ms) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m].map(([k, a]) => ({ k, n: a.length, w: a.filter(W).length, l: a.filter(x => x.result === 'loss').length, turns: avg(a.filter(W), x => x.turns) })).sort((a, b) => b.n - a.n); };
  const cuDecks = new Set(ms.filter(m => m.cu).map(m => m.you));   // decks with card use counted (Dec 6): their name opens the Cards view
  const table = (title, rows, label) => `<div class="stbox pn"><div class="ph">${title}</div><table class="sttab"><tr><th>${label}</th><th>${label === 'Turn order' ? 'Duels' : 'Played'}</th><th>W–L</th><th>Win %</th><th>Avg turns to win</th></tr>${rows.map(r => `<tr><td>${label === 'Deck' && cuDecks.has(r.k) ? `<button class="stcu" data-cu="${esc(r.k)}">${esc(r.k)}<span>Cards</span></button>` : esc(r.k)}</td><td class="num">${r.n}</td><td class="num">${r.w}–${r.l}</td><td class="num">${pct(r.w, r.n)}<span class="bar2" style="width:${Math.round(r.w / r.n * 60)}px"></span></td><td class="num">${r.turns ? r.turns.toFixed(1) : '—'}</td></tr>`).join('')}</table></div>`;
  /* a best-of-three counts as one result in these tables (Zack queued a player's ask, Dec 4), like Recent duels groups it: won or lost by
     the match score; a match still being played counts as played, neither won nor lost */
  const units = []; for (const m of ms) { const last = units[units.length - 1];
    if (m.mid && last && last.mid === m.mid) { last.games.push(m); continue; } units.push(m.mid ? { mid: m.mid, games: [m] } : m); }
  const U = units.map(u => { if (!u.games) return u; const g0 = u.games[0], sc = g0.mscore || [0, 0], done = Math.max(sc[0], sc[1]) >= 2, wonG = u.games.filter(W);
    return { you: g0.you, cpu: g0.cpu, level: g0.level, result: !done ? 'open' : sc[0] > sc[1] ? 'win' : 'loss', turns: wonG.length ? wonG.reduce((x, g) => x + (g.turns || 0), 0) / wonG.length : 0 }; });
  const groupU = key => { const m = new Map(); for (const x of U) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m].map(([k, a]) => ({ k, n: a.length, w: a.filter(W).length, l: a.filter(x => x.result === 'loss').length, turns: avg(a.filter(W), x => x.turns) })).sort((a, b) => b.n - a.n); };
  const lvlName = k => levelName(k), levelRows = groupU(m => lvlName(m.level)), deckRows = groupU(m => m.you), oppRows = groupU(m => m.cpu);
  const firstRows = group(m => m.first ? 'Going first' : 'Going second');
  // insights in plain words
  const ins = [];
  const bestDeck = deckRows.filter(r => r.n >= 3).sort((a, b) => b.w / b.n - a.w / a.n)[0]; if (bestDeck) ins.push(`Your best deck so far is ${bestDeck.k}: ${bestDeck.w}–${bestDeck.l} (${pct(bestDeck.w, bestDeck.n)}).`);
  const hardOpp = oppRows.filter(r => r.n >= 3).sort((a, b) => a.w / a.n - b.w / b.n)[0]; if (hardOpp && hardOpp.w / hardOpp.n < 0.5) ins.push(`${hardOpp.k} gives you the most trouble: ${hardOpp.w}–${hardOpp.l} against it.`);
  for (const lv of LEVELS) { const r = levelRows.find(x => x.k === lv[1]); const nxt = LEVELS[LEVELS.indexOf(lv) + 1]; if (r && r.n >= 5 && r.w / r.n >= 0.7 && nxt) ins.push(`You win ${pct(r.w, r.n)} on ${lv[1]}. Ready to try ${nxt[1]}?`); }
  const f1 = firstRows.find(r => r.k === 'Going first'), f2 = firstRows.find(r => r.k === 'Going second');
  if (f1 && f2 && f1.n >= 3 && f2.n >= 3 && Math.abs(f1.w / f1.n - f2.w / f2.n) >= 0.15) ins.push(`You win ${pct(f1.w, f1.n)} going first and ${pct(f2.w, f2.n)} going second.`);
  if (reviewedMs.length >= 6) { const recent = avg(reviewedMs.slice(0, 5), m => m.mistakes), before = avg(reviewedMs.slice(5), m => m.mistakes); if (recent < before - 0.3) ins.push(`You're making fewer clear mistakes lately: ${recent.toFixed(1)} a duel, down from ${before.toFixed(1)}.`); else if (recent > before + 0.3) ins.push(`Clear mistakes are up lately (${recent.toFixed(1)} a duel, from ${before.toFixed(1)}). The duel review lists each one.`); }
  const fastest = wonMs.slice().sort((a, b) => a.turns - b.turns)[0]; if (fastest) ins.push(`Fastest win: ${fastest.turns} turns with ${fastest.you} against ${fastest.cpu} (${lvlName(fastest.level)}).`);
  if (!ins.length) ins.push('Play a few more duels and insights about your decks and levels will show up here.');
  /* Recent duels (a player's ask, 2026-12-03: "should maybe indicate the entire match result rather than each game... 2-1 or 2-0 for a win",
     and "expanding recent duels to a further backlog"): the games of one best-of-three are one row with the match score; Show more goes further
     back through everything saved in this browser (up to 400 duels) */
  const rows = []; for (const m of ms) { const last = rows[rows.length - 1];
    if (m.mid && last && last.mid === m.mid) { last.games.push(m); continue; } rows.push(m.mid ? { mid: m.mid, games: [m] } : m); }
  const unitRes = r => { if (!r.games) return r.result; const sc = r.games[0].mscore || [0, 0]; return Math.max(sc[0], sc[1]) < 2 ? 'open' : sc[0] > sc[1] ? 'win' : 'loss'; };
  const rq = stRF.q.trim().toLowerCase(), stPass = r => { const g = r.games ? r.games[0] : r;
    return (stRF.fmt === 'all' || g.fmt === stRF.fmt) && (stRF.lvl === 'all' || g.level === stRF.lvl) && (stRF.res === 'all' || unitRes(r) === stRF.res)
      && (!rq || (g.you || '').toLowerCase().includes(rq) || (g.cpu || '').toLowerCase().includes(rq)); };
  const rowsF = rows.filter(stPass), recent = rowsF.slice(0, stRecentN), anyF = rq || stRF.fmt !== 'all' || stRF.res !== 'all' || stRF.lvl !== 'all';
  const sel = (k, opts) => `<label class="stsel"><select data-rf="${k}">${opts.map(([v, l]) => `<option value="${v}"${stRF[k] === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const rfBar = `<div class="strf"><div class="dksearch strq"><svg><use href="#i-search"/></svg><input id="stQ" type="search" placeholder="Search a deck" autocomplete="off" value="${esc(stRF.q)}"></div>
    ${sel('fmt', [['all', 'Format'], ['goat', 'Goat'], ['edison', 'Edison']])}${sel('res', [['all', 'Result'], ['win', 'Wins'], ['loss', 'Losses']])}${sel('lvl', [['all', 'Level'], ...LEVELS.map(l => [l[0], l[1]])])}</div>`;
  // best of three matches (1.87): their own record, kept per browser like duels
  let bo3 = []; try { const nm = statName(); bo3 = JSON.parse(localStorage.getItem('lrplay:bo3') || '[]').filter(m => stFmt === 'all' || m.fmt === stFmt).map(m => ({ ...m, you: nm(m.fmt, m.you, m.yid) })); } catch (e) {}
  const bo3W = bo3.filter(m => m.won).length, bo3Tile = bo3.length ? tile(`${bo3W}–${bo3.length - bo3W}`, 'Best-of-three matches') : '';
  /* the record boxes count a best-of-three as one result too (a player's report on Discord, 2026-12-06: a lost game inside a won match
     broke the win streak and counted as a loss in Wins–losses); a match still being played is left out until it ends */
  const UD = U.filter(u => u.result !== 'open'), uW = UD.filter(W).length, uL = UD.filter(u => u.result === 'loss').length, uD = UD.length - uW - uL;
  let uCur = 0, uCurT = null; for (const u of UD) { if (u.result === 'draw') break; if (uCurT == null) uCurT = u.result; if (u.result !== uCurT) break; uCur++; }
  let uBest = 0, uRun = 0; for (const u of [...UD].reverse()) { if (W(u)) { uRun++; uBest = Math.max(uBest, uRun); } else uRun = 0; }
  const hid = stHidden(), tv = { duels: tile(ms.length, 'Duels'), bo3: bo3Tile, wl: tile(`${uW}–${uL}${uD ? '–' + uD : ''}`, 'Wins–losses'), rate: tile(pct(uW, UD.length), 'Win rate'),
    cur: tile(uCur ? `${uCur}${uCurT === 'win' ? 'W' : 'L'}` : '—', 'Current streak'), best: tile(uBest, 'Best win streak'), turns: tile(avgTurns ? avgTurns.toFixed(1) : '—', 'Avg turns to win'),
    moves: tile(avgActs ? Math.round(avgActs) : '—', 'Avg moves to win'), mist: tile(avgMist != null ? avgMist.toFixed(1) : '—', 'Clear mistakes a duel') };
  const shownT = ST_TILES.filter(([k]) => !hid.has(k) && tv[k]);
  $('#stBody').innerHTML = `<div class="sttiles" style="grid-template-columns:repeat(${Math.max(1, Math.min(shownT.length, 9))},minmax(0,1fr))">${shownT.map(([k]) => tv[k]).join('')}</div>
    <div class="stcols"><div>${table('By computer level', levelRows, 'Level')}${table('By your deck', deckRows, 'Deck')}${table('By opponent deck', oppRows, 'Opponent')}${table('Going first or second', firstRows, 'Turn order')}</div>
    <div><div class="stbox pn"><div class="ph">Insights</div><ul class="ins">${ins.map(x => `<li>${esc(x)}</li>`).join('')}${undone ? `<li>${undone} of these duel${undone > 1 ? 's' : ''} used Undo. ${undone > 1 ? 'They count' : 'It counts'} here, but Undo duels earn no bonus XP.</li>` : ''}</ul></div>
    <div class="stbox pn"><div class="ph rph2">Recent duels<button class="gb sm" data-rpfile><svg><use href="#i-upload"/></svg>Open a replay file<span class="shine"></span></button></div>${rfBar}${!recent.length ? `<p class="stnone">No duels match${anyF ? ' these filters' : ''}.</p>` : ''}<table class="sttab rtab"${recent.length ? '' : ' hidden'}><tr><th>Result</th><th>Your deck</th><th>Opponent</th><th>Level</th><th>Turns</th><th><span class="sr">Replay</span></th></tr>${recent.map(m => { if (m.games) { const g0 = m.games[0], sc = g0.mscore || [0, 0], done = Math.max(sc[0], sc[1]) >= 2, won = sc[0] > sc[1];
        return `<tr class="mrow"><td class="${!done ? 'res-d' : won ? 'res-w' : 'res-l'}">${done ? (won ? 'Match won' : 'Match lost') : 'Match'} <b class="msc">${sc[0]}–${sc[1]}</b>${g0.lp0 === 4000 ? RPILL : ''}${g0.rule === 'nobanlist' ? NBPILL : ''}</td><td>${esc(g0.you)}</td><td>${esc(g0.cpu)}</td><td>${esc(lvlName(g0.level))}</td><td class="num">${m.games.length} ${m.games.length === 1 ? 'game' : 'games'}</td>${rpCell(m.games[m.games.length - 1], m.games)}</tr>`; }
      return `<tr class="${m.summary ? 'click' : ''}" data-m="${m.id}"><td class="${m.result === 'win' ? 'res-w' : m.result === 'loss' ? 'res-l' : 'res-d'}">${m.result === 'win' ? 'Win' : m.result === 'loss' ? (m.gaveUp ? 'Gave up' : 'Loss') : 'Draw'}${(m.lp0 === 4000 ? RPILL : '') + (m.rule === 'nobanlist' ? NBPILL : '')}</td><td>${esc(m.you)}</td><td>${esc(m.cpu)}</td><td>${esc(lvlName(m.level))}</td><td class="num">${m.turns}</td>${rpCell(m)}</tr>`; }).join('')}</table>${rowsF.length > recent.length ? `<button class="gb sm stmore" data-more>Show more · ${rowsF.length - recent.length} older<span class="shine"></span></button>` : ''}<div class="mute" style="font-size:14px;margin-top:8px">Click a duel to read its review. The last ${RP_KEEP} duels keep a replay; star one to keep it longer.${undone ? ` ${undone} duel${undone > 1 ? 's' : ''} where you used Undo ${undone > 1 ? 'aren\'t' : 'isn\'t'} counted.` : ''}</div></div></div></div>`;
  { const q = $('#stQ'); q.oninput = () => { const at = q.selectionStart; stRF.q = q.value; stRecentN = 12; renderStats(); const q2 = $('#stQ'); q2.focus(); try { q2.setSelectionRange(at, at); } catch (x) {} };
    $$('#stBody [data-rf]').forEach(el => { el.onchange = () => { stRF[el.dataset.rf] = el.value; stRecentN = 12; S.play('click'); renderStats(); }; }); }
  $('#stBody').onclick = e => { if (e.target.closest('[data-more]')) { stRecentN += 20; S.play('click'); return renderStats(); }
    { const cu = e.target.closest('[data-cu]'); if (cu) { S.play('click'); return cardUse(cu.dataset.cu, ms); } }
    if (e.target.closest('[data-rpfile]')) return rpPickFile();
    const rb = e.target.closest('[data-rw]'); if (rb) { e.stopPropagation(); const a = rb.dataset.rw, id = rb.dataset.id;
      if (a === 'watch') return watchReplay(id, 'stats'); if (a === 'star') return rpStar(id).then(() => renderStats()); if (a === 'more') return rpMore(id, (rb.dataset.g || '').split(',').filter(Boolean)); return; } const r = e.target.closest('tr[data-m]'); if (!r) return; statReview(r.dataset.m); };
}

// the Boxes key: a checkbox per top box; the last one on can't be turned off
function stBoxes() {
  const old = $('#stBxp'); if (old) { old.remove(); return; }
  const p = document.createElement('div'); p.id = 'stBxp'; p.className = 'pn stbxp'; let bo3n = 0; try { bo3n = JSON.parse(localStorage.getItem('lrplay:bo3') || '[]').length; } catch (e) {}
  const list = ST_TILES.filter(([k]) => k !== 'bo3' || bo3n);
  const paint = () => { const h = stHidden(), on = list.filter(([k]) => !h.has(k)).length;
    p.innerHTML = `<div class="ph">Stat boxes</div>${list.map(([k, l]) => { const c = !h.has(k); return `<label class="stbxr"><input type="checkbox" data-bx="${k}"${c ? ' checked' : ''}${c && on === 1 ? ' disabled' : ''}><span>${esc(l)}</span></label>`; }).join('')}<p class="mute">At least one box stays on.</p>`; };
  paint(); $('#s-stats').appendChild(p);
  const near = $('#stFmt [data-boxes]'); if (near && !MOBILE) { const sr = $('#s-stats').getBoundingClientRect(), r = near.getBoundingClientRect(); p.style.left = Math.max(20, (r.right - sr.left) / scale - 300) + 'px'; p.style.top = ((r.bottom - sr.top) / scale + 8) + 'px'; }
  p.onchange = e => { const c = e.target.closest('[data-bx]'); if (!c) return; const h = stHidden(); if (c.checked) h.delete(c.dataset.bx); else h.add(c.dataset.bx);
    try { localStorage.setItem('lrplay:sthide', JSON.stringify([...h])); } catch (x) {} S.play('click'); paint(); renderStats(); };
  const off = e => { if (!p.isConnected) return document.removeEventListener('pointerdown', off, true); if (!p.contains(e.target) && !e.target.closest('[data-boxes]')) { p.remove(); document.removeEventListener('pointerdown', off, true); } };
  document.addEventListener('pointerdown', off, true);
}

/* ---------- results ---------- */
async function endDuel(over) {
  if (!D || D.over) return; if (RP) { D.over = over; clearInteract(); setPrompt(null); return rpEndCard(); }   // a replay reached its end: no result, nothing saved
  D.over = over; duelLive(false); clearResume(); clearInteract(); setPrompt(null); $('#prompt').classList.add('hidden');
  if (over.restart) { if (!RP) gaEvent('duel_finish', { format: D.fmt, level: SEL.level, result: 'loss', turns: D.turn }); try { recordMatch(over, null); } catch (e) { console.error(e); }
    return startDuel(null, restartSetup()); }
  if (D.mystery) { D.mystery = false; $('#whoOp').textContent = 'Computer · ' + D.cpuDeck.name; $('#emOp').style.backgroundImage = `url(${artUrl(posterId(D.fmt, D.cpuDeck))})`; toast(`The mystery deck was ${D.cpuDeck.name}.`); }
  const win = over.winner === 0; if ((SET.music ?? 50) > 0 && !SET.muted) S.music(win ? 'win' : 'lose'); else S.play(win ? 'win' : 'lose');   // 1.90: the music's sting, or the old sound with music off
  if (MATCH && !RP && (!D.rewound || MATCH.pr)) { if (over.winner === 0 || over.winner === 1) MATCH.score[over.winner]++; MATCH.games.push({ w: over.winner, turns: D.turn, first: D.first }); MATCH.lastW = over.winner;
    MATCH.done = MATCH.score[0] >= 2 || MATCH.score[1] >= 2; if (MATCH.done && !MATCH.pr) recordBo3(MATCH); matchChip(); }
  if (!RP && !D.rewound) gaEvent('duel_finish', { format: D.fmt, level: SEL.level, result: win ? 'win' : over.winner === -1 ? 'draw' : 'loss', turns: D.turn });
  if (D.tut) { tutClear(); tutWatch(false); await banner(win ? 'Victory' : 'Defeat', '', !win); return tutEnd(win); }   // the tutorial: its own end card
  await banner(win ? 'Victory' : over.winner === -1 ? 'Draw' : 'Defeat', '', !win);
  if (D.practice) return prEnd(win, over);   // practice: no results screen, just Restart, Edit setup or Back
  await sleep(500);
  const st = D.stats, lpYou = D.lp[0];
  $('#resHero').className = 'res-hero' + (win ? '' : ' lose');
  $('#resHero').innerHTML = `<div class="cap mute" style="font-size:18px">Turn ${D.turn} · ${D.fmt === 'goat' ? 'Goat' : 'Edison'} · ${levelName(SEL.level)}</div><div class="disp">${MATCH && MATCH.done && !RP ? (MATCH.score[0] > MATCH.score[1] ? 'Match won' : 'Match lost') : win ? 'Victory' : over.winner === -1 ? 'Draw' : 'Defeat'}</div><p>${MATCH && !RP ? `Best of three · You ${MATCH.score[0]}–${MATCH.score[1]} · ` : ''}${esc(whyText(over, win))}</p>`;
  const tiles = [[lpYou, 'Life Points left'], [st.biggest, 'Biggest hit'], [st.destroyed, "Computer's cards destroyed"], [D.turn, 'Turns'], [st.summons, 'Summons'], [st.chains, 'Cards activated']];
  $('#resTiles').innerHTML = tiles.map(([n, l]) => `<div class="tile pn"><div class="n disp">${n}</div><div class="l">${l}</div></div>`).join('');
  { const xb = $('#resXp'); xb.hidden = true; xb.innerHTML = ''; D.xpf = null;
    if (RANKS_ON && !RP && !D.rewound && !over.restart) { const f = xpFacts(over); D.xpf = { ...f, xk: xpKey() }; D.xpH = xpAfterDuel(f, xb); } }
  renderReview(D.summary || null); recordMatch(over, D.summary || null);   // saved now; the review joins the saved game when it's ready (gotSummary)
  // the duel's setup and moves: kept as this duel's replay in this browser (1.89), and sent to Learn Retro when Link my duels allows it
  if (!D.rewound) { D.saveOver = over; W.postMessage({ type: 'report', for: 'save' }); }
  { const rw = $('#resRew'); if (rw) rw.hidden = false; }
  postDuelBar(win ? 'Victory' : over.winner === -1 ? 'Draw' : 'Defeat', win);
}
/* ---------- best of three (1.87; Zack OK'd the mock-ups 2026-12-01, a player's request): first to two wins, siding between games, the
   loser of the last game picks who goes first. MATCH holds both decks as they stand after siding, the score and each game. ---------- */
let MATCH = null, sideWait = null;
const MATCH_TILES = [
  { k: 'single', name: 'Single duel', tag: 'Quick', art: 73580471, blurb: 'One duel against the computer. Win it and you are done.' },
  { k: 'bo3', name: 'Best of three', tag: 'New', art: 72989439, blurb: 'First to win 2 duels. Swap cards in from your Side Deck between games, and the loser picks who goes first. The match saves if the game closes.' },
];
// Rapid Retro (1.91): the mode the player picked, its Life Points and how it's shown
const RMODES = [
  { k: 8000, name: 'Standard Retro', icon: 'i-swords', art: 89631139, line: 'The full game. 8000 Life Points, the way it was played.' },
  { k: 4000, name: 'Rapid Retro', icon: 'i-zap', art: 20932152, line: 'Faster games. Half the Life Points, same cards and rules.' },
];
const modeLP = () => V191 && SEL.lp === 4000 ? 4000 : 8000;
const curMode = () => RMODES[modeLP() === 4000 ? 1 : 0];
const ico = (id, c = 'lpi') => `<svg class="${c}"><use href="#${id}"/></svg>`;
// Play as (Zack picked R2, 2026-12-06): Draft, Sealed and Random & Jank pick the mode on their first screen; the pick is shared with Duel modes
function playAs() {
  if (!V191) return lvRow();
  const cur = modeLP();
  return `<div class="r2row"><span class="r2lab">Play as</span><div class="r2keys">${RMODES.map(m => `<button class="r2k${m.k === 4000 ? ' q' : ''}${m.k === cur ? ' on' : ''}" data-pa="${m.k}"><span class="r2ic">${ico(m.icon)}</span><span class="r2t"><b>${m.name}</b><small>${m.k} LP</small></span>${m.k === cur ? `<span class="r2ck">${ico('i-check')}</span>` : ''}</button>`).join('')}</div>${lvKey()}<span class="r2note">Saved for next time</span></div>${lvRow()}`;
}
// Computer level for Draft, Sealed and Random & Jank (Zack, 2026-12-07: "we can add a difficulty selector for other modes"); shared with Duel modes
// computers: one key in the header beside Play as that steps through the levels (like the phone's Level key); phones: the four-key row
function lvKey() { const i = Math.max(0, LEVELS.findIndex(l => l[0] === SEL.level)); return `<span class="r2lab r2cl">Computer</span><button class="r2k r2cyc" data-lvc title="${esc(LEVELS[i][2])}"><span class="r2t"><b>${LEVELS[i][1]}</b><small>${TAP()[0].toUpperCase() + TAP().slice(1)} to change</small></span></button>`; }
document.addEventListener('click', e => { const k = e.target.closest('.r2k[data-lvc]'); if (!k) return; e.stopPropagation(); S.play('click'); const i = LEVELS.findIndex(l => l[0] === SEL.level); SEL.level = LEVELS[(i + 1) % LEVELS.length][0]; saveSel(); const row = k.closest('.r2row'); if (row) { const lv = row.nextElementSibling; if (lv && lv.classList.contains('r2lv')) lv.remove(); row.outerHTML = playAs(); } }, true);
function lvRow() { return `<div class="r2row r2lv"><span class="r2lab">Computer level</span><div class="r2keys">${LEVELS.map(([k, n]) => `<button class="r2k${SEL.level === k ? ' on' : ''}" data-lv2="${k}" title="${esc(LEVELS.find(l => l[0] === k)[2])}"><span class="r2t"><b>${n}</b></span></button>`).join('')}</div></div>`; }
document.addEventListener('click', e => { const k = e.target.closest('.r2k[data-lv2]'); if (!k) return; e.stopPropagation(); S.play('click'); SEL.level = k.dataset.lv2; saveSel(); const row = k.closest('.r2lv'); if (row) row.outerHTML = lvRow(); }, true);
document.addEventListener('click', e => { const k = e.target.closest('.r2k[data-pa]'); if (!k) return; e.stopPropagation(); S.play('click'); setMode(+k.dataset.pa); const row = k.closest('.r2row'); if (row) { const lv = row.nextElementSibling; if (lv && lv.classList.contains('r2lv')) lv.remove(); row.outerHTML = playAs(); } }, true);
function setMode(lp) { SEL.lp = lp === 4000 ? 4000 : 8000; if (SEL.lp === 4000) SEL.rapidSeen = 1; saveSel(); }
// Banlist row on Draft and Sealed (game-design's No Banlist spec, 2026-12-07; Zack: "approved"): Standard or No banlist, remembered per mode
const banOf = m => (V192 && (SEL.ban || {})[m] === 'nb' ? 'nb' : 'std');
function banRow(m) { if (!V192) return ''; const nb = banOf(m) === 'nb', k = (v, ic, n, sub) => `<button class="r2k${(v === 'nb') === nb ? ' on' : ''}" data-bn="${v}"><span class="r2ic">${ico(ic)}</span><span class="r2t"><b>${n}</b><small>${sub}</small></span>${(v === 'nb') === nb ? `<span class="r2ck">${ico('i-check')}</span>` : ''}</button>`;
  return `<div class="r2row r2ban" data-ban="${m}"><span class="r2lab">Banlist</span><div class="r2keys">${k('std', 'i-list', 'Standard', 'Format banlist')}${k('nb', 'i-x', 'No banlist', '3 of any card')}</div></div>`; }
document.addEventListener('click', e => { const k = e.target.closest('.r2k[data-bn]'); if (!k) return; e.stopPropagation(); const row = k.closest('.r2ban'), m = row && row.dataset.ban; if (!m) return; S.play('click'); SEL.ban = { ...(SEL.ban || {}), [m]: k.dataset.bn }; saveSel(); row.outerHTML = banRow(m); }, true);
const poolFor = (m, pk) => banOf(m) === 'nb' ? nbPool(pk) : pk;   // the pool a tile starts, with the mode's Banlist pick
// Pick your match (Zack picked option G, 2026-12-06): one tile per format, older formats first, Single duel and Best of three inside each
const RFMTS = [
  { k: 'goat', name: 'Goat', art: 73915051, col: '#e9dcc6', era: 'Summer 2005', line: 'Scapegoat, Chaos and classic control.' },
  { k: 'edison', name: 'Edison', art: 44508094, col: '#c2410c', era: 'April 2010', line: 'Synchros, Blackwings, Frogs and Plants.' },
];
const RMT = { single: { name: 'Single duel', icon: 'i-swords', short: 'One duel, win and done.' }, bo3: { name: 'Best of three', icon: 'i-trophy', short: 'First to 2 wins, with siding.' } };
function renderMatchPick() {
  $('#lpOpt').innerHTML = ''; if (!V191) SEL.lp = 8000;
  const scr = $('#s-match'); scr.classList.toggle('nfs', V191); $('#matchRow').hidden = V191;
  { const k = scr.querySelector('.keybar .key'); if (k) k.textContent = V191 ? '1-4' : '1 2'; }
  let box = $('#matchAlt'), chip = $('#modeChip');
  if (!V191) { if (box) box.remove(); if (chip) chip.remove(); renderMatchTiles(); return; }
  scr.querySelector('.htitle').textContent = 'Pick your match';
  scr.querySelector('.crumbs').innerHTML = ['Mode', 'Match', 'Decks', 'Duel'].map((x, i) => `<span${i === 1 ? ' class="on"' : ''}>${x}</span>`).join('<i></i>');
  const m = curMode(), q = m.k === 4000; scr.classList.toggle('q-on', q);
  if (!chip) { chip = document.createElement('div'); chip.id = 'modeChip'; scr.querySelector('.htitle').after(chip); }
  chip.className = 'nfchip' + (q ? ' q' : ''); chip.innerHTML = `<span class="nc-ic">${ico(m.icon)}</span><span class="nc-t"><small>Mode</small><b>${m.name} · ${m.k} LP</b></span><button class="nc-chg" data-chg>Change</button>`;
  if (!box) { box = document.createElement('div'); box.id = 'matchAlt'; box.className = 'nf'; $('#matchRow').after(box); }
  const last = SEL.combo || {}, n = 1;
  readyP.then(() => {
    let i = 0;
    box.innerHTML = `<div class="gg">${RFMTS.map(f => { const rd = readyDecks(f.k).length, all = allDecks(f.k).length;
      const key = k => { const on = last.f === f.k && last.m === k; i++; return `<button class="gg-k${on ? ' last' : ''}" data-f="${f.k}" data-m="${k}"${PHONE ? '' : ` title="Press ${i}"`}><span class="gg-ki">${ico(RMT[k].icon)}</span><span class="gg-kt"><b>${RMT[k].name}</b><small>${RMT[k].short}</small></span>${on ? `<span class="gg-lc">${ico('i-check')}</span>` : ''}</button>`; };
      return `<div class="gg-t" style="--fc:${f.col}">${tileBg(f.art)}<span class="gg-rdy">${rd === all ? `${rd} decks ready` : `${rd} of ${all} decks ready`}</span>
        <div class="gg-b"><b class="gg-n">${f.name}</b><span class="gg-e">Yu-Gi-Oh! as of ${f.era}. ${f.line}</span><div class="gg-keys">${key('single')}${key('bo3')}</div></div></div>`; }).join('')}</div>`; });
}
function renderMatchTiles() {
  $('#matchRow').innerHTML = MATCH_TILES.map((m, i) => `<div class="fmt" data-bo="${m.k}">${tileBg(m.art)}<span class="tg${i ? ' hot' : ''}">${m.tag}</span><div class="txt"><h3 class="disp">${esc(m.name)}</h3><p>${esc(m.blurb)}</p></div></div>`).join('');
}
$('#s-match').addEventListener('click', e => {
  if (e.target.closest('[data-chg]')) { S.play('click'); show('mode'); return; }
  const k = e.target.closest('.gg-k'); if (!k) return; const f = k.dataset.f;
  if (!readyDecks(f).length) { toast('No deck in this format is ready yet.'); S.play('error'); return; }
  SEL.fmt = f; SEL.combo = { f, m: k.dataset.m }; saveSel(); pickMatch(k.dataset.m);
});
function modeBadge() {
  { const cs = $$('#s-deck .crumbs span'); if (cs[2]) cs[2].textContent = DKPR ? 'Setup' : 'Duel'; }
  if (DKPR) { const b0 = $('#modeBadge'), c = $('#s-deck .crumbs span'); if (b0) b0.remove(); if (c) c.textContent = 'Practice'; return; }
  let b = $('#modeBadge'); if (!V191) { if (b) b.remove(); return; }
  { const c = $('#s-deck .crumbs span'); if (c) c.textContent = 'Match'; }
  const m = curMode(), q = m.k === 4000;
  if (!b) { b = document.createElement('span'); b.id = 'modeBadge'; }
  b.className = 'mbadge' + (q ? ' q' : '') + (MOBILE ? ' m' : ''); b.innerHTML = `${ico(m.icon)}<b>${MOBILE ? m.name : m.name + ' · ' + m.k + ' LP'}</b>${MOBILE ? `<span>${m.k} LP</span>` : ''}`;
  const t = $('#deckTitle'); if (MOBILE) { if (t.nextElementSibling !== b) t.after(b); } else if (b.parentNode !== t) t.appendChild(b); else t.appendChild(b);
}
function pickMatch(k) { SEL.bo3 = k === 'bo3'; saveSel(); S.unlock(); show('deck'); }
$('#matchRow').addEventListener('click', e => { const t = e.target.closest('[data-bo]'); if (t) pickMatch(t.dataset.bo); });
function recordBo3(M) { try { const a = JSON.parse(localStorage.getItem('lrplay:bo3') || '[]'); a.unshift({ at: Date.now(), fmt: M.fmt, you: M.you.name, ...(M.you.id && MY().some(x => x.id === M.you.id) ? { yid: M.you.id } : {}), cpu: M.cpu.name, score: M.score, won: M.score[0] > M.score[1], level: M.level }); localStorage.setItem('lrplay:bo3', JSON.stringify(a.slice(0, 200))); } catch (e) {} }
// the score on the board
function matchChip() {
  let c = $('#mScore'); const mock = new URLSearchParams(location.search).get('scoremock');   // ?scoremock=a|b|c: mock-ups of the score on the board
  if (mock && table && table.board) table.board.setScore({ style: mock, you: 1, cpu: 0, game: 2 });
  if (!MATCH || !D || !D.match) { if (c) c.hidden = true; if (!mock && table && table.board && table.board.setScore) table.board.setScore(null); return; }
  // the score as big numbers in the Rewind table's tape strip (Zack, 2026-12-01: picked B); other tables keep the corner score
  const B2 = table && table.board && table.board.canScore && table.board.canScore();
  if (B2) { table.board.setScore({ style: 'b', you: MATCH.score[0], cpu: MATCH.score[1], game: D.match }); if (c) c.hidden = true; return; }
  if (!c) { c = document.createElement('div'); c.id = 'mScore'; c.className = 'mscore'; $('#s-duel').appendChild(c); }
  c.hidden = false; c.innerHTML = `<span>Game ${D.match}</span><b>You ${MATCH.score[0]} – ${MATCH.score[1]}</b>`;
}
// between games: the computer sides (AI.side in the duel host), then you side and the loser picks who goes first
async function sideScreen() {
  const M = MATCH; if (!M) return; M.game = M.games.length + 1;
  const cs = await new Promise(res => { sideWait = res; W.postMessage({ type: 'side', main: M.cpu.main, side: M.cpu.side || [], extra: M.cpu.extra, fmt: M.fmt, game: M.game, won: M.lastW === 1 }); setTimeout(() => { if (sideWait === res) { sideWait = null; res(null); } }, 4000); });
  if (cs && cs.main && cs.main.length === M.cpu.main.length) { M.cpu.main = cs.main; M.cpu.side = cs.side; }
  try { localStorage.setItem(RESUME_K, JSON.stringify({ kind: 'side', at: Date.now(), v: NOTES[0].v, fmt: M.fmt, you: M.you, cpu: M.cpu, match: M })); } catch (e) {}
  const f = M.fmt, main = M.you.main.map(String), side = (M.you.side || []).map(String);
  /* siding (a player's ask with videos, 2026-12-03, Zack: "select multiple cards at a time... highlight 3 cards in your main deck and then 3 cards
     in your side deck... click something like swap"): pick any number of Main Deck cards to take out and the same number of Side Deck cards to
     bring in, then Swap; a swapped card tapped again goes back */
  let pairs = [], selM = [], selS = [];   // pairs: [main index, side index]; selM/selS: picked, not yet swapped
  const youPick = M.lastW !== 0, old = $('#sideScr'); if (old) old.remove();
  const p = document.createElement('div'); p.className = 'pn sidescr'; p.id = 'sideScr'; stage.appendChild(p);
  let firstPick = youPick ? 0 : 1;
  const rows = (ids, z, slots) => { const n = Math.max(ids.length, slots), out = []; for (let r = 0; r < Math.max(1, Math.ceil(n / 10)); r++) { out.push(`<span class="rn">${(r + 1) * 10}</span>`); for (let i = r * 10; i < r * 10 + 10; i++) {
      if (i >= n) { out.push('<div class="x gap"></div>'); continue; } if (i >= ids.length) { out.push('<div class="x slot"></div>'); continue; }
      /* a swapped card moves to the other deck on screen, into the spot of the card it replaced (a player's ask, 2026-12-03: "maybe actually
         swap the cards in and out of the main deck visually"); tap it to swap it back */
      const pr = pairs.find(q => (z === 'm' ? q[0] : q[1]) === i), on = (z === 'm' ? selM : selS).includes(i), shown = pr ? (z === 'm' ? side[pr[1]] : main[pr[0]]) : ids[i];
      out.push(`<div class="x${pr ? (z === 'm' ? ' sin' : ' sout') : ''}${on ? ' on' : ''}" data-z="${z}" data-i="${i}"${pr ? ` title="${z === 'm' ? 'Swapped in from your Side Deck' : 'Swapped out of your Main Deck'}. ${TOUCH ? 'Tap' : 'Click'} to swap it back."` : ''}><img alt="" src="${artUrl(shown)}"></div>`); } }
    return `<div class="r10">${out.join('')}</div>`; };
  const draw = () => {
    const lostTxt = M.lastW === 0 ? 'The computer lost the last game, so it picks: it goes first.' : M.lastW === 1 ? `You lost game ${M.game - 1}, so you pick` : 'That game was a draw, so you pick';
    p.innerHTML = `<div class="sh"><h2 class="disp">Game ${M.game} · Side your deck</h2><div class="sc"><b>You ${M.score[0]}</b> – <b>${M.score[1]}</b> Computer · ${esc(M.cpu.name)}</div>
      <p class="mute">${side.length ? `${TOUCH ? 'Tap' : 'Click'} the Main Deck cards to take out and the same number of Side Deck cards to bring in, then Swap. Your Main Deck stays at ${main.length}. Swapped cards move to the other deck; ${TOUCH ? 'tap' : 'click'} one to swap it back.` : 'This deck has no Side Deck. Add one in the Deck Builder or the deck list for your next match.'}</p></div>
      ${side.length ? `<div class="swbar"><span class="swc"><b class="o">${selM.length}</b> out of Main <i>·</i> <b class="n">${selS.length}</b> in from Side</span><span class="swh">${selM.length !== selS.length && (selM.length || selS.length) ? 'Pick the same number from each' : ''}</span><button class="gb sm" data-reset ${pairs.length ? '' : 'disabled'} title="Put every swapped card back">Reset deck<span class="shine"></span></button><button class="gb sm" data-clr ${selM.length || selS.length ? '' : 'disabled'}>Clear<span class="shine"></span></button><button class="gb sm pri" data-swap ${selM.length && selM.length === selS.length ? '' : 'disabled'}><svg><use href="#i-redo2"/></svg>Swap${selM.length && selM.length === selS.length ? ' ' + selM.length : ''}${TOUCH ? '' : '<kbd>Space</kbd>'}<span class="shine"></span></button></div>` : ''}
      <div class="sb"><div class="col"><div class="dsec"><span class="dsl">Main Deck · ${main.length}</span><i>${pairs.length ? `${pairs.length} swapped in` : ''}</i></div>${rows(main, 'm', main.length)}</div>
      ${side.length ? `<div class="col"><div class="dsec"><span class="dsl">Side Deck · ${side.length}</span><i>${pairs.length ? `${pairs.length} swapped out` : ''}</i></div>${rows(side, 's', 15)}</div>` : ''}</div>
      <div class="sf"><span class="who">${lostTxt}</span>${youPick ? `<div class="kswitch"><button data-fp="0" class="${firstPick === 0 ? 'on' : ''}">Go first</button><button data-fp="1" class="${firstPick === 1 ? 'on' : ''}">Go second</button></div>` : ''}
      <button class="gb pri" data-go><svg><use href="#i-swords"/></svg>Start game ${M.game}<span class="shine"></span></button></div>`;
  };
  draw();
  /* Space swaps the picked cards, like Space does the main action in a duel (a player's ask, Discord #suggestions Dec 7; Zack pressed Start building) */
  const onKey = e => { if (!p.isConnected) return document.removeEventListener('keydown', onKey, true);
    if (e.code !== 'Space' && e.key !== ' ') return; if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const sw = p.querySelector('[data-swap]'); if (sw && !sw.disabled) sw.click(); };
  document.addEventListener('keydown', onKey, true);
  p.onclick = e => {
    const fp = e.target.closest('[data-fp]'); if (fp) { firstPick = +fp.dataset.fp; S.play('click'); return draw(); }
    if (e.target.closest('[data-clr]')) { selM = []; selS = []; S.play('click'); return draw(); }
    if (e.target.closest('[data-reset]')) { pairs = []; selM = []; selS = []; S.play('click'); return draw(); }   // Reset deck: back to the list you started the match with this game
    if (e.target.closest('[data-swap]')) { if (!selM.length || selM.length !== selS.length) return; for (let k = 0; k < selM.length; k++) pairs.push([selM[k], selS[k]]); selM = []; selS = []; S.play('select'); return draw(); }
    if (e.target.closest('[data-go]')) {
      const nm = [...main], ns = [...side]; for (const [mi, si] of pairs) { nm[mi] = side[si]; ns[si] = main[mi]; }
      M.you = { ...M.you, main: nm, side: ns }; p.remove(); S.play('click');
      return startDuel(null, { fmt: f, you: M.you, cpu: M.cpu, first: youPick ? firstPick : 1, match: true, ...(M.pr ? { practice: { mg: true } } : {}) }); }
    const t = e.target.closest('[data-z]'); if (!t) return; const z = t.dataset.z, i = +t.dataset.i; S.play('click');
    const pi = pairs.findIndex(q => (z === 'm' ? q[0] : q[1]) === i); if (pi >= 0) { pairs.splice(pi, 1); return draw(); }
    const L = z === 'm' ? selM : selS, k = L.indexOf(i); if (k >= 0) L.splice(k, 1); else L.push(i);
    draw();
  };
  /* reading a card while siding (Discord #suggestions, Dec 6, Hotfix v735): on computers pointing at a card shows it big with its text on
     the far side of the screen; on phones a tap picks the card to swap, so press and hold opens the card sheet */
  const idAt = t => { const z = t.dataset.z, i = +t.dataset.i, pr = pairs.find(q => (z === 'm' ? q[0] : q[1]) === i); return pr ? (z === 'm' ? side[pr[1]] : main[pr[0]]) : (z === 'm' ? main : side)[i]; };
  if (MOBILE) { let hold = null, ate = false;
    p.addEventListener('contextmenu', e => { const t = e.target.closest('[data-z]'); if (t) { e.preventDefault(); if (!ate) cardSheet(idAt(t), f); } });
    p.addEventListener('pointerdown', e => { const t = e.target.closest('[data-z]'); if (!t) return; const x = e.clientX, y = e.clientY; ate = false;
      hold = { x, y, t: setTimeout(() => { hold = null; ate = true; if (navigator.vibrate) navigator.vibrate(12); cardSheet(idAt(t), f); }, 430) }; });
    const stop = () => { if (hold) clearTimeout(hold.t); hold = null; };
    p.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) stop(); });
    p.addEventListener('pointerup', stop); p.addEventListener('pointercancel', stop);
    p.addEventListener('click', e => { if (ate) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true); }
  else { let shown = null;
    p.addEventListener('mouseover', e => { const t = e.target.closest('[data-z]'); if (!t || t === shown) return; shown = t; const id = idAt(t), r = rec(f, id); if (!r) return;
      let q = $('#sdPeek'); if (!q) { q = document.createElement('div'); q.id = 'sdPeek'; q.className = 'pn sdpeek'; p.appendChild(q); }
      q.innerHTML = `<img alt="" src="${artUrl(id)}"><h4>${esc(r.n)}</h4><div class="meta">${esc(cardMeta(r, 1))}</div>${statRow(r)}<p>${esc(cardText(f, r))}</p>`;
      const pr = p.getBoundingClientRect(), tr = t.getBoundingClientRect(); q.classList.toggle('left', tr.left + tr.width / 2 > pr.left + pr.width / 2); q.hidden = false; });
    p.addEventListener('mouseout', e => { const t = e.target.closest('[data-z]'); if (t && !(e.relatedTarget && t.contains(e.relatedTarget))) { shown = null; const q = $('#sdPeek'); if (q) q.hidden = true; } }); }
}
/* after a duel (a player's request, 2026-12-01: "stay on the final board and read the log before the review screen opens"): the final board
   stays with the duel log open and a bar: Duel log, Rewind, See results. Enter or Esc goes on to the results. */
function postDuelBar(res, win) {
  const old = $('#postBar'); if (old) old.remove();
  const b = document.createElement('div'); b.className = 'pn postbar' + (win ? '' : ' lose'); b.id = 'postBar';
  const mx = MATCH && !RP, next = mx && !MATCH.done;
  b.innerHTML = `<div class="pbt"><small>${mx ? `Game ${MATCH.games.length} · You ${MATCH.score[0]}–${MATCH.score[1]}` : 'Duel over'}</small><b class="disp">${mx && MATCH.done ? (MATCH.score[0] > MATCH.score[1] ? 'Match won' : 'Match lost') : esc(res)}</b></div><div class="pbk"><button class="gb sm" data-p="log"><svg><use href="#i-log"/></svg>Duel log<span class="shine"></span></button>${D && D.rewindOk !== false && !mx ? '<button class="gb sm" data-p="rew"><svg><use href="#i-undo"/></svg>Rewind<span class="shine"></span></button>' : ''}${next ? '<button class="gb sm" data-p="res">Results<span class="shine"></span></button><button class="gb sm pri" data-p="side">Side for game ' + (MATCH.games.length + 1) + '<svg><use href="#i-tr"/></svg><span class="shine"></span></button>' : '<button class="gb sm pri" data-p="res">See results<svg><use href="#i-tr"/></svg><span class="shine"></span></button>'}</div>`;
  $('#layer').appendChild(b);
  b.onclick = e => { const k = e.target.closest('[data-p]'); if (!k) return; const a = k.dataset.p;
    if (a === 'log') { $('#tLog').onclick(); } if (a === 'rew') rewindPick(); if (a === 'res') goResults(); if (a === 'side') { b.remove(); const l = $('#logp'); if (l) l.remove(); sideScreen(); } };
  if (!MOBILE && !$('#logp')) $('#tLog').onclick();   // phones: the board stays in view, the log is one tap away
}
function goResults() { { const sh = $('#resShare'); if (sh) sh.hidden = SET.share === false; } const b = $('#postBar'); if (b) b.remove(); const l = $('#logp'); if (l) l.remove(); S.play('click'); show('results');
  const ra = $('#resAgain'); if (ra) ra.firstChild && ra.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = matchNext() ? (MOBILE ? `Game ${MATCH.games.length + 1}` : `Side for game ${MATCH.games.length + 1}`) : 'Rematch'; /* phones: the key is a third of the width */ }); }
// the duel log over the results screen
function logDialog() { if (!D || !D.log) return; S.play('click');
  const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg logdlg';
  p.innerHTML = `<h3 class="disp">Duel log</h3><div class="lines">${D.log.map(l => `<div class="${/^— Turn/.test(l) ? 'turn' : ''}">${esc(l)}</div>`).join('')}</div><div class="btns"><button class="gb" data-x>Close<span class="shine"></span></button></div>`;
  (cur === 'duel' ? $('#layer') : stage).append(v, p); if (MOBILE && typeof phoneSheet === 'function') phoneSheet(p, () => { v.remove(); p.remove(); });
  const ln = p.querySelector('.lines'); ln.scrollTop = ln.scrollHeight; const close = () => { v.remove(); p.remove(); S.play('click'); }; v.onclick = close; p.querySelector('[data-x]').onclick = close; }
/* Rewind (a player's request, 2026-12-01: "rewind to a specific point in the duel and try a different play"): every play you made, newest
   first, grouped by turn; picking one puts the duel back just before it and you play on against the computer. A rewound duel is practice:
   it never counts in your stats or gets sent. */
let rewindWait = null, peekWait = null;
/* a small drawing of a position (the Rewind preview): both fields as card art, face-down cards as backs, Life Points, hand and pile counts */
function miniBoard(v) {
  const card = (c, mz) => !c ? '<i class="mb0"></i>' : c.id != null && c.pos !== 'set' ? `<i class="mbc${c.pos === 'def' ? ' df' : ''}" style="background-image:url(${artUrl(c.id)})"></i>` : `<i class="mbc bk${mz ? ' df' : ''}"></i>`;
  const row = (arr, mz) => Array.from({ length: 5 }, (_, k) => card(arr && arr[k], mz)).join('');
  const side = (P, who, op) => `<div class="mbs ${op ? 'op' : ''}"><div class="mbh"><b>${who}</b><span>${P.lp} LP</span><span>${P.hand.length} in hand</span><span>GY ${P.gy.length}</span></div>${op ? `<div class="mbr">${row(P.st)}</div><div class="mbr">${row(P.m, 1)}</div>` : `<div class="mbr">${row(P.m, 1)}</div><div class="mbr">${row(P.st)}</div>`}</div>`;
  return `<div class="mboard">${side(v.p[1], 'Computer', true)}<div class="mbmid">Turn ${v.turn} · ${PH[v.phase] || v.phase}</div>${side(v.p[0], 'You', false)}</div>`;
}
function rewindPick() { if (!D) return; S.play('click'); rewindWait = pts => {
  const v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg rewdlg';
  const rows = pts.slice().reverse().map(x => `<button class="gb wide" data-r="${x.i}"><span class="rt">Turn ${x.turn}</span><span class="lbl">${esc(x.what)}</span><span class="shine"></span></button>`).join('');
  p.innerHTML = `<h3 class="disp">Rewind</h3><p class="mute">Go back to just before one of your plays and try something else. Rewound duels are practice and don't count in your stats.</p><div class="opts rewl">${rows || '<p class="mute">No plays of yours to go back to.</p>'}</div><div class="btns"><button class="gb" data-x>Cancel<span class="shine"></span></button></div>`;
  (cur === 'duel' ? $('#layer') : stage).append(v, p); if (MOBILE && typeof phoneSheet === 'function') phoneSheet(p, () => { v.remove(); p.remove(); });
  const close = () => { v.remove(); p.remove(); }; v.onclick = close;
  /* tapping a play shows the board just before it, with Rewind to here (a player's ask, 2026-12-03: "if you click on it and it drops down into a
     screenshot of the game state, and asks you if that's where you want to rewind to before sending you there"); this replaces the old are-you-sure box */
  p.onclick = e => { if (e.target.closest('[data-x]')) { S.play('click'); return close(); }
    const go = e.target.closest('[data-rwgo]'); if (go) { const i = +go.dataset.rwgo, pt = pts.find(x => x.i === i); close(); doRewind(i, pt); return; }
    const r = e.target.closest('[data-r]'); if (!r) return; const i = +r.dataset.r, pt = pts.find(x => x.i === i); S.play('click');
    const open = p.querySelector('.rwprev'); if (open) { const was = open.dataset.i; open.remove(); p.querySelectorAll('.rwon').forEach(x => x.classList.remove('rwon')); if (was === String(i)) return; }
    r.classList.add('rwon'); const box = document.createElement('div'); box.className = 'rwprev'; box.dataset.i = i; box.innerHTML = '<div class="mute rwload">Loading the board…</div>'; r.after(box);
    peekWait = d => { if (!box.isConnected) return; box.innerHTML = `${d.view ? miniBoard(d.view) : ''}<p class="mute rwnote">The board just before "${esc(pt ? pt.what : 'this play')}". Everything after it is dropped, and the rest is practice that won't count.</p><button class="gb pri wide" data-rwgo="${i}">Rewind to here<span class="shine"></span></button>`; const gb = box.querySelector('[data-rwgo]'); (gb || box).scrollIntoView({ block: 'end' }); };
    W.postMessage({ type: 'rewindPeek', i }); };
}; W.postMessage({ type: 'rewindList' }); }
function doRewind(i, pt) {
  for (const id of ['postBar', 'logp']) { const el = $('#' + id); if (el) el.remove(); }
  D.over = null; D.rewound = true; D.recorded = true; D.summary = null; D.chain = []; renderChain();
  if (D.statMarks && D.statMarks[i]) { D.stats = D.statMarks[i]; D.statMarks = D.statMarks.slice(0, i); }
  if (cur !== 'duel') show('duel'); $('#prompt').classList.remove('hidden'); duelLive(true);
  W.postMessage({ type: 'rewind', i }); S.play('click');
  toast(`Rewound to turn ${pt ? pt.turn : ''}: ${pt ? pt.what : ''}. Practice from here, it won't count.`, 4500);
}
function idOfU(u) { if (!D.view) return null; for (const P of D.view.p) for (const z of ['gy', 'ban']) for (const c of P[z]) if (c.u === u) return c.id; const c = findU(u); return c ? c.id : null; }
function whyText(o, win) {
  const w = o.why || '';
  if (/gave up/.test(w)) return w;
  if (/both/i.test(w) || o.winner === -1) return 'Both players ran out of Life Points at the same time.';
  if (/draw/i.test(w)) return win ? "The computer couldn't draw a card." : "You couldn't draw a card.";
  return win ? 'The computer ran out of Life Points.' : 'You ran out of Life Points.';
}

/* the phone home screen (option A, Zack, 2026-11-29: "i love A"): a Duel hero on a daily monster's art, and a Continue row that starts the
   setup you last picked (format, your deck, the computer's deck and level) in one tap */
// the web home's four tiles get a new monster every day too (Zack, 2026-12-02: "would want all 5 monsters on the tiles to rotate every
// day too"): the hero keeps the page head's pick, and the tiles take the next four different crops of the same daily walk
// the hover tick (Zack, 2026-12-02: "add back the ticks when hovering between modes... add ticks when hovering between single duel and best of
// three"): one tick each time the pointer moves onto a different choice on the web home, the duel modes and the match screen
const TICKS = '#s-title .wtile:not(.off), #s-title .hk, #stage:not(.m) #s-title .mhero, #s-title .mcont, #modeRow .fmt:not(.lock), #matchRow .fmt';
document.addEventListener('mouseover', e => { if (TOUCH) return; const t = e.target.closest && e.target.closest(TICKS); if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return; S.play('hover'); });
// web: the whole Duel hero is one button (Zack, 2026-12-02: "hovering over duel tile highlight in orange, and clicking anywhere bring them to
// duel menu"); its own keys (Resume, New duel, Discard) still do their own thing
$('#mHero').addEventListener('click', e => { if (MOBILE || e.target.closest('button')) return; S.unlock(); S.play('click'); show('mode'); });
function webHome() {
  if (MOBILE) return; const ids = [...TILE_ART].map(Number).sort((a, b) => a - b); if (ids.length < 5) return;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5), hero = ids[(day * 7) % ids.length], used = new Set([hero]), pick = [];
  for (let k = 1; pick.length < 4 && k < ids.length; k++) { const id = ids[(day * 7 + k * 29) % ids.length]; if (!used.has(id)) { used.add(id); pick.push(id); } }
  $$('#s-title .wtile .art').forEach((a, i) => { if (pick[i] != null) a.style.backgroundImage = `url(assets/art/${pick[i]}.webp)`; });
}
function phoneHome() {
  try { webHome(); } catch (e) { console.error(e); }
  const h = $('#mHero'); if (!h) return;
  const ids = [...TILE_ART].sort((a, b) => a - b), day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  if (!self.LR_HERO && ids.length) h.querySelector('.art').style.backgroundImage = `url(assets/art/${ids[(day * 7) % ids.length]}.webp)`;   // normally set in the page head (--hero)
  const c = $('#mCont'), f = SEL.fmt, s = SEL[f] || {}, you = s.you && deckByKey(f, s.you), cpu = s.cpu && deckByKey(f, s.cpu);
  if (!you || !cpu || !MATCHES().length) { c.hidden = true; return; }
  const k = posterId(f, you); c.querySelector('.th').style.backgroundImage = `url(${k != null && TILE_ART.has(+k) ? `assets/art/${k}.webp` : artUrl(k)})`;
  c.querySelector('b').textContent = `Continue: ${you.name}`; c.querySelector('i').textContent = `vs ${cpu.name} · ${levelName(SEL.level)}`;
  c.hidden = false; c.onclick = () => { S.unlock(); S.play('click'); nextGame(); };
}
function updateTicker() {
  const ms = JSON.parse(localStorage.getItem('lrplay:matches') || '[]'), w = ms.filter(m => m.result === 'win').length, l = ms.filter(m => m.result === 'loss').length;
  const n = f => READY ? READY[f].decks.filter(d => d.ready).length : 0;
  // a static bar, the main points only (Zack, 2026-11-24: "make the bottom bars stop scrolling... simple and direct")
  try { phoneHome(); } catch (e) { console.error(e); }
  try { resumeCard(); } catch (e) { console.error(e); }
  const items = [`Goat: ${n('goat')} decks`, `Edison: ${n('edison')} decks`, '4 computer levels', ms.length ? `Your record: ${w}–${l}` : 'Build your own deck in Decks'];
  $('#ticker').innerHTML = items.map(esc).join(' <i class="dia"></i> ');
}
readyP.then(() => { if (cur === 'format') renderFormats(); updateTicker(); const sc = new URLSearchParams(location.search).get('screen'); if (sc) { if (sc === 'build') B.deck = null; show(sc); if (sc === 'list') { show('deck'); setTimeout(() => $('#seeList') && $('#seeList').click(), 300); } } });

/* =====================================================================================================
   ARENA DRAFT (Zack, 2026-11-25: "gives you three cards to pick from from a limited pool, then you build a deck from your selections... save as a
   deck onto your profile right away and then can take it right into a duel... balanced... with rarity levels of each card"). Plan: MODES_PLAN.md.
   - Pools: Goat, Edison and our own All-Stars (Goat cards that made the tier A, B and Tournament lists). Only cards the engine plays, from the
     format's deck lists, never Forbidden.
   - Our own power tiers (not Master Duel rarities): a card's score is how many decks run it and how many copies, weighted by the deck's tier;
     the top 8% are Ultra Rare, the next 17% Super Rare, the next 30% Rare, the rest Common. Main and Extra cards are ranked apart.
   - Every pick rolls one tier (50% Common, 30% Rare, 15% Super Rare, 5% Ultra Rare; at most 5 Ultras) and offers 3 cards of that tier, so the
     choices are close in power. 48 picks: 40 Main, with an Extra pick after every 5th Main pick. The banlist and 3 copies always hold.
   - Saved after every pick (lrplay:draft), offer included, so leaving never rerolls. The finished deck goes to My decks tagged Draft.
   ===================================================================================================== */
const RAR = ['C', 'R', 'SR', 'UR'], RARNAME = { C: 'Common', R: 'Rare', SR: 'Super Rare', UR: 'Ultra Rare' };
// pools (Zack, 2026-11-25): the two formats, the classic eras players call Duelist Kingdom and Battle City, and our own mixes.
// era pools list their cards in data/draft-pools.js (tools/build_pools.js: by each card's first TCG release); they duel under Goat rules and its banlist
const DPOOLS = {
  dk: { group: 'Classic', fmt: 'goat', era: 'dk', name: 'Duelist Kingdom', classic: true, forbiddenAs: 1, art: 89631139, tag: 'Learn Retro pool', blurb: 'Hand-picked from the Duelist Kingdom days: Blue-Eyes, Dark Magician, Toons, Exodia, Fusions and the first staples.', roll: [50, 30, 15, 5] },
  bc: { group: 'Classic', fmt: 'goat', era: 'bc', name: 'Battle City', classic: true, forbiddenAs: 1, art: 71413901, tag: 'Learn Retro pool', blurb: 'Hand-picked from the Battle City days: the Egyptian Gods, Jinzo, Breaker, rituals and the first real toolboxes.', roll: [50, 30, 15, 5] },
  goat: { group: 'Goat', fmt: 'goat', name: 'Goat', art: 73915051, tag: 'Format', blurb: 'Every playable card from the Goat deck lists. Summer 2005: Scapegoat, Chaos and control.', roll: [50, 30, 15, 5] },
  allstars: { group: 'Goat', fmt: 'goat', name: 'Goat All-Stars', art: 63519819, tag: 'Learn Retro mix', blurb: 'Only the Goat cards that two or more top decks run, with Ultra Rares twice as often. Stronger picks, harder choices.', roll: [40, 30, 20, 10], tiers: ['A', 'B', 'T'], minDecks: 2 },
  edison: { group: 'Edison', fmt: 'edison', name: 'Edison', art: 44508094, tag: 'Format', blurb: 'Every playable card from the Edison deck lists. April 2010: Synchros, Blackwings, Plants.', roll: [50, 30, 15, 5] },
  edstars: { group: 'Edison', fmt: 'edison', name: 'Edison All-Stars', art: 7391448, tag: 'Learn Retro mix', blurb: 'Only the Edison cards that two or more Top 5 or Competitive decks run, with Ultra Rares twice as often.', roll: [40, 30, 20, 10], tiers: ['Top 5', 'Best', 'Competitive'], minDecks: 2 },   // the deck lists' Best tier became Top 5 (R-1295): the pool had dropped the 5 strongest decks
  synchro: { group: 'Edison', fmt: 'edison', era: 'synchro', name: 'Synchro Era', art: 73580471, tag: 'Learn Retro mix', blurb: 'Edison with only the cards first released in 2008 or later. No Goat-era staples, just the Synchro years.', roll: [50, 30, 15, 5] },
};
// theme drafts for the classic pools (Zack, 2026-11-25: "you can select toons as your theme and then the draft will give you toon related cards
// along with general cards that can fit all decks... it gives them 3 random themes"): a theme is a test on the card record; a pick then shows
// two cards of the theme and one from the whole pool. A theme needs 10 or more cards in the pool to be offered (a named theme: its core cards, min).
const DTHEMES = [
  { k: 'toon', min: 5, core: r => /Toon/.test(r.n) || /Toon/.test(r.ab || ''), name: 'Toons', blurb: 'Toon World and the Toon monsters that attack straight past the opponent.', test: r => /Toon/.test(r.n) || /Toon/.test(r.ab || '') || /Comic|Rabbit|Cartoon/.test(r.n) },
  { k: 'harpie', min: 4, core: r => /Harpie/.test(r.n), name: 'Harpies', blurb: 'Harpie Lady, her sisters, her pet dragon and the WIND birds around them.', test: r => /Harpie|Cyber Harpie/.test(r.n) || (r.a === 'WIND' && r.r === 'Winged Beast') },
  { k: 'exodia', min: 5, core: r => /Forbidden One/.test(r.n), name: 'Exodia', blurb: 'All five pieces, and the cards that dig for them.', test: r => /Forbidden One|Exodia/.test(r.n) || /draw/i.test(r.tx || '') && ['spell', 'trap'].includes(r.k) },
  { k: 'mage', name: 'Spellcasters', blurb: 'Dark Magician, Dark Magician Girl and the magic that backs them up.', test: r => r.r === 'Spellcaster' || /Magician|Magic Cylinder|Thousand Knives|Magical Hats|Dark Magic/.test(r.n) },
  { k: 'dragon', name: 'Dragons', blurb: 'Blue-Eyes, Red-Eyes and every dragon that hits hard.', test: r => r.r === 'Dragon' || /Dragon/.test(r.n) },
  { k: 'warrior', name: 'Warriors', blurb: 'Swordsmen, knights and the equips that make them bigger.', test: r => r.r === 'Warrior' || (r.sub === 'Equip') },
  { k: 'zombie', name: 'Zombies', blurb: 'The undead keep coming back from the Graveyard.', test: r => r.r === 'Zombie' || /Graveyard|Reborn|Burial|Call of the Haunted/.test(r.n) },
  { k: 'insect', name: 'Insects', blurb: 'Bugs, parasites and the tricks that come with them.', test: r => r.r === 'Insect' },
  { k: 'machine', name: 'Machines', blurb: 'Metal, gears and cannons.', test: r => r.r === 'Machine' || /Metal|Machine|Cannon/.test(r.n) },
  { k: 'fiend', name: 'Fiends', blurb: 'Dark creatures and the curses they bring.', test: r => r.r === 'Fiend' || /Curse|Dark /.test(r.n) && ['spell', 'trap'].includes(r.k) },
  { k: 'beast', name: 'Beasts', blurb: 'Claws, fangs and big stats.', test: r => ['Beast', 'Beast-Warrior', 'Winged Beast'].includes(r.r) },
  { k: 'water', name: 'Sea monsters', blurb: 'Umi, the Legendary Fisherman and everything from the deep.', test: r => r.a === 'WATER' || /Umi|Ocean|Sea/.test(r.n) },
  { k: 'god', min: 3, core: r => r.a === 'DIVINE', name: 'Egyptian Gods', blurb: 'Slifer, Obelisk and Ra, with the monsters to Tribute for them.', test: r => r.a === 'DIVINE' || (+r.lv || 0) <= 4 && (r.k === 'normal' || r.k === 'effect') && /Token|Scapegoat|Summon/.test(r.tx || '') },
];
function themesFor(pk) { const T = draftTiers(pk), f = DPOOLS[pk].fmt, ids = [...T.tier.keys()]; return DTHEMES.filter(t => ids.filter(id => (t.core || t.test)(rec(f, id))).length >= (t.min || 10)); }   // a named theme counts its core cards (Toons, the five pieces, the Gods)
const DRAFT_MAIN = 40, DRAFT_EXTRA = 8, DRAFT_PICKS = DRAFT_MAIN + DRAFT_EXTRA, UR_CAP = 5;
const TIER_W = { A: 4, T: 4, B: 3, C: 2, D: 1, Best: 5, 'Top 5': 5, Competitive: 4, Rogue: 3, Contender: 2, Casual: 1 };
const DTIERS = {};
function draftTiers(pk) {
  if (DTIERS[pk]) return DTIERS[pk];
  const P = DPOOLS[pk], f = P.fmt, score = new Map(), seen = new Map();
  // two lists of one deck (Twilightsworn and Lightsworn, Hybrid Blackwings and Wu Wings) count as one family, so one archetype's engine
  // can't pass "run by 2+ top decks" alone and flood the offers (a player's report R-1295, 2026-12-06: Edison All-Stars "80% Lightsworn")
  const decks = FM[f].decks.filter(d => !P.tiers || P.tiers.includes(d.tier)), sets = decks.map(d => new Set(d.main.map(String))), fam = decks.map((d, i) => i);
  const root = i => fam[i] === i ? i : (fam[i] = root(fam[i]));
  for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) { let n = 0; for (const x of sets[i]) if (sets[j].has(x)) n++; if (n / (sets[i].size + sets[j].size - n) >= 0.55) fam[root(j)] = root(i); }
  const famN = new Map(); decks.forEach((d, i) => famN.set(root(i), (famN.get(root(i)) || 0) + 1)); const famSeen = new Map();
  decks.forEach((d, i) => { const w = (TIER_W[d.tier] || 1) / famN.get(root(i));
    for (const [list, k] of [[d.main, 1], [d.extra, 1], [d.side || [], 0.5]]) for (const id of list) { const s = String(id); score.set(s, (score.get(s) || 0) + w * k); }
    for (const id of new Set([...d.main, ...d.extra].map(String))) { const fs = famSeen.get(id) || new Set(); fs.add(root(i)); famSeen.set(id, fs); } });
  for (const [id, fs] of famSeen) seen.set(id, fs.size);
  const out = { main: { C: [], R: [], SR: [], UR: [] }, extra: { C: [], R: [], SR: [], UR: [] }, tier: new Map() };
  // an era pool takes every card of its era, decks or not: cards no deck runs rank below every deck card, by a rough strength
  const era = P.era ? (self.DRAFT_POOLS || {})[P.era] || [] : null;
  if (era) for (const n of era) { const id = String(n), r = rec(f, id); if (!r || score.has(id)) continue; score.set(id, isMon(r) ? (+r.atk || 0) / 4000 + (+r.def || 0) / 8000 + (r.k === 'normal' ? 0 : 0.1) : 0.35); seen.set(id, 1); }
  const inEra = era ? new Set(era.map(String)) : null;
  // a No banlist pool adds the format's Forbidden cards (no deck list runs them), rated with the strongest cards: Ultra Rare
  if (P.nb) { const top = Math.max(0, ...score.values()) + 1; for (const r of FM[f].cards) { const id = String(r.id); if (LIMIT(r) || r.cl || score.has(id) || (inEra && !inEra.has(id)) || !playable(f, id)) continue; score.set(id, top); seen.set(id, 99); } }
  for (const part of ['main', 'extra']) {
    const ids = [...score.keys()].filter(id => { const r = rec(f, id); return r && (!inEra || inEra.has(id)) && playable(f, id) && limitIn(pk, r) > 0 && (part === 'extra') === isExtraK(r) && (seen.get(id) || 0) >= (P.minDecks || 1); }).sort((a, b) => score.get(b) - score.get(a));
    const n = ids.length, cut = [0.08, 0.25, 0.55].map(x => Math.round(n * x));
    ids.forEach((id, i) => { const t = i < cut[0] ? 'UR' : i < cut[1] ? 'SR' : i < cut[2] ? 'R' : 'C'; out[part][t].push(id); out.tier.set(id, t); });
  }
  return (DTIERS[pk] = out);
}
function isMon(r) { return !['spell', 'trap'].includes(r.k); }
const DR = () => JSON.parse(localStorage.getItem('lrplay:draft') || 'null');
const saveDR = x => x ? localStorage.setItem('lrplay:draft', JSON.stringify(x)) : localStorage.removeItem('lrplay:draft');
function draftNext(x) {   // which part the next pick is for, and its offer
  const nm = x.main.length, ne = x.extra.length;
  if (nm + ne >= DRAFT_PICKS) return null;
  const part = ne < DRAFT_EXTRA && nm >= (ne + 1) * 5 ? 'extra' : nm < DRAFT_MAIN ? 'main' : 'extra';
  const T = draftTiers(x.pool), f = DPOOLS[x.pool].fmt, have = new Map(); for (const id of [...x.main, ...x.extra]) have.set(id, (have.get(id) || 0) + 1);
  const ok = id => (have.get(id) || 0) < limitIn(x.pool, rec(f, id));
  const roll = DPOOLS[x.pool].roll; let r = crnd() * 100, t = 'C'; for (let i = 0; i < 4; i++) { if (r < roll[i]) { t = RAR[i]; break; } r -= roll[i]; }
  if (t === 'UR' && x.ur >= UR_CAP) t = 'SR';
  // keep the Main Deck playable: once it leans too far one way, one of the three cards fixes the lean
  const mons = x.main.filter(id => isMon(rec(f, id))).length, need = part === 'main' && nm >= 6 ? (mons / nm < 0.42 ? 'mon' : mons / nm > 0.62 ? 'st' : null) : null;
  const order = [t, ...RAR.slice(0, RAR.indexOf(t)).reverse(), ...RAR.slice(RAR.indexOf(t) + 1)];   // a tier that runs dry falls back a step, then up
  for (const tt of order) {
    const c = T[part][tt].filter(ok); if (c.length < 3) continue;
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(crnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    let pick = c.slice(0, 3);
    // a theme pick: two theme cards (from a lower rating when this one has none left, so a small theme like Toons keeps coming) and one from the pool
    if (x.theme) { const th = DTHEMES.find(t => t.k === x.theme), out = c.filter(id => !th.test(rec(f, id)));
      let inT = c.filter(id => th.test(rec(f, id))); for (const lo of RAR.slice(0, RAR.indexOf(tt)).reverse()) { if (inT.length >= 2) break; inT = [...inT, ...T[part][lo].filter(id => ok(id) && th.test(rec(f, id)) && !inT.includes(id)).sort(() => crnd() - 0.5)]; } if (inT.length) pick = [...inT.slice(0, 2), ...out.slice(0, 1)]; if (pick.length < 3) pick = [...pick, ...c.filter(id => !pick.includes(id))].slice(0, 3); }
    if (need) { const fit = c.find(id => (need === 'mon') === isMon(rec(f, id))); if (fit && !pick.some(id => (need === 'mon') === isMon(rec(f, id)))) pick = [fit, ...pick.slice(0, 2)]; }
    return { part, tier: tt, ids: pick };
  }
  return { part, tier: t, ids: [] };
}
function startDraft(pk, theme) { dMenu = false; dPick = false; const x = { pool: pk, fmt: DPOOLS[pk].fmt, main: [], extra: [], ur: 0, at: Date.now(), theme: theme || null }; x.offer = draftNext(x); saveDR(x); return x; }
let dSel = null, dMenu = true, sMenu = true, dPick = false, sPick = false;   // Draft and Sealed open at their first menu (Zack, 2026-11-25: backing out brings you back to the beginning menu)   // phones: the card tapped among the three, before Pick
function renderDraft(anim) {
  readyP.then(() => {
    const x = DR(), el = $('#draftBody'); $('#dRestartTop').hidden = !x || dMenu; $('#s-draft').dataset.step = !x || dMenu ? 'pools' : x.offer && x.main.length + x.extra.length < DRAFT_PICKS ? 'pick' : 'done';
    if (!x || dMenu) return renderDraftPools();
    const P = DPOOLS[x.pool], f = P.fmt, n = x.main.length + x.extra.length, xl = f === 'goat' ? 'Fusion' : 'Extra';
    if (n >= DRAFT_PICKS || !x.offer) return renderDraftDone(x);
    if (!x.offer.ids.length) { el.innerHTML = `<div class="pn dempty"><h3 class="disp">The pool ran out</h3><p>There aren't three legal cards left to offer. Start a new draft.</p><button class="gb pri" id="dRestart">Start over<span class="shine"></span></button></div>`; $('#dRestart').onclick = () => { saveDR(null); renderDraft(); }; return; }
    const o = x.offer, mons = x.main.filter(id => isMon(rec(f, id))).length;
    $('#draftTitle').textContent = `Pick ${n + 1} of ${DRAFT_PICKS}`;
    if (dSel != null && !o.ids.includes(dSel)) dSel = null;
    el.innerHTML = `<div class="dsub"><span class="tg ${o.part === 'extra' ? 'hot' : ''}">${o.part === 'extra' ? xl + ' Deck pick' : 'Main Deck pick'}</span><span class="tg r-${o.tier}">${RARNAME[o.tier]}</span><span class="dpool">${esc(P.name)} draft${x.theme ? ' · ' + esc((DTHEMES.find(t => t.k === x.theme) || {}).name || '') : ''}</span></div>
      <div class="dprog">${Array.from({ length: DRAFT_PICKS }, (_, i) => `<i class="${i < n ? 'f' : i === n ? 'now' : ''}"></i>`).join('')}</div>
      <div class="dopts">${o.ids.map((id, i) => { const r = rec(f, id);
        return `<div class="dopt ${anim && !REDUCED ? 'in' : ''} ${dSel === id ? 'sel' : ''}" data-pick="${id}" style="animation-delay:${i * 90}ms"><div class="card r-${o.tier}" style="background-image:url(${artUrl(id)})"></div>
          <div class="dtx"><div class="nm disp">${esc(r.n)}</div><div class="meta">${esc(cardMeta(r))}${r.b ? ` · ${r.b === 'L' ? 'Limited' : 'Semi-Limited'}` : ''}</div><p>${esc(cardText(f, r))}</p></div>
          <button class="gb pri dgo" data-go2="${id}">Pick<span class="key">${i + 1}</span><span class="shine"></span></button></div>`; }).join('')}</div>
      ${MOBILE ? `<div class="dread" id="dRead">${dSel != null ? (() => { const r = rec(f, dSel); return `<div class="nm disp">${esc(r.n)}</div><div class="meta">${esc(cardMeta(r))}</div><p>${esc(cardText(f, r))}</p>`; })() : '<p class="mute">Tap a card to read it, then Pick it.</p>'}</div>
        <button class="gb pri dpick" id="dPick" ${dSel == null ? 'disabled' : ''}>${dSel == null ? 'Choose a card' : 'Pick ' + esc(rec(f, dSel).n)}<span class="shine"></span></button>` : ''}
      <div class="dstat"><span><b>${x.main.length}</b> of ${DRAFT_MAIN} Main</span><span><b>${x.extra.length}</b> of ${DRAFT_EXTRA} ${xl}</span><span><b>${mons}</b> monsters</span><span><b>${x.main.length - mons}</b> Spells, Traps</span>
        <button class="gb sm" id="dSee" ${n ? '' : 'disabled'}><svg><use href="#i-list"/></svg>Your picks<span class="shine"></span></button></div>`;
    if (anim) S.play('draw');
    el.onclick = e => {
      const g = e.target.closest('[data-go2]'); if (g) return draftPick(g.dataset.go2);
      const c = e.target.closest('[data-pick]'); if (c && (MOBILE || e.target.closest('.card'))) { if (MOBILE) { dSel = dSel === c.dataset.pick ? null : c.dataset.pick; S.play('click'); renderDraft(); } else draftPick(c.dataset.pick); return; }
      if (e.target.closest('#dPick') && dSel != null) return draftPick(dSel);
      if (e.target.closest('#dSee')) return deckList(f, { name: `${P.name} draft so far`, main: x.main, extra: x.extra }, 'Your picks');
    };
  });
}
function draftPick(id) {
  const x = DR(); if (!x || !x.offer || !x.offer.ids.includes(String(id))) return;
  const opt = $(`.dopt[data-pick="${id}"]`); if (opt && !REDUCED) { opt.classList.add('took'); $$('.dopt').forEach(o => o !== opt && o.classList.add('drop')); }
  S.play('place'); x[x.offer.part].push(String(id)); if (x.offer.tier === 'UR') x.ur++; x.offer = draftNext(x); saveDR(x); dSel = null;
  setTimeout(() => renderDraft(true), REDUCED ? 0 : 320);
}
function renderDraftPools() { dPick = false;
  $('#draftTitle').textContent = 'Draft';
  $('#draftBody').innerHTML = `<p class="dintro">Pick 1 of 3 cards, ${DRAFT_PICKS} times: ${DRAFT_MAIN} for the Main Deck and ${DRAFT_EXTRA} for the Extra or Fusion Deck. Every card is rated Common to Ultra Rare by how strong it is, and each pick shows three of the same rating. Your deck saves to My decks, ready to duel.</p>${playAs()}${banRow('draft')}
    <div class="dgroups">${[...new Set(Object.values(DPOOLS).filter(P => !P.hidden).map(P => P.group))].map(g => `<div class="dgrp"><div class="ph">${esc(g)}</div><div class="fmt-row drow">${Object.entries(DPOOLS).filter(([, P]) => P.group === g && !P.hidden).map(([k, P]) => `<div class="fmt" data-dpool="${k}">${tileBg(P.art)}<span class="tg ${P.tag === 'Learn Retro mix' ? 'hot' : ''}">${esc(P.tag)}</span>
      <div class="txt"><h3 class="disp">${esc(P.name)}</h3><p>${esc(P.blurb)}</p></div></div>`).join('')}</div></div>`).join('')}</div>`;
  $('#draftBody').classList.remove('hascont');
  $('#draftBody').onclick = async e => { if (e.target.closest('[data-cont]')) { dMenu = false; S.play('click'); return renderDraft(true); } if (e.target.closest('[data-cont-toss]')) return draftRestart();
    const p = e.target.closest('[data-dpool]'); if (!p) return; if (DR() && !(await ask('Start a new draft? Your unfinished one is lost.', 'Start new'))) return; saveDR(null); S.play('shuffle'); const pk = poolFor('draft', p.dataset.dpool); if (DPOOLS[pk].classic) return renderThemePick(pk); startDraft(pk); renderDraft(true); };
}
function renderThemePick(pk) {   // a classic pool: an open draft, or any of its themes (Zack, 2026-11-25: show them all)
  const P = DPOOLS[pk], th = themesFor(pk), f = P.fmt, T = draftTiers(pk); dPick = true;
  const artOf = t => (self.THEME_ART || {})[t.k] || [...T.tier.keys()].filter(id => t.test(rec(f, id)) && isMon(rec(f, id))).sort((a, b) => (+rec(f, b).atk || 0) - (+rec(f, a).atk || 0))[0];
  $('#draftTitle').textContent = P.name;
  $('#draftBody').innerHTML = `<p class="dintro">Draft from the whole pool, or pick a theme: every pick then shows two cards of your theme and one card that fits any deck.</p>
    <div class="tscroll"><div class="fmt-row drow rndrow">${[{ k: '', name: 'Open draft', blurb: 'Any card in the pool, three of the same rating each pick.', art: P.art }, ...th.map(t => ({ ...t, art: artOf(t) }))].map((t, i) => `<div class="fmt dopt in" style="animation-delay:${Math.min(i, 8) * 50}ms" data-theme="${t.k}">${tileBg(t.art)}<span class="tg ${i ? '' : 'hot'}">${i ? 'Theme' : 'Open'}</span><div class="txt"><h3 class="disp">${esc(t.name)}</h3><p>${esc(t.blurb)}</p></div></div>`).join('')}</div></div>`;
  $('#draftBody').onclick = async e => { if (e.target.closest('[data-cont]')) { dMenu = false; dPick = false; S.play('click'); return renderDraft(true); } if (e.target.closest('[data-cont-toss]')) return draftRestart();
    const t = e.target.closest('[data-theme]'); if (t) { if (DR() && !(await ask('Start a new draft? Your unfinished one is lost.', 'Start new'))) return; saveDR(null); S.play('shuffle'); startDraft(pk, t.dataset.theme || null); renderDraft(true); return; }
  };
}
function renderDraftDone(x) {
  const P = DPOOLS[x.pool], f = P.fmt, d = { name: '', main: x.main, extra: x.extra }, kc = keyCards(f, d), xl = f === 'goat' ? 'Fusion' : 'Extra';
  const mons = x.main.filter(id => isMon(rec(f, id))).length, ct = t => [...x.main, ...x.extra].filter(id => draftTiers(x.pool).tier.get(id) === t).length;
  const thn = x.theme ? (DTHEMES.find(t => t.k === x.theme) || {}).name : '', name = `${P.name} ${thn ? thn + ' ' : ''}Draft ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  $('#draftTitle').textContent = 'Draft complete';
  $('#draftBody').innerHTML = `<div class="ddone"><div class="dk-fan">${kc.map((id, i) => `<div class="card" style="background-image:url(${artUrl(id)})" data-j="${i}"></div>`).join('')}</div>
    <div class="dinfo"><div class="ph">${esc(P.name)} draft · ${DRAFT_MAIN} Main · ${x.extra.length} ${xl}</div>
      <p>${mons} monsters and ${DRAFT_MAIN - mons} Spells and Traps. ${RAR.slice().reverse().map(t => `${ct(t)} ${RARNAME[t]}`).join(', ')}.</p>
      <label class="dname"><span class="lb cap">Deck name</span><input id="dName" maxlength="40" value="${esc(name)}"></label>
      <div class="row"><button class="gb pri" id="dSaveDuel"><svg><use href="#i-swords"/></svg>Save and duel<span class="shine"></span></button><button class="gb" id="dSave">Save<span class="shine"></span></button>
        <button class="gb" id="dList"><svg><use href="#i-list"/></svg>Deck list<span class="shine"></span></button></div>
      <button class="gb sm dtoss" id="dToss">Throw it away<span class="shine"></span></button></div></div>`;
  const save = () => { const id = Date.now().toString(36), nm = ($('#dName').value || name).trim().slice(0, 40); const a = MY(); a.unshift({ id, fmt: f, name: nm, main: [...x.main], extra: [...x.extra], draft: x.pool }); saveMY(a); saveDR(null); S.play('summon'); return 'my:' + id; };
  $('#dSave').onclick = () => { save(); toast('Saved to My decks.'); show('title'); };
  $('#dSaveDuel').onclick = () => { const key = save(); SEL.fmt = f; SEL.rule = isNB(x.pool) ? 'nobanlist' : null; show('deck'); SEL[f].you = key; PK.you = true; LOCK.you = true; if (MOBILE) SEL.mtab = 'opp'; else pickingOpp = true; saveSel(); renderDecks(); };
  $('#dList').onclick = () => deckList(f, { ...d, name: $('#dName').value || name }, 'Your draft');
  $('#dToss').onclick = () => ask('Throw this deck away?', 'Throw away').then(y => { if (y) { saveDR(null); S.play('destroy'); renderDraft(); } });
}

/* ---------- DUEL MODES (Zack, 2026-11-25: "Duel opens modes"): every way to start a match, in one place ---------- */
const MODES = [
  { k: 'standard', go: 'format', name: 'Standard', art: 72989439, blurb: 'Goat or Edison with a tier deck or one you built. The classic duel.' },
  { k: 'draft', go: 'draft', name: 'Draft', short: 'Pick 1 of 3, 48 times.', art: 89631139, blurb: 'Pick 1 of 3 cards, 48 times, from Goat, Edison and our own mixes.' },
  { k: 'sealed', go: 'sealed', name: 'Sealed', short: 'Open 10 packs, build 40.', art: 70781052, blurb: 'Open 10 packs and build a 40-card deck from what you pull.' },
  { k: 'random', go: 'random', name: 'Random & Jank', short: 'Random deck, straight in.', art: 27288416, blurb: 'A random legal deck, or a themed jank pile, straight into a duel.' },
  ...(V192 ? [{ k: 'nobanlist', go: 'match', name: 'No Banlist', short: 'Every card, 3 copies.', art: 82301904, blurb: 'Every card, 3 copies, nothing Forbidden. Any deck against a random box.', isNew: true }] : []),   // game-design's spec, 2026-12-07
  { k: 'tourney', name: 'Tournament', short: '16-player bracket.', art: 73580471, blurb: 'Win four in a row in a 16-player bracket.', soon: true },
];
function renderModes() {
  const scr = $('#s-mode'); scr.classList.toggle('nfs', V191); $('#modeRow').hidden = V191; let box = $('#modeAlt');
  if (V191) {   // Standard Retro and Rapid Retro on top, the other ways to duel under them (Zack picked the mode-alt mock-up, 2026-12-06)
    if (!box) { box = document.createElement('div'); box.id = 'modeAlt'; box.className = 'nf nf-alt'; $('#modeRow').after(box); }
    const lastLP = SEL.lp === 4000 ? 4000 : SEL.lp === 8000 ? 8000 : 0;
    const hero = m => { const q = m.k === 4000, last = m.k === lastLP, tag = last ? `<span class="hm-tag last">${ico('i-check')}Last used</span>` : q && !SEL.rapidSeen ? '<span class="hm-tag">New</span>' : '';
      return `<button class="hm${q ? ' q' : ''}${last ? ' last' : ''}" data-lp="${m.k}">${tileBg(m.art)}<span class="hm-top"><span class="hm-ic">${ico(m.icon)}</span>${tag}</span>
        <span class="hm-txt"><b class="hm-n">${m.name}</b><span class="hm-lp">${m.k} LP</span><span class="hm-d">${m.line}</span><span class="hm-with">${ico('i-swords')}Single duel<i></i>${ico('i-trophy')}Best of three</span></span></button>`; };
    const more = MODES.filter(m => m.k !== 'standard').map(m => `<button class="al-m${m.soon ? ' soon' : ''}" data-mode="${m.k}">${tileBg(m.art)}${m.soon ? '<span class="hm-tag">Coming soon</span>' : m.isNew ? '<span class="hm-tag al-new">New</span>' : ''}<span class="al-mt"><b>${esc(m.name)}</b><small>${esc(m.short || m.blurb)}</small></span></button>`).join('');
    box.innerHTML = `<div class="al-hero">${RMODES.map(hero).join('')}</div><div class="al-k">More ways to duel</div><div class="al-more">${more}</div>`;
    return;
  }
  if (box) box.remove();
  let n = 0;
  $('#modeRow').innerHTML = MODES.map(m => `<div class="fmt ${m.soon ? 'lock' : ''}" data-mode="${m.k}">${tileBg(m.art)}${m.soon ? '<span class="tg">Coming soon</span>' : `<span class="tg hot">${++n}</span>`}
    <div class="txt"><h3 class="disp">${esc(m.name)}</h3><p>${esc(m.blurb)}</p></div></div>`).join('');
}
$('#s-mode').addEventListener('click', e => { if (!V191) return; const h = e.target.closest('.hm'); if (h) { S.unlock(); S.play('click'); SEL.rule = null; setMode(+h.dataset.lp); show('match'); return; }
  const t = e.target.closest('.al-m'); if (!t) return; const m = MODES.find(x => x.k === t.dataset.mode); if (!m || m.soon) { S.play('error'); return; } S.unlock(); SEL.rule = m.k === 'nobanlist' ? 'nobanlist' : null; saveSel(); show(m.go); });
$('#modeRow').addEventListener('click', e => { const t = e.target.closest('[data-mode]'); if (!t) return; const m = MODES.find(x => x.k === t.dataset.mode); if (!m || m.soon) { S.play('error'); return; } S.unlock(); show(m.go); });

/* ---------- RANDOM AND JANK (Zack, 2026-11-25; MODES_PLAN.md phase 2): a legal random deck, or a themed jank pile, straight into a duel ---------- */
// Jank themes come from the format's own playable cards: one Type, one Attribute, Normal monsters, low ATK, or cards no deck runs.
// Three are rolled at a time, like a theme draft; Reroll shows three more.
let RND = { f: null, themes: null, deck: null };
const RND_TYPE = { Warrior: 'Warriors', Spellcaster: 'Spellcasters', Dragon: 'Dragons', Zombie: 'Zombies', Fiend: 'Fiends', Machine: 'Machines', Beast: 'Beasts', 'Winged Beast': 'Winged Beasts', Fairy: 'Fairies', Insect: 'Insects', Plant: 'Plants', Aqua: 'Aqua', Rock: 'Rock', Pyro: 'Pyro', Thunder: 'Thunder', 'Beast-Warrior': 'Beast-Warriors', Reptile: 'Reptiles', 'Sea Serpent': 'Sea Serpents', Fish: 'Fish', Dinosaur: 'Dinosaurs', Psychic: 'Psychic' };
function rndPool(f) {
  const used = new Set(); for (const d of FM[f].decks) for (const id of [...d.main, ...d.extra, ...(d.side || [])]) used.add(String(id));
  const all = FM[f].cards.filter(r => playable(f, r.id) && LIMIT(r) > 0 && !r.cl), main = all.filter(r => !isExtraK(r)), extra = all.filter(r => isExtraK(r));
  return { main, extra, mons: main.filter(isMon), st: main.filter(r => !isMon(r)), used };
}
function rndThemes(f) {
  const P = rndPool(f), out = [], usedArt = new Set(), add = (k, name, blurb, mon, st) => { const ms = P.mons.filter(mon); if (ms.length >= 8) { const srt = ms.slice().sort((a, b) => (+b.atk || 0) - (+a.atk || 0)); const pick = srt.find(x => TILE_ART.has(+x.id) && !usedArt.has(x.id)) || srt.find(x => !usedArt.has(x.id)) || srt[0]; usedArt.add(pick.id); out.push({ k, name, blurb, mon, st, art: pick.id }); } };   // each tile a different card
  for (const [r, nm] of Object.entries(RND_TYPE)) add('t:' + r, nm + ' only', `Every monster is a ${r}. Spells and Traps are anything.`, x => x.r === r);
  for (const a of ['DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND']) add('a:' + a, a + ' only', `Every monster is ${a}. Spells and Traps are anything.`, x => x.a === a);
  add('normal', 'Vanilla', 'Only Normal monsters, the yellow cards with no effect. Spells and Traps are anything.', x => x.k === 'normal');
  add('low', 'Small fry', 'Only monsters with 1000 ATK or less.', x => (+x.atk || 0) <= 1000);
  add('deep', 'Deep cuts', 'Only cards that none of the tier decks run, Spells and Traps too.', x => !P.used.has(String(x.id)), x => !P.used.has(String(x.id)));
  return out;
}
// Jank drafts (Zack, 2026-11-26: "add a draft option in the jank mode"): a theme's monsters, every Spell and Trap (or the theme's own) and the
// Extra Deck become a hidden draft pool for this visit, ranked like an era pool, so the pick screen, rarities and limits are the same as Draft
function jankPool(f, th) {
  const k = 'jank-' + f + '-' + th.k;
  if (!DPOOLS[k]) { const P = rndPool(f); (self.DRAFT_POOLS = self.DRAFT_POOLS || {})[k] = [...P.mons.filter(th.mon), ...P.st.filter(th.st || (() => true)), ...P.extra].map(r => +r.id);
    DPOOLS[k] = { group: 'Jank', fmt: f, era: k, name: th.name + ' jank', hidden: true, jank: true, art: th.art, tag: 'Jank', blurb: th.blurb, roll: [50, 30, 15, 5] }; }
  return k;
}
function backToJank(pk) { const f = DPOOLS[pk].fmt; show('random'); RND = { f, themes: rollThemes(f), deck: null, mode: 'draft' }; renderRandom(true); }
function rollThemes(f) { return rndThemes(f); }   // every theme the format can build (Zack, 2026-11-25: "lets just show all available options")
function buildRandom(f, theme) {   // 40 Main (16 to 20 monsters), up to 8 Extra, every copy limit kept
  const P = rndPool(f), mons = P.mons.filter(theme ? theme.mon : () => true), st = P.st.filter(theme && theme.st ? theme.st : () => true);
  const fill = (cards, n, out) => { const c = cards.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    for (const r of c) { if (out.length >= n) break; const k = Math.min(LIMIT(r), Math.random() < 0.5 ? 1 : Math.random() < 0.6 ? 2 : 3, n - out.length); for (let i = 0; i < k; i++) out.push(r.id); }
    return out; };
  const nm = 16 + Math.floor(Math.random() * 5), main = fill(mons, nm, []); fill(st, 40, main); if (main.length < 40) fill(P.mons, 40, main);
  const extra = []; const ex = P.extra.slice(); for (let i = ex.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ex[i], ex[j]] = [ex[j], ex[i]]; } for (const r of ex.slice(0, 8)) extra.push(r.id);
  return { main: main.map(Number), extra: extra.map(Number), theme: theme ? theme.name : null };
}
function renderRandom(anim) {
  readyP.then(() => {
    const el = $('#rndBody'), f = RND.f; $('#s-random').dataset.step = !f ? 'fmt' : RND.deck ? 'done' : 'theme';
    if (!f) { $('#rndTitle').textContent = 'Random & Jank';
      el.innerHTML = `<p class="dintro">A legal 40-card deck built at random from every playable card in the format, or a jank pile with a theme. Pick a format first.</p>${playAs()}
        <div class="fmt-row drow">${[['goat', 'Goat', 73915051, 'Summer 2005 cards and banlist.'], ['edison', 'Edison', 44508094, 'April 2010 cards and banlist. Synchros in the Extra Deck.']].map(([k, n, a, b], i) => `<div class="fmt" data-go2="${k}">${tileBg(a)}<span class="tg hot">${i + 1}</span><div class="txt"><h3 class="disp">${n}</h3><p>${b}</p></div></div>`).join('')}</div>`;
      el.onclick = e => { const t = e.target.closest('[data-go2]'); if (!t) return; S.play('click'); RND = { f: t.dataset.go2, themes: rollThemes(t.dataset.go2), deck: null }; renderRandom(true); }; return; }
    if (!RND.deck) { $('#rndTitle').textContent = 'Pick a deck';
      const opts = [{ k: 'random', name: 'Fully random', blurb: 'Graceful Dice rolls for your deck, then the wheel spins for its theme. Anything can happen.', art: (FM.goat.cards.find(c => c.n === 'Graceful Dice') || { id: 70781052 }).id }, ...RND.themes];
      const drafting = RND.mode === 'draft', grp = [['Random', drafting ? [] : opts.slice(0, 1)], ['Jank piles', opts.filter(t => ['normal', 'low', 'deep'].includes(t.k))], ['One Type', opts.filter(t => t.k.startsWith('t:'))], ['One Attribute', opts.filter(t => t.k.startsWith('a:'))]].filter(g => g[1].length);
      const tile = (t, i) => `<div class="fmt ${anim && !REDUCED ? 'dopt in' : ''}" style="animation-delay:${Math.min(i, 8) * 40}ms" data-go2="${esc(t.k)}">${tileBg(t.art)}<span class="tg ${t.k === 'random' ? 'hot' : ''}">${t.k === 'random' ? 'Random' : drafting ? 'Draft' : 'Jank'}</span><div class="txt"><h3 class="disp">${esc(t.name)}</h3><p>${esc(t.blurb)}</p></div></div>`;
      el.innerHTML = `<div class="dsub"><div class="seg rmode"><button class="gb sm ${drafting ? '' : 'pri'}" data-rm="build">Build it<span class="shine"></span></button><button class="gb sm ${drafting ? 'pri' : ''}" data-rm="draft">Draft it<span class="shine"></span></button></div><span class="dpool">${f === 'goat' ? 'Goat' : 'Edison'} · ${drafting ? 'pick 1 of 3 cards, 48 times, from one theme' : 'a deck built for you'}</span></div>
        <div class="tscroll">${grp.map(([g, ts]) => `<div class="dgrp"><div class="ph">${g}</div><div class="fmt-row drow rndrow">${ts.map(tile).join('')}</div></div>`).join('')}</div>`;
      el.onclick = e => { const m = e.target.closest('[data-rm]'); if (m) { if ((m.dataset.rm === 'draft') !== drafting) { RND.mode = m.dataset.rm; S.play('click'); renderRandom(false); } return; } const t = e.target.closest('[data-go2]');
        if (t) { if (t.dataset.go2 === 'random') return rollFullyRandom(f); const th = RND.themes.find(x => x.k === t.dataset.go2) || null;
          if (drafting && th) { const pk = jankPool(f, th); S.play('shuffle'); show('draft'); startDraft(pk); renderDraft(true); return; } if (!th) { RND.deck = buildRandom(f, th); S.play('shuffle'); renderRandom(true); return; } return jankReveal(f, th); }
      };
      return; }
    const x = RND.deck, d = { name: '', main: x.main, extra: x.extra }, kc = keyCards(f, d), xl = f === 'goat' ? 'Fusion' : 'Extra', mons = x.main.filter(id => isMon(rec(f, id))).length;
    const kind = x.theme ? 'Jank' : 'Random', name = x.theme ? `Jank: ${x.theme}` : `Random ${f === 'goat' ? 'Goat' : 'Edison'} deck`;
    $('#rndTitle').textContent = 'Your deck';
    const fresh = (x.rolled || x.anim) && !x.shown; x.shown = true;   // right after a roll the deck fades in (Zack, 2026-11-25)
    el.innerHTML = `<div class="ddone ${fresh && !REDUCED ? 'reveal' : ''}"><div class="dk-fan">${kc.map((id, i) => `<div class="card" style="background-image:url(${artUrl(id)})" data-j="${i}"></div>`).join('')}</div>
      <div class="dinfo"><div class="ph">${x.rolled ? `Rolled a ${x.rolled.roll} · ${esc(x.rolled.cat)} · ` : ''}${esc(x.theme || 'Fully random')} · ${f === 'goat' ? 'Goat' : 'Edison'} · 40 Main · ${x.extra.length} ${xl}</div>
        <p>${mons} monsters and ${40 - mons} Spells and Traps, every copy limit kept. Duel it as it is, or save it to My decks first.</p>
        <label class="dname"><span class="lb cap">Deck name</span><input id="dName" maxlength="40" value="${esc(name)}"></label>
        <div class="row"><button class="gb pri" id="rDuel" data-go2="duel"><svg><use href="#i-swords"/></svg>Duel with it<span class="shine"></span></button><button class="gb" id="rSave" data-go2="save">Save<span class="shine"></span></button>
          <button class="gb" id="rAgain" data-go2="again">Build another<span class="shine"></span></button><button class="gb" id="rList"><svg><use href="#i-list"/></svg>Deck list<span class="shine"></span></button></div>
        <button class="gb sm dtoss" id="rBack">Pick a different theme<span class="shine"></span></button></div></div>`;
    el.onclick = null;
    const save = () => { if (x.saved) return x.saved; const id = Date.now().toString(36), nm = ($('#dName').value || name).trim().slice(0, 40); const a = MY(); a.unshift({ id, fmt: f, name: nm, main: [...x.main], extra: [...x.extra], kind }); saveMY(a); S.play('summon'); return (x.saved = 'my:' + id); };   // once saved, Duel uses the same copy
    $('#rSave').onclick = () => { save(); toast('Saved to My decks.'); };
    $('#rDuel').onclick = () => { const key = save(); RND.deck = null; SEL.fmt = f; show('deck'); SEL[f].you = key; PK.you = true; LOCK.you = true; if (MOBILE) SEL.mtab = 'opp'; else pickingOpp = true; saveSel(); renderDecks(); };
    $('#rAgain').onclick = () => { if (x.rolled) { RND.deck = null; return rollFullyRandom(f); } RND.deck = buildRandom(f, RND.themes.find(t => t.name === x.theme) || null); S.play('shuffle'); renderRandom(true); };
    $('#rList').onclick = () => deckList(f, { ...d, name: $('#dName').value || name }, x.theme ? 'Jank deck' : 'Random deck');
    $('#rBack').onclick = () => { RND.deck = null; renderRandom(true); };
  });
}

/* ---------- SEALED (Zack, 2026-11-25; MODES_PLAN.md phase 4): open 10 Learn Retro packs, build a 40-card deck from what you pull ---------- */
// Our own packs, cut from a draft pool's ratings. 9 cards a pack: 6 Common, 2 Rare and 1 foil, a Super Rare 5 times in 6 or an Ultra Rare 1 in 6.
// The deck is built in the Deck Builder, limited to the cards and copies you pulled. Progress is saved (lrplay:sealed).
const SEALED_PACKS = 10, PACK_SLOTS = ['C', 'C', 'C', 'C', 'C', 'C', 'R', 'R', 'F'];
const SD = () => JSON.parse(localStorage.getItem('lrplay:sealed') || 'null');
const saveSD = x => x ? localStorage.setItem('lrplay:sealed', JSON.stringify(x)) : localStorage.removeItem('lrplay:sealed');
function sealedOwn(x) { const m = new Map(); for (const p of x.packs) for (const id of p) m.set(String(id), (m.get(String(id)) || 0) + 1); return m; }
// pack types (Zack, 2026-11-25: "different variation packs with different pools of cards based on things like themes, types, attributes"):
// every pool has its Core pack; the classic pools add a pack per draft theme, Goat and Edison a pack per Attribute and per Type with 20+ cards.
// A themed pack keeps the same rarities, and 6 of its 9 cards (3 Commons, both Rares and the foil) come from its theme when it has one at that rating.
const ACOL = { DARK: '#9b5de5', LIGHT: '#f2c94c', EARTH: '#b9824a', WATER: '#3a9ee8', FIRE: '#ee5a36', WIND: '#47c47a' };
const TCOL = { toon: '#ff5fa8', harpie: '#47c47a', exodia: '#f0a83a', mage: '#9b5de5', dragon: '#d9483b', warrior: '#a7b4c2', zombie: '#6fa35a', insect: '#8fc23f', machine: '#8a97a6', fiend: '#8a3fa0', beast: '#c98a3c', water: '#3a9ee8', god: '#f2c94c',
  Warrior: '#a7b4c2', Spellcaster: '#9b5de5', Dragon: '#d9483b', Zombie: '#6fa35a', Fiend: '#8a3fa0', Machine: '#8a97a6', Beast: '#c98a3c', 'Winged Beast': '#47c47a', Fairy: '#f2d98c', Insect: '#8fc23f', Plant: '#5fbf6a', Aqua: '#3a9ee8', Rock: '#a08a6a', Pyro: '#ee5a36', Thunder: '#e8d23a', 'Beast-Warrior': '#c97a3c', Reptile: '#5fa37a', 'Sea Serpent': '#2f7fc8', Fish: '#4fb0d8', Dinosaur: '#b0703a', Psychic: '#d86fc8' };
const PTYPES = {};
function packTypes(pk) {
  if (PTYPES[pk]) return PTYPES[pk];
  const P = DPOOLS[pk], f = P.fmt, ids = [...draftTiers(pk).tier.keys()], used = new Set([P.art]);
  const out = [{ k: 'core', name: P.name, sub: 'Core pack', blurb: 'Any card in the pool.', art: P.art, col: '#ff6a1f', test: null }];
  const artFor = test => { const ms = ids.map(id => rec(f, id)).filter(r => isMon(r) && test(r)).sort((a, b) => (+b.atk || 0) - (+a.atk || 0)); const a = ms.find(c => TILE_ART.has(+c.id) && !used.has(c.id)) || ms.find(c => !used.has(c.id)) || ms[0]; if (a) used.add(a.id); return a ? a.id : P.art; };
  if (P.classic) for (const t of themesFor(pk)) out.push({ k: 'th:' + t.k, name: t.name, sub: 'Theme pack', blurb: t.blurb, art: (self.THEME_ART || {})[t.k] || artFor(t.test), col: TCOL[t.k] || '#ff6a1f', test: t.test });
  else {
    const add = (k, name, sub, blurb, test, col) => { if (ids.filter(id => test(rec(f, id))).length >= 20) out.push({ k, name, sub, blurb, art: artFor(test), col, test }); };
    for (const a of Object.keys(ACOL)) add('a:' + a, a, 'Attribute pack', 'Mostly ' + a + ' monsters, with Spells and Traps from the whole pool.', r => r.a === a, ACOL[a]);
    for (const [r, nm] of Object.entries(RND_TYPE)) add('t:' + r, nm, 'Type pack', 'Mostly ' + r + ' monsters, with Spells and Traps from the whole pool.', x => x.r === r, TCOL[r] || '#ff6a1f');
  }
  // packs every pool gets (Zack, 2026-11-25): strong ones have fewer cards and a cap per mix (str 1: 2 packs, str 2: 1 pack)
  const staple = new Set(); { const n = FM[f].decks.length, cnt = new Map(); for (const d of FM[f].decks) for (const id of new Set([...d.main, ...d.extra].map(String))) cnt.set(id, (cnt.get(id) || 0) + 1); for (const [id, k] of cnt) if (k / n >= 0.25) staple.add(id); }
  const lvl = r => +r.lv || 0, atkN = r => +r.atk || 0;
  const REMOVAL = /destroy|banish|remove (?:it |them |that card )?from play|return (?:it|them|that|1|all|up to)[^.]{0,60}to (?:the|its owner's|their owners') hand|send (?:1|all|that)[^.]{0,50}(?:monster|card)[^.]{0,30}to the (?:GY|Graveyard)/i;
  const special = [
    { k: 'st', name: 'Spell/Trap', sub: 'Core pack', blurb: 'Only Spells and Traps, no monsters. Ultra Rare 1 in 8.', test: r => !isMon(r), col: '#2fa38c', str: 1, ur: 1 / 8, slots: ['C', 'C', 'C', 'C', 'R', 'R', 'F'], guar: [0, 1, 2, 3, 4, 5, 6] },
    { k: 'beat', name: 'Beater', sub: 'Core pack', blurb: '3 Level 4 or lower monsters with 1900+ ATK, 4 Commons from the pool. Ultra Rare 1 in 8.', test: r => isMon(r) && !isExtraK(r) && lvl(r) <= 4 && atkN(r) >= 1900, col: '#d9483b', str: 1, ur: 1 / 8, slots: ['C', 'C', 'C', 'C', 'R', 'R', 'F'], guar: [4, 5, 6] },
    { k: 'staple', name: 'Staples', sub: 'Strong pack', blurb: '2 staples (a Rare and the foil), 5 Commons from the pool. Ultra Rare 1 in 12.', test: r => staple.has(String(r.id)), col: '#f2c94c', str: 1, ur: 1 / 12, slots: ['C', 'C', 'C', 'C', 'C', 'R', 'F'], guar: [5, 6] },
    { k: 'boss', name: 'Boss', sub: 'Theme pack', blurb: 'Level 7 or higher, or 2500 ATK or more.', test: r => isMon(r) && (lvl(r) >= 7 || atkN(r) >= 2500), col: '#8a3fa0' },
    { k: 'removal', name: 'Removal', sub: 'Theme pack', blurb: 'Cards that destroy, banish or bounce.', test: r => REMOVAL.test(r.tx || ''), col: '#c9302c' },
    { k: 'holo', name: 'Holo', sub: 'Very strong pack', blurb: 'Five cards, three of them foils. Ultra Rare 1 in 20.', test: null, col: '#7fd3ff', str: 2, ur: 1 / 20, slots: ['R', 'R', 'F', 'F', 'F'] },
  ];
  for (const t of special) if (!t.test || ids.filter(id => t.test(rec(f, id))).length >= 12) out.push({ ...t, art: t.k === 'holo' ? (out[1] || out[0]).art : artFor(t.test) });
  return (PTYPES[pk] = out);
}
const PACK_CAP = [10, 2, 1];   // copies of one pack in a mix, by strength
function packSlots(pt) { return (pt && pt.slots) || PACK_SLOTS; }
function makePack(pk, type) {
  const T = draftTiers(pk), f = DPOOLS[pk].fmt, pt = packTypes(pk).find(t => t.k === type) || null, out = [], slots = packSlots(pt);
  // the trade-offs of strength (Zack, 2026-11-25: "clear tradeoffs"): strong packs have fewer cards, only a few guaranteed good cards, and a lower
  // Ultra Rare rate per foil (standard 1 in 6; Spell/Trap and Beater 1 in 8; Staples 1 in 12 with 2 foils; Holo 1 in 20 with 3), so none out-pulls a standard pack's Ultra chance
  const ur = (pt && pt.ur) || 1 / 6;
  slots.forEach((sl, i) => { const t = sl === 'F' ? (crnd() < ur ? 'UR' : 'SR') : sl;
    let c = [...T.main[t], ...T.extra[t]].filter(id => !out.includes(id));
    if (pt && pt.test && (pt.guar ? pt.guar.includes(i) : i >= 3)) { let tc = c.filter(id => pt.test(rec(f, id)));
      // a guaranteed slot falls back a rating, then up, before it uses a card off its theme
      // (not the foil: a foil keeps its rating and comes from the whole pool when the theme has none at it, so no pack loses its Ultra chance)
      if (!tc.length && pt.guar && sl !== 'F') for (const t2 of [...RAR.slice(0, RAR.indexOf(t)).reverse(), ...RAR.slice(RAR.indexOf(t) + 1)]) { tc = [...T.main[t2], ...T.extra[t2]].filter(id => !out.includes(id) && pt.test(rec(f, id))); if (tc.length) break; }
      if (tc.length) c = tc; }
    out.push(c[Math.floor(crnd() * c.length)]); });
  return out;
}
// boxes (Zack, 2026-11-25): Booster box (10 random kinds), a Theme box per theme, Starter, Champion and Mystery (random kinds, hidden until opened)
function boxTypes(pk) {
  const types = packTypes(pk), has = k => types.some(t => t.k === k), pick = (...ks) => ks.filter(has);
  const fill = (list) => { const out = list.filter(has); while (out.length < SEALED_PACKS) out.push('core'); return out.slice(0, SEALED_PACKS); };
  const themed = types.filter(t => !['core', 'st', 'beat', 'staple', 'boss', 'removal', 'holo'].includes(t.k));
  // a random box draws packs one at a time and never past a pack's cap, so a box keeps the same limits as your own mix
  const capped = pool => { const n = {}, out = []; while (out.length < SEALED_PACKS) { const ok = pool.filter(t => (n[t.k] || 0) < PACK_CAP[t.str || 0]); const t = ok[Math.floor(crnd() * ok.length)]; n[t.k] = (n[t.k] || 0) + 1; out.push(t.k); } return out; };
  const rand = () => capped(types.filter(t => !t.str));
  // a tuned recipe (data/box-mix.js): its packs, its Core packs, the rest random standard packs
  const everyday = types.filter(t => !t.str).map(t => t.k), tuned = r => r ? () => { const out = []; for (const [k, n] of Object.entries(r[0])) if (has(k)) for (let i = 0; i < n; i++) out.push(k); for (let i = 0; i < r[1]; i++) out.push('core'); while (out.length < SEALED_PACKS) out.push(everyday[Math.floor(crnd() * everyday.length)]); return out.slice(0, SEALED_PACKS); } : null;
  const MIX = (self.BOX_MIX || {})[baseOf(pk)] || {};
  return [
    { k: 'box', name: 'Booster box', blurb: `Specialty: variety. ${SEALED_PACKS} random standard packs.`, art: (types[1] || types[0]).art, col: '#ff6a1f', packs: rand },
    { k: 'starter', name: 'Starter box', blurb: 'Specialty: a working deck every time. Spell/Trap, Removal and Boss packs, so every key role is covered.', art: (types.find(t => t.k === 'beat') || types[0]).art, col: '#47c47a', packs: tuned(MIX.starter) || (() => fill([...pick('core', 'core', 'core', 'core', 'beat', 'beat', 'st', 'st', 'removal', 'boss')])) },
    { k: 'champ', name: 'Champion box', blurb: 'Specialty: top-end power. Staples and a Holo pack, fewer cards in all.', art: (types.find(t => t.k === 'boss') || types[0]).art, col: '#f2c94c', packs: tuned(MIX.champ) || (() => fill([...pick('staple', 'staple', 'holo', 'removal', 'removal', 'boss', 'boss', 'core', 'core', 'core')])) },
    { k: 'mystery', name: 'Mystery box', blurb: `Specialty: the gamble. Any packs, strong ones included, unseen until opened. Same power on average, bigger swings.`, art: 38723936, col: '#7a7f88', packs: () => capped(types), mystery: true },
    ...themed.map(t => ({ k: 'tb:' + t.k, name: t.name + ' box', blurb: `Specialty: ${t.name} synergy. Mostly ${t.name} packs, balanced to the same power as every box.`, art: t.art, col: t.col, packs: tuned((MIX.theme || {})[t.k]) || (() => fill([...Array(8).fill(t.k), ...pick('core', 'st')])) })),
  ];
}
// a run: a box, or a mix of packs you picked (up to 10)
function startSealed(pk, kind = 'core', mix) {
  const box = boxTypes(pk).find(b => b.k === kind), ptypes = mix ? mix.slice() : box ? box.packs() : Array(SEALED_PACKS).fill(kind);
  const x = { pool: pk, fmt: DPOOLS[pk].fmt, kind: box ? kind : 'mix', box: box ? box.name : null, mystery: !!(box && box.mystery), ptypes, boxOpen: !box, packs: ptypes.map(t => makePack(pk, t)), opened: 0,
    deck: { ...newDeck(DPOOLS[pk].fmt), name: DPOOLS[pk].name + ' Sealed', main: [], extra: [] }, at: Date.now() };
  saveSD(x); return x;
}
function sealedAuto(x) {   // the strongest legal 40 from your pulls, 16 to 20 monsters, every Extra card you pulled (up to 15)
  const f = x.fmt, T = draftTiers(x.pool), rank = { UR: 0, SR: 1, R: 2, C: 3 }, own = sealedOwn(x), ids = [];
  for (const [id, n] of own) { const r = rec(f, id); if (!r) continue; for (let i = 0; i < Math.min(n, limitIn(x.pool, r)); i++) ids.push(id); }
  ids.sort((a, b) => rank[T.tier.get(a) || 'C'] - rank[T.tier.get(b) || 'C']);
  const ex = ids.filter(id => isExtraK(rec(f, id))).slice(0, 15), mons = ids.filter(id => !isExtraK(rec(f, id)) && isMon(rec(f, id))), st = ids.filter(id => !isMon(rec(f, id)));
  const nm = Math.min(mons.length, Math.max(16, Math.min(20, 40 - st.length))), main = [...mons.slice(0, nm), ...st.slice(0, 40 - nm)];
  if (main.length < 40) main.push(...mons.slice(nm, nm + 40 - main.length));
  x.deck.main = main.map(String); x.deck.extra = ex.map(String);
}
// Random pool (game-design's No Banlist spec, 2026-12-07): after a Draft or Sealed deck, and in No Banlist mode, the computer gets its own run from
// the same pool and rule, new every duel, never saved: Draft makes 48 picks taking the best card of each offer, Sealed and No Banlist open a
// random booster box and build its best 40 (sealedAuto). Every roll is crypto random (crnd); the built deck goes into the saved duel for replays.
const rpAvail = (f, d) => V192 && (SEL.rule === 'nobanlist' || !!(d && (d.draft || d.kind === 'Sealed')));
function rpPoolOf(f, d) { const own = d && (d.pool || d.draft); if (own) { if (isNB(own)) nbPool(baseOf(own)); if (DPOOLS[own] && DPOOLS[own].fmt === f) return own; }
  return SEL.rule === 'nobanlist' ? nbPool(f) : f; }
function rpDeck(f, d) {
  const pk = rpPoolOf(f, d), P = DPOOLS[pk], drafting = !!(d && d.draft && DPOOLS[d.draft]);
  let main, extra;
  if (drafting) { const T = draftTiers(pk), x = { pool: pk, fmt: P.fmt, main: [], extra: [], ur: 0 }; let o, n = 0;
    while (n++ < 200 && (o = draftNext(x)) && o.ids.length) { const ord = T[o.part][o.tier], best = o.ids.slice().sort((a, b) => ord.indexOf(a) - ord.indexOf(b))[0]; x[o.part].push(String(best)); if (o.tier === 'UR') x.ur++; }
    main = x.main; extra = x.extra; }
  else { const box = boxTypes(pk).find(b => b.k === 'box'), x = { pool: pk, fmt: P.fmt, packs: box.packs().map(t => makePack(pk, t)), deck: { main: [], extra: [] } }; sealedAuto(x); main = x.deck.main; extra = x.deck.extra; }
  return { key: 'rpool', name: 'Random pool', fmt: f, custom: true, tier: 'Random pool', main: main.map(String), extra: extra.map(String), side: [], rpool: pk, draft: drafting ? pk : undefined, pool: drafting ? undefined : pk };
}
// the deck screen's mode line ("Goat · Sealed · Standard Retro" in the mock-up): No Banlist, Sealed or Draft when that's the run, else Single duel / Best of three
window.__lr.modeTag = () => { const f = SEL.fmt, d = deckByKey(f, SEL[f].you) || {}; return SEL.rule === 'nobanlist' && !(d.pool || d.draft) ? 'No Banlist' : d.kind === 'Sealed' ? 'Sealed' : d.draft ? 'Draft' : null; };
const mysNm = () => SEL.rpool === true ? 'Random pool' : 'Mystery deck';
const RP_IMG = 'assets/art/70781052.webp';   // Summoned Skull, the Random pool row's art
const mysImg = () => SEL.rpool === true ? RP_IMG : MYS_IMG;
const mysMeta = () => SEL.rpool === true ? 'A new box every duel' : 'Revealed after the duel';
function sealedBar() {   // the Deck Builder's bottom bar while building a sealed deck
  const x = SD(); if (!x) return; const keep = () => { x.deck = B.deck; saveSD(x); B.dirty = false; }; keep();   // runs on every redraw, so every add or remove is kept
  $('#bName').oninput = e => { B.deck.name = e.target.value; keep(); };
  $('#bSave').textContent = 'Kept'; $('#bSave').onclick = () => { keep(); toast('Your sealed deck is kept here until you save and duel.'); };
  $('#sAuto').onclick = () => { sealedAuto(x); B.deck = x.deck; saveSD(x); S.play('click'); renderPool(); renderDeckSide(); };
  $('#sClear').onclick = () => { B.deck.main = []; B.deck.extra = []; keep(); S.play('set'); renderPool(); renderDeckSide(); };
  $('#sPacks').onclick = () => show('sealed');
  $('#sRestart').onclick = () => sealedRestart();
  $('#sDuel').onclick = () => { keep(); const d = B.deck, probs = deckProblems(d.fmt, d); if (probs.length) { S.play('error'); toast(probs[0]); return; }
    const a = MY().filter(m => m.id !== d.id); a.unshift({ id: d.id, fmt: d.fmt, name: (d.name || 'Sealed deck').trim().slice(0, 40), main: [...d.main], extra: [...d.extra], kind: 'Sealed', pool: x.pool }); saveMY(a); S.play('summon');
    const f = d.fmt; SEL.fmt = f; SEL.rule = isNB(x.pool) ? 'nobanlist' : null; show('deck'); SEL[f].you = 'my:' + d.id; PK.you = true; LOCK.you = true; if (MOBILE) SEL.mtab = 'opp'; else pickingOpp = true; saveSel(); renderDecks(); };
}
function renderSealed(anim) {
  readyP.then(() => {
    const x = SD(), el = $('#sealBody'); $('#sRestartTop').hidden = !x || sMenu; $('#s-sealed').dataset.step = !x || sMenu ? 'pools' : x.opened < SEALED_PACKS ? 'open' : 'pulls';
    if (!x || sMenu) { sPick = false; $('#sealTitle').textContent = 'Sealed';
      el.innerHTML = `<p class="dintro">Pick a pool, then open a booster box or mix your own ${SEALED_PACKS} packs, and build a deck of at least 40 cards from what you pull.</p>${playAs()}${banRow('sealed')}
        <div class="dgroups">${[...new Set(Object.values(DPOOLS).filter(P => !P.hidden).map(P => P.group))].map(g => `<div class="dgrp"><div class="ph">${esc(g)}</div><div class="fmt-row drow">${Object.entries(DPOOLS).filter(([, P]) => P.group === g && !P.hidden).map(([k, P]) => `<div class="fmt" data-spool="${k}">${tileBg(P.art)}<span class="tg ${P.tag === 'Learn Retro mix' ? 'hot' : ''}">${esc(P.tag)}</span><div class="txt"><h3 class="disp">${esc(P.name)}</h3><p>${esc(P.blurb)}</p></div></div>`).join('')}</div></div>`).join('')}</div>`;
      el.classList.remove('hascont');
      el.onclick = async e => { if (e.target.closest('[data-cont]')) { sMenu = false; S.play('click'); return renderSealed(true); } if (e.target.closest('[data-cont-toss]')) return sealedRestart();
        const p = e.target.closest('[data-spool]'); if (!p) return; S.play('click'); renderPackPick(poolFor('sealed', p.dataset.spool)); }; return; }   // looking costs nothing: the question comes when a new box or mix starts
    const P = DPOOLS[x.pool], f = x.fmt, T = draftTiers(x.pool);
    if (!x.boxOpen) { $('#sealTitle').textContent = x.box || 'Booster box'; $('#s-sealed').dataset.step = 'open';
      el.innerHTML = `<div class="dsub"><span class="dpool">${esc(P.name)} · ${SEALED_PACKS} packs</span></div><div class="packstage">${boxHTML(P, anim, boxTypes(x.pool).find(b => b.k === x.kind))}</div>
        <div class="row prow"><button class="gb pri" data-go2="box">Open the box<span class="key">1</span><span class="shine"></span></button></div>`;
      el.onclick = e => { if (e.target.closest('[data-go2=box]') || e.target.closest('#sBox')) { $('#sBox').classList.add('opening'); S.play('shuffle'); setTimeout(() => { x.boxOpen = true; saveSD(x); renderSealed(true); }, REDUCED ? 0 : 650); } };
      return; }
    if (x.opened < SEALED_PACKS) {
      const pt0 = packTypes(x.pool).find(t => t.k === (x.ptypes || [])[x.opened]) || packTypes(x.pool)[0], pt = x.mystery ? { k: 'mystery', name: 'Mystery pack', sub: 'Mystery pack', col: '#7a7f88', art: 38723936 } : pt0;
      $('#sealTitle').textContent = `Pack ${x.opened + 1} of ${SEALED_PACKS}`;
      el.innerHTML = `<div class="dsub"><span class="dpool" id="sPackName">${esc(P.name)} sealed · ${esc(x.mystery ? 'Mystery pack' : pt.k === 'core' ? 'Core pack' : pt.name + ' ' + pt.sub.toLowerCase())}</span></div><div class="dprog">${Array.from({ length: SEALED_PACKS }, (_, i) => `<i class="${i < x.opened ? 'f' : i === x.opened ? 'now' : ''}"></i>`).join('')}</div>
        <div class="packstage">${packHTML(P, pt, anim, x.mystery ? 0 : x.packs[x.opened].length)}
          <div class="pullrow" id="sPull"></div></div>
        <div class="row prow"><button class="gb pri" id="sOpen" data-go2="open">Open pack<span class="key">1</span><span class="shine"></span></button><button class="gb" id="sAll" data-go2="all">Open all<span class="key">2</span><span class="shine"></span></button></div>`;
      const open = () => { const ids = x.packs[x.opened], pk = $('#sPack'), row = $('#sPull'); $('#sOpen').disabled = $('#sAll').disabled = true; S.play('pack'); pk.classList.add('rip'); const pkR = pk.getBoundingClientRect();
        // the reveal (Zack, 2026-11-25): Commons and Rares flip quickly; a Super Rare slows down, shakes and turns; an Ultra Rare is slower still,
        // shakes harder, turns and pops with a flash, a ring and sparkles. Each card waits for the one before it to finish.
        setTimeout(() => { pk.style.display = 'none'; let t = 0; const plan = ids.map(id => { const tr = T.tier.get(String(id)) || 'C', dur = REDUCED ? 0 : tr === 'UR' ? 2600 : tr === 'SR' ? 1500 : 550, d = t; t += REDUCED ? 0 : tr === 'UR' ? 2750 : tr === 'SR' ? 1650 : 110; return { id, tr, d, dur }; });
          row.innerHTML = plan.map(p => `<div class="pull r-${p.tr} ${p.tr === 'UR' ? 'rv-ur' : p.tr === 'SR' ? 'rv-sr' : ''}" style="--d:${p.d}ms;--dur:${p.dur}ms"><div class="fc"><div class="bk"></div><div class="fr" style="background-image:url(${artUrl(p.id)})"></div></div>${p.tr === 'UR' ? '<i class="burst"></i><i class="ring"></i>' : ''}<span class="tg r-${p.tr}">${RARNAME[p.tr]}</span></div>`).join('');
          if (MOBILE) dealPulls(row, pkR, ids.length);
          for (const p of plan) { if (p.tr === 'UR') { setTimeout(() => S.play('chain', { gap: 40 }), p.d + 300); setTimeout(() => S.play('synchro'), p.d + p.dur * 0.78); }
            else if (p.tr === 'SR') { setTimeout(() => S.play('activate', { gap: 40 }), p.d + 200); setTimeout(() => S.play('summon'), p.d + p.dur * 0.75); }
            else setTimeout(() => S.play('flip', { gap: 40 }), p.d + 200); }
          if (x.mystery && $('#sPackName')) $('#sPackName').textContent = `${P.name} sealed · it was ${pt0.k === 'core' ? 'a Core pack' : 'a ' + pt0.name + ' ' + pt0.sub.toLowerCase()}`; x.opened++; saveSD(x);
          $('.prow').innerHTML = x.opened < SEALED_PACKS ? `<button class="gb pri" data-go2="next">Next pack<span class="key">1</span><span class="shine"></span></button><button class="gb" data-go2="all">Open the rest<span class="key">2</span><span class="shine"></span></button>` : `<button class="gb pri" data-go2="pulls">See your pulls<span class="key">1</span><span class="shine"></span></button>`;
        }, REDUCED ? 0 : 420); };
      el.onclick = e => { if (e.target.closest('#sPack') && $('#sOpen') && !$('#sOpen').disabled) return open(); const b = e.target.closest('[data-go2]'); if (!b || b.disabled) return; const g = b.dataset.go2;
        if (g === 'open') open(); else if (g === 'next') renderSealed(true); else if (g === 'all') { x.opened = SEALED_PACKS; saveSD(x); S.play('shuffle'); renderSealed(true); } else if (g === 'pulls') renderSealed(true); };
      return; }
    // all packs open: the pulls, best first, then into the Deck Builder
    const own = sealedOwn(x), rank = { UR: 0, SR: 1, R: 2, C: 3 }, ids = [...own.keys()].sort((a, b) => rank[T.tier.get(a) || 'C'] - rank[T.tier.get(b) || 'C'] || (rec(f, a).n || '').localeCompare(rec(f, b).n || ''));
    const ct = t => [...own].filter(([id]) => (T.tier.get(id) || 'C') === t).reduce((a, [, n]) => a + n, 0);
    $('#sealTitle').textContent = 'Your pulls';
    el.innerHTML = `<div class="dsub"><span class="dpool">${esc(P.name)} sealed · ${x.packs.reduce((a, p) => a + p.length, 0)} cards · ${RAR.slice().reverse().map(t => `${ct(t)} ${RARNAME[t]}`).join(', ')}</span></div>
      <div class="pulls">${ids.map(id => `<div class="pl r-${T.tier.get(id) || 'C'}" data-id="${id}"><div class="card" style="background-image:url(${artUrl(id)})"></div>${own.get(id) > 1 ? `<span class="in">×${own.get(id)}</span>` : ''}</div>`).join('')}</div>
      <div class="row"><button class="gb pri" data-go2="build"><svg><use href="#i-cards"/></svg>Build your deck<span class="key">1</span><span class="shine"></span></button><button class="gb" data-go2="auto">Auto build and look<span class="key">2</span><span class="shine"></span></button><button class="gb sm dtoss" data-go2="toss">Start over<span class="shine"></span></button></div>`;
    el.onclick = e => { const c = e.target.closest('.pl[data-id]'); if (c) { const t = T.tier.get(c.dataset.id) || 'C', n = own.get(c.dataset.id); cardZoomRead(f, c.dataset.id, `<span class="tg r-${t}">${RARNAME[t]}</span> You pulled <b>${n}</b> ${n === 1 ? 'copy' : 'copies'}.`); return; } const b = e.target.closest('[data-go2]'); if (!b) return; const g = b.dataset.go2;
      if (g === 'auto') { if (!x.deck.main.length) { sealedAuto(x); saveSD(x); } }
      if (g === 'build' || g === 'auto') { B.sealed = { own, pool: x.pool }; B.enterSealed = true; B.view = 'build'; show('build'); return; }
      if (g === 'toss') ask('Throw away these packs and start over?', 'Start over').then(y => { if (y) { saveSD(null); S.play('destroy'); renderSealed(true); } }); };
  });
}
// a card read up close outside the Deck Builder (the sealed pulls): the same big view, with its rating and how many you pulled
function cardZoomRead(f, id, info) {
  closeCardZoom(); const r = rec(f, id); if (!r) return; S.play('click');
  const z = document.createElement('div'); z.className = 'pn czoom read'; z.id = 'czoom';
  z.innerHTML = `<img class="zc" alt="" src="${artUrl(id)}"><div class="zi"><h3 class="disp">${esc(r.n)}</h3><div class="meta">${esc(cardMeta(r, !MOBILE))}</div>${MOBILE ? '' : statRow(r)}
    <p>${esc(cardText(f, r))}</p>${info ? `<div class="cnt">${info}</div>` : ''}
    <div class="btns"><button class="gb" data-z="x">Close<span class="key">Esc</span><span class="shine"></span></button></div></div>`;
  $('.screen.on').appendChild(z);
  z.onclick = e => { if (e.target.closest('[data-z]') || e.target === z) closeCardZoom(); };
}

// Start over (Zack, 2026-11-25): a button in the top corner of Draft and Sealed whenever a run is in progress, and in the sealed Deck Builder
function draftRestart() { ask('Start over? This draft and its picks are lost.', 'Start over').then(y => { if (y) { saveDR(null); dSel = null; S.play('destroy'); renderDraft(true); } }); }
function sealedRestart() { ask('Start over? These packs and the deck you built from them are lost.', 'Start over').then(y => { if (y) { saveSD(null); B.sealed = null; B.deck = null; S.play('destroy'); if (cur === 'sealed') renderSealed(true); else show('sealed'); } }); }
$('#dRestartTop').onclick = draftRestart; $('#sRestartTop').onclick = sealedRestart;

// the "Continue" card at the top of a mode's first menu when a run is unfinished
function contCard(P, theme, where, mode) {
  return `<div class="dcont"><div class="dc-art">${tileBg(P.art)}</div><div class="dc-txt"><div class="ph">Unfinished ${mode.toLowerCase()}</div><h3 class="disp">${esc(P.name)}${theme ? ' · ' + esc(theme) : ''}</h3><p>${esc(where)}</p></div>
    <button class="gb pri" data-cont>Continue<span class="shine"></span></button><button class="gb" data-cont-toss>Start over<span class="shine"></span></button></div>`;
}

// pack and box art: our own Learn Retro designs, colored by the pack's theme, Type or Attribute (no Konami pack art)
function packCode(P, pt) { return 'LR-' + (/\s/.test(P.name) ? (P.name.match(/\b[A-Z]/g) || ['X']).join('').slice(0, 3) : P.name.slice(0, 4).toUpperCase()) + (pt && pt.k !== 'core' ? '-' + pt.name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() : ''); }
const artSrc = (id, small) => TILE_ART.has(+id) ? `assets/art/${small ? 's/' : ''}${id}.webp` : artUrl(id);   // small: 300 px copies for the pack page's small packs and boxes
// Classic Foil packs and boxes (Zack, 2026-11-25: "i love classic foil"): our own 2002-style booster, a silver foil wrapper with a band in the
// pack's color, crimped ends, the art in a chrome frame, a name plate and a starburst for the card count. Drawn at 260x420 (pack) and 420x280
// (box front) and scaled to fit (--k), so the web and the PWA share one design.
// phones (Zack, 2026-11-26: "when packs are opened, doesnt show everything without scrolling... card reveal animations are clunky"): the pulls
// are sized so the whole pack fits above the buttons, and each card deals out of the torn pack into its slot
function dealPulls(row, pkR, n) {
  const st = row.closest('.packstage'), pr = $('.prow'); if (!st || !pr) return;
  st.classList.add('pulled');
  const sr = st.getBoundingClientRect(), rows = Math.ceil(n / 3), gap = 14, tag = 6, avail = sr.bottom - sr.top - 10;   // the screen area, not the stage (the stage's height follows its content)
  const byH = ((avail - rows * (tag + gap)) / rows) * 421 / 614, byW = (st.getBoundingClientRect().width - 2 * gap) / 3;
  row.style.maxWidth = Math.floor(3 * Math.min(byH, byW) + 2 * gap) + 'px';
  const cx = pkR.left + pkR.width / 2, cy = pkR.top + pkR.height / 2;
  for (const el of row.children) { const r = el.getBoundingClientRect(); el.style.setProperty('--fx', Math.round(cx - (r.left + r.width / 2)) + 'px'); el.style.setProperty('--fy', Math.round(cy - (r.top + r.height / 2)) + 'px'); }
}
function packHTML(P, pt, anim, n) { return `<div class="pack ${anim && !REDUCED ? 'in' : ''}" id="sPack">${packFace(P, pt, n)}</div>`; }
function packFace(P, pt, n, small) {
  const kind = pt.k === 'core' ? 'Core pack' : pt.sub, name = pt.k === 'core' ? P.name : pt.name;
  return `<div class="cfp" style="--pc:${pt.col}"><div class="cf-brush"></div><div class="cf-band"></div><div class="cf-crimp t"></div><div class="cf-tear">Tear here</div><div class="cf-logo"><img class="cf-mark" src="assets/logo-t4.png" alt="">Learn<b>Retro</b></div>
    <div class="cf-win">${pt.art ? `<div class="art" style="background-image:url(${artSrc(pt.art, small)})"></div>` : '<div class="art mys">?</div>'}<i class="rv tl"></i><i class="rv tr"></i><i class="rv bl"></i><i class="rv br"></i></div><div class="cf-seal">LR</div>
    <div class="cf-burst">${n || '?'}<br>cards</div><div class="cf-plate"><h3>${esc(name)}</h3><div>${esc(kind)} · ${esc(P.name)}</div></div>
    <div class="cf-foot"><span>${pt.art && pt.k !== 'mystery' ? packCode(P, pt) : 'LR-????'}</span><span>${esc(P.name)}</span></div><div class="cf-crimp b"></div></div>`;
}
function boxHTML(P, anim, b) { return `<div class="bbox ${anim && !REDUCED ? 'in' : ''}" id="sBox">${boxFace(P, b)}</div>`; }
function boxFace(P, b, small) {
  b = b || { name: 'Booster box', art: P.art, col: '#ff6a1f' };
  const cards = b.cards ? `${SEALED_PACKS} packs · ${b.cards} cards` : `${SEALED_PACKS} packs`;
  return `<div class="cfb" style="--pc:${b.col}"><div class="bx-shadow"></div><div class="bx-top"><i></i><b><img class="cf-mark" src="assets/logo-t4.png" alt="">Learn<em>Retro</em></b></div><div class="bx-side"><span>Booster box · ${SEALED_PACKS} packs</span></div>
    <div class="bx-front"><div class="cf-brush"></div><div class="cf-band"></div><div class="cf-win">${b.art ? `<div class="art" style="background-image:url(${artSrc(b.art, small)})"></div>` : '<div class="art mys">?</div>'}<i class="rv tl"></i><i class="rv tr"></i><i class="rv bl"></i><i class="rv br"></i></div><div class="cf-seal">LR</div>
      <div class="bx-lid"></div><div class="cf-logo"><img class="cf-mark" src="assets/logo-t4.png" alt="">Learn<b>Retro</b></div><div class="bx-label${b.name.replace(/ box$/, '').length > 9 ? ' long' : ''}">${esc(b.name).replace(/ box$/, '<br>box')}</div>
      <div class="cf-plate"><h3>${esc(P.name)}</h3><div>${cards}</div></div><div class="cf-burst">10<br>packs</div></div></div>`;
}
// a box up close (Zack, 2026-11-25: "if you click on it, it enlarges it and gives you a description, and then an addtl option to pick 'select'"):
// the box, its specialty, exactly what is inside, and Open this box. Close, Esc or Back returns to the pack page with nothing started.
function boxContents(pk, b) {
  const types = packTypes(pk), nm = k => { const t = types.find(x => x.k === k); return !t ? k : t.k === 'core' ? 'Core pack' : `${t.name}${t.sub === 'Core pack' ? ' core' : ''} pack`; };
  if (b.k === 'box') return [[`Random standard packs (Core, themes, Boss, Removal)`, SEALED_PACKS]];
  if (b.k === 'mystery') return [[`Packs of any kind, strong ones included, each hidden until you open it`, SEALED_PACKS]];
  const r = b.k === 'starter' ? (self.BOX_MIX || {})[pk]?.starter : b.k === 'champ' ? (self.BOX_MIX || {})[pk]?.champ : ((self.BOX_MIX || {})[pk]?.theme || {})[b.k.slice(3)];
  const out = []; let n = 0;
  if (r) { for (const [k, c] of Object.entries(r[0])) if (types.some(t => t.k === k)) { out.push([nm(k), c]); n += c; } if (r[1]) { out.push(['Core pack', r[1]]); n += r[1]; } if (n < SEALED_PACKS) out.push(['Random standard packs', SEALED_PACKS - n]); return out; }
  const cnt = {}; for (const k of b.packs()) cnt[k] = (cnt[k] || 0) + 1; return Object.entries(cnt).map(([k, c]) => [nm(k), c]);
}
function openBoxPreview(pk, b, onOpen) {
  closeCardZoom(); const P = DPOOLS[pk], types = packTypes(pk), list = boxContents(pk, b); S.play('click');
  const cards = b.mystery ? null : (() => { let s = 0; const N = 20; for (let i = 0; i < N; i++) s += b.packs().reduce((a, k) => a + packSlots(types.find(t => t.k === k) || types[0]).length, 0); return Math.round(s / N); })();
  const z = document.createElement('div'); z.className = 'pn czoom boxzoom'; z.id = 'czoom';
  const [spec, ...rest] = b.blurb.split('. ');
  z.innerHTML = `<div class="bzart"><div class="mbox big">${boxFace(P, { ...b, cards })}</div></div><div class="zi"><div class="meta">${esc(P.name)} · ${SEALED_PACKS} packs${cards ? ` · about ${cards} cards` : ''}</div><h3 class="disp">${esc(b.name)}</h3>
    <p class="bzspec">${esc(spec)}.</p>${rest.length ? `<p>${esc(rest.join('. '))}</p>` : ''}
    <div class="bzlist"><div class="lb">Inside the box</div>${list.map(([n, c]) => `<div class="bzrow"><b>${c}×</b><span>${esc(n)}</span></div>`).join('')}</div>
    <p class="bznote">Every box is balanced to the same power as the Booster box; each one leans a different way.</p>
    <div class="btns"><button class="gb pri" data-z="go">Open this box<span class="shine"></span></button><button class="gb" data-z="x">Close<span class="key">Esc</span><span class="shine"></span></button></div></div>`;
  $('.screen.on').appendChild(z);
  z.onclick = e => { const k = e.target.closest('[data-z]'); if (!k) return; if (k.dataset.z === 'x') return closeCardZoom(); closeCardZoom(); onOpen(); };
}
// after choosing a pool (Zack, 2026-11-25: "the pack and booster arts should be on the sealed format page"): the real Classic Foil packs, each with
// its counter, then the boxes; your own mix is up to 10 packs (strong packs capped). An unfinished run in this pool shows its Continue card on top.
let sMix = null;
function renderPackPick(pk) {
  const P = DPOOLS[pk], types = packTypes(pk), boxes = boxTypes(pk); sPick = true; $('#sRestartTop').hidden = true;
  if (!sMix || sMix.pk !== pk) sMix = { pk, n: {} };
  $('#sealTitle').textContent = P.name; $('#s-sealed').dataset.step = 'pick';
  const total = () => Object.values(sMix.n).reduce((a, b) => a + b, 0), cards = () => types.reduce((a, t) => a + (sMix.n[t.k] || 0) * packSlots(t).length, 0);
  const boxCards = b => { if (b.mystery) return null; const ks = b.packs(); return ks.reduce((a, k) => a + packSlots(types.find(t => t.k === k) || types[0]).length, 0); };
  const t = total();
  const packCell = pt => { const n = sMix.n[pt.k] || 0, cap = PACK_CAP[pt.str || 0];
    return `<div class="mcell ${n ? 'on' : ''}" data-pack="${esc(pt.k)}"><div class="mpack">${packFace(P, pt, packSlots(pt).length, true)}</div>
      <div class="mtag">${pt.str ? `<span class="pstr s${pt.str}">${pt.str === 2 ? 'Very strong' : 'Strong'} · max ${cap}</span>` : `<span class="mk">${esc(pt.k === 'core' ? 'Core pack' : pt.sub)}</span>`}</div>
      <p>${esc(pt.blurb)}</p>
      <div class="pcount"><button class="pm" data-dec="${esc(pt.k)}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button class="pm" data-inc="${esc(pt.k)}" ${n >= cap || t >= SEALED_PACKS ? 'disabled' : ''}>+</button></div></div>`; };
  const boxCell = b => { const n = boxCards(b); return `<div class="mcell box" data-box="${esc(b.k)}"><div class="mbox">${boxFace(P, { ...b, cards: n }, true)}</div><p>${esc(b.blurb)}</p></div>`; };
  const x = SD(), cont = '';
  $('#sealBody').innerHTML = `<div class="tscroll">${cont}<p class="dintro">Open a box, or mix your own ${SEALED_PACKS} packs. Strong packs have fewer cards and a limit per mix.</p>
      <div class="dgrp"><div class="ph big">Packs<span>Mix your own ${SEALED_PACKS}: tap a pack to add it</span></div><div class="mgrid packs">${types.map(packCell).join('')}</div></div>
      <div class="dgrp"><div class="ph big">Booster boxes<span>Tap a box to see what's inside</span></div><div class="mgrid boxes">${boxes.filter(b => !b.k.startsWith('tb:')).map(boxCell).join('')}</div></div>
      <div class="dgrp"><div class="ph big">Theme boxes<span>Built around one theme, balanced to the same power</span></div><div class="mgrid boxes">${boxes.filter(b => b.k.startsWith('tb:')).map(boxCell).join('')}</div></div></div>
    <div class="mixbar"><div class="mx-n"><b>${t}</b> of ${SEALED_PACKS} packs · ${cards()} cards</div><div class="dprog">${Array.from({ length: SEALED_PACKS }, (_, i) => `<i class="${i < t ? 'f' : ''}"></i>`).join('')}</div>
      <button class="gb" id="mixClear" ${t ? '' : 'disabled'}>Clear<span class="shine"></span></button><button class="gb pri" id="mixGo" ${t === SEALED_PACKS ? '' : 'disabled'}>${t === SEALED_PACKS ? 'Open your packs' : `Pick ${SEALED_PACKS - t} more`}<span class="shine"></span></button></div>`;
  // a tap changes only the counters and the bar (rebuilding ~32 detailed packs and boxes on every tap made phones work hard)
  const redraw = () => { const tt = total();
    for (const pt of types) { const cell = $(`#sealBody .mcell[data-pack="${CSS.escape(pt.k)}"]`); if (!cell) continue; const n = sMix.n[pt.k] || 0, cap = PACK_CAP[pt.str || 0];
      cell.classList.toggle('on', n > 0); cell.querySelector('.pcount b').textContent = n; cell.querySelector('[data-dec]').disabled = !n; cell.querySelector('[data-inc]').disabled = n >= cap || tt >= SEALED_PACKS; }
    const bar = $('#sealBody .mixbar'); bar.querySelector('.mx-n').innerHTML = `<b>${tt}</b> of ${SEALED_PACKS} packs · ${cards()} cards`;
    bar.querySelectorAll('.dprog i').forEach((i, j) => i.classList.toggle('f', j < tt)); $('#mixClear').disabled = !tt;
    const g = $('#mixGo'); g.disabled = tt !== SEALED_PACKS; g.innerHTML = (tt === SEALED_PACKS ? 'Open your packs' : `Pick ${SEALED_PACKS - tt} more`) + '<span class="shine"></span>'; };
  const newRun = async () => !SD() || await ask('Start new packs? Your unfinished sealed run is lost.', 'Start new');
  $('#sealBody').onclick = async e => {
    if (e.target.closest('[data-cont]')) { sMenu = false; sPick = false; S.play('click'); return renderSealed(true); }
    if (e.target.closest('[data-cont-toss]')) return sealedRestart();
    const b = e.target.closest('[data-box]'); if (b) { const bx = boxes.find(q => q.k === b.dataset.box); return openBoxPreview(pk, bx, async () => { if (!(await newRun())) return; S.play('shuffle'); startSealed(pk, bx.k); sMix = null; sMenu = false; sPick = false; renderSealed(true); }); }
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'), cell = e.target.closest('[data-pack]');
    const k = inc ? inc.dataset.inc : dec ? dec.dataset.dec : cell ? cell.dataset.pack : null;
    if (k) { const pt = types.find(q => q.k === k), n = sMix.n[k] || 0;
      if (dec) { if (n) sMix.n[k] = n - 1; S.play('set', { gap: 30 }); }
      else if (n < PACK_CAP[pt.str || 0] && total() < SEALED_PACKS) { sMix.n[k] = n + 1; S.play('place', { gap: 30 }); } else S.play('error');
      return redraw(); }
    if (e.target.closest('#mixClear')) { sMix.n = {}; S.play('set'); return redraw(); }
    if (e.target.closest('#mixGo') && total() === SEALED_PACKS) { if (!(await newRun())) return; const mix = []; for (const tp of types) for (let i = 0; i < (sMix.n[tp.k] || 0); i++) mix.push(tp.k);
      for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(crnd() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
      S.play('shuffle'); startSealed(pk, 'mix', mix); sMix = null; sMenu = false; sPick = false; renderSealed(true); }
  };
}
// testing only (?test in the address): the pack code, for the balance simulation in the browser console
if (new URLSearchParams(location.search).has('test')) readyP.then(() => { Object.defineProperties(self.__lr, Object.getOwnPropertyDescriptors({ makePack, packTypes, boxTypes, draftTiers, DPOOLS, rec, PACK_CAP, packSlots, renderSealed, send: (k, pz) => send(k, pz), get D() { return D; }, get B() { return B; }, show: x => show(x), sealedOwn, sealedAuto, rpDeck, nbPool, limitIn, xpAfterDuel, xvDemo, $, get ACCTG() { return ACCTG; } })); });   // adds to the duel test hooks instead of replacing them

/* ---------- FULLY RANDOM ROLL (Zack, 2026-11-25: "graceful dice dropping a die...spinning a wheel"; then "make it feel more interactive") ----------
   1. Tap the die in Graceful Dice's hand (or Roll): it's thrown, tumbles in 3D, bounces with its shadow and settles on 1 to 6:
      1-2 One Type, 3-4 One Attribute, 5 a Jank pile, 6 Total chaos (no theme).
   2. Flick or drag the wheel of that category's themes (or Spin): it spins frame by frame, its flapper clicking each slice, and lands on yours.
   3. Confetti, the theme slams in, and See your deck. Skip, Esc or reduced motion go straight to the deck. ?roll=1..6 forces the roll (recordings). */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieFace = n => `<div class="die-face">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
// the cube's face for each number, and the turn that brings it to the front
const CUBE = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' };
const SHOW = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
const ease = t => 1 - Math.pow(1 - t, 3);
function confetti(host, n = 26) { const cols = ['#ff6a1f', '#ffd23f', '#47c47a', '#3a9ee8', '#9b5de5', '#fff']; for (let i = 0; i < n; i++) { const c = document.createElement('i'); c.className = 'cfti'; const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 180;
  c.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 80}px;--r:${Math.random() * 720 - 360}deg;background:${cols[i % cols.length]};animation-delay:${Math.random() * 80}ms`; host.appendChild(c); setTimeout(() => c.remove(), 1600); } }
var rollStop = null;   // var, not let: show() checks it before this line has run
// a jank theme's deck comes in with a show (Zack, 2026-11-26: "fun animations for picking a random jank deck"); three options to pick from,
// ?jk=a gather, b cascade, c card storm (Zack, 2026-11-26: a picked theme gets a pile-up, not slots). The theme's name shows from the start: the player picked it. The deck is built first and the show lands on its key cards. Transform and opacity only.
const JK = new URLSearchParams(location.search).get('jk') || 'a';
function jankReveal(f, th) {
  const deck = buildRandom(f, th), d = { name: '', main: deck.main, extra: deck.extra }, kc = keyCards(f, d).slice(0, JK === 'a' ? 3 : 5), el = $('#rndBody');
  const fin = () => { if (done) return; stop(); RND.deck = deck; deck.anim = true; renderRandom(true); };
  let done = false; const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms)), stop = () => { done = true; timers.forEach(clearTimeout); rollStop = null; };
  rollStop = stop; RND.deck = null;
  if (REDUCED) { RND.deck = deck; return renderRandom(true); }
  const pool = [...new Set(deck.main)].filter(id => !kc.includes(id)), rnd = () => pool[Math.floor(Math.random() * pool.length)];
  const card = (id, cls = '') => `<div class="jc ${cls}" style="background-image:url(${artUrl(id)})"></div>`;
  $('#rndTitle').textContent = 'Building your deck';
  const head = `<div class="jk-head"><span>${f === 'goat' ? 'Goat' : 'Edison'} jank</span><b class="jk-name shown">${esc(th.name)}</b></div>`, named = () => { const b = el.querySelector('.jk-name'); if (b) { b.textContent = th.name; b.classList.add('shown'); } };
  const fanOut = (t0) => kc.map((id, i) => `<div class="burst" style="--i:${i};--bd:${t0 + i * 90}ms;--x:${(i - (kc.length - 1) / 2) * (MOBILE ? 64 : 230)}px;--r:${(i - (kc.length - 1) / 2) * 7}deg">${card(id, 'face')}</div>`).join('');
  if (JK === 'a') {   // gather: the deck's cards fly in from every side and land on one pile, it squares up, and its key cards fan out
    const M = MOBILE ? 18 : 30, far = MOBILE ? 520 : 1100;
    const fly = Array.from({ length: M }, (_, i) => { const ang = Math.random() * Math.PI * 2;
      return `<div class="gc" style="--i:${i};--sx:${Math.round(Math.cos(ang) * far)}px;--sy:${Math.round(Math.sin(ang) * far * 0.6)}px;--sr:${Math.round(Math.random() * 540 - 270)}deg;--ex:${Math.round(Math.random() * 22 - 11)}px;--ey:${Math.round(-i * 1.2 + Math.random() * 10 - 5)}px;--er:${Math.round(Math.random() * 24 - 12)}deg">${card(rnd())}</div>`; }).join('');
    el.innerHTML = `<div class="jk jk-g">${head}<div class="table"><div class="pile">${fly}</div>${fanOut(2350)}</div></div>`;
    S.play('shuffle'); requestAnimationFrame(() => el.querySelector('.jk').classList.add('go'));
    for (let i = 0; i < M; i += 6) later(() => S.play('click'), 200 + i * 55);
    later(() => { el.querySelector('.jk').classList.add('sq'); S.play('shuffle'); }, 200 + M * 55 + 300);
    later(() => S.play('summon'), 2350); later(fin, 3700);
  } else if (JK === 'b') {   // cascade: cards rain down one after another onto the pile, it squares up, and the key cards rise off the top
    const M = MOBILE ? 16 : 26;
    const drop = Array.from({ length: M }, (_, i) => `<div class="gc" style="--i:${i};--sx:${Math.round(Math.random() * 160 - 80)}px;--sy:${MOBILE ? -560 : -900}px;--sr:${Math.round(Math.random() * 60 - 30)}deg;--ex:${Math.round(Math.random() * 26 - 13)}px;--ey:${Math.round(-i * 1.2 + Math.random() * 8 - 4)}px;--er:${Math.round(Math.random() * 30 - 15)}deg">${card(rnd())}</div>`).join('');
    el.innerHTML = `<div class="jk jk-c2">${head}<div class="table"><div class="pile">${drop}</div>${fanOut(2500)}</div></div>`;
    S.play('shuffle'); requestAnimationFrame(() => el.querySelector('.jk').classList.add('go'));
    for (let i = 0; i < M; i += 3) later(() => S.play('click'), 150 + i * 70 + 380);
    later(() => { el.querySelector('.jk').classList.add('sq'); S.play('shuffle'); }, 150 + M * 70 + 450);
    later(() => S.play('summon'), 2500); later(fin, 3850);
  } else {   // card storm: the deck's cards whirl in a vortex, collapse to the middle and burst out as the key cards
    const M = MOBILE ? 18 : 28, storm = Array.from({ length: M }, (_, i) => `<div class="vc" style="--a:${(i * 360 / M).toFixed(1)}deg;--r:${MOBILE ? 150 + (i % 3) * 40 : 260 + (i % 3) * 70}px;--t:${(i % 4) * 60}ms">${card(rnd())}</div>`).join('');
    const out = kc.map((id, i) => `<div class="burst" style="--i:${i};--x:${(i - (kc.length - 1) / 2) * (MOBILE ? 64 : 230)}px;--r:${(i - (kc.length - 1) / 2) * 7}deg">${card(id, 'face')}</div>`).join('');
    el.innerHTML = `<div class="jk jk-c">${head}<div class="table"><div class="vortex">${storm}</div><div class="core"></div>${out}</div></div>`;
    S.play('shuffle'); requestAnimationFrame(() => el.querySelector('.jk').classList.add('go'));
    later(() => S.play('destroy'), 1900); later(() => { S.play('summon'); named(); }, 2150);
    later(fin, 3500);
  }
}
function rollFullyRandom(f) {
  const forced = +new URLSearchParams(location.search).get('roll');
  const el = $('#rndBody'), themes = RND.themes, roll = forced >= 1 && forced <= 6 ? forced : 1 + Math.floor(Math.random() * 6);
  const cat = roll <= 2 ? ['One Type', themes.filter(t => t.k.startsWith('t:'))] : roll <= 4 ? ['One Attribute', themes.filter(t => t.k.startsWith('a:'))] : roll === 5 ? ['Jank pile', themes.filter(t => ['normal', 'low', 'deep'].includes(t.k))] : ['Total chaos', []];
  const pick = cat[1].length ? cat[1][Math.floor(Math.random() * cat[1].length)] : null;
  let done = false, raf = 0; const timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const stop = () => { done = true; timers.forEach(clearTimeout); cancelAnimationFrame(raf); rollStop = null; };
  rollStop = stop;   // leaving mid-roll (Back, a tab) stops its timers and frame loop
  const finish = () => { if (done) return; stop(); RND.deck = buildRandom(f, pick); RND.deck.rolled = { roll, cat: cat[0] }; renderRandom(true); };
  if (REDUCED) return finish();
  const gd = (FM.goat.cards.find(c => c.n === 'Graceful Dice') || {}).id;
  $('#rndTitle').textContent = 'Roll for your deck';
  el.innerHTML = `<div class="rollstage" id="rollStage">
      <div class="gdwrap"><div class="gdice" ${gd ? `style="background-image:url(${artSrc(gd)})"` : ''}></div><div class="gdsay" id="gdSay">Tap the die to roll!</div></div>
      <div class="arena" id="arena"><div class="dshadow" id="dShadow"></div><div class="die3d" id="die"><div class="cube" id="cube">${[1, 2, 3, 4, 5, 6].map(n => `<div class="cf" style="transform:${CUBE[n]} translateZ(var(--h))">${dieFace(n)}</div>`).join('')}</div></div></div>
      <div class="rollmsg" id="rollMsg"></div>
      <div class="wheelwrap" id="wheel" hidden></div></div>
    <div class="row rollrow"><button class="gb pri" id="rGo">Roll the die<span class="shine"></span></button><button class="gb" id="rSkip">Skip<span class="shine"></span></button></div>`;
  const die = $('#die'), cube = $('#cube'), shadow = $('#dShadow'), arena = $('#arena'), say = $('#gdSay'), go = $('#rGo');
  // the die waits in Graceful Dice's hand, bobbing, until it's thrown
  die.classList.add('ready');
  let stage = 'die';
  const throwDie = () => {
    if (stage !== 'die') return; stage = 'rolling'; die.classList.remove('ready'); go.disabled = true; say.textContent = 'Here it goes...'; S.play('dice');
    const W = arena.clientWidth, x0 = 0, x1 = W * 0.62, T = 1900, t0 = performance.now(), bounces = [0.36, 0.62, 0.8, 0.92];
    const [ex, ey] = SHOW[roll], rx0 = 30, ry0 = -40, rxT = ex + 360 * 3, ryT = ey + 360 * 4;
    let lastB = -1;
    const step = now => {
      const k = Math.min(1, (now - t0) / T), x = x0 + (x1 - x0) * ease(k);
      // height: an arc into the first landing, then smaller hops
      let h = 0, seg = bounces.findIndex(b => k < b); if (seg < 0) seg = bounces.length;
      const a = seg === 0 ? 0 : bounces[seg - 1], b = seg < bounces.length ? bounces[seg] : 1, amp = [190, 90, 40, 14, 0][seg];
      h = amp * Math.sin(Math.PI * Math.min(1, (k - a) / (b - a)));
      if (seg !== lastB && seg > 0 && seg <= bounces.length) { lastB = seg; S.play('place', { gap: 30 }); die.classList.remove('squash'); void die.offsetWidth; die.classList.add('squash'); }
      const r = ease(k); cube.style.transform = `rotateX(${rx0 + (rxT - rx0) * r}deg) rotateY(${ry0 + (ryT - ry0) * r}deg)`;
      die.style.transform = `translate(${x}px, ${-h}px)`; shadow.style.transform = `translate(${x}px,0) scale(${1 - h / 320})`; shadow.style.opacity = String(0.55 - h / 600);
      if (k < 1) raf = requestAnimationFrame(step); else {
        // pin the landed die by percent, so it stays in view when the arena narrows for the wheel
        const pct = `calc(${((40 + x1) / W) * 100}% - 0px)`; die.style.transform = 'none'; die.style.left = pct; shadow.style.transform = 'none'; shadow.style.left = pct; landed(); }
    };
    raf = requestAnimationFrame(step);
  };
  const landed = () => {
    die.classList.add('landed'); S.play('summon');
    const m = $('#rollMsg'); m.innerHTML = `<b>${roll}</b><span>${cat[0]}${pick ? '' : '!'}</span>`; m.classList.add('slam');
    if (!pick) { stage = 'end'; say.textContent = 'Total chaos!'; later(() => { m.innerHTML = `<b>6</b><span>Total chaos: anything goes</span>`; m.classList.remove('slam'); void m.offsetWidth; m.classList.add('slam', 'big'); confetti($('#rollStage')); S.play('synchro'); go.disabled = false; go.innerHTML = 'See your deck<span class="shine"></span>'; stage = 'deck'; later(() => rollPop('Total chaos', 'Rolled a 6 · anything goes', gd), 1100); }, 900); return; }
    say.textContent = `${cat[0]}! Now spin the wheel.`;
    later(showWheel, 700);
  };
  // the wheel: drawn as slices; spun frame by frame so it always visibly turns, its flapper kicking each slice
  let ang = 0;
  const showWheel = () => {
    const opts = cat[1], n = opts.length, seg = 360 / n, w = $('#wheel'), cols = ['#ff6a1f', '#2f6fb0', '#7b4fc9', '#2fa38c', '#d9483b', '#c99a2f'];
    w.hidden = false; w.classList.add('in'); $('#rollStage').classList.add('wheeling');
    w.innerHTML = `<div class="wflap" id="wFlap"></div><div class="wrim">${Array.from({ length: 24 }, (_, j) => `<i style="transform:rotate(${j * 15}deg) translateY(calc(var(--wr) * -1 - 2px))"></i>`).join('')}</div>
      <div class="wheel" id="wh" style="background:conic-gradient(${opts.map((o, j) => `${cols[j % cols.length]} ${j * seg}deg ${(j + 1) * seg}deg`).join(',')})">
      ${opts.map((o, j) => `<span style="transform:rotate(${j * seg + seg / 2}deg)"><em>${esc(o.name.replace(/ only$/, ''))}</em></span>`).join('')}<i class="hub">LR</i></div>
      <div class="whint" id="wHint">Flick the wheel or press Spin</div>`;
    stage = 'wheel'; go.disabled = false; go.innerHTML = 'Spin!<span class="shine"></span>'; S.play('nav');
    const wh = $('#wh'), flap = $('#wFlap'), i = opts.indexOf(pick);
    const spin = power => {   // power 0.6 to 1.6 from the flick: a stronger flick spins longer
      if (stage !== 'wheel') return; stage = 'spinning'; go.disabled = true; $('#wHint').textContent = ''; w.classList.add('spinning');
      const turns = Math.round(4 + 3 * power), target = ang + 360 * turns + ((360 - (i * seg + seg / 2)) - ((ang % 360) + 360) % 360 + 360) % 360, from = ang, T = 3400 + 1600 * power, t0 = performance.now();
      let lastSeg = Math.floor(((360 - (ang % 360)) % 360) / seg);
      const step = now => { const k = Math.min(1, (now - t0) / T), e = 1 - Math.pow(1 - k, 4); ang = from + (target - from) * e; wh.style.transform = `rotate(${ang}deg)`;
        const s = Math.floor((((360 - (ang % 360)) % 360) + 360) % 360 / seg); if (s !== lastSeg) { lastSeg = s; S.play('hover', { gap: 15 }); flap.classList.remove('kick'); void flap.offsetWidth; flap.classList.add('kick'); }
        if (k < 1) raf = requestAnimationFrame(step); else won(); };
      raf = requestAnimationFrame(step); S.play('wheel');
    };
    // drag or flick the wheel itself
    let drag = null;
    wh.onpointerdown = e => { if (stage !== 'wheel') return; drag = { y: e.clientY, x: e.clientX, t: performance.now(), a: ang }; wh.setPointerCapture(e.pointerId); };
    wh.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; ang = drag.a + (dx - dy) * 0.4; wh.style.transform = `rotate(${ang}deg)`; };
    wh.onpointerup = e => { if (!drag) return; const dt = Math.max(16, performance.now() - drag.t), dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y), v = dist / dt; drag = null;
      spin(Math.max(0.6, Math.min(1.6, v * 1.2))); };
    spinFn = () => spin(1);
  };
  let spinFn = null;
  const won = () => {
    stage = 'deck'; const w = $('#wheel'); w.classList.remove('spinning'); w.classList.add('won'); S.play('synchro'); confetti($('#rollStage'));
    const m = $('#rollMsg'); m.innerHTML = `<b>${roll}</b><span>${esc(pick.name)}</span>`; m.classList.remove('slam'); void m.offsetWidth; m.classList.add('slam', 'big');
    say.textContent = `${pick.name}! Let's see your deck.`; go.disabled = false; go.innerHTML = 'See your deck<span class="shine"></span>'; later(() => rollPop(pick.name, `Rolled a ${roll} · ${cat[0]}`, pick.art), 1100);
  };
  const rollPop = (name, sub, art) => {   // the deck card: its picture, its name, and one big See deck
    if (done) return; const p = document.createElement('div'); p.className = 'rollpop';
    p.innerHTML = `<div class="rp-card"><div class="rp-art" style="background-image:url(${artSrc(art)})"></div><div class="rp-t"><span>${esc(sub)}</span><b>${esc(name)}</b><p>A 40-card ${f === 'goat' ? 'Goat' : 'Edison'} deck, built at random.</p></div>
      <button class="gb pri" id="rpGo">See deck<span class="shine"></span></button></div>`;
    $('#rollStage').appendChild(p); $('.rollrow') && ($('.rollrow').style.visibility = 'hidden'); S.play('nav');
    $('#rpGo').onclick = () => { S.play('shuffle'); finish(); }; };
  die.onclick = throwDie;
  go.onclick = () => { if (stage === 'die') throwDie(); else if (stage === 'wheel' && spinFn) spinFn(); else if (stage === 'deck') { S.play('shuffle'); finish(); } };
  $('#rSkip').onclick = finish;
}

// Updates (Zack, 2026-11-27: "banner with button if they have it open, quiet reload if it's a new open"; no silent reloads while playing).
// Opening the game (or the home-screen app) onto an old copy reloads it once, quietly, before anything starts. A game already open checks
// every 3 minutes and on coming back to the tab; a newer version shows a "New version ready" banner with Restart on the menu screens only
// (never in a duel, on results or in the Deck Builder). Nothing reloads unless the player taps Restart.
const MYV = +(new URL(import.meta.url).searchParams.get('v') || 0);
var UPD_SAFE = new Set(['title', 'mode', 'format', 'deck', 'stats', 'settings']);
var UPD_ON = !/localhost|127\.0\.0\.1/.test(location.hostname) || new URLSearchParams(location.search).has('updtest');
let UPD_NEW = 0, UPD_HIDE = 0;
const updReload = nv => { const u = new URL(location.href); u.searchParams.set('r', nv); location.replace(u.href); };
async function checkUpdate(first) {
  try {
    const t = await (await fetch('index.html?u=' + Date.now(), { cache: 'no-store' })).text();
    let nv = +((t.match(/game\.js\?v=(\d+)/) || [])[1] || 0); const fake = +(new URLSearchParams(location.search).get('updtest') || 0); if (fake) nv = Math.max(nv, fake);
    if (nv <= MYV) return;
    if (first === true && cur === 'title' && sessionStorage.getItem('lrplay:upd') !== String(nv)) { sessionStorage.setItem('lrplay:upd', String(nv)); updReload(nv); return; }
    UPD_NEW = nv; updBanner();
  } catch (e) { /* offline */ }
}
function updBanner() {
  let el = $('#updBar'); const on = UPD_NEW && UPD_NEW !== UPD_HIDE && UPD_SAFE.has(cur);
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div'); el.id = 'updBar'; el.className = 'updbar';
  el.innerHTML = `<b class="disp">New version ready</b><span>Restart to get the latest fixes.</span><button class="gb pri" data-r>Restart<span class="shine"></span></button><button class="updx" data-x aria-label="Not now">\u00d7</button>`;
  el.onclick = e => { if (e.target.closest('[data-r]')) { S.play('click'); updReload(UPD_NEW); } else if (e.target.closest('[data-x]')) { S.play('click'); UPD_HIDE = UPD_NEW; el.remove(); } };
  stage.append(el);
}
if (UPD_ON) { setTimeout(() => checkUpdate(true), 1500); setInterval(checkUpdate, 180000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); }); }

// version and release notes in the home screen's corner (Zack, 2026-11-26: "change our version logic to a decimal - so this one being 1.67";
// "a 'latest release notes' page thats clickable in the bottom right next to the version"). ?v= stays a whole number (the cache key
// and the update check). Players see the newest entry in js/notes.js (Zack, 2026-11-26: small changes can "land in the whats new popup"
// of the current version, so the cache number can move on while the version stays, e.g. ?v=380 still shows v1.68).
// a What's new line is text, or { t, shot: '<version>/<name>', has: 'web'|'phone' } with an annotated picture in shots/ (Zack, 2026-12-03:
// "if they want to like expand it or something, they can do that"): a quiet See it key opens it inline, a tap goes full screen
const ntText = x => typeof x === 'string' ? x : x.t;
const shotSrc = x => { const want = MOBILE ? 'phone' : 'web', k = !x.has || x.has === want ? want : x.has; return `shots/${x.shot}-${k}.webp?v=${CACHE_V || 0}`; };
const noteLi = x => typeof x === 'string' || !x.shot ? `<li>${esc(ntText(x))}</li>`
  : `<li class="hasshot">${esc(x.t)} <button class="seeit" type="button" data-shot="${esc(shotSrc(x))}" aria-expanded="false"><svg><use href="#i-camera"/></svg>See it</button></li>`;
function shotToggle(btn) {
  const li = btn.closest('li'), open = li.querySelector('.shotin'); const list = btn.closest('.rnlist');
  list.querySelectorAll('.shotin').forEach(f => { f.remove(); }); list.querySelectorAll('.seeit').forEach(b => { b.setAttribute('aria-expanded', 'false'); b.lastChild.textContent = 'See it'; });
  if (open) return;
  const f = document.createElement('button'); f.type = 'button'; f.className = 'shotin'; f.title = 'Tap to see it full size';
  f.innerHTML = `<img src="${btn.dataset.shot}" alt="" loading="lazy"><span><svg><use href="#i-expand"/></svg>Full size</span>`;
  li.append(f); btn.setAttribute('aria-expanded', 'true'); btn.lastChild.textContent = 'Hide';
  f.onclick = e => { e.stopPropagation(); shotFull(btn.dataset.shot); };
  requestAnimationFrame(() => f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
}
function shotFull(src) {
  S.play('click'); const w = document.createElement('div'); w.className = 'shotfull'; w.innerHTML = `<img src="${src}" alt=""><button class="gb" type="button" data-x>Close<span class="shine"></span></button>`;
  w.onclick = () => w.remove(); stage.append(w);
}
function releaseNotes() {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg relnotes'; p.style.zIndex = 70;
  // two tabs (Zack, 2026-11-30: "a tab in the whats new window called bug fixes ... which cards were impacted and what the problem was,
  // with a simple fix line"): What's new keeps the short general lines; Bug fixes names the cards (js/bugfixes.js, written by bug-fixes)
  const newHTML = NOTES.map(n => `<section><div class="rnhead"><b>${verLabel(n.v)}</b><span>${esc(n.date)}</span>${n === NOTES[0] ? '<i>You have this</i>' : ''}</div><ul>${n.items.map(noteLi).join('')}</ul></section>`).join('');
  const fixHTML = BUGFIXES.map(n => `<section><div class="rnhead"><b>${verLabel(n.v)}</b><span>${esc(n.date)}</span></div><ul class="bflist">${n.items.map(x => `<li><b class="bfc">${(x.cards || []).map(esc).join(' + ')}</b><span class="bfb">${esc(x.bug)}</span><span class="bff"><i>Fixed:</i> ${esc(x.fix)}</span></li>`).join('')}</ul></section>`).join('');
  p.innerHTML = `<h3 class="disp">What's new</h3><div class="rntabs" role="tablist"><button class="on" data-rt="new" role="tab">What's new</button><button data-rt="fix" role="tab">Bug fixes</button></div><div class="rnlist">${newHTML}</div><div class="btns"><button class="gb pri" data-y>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const f = stage.querySelector('.shotfull'); if (f) return f.remove(); done(); } };
  const done = () => { v.remove(); p.remove(); stage.querySelectorAll('.shotfull').forEach(f => f.remove()); document.removeEventListener('keydown', key, true); };
  document.addEventListener('keydown', key, true); v.onclick = done; phoneSheet(p, done);
  p.onclick = e => { if (e.target.closest('[data-y]')) return done(); const sh = e.target.closest('.seeit'); if (sh) { S.play('click'); return shotToggle(sh); } const t = e.target.closest('[data-rt]'); if (!t || t.classList.contains('on')) return;
    S.play('click'); p.querySelectorAll('[data-rt]').forEach(b => b.classList.toggle('on', b === t)); const l = p.querySelector('.rnlist'); l.innerHTML = t.dataset.rt === 'fix' ? fixHTML : newHTML; l.scrollTop = 0; };
}
$('#verNum').textContent = verLabel(NOTES[0].v); $('#verNotes').onclick = releaseNotes;
/* Welcome screen on every launch (visual-design's room, Zack 2026-12-06: "We should get these built"). Left out when the address carries
   anything but tracking tags or the update reload's ?r= (a replay, a report, a test option like ?mute) or the page is reloading into a turn; ?welcome forces it. */
{ const q = location.search.replace(/^\?/, '').split('&').filter(x => x && !/^(utm_|fbclid|gclid|r=|r$)/.test(x)).map(x => x.split('=')[0]);
  let turn = null; try { turn = sessionStorage.getItem('lrplay:turn'); } catch (e) {}
  if (q.includes('welcome') || (!q.length && !turn && !navigator.webdriver)) welcome({ mobile: MOBILE, touch: TOUCH, reduced: REDUCED, ver: verLabel(NOTES[0].v).toUpperCase(), S, room: new URLSearchParams(location.search).get('welcome') }); }
// the footer's panels (option B, Zack, 2026-11-30): the full legal text, and how to report a problem. The report form sends a duel,
// so from the home screen this explains where it is and offers Instagram for anything else.
function infoPanel(title, html, btns) {
  S.play('click'); const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg cfdlg'; p.style.zIndex = 70;
  p.innerHTML = `<h3 class="disp">${esc(title)}</h3><div class="cfbody">${html}</div><div class="btns">${btns || ''}<button class="gb pri" data-y>Close<span class="shine"></span></button></div>`;
  stage.append(v, p); const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
  const done = () => { v.remove(); p.remove(); document.removeEventListener('keydown', key, true); };
  document.addEventListener('keydown', key, true); v.onclick = done; phoneSheet(p, done); p.onclick = e => { if (e.target.closest('[data-y]')) done(); };
}
$('#cfLegal').onclick = () => infoPanel('Legal', '<p>Yu-Gi-Oh! is a trademark of Shueisha and Konami. Card names, text and art are the property of Konami Digital Entertainment, used here for a free, non-commercial fan learning project. Learn Retro is not affiliated with Konami or 4K Media.</p><p>Your decks, stats and settings are saved in this browser; clearing site data deletes them.</p><p>Card rules run on YGOPro: the rules core by edo9300 and the card scripts by Project Ignis (EDOPro), both AGPL-3.0, in the browser through ocgcore-wasm by n1xx1 (MIT). Learn Retro Play is open source under the same AGPL-3.0 license; the full source code is on GitHub.</p><p>Board, rank and badge icons by Lorc and Delapouite, game-icons.net, CC BY 3.0. Button icons from Lucide, ISC license.</p><p><a href="https://learnretro.com/privacy/" target="_blank" rel="noopener">Privacy</a> · <a href="https://github.com/brawlzerygo/learn-retro-play-code" target="_blank" rel="noopener">Source code</a></p>');
$('#cfIdea').onclick = () => { S.play('click'); ideaForm(); };
$('#cfReport').onclick = () => reportForm({ kind: 'general', v: +(new URL(import.meta.url).searchParams.get('v')) || 0, screen: PHONE ? 'phone home' : 'home' }, true);

// menu background mock-ups (?menubg=rewind|vault|shadow|arena|circuit|holo; js/menubg.js): painted once, after the fonts load, into a
// still picture that replaces the Card Shop backdrop behind every menu screen
if (new URLSearchParams(location.search).has('menuart')) stage.classList.add('menuart');   // the ink-and-wash menu scenes, on hold (css/game.css)
{ const mi = new URLSearchParams(location.search).get('menuimg');   // a finished picture instead (mockups/style-samples/), path under play/
  if (mi && /^[\w\/.-]+\.(png|jpe?g|webp)$/.test(mi)) { const w = $('#wipNote'); if (w) w.remove(); const st = document.createElement('style'); st.textContent = `#stage .menubg{background:url(${mi}) center/cover!important;filter:none!important;transform:none!important}#stage .rays{display:none}`; document.head.append(st); } }
{ const mb = new URLSearchParams(location.search).get('menubg');
  if (mb) { const w = $('#wipNote'); if (w) w.remove(); }
  if (mb) document.fonts.ready.then(() => { const c = paintMenuBg(mb, MOBILE ? SW * 2 : 1920, MOBILE ? SH * 2 : 1080); if (!c) return;
    c.toBlob(b => { const st = document.createElement('style'); st.textContent = `#stage .menubg{background:url(${URL.createObjectURL(b)}) center/cover!important;filter:none!important;transform:none!important}${mb === 'rewind' ? '' : '#stage .rays{display:none}'}`; document.head.append(st); }, 'image/jpeg', 0.9); }); }

// work-in-progress note on the title screen; hidden for good once closed
{ const w = $('#wipNote'); if (w && localStorage.getItem('lrplay:wip') !== '1') { w.hidden = false; $('#wipX').onclick = () => { w.hidden = true; localStorage.setItem('lrplay:wip', '1'); }; }
  // computers: the note sits in the home screen's top bar, between the logo and the header keys, with its own Report a problem link
  // (Zack, 2026-12-02: "move the work in progress banner to the top bar on web and make sure its on brand with our new ui")
  if (w && !MOBILE) { $('#s-title').appendChild(w); w.classList.add('wiptop'); const sp = w.querySelector('span'); sp.innerHTML = 'Still being built. Found a bug? <a href="#" id="wipRep">Report a problem</a>'; $('#wipRep').onclick = e => { e.preventDefault(); const r = $('#cfReport'); if (r) r.click(); }; } }

/* The old one-time "Discord is live" pop-up was retired in 1.90 hotfix v727 (Zack, 2026-12-05: "Yes push that right now"): the version
   pop-up carries its own Discord row, and the old one kept showing to browsers that skipped that version's pop-up. */

/* Welcome pop-up (Zack, 2026-12-03: "right after they sign up ... welcome to Learn Retro ... almost like a note from the founder ... link the
   Discord"): once, on the home screen, right after a new profile is made (account.js sets lrplay:welcome). It invites them to the Discord,
   so the Discord pop-up is marked seen too. ?welcome shows it for testing. */
(() => {
  const K = 'lrplay:welcome';
  try { if (new URLSearchParams(location.search).has('welcome')) localStorage.setItem(K, '1'); } catch (e) { return; }
  const pending = () => { try { return localStorage.getItem(K) === '1'; } catch (e) { return false; } };
  const tryShow = () => {
    if (!pending()) return setTimeout(tryShow, 3000);   // set later, when a profile is made in this visit
    if (cur !== 'title' || D || document.querySelector('.cfdlg, .dlg.acct')) return setTimeout(tryShow, 1200);
    try { localStorage.removeItem(K); localStorage.setItem('lrplay:discord', '1'); } catch (e) {}
    infoPanel('Welcome to Learn Retro!', `<p class="dcp">Thanks for making a profile. I built Learn Retro so anyone can learn and play the classic Yu-Gi-Oh! formats, for free.</p>
      <p class="dcp">Join the Learn Retro community on Discord to:</p><ul class="wllist"><li>talk Goat and Edison</li><li>share your decks</li><li>report bugs</li><li>tell us what to build next</li></ul>
      <p class="wlsign">Zack<small>Founder of Learn Retro</small><span class="wlig"><a href="https://www.instagram.com/brawlzer.ygo/" target="_blank" rel="noopener"><svg><use href="#i-ig"/></svg>brawlzer.ygo</a><a href="https://www.instagram.com/learnretroygo/" target="_blank" rel="noopener"><svg><use href="#i-ig"/></svg>learnretroygo</a></span></p>`,
      '<a class="gb dcgo" href="https://discord.gg/tftPbNRSFX" target="_blank" rel="noopener" data-y><svg><use href="#i-dc"/></svg>Join the Discord<span class="shine"></span></a>');
    const d = [...document.querySelectorAll('.cfdlg')].pop(); if (d) { d.classList.add('dcdlg', 'wldlg');
      // Join the Discord is the orange key, Close the plain one (Zack, 2026-12-03: "that'll encourage people to actually click join")
      const j = d.querySelector('a.dcgo'), c = d.querySelector('button.pri[data-y]'); if (j) j.classList.add('pri'); if (c) c.classList.remove('pri'); }
  };
  readyP.then(() => setTimeout(tryShow, 1200));
})();

/* What's new pop-up (Zack, 2026-12-01: "replace the engine v2 popup with a new popup of the new version... couple quick bullet points about
   reported bugs and feature requests, see whats new"): once per version per browser, on the home screen after the game loads. The bullets
   are the version's `pop` lines in js/notes.js (else its first three lines). A browser that has never played gets no pop-up, only the note
   of the version it saw. ?annreset shows it again for testing. Replaces the one-time Engine v2 pop-up. */
(() => {
  const K = 'lrplay:seenv', N = NOTES[0]; if (!N) return;
  // popRev re-shows a version's pop-up once to everyone after its lines change (Zack, 2026-12-01: "pop it up for everyone again").
  // ID sits outside the try below: inside it, the save after the pop-up couldn't see it, so it never saved and the pop-up came back on
  // every visit (Zack, 2026-12-01)
  const ID = N.v + (N.popRev ? 'r' + N.popRev : '');
  try { if (new URLSearchParams(location.search).has('annreset')) localStorage.removeItem(K);
    const was = localStorage.getItem(K) || '';
    if (was === ID || parseFloat(was) > N.v) return;
    const played = localStorage.getItem('lrplay:matches') || localStorage.getItem('lrplay:sel') || localStorage.getItem('lrplay:ann');
    if (!played && !new URLSearchParams(location.search).has('annreset')) { localStorage.setItem(K, ID); return; } } catch (e) { return; }
  // Discord first, then this one (Zack, 2026-12-03: "the first thing they see is join the Discord, and the second one is the version update"):
  // wait on the home screen until the Discord pop-up has been seen and no pop-up is open
  // since 1.90 the version pop-up carries the Discord row itself (layout A, Zack 2026-12-05: "always keep that discord banner in update popups"),
  // so it no longer waits on the Discord pop-up, and showing it marks that one seen
  const tryShow = () => {
    if (cur !== 'title' || D || document.querySelector('.cfdlg')) return setTimeout(tryShow, 1000);
    try { localStorage.setItem(K, ID); localStorage.setItem('lrplay:discord', '1'); } catch (e) {}
    const lines = (N.pop || N.items.slice(0, 3).map(ntText));
    const li = l => Array.isArray(l) ? `<b>${esc(l[0])}</b> ${esc(l[1])}` : esc(l);
    const dcRow = `<a class="anndc" href="https://discord.gg/tftPbNRSFX" target="_blank" rel="noopener"><span class="anndci"><svg><use href="#i-dc"/></svg></span><span class="anndct"><b>Join our Discord</b>Talk decks, report bugs, get news first.</span><span class="gb sm anndcb">Join<span class="shine"></span></span></a>`;
    // a version can carry its own title, lead line and a Create a profile key (1.89, Zack, 2026-12-03: "title it profiles are here ... the top
    // button, just create a profile"); a player already signed in gets See what's new instead
    const cta = N.popCta === 'profile' && ACCTG.signUp && !ACCTG.signedIn();
    infoPanel(N.popTitle || `Version ${verLabel(N.v).slice(1)} is live!`, `${N.popLead ? `<p class="dcp">${esc(N.popLead)}</p>` : ''}<ul class="annlist">${lines.map(l => `<li>${li(l)}</li>`).join('')}</ul>${dcRow}<p class="annfoot">${N.popFoot ? esc(N.popFoot) : 'Thanks for every report and request. They shape each update.'}</p>`,
      cta ? `<button class="gb" data-annup>${ACCTG.userIc || ''}Create a profile<span class="shine"></span></button><button class="gb" data-annwn><svg><use href="#i-list"/></svg>${MOBILE ? 'What\'s new' : 'See what\'s new'}<span class="shine"></span></button>`
        : `<button class="gb" data-annwn><svg><use href="#i-list"/></svg>${MOBILE ? 'What\'s new' : 'See what\'s new'}<span class="shine"></span></button>`);
    { const d = [...document.querySelectorAll('.cfdlg')].pop(); if (d) { d.classList.add('dcdlg', 'anndlg');
      // a small line above the big title (Zack, 2026-12-06: "header above big text should start say 'version 1.91 is here!'")
      const h = d.querySelector('h3'); if (h) h.insertAdjacentHTML('beforebegin', `<div class="annkick">Version ${verLabel(N.v).slice(1)} is here!</div>`); } }
    const close = () => { const y = document.querySelector('.cfdlg [data-y]'); if (y) y.click(); };
    const b = document.querySelector('[data-annwn]'); if (b) b.addEventListener('click', () => { close(); setTimeout(releaseNotes, 200); });
    const u = document.querySelector('[data-annup]'); if (u) { const d = u.closest('.cfdlg'); d.classList.add('annup', 'dcdlg'); u.classList.add('pri'); const c = d.querySelector('button.pri[data-y]'); if (c) c.classList.remove('pri');
      u.addEventListener('click', () => { close(); setTimeout(() => ACCTG.signUp(), 200); }); }
  };
  readyP.then(() => setTimeout(tryShow, 900));
})();

/* Profiles (js/account.js): sign in, the profile page and the account's saved copy of decks, settings and duels */
const ACCTG = { H192, pfp: { style: pfpStyle, monsters: pfpMonsters, crop: id => TILE_ART.has(+id) ? 1 : 0 }, esc, ask, toast, phoneSheet, show, S, MOBILE, PHONE, stage, MATCHES, levelName, cur: () => cur, watchReplay: id => watchReplay(id, 'profile'),
  ideaForm, reportForm: () => reportForm({ kind: 'general', v: +(new URL(import.meta.url).searchParams.get('v')) || 0, screen: PHONE ? 'phone home' : 'home' }, true) };
initAccount(ACCTG); if (RANKS_ON) initRanks(ACCTG); else stage.classList.add('noranks');

/* My reports pop-up (Zack, 2026-12-04; game-design's spec): when one of the player's reports or ideas has a new answer, the home screen
   shows it once, after the Discord and version pop-ups. It leads with one answer (fixed ones first) and counts the rest; Close and
   See my reports both mark them read. */
(() => {
  const verDue = () => { try { const N = NOTES[0]; if (!N) return false; const id = N.v + (N.popRev ? 'r' + N.popRev : ''), was = localStorage.getItem('lrplay:seenv') || '';
    return was !== id && !(parseFloat(was) > N.v); } catch (e) { return false; } };
  const dcSeen = () => { try { return !!localStorage.getItem('lrplay:discord'); } catch (e) { return true; } };
  let shown = new Set(), waits = 0;
  const tryShow = () => {
    const R = ACCTG.reports; if (!R) return ++waits < 6 ? setTimeout(tryShow, 3000) : null;   // off on the live game until 1.90
    const list = R.pending().filter(r => !shown.has(r.id)); if (!list.length) return setTimeout(tryShow, 5000);
    if (cur !== 'title' || D || document.querySelector('.cfdlg, .dlg.acct, #reportDlg') || verDue() || !dcSeen()) return setTimeout(tryShow, 1500);
    const r = list[0], more = list.length - 1, fixed = r.answer === 'fixed', idea = r.kind === 'idea';
    const head = fixed ? 'Your report was fixed' : idea ? 'We answered your idea' : 'We answered your report';
    const title = r.card || (idea ? 'Your idea' : 'Your report');
    infoPanel(head, `<div class="mrpop"><div class="mrph"><span class="mrpi${fixed ? ' fix' : ''}"><svg viewBox="0 0 24 24">${fixed ? '<path d="M20 6 9 17l-5-5"/>' : '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'}</svg></span>${R.chip(r)}</div>
      <h4>${esc(title)}</h4><p class="dcp">${r.note ? esc(r.note) : `Thanks for ${esc(r.id)}. Open My reports to see our answer.`}</p>
      ${more ? `<div class="mrmore">${R.chip(list[1])}<span>And ${more} more answer${more === 1 ? '' : 's'}${list[1].card ? ': ' + esc(list[1].card) : ''}</span></div>` : ''}</div>`,
      '<button class="gb" data-mrsee><svg><use href="#i-list"/></svg>See my reports<span class="shine"></span></button>');
    const d = [...document.querySelectorAll('.cfdlg')].pop(); if (d) { d.classList.add('dcdlg', 'mrdlg');
      const see = d.querySelector('[data-mrsee]'), c = d.querySelector('button.pri[data-y]'); if (see) see.classList.add('pri'); if (c) c.classList.remove('pri');
      if (see) see.addEventListener('click', () => { const y = d.querySelector('[data-y]'); if (y) y.click(); setTimeout(() => R.open(), 200); }); }
    for (const x of list) shown.add(x.id);
    R.read(list.map(x => x.id));
    setTimeout(tryShow, 5000);
  };
  readyP.then(() => setTimeout(tryShow, 2500));
})();
// past duels saved with Learn Retro: fetched once the home screen is up, then Stats shows Watch on them
readyP.then(() => setTimeout(() => rpRemote().then(() => { if (cur === 'stats') renderStats(); }), 2500));

/* web: Settings shows the same footer as Home (Zack, 2026-12-03); one footer, moved to whichever of the two screens is open */
/* phones: three tabs, Home, Decks, Profile; Settings sits inside Profile, reached from the gear (Zack, 2026-12-03, option B) */
if (MOBILE) BACK.settings = 'profile';
addEventListener('lr:show', e => { if (MOBILE) { if (e.detail === 'settings' || e.detail === 'stats') $$('#mTabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === 'profile')); return; } const f = $('#cFoot'), to = e.detail === 'settings' ? $('#s-settings') : e.detail === 'title' ? $('#s-title') : null; if (f && to && f.parentElement !== to) to.appendChild(f); });

/* ---------- PRACTICE MODE (1.90; Zack picked option B, 2026-12-05; spec play/mockups/practice-dec5/SPEC.md, engine side ENGINE.md) ----------
   Practice has its own home: New setup, Test hands, My setups (saved in this browser) and Ready-made boards (coming soon). The setup editor is
   a live board preview beside one list of areas (Life Points, Hand, Monster Zones, Spell & Trap Zones, Field Spell, Graveyard, Banished) with
   a You / Computer switch; every area has Random and +. Play opens the Start sheet (computer level, what Restart deals), the engine checks the
   setup (E.checkSetup), and the duel starts from that position (cfg.board + cfg.start, every placed card taken out of its Deck). A practice
   duel never counts: no stats, XP, Ranks, saved duel or resume; hints are off (Restart takes the Hint spot), Undo is always on.
   Control both sides is in the spec but not built yet (the client answers seat 0 only); the Start sheet shows it as coming soon. */
const PRK = 'lrplay:practice', PRDK = 'lrplay:prdraft';
const prList = () => { try { const a = JSON.parse(localStorage.getItem(PRK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const prPut = a => { try { localStorage.setItem(PRK, JSON.stringify(a.slice(0, 40))); return true; } catch (e) { toast('Could not save: this browser is out of space.'); return false; } };
const prSide = () => ({ lp: 8000, hand: [], m: [null, null, null, null, null], st: [null, null, null, null, null], fz: null, gy: [], ban: [] });
const prBlank = f => ({ id: null, name: '', fmt: f || (SEL && SEL.fmt) || 'edison', you: null, cpu: null, sides: [prSide(), prSide()], first: 0, phase: 'main1', turn: 1, level: (SEL && SEL.level) || 'intermediate', deal: 'same' });
let PR = null, prView = 'home', prTab = 0;
function prDraftSave() { try { if (PR) localStorage.setItem(PRDK, JSON.stringify(PR)); } catch (e) { /* no room: the draft just isn't kept */ } }
function prDraftLoad() { try { const d = JSON.parse(localStorage.getItem(PRDK) || 'null'); return d && d.sides ? d : null; } catch (e) { return null; } }
const prDeck = (P, s) => { const k = s ? P.cpu : P.you; return k ? deckByKey(P.fmt, k) : null; };
const prR = (P, id) => rec(P.fmt, id) || {};
const prMon = r => !['spell', 'trap'].includes(r.k), prXtra = r => ['fusion', 'synchro', 'xyz'].includes(r.k), prFld = r => r.k === 'spell' && r.sub === 'Field';
const prPlaced = S => [...S.hand, ...S.gy, ...S.ban, ...S.m.filter(Boolean).map(c => c.id), ...S.st.filter(Boolean).map(c => c.id), ...(S.fz ? [S.fz.id] : [])].map(Number);
const prEmpty = P => !P || P.sides.every(S => !prPlaced(S).length && S.lp === 8000);
// what's still in a side's Deck (and Extra Deck) after the cards already placed
function prLeft(P, s, extra) { const d = prDeck(P, s); if (!d) return []; const pile = (extra ? d.extra : d.main).map(Number); for (const id of prPlaced(P.sides[s])) { const i = pile.indexOf(id); if (i >= 0) pile.splice(i, 1); } return pile; }
const prShuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// the engine's board: cards by name, field cards with their position
function prBoard(P) { const N = id => prR(P, id).n;
  return P.sides.map(S => ({ lp: S.lp, hand: S.hand.map(N), gy: S.gy.map(N), ban: S.ban.map(N),
    m: S.m.map(c => c ? { n: N(c.id), pos: c.pos } : null), st: S.st.map(c => c ? { n: N(c.id), pos: c.pos === 'up' ? 'atk' : 'set' } : null), fz: S.fz ? { n: N(S.fz.id), pos: 'atk' } : null })); }
const prStart = P => ({ phase: P.phase, turn: Math.max(1, P.turn | 0), fromDeck: true });
const prView0 = P => ({ turn: P.turn, phase: P.phase, p: P.sides.map(S => ({ lp: S.lp, hand: S.hand, gy: S.gy, m: S.m, st: S.st.map(c => c ? { id: c.id, pos: c.pos === 'up' ? 'atk' : 'set' } : null) })) });
const prLine = P => `Turn ${P.turn} · ${PH[P.phase] || P.phase} · ${P.first === 0 ? 'you go first' : 'the computer goes first'}`;
const prTitle = P => { const a = prDeck(P, 0), b = prDeck(P, 1); return P.name || (a && b ? `${a.name} vs ${b.name}` : 'New setup'); };

/* ---- Practice home ---- */
function renderPractice() {
  prPvOff();
  const el = $('#prBody'); if (!el) return; $('#prFmtM')?.remove(); prView = 'home'; $('#s-practice').classList.remove('pedit'); $('#prCrumb').textContent = 'Practice';
  const list = prList(), dr = prDraftLoad(), hasDraft = dr && !prEmpty(dr);
  const tile = x => `<div class="prsv" data-id="${esc(x.id)}">${miniBoard(prView0(x))}<div class="prsvt"><b>${esc(prTitle(x))}</b><small>${esc(prLine(x))}</small><small class="prlp">LP ${x.sides[0].lp} / ${x.sides[1].lp} · ${x.fmt === 'goat' ? 'Goat' : 'Edison'}</small></div>
    <div class="prsvb"><button class="gb" data-a="edit">Edit<span class="shine"></span></button><button class="gb pri" data-a="play"><svg><use href="#i-play"/></svg>Play<span class="shine"></span></button><button class="gb prdel" data-a="del" aria-label="Delete this setup"><svg><use href="#i-trash"/></svg><span class="shine"></span></button></div></div>`;
  el.innerHTML = `<div class="prhome">
    <div class="prcol">
      <!-- Test hands first and orange like New setup (a player's ask on Discord, 2026-12-07); .prtest keeps its own art and strip -->
      <div class="prbig prtest">${tileBg(55144522)}<div class="in"><b>Test hands</b><p>No setup: your deck against any deck, a random opening hand. New hand or the same hand any time.</p>
        <button class="gb pri wide" data-a="test"><svg><use href="#i-hand"/></svg>Test hands<span class="shine"></span></button></div></div>
      <div class="prbig">${tileBg(73580471)}<div class="in"><b>New setup</b><p>A blank board. Pick both decks, place cards on each side by hand or at random, then duel the computer from there.</p>
        <button class="gb pri wide" data-a="new"><svg><use href="#i-plus"/></svg>New setup<span class="shine"></span></button>${hasDraft ? `<button class="gb wide" data-a="draft">Continue your last setup<span class="shine"></span></button>` : ''}</div></div>
    </div>
    <div class="prcol wide">
      <div class="prhd"><span class="cap">My setups</span><small>${list.length ? `${list.length} saved in this browser` : 'none yet'}</small><span class="prnc">Practice never counts toward stats${RANKS_ON ? ' or XP' : ''}</span></div>
      <div class="prsvl">${list.length ? list.map(tile).join('') : '<p class="mute prnone">Save a setup from the editor and it shows here, ready to play again.</p>'}</div>
      <div class="prhd"><span class="cap">Ready-made boards</span><span class="prsoon">Coming soon</span></div>
      <div class="prrm">${[['Opening hands', 44095762], ['Mid-game', 40737112], ['Endgames', 44508094], ['Comebacks', 19613556]].map(([t, id]) => `<div class="prrmt">${tileBg(id)}<span>${t}</span></div>`).join('')}</div>
    </div></div>`;
  el.onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; S.play('click');
    if (a === 'new') { if (hasDraft && !(await ask('Start a new setup? Your unsaved setup will be cleared.', 'New setup'))) return; PR = prBlank(); prTab = 0; prDraftSave(); return prEdit(); }
    if (a === 'draft') { PR = dr; prTab = 0; return prEdit(); }
    if (a === 'test') return testHandsPick();
    const id = b.closest('[data-id]') && b.closest('[data-id]').dataset.id, x = list.find(y => y.id === id); if (!x) return;
    if (a === 'edit') { PR = JSON.parse(JSON.stringify(x)); prTab = 0; prDraftSave(); return prEdit(); }
    if (a === 'play') { PR = JSON.parse(JSON.stringify(x)); prDraftSave(); return prStartSheet(); }
    if (a === 'del') { if (!(await ask(`Delete "${prTitle(x)}"?`, 'Delete'))) return; prPut(list.filter(y => y.id !== id)); renderPractice(); }
  };
}

/* ---- the setup editor ---- */
function prEdit() {
  if (cur !== 'practice') show('practice'); prView = 'edit'; $('#s-practice').classList.add('pedit'); $('#prCrumb').textContent = 'Set up the board';
  const P = PR, Sd = P.sides[prTab], f = P.fmt, decks = allDecks(f).filter(d => !d.locked);
  const dkBtn = (k, side) => dkPickBtn(f, k, side);
  const art = (id, cls = '', extra = '') => `<button class="prc ${cls}" ${extra} style="background-image:url(${artUrl(id)})"></button>`;
  const plus = (area, i = '') => `<button class="prp" data-add="${area}" data-i="${i}" aria-label="Add a card"><svg><use href="#i-plus"/></svg></button>`;
  const pile = (area, arr) => `${arr.map((id, i) => art(id, '', `data-rm="${area}" data-i="${i}" title="${esc(prR(P, id).n || '')}: tap to remove"`)).join('')}${plus(area)}`;
  const zones = (area, arr) => arr.map((c, i) => c ? `<span class="prz">${art(c.id, c.pos === 'set' ? 'set' : c.pos === 'def' ? 'def' : '', `data-cyc="${area}" data-i="${i}" title="Tap to change position"`)}<em>${area === 'm' ? { atk: 'Attack', def: 'Defense', set: 'Set' }[c.pos] : c.pos === 'set' ? 'Set' : 'Face-up'}</em><button class="prx" data-rmz="${area}" data-i="${i}" aria-label="Remove"><svg><use href="#i-x"/></svg></button></span>` : '').join('') + (arr.some(c => !c) ? plus(area) : '');
  const row = (t, n, body, area, extra = '') => `<div class="prar"><div class="prah"><b>${t}</b><small>${n}</small>${extra}${area ? `<button class="prrnd" data-rnd="${area}"><svg><use href="#i-redo"/></svg>Random</button>` : ''}</div><div class="prcards">${body}</div></div>`;
  const mc = Sd.m.filter(Boolean).length, sc = Sd.st.filter(Boolean).length;
  const segb = (k, v, t) => `<button class="${P[k] === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${t}</button>`;
  const scr0 = [$('#prBody'), $('#prBody .prlist')].map(e => e ? e.scrollTop : 0);   // a change keeps the list where it was (Zack, 2026-12-05: no jump to the top)
  $('#prBody').innerHTML = `<div class="predit">
    <div class="prleft">
      <div class="prdecks"><div class="seg prfmt">${['edison', 'goat'].map(x => `<button class="${f === x ? 'on' : ''}" data-fmt="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div>
        <label><span>Your deck</span>${MOBILE ? `<div class="prselw">${dkBtn(P.you, 'you')}<button class="preye" data-t="eye" aria-label="See the board" title="See the board"><svg><use href="#i-eye"/></svg></button></div>` : dkBtn(P.you, 'you')}</label><label><span>Computer's deck</span>${dkBtn(P.cpu, 'cpu')}</label></div>
      ${MOBILE ? '' : '<div class="prprev" id="prPrev"></div>'}
      <div class="prtools"><button class="gb" data-t="swap"><svg><use href="#i-turn"/></svg>Swap sides<span class="shine"></span></button><button class="gb" data-t="clear"><svg><use href="#i-trash"/></svg>Clear board<span class="shine"></span></button><button class="gb" data-t="save"><svg><use href="#i-save"/></svg>Save setup<span class="shine"></span></button></div>
      <p class="prnote"><span class="prnc">Not counted</span>Practice duels never count toward ${RANKS_ON ? 'stats, XP or Ranks' : 'your stats'}. Hints are off.</p>
    </div>
    <div class="prright">
      ${PRLIVE ? `<div class="prlive"><span><b>Duel in progress</b><small>Turn ${PRLIVE.data.turn || 1} · ${esc(PRLIVE.you.name)} vs ${esc(PRLIVE.cpu.name)}</small></span><button class="gb pri" data-t="resume"><svg><use href="#i-play"/></svg>Resume duel<span class="shine"></span></button></div>` : ''}
      <div class="seg prside">${[0, 1].map(s => { const d = prDeck(P, s); return `<button class="${prTab === s ? 'on' : ''} ${s ? 'op' : ''}" data-side="${s}">${s ? 'Computer' : 'You'}${d ? ` · ${esc(d.name)}` : ''}</button>`; }).join('')}</div>
      <div class="prlist">
        <div class="prar prlp"><div class="prah"><b>Life Points</b></div><div class="prstep"><button data-lp="-500" aria-label="Lower">−</button><input id="prLP" inputmode="numeric" value="${Sd.lp}"><button data-lp="500" aria-label="Raise">+</button></div></div>
        ${row('Hand', `${Sd.hand.length} card${Sd.hand.length === 1 ? '' : 's'}`, prTab === 1 && !P.showCpu ? pile('hand', Sd.hand).replace(/class="prc /g, 'class="prc prback ').replace(/title="[^"]*"/g, 'title="Hidden card: tap to remove"') : pile('hand', Sd.hand), 'hand', prTab === 1 ? `<label class="prshow"><button class="sw" role="switch" aria-checked="${!!P.showCpu}" data-t="showcpu"><i></i></button><span>Show hand</span></label>` : '')}
        ${row('Monster Zones', `${mc} of 5`, zones('m', Sd.m), 'm')}
        ${row('Spell & Trap Zones', `${sc} of 5`, zones('st', Sd.st), 'st')}
        ${row('Field Spell', Sd.fz ? '1' : 'empty', Sd.fz ? `<span class="prz">${art(Sd.fz.id)}<em>Face-up</em><button class="prx" data-rmz="fz" data-i="0" aria-label="Remove"><svg><use href="#i-x"/></svg></button></span>` : plus('fz'), 'fz')}
        ${row('Graveyard', `${Sd.gy.length} card${Sd.gy.length === 1 ? '' : 's'}`, pile('gy', Sd.gy), 'gy')}
        ${row('Banished', Sd.ban.length ? `${Sd.ban.length}` : 'none', pile('ban', Sd.ban), 'ban')}
      </div>
      <div class="prstart">
        <div><small class="cap">Goes first</small><div class="seg">${segb('first', 0, MOBILE ? 'You first' : 'You')}${segb('first', 1, 'Computer')}</div></div>
        <div><small class="cap">Starts in</small><div class="seg">${segb('phase', 'draw', 'Draw')}${segb('phase', 'main1', 'Main 1')}${segb('phase', 'battle', 'Battle')}</div></div>
        <div><small class="cap">Turn</small><div class="prstep sm"><button data-turn="-1" aria-label="Earlier turn">−</button><span>${P.turn}</span><button data-turn="1" aria-label="Later turn">+</button></div></div>
      </div>
      <button class="gb pri wide prnext" data-t="next"><svg><use href="#i-next"/></svg>Next: pick the duel<span class="key">Enter</span><span class="shine"></span></button>
    </div></div>`;
  { const bd = $('#prBody'), ls = $('#prBody .prlist'); if (bd) bd.scrollTop = scr0[0]; if (ls) ls.scrollTop = scr0[1]; }
  const body = $('#prBody'), redo = () => { prDraftSave(); prEdit(); };
  // phones: the format key sits on the Back row, outside the scrolling setup (iOS Safari hides a fixed key inside a scroller)
  $('#prFmtM')?.remove(); if (MOBILE) { const fm = body.querySelector('.prfmt'); if (fm) { fm.id = 'prFmtM'; $('#s-practice').appendChild(fm); fm.onclick = e => body.onclick(e); } }
  $('#prLP').onchange = e => { const v = parseInt(e.target.value, 10); Sd.lp = isNaN(v) ? Sd.lp : Math.max(0, Math.min(99999, v)); redo(); };
  body.onclick = async e => {
    const t = e.target.closest('button, [data-zone]'); if (!t || t.tagName === 'SELECT') return; const d = t.dataset;
    if (d.fmt && d.fmt !== f) { if (!prEmpty(P) && !(await ask('Switch format? The board and both decks are cleared.', 'Switch'))) return; PR = prBlank(d.fmt); S.play('click'); prDraftSave(); return prEdit(); }
    if (d.pk) { S.play('click'); return dkprOpen(f, P.you, P.cpu, d.pk, r => { if (PR !== P) return; P.you = r.you; P.cpu = r.cpu; P.level = r.level; prDraftSave(); prEdit(); }, () => prEdit()); }
    if (d.side != null) { prTab = +d.side; S.play('click'); return prEdit(); }
    if (d.lp) { Sd.lp = Math.max(0, Sd.lp + +d.lp); S.play('click'); return redo(); }
    if (d.turn) { P.turn = Math.max(1, Math.min(99, P.turn + +d.turn)); S.play('click'); return redo(); }
    if (d.set) { P[d.set] = d.set === 'first' ? +d.v : d.v; S.play('click'); return redo(); }
    if (d.zone) { const [s, area, i] = d.zone.split(':'); prTab = +s; const SS = P.sides[prTab], c = area === 'fz' ? SS.fz : area === 'hand' || area === 'gy' || area === 'ban' ? null : SS[area][+i];
      if (c) { prCycle(SS, area, +i); S.play('click'); return redo(); } return prPick(area, area === 'm' || area === 'st' ? +i : null); }
    if (d.add != null && !d.rnd) { if (!prDeck(P, prTab)) { S.play('error'); return toast(`Pick ${prTab ? "the computer's" : 'your'} deck first.`); } return prPick(d.add, d.i === '' ? null : +d.i); }
    if (d.rm) { Sd[d.rm].splice(+d.i, 1); S.play('click'); return redo(); }
    if (d.rmz) { if (d.rmz === 'fz') Sd.fz = null; else Sd[d.rmz][+d.i] = null; S.play('click'); return redo(); }
    if (d.cyc) { prCycle(Sd, d.cyc, +d.i); S.play('click'); return redo(); }
    if (d.rnd) { if (!prDeck(P, prTab)) { S.play('error'); return toast(`Pick ${prTab ? "the computer's" : 'your'} deck first.`); } prRandom(P, prTab, d.rnd); S.play('shuffle'); return redo(); }
    if (d.t === 'swap') { P.sides.reverse(); [P.you, P.cpu] = [P.cpu, P.you]; P.first = 1 - P.first; S.play('click'); return redo(); }
    if (d.t === 'clear') { if (!prEmpty(P) && !(await ask('Clear every card from both sides?', 'Clear'))) return; P.sides = [prSide(), prSide()]; S.play('destroy'); return redo(); }
    if (d.t === 'save') return prSaveSetup(P);
    if (d.t === 'next') return prStartSheet();
    if (d.t === 'eye') return prPvPhone(P);
    if (d.t === 'resume') return prResumeLive();
    if (d.t === 'showcpu') { P.showCpu = !P.showCpu; S.play('click'); return redo(); }
  };
  if (!MOBILE) prPvStage(P);
}
// tapping a field card changes its position: Attack, Defense, Set for monsters; Set and face-up for Spells and Traps (face-up only for Continuous cards)
function prCycle(S, area, i) { const c = area === 'fz' ? null : S[area][i]; if (!c) return;
  if (area === 'm') c.pos = { atk: 'def', def: 'set', set: 'atk' }[c.pos] || 'atk';
  else if (area === 'st') { const r = prR(PR, c.id); if (r.sub === 'Continuous' || r.sub === 'Equip') c.pos = c.pos === 'set' ? 'up' : 'set'; else toast('Only Continuous and Equip cards can start face-up.'); } }
// the board preview: both sides' zones, tap a zone to fill it or change the card's position
function prPreview(P) {
  const z = (s, area, i, c, lab) => { const cl = c ? (c.pos === 'set' ? 'bk' : c.pos === 'def' ? 'df' : '') : '';
    return `<button class="pvz ${c ? 'on' : ''} ${cl}" data-zone="${s}:${area}:${i}" ${c && c.pos !== 'set' ? `style="background-image:url(${artUrl(c.id)})"` : ''}>${c ? '' : `<small>${lab}</small>`}</button>`; };
  const side = s => { const S = P.sides[s], d = prDeck(P, s), lefts = d ? prLeft(P, s).length : 0, op = s === 1;
    const mrow = `<div class="pvr">${S.m.map((c, i) => z(s, 'm', i, c, 'M')).join('')}</div>`, srow = `<div class="pvr">${S.st.map((c, i) => z(s, 'st', i, c && { id: c.id, pos: c.pos === 'up' ? 'atk' : 'set' }, 'S/T')).join('')}</div>`;
    const piles = `<div class="pvpiles"><button class="pvz pvf ${S.fz ? 'on' : ''}" data-zone="${s}:fz:0" ${S.fz ? `style="background-image:url(${artUrl(S.fz.id)})"` : ''}>${S.fz ? '' : '<small>Field</small>'}</button><span class="pvpl">GY <b>${S.gy.length}</b></span><span class="pvpl">Deck <b>${lefts}</b></span><span class="pvpl">Ban <b>${S.ban.length}</b></span></div>`;
    const hand = `<div class="pvh">${S.hand.length ? S.hand.map(id => op ? `<i class="bk"></i>` : `<i style="background-image:url(${artUrl(id)})"></i>`).join('') : '<small>No cards in hand</small>'}</div>`;
    return `<div class="pvs ${op ? 'op' : ''} ${prTab === s ? 'cur' : ''}"><div class="pvlab"><b>${op ? 'Computer' : 'You'}</b><span>${d ? esc(d.name) : 'no deck yet'}</span><em>${S.lp} LP</em></div>${op ? hand : ''}<div class="pvf2">${op ? srow + mrow : mrow + srow}${piles}</div>${op ? '' : hand}</div>`; };
  return `${side(1)}<div class="pvmid"><b>Turn ${P.turn}</b><span>${PH[P.phase] || P.phase}</span><span>${P.first === 0 ? 'You go first' : 'Computer goes first'}</span></div>${side(0)}`;
}
// Random: fill one area of the side being edited from what's left in its Deck
function prRandom(P, s, area) { const S = P.sides[s], R = id => prR(P, id);
  const take = (n, ok, extra) => { const pool = prShuf(prLeft(P, s, extra).filter(id => ok(R(id)))); return pool.slice(0, n); };
  if (area === 'hand') { S.hand = []; S.hand = take(5, r => true); }
  else if (area === 'm') { S.m = [null, null, null, null, null]; const n = 1 + Math.floor(Math.random() * 3), ids = take(n, r => prMon(r) && (+r.lv || 0) <= 4);
    ids.forEach((id, i) => { const roll = Math.random(); S.m[[2, 1, 3, 0, 4][i]] = { id, pos: roll < .6 ? 'atk' : roll < .8 ? 'def' : 'set' }; }); if (!ids.length) toast('No monsters left in this deck.'); }
  else if (area === 'st') { S.st = [null, null, null, null, null]; const ids = take(1 + Math.floor(Math.random() * 3), r => (r.k === 'spell' || r.k === 'trap') && !prFld(r)); ids.forEach((id, i) => { S.st[[2, 1, 3, 0, 4][i]] = { id, pos: 'set' }; }); if (!ids.length) toast('No Spells or Traps left in this deck.'); }
  else if (area === 'fz') { const ids = take(1, prFld); if (ids.length) S.fz = { id: ids[0] }; else toast('This deck has no Field Spell.'); }
  else if (area === 'gy') { S.gy = []; S.gy = [...take(3 + Math.floor(Math.random() * 5), r => true), ...take(Math.random() < .4 ? 1 : 0, r => true, true)]; }
  else if (area === 'ban') { S.ban = []; S.ban = take(Math.floor(Math.random() * 3) + 1, r => true); }
}
// the card picker: one card for a zone (with its position), or any number for the hand, Graveyard or Banished
function prPick(area, zi) {
  const P = PR, s = prTab, f = P.fmt, Sd = P.sides[s], one = area === 'm' || area === 'st' || area === 'fz';
  const names = { hand: 'the hand', m: 'a Monster Zone', st: 'a Spell & Trap Zone', fz: 'the Field Zone', gy: 'the Graveyard', ban: 'Banished' };
  const okIn = r => area === 'hand' ? !prXtra(r) : area === 'm' ? prMon(r) : area === 'st' ? (r.k === 'spell' || r.k === 'trap') && !prFld(r) : area === 'fz' ? prFld(r) : true;
  const d = prDeck(P, s), hasX = d && d.extra && d.extra.length && area !== 'hand' && area !== 'st' && area !== 'fz';
  let src = 'deck', q = '', pos = area === 'm' ? 'atk' : 'set';
  const { p, done } = toolDlg(`Add to ${names[area]}`, '', `<button class="tbtn pri" data-x>Done</button>`, 'prpick');
  const draw = () => {
    let ids; if (src === 'any') { const ql = q.toLowerCase(); ids = FM[f].cards.filter(c => !c.cl && okIn(c) && (!ql || c.n.toLowerCase().includes(ql))).slice(0, 90).map(c => c.id); }
    else { const left = prLeft(P, s, src === 'extra'), m = new Map(); for (const id of left) if (okIn(prR(P, id)) && (!q || String(prR(P, id).n).toLowerCase().includes(q.toLowerCase()))) m.set(id, (m.get(id) || 0) + 1); ids = [...m.keys()]; p._left = m; }
    const posRow = area === 'm' ? `<div class="seg prpos">${[['atk', 'Attack'], ['def', 'Defense'], ['set', 'Set']].map(([k, t]) => `<button class="${pos === k ? 'on' : ''}" data-pos="${k}">${t}</button>`).join('')}</div>`
      : area === 'st' ? `<div class="seg prpos">${[['set', 'Set'], ['up', 'Face-up']].map(([k, t]) => `<button class="${pos === k ? 'on' : ''}" data-pos="${k}">${t}</button>`).join('')}</div>` : '';
    const placed = !one ? `<div class="prpicked"><small class="cap">In ${names[area]}: ${Sd[area].length}</small>${Sd[area].map(id => `<i style="background-image:url(${artUrl(id)})"></i>`).join('')}</div>` : '';
    p.querySelector('.tdb').innerHTML = `<div class="prsrc"><div class="seg">${[['deck', 'Deck'], ...(hasX ? [['extra', f === 'goat' ? 'Fusion Deck' : 'Extra Deck']] : []), ['any', 'Any card']].map(([k, t]) => `<button class="${src === k ? 'on' : ''}" data-src="${k}">${t}</button>`).join('')}</div>
      <input class="prq" placeholder="Search cards" value="${esc(q)}">${posRow}</div>${src === 'any' ? '<p class="mute prany">A card that isn\'t in this deck is still placed, marked "Any card".</p>' : ''}
      <div class="prgrid">${ids.length ? ids.map(id => `<button class="prgc" data-id="${id}" title="${esc(prR(P, id).n || '')}" style="background-image:url(${artUrl(id)})">${src !== 'any' ? `<em>${p._left.get(id)} left</em>` : ''}</button>`).join('') : `<p class="mute">${src === 'any' ? 'No cards match.' : 'Nothing left in this deck for here.'}</p>`}</div>${placed}`;
    const qi = p.querySelector('.prq'); qi.oninput = () => { q = qi.value; const at = qi.selectionStart; draw(); const n = p.querySelector('.prq'); n.focus(); try { n.setSelectionRange(at, at); } catch (x) {} };
  };
  draw();
  p.addEventListener('click', e => { const b = e.target.closest('[data-src],[data-pos],[data-id]'); if (!b) return; S.play('click');
    if (b.dataset.src) { src = b.dataset.src; return draw(); } if (b.dataset.pos) { pos = b.dataset.pos; return draw(); }
    const id = +b.dataset.id;
    if (area === 'st' && pos === 'up') { const r = prR(P, id); if (r.sub !== 'Continuous' && r.sub !== 'Equip') { pos = 'set'; toast('Only Continuous and Equip cards can start face-up; placed Set.'); } }
    if (area === 'm' || area === 'st') { const i = zi != null && !Sd[area][zi] ? zi : [2, 1, 3, 0, 4].find(k => !Sd[area][k]); if (i == null) { toast('That row is full.'); return; } Sd[area][i] = { id, pos }; done(); prDraftSave(); return prEdit(); }
    if (area === 'fz') { Sd.fz = { id }; done(); prDraftSave(); return prEdit(); }
    if (area === 'hand' && Sd.hand.length >= 20) return toast('That hand is full.');
    Sd[area].push(id); prDraftSave(); prEdit(); draw(); });
  p.addEventListener('click', e => { if (e.target.closest('[data-x]')) { prDraftSave(); prEdit(); } });
}
async function prSaveSetup(P, fromDuel) {
  if (!prDeck(P, 0) || !prDeck(P, 1)) { S.play('error'); return toast('Pick both decks first.'); }
  const name = await askText('Save setup', P.name || prTitle(P), 'Name this setup'); if (name == null) return;
  P.name = String(name).trim().slice(0, 60); if (!P.id) P.id = Date.now().toString(36);
  const list = prList().filter(x => x.id !== P.id); list.unshift(JSON.parse(JSON.stringify(P))); if (prPut(list)) { S.play('set'); toast(`Saved "${prTitle(P)}" to My setups.`); }
  prDraftSave(); if (!fromDuel && cur === 'practice' && prView === 'edit') prEdit();
}

/* ---- the Start sheet, the engine's check, then the duel ---- */
let prChkN = 0; const prChkWait = new Map();
function prCheck(P) { const id = ++prChkN, you = prDeck(P, 0), cpu = prDeck(P, 1); return new Promise(res => { prChkWait.set(id, res);
  W.postMessage({ type: 'checksetup', id, format: P.fmt, you: { name: you.name, main: you.main, extra: you.extra }, cpu: { name: cpu.name, main: cpu.main, extra: cpu.extra }, board: prBoard(P), start: prStart(P), first: P.first });
  setTimeout(() => { if (prChkWait.has(id)) { prChkWait.delete(id); res([]); } }, 4000); }); }
function prStartSheet() {
  const P = PR; if (!prDeck(P, 0) || !prDeck(P, 1)) { S.play('error'); if (prView !== 'edit') { prTab = 0; prEdit(); } return toast('Pick both decks first.'); }
  const lv = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['tournament', 'Tournament']];
  if (!lv.some(([k]) => k === P.level)) P.level = 'intermediate';
  const { p, done } = toolDlg('Start from this setup', '', `<button class="tbtn" data-x>Back to setup</button><button class="tbtn pri" data-go2="play"><svg><use href="#i-play"/></svg>Play</button>`, 'prsheet');
  const draw = (lines) => { const a = prDeck(P, 0), b = prDeck(P, 1);
    p.querySelector('.tdb').innerHTML = `<div class="prsum">${miniBoard(prView0(P))}<div><b>${esc(a.name)} <span class="mute">vs</span> <span class="op">${esc(b.name)}</span></b><small>${esc(prLine(P))}</small><small class="prlp">LP ${P.sides[0].lp} / ${P.sides[1].lp}</small></div></div>
      <small class="cap">Computer level</small><div class="seg prseg">${lv.map(([k, t]) => `<button class="${P.level === k ? 'on' : ''}" data-lv="${k}">${t}</button>`).join('')}</div>
      <small class="cap">Match</small><div class="seg prseg"><button class="${P.bo3 ? '' : 'on'}" data-bo="0">Single duel</button><button class="${P.bo3 ? 'on' : ''}" data-bo="1">Best of three</button></div>
      <small class="cap">Restart deals</small><div class="seg prseg"><button class="${P.deal !== 'new' ? 'on' : ''}" data-deal="same">The same cards</button><button class="${P.deal === 'new' ? 'on' : ''}" data-deal="new">A new shuffle</button></div>
      <p class="prnote"><span class="prnc">Not counted</span>${RANKS_ON ? 'No stats, XP or Ranks' : 'Not counted in your stats'}. Hints are off; Undo is on.${P.bo3 ? ' Best of three: game 1 starts from this setup, games 2 and 3 are full duels after you side.' : ''}</p>${lines && lines.length ? `<div class="prbad"><b>Fix this first:</b>${lines.map(l => `<span>${esc(l)}</span>`).join('')}</div>` : ''}`; };
  draw();
  const key = e => { if (e.key === 'Enter' && p.isConnected) { e.preventDefault(); go(); } }; document.addEventListener('keydown', key);
  const go = async () => { const lines = await prCheck(P); if (!p.isConnected) return; if (lines.length) { S.play('error'); return draw(lines); }
    document.removeEventListener('keydown', key); done(); prDraftSave(); prPlay(P, false); };
  p.addEventListener('click', e => { const b = e.target.closest('[data-lv],[data-deal],[data-bo],[data-go2]'); if (!b) return; S.play('click');
    if (b.dataset.bo) { P.bo3 = b.dataset.bo === '1'; prDraftSave(); return draw(); }
    if (b.dataset.lv) { P.level = b.dataset.lv; prDraftSave(); return draw(); } if (b.dataset.deal) { P.deal = b.dataset.deal; prDraftSave(); return draw(); } go(); });
  p.addEventListener('click', e => { if (e.target.closest('[data-x]')) { document.removeEventListener('keydown', key); if (prView !== 'edit') prEdit(); } });
}
// newShuffle: Restart with a new seed; otherwise the duel's own seed again (the same cards in the same order)
function prPlay(P, newShuffle, seed) {
  const you = prDeck(P, 0), cpu = prDeck(P, 1); if (!you || !cpu) return toast('One of these decks is gone. Pick it again in the setup.');
  SEL.level = P.level || SEL.level;
  startDuel(null, { fmt: P.fmt, you, cpu, first: P.first, practice: { bo3: !!P.bo3, setup: JSON.parse(JSON.stringify(P)), showCpu: !!P.showCpu, board: prBoard(P), start: prStart(P), seed: newShuffle || seed == null ? null : seed } });
}
// a practice match's games 2 and 3 have no setup of their own: Restart, Edit and Save use game 1's
const prBase = () => D && D.practice && D.practice.mg && MATCH && MATCH.pr ? MATCH.pr.x : D && D.practice;
function prRestart(newShuffle) { if (!D || !D.practice) return; const X = prBase(); S.play('shuffle');
  if (D.practice.mg) { W.postMessage({ type: 'giveup' }); D.over = { winner: -1 }; return X.test ? testHandsGo(X.test, null) : prPlay(X.setup, true); }   // the whole match again from game 1
  const shuffle = newShuffle != null ? newShuffle : !!X.setup && X.setup.deal === 'new';   // Test hands duels have no setup (R-1222: Restart crashed)
  if (X.test) return testHandsGo(shuffle ? { ...X.test, hand: null } : X.test, shuffle ? null : D.seed, shuffle ? null : X.board);
  W.postMessage({ type: 'giveup' }); D.over = { winner: -1 }; prPlay(X.setup, shuffle, D.seed); }
// Edit setup mid-duel keeps the duel so the editor can offer it back (Zack, 2026-12-05: "you're then prompted to resume the duel")
let PRLIVE = null;
function prResumeLive() { const L = PRLIVE; if (!L) return; PRLIVE = null; prPvOff(); S.play('click'); resumeDuel({ fmt: L.fmt, you: L.you, cpu: L.cpu, first: L.first, match: null, hintsUsed: 0, turn: L.data.turn, data: L.data, practice: L.X }); }
function prBackToEdit() { const X = prBase(); if (!X) return; if (MATCH && MATCH.pr) { MATCH = null; matchChip(); }   // editing ends a practice match PRLIVE = !X.test && X.last && !D.over && !D.practice.mg ? { X, fmt: D.fmt, you: D.youDeck, cpu: D.cpuDeck, first: D.first, data: X.last } : null; W.postMessage({ type: 'giveup' }); duelLive(false); D = null;
  if (X.test) { show('practice'); return testHandsPick(X.test); } PR = JSON.parse(JSON.stringify(X.setup)); prTab = 0; prDraftSave(); prEdit(); }
function prHome() { PRLIVE = null; if (MATCH && MATCH.pr) { MATCH = null; matchChip(); } if (D) { W.postMessage({ type: 'giveup' }); duelLive(false); D = null; } show('practice'); }
// the end of a practice duel: no results screen, just what to do next
function prEnd(win, over) {
  if (MATCH && MATCH.pr && typeof MATCH === 'object') return prMatchEnd(win, over);
  const X = D.practice, v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg prend'; v.dataset.hold = p.dataset.hold = '1';   // a late update from the host can't clear it
  p.innerHTML = `<div class="cap mute">Practice · not counted</div><h3 class="disp">${win ? 'You won' : over.winner === -1 ? 'Draw' : 'You lost'}</h3><p class="mute">${esc(over.why || '')}</p><div class="opts">
    <button class="gb wide pri" data-a="same"><svg><use href="#i-redo"/></svg><span class="lbl">${X.test ? 'Same hand' : 'Restart from the setup'}</span><span class="shine"></span></button>
    <button class="gb wide" data-a="new"><span class="lbl">${X.test ? 'New hand' : 'Restart with a new shuffle'}</span><span class="shine"></span></button>
    <button class="gb wide" data-a="edit"><svg><use href="#i-pencil"/></svg><span class="lbl">${X.test ? 'Change the duel' : 'Edit setup'}</span><span class="shine"></span></button>
    <button class="gb wide" data-a="home"><span class="lbl">Back to Practice</span><span class="shine"></span></button></div>`;
  $('#layer').append(v, p); if (MOBILE) phoneSheet(p, () => { v.remove(); p.remove(); });
  p.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; S.play('click'); v.remove(); p.remove(); const a = b.dataset.a;
    if (a === 'same') prRestart(false); else if (a === 'new') prRestart(true); else if (a === 'edit') prBackToEdit(); else prHome(); };
}

function prMatchEnd(win, over) {
  const M = MATCH, X = M.pr.x, v = document.createElement('div'); v.className = 'veil'; const p = document.createElement('div'); p.className = 'pn dlg prend'; v.dataset.hold = p.dataset.hold = '1';
  const head = M.done ? (M.score[0] > M.score[1] ? 'Match won' : 'Match lost') : win ? 'You won game ' + M.games.length : over.winner === -1 ? 'Game ' + M.games.length + ' drawn' : 'You lost game ' + M.games.length;
  const k = (a, lbl, ic, pri) => `<button class="gb wide${pri ? ' pri' : ''}" data-a="${a}">${ic ? `<svg><use href="#i-${ic}"/></svg>` : ''}<span class="lbl">${lbl}</span><span class="shine"></span></button>`;
  p.innerHTML = `<div class="cap mute">Practice · best of three · not counted</div><h3 class="disp">${head}</h3><p class="mute">${esc(over.why || '')}</p><div class="prms"><b>You ${M.score[0]}</b> – <b>${M.score[1]}</b> Computer</div><div class="opts">
    ${M.done ? k('again', 'Play the match again', 'redo', true) : k('side', 'Side for game ' + (M.games.length + 1), 'swords', true)}
    ${k('edit', X.test ? 'Change the duel' : 'Edit setup', 'pencil')}${k('home', 'Back to Practice')}</div>`;
  $('#layer').append(v, p); if (MOBILE) phoneSheet(p, () => { v.remove(); p.remove(); });
  p.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; S.play('click'); v.remove(); p.remove(); const a = b.dataset.a;
    if (a === 'side') { show('title'); return sideScreen(); }
    if (a === 'again') { MATCH = null; return X.test ? testHandsGo(X.test, null) : prPlay(X.setup, true); }
    if (a === 'edit') return prBackToEdit(); MATCH = null; prHome(); };
}

/* ---- Test hands (a player's ask): your deck against any deck, a random opening hand; New hand / Same hand without leaving ---- */
function testHandsPick(pre) {
  const f0 = (pre && pre.fmt) || SEL.fmt || 'edison'; let T = { fmt: f0, you: pre ? pre.you : null, cpu: pre ? pre.cpu : null, first: pre ? pre.first : 0, level: (pre && pre.level) || SEL.level || 'intermediate', hand: pre ? pre.hand || null : null, mys: !!(pre && pre.mys), bo3: !!(pre && pre.bo3) };
  const { p, done } = toolDlg('Test hands', '', `<button class="tbtn" data-x>Cancel</button><button class="tbtn pri" data-go2="1"><svg><use href="#i-play"/></svg>Duel</button>`, 'prsheet');
  const draw = () => { const decks = allDecks(T.fmt).filter(d => !d.locked), opt = k => `<option value="">Pick a deck</option>${decks.map(d => `<option value="${esc(d.key)}"${d.key === k ? ' selected' : ''}>${esc(d.name)}${d.custom ? ' (mine)' : ''}</option>`).join('')}`;
    p.querySelector('.tdb').innerHTML = `${T.hand ? '' : `<div class="seg prseg">${['edison', 'goat'].map(x => `<button class="${T.fmt === x ? 'on' : ''}" data-fmt="${x}">${x === 'goat' ? 'Goat' : 'Edison'}</button>`).join('')}</div>`}
      <div class="prsel"><small class="cap">Your deck</small>${T.hand ? `<b>${esc(T.handDeck.name)}</b>` : dkPickBtn(T.fmt, T.you, 'you')}</div>
      ${T.hand ? `<div class="prth">${T.hand.map(id => `<i style="background-image:url(${artUrl(id)})"></i>`).join('')}</div>` : ''}
      <div class="prsel"><small class="cap">Against</small>${dkPickBtn(T.fmt, T.cpu, 'cpu', T.mys)}</div>
      <small class="cap">Computer level</small><div class="seg prseg">${[['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['tournament', 'Tournament']].map(([k, t]) => `<button class="${T.level === k ? 'on' : ''}" data-lv="${k}">${t}</button>`).join('')}</div>
      <small class="cap">You go</small><div class="seg prseg"><button class="${T.first === 0 ? 'on' : ''}" data-first="0">First</button><button class="${T.first === 1 ? 'on' : ''}" data-first="1">Second</button></div>
      <small class="cap">Match</small><div class="seg prseg"><button class="${T.bo3 ? '' : 'on'}" data-bo="0">Single duel</button><button class="${T.bo3 ? 'on' : ''}" data-bo="1">Best of three</button></div>
      <p class="prnote"><span class="prnc">Not counted</span>${T.hand ? 'You start with this hand.' : 'A random opening hand.'} ${T.bo3 ? 'Best of three: you side between games, and the loser picks who goes first.' : 'In the duel: Same hand or New hand any time.'}</p>`;
  };
  if (pre && pre.handDeck) T.handDeck = pre.handDeck;
  draw();
  p.addEventListener('click', e => { const b = e.target.closest('[data-fmt],[data-lv],[data-first],[data-bo],[data-go2],[data-pk]'); if (!b) return; S.play('click');
    if (b.dataset.bo) { T.bo3 = b.dataset.bo === '1'; return draw(); }
    if (b.dataset.pk) { done(); const hk = T.hand ? (T.handDeck && deckByKey(T.fmt, T.handDeck.key) ? T.handDeck.key : defDeck(T.fmt)) : T.you;   // a hand from the Deck Builder keeps its deck: only the opponent is picked
      return dkprOpen(T.fmt, hk, T.cpu, T.hand ? 'cpu' : b.dataset.pk, r => { if (!T.hand) T.you = r.you; T.cpu = r.cpu; T.mys = r.mys; T.level = r.level; testHandsPick(T); }, () => testHandsPick(T)); }
    if (b.dataset.fmt) { T.fmt = b.dataset.fmt; T.you = T.cpu = null; T.mys = false; return draw(); } if (b.dataset.lv) { T.level = b.dataset.lv; return draw(); } if (b.dataset.first) { T.first = +b.dataset.first; return draw(); }
    if (!(T.hand ? T.handDeck : deckByKey(T.fmt, T.you)) || !deckByKey(T.fmt, T.cpu)) { S.play('error'); return toast('Pick both decks first.'); }
    done(); testHandsGo(T, null); });
}
function testHandsGo(T, seed, keep) {
  const you = T.handDeck || deckByKey(T.fmt, T.you), cpu = deckByKey(T.fmt, T.cpu); if (!you || !cpu) return toast('One of these decks is gone.');
  if (D) { W.postMessage({ type: 'giveup' }); D.over = { winner: -1 }; }
  SEL.level = T.level || SEL.level;
  // a hand from the Deck Builder is placed as dealt (the rest of the Deck shuffled); otherwise a normal duel from the shuffle
  const board = keep || (T.hand ? [{ hand: T.hand.map(id => (rec(T.fmt, id) || {}).n) }, { hand: prShuf(cpu.main.map(Number)).slice(0, 5).map(id => (rec(T.fmt, id) || {}).n) }] : null);
  startDuel(null, { fmt: T.fmt, you, cpu, first: T.first, practice: { bo3: !!T.bo3, test: T, board, start: board ? { phase: 'draw', turn: 1, fromDeck: true } : null, seed } });
}

// the duel menu in a practice duel (option B): Resume, Restart from the setup, Restart with a new shuffle, Edit setup, Undo, Save, Settings, Back
function prMenu(dl) { const X = prBase(), t = !!X.test, k = (a, lbl, ic, pri) => `<button class="gb wide${pri ? ' pri' : ''}" data-a="${a}">${ic ? `<svg><use href="#i-${ic}"/></svg>` : ''}<span class="lbl">${lbl}</span>${a === 'resume' ? '<span class="key">Esc</span>' : ''}<span class="shine"></span></button>`;
  dl.innerHTML = `<h3 class="disp">${t ? 'Test hands' : 'Practice'}</h3><p class="mute prmsub">${esc(D.you)} vs ${esc(D.cpu)} · ${levelName(SEL.level)} · not counted</p><div class="opts">
    ${k('resume', 'Resume', '', true)}${D.practice.mg ? k('prnew', 'Restart the match', 'redo') : `${k('prsame', t ? 'Same hand' : 'Restart from the setup', 'redo')}${k('prnew', t ? 'New hand' : 'Restart with a new shuffle', 'hand')}`}${k('predit', t ? 'Change the duel' : 'Edit setup', 'pencil')}
    ${k('prundo', 'Undo my last play', 'undo')}${MATCH && MATCH.pr ? k('prgive', 'Give up this game', 'x') : ''}${t ? '' : k('prsave', 'Save this setup', 'save')}${k('settings', 'Settings', 'cog')}${REPORT_URL ? k('report', 'Report a problem') : ''}${k('prhome', 'Back to Practice', 'back')}${k('prtitle', 'Home', 'home')}</div>`; }
async function prMenuAct(a) { if (!D || !D.practice) return;
  if (a === 'prsame') return prRestart(false); if (a === 'prnew') return prRestart(true); if (a === 'predit') return prBackToEdit();
  if (a === 'prundo') return askUndo();
  if (a === 'prgive') { if (D.over || !(await ask('Give up this game? The computer wins it.', 'Give up'))) return; W.postMessage({ type: 'giveup' }); return endDuel({ winner: 1, why: 'You gave up.' }); } if (a === 'prsave') return prSaveSetup(JSON.parse(JSON.stringify(prBase().setup)), true); if (a === 'prhome' || a === 'prtitle') return prLeave(a === 'prtitle'); }
// leaving a practice duel asks first (Zack, 2026-12-05: "are you sure you want to leave type deal")
async function prLeave(home) { if (D && !D.over && !(await ask('Leave this duel? It won\u2019t be saved.', 'Leave'))) return; prHome(); if (home) show('title'); }

/* ---------- Practice setup: the real table as the live preview (Zack, 2026-12-05: option B's mock-up showed the real duel board on the
   left, not a flat sketch). The duel screen is shown under the editor, scaled into the preview box; every change starts a frozen duel
   from the setup (the host never plays the computer's seat and no prompts are shown), drawn at once from its view. Tap a zone on the
   board to fill it, or a card on it to change its position. Web only; phones keep the list with the board one tap away (the eye key). */
let prPvKey = null, prPvT = 0;
function prPvOff(keepD) { clearTimeout(prPvT); stage.classList.remove('prpv', 'prpvm'); prPvKey = null; const h = $('#prHits'); if (h) h.remove(); if (!keepD && D && D.preview) D = null; }
function prPvPlace() {   // fit the 1920x1080 duel screen into the preview box
  const box = $('#prPrev'); if (!box) return; const st = stage.getBoundingClientRect(), k0 = st.width / 1920, r = box.getBoundingClientRect();
  const x = (r.left - st.left) / k0, y = (r.top - st.top) / k0, w = r.width / k0, h = r.height / k0, k = Math.min(w / 1920, h / 1080);
  stage.style.setProperty('--pvk', k.toFixed(4)); stage.style.setProperty('--pvx', (x + (w - 1920 * k) / 2).toFixed(1) + 'px'); stage.style.setProperty('--pvy', (y + (h - 1080 * k) / 2).toFixed(1) + 'px');
}
function prPvStage(P) { stage.classList.add('prpv'); prPvPlace(); clearTimeout(prPvT); prPvT = setTimeout(() => prPvStart(P), prPvKey ? 120 : 0); }
async function prPvStart(P) {
  if (cur !== 'practice' || prView !== 'edit' || !stage.classList.contains('prpv') && !stage.classList.contains('prpvm')) return;
  const key = JSON.stringify([P.fmt, P.you, P.cpu, P.sides, P.first, P.phase, P.turn, !!P.showCpu]); if (key === prPvKey && D && D.preview) return prPvHits(); prPvKey = key;
  await ensureTable(); if (!table || cur !== 'practice') return;
  const f = P.fmt, you = prDeck(P, 0), cpu = prDeck(P, 1), old = D && D.preview && D.fmt === P.fmt ? D : null;   // same format: update the drawn board in place, no flash
  D = { seen: new Set(), fmt: f, you: you ? you.name : '', cpu: cpu ? cpu.name : '', youDeck: you, cpuDeck: cpu, first: P.first, q: [], busy: false, prompt: null, view: null, disp: { p: [{ hand: [], deck: 0 }, { hand: [], deck: 0 }] }, lp: [8000, 8000], turn: 0, phase: '', tp: P.first,
    chain: [], log: [], stats: { summons: 0, synchro: 0, destroyed: 0, biggest: 0, dealt: 0, chains: 0, mvp: new Map(), lastAtk: null }, over: null, sel: null, zoneMode: null, picks: null, skip: [0, 0], preview: true, practice: { preview: true, showCpu: !!P.showCpu }, rewound: true, recorded: true };
  if (old && you && cpu) { D.seen = old.seen; D.disp = old.disp; D.view = old.view; }
  else { table.clearField(new Set()); for (const side of [1, -1]) for (const k of ['deck', 'extra', 'gy', 'ban']) table.setPile(side, k, 0, null); table.pruneTex(); if (table.board) table.board.reset();
  $('#s-duel').classList.remove('lbox');   // the cinematic bars could stay on from the last duel and cover your Life Points
  $('#hand').innerHTML = ''; $('#ohand').innerHTML = ''; $('#ov').innerHTML = ''; $('#layer').innerHTML = ''; $('#chainp').classList.add('hidden'); $('#inspect').classList.add('hidden'); }
  setLP(0, P.sides[0].lp, true); setLP(1, P.sides[1].lp, true);
  $('#emMe').style.backgroundImage = you ? `url(${artUrl(posterId(f, you))})` : ''; $('#emOp').style.backgroundImage = cpu ? `url(${artUrl(posterId(f, cpu))})` : '';
  $('#whoMe').textContent = 'You · ' + (you ? you.name : 'pick a deck'); $('#whoOp').textContent = 'Computer · ' + (cpu ? cpu.name : 'pick a deck');
  $('#hcMe').textContent = 0; $('#hcOp').textContent = 0; $('#turnNo').textContent = P.turn; setPrompt(null);
  if (you && cpu) W.postMessage({ type: 'start', format: f, you: { name: you.name, main: you.main, extra: you.extra }, cpu: { name: cpu.name, main: cpu.main, extra: cpu.extra }, level: 'beginner', lvv: NEWLV[f], board: prBoard(P), seed: 7, first: P.first, start: prStart(P), noReview: true, preview: true, showCpu: !!P.showCpu });
  else { if (you) table.setPile(1, 'deck', you.main.length, null); if (cpu) table.setPile(-1, 'deck', cpu.main.length, null); }
  setTimeout(prPvHits, 60);
}
function prPvDraw(m) { if (m.toks) Object.assign(TOK, m.toks); try { reconcile(m.view); } catch (e) { console.error(e); } $('#turnNo').textContent = PR ? PR.turn : 1; thinking(false); setPrompt(null); prPvHits(); }
// tap targets over the scaled board: each Monster, Spell & Trap and Field zone, the Graveyard, Banished and each hand
function prPvHits() {
  if (!table || !stage.classList.contains('prpv')) return; let w = $('#prHits'); if (!w) { w = document.createElement('div'); w.id = 'prHits'; $('#prBody').appendChild(w); }
  const st0 = stage.getBoundingClientRect(), k0 = st0.width / 1920, bd = $('#prBody'), br = bd.getBoundingClientRect(), st = { left: br.left - bd.scrollLeft * k0, top: br.top - bd.scrollTop * k0 }, gl = $('#gl').getBoundingClientRect(), sx = gl.width / 1920, sy = gl.height / 1080, V = table.camera.position.constructor, out = [];
  const box = (x0, y0, x1, y1, z, t) => out.push(`<button class="prhit" data-zone="${z}" title="${esc(t)}" style="left:${x0.toFixed(0)}px;top:${y0.toFixed(0)}px;width:${(x1 - x0).toFixed(0)}px;height:${(y1 - y0).toFixed(0)}px"></button>`);
  const NAMES = { m: 'Monster Zone', st: 'Spell & Trap Zone', fz: 'Field Spell', gy: 'Graveyard', ban: 'Banished' };
  for (const s of [0, 1]) for (const [z, n] of [['m', 5], ['st', 5], ['fz', 1], ['gy', 1], ['ban', 1]]) for (let i = 0; i < n; i++) {
    const c = table.slot(s ? -1 : 1, z, i), hx = table.CW / 2 + 0.02, hz = table.CH / 2 + 0.02;
    const ps = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].map(([dx, dz]) => table.project(new V(c.x + dx, 0, c.z + dz))).map(p => ({ x: (gl.left - st.left + p.x * sx) / k0, y: (gl.top - st.top + p.y * sy) / k0 }));
    box(Math.min(...ps.map(p => p.x)), Math.min(...ps.map(p => p.y)), Math.max(...ps.map(p => p.x)), Math.max(...ps.map(p => p.y)), `${s}:${z}:${i}`, `${s ? 'Computer' : 'Your'} ${NAMES[z]}`); }
  for (const [s, id] of [[0, '#hand'], [1, '#ohand']]) { const r = $(id).getBoundingClientRect(); if (r.width > 4 && r.height > 4) box((r.left - st.left) / k0, (r.top - st.top) / k0, (r.right - st.left) / k0, (r.bottom - st.top) / k0, `${s}:hand:0`, `${s ? "Computer's" : 'Your'} hand`); }
  w.innerHTML = out.join('');
}
addEventListener('resize', () => { if (stage.classList.contains('prpv')) { prPvPlace(); setTimeout(prPvHits, 80); } });
// phones: the eye key shows the real board full screen, the list comes back with one tap (option B's phone mock-up)
function prPvPhone(P) {
  if (!prDeck(P, 0) || !prDeck(P, 1)) { S.play('error'); return toast('Pick both decks first.'); }
  S.play('click'); stage.classList.add('prpvm'); prPvKey = null; prPvStart(P);
  let x = $('#prEyeX'); if (!x) { x = document.createElement('button'); x.id = 'prEyeX'; x.className = 'gb pri'; x.innerHTML = '<svg><use href="#i-list"/></svg>Setup<span class="shine"></span>'; $('#s-practice').appendChild(x); }
  x.onclick = () => { S.play('click'); stage.classList.remove('prpvm'); x.remove(); if (D && D.preview) D = null; };
}
