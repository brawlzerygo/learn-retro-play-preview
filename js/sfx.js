/* Learn Retro Play: sound effects. Original sounds in assets/sfx/<name>.mp3 (made for this game); until a file exists,
 a short synthesized stand-in plays so every action still has a sound. */
const NAMES = ['click', 'nav', 'hover', 'deal', 'draw', 'place', 'set', 'flip', 'summon', 'synchro', 'activate', 'chain', 'resolve', 'attack', 'hit', 'destroy', 'lp', 'heal', 'turn', 'phase', 'win', 'lose', 'shuffle', 'error', 'coin', 'clash', 'direct', 'trap', 'dice', 'wheel', 'pack', 'tribute', 'special', 'negate', 'gy', 'select', 'open', 'toggle', 'back', 'confirm', 'levelup'];
// Keep sound muted when testing (Zack, 2026-12-05: "when testing, all audio should be muted for me so i dont hear it"): on localhost,
// 127.0.0.1 or in an automated browser (navigator.webdriver) the game makes no sound, whatever Settings say, unless the address has ?sound=1.
// The live and preview sites are unaffected. Guard: tools/test_silent.mjs.
export function testSilent(loc = globalThis.location, nav = globalThis.navigator) {
  try {
    const h = loc && loc.hostname, test = h === 'localhost' || h === '127.0.0.1' || !!(nav && nav.webdriver === true);
    return test && new URLSearchParams(loc ? loc.search : '').get('sound') !== '1';
  } catch (e) { return false; }
}
export const TEST_SILENT = testSilent();
let ctx = null, vol = 0.7, muted = TEST_SILENT; const buf = {}, last = {};
let out = null;   // every sound goes through one limiter, so sounds that land together (attack, clash, shatter, LP) never clip (Zack, 2026-11-30: "the battle sounds peaked")
function ac() { if (ctx && ctx.state === 'closed') dropCtx();   // closed by silence(): start a fresh one
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); watchCtx(ctx); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.knee.value = 6; c.ratio.value = 12; c.attack.value = 0.002; c.release.value = 0.2; const m = ctx.createGain(); m.gain.value = 0.85; c.connect(m); m.connect(ctx.destination); out = c; }
  /* never in the background: a sound played while the app is hidden (an online opponent's move) woke the suspended audio, and the music played with Chrome closed (a player's report R-1651, 2026-12-12) */
  if (document.hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); } else if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }   // .catch: 'Closed before resume completed' (R-1702)
/* Music that stopped and never came back (a player's report R-2183, 2026-12-21, on a phone). Two ways: a sound error dropped the audio
   context but its song stayed marked as playing, so nothing started it again; and iPhones pause the audio as 'interrupted' (a call, Siri,
   headphones), which only 'suspended' was checked for. A dropped context now takes its song with it, and the music picks up again. */
function dropCtx() { const c = ctx; clearTimeout(mTimer); LIVE.clear(); ctx = out = mOut = mCur = null; try { if (c && c.state !== 'closed') c.close().catch(() => {}); } catch (e) {} }
function kick() { if (tapped && !document.hidden && !muted && mvol > 0 && PL[mWant] && !mCur) unlock(); }
function watchCtx(c) { c.onstatechange = () => { if (c !== ctx || c.state === 'closed' || document.hidden || !tapped) return; if (c.state === 'running') kick(); else c.resume().catch(() => {}); }; }
let effectsRequested = false, effectsLoading = null, musicRequested = false;
export function setVolume(v) {
  vol = v;
  if (effectsRequested && !effectsLoading && !muted && vol > 0) load();
}
// Per-type volumes (a player's ask, Dec 4): each sound belongs to one group; played volume = master x group
const GROUP_OF = { click: 'menu', nav: 'menu', hover: 'menu', error: 'menu', dice: 'menu', wheel: 'menu', pack: 'menu', select: 'menu', open: 'menu', toggle: 'menu', back: 'menu', confirm: 'menu', levelup: 'menu',
  tribute: 'card', special: 'card', gy: 'card', negate: 'effect',
  draw: 'card', deal: 'card', place: 'card', set: 'card', flip: 'card', summon: 'card', synchro: 'card', shuffle: 'card',
  activate: 'effect', chain: 'effect', trap: 'effect', resolve: 'effect', heal: 'effect' };   // everything else (attack, hit, destroy, LP, turn, phase, coin, win, lose): battle
const gvol = { menu: 1, card: 1, effect: 1, battle: 1 };
export function setGroupVolume(g, v) { if (g in gvol) gvol[g] = v; }
const gv = name => gvol[GROUP_OF[name] || 'battle'];
export function setMuted(m) {
  const wasMuted = muted;
  muted = !!m || TEST_SILENT;
  if (mOut) mOut.gain.value = muted ? 0 : mvol * .9;
  if (wasMuted && !muted) {
    if (effectsRequested) load();
    resumeMusic();
  }
}
export function isMuted() { return muted; }
// Tabletop set for the duel (Zack, 2026-11-24, picked from four styles: real card sounds with a light touch of magic; tools/make_sfx_samples.mjs, the t_ files);
// the menu click, screen change and hover are Tabletop too (Zack picked the A options, 2026-11-24: t_click, t_nav, t_hover);
// LP, phase, hits and the win/lose stingers keep the Broadcast b_ sounds. [file, playback rate, gain]
const MAP = { click: ['t_click', 1, .8], nav: ['t_nav', 1, .7], hover: ['t_tick1', 1, .45], deal: ['t_draw', 1.1, .55], draw: ['t_draw', 1, .8], place: ['t_place', 1, .9], set: ['t_place', .92, .85], flip: ['b_flip', 1, .8],
  summon: ['t_summon', 1, .9], synchro: ['t_summon', .88, 1], activate: ['t_activate', 1, .85], chain: ['t_activate', 1.08, .75], resolve: ['b_flip', 1.15, .5],
  attack: ['t_attack', 1, .9], hit: ['b_hit', 1, .8], destroy: ['t_destroy', 1, .9], lp: ['b_lp', 1, .55], turn: ['t_turn', 1, .8], phase: ['b_phase', 1, .55], win: ['b_win', 1, .8], lose: ['b_lose', 1, .7], shuffle: ['t_draw', .85, .5], error: ['t_tick1', .6, .6] };
// Sounds that match the moment (Zack, 2026-11-30: "the coin flip needs to sound like a coin, battling needs to sound like swords clanking...
// the sfx need to be relevant to whats happening"; the knocking turn sound is gone): the v_ files from tools/make_sfx_v3.mjs
Object.assign(MAP, { coin: ['v_coin', 1, .9], attack: ['v_attack', 1, .85], clash: ['v_clash', 1, .9], direct: ['v_direct', 1, .9], hit: ['v_direct', 1, .8], destroy: ['v_destroy', 1, .85],
  activate: ['v_spell', 1, .8], trap: ['v_trap', 1, .9], chain: ['v_chain', 1, .85], synchro: ['v_synchro', 1, .9], lp: ['v_lp', 1, .5], heal: ['v_heal', 1, .7], shuffle: ['v_shuffle', 1, .7],
  dice: ['v_dice', 1, .9], wheel: ['v_wheel', 1, .5], pack: ['v_pack', 1, .85], turn: ['v_turn', 1, .75], draw: ['v_draw', 1, .8], deal: ['v_draw', 1.1, .55], phase: ['v_phase', 1, .55] });   // draw B and phase A (Zack's picks, 2026-11-30)
// The epic set (Zack, 2026-11-30: "this is a tcg with attacking, battle, monsters, warriors, dragons... we need more epic sounding sfx across
// the board"): the e_ files from tools/make_sfx_v4.mjs, for every duel moment; the menus keep their clicks
Object.assign(MAP, { draw: ['e_draw', 1, .7], deal: ['e_draw', 1.1, .5], place: ['e_place', 1, .6], set: ['e_set', 1, .75], flip: ['e_flip', 1, .7], summon: ['e_summon', 1, .9],
  synchro: ['e_synchro', 1, 1], activate: ['e_spell', 1, .8], trap: ['e_trap', 1, .85], chain: ['e_chain', 1, .8], resolve: ['e_resolve', 1, .5], attack: ['e_attack', 1, .6],
  clash: ['e_clash', 1, .7], direct: ['e_direct', 1, .7], hit: ['e_direct', 1, .6], destroy: ['e_destroy', 1, .75], lp: ['e_lp', 1, .5], heal: ['e_heal', 1, .7], turn: ['e_turn', 1, .8],
  phase: ['e_phase', 1, .5], coin: ['e_coin', 1, .9], win: ['e_win', 1, .85], lose: ['e_lose', 1, .8], shuffle: ['e_shuffle', 1, .7], dice: ['e_dice', 1, .9], pack: ['e_pack', 1, .85] });
// The clean set replaces the epic one (Zack, 2026-11-30: "stop with the 'epic' sounds they sound out of place. we need mechanical sensible
// sfx, that represent what is happening on the field, not too overdone, not too flashy, but clean and sensible"): real card sounds for card
// moves, a card snap with a short shimmer for summons, a whoosh then one clean hit for attacks (c_ files, tools/make_sfx_v5.mjs). Draw and
// phase go back to his earlier picks (v_draw, v_phase). Attack is option A, blade slash (Zack, 2026-11-30: "I like A"; tools/make_sfx_attack.mjs).
Object.assign(MAP, { draw: ['v_draw', 1, .8], deal: ['v_draw', 1.1, .55], phase: ['v_phase', 1, .55], place: ['c_place', 1, .7], set: ['c_set', 1, .7],
  flip: ['c_flip', 1, .7], summon: ['c_summon', 1, .75], synchro: ['c_synchro', 1, .8], activate: ['c_spell', 1, .65], trap: ['c_trap', 1, .75],
  chain: ['c_chain', 1, .7], resolve: ['c_resolve', 1, .4], attack: ['c_atk', 1, .6], clash: ['c_clash', 1, .75], direct: ['c_direct', 1, .8],
  hit: ['c_direct', 1, .6], destroy: ['c_destroy', 1, .65], lp: ['c_lp', 1, .35], heal: ['c_heal', 1, .55], turn: ['c_turn', 1, .65],
  coin: ['c_coin', 1, .85], win: ['c_win', 1, .75], lose: ['c_lose', 1, .7], shuffle: ['c_shuffle', 1, .65], dice: ['c_dice', 1, .8], pack: ['c_pack', 1, .75] });
// The 1.90 set (Zack picked every sound across three demo rounds, 2026-12-05; game-design's spec sound-and-music-190.md): x_ files, already
// leveled, so they play at one gain. Cards sound like cards, battles like swords, summons hit hard (Tribute and Synchro harder). The limiter stays.
for (const n of ['activate', 'attack', 'back', 'chain', 'clash', 'click', 'coin', 'confirm', 'deal', 'destroy', 'dice', 'direct', 'draw', 'error', 'flip', 'gy', 'heal', 'hover',
  'levelup', 'lp', 'negate', 'open', 'phase', 'place', 'resolve', 'select', 'set', 'shuffle', 'special', 'summon', 'synchro', 'toggle', 'trap', 'tribute', 'turn']) MAP[n] = ['x_' + n, 1, .8];
Object.assign(MAP, { nav: ['x_click', 1, .8], hit: ['x_direct', 1, .7], hover: ['x_hover', 1, .45] });
// Snappy card sounds back for draws and plays (a player's report I-1444, 2026-12-09: the 1.90 x_ draw, deal, place and Set files are long, hissy
// slides, about 0.1 to 0.3 s to peak and up to 1 s long, so they read as static shuffle noise): draw and deal go back to v_draw, place and Set
// to c_place and c_set (the Nov 30 picks, a sharp snap that peaks in about 30 ms). They are quieter files than the x_ set, so they play at full gain.
Object.assign(MAP, { draw: ['v_draw', 1, 1], deal: ['v_draw', 1.1, .7], place: ['c_place', 1, 1], set: ['c_set', 1, 1] });
// Life Points dropping (Zack, 2026-12-07: "a minus life point animation in the middle of the screen and a sound effect"): a quick counter roll ending on a soft thud (tools: made from code, no samples)
MAP.lpdrain = ['x_lpdrain', 1, .55];
// Menu sounds (Zack, 2026-12-06: "anytime we are changing screens, clicking buttons, they should just be short, quick, and over, and they need to be
// consistent every time"): one sound per tap (a second menu sound within 250 ms is dropped, so a button's click and the screen change never stack),
// a screen change plays the same click, and every menu sound stops by 0.15 s
const MENU = new Set(['click', 'nav', 'open', 'select', 'toggle', 'back', 'confirm', 'error']), MENU_LEN = .15;
let lastMenu = -1e9;
// bump when a sound file changes, so browsers don't keep playing a saved copy of the old one
const SFX_V = 11;   // 11: new addresses after the Gauntlet tracks first reached the preview half-deployed (2026-12-16)
export async function load() {
  effectsRequested = true;
  if (muted || vol <= 0) return;
  if (effectsLoading) return effectsLoading;
  const files = [...new Set(Object.values(MAP).map(m => m[0]))];
  effectsLoading = Promise.all(files.map(async f => {
    try { const r = await fetch(`assets/sfx/${f}.mp3?v=${SFX_V}`); if (!r.ok) return; buf[f] = await ac().decodeAudioData(await r.arrayBuffer()); } catch (e) { /* the synthesized stand-in plays */ }
  }));
  await effectsLoading;
}
// synthesized stand-ins: [type, start freq, end freq, length, gain]
const SYN = { click: ['square', 1900, 1500, .028, .12], nav: ['square', 1250, 950, .035, .14], hover: ['square', 2400, 2400, .012, .035], deal: ['noise', 0, 0, .06, .25], draw: ['noise', 0, 0, .09, .3],
  place: ['noise', 0, 0, .12, .45], set: ['noise', 0, 0, .1, .35], flip: ['triangle', 500, 900, .1, .25], summon: ['sawtooth', 220, 660, .35, .22], synchro: ['sawtooth', 160, 990, .7, .26],
  activate: ['square', 520, 880, .18, .14], chain: ['square', 660, 990, .2, .14], resolve: ['triangle', 880, 440, .18, .18], attack: ['sawtooth', 300, 90, .25, .25], hit: ['noise', 0, 0, .25, .55],
  destroy: ['noise', 0, 0, .4, .5], lp: ['triangle', 600, 300, .25, .2], heal: ['sine', 500, 900, .3, .2], turn: ['sine', 440, 660, .35, .2], phase: ['sine', 660, 660, .12, .12],
  win: ['triangle', 440, 1320, 1.0, .25], lose: ['sawtooth', 330, 110, 1.0, .2], shuffle: ['noise', 0, 0, .5, .2], error: ['square', 200, 160, .15, .12] };
/* a sound must never stop the tap that played it: on phones a closed or closing audio context threw here, and New deck, Move to No banlist and
   Build for did nothing ("AudioContext is closed", a player's report R-1688, 2026-12-13). On an error, drop the context; the next sound makes a fresh one. */
export function play(name, o = {}) { try { play0(name, o); } catch (e) { dropCtx(); setTimeout(kick, 0); } }
function play0(name, o = {}) {
  if (muted || vol <= 0 || gv(name) <= 0) return;
  const now = performance.now(); if (last[name] && now - last[name] < (o.gap || 45)) return;
  const menu = MENU.has(name); if (menu) { if (now - lastMenu < 250) return; lastMenu = now; } last[name] = now;
  const c = ac(), g = c.createGain(); g.connect(out);
  const mp = MAP[name]; if (mp && buf[mp[0]]) { const s = c.createBufferSource(); s.buffer = buf[mp[0]]; s.playbackRate.value = (o.rate || 1) * mp[1]; g.gain.value = vol * gv(name) * (o.gain || 1) * mp[2]; s.connect(g); s.start(); if (menu && s.buffer.duration / s.playbackRate.value > MENU_LEN) { const t0 = c.currentTime; g.gain.setValueAtTime(g.gain.value, t0 + MENU_LEN - .04); g.gain.linearRampToValueAtTime(0.0001, t0 + MENU_LEN); s.stop(t0 + MENU_LEN + .01); } if (self.__sfxLog) self.__sfxLog.push([mp[0], Date.now(), g.gain.value, s.playbackRate.value]); return; }   // __sfxLog: testing only, lays the real sounds onto a recorded clip
  const [type, f0, f1, len, gain] = SYN[name] || SYN.click; const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * vol * gv(name) * (o.gain || 1)), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (type === 'noise') {
    const n = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(); s.buffer = n; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'hit' || name === 'destroy' ? 900 : 2600; s.connect(f); f.connect(g); s.start(t);
  } else { const o2 = c.createOscillator(); o2.type = type; o2.frequency.setValueAtTime(f0, t); o2.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); o2.connect(g); o2.start(t); o2.stop(t + len + .02); }
}
/* music never starts before the player's first tap or key, even where the phone or browser would allow it (Zack, 2026-12-08: "the way the game
   has ALWAYS been is music doesnt start until you click something. one track. not multiple."). Replaces the Dec 5 start-on-open. */
let tapped = false;
export function unlock() { tapped = true; const c = ac(); if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') { const go = () => music(mWant); if (c.state === 'running') go(); else c.resume().then(go).catch(() => {}); } }

/* ---------- Music (1.90; playlists since the 1.90 hotfix): menu, duel and tense playlists, and win and lose stings.
   Zack (Dec 5): the single loop "tails off and then just restarts the same song"; he wants "a good handful of tracks... that cycle through
   cleanly". Each m3_ file (game-design's build, playlists.json beside them) is a seamless loop stitched to 150 s or more with no fade at the
   end. A list plays in order and, 3 s before a track ends, crossfades into the next (after the last, back to the first); never loop=true.
   Only the current and next track are kept decoded (about 65 MB each). Switching lists keeps the 1 s crossfade, and each list remembers
   its place, so a new duel starts on the next duel track. Starts only after the first tap where the browser asks for one; own volume
   (Settings > Music) and the master mute. */
const PL = {
  // new duel, low Life Points, win and lose songs, and two for the Deck Builder (1.98.1, Zack, 2026-12-22); the menus keep their songs until
  // new ones are picked. The old duel, boss and m2_ files stay one release for open older copies
  menu: ['m3_bgm01hero', 'm3_bgm06adventure1', 'm3_bgm00hero', 'm3_bgm04town0', 'm3_bgm05castle1'],
  deck: ['m5_deck1', 'm5_deck2'],
  duel: ['m5_duel1', 'm5_duel2', 'm5_duel3', 'm5_duel4'],
  tense: ['m5_low1', 'm5_low2'],
  // the Gauntlet (Zack, 2026-12-15: the 16-bit RPG pack, CC0 by HydroGene): a map and a duel track per stage that build up stage by stage,
  // a boss track per stage, the Card Shop and Arcade, and the run's end. Each file is the pack's intro plus its loop, stitched to 150 s or more
  gmap0: ['g16_map1'], gmap1: ['g16_map2'], gmap2: ['g16_map3'], gduel0: ['g16_duel1'], gduel1: ['g16_duel2'], gduel2: ['g16_duel3'],
  gboss0: ['g16_boss1'], gboss1: ['g16_boss2'], gboss2: ['g16_boss3'], gshop: ['g16_shop'], garcade: ['g16_arcade'], gchamp: ['g16_champ'], gover: ['g16_over'],
}, MUS = { win: 'm5_win', lose: 'm5_lose' }, mpos = {}, mbuf = {}, mreq = {}, mfail = {}, XF = 3;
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
  else if (tapped && ctx.state !== 'running') ctx.resume().then(() => { if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') music(mWant); }).catch(() => {}); });
function mnode() { const c = ac(); if (!mOut) { mOut = c.createGain(); mOut.gain.value = muted ? 0 : mvol * .9; mOut.connect(c.destination); } return c; }
/* a visit starts on the menu song after the last one heard, so coming back never opens with the same song (Zack, 2026-12-22: "make the
   first music they hear when coming onto the site different every time so it doesnt get stale"); the first visit starts on any of them */
const MLAST = 'lrplay:menuSong';
{ let i = -1; try { i = PL.menu.indexOf(localStorage.getItem(MLAST)); } catch (e) {} mpos.menu = i < 0 ? Math.floor(Math.random() * PL.menu.length) : (i + 1) % PL.menu.length; }
const mfile = name => PL[name] ? PL[name][(mpos[name] = mpos[name] || 0) % PL[name].length] : MUS[name];
const mnext = name => PL[name][((mpos[name] || 0) + 1) % PL[name].length];
function mload(f) {
  if (mbuf[f]) return Promise.resolve(mbuf[f]);
  return mreq[f] || (mreq[f] = fetch(`assets/music/${f}.mp3?v=${SFX_V}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(ab => mnode().decodeAudioData(ab)).then(b => { delete mreq[f]; return (mbuf[f] = b); })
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
function mplay(name, file, b, at, fade) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), sting = !PL[name]; s.buffer = b; s.connect(g); g.connect(mOut);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + (sting ? .05 : fade));
  const off = !sting && self.__musSkip ? Math.max(0, b.duration - self.__musSkip) : 0;   // test hook: start near the end to hear the joins
  s.start(at, off);
  const x = { name, file, src: s, g, end: at + b.duration - off, next: null };
  LIVE.add(x); s.addEventListener('ended', () => LIVE.delete(x));
  // a track that ends with nothing after it (a sting, or the next file failed to load): clear it, and a playlist tries its next track
  // the next track is already playing when the hand-over timer runs late (a phone's dimmed screen or background slows timers, the audio
  // clock doesn't): hand over to it here instead of starting a second track on top (Zack, 2026-12-08: "music is playing twice on phones")
  s.onended = () => { if (mCur !== x) return; if (x.next) { const y = x.next; clearTimeout(mTimer); mpos[name]++; mCur = y; mlog(y); mprune(); mchain(y); return; }
    mCur = null; if (!sting && mWant === name) { mpos[name]++; music(name); } };
  return x;
}
function mlog(x) { if (x.name === 'menu') try { localStorage.setItem(MLAST, x.file); } catch (e) {} if (self.__sfxLog) self.__sfxLog.push(['music:' + x.file, Date.now(), mOut.gain.value, PL[x.name] ? 1 : 0]); }
// line up the next track in the audio clock, so the 3 s crossfade lands on time even when a background tab slows timers down
function mchain(x) {
  mload(mnext(x.name)).then(b => {
    if (mCur !== x || !b || !ctx || ctx.state === 'closed') return;   // the context was dropped after a sound error: starting a track on it threw 'AudioContext is closed' (R-1730, R-1731)
    const at = Math.max(ctx.currentTime + .1, x.end - XF), nf = mnext(x.name);
    x.g.gain.setValueAtTime(1, at); x.g.gain.linearRampToValueAtTime(0, at + XF);
    const y = mplay(x.name, nf, b, at, XF); x.next = y;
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
  if (!name) return;
  const file = mfile(name), b = mbuf[file];
  /* a track that failed to load (a dropped connection, a half-finished deploy) tries again after a short wait, up to 4 times, instead of
     staying silent until you leave the screen and come back (Zack, 2026-12-16: "needs to be consistent") */
  if (!b) { mload(file).then(got => { if (mWant !== name || mCur) return; const go = () => { if (mWant === name && !mCur && ctx && ctx.state === 'running') music(name, fade); };
    if (got) { delete mfail[file]; return go(); } mfail[file] = (mfail[file] || 0) + 1; if (mfail[file] <= 4) setTimeout(go, 1500 * mfail[file]);
    else if (PL[name]) setTimeout(() => { if (mWant === name && !mCur && !document.hidden) { mpos[name]++; delete mfail[file]; } go(); }, 15000); }); return; }   // still nothing (a phone with no signal): the next track in 15 s, not silence for good (R-2183)
  for (const o of [...LIVE]) { mstop(o, fade); LIVE.delete(o); }   // nothing left over keeps playing under the new song
  const x = mplay(name, file, b, ctx.currentTime, fade); mCur = x; mlog(x); mprune(); mclaim();
  if (PL[name]) mchain(x);
}
export function musicNow() { return mWant; }
function resumeMusic() {
  if (muted || mvol <= 0) return;
  if (musicRequested) loadMusic();
  if (tapped && !document.hidden && mWant && PL[mWant] && !mCur) unlock();
}
export function setMusicVolume(v) {
  const silent = mvol <= 0;
  mvol = v;
  if (mOut) mOut.gain.value = muted ? 0 : mvol * .9;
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
