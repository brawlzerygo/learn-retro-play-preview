/* Learn Retro Play: sound effects. Original sounds in assets/sfx/<name>.mp3, made for this game. */
const NAMES = ['click', 'nav', 'hover', 'deal', 'draw', 'place', 'set', 'flip', 'summon', 'synchro', 'activate', 'chain', 'resolve', 'attack', 'hit', 'destroy', 'lp', 'heal', 'turn', 'phase', 'win', 'lose', 'shuffle', 'error', 'coin', 'clash', 'direct', 'trap', 'dice', 'wheel', 'pack', 'tribute', 'special', 'negate', 'gy', 'select', 'open', 'toggle', 'back', 'confirm', 'levelup', 'lpdrain', 'cutin', 'cutout', 'smack', 'light', 'lift', 'bounce', 'target', 'spell', 'twist', 'type1', 'type2', 'type3', 'type4', 'type5', 'versus'];   // the last four: the big summon and Spell art opens, falls back and lands, and the light from a Spell or Trap (js/boss.js)   // type1 to type5: words typed out, played one after another
// Keep sound muted when testing (Zack, 2026-12-05: "when testing, all audio should be muted for me so i dont hear it"): on localhost,
// 127.0.0.1 or in an automated browser (navigator.webdriver) the game makes no sound, whatever Settings say, unless the address has ?sound=1.
// The live and preview sites are unaffected. Guard: tools/test_silent.mjs.
export function testSilent(loc = globalThis.location, nav = globalThis.navigator) {
  try {
    const h = loc && loc.hostname, test = h === 'localhost' || h === '127.0.0.1' || !!(nav && nav.webdriver === true);
    return test && new URLSearchParams(loc ? loc.search : '').get('sound') !== '1';
  } catch (e) { return false; }
}
import { SONGS, songsOff } from './songs.js?v=1277&b=1798868486';
export const TEST_SILENT = testSilent();
let ctx = null, vol = 0.7, muted = TEST_SILENT; const buf = {}, last = {};
let out = null;   // every sound goes through one limiter, so sounds that land together (attack, clash, shatter, LP) never clip (Zack, 2026-11-30: "the battle sounds peaked")
/* The player's own music (Spotify, Apple Music) keeps playing over the game (a player's report, 2026-12-24, iPhone: "I can't play my music while
   I'm using the website... I've tried turning off sound"). The game asks the phone to mix its sound with other apps ('ambient', iOS 16.4 and later),
   and with every sound off it never starts the phone's audio, or pauses it. Guard: tools/test_own_music.mjs. */
const allOff = () => muted || (vol <= 0 && mvol <= 0);
function mixWithOthers() { try { const s = navigator.audioSession; if (s && s.type !== 'ambient') s.type = 'ambient'; } catch (e) {} }
function settle() { if (!ctx || ctx.state === 'closed') return; if (allOff()) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); } else if (tapped && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); }
function ac() { if (ctx && ctx.state === 'closed') dropCtx();   // closed by silence(): start a fresh one
  if (!ctx) { mixWithOthers(); ctx = new (window.AudioContext || window.webkitAudioContext)(); watchCtx(ctx); const c = ctx.createDynamicsCompressor(); c.threshold.value = -3; c.knee.value = 3; c.ratio.value = 12; c.attack.value = 0.002; c.release.value = 0.15; c.connect(ctx.destination); out = c; }   // only the very top: at -14 it pressed a boss summon down to a normal one's level (2026-12-24)
  /* never in the background: a sound played while the app is hidden (an online opponent's move) woke the suspended audio, and the music played with Chrome closed (a player's report R-1651, 2026-12-12) */
  if (document.hidden || allOff()) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); } else if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }   // .catch: 'Closed before resume completed' (R-1702)
/* Music that stopped and never came back (a player's report R-2183, 2026-12-21, on a phone). Two ways: a sound error dropped the audio
   context but its song stayed marked as playing, so nothing started it again; and iPhones pause the audio as 'interrupted' (a call, Siri,
   headphones), which only 'suspended' was checked for. A dropped context now takes its song with it, and the music picks up again. */
function dropCtx() { const c = ctx; clearTimeout(mTimer); LIVE.clear(); ctx = out = mOut = mCur = null; try { if (c && c.state !== 'closed') c.close().catch(() => {}); } catch (e) {} }
function kick() { if (tapped && !document.hidden && !muted && mvol > 0 && PL[mWant] && !mCur) unlock(); }
function watchCtx(c) { c.onstatechange = () => { if (c !== ctx || c.state === 'closed' || document.hidden || !tapped || allOff()) return; if (c.state === 'running') kick(); else c.resume().catch(() => {}); }; }
let effectsRequested = false, effectsLoading = null, musicRequested = false;
export function setVolume(v) {
  vol = v; settle();
  if (effectsRequested && !effectsLoading && !muted && vol > 0) load();
}
// Per-type volumes (a player's ask, Dec 4): each sound belongs to one group; played volume = master x group
const GROUP_OF = { click: 'menu', nav: 'menu', hover: 'menu', error: 'menu', dice: 'menu', wheel: 'menu', pack: 'menu', select: 'menu', open: 'menu', toggle: 'menu', back: 'menu', confirm: 'menu', levelup: 'menu', type1: 'menu', type2: 'menu', type3: 'menu', type4: 'menu', type5: 'menu', match: 'menu',
  tribute: 'card', special: 'card', gy: 'card', cutin: 'card', fall: 'card', cutout: 'card', smack: 'card', light: 'effect', negate: 'effect',
  draw: 'card', deal: 'card', place: 'card', set: 'card', flip: 'card', summon: 'card', synchro: 'card', shuffle: 'card',
  activate: 'effect', chain: 'effect', trap: 'effect', resolve: 'effect', heal: 'effect', target: 'effect' };   // everything else (attack, hit, destroy, LP, turn, phase, coin, win, lose): battle
const gvol = { menu: 1, card: 1, effect: 1, battle: 1 };
export function setGroupVolume(g, v) { if (g in gvol) gvol[g] = v; }
const gv = name => gvol[GROUP_OF[name] || 'battle'];
export function setMuted(m) {
  const wasMuted = muted;
  muted = !!m || TEST_SILENT;
  if (mOut) mOut.gain.value = muted ? 0 : mvol * .9;
  settle();
  if (wasMuted && !muted) {
    if (effectsRequested) load();
    resumeMusic();
  }
}
export function isMuted() { return muted; }
/* The 1.99.1 set (Zack, 2026-12-24: "yes so much better! build it"): every sound remade as one family, y_ files, all leveled to each other.
   Card sounds come in two parts, the sweep and then the landing ("a sweep to draw and then another sound after"); menu sounds share one soft
   low knock; peaks stay under -6 dB in every file ("theyre kinda peaking need to not be too loud"). [file, playback rate, gain] */
const MAP = {}; for (const n of NAMES) MAP[n] = ['y_' + n, 1, 1.3];   // 1.3: hits that land together stay clean at full volume
/* The duel's own set (Zack, 2026-12-27: "I also like the first vid of the sfx", then "Yes build them"): one short, dry family of card snaps and hits, cut
   from one recording so they share a snap and a room. The menus, coin and win sounds stay; flip, Graveyard, resolve, turn, phase and target joined the set the same day. In each file the hit comes within
   0.03 s, so it is played on the contact itself. */
for (const [n, f] of Object.entries({ draw: 'draw', deal: 'deal', set: 'set', place: 'place', summon: 'summon', special: 'special', tribute: 'boss', synchro: 'boss', cutin: 'boss', smack: 'boss', attack: 'attack', clash: 'clash', direct: 'direct',
  hit: 'hit', destroy: 'destroy', lpdrain: 'lpdrain', activate: 'activate', trap: 'activate', chain: 'activate', light: 'land',
  negate: 'negate', heal: 'heal', lift: 'lift', bounce: 'bounce',
  flip: 'flip', gy: 'gy', resolve: 'resolve', turn: 'turn', phase: 'phase', target: 'target', spell: 'spell', twist: 'twist', versus: 'versus' })) MAP[n] = ['z_' + f, 1, 1.8];   // 1.8: they stand clear of the duel music at the starting volumes, and one hit still can't clip at full volume
const lastFile = {};   // a Tribute Summon and its cut-in share a sound and start together: only one plays
MAP.nav = MAP.click;
MAP.match = ['n_match', 1, 1.3];   // a match was found: the same ding in every pack (Zack picked it, 2026-12-30)
MAP.fall = ['y_cutin', 1, 1.3];   // the fall into the Shadow Realm keeps the sound it was approved with; the duel's own set above doesn't change it
/* Sound packs (Zack, 2026-12-28: "create a sound effects setting and then people can choose which sound effects package they want", and "just have the
   old ones set up the way that they were before"): Settings > Sound > Sound pack. A pack changes the duel; the menus keep their sounds. An old pack plays
   exactly what its version played, reused sounds included, and nothing where its version was silent (null): choosing a target and a card going back to
   the hand had no sound, and in 'original' neither did the big card's cut-in. Guard: tools/test_sound_packs.mjs. */
const NEWER = { twist: 'flip', versus: 'clash' }, SILENT = { target: null, lift: null, bounce: null };
const CLASSIC = { ...MAP, ...SILENT };   // 1.99.1: y_ files
for (const n of NAMES) if (GROUP_OF[n] !== 'menu' && !(n in SILENT)) CLASSIC[n] = ['y_' + (NEWER[n] || (n === 'spell' ? 'activate' : n)), 1, 1.3];
const ORIGINAL = { ...CLASSIC, cutin: null, cutout: null, smack: null, light: null };   // 1.90 to 1.99: x_ files, with the draw, place and Set Zack picked for them
for (const n of ['activate', 'attack', 'chain', 'clash', 'coin', 'destroy', 'dice', 'direct', 'flip', 'gy', 'heal', 'lp', 'negate', 'phase', 'resolve', 'shuffle', 'special', 'summon', 'synchro', 'trap', 'tribute', 'turn']) ORIGINAL[n] = ['x_' + n, 1, .8];
Object.assign(ORIGINAL, { draw: ['v_draw', 1, 1], deal: ['v_draw', 1.1, .7], place: ['c_place', 1, 1], set: ['c_set', 1, 1], hit: ['x_direct', 1, .7], lpdrain: ['x_lpdrain', 1, .55], win: ['c_win', 1, .75], lose: ['c_lose', 1, .7],
  spell: ['x_activate', 1, .8], twist: ['x_flip', 1, .8], versus: ['x_clash', 1, .8] });
export const PACKS = [
  { id: 'new', name: 'New', map: MAP, about: 'Short, sharp snaps and hits' },
  { id: 'classic', name: 'Classic', map: CLASSIC, about: 'The sounds from version 1.99.1' },
  { id: 'original', name: 'Original', map: ORIGINAL, about: 'The sounds from before 1.99.1' }];
export const packOf = id => PACKS.find(k => k.id === id) || PACKS[0];
let pack = PACKS[0];
/* how far into its file a hit lands, in ms, so each pack's hit is heard on the contact: the old attacks were started this early in their own versions */
export const lead = n => pack.id === 'new' ? 27 : n === 'clash' ? 157 : 52;
export const has = n => !!pack.map[n];   // false where this pack is silent
export function setPack(id) { pack = packOf(id); if (effectsRequested) load(); }
/* a few duel sounds in a row, for the pack window. Returns a function that stops them */
export function previewPack(id, done) {
  const k = packOf(id), at = [['draw', 0], ['summon', 800], ['activate', 2000], ['attack', 3300], ['clash', 3900], ['destroy', 4800]]; let off = false, L = [];
  const stop = () => { if (off) return; off = true; for (const s of L) try { s.onended = null; s.stop(); } catch (e) {} };
  fetchAll([...new Set(at.map(([n]) => k.map[n][0]))]).then(() => { if (off) return; const c = ac(), t0 = c.currentTime + .05;
    L = at.map(([n, ms]) => { const [f, rate, gain] = k.map[n]; if (!buf[f]) return null; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[f]; s.playbackRate.value = rate; g.gain.value = vol * gv(n) * gain; s.connect(g); g.connect(out); s.start(t0 + ms / 1000);
      if (self.__sfxLog) self.__sfxLog.push([f, Date.now() + ms, g.gain.value, rate]); return s; }).filter(Boolean);
    const end = L.at(-1); if (end) end.onended = () => { if (!off) { off = true; done(); } }; else { off = true; done(); } }).catch(() => { if (!off) { off = true; done(); } });
  return stop;
}
// Menu sounds (Zack, 2026-12-06: "anytime we are changing screens, clicking buttons, they should just be short, quick, and over, and they need to be
// consistent every time"): one sound per tap (a second menu sound within 250 ms is dropped, so a button's click and the screen change never stack),
// a screen change plays the same click, and every menu sound stops by 0.15 s
const MENU = new Set(['click', 'nav', 'open', 'select', 'toggle', 'back', 'confirm', 'error']), MENU_LEN = .15;
let lastMenu = -1e9;
// bump when a sound file changes, so browsers don't keep playing a saved copy of the old one
const SFX_V = 20;   // 20: no glass breaking in the win sound, and the versus screen has its own hit instead of the sword clash (Zack, 2026-12-27: "we should change the little glass shatter sound effect"). 19: phase, turn, target and flip no longer sound like a mouse click (a player's report, 2026-12-27), and Spells have their own sound; a battle position change keeps the old flip as 'twist'. 18: a lighter draw, a slide and a snap with no thud (a player: "like drawing bricks"). 17: battle, damage, destroy and direct attack hits last longer, with more low end (a player: "soft and light"). 15: negate, return to hand, Life Points gained. 14: the duel set of 2026-12-27.
  // 13: the 1.99.1 set without its deep bass, which rattled small speakers (a player's report, 2026-12-26)
const MUS_V = 12;   // the songs have their own number, so a new sound set doesn't download them again
export async function load() {
  effectsRequested = true;
  if (muted || vol <= 0) return;
  if (effectsLoading && effectsLoading.pack === pack) return effectsLoading.p;
  const p = fetchAll([...new Set(Object.values(pack.map).filter(Boolean).map(m => m[0]))]); effectsLoading = { pack, p };   // only the pack in use is downloaded
  await p;
}
const getting = {}, fetchAll = L => Promise.all(L.map(f => buf[f] || (getting[f] ||= (async () => {
  try { const r = await fetch(`assets/sfx/${f}.mp3?v=${SFX_V}`); if (r.ok) buf[f] = await unpack(await r.arrayBuffer(), ac); } catch (e) {} finally { delete getting[f]; }
})())));
/* a sound must never stop the tap that played it: on phones a closed or closing audio context threw here, and New deck, Move to No banlist and
   Build for did nothing ("AudioContext is closed", a player's report R-1688, 2026-12-13). On an error, drop the context; the next sound makes a fresh one. */
/* A match was found, also while the player is in another tab (a player's report, 2026-12-30: "when you're not in the tab and a match gets found why is there no
   notification sound?"). The game's own audio stays off while its tab is hidden (R-1651), so this one sound plays by itself, outside it: the music can't wake
   with it. It follows Mute, the volume and the menu sounds' volume. Guard: tools/test_match_sound.mjs. */
export function playMatch() {
  if (!document.hidden) return play('match'); const [f, , gain] = MAP.match, v = vol * gv('match') * gain; if (muted || !(v > 0)) return;
  try { const a = new Audio(`assets/sfx/${f}.mp3?v=${SFX_V}`); a.volume = Math.min(1, v); a.play().catch(() => {}); } catch (e) {}
}
export function play(name, o = {}) { try { play0(name, o); } catch (e) { dropCtx(); setTimeout(kick, 0); } }
let lastType = 0;
function play0(name, o = {}) {
  if (pack.id !== 'new' && o.was) name = o.was; if (o.not === pack.id) return;   // was: what the older versions played here; not: a pack whose version was silent here
  if (name === 'type') { lastType = 1 + (lastType + Math.floor(Math.random() * 4)) % 5; name = 'type' + lastType; }   // never the same one twice in a row
  if (pack.map[name] === null || muted || vol <= 0 || gv(name) <= 0) return;
  const now = performance.now(); if (last[name] && now - last[name] < (o.gap || 45)) return;
  const menu = MENU.has(name); if (menu) { if (now - lastMenu < 250) return; lastMenu = now; } last[name] = now;
  const c = ac(), g = c.createGain(); g.connect(out);
  const mp = pack.map[name], lf = mp && lastFile[mp[0]]; if (lf && lf[0] !== name && now - lf[1] < 120) return; if (mp && buf[mp[0]]) { lastFile[mp[0]] = [name, now]; const s = c.createBufferSource(); s.buffer = buf[mp[0]]; s.playbackRate.value = (o.rate || 1) * mp[1]; g.gain.value = vol * gv(name) * (o.gain || 1) * mp[2]; s.connect(g); s.start(); if (menu && s.buffer.duration / s.playbackRate.value > MENU_LEN) { const t0 = c.currentTime; g.gain.setValueAtTime(g.gain.value, t0 + MENU_LEN - .04); g.gain.linearRampToValueAtTime(0.0001, t0 + MENU_LEN); s.stop(t0 + MENU_LEN + .01); } if (self.__sfxLog) self.__sfxLog.push([mp[0], Date.now(), g.gain.value, s.playbackRate.value]); return; }   // __sfxLog: testing only, lays the real sounds onto a recorded clip
}   // a sound that hasn't loaded yet stays silent: the old stand-in was a square-wave beep
/* music never starts before the player's first tap or key, even where the phone or browser would allow it (Zack, 2026-12-08: "the way the game
   has ALWAYS been is music doesnt start until you click something. one track. not multiple."). Replaces the Dec 5 start-on-open. */
let tapped = false;
export function unlock() { tapped = true; if (allOff()) return; const c = ac(); if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') { const go = () => music(mWant); if (c.state === 'running') go(); else c.resume().then(go).catch(() => {}); } }

/* ---------- Music (1.90; playlists since the 1.90 hotfix): menu, duel and tense playlists, and win and lose stings.
   Zack (Dec 5): the single loop "tails off and then just restarts the same song"; he wants "a good handful of tracks... that cycle through
   cleanly". Each m3_ file (game-design's build, playlists.json beside them) is a seamless loop stitched to 150 s or more with no fade at the
   end. A list plays in order and, 3 s before a track ends, crossfades into the next (after the last, back to the first); never loop=true.
   Only the current and next track are kept decoded (about 65 MB each). Switching lists keeps the 1 s crossfade, and each list remembers
   its place, so a new duel starts on the next duel track. Starts only after the first tap where the browser asks for one; own volume
   (Settings > Music) and the master mute. */
const PL = {
  // new duel, low Life Points, win and lose songs, and two for the Deck Builder (1.98.1, Zack, 2026-12-22). The old menu, duel, boss and m2_ files stay
  // one release for open older copies
  menu: [],   // the 14 menu songs (js/songs.js) in a random order, minus the ones the player turned off: setMenuSongs below
  deck: ['m5_deck1', 'm5_deck2'],
  duel: ['m5_duel1', 'm5_duel2', 'm5_duel3', 'm5_duel4'],
  tense: ['m5_low1', 'm5_low2'],
  // the Gauntlet (Zack, 2026-12-15: the 16-bit RPG pack, CC0 by HydroGene): a map and a duel track per stage that build up stage by stage,
  // a boss track per stage, the Card Shop and Arcade, and the run's end. Each file is the pack's intro plus its loop, stitched to 150 s or more
  gmap0: ['g16_map1'], gmap1: ['g16_map2'], gmap2: ['g16_map3'], gduel0: ['g16_duel1'], gduel1: ['g16_duel2'], gduel2: ['g16_duel3'],
  gboss0: ['g16_boss1'], gboss1: ['g16_boss2'], gboss2: ['g16_boss3'], gshop: ['g16_shop'], garcade: ['g16_arcade'], gchamp: ['g16_champ'], gover: ['g16_over'],
  // the Shadow Realm (Zack, 2026-12-27): five moods with two map and two duel tracks each, taking turns; the start and draft, shops and rest stops, bosses and the final boss share theirs
  ...Object.fromEntries(['dark', 'ancient', 'calm', 'wild', 'toon'].flatMap(k => ['map', 'duel'].map(t => [`sr_${k}_${t}`, [`sr_${k}_${t}`, `sr_${k}_${t}2`]]))), sr_camp: ['sr_camp2', 'sr_camp', 'sr_camp3'], sr_rest: ['sr_rest'],
  // the Road to Nationals: three map songs a stage that run into each other on the beat (JOIN), and the opening's song
  rn_title: ['rn_title'], ...Object.fromEntries(['locals', 'regionals', 'nationals'].map((k, i) => [`rnmap${i}`, ['', '2', '3'].map(n => `rn_${k}_map${n}`)])), gboss_sr: ['sr_boss'], gboss_srf: ['sr_final_boss'],
}, MUS = { win: 'm5_win', lose: 'm5_lose' }, mpos = {}, mbuf = {}, mreq = {}, mfail = {}, XF = 3,
/* where one song hands over to the next on the beat: [the second it starts to leave, the second the next one starts from, how long both play]. Any other pair uses the plain 3 s crossfade at the end */
JOIN = { 'rn_locals_map>rn_locals_map2': [140.938, 8.332, 5.217], 'rn_locals_map2>rn_locals_map3': [130.94, .064, 5.217], 'rn_locals_map3>rn_locals_map': [130.498, 13.112, 5.217],
  'rn_regionals_map>rn_regionals_map2': [132.058, 1.373, 4.8], 'rn_regionals_map2>rn_regionals_map3': [116.574, 9.753, 4.8], 'rn_regionals_map3>rn_regionals_map': [124.956, 4.855, 4.8],
  'rn_nationals_map>rn_nationals_map2': [129.288, .926, 4.616], 'rn_nationals_map2>rn_nationals_map3': [127.847, 8.253, 4.615], 'rn_nationals_map3>rn_nationals_map': [128.254, 9.282, 4.615] };
const mjoin = x => { const j = JOIN[x.file + '>' + mnext(x.name)]; return j && x.zero + j[0] > ctx.currentTime + 1 ? { at: x.zero + j[0], off: j[1], len: j[2] } : { at: x.end - XF, off: 0, len: XF }; };
let mvol = 0.5, mOut = null, mWant = null, mCur = null, mLoading = null, mTimer = 0;   // mCur: { name, file, src, g, end, next }
/* one song at a time, always (Zack, 2026-12-08: "still playing double music PLEASE fix"): LIVE holds every music source this page started.
   A new song fades out anything still in it; a second open copy of the game (an old page the phone kept alive) goes quiet when this
   one starts a song; the music pauses while the app is in the background and picks up again when it's back. */
const LIVE = new Set(), MID = Math.random().toString(36).slice(2);
function mhush(fade = .4) { clearTimeout(mTimer); for (const x of [...LIVE]) { mstop(x, fade); LIVE.delete(x); } mCur = null; }
let mbc = null; try { mbc = new BroadcastChannel('lrplay-music'); mbc.onmessage = e => { if (e.data && e.data.id !== MID && (mCur || LIVE.size)) mhush(.2); }; } catch (e) {}
const mclaim = () => { try { mbc && mbc.postMessage({ id: MID }); } catch (e) {} try { localStorage.setItem('lrplay:musicOwner', MID + ':' + Date.now()); } catch (e) {} };
addEventListener('storage', e => { if (e.key === 'lrplay:musicOwner' && e.newValue && !e.newValue.startsWith(MID) && (mCur || LIVE.size)) mhush(.2); });
/* the real double (Zack, 2026-12-08): the game restarts itself (after sign-in to load the account, Restart on an update) while a song plays,
   and on iPhones the old page's song kept playing under the restarted page's. Everything goes silent and the audio closes before any
   restart or page change. */
export function silence() {
  clearTimeout(mTimer); mWant = null;
  for (const x of [...LIVE]) { try { x.src.onended = null; x.src.stop(); } catch (e) {} LIVE.delete(x); } mCur = null;
  try { if (mOut) mOut.gain.value = 0; } catch (e) {}
  // let go of the context at once (a second call, pagehide after beforeunload, found it mid-close and Chrome logged "AudioContext is closed")
  try { if (ctx) { const c = ctx; ctx = null; mOut = null; if (c.state !== 'closed') c.suspend().then(() => c.close(), () => {}).then(null, () => {}); } } catch (e) {}
}
for (const ev of ['pagehide', 'beforeunload']) addEventListener(ev, () => silence());
// a page the phone brings back from memory gets a fresh audio setup (the old one was closed above); sound starts again on the next tap
addEventListener('pageshow', e => { if (e.persisted && ctx && ctx.state === 'closed') { ctx = null; mOut = null; } });
document.addEventListener('visibilitychange', () => { if (!ctx || ctx.state === 'closed') return;
  if (document.hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); }
  else if (tapped && !allOff() && ctx.state !== 'running') ctx.resume().then(() => { if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') music(mWant); }).catch(() => {}); });
function mnode() { const c = ac(); if (!mOut) { mOut = c.createGain(); mOut.gain.value = muted ? 0 : mvol * .9; mOut.connect(c.destination); } return c; }
/* a visit starts on a menu song that wasn't among the last six heard, so coming back never opens with the same song (Zack, 2026-12-22: "make the
   first music they hear when coming onto the site different every time so it doesnt get stale") */
const MLAST = 'lrplay:menuSong', heard = () => { try { return (localStorage.getItem(MLAST) || '').split(','); } catch (e) { return []; } };
const mopen = () => { const L = mround(), h = heard(), i = L.findIndex(f => !h.includes(f)); if (i > 0) L.unshift(...L.splice(i, 1)); return L; };
/* The menu songs play in a random order and blend into each other (Zack, 2026-12-24: "just like shuffles all the songs totally randomly"). Every song
   plays once before any plays again, and never the same one twice in a row; when a round is nearly over the next one is shuffled onto the end. */
let mOff = new Set(songsOff());
const mround = last => { const L = SONGS.map(s => s.id).filter(f => !mOff.has(f)); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } if (L.length > 1 && L[0] === last) L.push(L.shift()); return L; };
const mfill = name => { const L = PL[name]; if (name === 'menu' && L.length && (mpos.menu || 0) + 1 >= L.length) L.push(...mround(L[L.length - 1])); return L; };
export function setMenuSongs(off) {
  mOff = new Set(songsOff(off)); const x = mCur && mCur.name === 'menu' ? mCur : null;
  const keep = x && !mOff.has(x.file); PL.menu = keep ? [x.file, ...mround(x.file).filter(f => f !== x.file)] : mopen(); mpos.menu = 0;
  if (keep) return relink(x);   // the song playing now carries on, with a new one lined up after it
  if (x) { mhush(1); if (PL.menu.length) music('menu'); } else if (mWant === 'menu' && !mCur) resumeMusic();
}
// hear one song from the list (it repeats until it is stopped), then null goes back to the menu's own order
export function previewSong(id) { if (id) { if (mCur && mCur.name === 'pick') mhush(.4); PL.pick = [id]; mpos.pick = 0; music('pick', .4); } else if (mWant === 'pick') music('menu'); }
PL.menu = mopen();
const mfile = name => PL[name] ? PL[name][(mpos[name] = mpos[name] || 0) % PL[name].length] : MUS[name];
const mnext = name => { const L = mfill(name); return L[((mpos[name] || 0) + 1) % L.length]; };
/* Songs are held in memory unpacked, 45 to 75 MB each at full size, and two were held at once: enough for an iPhone to close or reload the page
   (Zack, 2026-12-25). Phones unpack them at 32 kHz, a third less with nothing a phone plays lost, and the next song waits until it is nearly due. */
const SMALL = !!self.matchMedia?.('(pointer: coarse)').matches, LEAD = 25;
function unpack(ab, own = mnode) {
  if (SMALL) try { const O = self.OfflineAudioContext; if (O) { const keep = ab.slice(0); return new O(2, 1, 32000).decodeAudioData(ab).catch(() => own().decodeAudioData(keep)); } } catch (e) {}
  return own().decodeAudioData(ab);
}
function mload(f) {
  if (!f) return Promise.resolve(null);   // every menu song turned off
  if (mbuf[f]) return Promise.resolve(mbuf[f]);
  return mreq[f] || (mreq[f] = fetch(`assets/music/${f}.mp3?v=${MUS_V}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(ab => { mTrace?.('song unpacking'); return unpack(ab); }).then(b => { mTrace?.('song unpacked'); delete mreq[f]; return (mbuf[f] = b); })
    .catch(() => { delete mreq[f]; return null; }));   // no music, the game still plays
}
// keep only what can play next: the stings, the playing track and the one after it, and the track the game is waiting to start
function mprune() {
  const keep = new Set([MUS.win, MUS.lose]);
  if (mCur) { keep.add(mCur.file); if (mCur.next) keep.add(mCur.next.file); if (PL[mCur.name]) keep.add(mnext(mCur.name)); }
  if (mWant) keep.add(mfile(mWant));
  for (const f of Object.keys(mbuf)) if (!keep.has(f)) delete mbuf[f];
}
export function loadMusic() {
  musicRequested = true;
  if (muted || mvol <= 0) return Promise.resolve();
  if (mLoading) return mLoading;
  // the first menu track first, so the first tap starts it at once; where the browser allows sound before a tap (returning Chrome
  // visitors, the installed app), it starts on its own (Zack, Dec 5: menu music "starts like right when the game opens")
  mLoading = mload(mfile(mWant && PL[mWant] ? mWant : 'menu')).then(() => {
    const c = mnode(), go = () => { if (tapped && mWant && !mCur && mWant !== 'win' && mWant !== 'lose') music(mWant); };
    if (tapped && !document.hidden) { if (c.state !== 'running') c.resume().then(go).catch(() => {}); else go(); }
  }).then(() => Promise.all([mload(MUS.win), mload(MUS.lose)]));
  return mLoading;
}
function mstop(x, fade) {
  if (!x) return; const t = ctx.currentTime;
  if (x.next) { const y = x.next; x.next = null; try { y.src.onended = null; y.g.gain.cancelScheduledValues(t); y.g.gain.setValueAtTime(y.g.gain.value, t); y.g.gain.linearRampToValueAtTime(0, t + fade); y.src.stop(t + fade + .05); } catch (e) {} }
  try { x.src.onended = null; x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(x.g.gain.value, t); x.g.gain.linearRampToValueAtTime(0, t + fade); x.src.stop(t + fade + .05); } catch (e) {}
}
function mplay(name, file, b, at, fade, from = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), sting = !PL[name]; s.buffer = b; s.connect(g); g.connect(mOut);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + (sting ? .05 : fade));
  const off = !sting && self.__musSkip ? Math.max(0, (JOIN[file + '>' + mnext(name)]?.[0] ?? b.duration) - self.__musSkip) : from;   // test hook: start near the end to hear the joins
  s.start(at, off);
  const x = { name, file, src: s, g, end: at + b.duration - off, zero: at - off, next: null };   // zero: when this song's first second would have been
  LIVE.add(x); s.addEventListener('ended', () => LIVE.delete(x));
  // a track that ends with nothing after it (a sting, or the next file failed to load): clear it, and a playlist tries its next track
  // the next track is already playing when the hand-over timer runs late (a phone's dimmed screen or background slows timers, the audio
  // clock doesn't): hand over to it here instead of starting a second track on top (Zack, 2026-12-08: "music is playing twice on phones")
  s.onended = () => { if (mCur !== x) return; if (x.next) { const y = x.next; clearTimeout(mTimer); mpos[name]++; mCur = y; mlog(y); mprune(); mchain(y); return; }
    mCur = null; if (!sting && mWant === name) { mpos[name]++; music(name); } };
  return x;
}
function mlog(x) { if (x.name === 'menu') try { localStorage.setItem(MLAST, [x.file, ...heard().filter(f => f && f !== x.file)].slice(0, 6).join()); } catch (e) {} if (self.__sfxLog) self.__sfxLog.push(['music:' + x.file, Date.now(), mOut.gain.value, PL[x.name] ? 1 : 0]); }
// line up the next track in the audio clock, so the 3 s crossfade lands on time even when a background tab slows timers down
function relink(x) {   // line up another song after x: the one waiting is dropped
  const y = x.next, t = ctx.currentTime; clearTimeout(mTimer); x.next = null; if (y) { LIVE.delete(y); try { y.src.onended = null; y.src.stop(); } catch (e) {} try { x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(1, t); } catch (e) {} }
  mprune(); mchain(x);
}
let mLazy = 0;
function mchain(x) {
  const id = x.link = (x.link || 0) + 1, wait = mjoin(x).at - ctx.currentTime - LEAD; clearTimeout(mLazy);
  if (wait > 1) mLazy = setTimeout(() => { if (mCur === x && x.link === id && ctx && ctx.state !== 'closed') mline(x, id); }, wait * 1000); else mline(x, id);
}
function mline(x, id) {
  const nf = mnext(x.name);
  mload(nf).then(b => {
    if (mCur !== x || x.link !== id || !b || !ctx || ctx.state === 'closed') return;   // the context was dropped after a sound error: starting a track on it threw 'AudioContext is closed' (R-1730, R-1731)
    const j = mjoin(x), at = Math.max(ctx.currentTime + .1, j.at);
    x.g.gain.setValueAtTime(1, at); x.g.gain.linearRampToValueAtTime(0, at + j.len); if (j.off) try { x.src.stop(at + j.len + .1); } catch (e) {}
    const y = mplay(x.name, nf, b, at, j.len, j.off); x.next = y;
    clearTimeout(mTimer);
    mTimer = setTimeout(() => { if (mCur !== x) return; x.src.onended = null; mpos[x.name]++; mCur = y; mlog(y); mprune(); mchain(y); }, Math.max(0, (at - ctx.currentTime) * 1000));
  });
}
// music('menu' | 'deck' | 'duel' | 'tense' | null): crossfade to that playlist; 'win' / 'lose' stop the music and play the sting once
export function music(name, fade = 1) {
  mWant = name;
  // A gesture or screen change can request a song before the startup preload.
  // Keep the latest playlist but don't fetch it while the channel is silent.
  if (muted || mvol <= 0) {
    if (mCur && mCur.name !== name) mhush(0);
    return;
  }
  if (!tapped || !ctx || ctx.state !== 'running') return;   // before the first tap: unlock() starts it
  if (mCur && mCur.name === name) return;
  mnode();
  if (mCur) { if (PL[mCur.name]) mpos[mCur.name]++; clearTimeout(mTimer); mstop(mCur, fade); mCur = null; }
  if (!name || (PL[name] && !PL[name].length)) return;
  const file = mfile(name), b = mbuf[file];
  /* a track that failed to load (a dropped connection, a half-finished deploy) tries again after a short wait, up to 4 times, instead of
     staying silent until you leave the screen and come back (Zack, 2026-12-16: "needs to be consistent") */
  if (!b) { mload(file).then(got => { if (mWant !== name || mCur) return; const go = () => { if (mWant === name && !mCur && ctx && ctx.state === 'running') music(name, fade); };
    if (got) { delete mfail[file]; return go(); } mfail[file] = (mfail[file] || 0) + 1; if (mfail[file] <= 4) setTimeout(go, 1500 * mfail[file]);
    else if (PL[name]) setTimeout(() => { if (mWant === name && !mCur && !document.hidden) { mpos[name]++; delete mfail[file]; } go(); }, 15000); }); return; }   // still nothing (a phone with no signal): the next track in 15 s, not silence for good (R-2183)
  for (const o of [...LIVE]) { mstop(o, fade); LIVE.delete(o); }   // nothing left over keeps playing under the new song
  mTrace?.('song starting');
  const x = mplay(name, file, b, ctx.currentTime, fade); mCur = x; mlog(x); mprune(); mclaim();
  if (PL[name]) mchain(x); mTrace?.('song started');
}
export function musicNow() { return mWant; }
const BOSSL = [0, 1, 2].map(i => PL['gboss' + i]); export function calmBoss(on) { for (const i of [0, 1, 2]) PL['gboss' + i] = on ? PL['gduel' + i] : BOSSL[i]; }   // on: the stage's duel song in place of the boss song
let mTrace = null; export function trace(f) { mTrace = f; }   // names each step of starting a song while a Gauntlet boss screen opens (js/gauntlet.js bossOpening)
function resumeMusic() {
  if (muted || mvol <= 0) return;
  if (musicRequested) loadMusic();
  if (tapped && !document.hidden && mWant && PL[mWant] && !mCur) unlock();
}
export function setMusicVolume(v) {
  const silent = mvol <= 0;
  mvol = v;
  if (mOut) mOut.gain.value = muted ? 0 : mvol * .9;
  settle();
  if (silent && v > 0) resumeMusic();
}

/* Welcome screen TV sounds (visual-design's round 7 room, Zack OK'd 2026-12-06): made here, no files. 'on' is a low thump and a burst of
   static as the TV switches on, played only when sound is already allowed (a first visit on the web has had no tap yet); 'click' is a
   click, a rising tone and static as the player goes in. Follows mute, the master volume and the menu volume. */
export function tv(kind) {
  if (muted || vol <= 0 || gvol.menu <= 0) return;
  if (kind === 'rew') return tvRew(arguments[1] || 2.4, arguments[2]);
  try { const A = ac(); if (kind === 'on' && A.state !== 'running') return; const n = A.currentTime, on = kind === 'on', k = vol * gvol.menu, st = n + (on ? .3 : 0);
    const b = A.createBuffer(1, A.sampleRate * .6, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = A.createBufferSource(); ns.buffer = b; const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = on ? 3200 : 5200;
    const g = A.createGain(); g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(.12 * k, n + (on ? .35 : .02)); g.gain.exponentialRampToValueAtTime(.0001, n + (on ? 1.1 : .45));
    ns.connect(bp).connect(g).connect(out); ns.start(st);
    const o = A.createOscillator(), og = A.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(on ? 70 : 180, st); o.frequency.exponentialRampToValueAtTime(on ? 38 : 900, n + (on ? .6 : .5));
    og.gain.setValueAtTime(.3 * k, n); og.gain.exponentialRampToValueAtTime(.0001, n + (on ? .75 : .55)); o.connect(og).connect(out); o.start(st); o.stop(n + 1.2); } catch (e) {}
}
/* The loading screen's VHS rewind (Zack, 2026-12-06): a tape whine that speeds up with a flutter, hiss, and a clunk as it stops.
   Made here, no file. Plays only when sound is already allowed, or from the moment the player first taps during loading. */
let rewOn = false;
function tvRew(dur, tap) {
  try { const A = ac(); if (A.state !== 'running') { if (tap && dur > .7) A.resume().then(() => tvRew(dur - .12)).catch(() => {}); return; } if (rewOn) return; rewOn = true; setTimeout(() => { rewOn = false; }, dur * 1000);
    const n = A.currentTime, k = vol * gvol.menu, e = n + dur, bus = A.createGain(); bus.gain.setValueAtTime(.0001, n); bus.gain.linearRampToValueAtTime(1, n + .12); bus.gain.setValueAtTime(1, e - .08); bus.gain.linearRampToValueAtTime(.0001, e); bus.connect(out);
    const b = A.createBuffer(1, Math.ceil(A.sampleRate * dur), A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = A.createBufferSource(); ns.buffer = b; const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(700, n); bp.frequency.exponentialRampToValueAtTime(3400, n + dur * .7); bp.frequency.exponentialRampToValueAtTime(1500, e);
    const ng = A.createGain(); ng.gain.value = .1 * k; ns.connect(bp).connect(ng).connect(bus); ns.start(n); ns.stop(e);
    const o = A.createOscillator(), og = A.createGain(), lp = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, n); o.frequency.exponentialRampToValueAtTime(620, n + dur * .7); o.frequency.exponentialRampToValueAtTime(260, e);
    lp.type = 'lowpass'; lp.frequency.value = 1800; og.gain.value = .035 * k; o.connect(lp).connect(og).connect(bus); o.start(n); o.stop(e);
    const l = A.createOscillator(), lg = A.createGain(); l.frequency.setValueAtTime(11, n); l.frequency.linearRampToValueAtTime(26, n + dur * .7); lg.gain.value = .45; l.connect(lg).connect(bus.gain); l.start(n); l.stop(e);
    const c = A.createOscillator(), cg = A.createGain(); c.type = 'sine'; c.frequency.setValueAtTime(120, e - .02); c.frequency.exponentialRampToValueAtTime(45, e + .12); cg.gain.setValueAtTime(.0001, n); cg.gain.setValueAtTime(.28 * k, e - .02); cg.gain.exponentialRampToValueAtTime(.0001, e + .16); c.connect(cg).connect(out); c.start(e - .02); c.stop(e + .2); } catch (e) { rewOn = false; }
}
