/* Learn Retro Play: sound effects. Original sounds in assets/sfx/<name>.mp3 (made for this game); until a file exists,
 a short synthesized stand-in plays so every action still has a sound. */
const NAMES = ['click', 'nav', 'hover', 'deal', 'draw', 'place', 'set', 'flip', 'summon', 'synchro', 'activate', 'chain', 'resolve', 'attack', 'hit', 'destroy', 'lp', 'heal', 'turn', 'phase', 'win', 'lose', 'shuffle', 'error', 'coin', 'clash', 'direct', 'trap', 'dice', 'wheel', 'pack', 'tribute', 'special', 'negate', 'gy', 'select', 'open', 'toggle', 'back', 'confirm', 'levelup'];
let ctx = null, vol = 0.7, muted = false; const buf = {}, last = {};
let out = null;   // every sound goes through one limiter, so sounds that land together (attack, clash, shatter, LP) never clip (Zack, 2026-11-30: "the battle sounds peaked")
function ac() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.knee.value = 6; c.ratio.value = 12; c.attack.value = 0.002; c.release.value = 0.2; const m = ctx.createGain(); m.gain.value = 0.85; c.connect(m); m.connect(ctx.destination); out = c; } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
export function setVolume(v) { vol = v; }
// Per-type volumes (a player's ask, Dec 4): each sound belongs to one group; played volume = master x group
const GROUP_OF = { click: 'menu', nav: 'menu', hover: 'menu', error: 'menu', dice: 'menu', wheel: 'menu', pack: 'menu', select: 'menu', open: 'menu', toggle: 'menu', back: 'menu', confirm: 'menu', levelup: 'menu',
  tribute: 'card', special: 'card', gy: 'card', negate: 'effect',
  draw: 'card', deal: 'card', place: 'card', set: 'card', flip: 'card', summon: 'card', synchro: 'card', shuffle: 'card',
  activate: 'effect', chain: 'effect', trap: 'effect', resolve: 'effect', heal: 'effect' };   // everything else (attack, hit, destroy, LP, turn, phase, coin, win, lose): battle
const gvol = { menu: 1, card: 1, effect: 1, battle: 1 };
export function setGroupVolume(g, v) { if (g in gvol) gvol[g] = v; }
const gv = name => gvol[GROUP_OF[name] || 'battle'];
export function setMuted(m) { muted = m; if (mOut) mOut.gain.value = muted ? 0 : mvol * .9; }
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
Object.assign(MAP, { nav: ['x_open', 1, .6], hit: ['x_direct', 1, .7], hover: ['x_hover', 1, .45] });
// bump when a sound file changes, so browsers don't keep playing a saved copy of the old one
const SFX_V = 9;
export async function load() {
  const files = [...new Set(Object.values(MAP).map(m => m[0]))];
  await Promise.all(files.map(async f => {
    try { const r = await fetch(`assets/sfx/${f}.mp3?v=${SFX_V}`); if (!r.ok) return; buf[f] = await ac().decodeAudioData(await r.arrayBuffer()); } catch (e) { /* the synthesized stand-in plays */ }
  }));
}
// synthesized stand-ins: [type, start freq, end freq, length, gain]
const SYN = { click: ['square', 1900, 1500, .028, .12], nav: ['square', 1250, 950, .035, .14], hover: ['square', 2400, 2400, .012, .035], deal: ['noise', 0, 0, .06, .25], draw: ['noise', 0, 0, .09, .3],
  place: ['noise', 0, 0, .12, .45], set: ['noise', 0, 0, .1, .35], flip: ['triangle', 500, 900, .1, .25], summon: ['sawtooth', 220, 660, .35, .22], synchro: ['sawtooth', 160, 990, .7, .26],
  activate: ['square', 520, 880, .18, .14], chain: ['square', 660, 990, .2, .14], resolve: ['triangle', 880, 440, .18, .18], attack: ['sawtooth', 300, 90, .25, .25], hit: ['noise', 0, 0, .25, .55],
  destroy: ['noise', 0, 0, .4, .5], lp: ['triangle', 600, 300, .25, .2], heal: ['sine', 500, 900, .3, .2], turn: ['sine', 440, 660, .35, .2], phase: ['sine', 660, 660, .12, .12],
  win: ['triangle', 440, 1320, 1.0, .25], lose: ['sawtooth', 330, 110, 1.0, .2], shuffle: ['noise', 0, 0, .5, .2], error: ['square', 200, 160, .15, .12] };
export function play(name, o = {}) {
  if (muted || vol <= 0 || gv(name) <= 0) return;
  const now = performance.now(); if (last[name] && now - last[name] < (o.gap || 45)) return; last[name] = now;
  const c = ac(), g = c.createGain(); g.connect(out);
  const mp = MAP[name]; if (mp && buf[mp[0]]) { const s = c.createBufferSource(); s.buffer = buf[mp[0]]; s.playbackRate.value = (o.rate || 1) * mp[1]; g.gain.value = vol * gv(name) * (o.gain || 1) * mp[2]; s.connect(g); s.start(); if (self.__sfxLog) self.__sfxLog.push([mp[0], Date.now(), g.gain.value, s.playbackRate.value]); return; }   // __sfxLog: testing only, lays the real sounds onto a recorded clip
  const [type, f0, f1, len, gain] = SYN[name] || SYN.click; const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * vol * gv(name) * (o.gain || 1)), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (type === 'noise') {
    const n = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(); s.buffer = n; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'hit' || name === 'destroy' ? 900 : 2600; s.connect(f); f.connect(g); s.start(t);
  } else { const o2 = c.createOscillator(); o2.type = type; o2.frequency.setValueAtTime(f0, t); o2.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); o2.connect(g); o2.start(t); o2.stop(t + len + .02); }
}
export function unlock() { const c = ac(); if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') { const go = () => music(mWant); if (c.state === 'running') go(); else c.resume().then(go).catch(() => {}); } }

/* ---------- Music (1.90; the game had none before): a menu loop, a duel loop, a tense loop at 2000 LP or less, and win and lose stings.
   Loaded after first paint (1 to 1.5 MB each), started only after the first tap or click like every sound, ~1 s crossfades, its own volume
   (Settings > Music) and the master mute. Files in assets/music/m2_*.mp3 (game-design's build, Zack's picks). */
const MUS = { menu: 'm2_menu', duel: 'm2_duel', tense: 'm2_tense', win: 'm2_win', lose: 'm2_lose' }, mbuf = {};
let mvol = 0.6, mOut = null, mWant = null, mCur = null, mLoading = null;   // mCur: { name, src, g }
function mnode() { const c = ac(); if (!mOut) { mOut = c.createGain(); mOut.gain.value = muted ? 0 : mvol * .9; mOut.connect(c.destination); } return c; }
export function loadMusic() {
  if (mLoading) return mLoading;
  const one = async k => { try { const r = await fetch(`assets/music/${MUS[k]}.mp3?v=${SFX_V}`); if (!r.ok) return; const ab = await r.arrayBuffer(); mbuf[k] = await mnode().decodeAudioData(ab); if (mWant === k) music(k); } catch (e) { /* no music, the game still plays */ } };
  // the menu track first, so the first tap starts it at once; where the browser allows sound before a tap (returning Chrome visitors, the
  // installed app), it starts on its own (Zack, Dec 5: menu music "starts like right when the game opens"); the first tap stays the fallback
  mLoading = one('menu').then(() => { const c = mnode(); if (c.state !== 'running') c.resume().then(() => { if (mWant && !mCur && mWant !== 'win' && mWant !== 'lose') music(mWant); }).catch(() => {}); })
    .then(() => Promise.all(Object.keys(MUS).filter(k => k !== 'menu').map(one)));
  return mLoading;
}
function mstop(x, fade) { if (!x) return; const t = ctx.currentTime; try { x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(x.g.gain.value, t); x.g.gain.linearRampToValueAtTime(0, t + fade); x.src.stop(t + fade + .05); } catch (e) {} }
// music('menu' | 'duel' | 'tense' | null): crossfade to that loop; 'win' / 'lose' stop the loop and play the sting once
export function music(name, fade = 1) {
  mWant = name;
  if (!ctx || ctx.state !== 'running') return;   // before the first tap: unlock() starts it
  if (mCur && mCur.name === name) return;
  const c = mnode(), b = name && mbuf[name]; if (name && !b) { loadMusic(); return; }
  mstop(mCur, fade); mCur = null; if (!name) return;
  const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = name !== 'win' && name !== 'lose'; s.connect(g); g.connect(mOut);
  const t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (s.loop ? fade : .05)); s.start(t);
  mCur = { name, src: s, g }; if (self.__sfxLog) self.__sfxLog.push(['music:' + MUS[name], Date.now(), mOut.gain.value, s.loop ? 1 : 0]); if (!s.loop) s.onended = () => { if (mCur && mCur.src === s) mCur = null; };
}
export function musicNow() { return mWant; }
export function setMusicVolume(v) { mvol = v; if (mOut) mOut.gain.value = muted ? 0 : mvol * .9; }
