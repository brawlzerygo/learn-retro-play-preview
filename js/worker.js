/* Learn Retro Play: the duel host (a Web Worker). Runs the shared rules engine and the computer, and tells the game
 only what player 0 (you) may see. The same messages will later come from an online server running the same engine.

 in : {type:'init'}                                            -> {type:'ready', formats:{edison:{decks:[{name,tier,ready,missing}]}, goat:{...}}}
      {type:'start', format, you, cpu, level, seed, first}       -> updates until it is your decision
      {type:'act', keys, pz}                                     -> updates
      {type:'hint'}                                              -> {type:'hint', key, label}
      {type:'report', for}                                       -> {type:'report', for, data} (enough to replay: the bug report, or for:'save' a finished duel)
 out: {type:'update', events:[...], view, prompt|null, over|null, log:[lines]}
*/
self.window = self;
// every engine, card and data file carries the game's version (the worker's own ?v=), so a phone never keeps an old card list after an
// update (Zack, 2026-11-25: decks still looked grayed out on a phone that had saved the old files)
// the push stamp (&b=) goes along, so the worker and the page ask for one and the same address and share one saved copy (2026-12-24)
const V = (self.location.search.match(/[?&]v=(\d+(?:&b=\d+)?)/) || [])[1] || String(Date.now());
// The rules come from YGOPro (engine-ygo/), the game's only engine since the old one was removed after 1.84 (Zack approved, 2026-12-01).
// The computer is engine/ai.js. Everything else here and in the game is unchanged.
const YGO = true;
// a file that fails to load on a weak phone connection is tried twice more before the duel host gives up (players' crash notes on 1.88
// and 1.89: "NetworkError: Failed to execute 'importScripts'", which left the game unable to start a duel until a reload)
const load = (...f) => { for (let i = 0; ; i++) try { return importScripts(...f); } catch (e) { if (i >= 2) throw e; } };
load('../data/edison.js?v=' + V, '../data/goat.js?v=' + V, '../data/tokens.js?v=' + V);
// Edison's and Goat's scripts (8.6 MB) load only when a duel or the Deck Builder needs them, like every other format's; at the start only their
// script names load, enough to say which decks are playable (Zack, 2026-12-25: freezing and slow loading, "as light as possible"). The
// review's own copy of this file loads only the format being reviewed too. Names: node tools/script_keys.mjs edison (and goat)
load('../engine-ygo/data.js?v=' + V, '../engine-ygo/keys-edison.js?v=' + V, '../engine-ygo/keys-goat.js?v=' + V, '../engine-ygo/engine-ygo.js?v=' + V);
// Perfect Circle (v1.94, game-engine, 2026-12-07): its cards and scripts load only when the game asks (pc=1, set off the live site until the
// screen ships), so live players never download its 4.8 MB. Same lazy script handling as the other formats below.
// v1.95 (Perfect Circle ships): its cards always load (0.8 MB, the deck lists need them); its 4.8 MB of scripts load the first time a PC duel
// or the Deck Builder asks for them (the getter below), so a player who never picks Perfect Circle never downloads them.
load('../data/pc.js?v=' + V, '../engine-ygo/keys-pc.js?v=' + V);
self.YGO_SCRIPTS = self.YGO_SCRIPTS || {}; for (const f of ['edison', 'goat', 'pc']) if (!self.YGO_SCRIPTS[f]) self.YGO_SCRIPTS[f] = null;
// later formats load only when their switch is on (js/formats.js sends fx=tengu)
const FX = ((/[?&]fx=([a-z,]+)/.exec(self.location.search) || [])[1] || '').split(','), TENGU = FX.includes('tengu'), NEWER = ['tengu','redu','hat'].filter(f => FX.includes(f));
for (const f of NEWER) {
  load('../data/'+f+'.js?v='+V,'../engine-ygo/keys-'+f+'.js?v='+V);
  self.YGO_SCRIPTS[f]=null;
}
self.EdisonEngine = self.EdisonEngineYGO;
load('../engine/ai.js?v=' + V);
/* Leaner duels (Zack, 2026-12-05: "make the game run leaner and lighter so crashes are limited"): each format's card scripts are several MB
   (Edison 5.6, Goat 2.8). Both load at first so the deck lists can show what's playable; once a duel starts, the other format's scripts
   are let go, and they load again from the browser's cache the moment anything asks for them (switching format, the Deck Builder). */
const dropScripts = {}, hasScripts = {};
for (const f of Object.keys(self.YGO_SCRIPTS || {})) { let val = self.YGO_SCRIPTS[f];
  Object.defineProperty(self.YGO_SCRIPTS, f, { configurable: true, enumerable: true, get() { if (!val) load('../engine-ygo/scripts-' + f + '.js?v=' + V); return val; }, set(x) { val = x; } });
  dropScripts[f] = () => { val = null; }; hasScripts[f] = () => !!val; }
const onlyScripts = f => {
  // Compose before releasing Edison, otherwise switching into Tengu reloads its base.
  if (NEWER.includes(f)) void self.YGO_SCRIPTS[f];
  for (const k in dropScripts) if (k !== f) dropScripts[k](); };
// the format you have picked is fetched ahead of time, into the browser's saved files only (nothing is read or kept here), so the first duel starts at once
const warmed = new Map(), scriptUrl = k => '../engine-ygo/scripts-' + k + '.js?v=' + V, STALL = 15000;
// one script file, read to the end. A download that sends nothing for 15 s is dropped, so it can be asked for again instead of waiting forever
async function pull(k, opts, keep) { const ac = new AbortController(); let t; const beat = () => { clearTimeout(t); t = setTimeout(() => ac.abort(), STALL); }; beat();
  try { const r = await fetch(scriptUrl(k), { ...opts, signal: ac.signal }); if (!r.ok) throw Error('HTTP ' + r.status); const b = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await b.read(); if (done) return parts; beat(); if (keep) parts.push(value); } } finally { clearTimeout(t); } }
function warm(f) { for (const k of NEWER.includes(f) ? ['edison', f] : [f]) { if (warmed.has(k) || !(k in dropScripts)) continue; warmed.set(k, pull(k, { priority: 'low' }).catch(() => { warmed.delete(k); })); } }
/* A duel's card scripts come down before the duel starts, with retries, and the page is told while it waits. Loading them in the middle of the
   start left an empty duel screen for good when the file failed or stalled (a player on Android who couldn't get past picking a format,
   2026-12-26). From the second try the browser's saved copy is skipped, in case that copy is the broken part. Guard: tools/test_scripts_retry.mjs */
async function fetchScripts(f) { const need = hasScripts[f] && hasScripts[f]() ? [] : (NEWER.includes(f) ? ['edison', f] : [f]).filter(k => hasScripts[k] && !hasScripts[k]());
  const tell = setInterval(() => self.postMessage({ type: 'dl', format: f }), 6000);
  try { for (const k of need) { await warmed.get(k);
    for (let i = 0; ; i++) try { const u = URL.createObjectURL(new Blob(await pull(k, i ? { cache: 'reload' } : {}, true), { type: 'text/javascript' })); try { importScripts(u); } finally { URL.revokeObjectURL(u); }
      if (!hasScripts[k]()) throw Error('empty script file'); break; }
    catch (e) { if (i >= 5) throw e; if (!i) self.postMessage({ type: 'dl', format: f }); await new Promise(r => setTimeout(r, [600, 1500, 3000, 5000, 8000][i])); } } } finally { clearInterval(tell); } }
const E = self.EdisonEngine, AI = self.EdisonAI;
// YGOPro's core is WebAssembly: loaded once before the first message is handled
// (tests in node pass their own loader as self.ygoBoot). Without the switch nothing waits: messages are handled at once, as before.
let BOOTED = !YGO;
// a phone that loses its connection for a moment tries each download again: one missed file used to leave the duel unable to start until a reload (crash notes "Load failed", 2026-12-26)
const again = async f => { for (let i = 0; ; i++) try { return await f(i); } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, [600, 1800, 4000][i])); } };
const BOOT = !YGO ? null : (self.ygoBoot ? self.ygoBoot(E) : again(async i => { const mod = await (i ? import('../engine-ygo/ocgcore/dist/index.js?again=' + i) : import('../engine-ygo/ocgcore/dist/index.js'));
  const opts={sync:true};
  if (TENGU) {
    const res=await fetch('../engine-ygo/tengu.wasm?v='+V);
    if(!res.ok) throw Error('Tengu core unavailable');
    opts.wasmBinary=await res.arrayBuffer();
  }
  E.boot(await mod.default(opts),mod);
})).then(() => { BOOTED = true; });

const AIT = /[?&]aitime\b/.test(self.location.search);   // testing only: time each computer decision (?aitime on the page)
/* The review runs on its own worker (Daniel's video, 2026-12-03: "click it here and then wait, like, two seconds and then click here"):
   checking a choice at Tournament level takes about 2 s, and on this worker it held up your next click (a Synchro material pick waited
   2.2 s). REVIEWER is that second copy of this file (?reviewer): it only answers {type:'rv'}. Without nested workers (tests in node)
   the review runs here as before. */
const REVIEWER = /[?&]reviewer\b/.test(self.location.search);
let RV = null, rvId = 0, rvFail = false, finishing = false, revGen = 0; const inflight = new Map();   // testing only: time each computer decision (?aitime on the page)
let g = null, fmt = null, level = 'intermediate', lvv = null, buf = [], logAt = 0, setup = null;
let rp = null;
/* online replays (Rewatch, 2026-12-16): ME is the seat the replay is watched from. Everything that decides what you may see reads ME, and with
   ME = 1 every message is flipped (flipSeat, as js/net.js does for a live online duel) so the game still draws you at the bottom. An online
   replay shows everything, like a computer one (Zack, 2026-12-23: "we should allow full duel analysis post duel, we shouldnt limit replays");
   the server hands it out only to its two players, and only after the match is over. */
let ME = 0, OPPW = 'the computer';
const PNUM = new Set(['p', 'owner', 'ctrl', 'prevCtrl', 'tp', 'winner', 'from', 'seat', 'on']);
function flipSeat(o) { const f = x => { if (Array.isArray(x)) return x.map(f); if (!x || typeof x !== 'object') return x; const r = {};
  for (const k in x) { const v = x[k];
    if (PNUM.has(k) && (v === 0 || v === 1)) r[k] = 1 - v;
    else if (k === 'p' && Array.isArray(v) && v.length === 2 && v[0] && typeof v[0] === 'object' && 'lp' in v[0]) r[k] = [f(v[1]), f(v[0])];
    else if (k === 'lp' && Array.isArray(v) && v.length === 2 && typeof v[0] === 'number') r[k] = [v[1], v[0]];
    else r[k] = f(v); }
  return r; }; return f(o); }
// sid: which start this message belongs to, so the game can drop what an earlier duel still had to say (Restart during the computer's turn, 2026-12-24)
let SID = null;
{ const post0 = self.postMessage.bind(self), DUEL = ['update', 'rpl', 'rmoves', 'sync', 'hint']; self.postMessage = (m, t) => { let o = ME === 1 && m && ['update', 'rpl', 'rmoves'].includes(m.type) ? flipSeat(m) : m; if (SID != null && o && DUEL.includes(o.type)) o = { ...o, sid: SID }; post0(o, t); }; }
/* The tutorial duel (1.92; Zack, 2026-12-07: "fully scripted... no room for error"; turn list by game-engine, notes/sessions/game-design/specs/
   tutorial-duel-final.md, checked by engine-ygo/tests/tutorial-duel.mjs): Starter Deck Pharaoh vs Starter Deck Big Brother from a preset board. Big Brother plays
   exactly his scripted steps; you're offered only your step's one option; every other window (a chance to respond, a yes/no) passes by itself.
   tut: { steps: [[who, kind, card, target]], i }. say: the step a coach line follows, sent with the update that ends that play */
let tut = null, tutSayOut = null, tutSayPend = null;
const tutName = u => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'deck', 'ban', 'extra']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
function tutKey(pr, st) {   // the option this step means, the same matching as the engine test
  const [, kind, a, b] = st;
  if (['end', 'bp', 'endbp', 'pass'].includes(kind)) return pr.opts.some(o => o.key === kind) ? kind : null;
  if (kind === 'resp') return 'pass'; if (kind === 'yes') return 'y';
  if (kind === 'pick' || kind === 'choose') { const o = pr.opts.find(o => (o.u != null && tutName(o.u) === a) || (o.label && new RegExp(a, 'i').test(o.label))); return o ? o.key : null; }
  const o = pr.opts.find(o => { const k = o.key.split(':')[0]; if (k !== kind && o.kind !== kind) return false; if (tutName(o.u) !== a) return false;
    if (kind === 'atk') return b === 'direct' ? o.t == null : o.t != null && tutName(o.t) === b; return true; });
  return o ? o.key : null;
}
// what the duel waits on now: 'auto' (answer it ourselves), 'bro' or 'you' (this step), or 'stop' (over, or off the script)
function tutWhat() {
  const pr = g.prompt; if (!pr || g.winner != null) return 'stop';
  const st = tut.steps[tut.i]; const p = st ? (st[0] === 'you' ? 0 : 1) : -1, mine = pr.p === p, kind = st && st[1];
  const offered = st && pr.opts && pr.opts.some(o => /^a:/.test(o.key) && tutName(o.u) === st[2]);
  if (pr.type === 'respond' && !(mine && (kind === 'resp' || (kind === 'a' && offered)))) return 'auto';
  if (pr.type === 'yesno' && !(mine && kind === 'yes')) return 'auto';
  if (!st || !mine || !tutKey(pr, st)) return 'stop';
  return p === 0 ? 'you' : 'bro';
}
function tutRun() {
  for (let n = 0; n < 400; n++) {
    const w = tutWhat(); if (w === 'you' || w === 'stop') { if (w === 'stop' && g.prompt && g.winner == null) console.error('tutorial: off the script at step', tut.i, g.prompt.type, g.prompt.text); return; }
    if (w === 'auto') E.act(g, [g.prompt.type === 'yesno' ? 'n' : 'pass']);
    else { tutSayPend = tut.i; E.act(g, [tutKey(g.prompt, tut.steps[tut.i])]); tut.i++; }
    const nx = tutWhat(); if (nx !== 'auto' && tutSayPend != null) { tutSayOut = tutSayPend; tutSayPend = null; }
    post();
  }
}
// undo (Zack, 2026-11-29, from a player's request; Settings > Undo): the history length before each of your plays (a free action, or a card
// you chained; passing a response window isn't a play), so a duel can be rebuilt from its recorded moves up to the start of your last
// play. undos counts them (saved with the duel, so learning can tell)
let marks = [], undos = 0, markInfo = [], markSnap = [];
/* the computer's End Phase window you passed (Hotfix v730, a player's video Dec 5: a Set Reckless Greed belongs in the computer's End Phase,
   but the Your turn bar shows after that window): a Set card clicked on the bar takes the duel back to it */
let endWin = null;
const endWinOk = () => !rp && g && g.winner == null && endWin && g.turnNo - endWin.turn <= 1 && marks.every(x => x <= endWin.at);
/* the computer's decision notes (game-engine, 2026-12-02: AI.lastWhy, one per AI.decide), in order, each with `at`, its place in the
   history, so undo and Rewind can drop the notes for moves taken back. Saved as `aiWhy` (the duel's `why` is already how it ended). */
let aiWhy = [];
let told = [];
const deck0 = d => ({ name: d.name, main: d.main.map(Number), extra: (d.extra || []).map(Number) });   // Why? (Hotfix v695): what the game told the player about cards they couldn't use, last 50; kept across Undo, saved with the duel and sent with a report
// the review's tallies as they stood at each of your plays, so Undo and Rewind drop everything after that point (a player's report,
// 2026-12-01: after a rewind the review counted the abandoned line's damage too, "23100 damage total")
const tallySnap = () => ({ turnLog: new Map([...turnLog].map(([k, L]) => [k, JSON.parse(JSON.stringify(L))])), curve: curve.slice(), acts0 });
const tallyBack = t => { if (!t) return; turnLog = t.turnLog; curve = t.curve; acts0 = t.acts0; };   // markInfo: for Rewind, each play's turn and a few words (1.86)
const canUndo = () => !rp && g && g.winner == null && marks.length > 0; // replay mode (tools/duels.mjs, localhost only): a saved duel's moves played back one by one, both players from the record
const CARDS = f => self.FORMATS[f].cards;

function readiness(f) {
  E.init(CARDS(f), { format: f });
  const byId = new Map(CARDS(f).map(c => [String(c.id), c]));
  return self.FORMATS[f].decks.map(d => {
    // a card the engine can't play yet: an effect card with no script (Normal monsters and tokens need none)
    const missing = [...new Set([...d.main, ...d.extra].map(id => byId.get(id)).filter(c => c && !E.scripted(c.n)).map(c => c.n))];
    return { name: d.name, tier: d.tier, ready: missing.length === 0, missing };
  });
}

/* ---------- what you may see ---------- */
const pub = c => c && (c.zone === 'gy' || ((c.zone === 'ban' || c.zone === 'm' || c.zone === 'st' || c.zone === 'fz') && c.pos !== 'set'));
const mine = c => c && (c.zone === 'hand' || c.zone === 'extra' || ((c.zone === 'ban' || c.zone === 'm' || c.zone === 'st' || c.zone === 'fz'))) && (c.zone === 'hand' || c.zone === 'extra' ? c.owner === ME : c.ctrl === ME);
const seen = c => pub(c) || mine(c);
const cid = c => (typeof c.id === 'string' ? c.id : c.id);   // tokens have string ids like 'tok-sheep'
function fieldCard(c) {
  if (!c) return null;
  const up = c.pos !== 'set', o = { u: c.u, pos: c.pos, up, ctrl: c.ctrl, owner: c.owner };
  if (up || c.ctrl === ME) o.id = cid(c);
  if (up && c.materials?.length) o.materials=c.materials.map(x=>({id:cid(x),name:E.name(x),u:x.u}));
  // a Trap monster in a Monster Zone (Embodiment of Apophis, Metal Reflect Slime) shows its ATK/DEF like any monster (a player's report, 2026-12-01)
  if (up && E.data(c) && (c.zone === 'm' || !['spell', 'trap'].includes(E.data(c).k))) { o.atk = E.atk(g, c); o.def = E.def(g, c); o.name = E.name(c); }
  if (c.eqAt) { const t = g.p[c.eqAt.p] && g.p[c.eqAt.p].m[c.eqAt.i]; if (t) o.eq = t.u; }   // the monster this Equip Spell is attached to (R-1707, 2026-12-13): public info
  if (c.ctr) { const n = Object.values(c.ctr).reduce((a, b) => a + b, 0); if (n) o.ctr = n; }
  // counters by name and turns left, drawn as badges on the card (Zack, 2026-12-01: "we should def have that"); names from the engine
  // (c.ctrNames: counter code -> name) when it sends them, else "Counter"
  if (up && c.ctr) { const l = Object.entries(c.ctr).filter(([, k]) => k > 0).map(([t, k]) => ({ n: (c.ctrNames && c.ctrNames[t]) || 'Counter', k })); if (l.length) o.ctrs = l; }
  if (up && c.turnsLeft != null) o.turns = c.turnsLeft;
  if (up && c.dmgNow != null) o.dmgNow = c.dmgNow;
  if (up && c.grown != null) o.grown = c.grown;   // Cocoon of Evolution: your turns since it was equipped to Petit Moth   // Wave-Motion Cannon: the damage if it is sent now (I-1602)
  if (up && c.nameAs) o.nameAs = c.nameAs;   // plays under another name right now (Elemental HERO Prisma as a Gladiator Beast; game-engine, 2026-12-01)
  if (up && c.negated) { o.negated = true; if (c.negBy) o.negBy = c.negBy; }   // effects negated right now, and by what when known (game-engine, 2026-12-04)
  if (c.fdAtk) o.fdAtk = true;   // face-down in Attack Position (Darkness Approaches): drawn face-down but upright (game-engine, 2026-12-01)
  return o;
}
/* Convulsion of Nature face-up on the field turns both Decks over: the top card of each is public and the board shows it face-up
   (a player's report, R-1228, 2026-12-05: "doesn't flip the deck"). The core reverses the Deck's order but doesn't report the cards as face-up */
const deckFlipped = () => g.p.some(P => [...P.st, P.fz].some(c => c && c.pos === 'up' && !c.negated && E.name(c) === 'Convulsion of Nature'));
function view() {
  const flip = deckFlipped(), gm = (() => { try { return E.gyMarks ? E.gyMarks(g) : {}; } catch (e) { return {}; } })();   // why each monster is in the Graveyard
  return {
    turn: g.turnNo + (g.turnAdd || 0), tp: g.tp, phase: g.phase, step: g.phase === 'battle' ? (g.inDmg ? 'damage' : g.inBattle ? 'battle' : null) : null,   // the Battle Phase step, for the phase key (game-design, 2026-12-03)
    // Coming up (duel batch 2a, game-engine 2026-12-02): what the cards on the field are expected to do this phase and the next; public info
    upcoming: (() => { try { return E.upcoming ? E.upcoming(g).slice(0, 2) : []; } catch (e) { return []; } })(),
    p: g.p.map((P, i) => ({
      lp: P.lp, name: P.name, deckName: P.deckName,
      hand: (pub => P.hand.map((c, k) => i === ME || (rp && rp.reveal) || showCpu || (setup && setup.peek && setup.peek[0]) || pub[k] ? { u: c.u, id: cid(c), ...(i !== ME && pub[k] ? { pub: 1 } : {}) } : { u: c.u }))(i !== ME && E.handPublic ? E.handPublic(g, i) : []),   // The Eye of Truth keeps the computer's hand revealed (R-1718)
      deck: P.deck.length, ...(flip && P.deck.length ? { deckTop: cid(P.deck[P.deck.length - 1]) } : {}),
      extra: i === ME ? P.extra.map(c => ({ u: c.u, id: cid(c) })) : P.extra.map(c => ({ u: c.u })),
      gy: P.gy.map(c => ({ u: c.u, id: cid(c), ...(gm[c.u] ? { mk: gm[c.u] } : {}) })), ban: P.ban.map(c => c.pos !== 'set' ? { u: c.u, id: cid(c) } : i === ME ? { u: c.u, id: cid(c), fd: 1 } : { u: c.u, fd: 1 }),   // banished face-down: only its owner sees it (Different Dimension Capsule, 2026-12-29)
      m: P.m.map(fieldCard), st: P.st.map(fieldCard), fz: fieldCard(P.fz),
      ...(b => b ? { off: b } : {})(E.blocked ? E.blocked(g, i) : null),   // zones a card has blocked (Ojama King)
    })),
    chain: g.chain.map((L, i) => ({ link: i + 1, u: L.c.u, id: cid(L.c), p: L.p, name: E.name(L.c) })),
    ...(mullWait ? { mulligan: true } : {}),
  };
}
function zoneIndex(c) { const P = g.p[c.ctrl]; if (c.zone === 'm') return P.m.indexOf(c); if (c.zone === 'st') return P.st.indexOf(c); return -1; }

/* ---------- live events from the engine hooks, snapshotted at the moment they happen ---------- */
/* the turn as the board shows it. A Practice duel can start on turn 5 (g.turnAdd): its events carried the engine's own count, 1, so the board
   saw the turn change on every play and played the turn banner and its sound each time (two players' reports, 2026-12-22). tt: whose turn it
   is, since a shifted number no longer says it by odd and even */
const turnTag = n => n > 0 && g && g.turnAdd ? { turn: n + g.turnAdd, tt: n % 2 === 1 ? g.swap : 1 - g.swap } : { turn: n };
const hooks = {
  ev(gg, ev) {
    const t = ev.type, base = { type: t, ...turnTag(ev.turn), phase: ev.phase };
    if (t === 'move') {
      // a card added from the Deck or Extra Deck to the hand by an effect (a search) is shown to both players; draws stay hidden
      // (a player's report, 2026-11-30: the computer's Manju of the Ten Thousand Hands added a card and nothing showed on screen)
      const searched = ['deck', 'extra'].includes(ev.from) && ev.to === 'hand' && ev.reason !== 'draw' && !ev.hidden;   // ev.hidden: a search the rulings keep hidden (Crystal Seer, R-1763)
      const c = ev.c, show = seen(c) || (ev.wasField && ev.snap && ev.snap.faceUp) || ev.from === 'gy' || (ev.from === 'ban' && !(ev.snap && !ev.snap.faceUp)) || searched;
      buf.push({ ...base, u: c.u, id: show ? cid(c) : null, from: ev.from, to: ev.to, owner: c.owner, ctrl: c.ctrl, prevCtrl: ev.prevCtrl,
        pos: c.pos, zi: zoneIndex(c), reason: ev.reason || null, shown: searched, destroyed: !!ev.destroyed, battle: !!ev.battle });
    } else if (t === 'summon') buf.push({ ...base, us: ev.cs.map(c => c.u), how: ev.how, p: ev.p });
    else if (t === 'flip') buf.push({ ...base, u: ev.c.u, id: cid(ev.c), p: ev.p });
    else if (t === 'pos') buf.push({ ...base, u: ev.c.u, pos: ev.c.pos, fdAtk: !!ev.c.fdAtk, id: ev.c.pos !== 'set' ? cid(ev.c) : null });
    else if (t === 'attack') buf.push({ ...base, a: ev.a.u, t: ev.t ? ev.t.u : null, p: ev.p, defer: 1 });   // the lunge waits for 'clash' (I-1369)
    else if (t === 'clash') buf.push({ ...base, a: ev.a.u, t: ev.t ? ev.t.u : null, p: ev.p });
    else if (t === 'damage') buf.push({ ...base, p: ev.p, n: ev.n, battle: !!ev.battle, lp: g.p[ev.p].lp });
    else if (t === 'phase') buf.push({ ...base, ph: ev.ph, tp: ev.tp });
    else if (t === 'set') buf.push({ ...base, u: ev.c && ev.c.u });
    else if (t === 'chose') buf.push({ ...base, p: ev.p, link: ev.link, text: ev.text });   // the effect chosen as a card is activated (Evilswarm Ouroboros)
    else if (t === 'target') buf.push({ ...base, us: ev.cs.map(c => c.u), p: ev.p, link: ev.link });   // targets picked after the activation (Brain Control)
    else if (t === 'shufset') buf.push({ ...base, us: ev.cs.map(c => c.u), p: ev.p });   // Set cards shuffled on the field (Magical Hats)
    else if (t === 'look') { if (ev.p === ME) buf.push({ ...base, p: ME, ids: ev.cs.map(cid) }); }   // your own look at your hidden cards (Maharaghi's Deck top, R-1559): yours only, never the computer's
    else if (t === 'coin' || t === 'dice') buf.push({ ...base, res: ev.res, p: ev.p });   // R-1111: coin tosses and die rolls show on screen
    else if (t === 'nofind') buf.push({ ...base, p: ev.p, u: ev.u, name: ev.name, from: ev.from, ...(ev.why ? { why: ev.why } : {}), ...(ev.part ? { part: true } : {}), ...(ev.add ? { add: true } : {}) });   // a search that found nothing (2a): the computer's shows a note; never its Deck
  },
  note(gg, n) {
    const L = n.L;
    if (n.type === 'chain') buf.push({ type: 'chain', ...turnTag(g.turnNo), link: g.chain.length, u: L.c.u, id: cid(L.c), p: L.p, name: E.name(L.c), targets: (L.t || []).filter(Boolean).map(x => x.u) });
    if (n.type === 'resolve') buf.push({ type: 'resolve', link: g.chain.length + 1, u: L.c.u, negated: !!L.negated });
  },
};

function promptFor0() {
  const pr0 = g.prompt; if (!pr0 || pr0.p !== 0) return null;
  let pr = pr0; if (tut) { if (tutWhat() !== 'you') return null; const k = tutKey(pr0, tut.steps[tut.i]); pr = { ...pr0, opts: pr0.opts.filter(o => o.key === k), min: Math.min(pr0.min || 1, 1), max: 1 }; }
  const all = [...g.p[0].hand, ...g.p[1].hand, ...g.p[0].deck, ...g.p[0].extra, ...g.p[0].gy, ...g.p[0].ban, ...g.p[1].gy, ...g.p[1].ban,
    ...g.p[0].m, ...g.p[0].st, g.p[0].fz, ...g.p[1].m, ...g.p[1].st, g.p[1].fz].filter(Boolean);
  if (NEWER.includes(fmt)) for (const P of g.p) for(const c of P.m) if(c?.materials) all.push(...c.materials);
  const byU = new Map(all.map(c => [c.u, c]));
  return { type: pr.type, text: pr.text, min: pr.min, max: pr.max, hint: pr.hint || null, oneAtATime: !!pr.oneAtATime, last: !!pr.last, unpick: (pr.unpick || []).map(o => { const c = byU.get(o.u); return { key: o.key, label: o.label, u: o.u, ...(c ? { id: cid(c), zone: c.zone, owner: c.owner } : {}) }; }), cancel: !!pr.cancel, back: !!pr.back, trig: !!pr.trig, tstep: !!pr.tstep,   /* backing out of a pick (R-1098, R-1102, 2026-12-03): the game shows Cancel */
    opts: pr.opts.map(o => { const c = o.u != null ? byU.get(o.u) : null; const r = { key: o.key, label: o.label, kind: o.kind || null, u: o.u != null ? o.u : null, t: o.t != null ? o.t : null, ...(o.spot ? { spot: o.spot } : {}) };   // spot: a zone to light (Special Summon zone pick)
      // an effect that lets you look at the opponent's hand names those cards (the engine's label): show their art too
      const revealed = c && pr.type === 'pick' && c.zone === 'hand' && c.owner === 1 && o.label === E.name(c);
      if (c && (c.zone==='material' || seen(c) || revealed || c.zone === 'deck' && c.owner === 0)) { r.id = cid(c); r.zone = c.zone; r.owner = c.owner; r.ctrl = c.ctrl; } else if (c) { r.zone = c.zone; r.owner = c.owner; r.ctrl = c.ctrl; }
      return r; }),
    // a declared name (Mind Crush, Prohibition): every name in the pool, the client shows a search box; a private reveal (Celfon): the cards' art
    declare: !!pr.declare, suggested: pr.suggested || 0,
    ...(pr.nofind ? { nofind: { name: pr.nofind.name, from: pr.nofind.from, what: pr.nofind.what || '', ...(pr.nofind.why ? { why: pr.nofind.why } : {}), ...(pr.nofind.part ? { part: true } : {}), ...(pr.nofind.add ? { add: true } : {}), id: (byU.get(pr.nofind.u) && cid(byU.get(pr.nofind.u))) || null }, deck: g.p[0].deck.map(c => cid(c)).sort((a, b) => String(a).localeCompare(String(b))) } : {}),
    reveal: pr.reveal ? pr.reveal.map(u => byU.get(u)).filter(Boolean).map(cid) : null,
    // the rest of a hand the effect revealed (Trap Dustshoot shows the whole hand but you pick a monster; players' reports R-1061, R-1056,
    // 2026-12-01): shown beside the choices, greyed out
    shown: revealedRest(pr), ...(tut ? { tut: tut.i } : {}) };
}
function revealedRest(pr) {
  if (pr.type !== 'pick' || !g.revealed || !g.revealed.size) return null;
  const inOpts = new Set(pr.opts.map(o => o.u)), oh = g.p[1].hand;
  if (!pr.opts.length || !pr.opts.every(o => oh.some(c => c.u === o.u) && [...g.revealed].some(c => c.u === o.u))) return null;
  const rest = oh.filter(c => !inOpts.has(c.u) && [...g.revealed].some(r => r.u === c.u));
  return rest.length ? rest.map(cid) : null;
}
// tokens the game has no record of (anything but Sheep, Gorz's and Fluff): send each token's facts once, so the game can draw a plain
// token card and show its stats (a player's report, 2026-11-30: Insect Queen's token showed as a black card)
let tokSent = new Set();
function tokenDefs(vw, evs) {
  const ids = new Set((JSON.stringify(vw) + JSON.stringify(evs)).match(/tok-[a-z0-9-]+/g) || []), out = {};
  for (const id of ids) { if (tokSent.has(id)) continue; const d = E.data({ id }); if (!d) continue; tokSent.add(id);
    out[id] = { n: d.n, k: 'token', a: d.a, r: d.r, lv: d.lv, atk: String(d.atk), def: String(d.def), tx: 'A token made by a card effect.' }; }
  return Object.keys(out).length ? out : null;
}
// a play in a few words, for the Rewind list: "Summon Blackwing - Shura the Blue Flame", "Activate Mirror Force", "Battle Phase"
function playWords(key) {
  const o = g.prompt && g.prompt.opts.find(x => x.key === key); const turn = g.turnNo, phase = g.phase;
  if (!o) return { turn, phase, what: 'Your play' };
  const P = g.p[0], c = o.u != null ? [...P.hand, ...P.m, ...P.st, P.fz, ...P.gy, ...P.ban, ...P.extra].find(x => x && x.u === o.u) : null;
  const nm = c ? E.name(c) : '';
  return { turn, phase, what: (nm && !String(o.label).includes(nm) ? `${o.label} ${nm}` : String(o.label)).slice(0, 80), id: c ? E.data(c) && E.data(c).id || null : null };
}
/* replays (1.89): every move of a saved duel in plain words, for the move list. Passes and phase changes are left out (the list is
   grouped by turn and phase), a pick or a yes joins the play it belongs to, and damage joins the last listed move */
function moveText(h, keys) {
  const pr = h.prompt, k = keys[0], o = pr.opts.find(x => x.key === k); if (!o) return null;
  if (['pass', 'end', 'endbp', 'bp', 'n', 'no'].includes(k) && pr.type !== 'pick') return null;
  const all = h.p.flatMap(P => [...P.hand, ...P.extra, ...P.m, ...P.st, P.fz, ...P.gy, ...P.ban, ...P.deck]).filter(Boolean);
  const nm = u => { const c = u != null ? all.find(x => x.u === u) : null; return c ? E.name(c) : ''; };
  if (pr.type === 'pick') return { join: true, text: keys.map(x => { const q = pr.opts.find(y => y.key === x); return q ? (nm(q.u) || q.label) : ''; }).filter(Boolean).join(', ') };
  if (pr.type === 'yesno') { const q = String(pr.text || '').replace(/\?$/, '').trim(); return q && q.length < 80 ? { text: q } : { join: true, text: 'yes' }; }
  if (pr.type === 'choose') return { join: true, text: String(o.label) };
  const n = nm(o.u), label = String(o.label);
  let t = o.kind === 'atk' ? `${n} attacks${/directly/i.test(label) ? ' directly' : ' ' + label.replace(/^Attack:?\s*/i, '')}` : n && !label.includes(n) ? `${label.replace(/: .*$/, '')} ${n}` : label;
  t = t.replace(/^Set face-down (.+)$/, 'Set $1 face-down');
  if (pr.type === 'respond') t = 'Chain: ' + t.replace(/^Activate /, '');
  return { text: t.slice(0, 90) };
}
let rpEnd = null;
function moveList() {
  const h = E.newDuel({ ...g.cfg, quiet: true }), out = [];
  for (let i = 0; i < rp.h.length && h.prompt; i++) {
    const pr = h.prompt, keys = rp.h[i], lp = [h.p[0].lp, h.p[1].lp], at = { p: pr.p, turn: h.turnNo, phase: h.phase };
    let w = null; try { w = moveText(h, keys); } catch (e) { w = null; }
    const last = out[out.length - 1];
    if (w && w.join && last && last.p === at.p && last.turn === at.turn) { last.text += (last.joined ? ', ' : ': ') + w.text; last.joined = true; last.to = i + 1; }
    else if (w && !w.join) out.push({ i, to: i + 1, ...at, text: w.text });
    try { E.act(h, keys, rp.pz[i] || undefined); } catch (e) { rpEnd = { broken: true }; return []; }
    const L = out[out.length - 1]; if (L) { for (const p of [0, 1]) { const d = lp[p] - h.p[p].lp; if (d > 0) (L.dmg = L.dmg || []).push([p, d]); } L.to = Math.max(L.to, i + 1); }
  }
  rpEnd = { turn: h.turnNo, winner: h.winner, done: !h.prompt || h.winner != null, lp: [h.p[0].lp, h.p[1].lp] };
  return out.map(x => ({ i: x.i, to: x.to, p: x.p, turn: x.turn, phase: x.phase, text: x.text + (x.dmg ? x.dmg.map(([p, d]) => ` · ${d} damage to ${p === ME ? 'you' : OPPW}`).join('') : '') }));
}
function newLog() { const out = g.log.slice(logAt); logAt = g.log.length; return out; }
function post() {
  const over = g.winner != null || !g.prompt ? { winner: g.winner, why: g.why, ...(g.wr ? { wr: g.wr } : {}), ...(E.skillCount ? { sk: E.skillCount(g, 0) } : {}) } : null;
  for (const ev of buf) logTurn(ev);
  if (!curve.length || curve[curve.length - 1].turn !== g.turnNo || over) { try { curve.push({ turn: g.turnNo, v: AI.evaluate(g, 0) }); } catch (e) { /* skip */ } }
  const vw = view(), toks = tokenDefs(vw, buf);
  // resume after a crash (Zack, 2026-12-01: "implement picking a duel up after a crash ... allowing a resume if they left their phone
  // idle"): whenever it's your choice, the duel's setup and every move so far go with the update; the game keeps the latest copy
  const resume = !rp && !tut && !over && g.prompt && g.prompt.p === 0 ? { setup, history: g.history, pzs: g.pzs || [], undos, turn: g.turnNo, aiWhy, told } : undefined;
  const say = tutSayOut; tutSayOut = null;
  // Repeat loop (Hotfix v856, a player's idea I-1975): at your free action, the loop you just did by hand (game-engine's E.loopFind)
  let loop = null; try { if (!over && !rp && !tut && g.cfg?.loops && g.prompt && g.prompt.p === 0 && g.prompt.type === 'idle' && E.loopFind) { const L = E.loopFind(g, 0); if (L) loop = { dmg: L.dmg || 0, heal: L.heal || 0, len: L.len || (L.steps || []).length }; } } catch (e) { loop = null; }
  self.postMessage({ type: 'update', loop, events: buf, view: vw, prompt: over || rp ? null : promptFor0(), over, ...(say != null ? { tutSay: say } : {}), log: newLog(), undo: !over && canUndo(), endWin: !over && !!endWinOk(), toks, resume });
  buf = [];
  if (rp) { const nm = c => c ? E.name(c) + (c.pos === 'set' ? ' (set)' : '') : null; const pr = g.prompt;
    self.postMessage({ type: 'rpl', i: rp.i, total: rp.h.length, turn: g.turnNo, phase: g.phase, cpuHand: g.p[1 - ME].hand.map(nm), cpuSet: g.p[1 - ME].st.concat(g.p[1 - ME].m).filter(c => c && c.pos === 'set').map(nm), cpuSetIds: g.p[1 - ME].st.concat(g.p[1 - ME].m).filter(c => c && c.pos === 'set').map(c => cid(c)),
      cpuSets: g.p[1 - ME].st.concat(g.p[1 - ME].m).filter(c => c && c.pos === 'set').map(c => [c.u, cid(c)]),   // which Set card is which: point at one to read it
      next: rp.i < rp.h.length && pr ? { p: pr.p, text: pr.text || pr.type, pick: rp.h[rp.i].map(k => { const o = pr.opts.find(x => x.key === k) || { label: k }; const c = o.u != null ? g.p.flatMap(P => [...P.hand, ...P.m, ...P.st, P.fz, ...P.gy, ...P.extra, ...P.ban]).find(x => x && x.u === o.u) : null; return o.label + (c && !o.label.includes(E.name(c)) ? ' ' + E.name(c) : ''); }).join(', ') } : null, over: !!over });
    return; }
  if (noReview) return;   // quick tests skip the post-match review
  if (over) finishReview(); else if (g.prompt && g.prompt.p === 0) reviewSoon();
}
/* phones: a limit for the computer's whole turn too, not only each choice (a player's report R-2761, 2026-12-27: 32 choices in one turn, up to 10 s
 each, 2 minutes in all). Once its choices this turn have used 15 s, each one gets 4 s, about what 10 s looked at before the core's memory was read faster
 (engine-ygo.js findTop). Other uses of the computer (hints, the review) keep the 10 s. Guard: tests/turn-cap.mjs */
const CHOICE_CAP = 10000, TURN_LONG = 15000, LATE_CAP = 4000;
let turnMs = 0, turnAt = '';
function turnCap() {
  const t = g.turnNo + ':' + g.tp; if (t !== turnAt) { turnAt = t; turnMs = 0; }
  if (AI.setTimeCap) AI.setTimeCap(!lite ? 0 : turnMs >= TURN_LONG ? LATE_CAP : CHOICE_CAP);
}
// the computer answers its own prompts, one update per answer so the game can animate each
function runComputer() {
  if (rp || frozen || mullWait) return; if (tut) return tutRun();
  let guard = 0;
  while (g.prompt && g.prompt.p === 1 && g.winner == null && guard++ < 400) {
    let k;
    /* the computer gives up when it's locked out for good (AI.surrender, R-2626). The words matter: "gave up" in a result means the player quit and
       earns nothing, and any ending other than 0 LP, "couldn't draw" or "gave up" pays the Special win bonus (js/xp.js, server duelFacts) */
    if (!setup.practice && !setup.start && g.prompt.type === 'idle' && AI.surrender && AI.surrender(g, 1)) {
      g.winner = 0; g.why = "The computer couldn't draw and surrendered."; g.log.push('Computer surrendered.'); post(); return; }
    const t0 = AIT ? performance.now() : 0;
    const at = g.history.length; turnCap(); const d0 = Date.now();
    try { k = AI.decide(g, 1, lvv === 'new' ? 'new-' + level : level); if (AI.lastWhy) aiWhy.push({ at, ...AI.lastWhy }); turnMs += Date.now() - d0; }   // lvv 'new': the new levels (Goat first, Zack 2026-12-02); the picker's names stay plain
    catch (e) { console.error(e); const o = g.prompt.opts.find(o => ['pass', 'end', 'endbp', 'n'].includes(o.key)) || g.prompt.opts[0]; k = [o.key]; }
    // an answer the rules turn down (a pick of the wrong number of cards, on the YGOPro engine): try the other sizes it allows, then give up
    try { E.act(g, k); }
    catch (e) { const pr = g.prompt; if (!pr || pr.type !== 'pick') throw e; let done = false;
      for (const n of [pr.max, pr.min, ...Array.from({ length: pr.max }, (_, i) => i + 1)]) { if (done || n < pr.min) continue; try { E.act(g, pr.opts.slice(0, n).map(o => o.key)); done = true; } catch (e2) { /* next size */ } }
      if (!done) throw e; }
    if (lite && AI.setTimeCap) AI.setTimeCap(CHOICE_CAP);
    if (AIT) self.postMessage({ type: 'aitime', ms: Math.round(performance.now() - t0), fmt, level: lvv === 'new' ? 'new-' + level : level });
    post();
  }
}

/* ---------- the review: your choices checked in the background, turns summarised, for hints and the post-match summary ---------- */
const MISTAKE = 900;          // a clear mistake costs at least about one card's worth on the computer's scale (Zack: clear mistakes only)
/* The Gauntlet's power-ups and curses (v1.96, game-engine 2026-12-13), saved in setup so undo, rewind and replays rebuild the same duel:
 lpp [you, cpu] starting LP, hand0 [you, cpu] opening hand size, peek [you see theirs, they see yours], shuf [your mulligans, 0],
 mull: you may redraw your opening hand once (the computer waits until you answer 'keep' or 'mulligan'). */
const SR_RULES = ['light', 'ward', 'tomb', 'rise', 'cast', 'toon', 'gust', 'hide', 'grass'];   // the Shadow Realm's rules, as in js/adventure-on.js
const boardOf = g => JSON.stringify([g.turnNo, g.phase, g.p.map(p => [p.lp, ...['hand', 'm', 'st', 'gy', 'ban', 'deck'].map(z => (p[z] || []).map(c => c ? [c.u, c.pos] : 0))])]);
const twistCfg = s => ({ ...(s && s.lpp ? { lpp: s.lpp } : {}), ...(s && s.hand0 ? { hand0: s.hand0 } : {}), ...(s && s.peek ? { peek: s.peek } : {}), ...(s && s.shuf ? { shuf: s.shuf } : {}), ...(s && s.disc ? { disc: s.disc } : {}), ...(s && s.open ? { open: s.open } : {}), ...(s && s.rise ? { rise: s.rise } : {}), ...(s && s.light ? { light: s.light } : {}), ...(s && s.ward ? { ward: s.ward } : {}), ...(s && s.tomb ? { tomb: s.tomb } : {}), ...(s && s.cast ? { cast: s.cast } : {}), ...(s && s.toon ? { toon: s.toon } : {}), ...(s && s.gust ? { gust: s.gust } : {}), ...(s && s.hide ? { hide: s.hide } : {}), ...(s && s.grass ? { grass: s.grass } : {}) });
let mullWait = false, syncKick = -1;   // syncKick: the spot a 'sync' last restarted the computer at (R-1771)
let lite = false, noReview = false, frozen = false, showCpu = false;   // showCpu: Practice's Show hand switch, the computer's hand face up
   // frozen: Practice setup's live preview, the computer's seat never plays            // phones: the review runs in slower, smaller steps so it never keeps the processor busy (Zack, 2026-11-25: the phone ran hot)
let pending = [], reviewed = [], turnLog = new Map(), curve = [], acts0 = 0, reviewBusy = false;
const keyEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function optWords(h, keys) { // a plain description of an answer: "Normal Summon Sangan", "Breaker the Magical Warrior attacks Dupe Frog"
  const pr = h.prompt; const k = keys[0]; const o = pr.opts.find(x => x.key === k); if (!o) return keys.join(', ');
  const all = [...h.p[0].hand, ...h.p[0].extra, ...h.p[0].m, ...h.p[0].st, h.p[0].fz, ...h.p[0].gy, ...h.p[1].m, ...h.p[1].st].filter(Boolean);
  const c = o.u != null ? all.find(x => x.u === o.u) : null; const nm = c ? E.name(c) : '';
  if (k === 'pass') return pr.type === 'respond' ? 'not responding' : 'passing';
  if (k === 'end') return 'ending your turn'; if (k === 'endbp') return 'ending the Battle Phase'; if (k === 'bp') return 'going to the Battle Phase';
  if (o.kind === 'atk') return `attacking with ${nm}${o.label.replace(/^Attack:?$/, '').replace(/^Attack/, ':').replace(/^: directly/, ' directly').replace(/^: /, ' into ')}`;
  if (pr.type === 'pick') return keys.map(x => (pr.opts.find(y => y.key === x) || {}).label).filter(Boolean).join(', ');
  if (o.kind === 'act' && nm && /^Special Summon\b/i.test(o.label)) return `using ${nm}'s effect`;
  if (o.kind === 'act' && nm && /these effects/i.test(o.label)) return `activating ${nm}`;
  // a label that is the card's own effect text ("Activate this card by targeting 1 monster in your GY; ..."): name the card instead (Zack's screenshot, 2026-12-15)
  if (o.kind === 'act' && nm && (/^Activate this card|[;:]/.test(o.label) || o.label.length > 48)) return `activating ${nm}`;
  // a card effect's own wording from YGOPro ("Place 1 Spell Counter on a card you control"): say whose effect it is
  if (o.kind === 'act' && nm && !/^(Activate|Normal Summon|Set|Special Summon|Flip Summon|Tribute|Change to|Synchro)/.test(o.label) && !o.label.includes(nm))
    return /these effects|^Use|^Activate/i.test(o.label) ? `activating ${nm}` : `using ${nm}'s effect (${o.label.replace(/\.$/, '').replace(/^./, x => x.toLowerCase())})`;
  return nm && !o.label.includes(nm) ? `${o.label.replace(/: .*$/, '')} ${nm}`.replace(/^Activate /, 'activating ').replace(/^Normal Summon /, 'Normal Summoning ').replace(/^Set face-down /, 'Setting ').replace(/^Set /, 'Setting ') : o.label;
}
/* The review names the moment and the target (a player's report R-1772, 2026-12-14: "it does not mention the situation or target. So I
 cannot learn from this"). situation(h): when the choice came, from the prompt the player saw ("Black Rose Dragon is attacking. Respond?"
 becomes "when Black Rose Dragon attacked Sangan"). picksAfter: the cards picked right after a play (its targets, costs, searches), read
 from that line's own answers on the real position. Only what the player could see is named: an opponent's Set card stays "a Set card",
 a card in their hand or Deck is never named. */
const PHW = { draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' };
function seenName(h, c) { if (!c) return 'a card'; if (['hand', 'deck', 'extra', 'm', 'st', 'gy', 'ban'].some(z => (h.p[0][z] || []).some(x => x && x.u === c.u)) || h.p[0].fz && h.p[0].fz.u === c.u) return E.name(c);
  if (c.pos === 'set' && h.p[1].ban.some(x => x && x.u === c.u)) return 'a face-down banished card';
  const zone = ['hand', 'deck', 'extra'].find(z => h.p[1][z].some(x => x && x.u === c.u)); if (zone) return zone === 'hand' ? 'a card in their hand' : 'a card from their Deck';
  if (c.pos === 'set' || c.faceDown) return h.p[1].m.some(x => x && x.u === c.u) ? 'a face-down monster' : 'a Set card'; return E.name(c); }
const andList = n => n.length > 2 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n.join(' and ');
function situation(h) {
  const pr = h.prompt, t = String(pr && pr.text || '').trim(), ph = PHW[h.phase] || '', yours = h.tp === 0; let m;
  if (!pr || pr.type !== 'respond') return ph ? `in your ${ph}` : '';
  if ((m = /^(.+?) was activated( targeting .+?)?\. (Respond\?|Use .*|Your effect .*|.*'s effect can activate.*)$/.exec(t))) return `when ${m[1]} was activated${m[2] || ''}`;
  if ((m = /^(.+?) is attacking\. /.exec(t))) { const d = h.aw && h.aw.t; return `when ${m[1]} attacked${d ? ' ' + seenName(h, d) : h.aw ? ' directly' : ''}`; }
  const sum = h.lastSum && h.lastSum.pos !== 'set' ? E.name(h.lastSum) : 'a monster';
  if (/^You summoned\./.test(t)) return `right after you summoned ${sum}`;
  if (/^Respond to the summon/.test(t)) return `when the computer summoned ${sum}`;
  if ((m = /^Use (.+?)'s triggered effect/.exec(t))) return `when ${m[1]}'s effect could activate`;
  if (/triggered effect/.test(t)) return 'when your effect could activate';
  if (/^Damage Step/.test(t)) return h.aw && h.aw.a ? `in the Damage Step of ${seenName(h, h.aw.a)}'s attack` : 'in the Damage Step';
  if (/^The battle is over/.test(t)) return 'right after a battle';
  if (/is ending its turn/.test(t)) return "in the computer's End Phase";
  if ((m = /^(.+?) is moving ((?:from its .+? )?to (?:its )?[A-Z][\w ]*?Phase(?: \d)?)\./.exec(t))) return `as ${m[1].replace(/^The /, 'the ')} moved ${m[2]}`;
  return ph ? (yours ? `in your ${ph}` : `in the computer's ${ph}`) : '';
}
function pickWords(txt, names, tgt) { const n = andList(names), t = String(txt || '');
  if (tgt) return `targeting ${n}`; if (/discard/.test(t)) return `discarding ${n}`; if (/to Tribute/.test(t)) return `Tributing ${n}`; if (/add to your hand/.test(t)) return `adding ${n} to your hand`;
  if (/Special Summon/.test(t)) return `Special Summoning ${n}`; if (/Material/.test(t)) return `using ${n} as material`; if (/send to the GY/.test(t)) return `sending ${n} to the Graveyard`;
  if (/attack target/.test(t)) return `attacking ${n}`; if (/destroy/.test(t)) return `destroying ${n}`; if (/banish/.test(t)) return `banishing ${n}`;
  if (/return to the hand/.test(t)) return `returning ${n} to the hand`; if (/return to the Deck/.test(t)) return `returning ${n} to the Deck`; if (/take control/.test(t)) return `taking control of ${n}`;
  if (/to equip/.test(t)) return `equipping ${n}`; return `choosing ${n}`; }
function picksAfter(h0, keys, line, pzs) {
  const at = h0.history.length; if (!line || !keyEq(line[at], keys) || ['pass', 'end', 'endbp', 'bp', 'mp2'].includes(keys[0])) return '';   // a pass has no targets (a trigger after it is its own choice)
  let h2; try { h2 = E.clone(h0); E.act(h2, keys, pzs && pzs[at]); } catch (e) { return ''; }
  // a pick is a target only when the play's chain link really targets it (Book of Moon), not a cost or a card picked as it resolves (Allure of Darkness's banish)
  const out = [], tg = new Set();
  for (let i = at + 1, n = 0; n < 6 && i < line.length && h2.prompt && h2.prompt.p === 0 && !['idle', 'respond', 'yesno'].includes(h2.prompt.type); i++, n++) {
    const pr = h2.prompt, k = line[i] || [];
    if (pr.type === 'pick') { const us = k.map(x => pr.opts.find(o => o.key === x)).filter(o => o && o.u != null).map(o => o.u); if (us.length) out.push({ txt: pr.text, us, names: [...new Set(us.map(u => seenName(h2, cardByU(h2, u))))] }); }
    try { E.act(h2, k, pzs && pzs[i]); } catch (e) { break; }
    for (const L of h2.chain || []) for (const x of (L.t || [])) if (x) tg.add(x.u);
  }
  for (const P of h2.plays || []) if (P.at >= at && P.p === 0) for (const x of (P.t || [])) if (x) tg.add(x.u);   // links that already resolved
  return out.slice(0, 2).map(o => pickWords(o.txt, o.names, o.us.every(u => tg.has(u)))).join(', ').replace(/^targeting (.+), targeting /, 'targeting $1 and ');
}
function optId(h, keys) { // the card a play is about (its art shows beside the tip on the end-of-duel screen)
  const o = h.prompt.opts.find(x => x.key === keys[0]); if (!o || o.u == null) return null;
  const all = [...h.p[0].hand, ...h.p[0].extra, ...h.p[0].m, ...h.p[0].st, h.p[0].fz, ...h.p[0].gy, ...h.p[0].ban].filter(Boolean); const c = all.find(x => x.u === o.u); return c ? c.id : null; }
function side(h, p) { const P = h.p[p]; return { lp: P.lp, mons: P.m.filter(Boolean).length, sets: P.st.filter(c => c && c.pos === 'set').length + P.m.filter(c => c && c.pos === 'set').length, st: P.st.filter(Boolean).length, hand: P.hand.length,
  atk: P.m.filter(c => c && c.pos !== 'set').reduce((a, c) => a + (E.atk(h, c) || 0), 0) }; }
// why one line beats another, in plain words, from the positions they lead to
/* A card that was in your Deck when the Hint was asked is only named when you picked it in the line (a search: your choice). A draw is
 a guess at your Deck order, so a drawn card is never planned around (a Discord suggestion, 2026-12-04: on turn 1 the Hint's Then step
 named Allure of Darkness, which Solar Recharge would only have drawn in the computer's line). Picks are 'u<id>' answers in the line. */
function picked(h0, h) { const s = new Set(); for (const k of (h && h.history || []).slice(h0.history.length)) for (const x of k || []) { const m = /^u(\d+)$/.exec(x); if (m) s.add(+m[1]); } return s; }
function unseen(h0, h, u) { return u != null && h0.p[0].deck.some(c => c.u === u) && !picked(h0, h).has(u); }
function whyBetter(h0, kBest, kOther) {
  const hb = AI.lineState(h0, 0, kBest), ho = AI.lineState(h0, 0, kOther); if (!hb || !ho) return [];
  if (hb.winner === 0 && ho.winner !== 0) return ['it wins the duel right now'];
  const b0 = side(hb, 0), b1 = side(hb, 1), o0 = side(ho, 0), o1 = side(ho, 1), out = [];
  const add = (v, txt) => { if (v > 0) out.push([v, txt]); };
  add((o1.lp - b1.lp) / 1000 * 900, `it deals ${o1.lp - b1.lp} more damage`);
  add((b0.lp - o0.lp) / 1000 * 900, `it saves you ${b0.lp - o0.lp} Life Points`);
  add((o1.mons - b1.mons) * 900, `it removes ${o1.mons - b1.mons === 1 ? 'one more of their monsters' : `${o1.mons - b1.mons} more of their monsters`}`);
  add((o1.sets - b1.sets) * 800, `it clears ${o1.sets - b1.sets === 1 ? 'one of their face-down cards' : `${o1.sets - b1.sets} of their face-down cards`}`);
  add((b0.mons - o0.mons) * 850, `it keeps ${b0.mons - o0.mons === 1 ? 'one more monster' : `${b0.mons - o0.mons} more monsters`} on your field`);
  // a hand card counts only when it isn't paid for from the field (Zack, 2026-12-01: a Tribute Set of Jinzo off Sangan was "keeps one
  // more card in your hand"): the gain is the smaller of the hand gain and the gain in hand and field together
  /* card advantage is hand, field and Graveyard together (a player's report, 2026-12-06: the review judged it "only in terms of
   numbers of cards in hand"; Dark Grepher's discard read as "keeps one more card in your hand" though the other play put a Vayu
   or Dark Armed Dragon fuel in the Graveyard). What the other play put to work in the Graveyard is taken off the hand gain, and a
   Graveyard gain of this play is its own reason. */
  const gw = x => (AI.gyWorth ? AI.gyWorth(x, 0) : 0), gB = gw(hb), gO = gw(ho);
  const kept = Math.min(b0.hand - o0.hand, b0.hand + b0.mons + b0.st - (o0.hand + o0.mons + o0.st));
  if (kept > 0) { const v = kept * 700 - Math.max(0, gO - gB);
    add(v, gO > gB ? `it keeps ${kept === 1 ? 'one more card' : `${kept} more cards`} in your hand, worth more there than in your Graveyard`
      : `you end with ${kept === 1 ? 'one more card' : `${kept} more cards`} in your hand and on your field`); }
  if (gB > gO) { const gyO = new Set(ho.p[0].gy.map(c => c.u)), named = [...new Set(hb.p[0].gy.filter(c => !gyO.has(c.u)).map(c => E.name(c)))].slice(0, 2);
    add(gB - gO, named.length ? `it puts ${named.join(' and ')} in your Graveyard, where ${named.length > 1 ? 'they still help' : 'it still helps'} you` : 'it leaves your Graveyard more useful'); }
  add((b0.atk - o0.atk) * 0.4, 'it leaves you a stronger board');
  // their hand only compares when both lines stop in the same turn: ending your turn lets them draw, so a line that stays in your
  // turn always looked like it "takes a card from their hand" (Zack, 2026-12-03: Graceful Charity vs ending the turn)
  const sameTurn = hb.turnNo === ho.turnNo && hb.tp === ho.tp;
  if (sameTurn) add((o1.hand - b1.hand) * 600, `it takes ${o1.hand - b1.hand === 1 ? 'a card' : `${o1.hand - b1.hand} cards`} from their hand`);
  // what the cards themselves do (Zack, 2026-12-01: "this description doesnt say why"): a face-up effect only one line has,
  // a strong card one line saves for later, a card one line adds to your hand
  const R = c => new Set(AI.roles(E.name(c))), nm = c => E.name(c);
  const live = h => h.p[0].m.filter(c => c && c.pos !== 'set');
  const effOf = c => { const d = E.data(c) || {}; const t = String(d.ps && !/^No Edison-Accurate/i.test(d.ps) ? d.ps : d.tx || '').replace(/\.\s/g, '.\u0000').split('\u0000')[0]; return t.length > 110 ? t.slice(0, 107).replace(/\s+\S*$/, '') + '...' : t; };
  const oLive = new Set(live(ho).map(nm));
  for (const c of live(hb)) { const r = R(c); if (oLive.has(nm(c)) || !(r.has('floodgate') || r.has('negation'))) continue;
    add(1500, `${nm(c)}'s effect only works face-up, and it ${r.has('floodgate') ? 'locks your opponent out' : 'stops their plays'}: "${effOf(c)}"`); break; }
  const handB = new Set(hb.p[0].hand.map(c => c.u)), handO = new Set(ho.p[0].hand.map(c => c.u)), deck0 = new Set(h0.p[0].deck.map(c => c.u));
  /* a card from your Deck is named only when it was searched (you pick it). A draw is a guess at your Deck order (the review plays the
   line on a shuffled copy), so drawn cards are only counted (Zack, 2026-12-03: "it wouldnt know he wouldve drawn" Black Luster Soldier) */
  const used = (k => { const m = /^a:(\d+):/.exec(k && k[0] || ''); if (!m) return null; const u = +m[1]; for (const P of h0.p) for (const z of ['hand', 'm', 'st', 'gy']) { const c = P[z].find(x => x && x.u === u); if (c) return c; } return null; })(kBest);
  const utx = used ? (d => String(d.ps && !/^No Edison-Accurate/i.test(d.ps) ? d.ps : d.tx || ''))(E.data(used) || {}) : '';
  const drawsBest = used && (R(used).has('draw') || /\bdraws?\b/i.test(utx)); let drawn = 0;
  for (const c of hb.p[0].hand) { if (handO.has(c.u)) continue; const r = R(c);
    if (deck0.has(c.u)) { if (drawsBest || unseen(h0, hb, c.u)) drawn++; else add(1000, `it gains you a card: ${nm(c)} comes from your Deck to your hand`); }
    else if (r.has('boss')) add(950, `it saves ${nm(c)} for a later turn`); }
  if (drawn) add(1000 * drawn, `it draws you ${drawn === 1 ? 'a card' : `${drawn} cards`}`);
  // a play that opens up another (Sirocco the Dawn makes Bora the Spear's Special Summon possible; a marketing screenshot, 2026-12-01)
  if (hb.prompt && hb.prompt.p === 0 && hb.prompt.type === 'idle' && h0.prompt && h0.prompt.type === 'idle') {
    const had = new Set(h0.prompt.opts.map(o => o.kind + ':' + o.u));
    // never a card the line drew: what you'd draw is a guess (only a searched card, picked by you, can be named)
    const opened = hb.prompt.opts.filter(o => o.u != null && ['sp', 'ns', 'act', 'syn'].includes(o.kind) && !had.has(o.kind + ':' + o.u) && !(deck0.has(o.u) && (drawsBest || unseen(h0, hb, o.u))));
    if (opened.length) add(1200, `it lets you ${optWords(hb, [opened[0].key]).replace(/^Special Summon/, 'Special Summon').replace(/^activating /, 'activate ').replace(/^Normal Summoning /, 'Normal Summon ').replace(/^using /, 'use ').replace(/^Setting /, 'Set ')} next`);
  }
  // never an empty answer (Zack, 2026-12-01: "didnt give any context"): say what the play itself does
  // "puts" is only for a monster that wasn't there yet; one you already had, which the other play gives up, is kept (2026-12-24: Soul Exchange "puts
  // Destiny HERO - Malicious on your field" with Malicious already out; guard H3 in tools/test_hint.js)
  if (!out.length) { const nb = hb.p[0].m.filter(c => c && c.pos !== 'set'), no = new Set(ho.p[0].m.filter(Boolean).map(c => c.u)), had0 = new Set(h0.p[0].m.filter(Boolean).map(c => c.u));
    const only = nb.filter(c => !no.has(c.u)), fresh = only.find(c => !had0.has(c.u)) || only[0];
    if (fresh) add(1, `it ${had0.has(fresh.u) ? 'keeps' : 'puts'} ${E.name(fresh)} (${E.atk(hb, fresh) || 0} ATK) on your field`);
    else if (b0.hand + b0.mons + b0.st > o0.hand + o0.mons + o0.st && gB >= gO) add(1, 'it keeps more cards for you overall');
    else add(1, 'the two plays end close, and this one leaves your field and hand a little stronger'); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]);
}
function replayTo(n) { const h = E.newDuel({ ...g.cfg, quiet: true }); for (let i = 0; i < n; i++) E.act(h, g.history[i], g.pzs && g.pzs[i]); return h; }
function reviewOne(d) {
  const h = replayTo(d.at); if (!h.prompt || h.prompt.p !== 0) return;
  const scores = AI.scoreMoves(h, 0, 'tournament'); if (scores.length < 2) return;
  scores.sort((a, b) => b.v - a.v); const best = scores[0], mine = scores.find(s => keyEq(s.k, d.keys)); if (!mine) return;
  const r = { at: d.at, turn: d.turn, phase: d.phase, type: d.type, did: optWords(h, d.keys) };   // at: Undo and Rewind drop rows after their point
  /* only clear, real mistakes (2026-12-01, a player: the review's comments were mostly bad advice):
   - a line the computer couldn't play out scores -1000000; that's its own failure, not your mistake
   - activating a card against Setting that same card is timing, not a mistake (it told players to Set Card Destruction)
   - the gap must hold when the two plays are scored again: one scoring can swing by a card's worth on a lucky draw */
  const uOf = k => { const o = h.prompt.opts.find(x => x.key === k[0]); return o && o.u != null ? o.u : null; };
  const sameCard = uOf(best.k) != null && uOf(best.k) === uOf(d.keys) && [best.k[0], d.keys[0]].some(k => /^setst:/.test(k)); // Spells and Traps only: Set or Summon a monster is a real choice (Jinzo)
  let clear = !keyEq(best.k, d.keys) && best.v - mine.v >= MISTAKE && best.v < 1e6 && mine.v > -1e5 && !sameCard;
  if (clear) { const again = AI.rescore(replayTo(d.at), 0, 'tournament', [best.k, d.keys]); const gap = again[0].v - again[1].v; if (gap < MISTAKE || again[1].v <= -1e5) clear = false; else best.v = mine.v + Math.min(best.v - mine.v, gap); }
  /* a mistake needs a reason the player can see: when the two plays end with nothing concrete between them (only the "end close" fallback),
   it isn't clear, so it isn't listed (a player's report, R-1851, 2026-12-15: "attack Kycoo with Des Wombat instead" of Injection Fairy Lily) */
  let why0 = null; if (clear) { why0 = whyBetter(h, best.k, d.keys); if (!why0.length || why0.every(w => /^(the two plays end close|it (?:puts|keeps) .* \(\d+ ATK\) on your field$)/.test(w))) clear = false; }
  if (clear) { r.mistake = true; r.loss = Math.round(best.v - mine.v); r.better = optWords(h, best.k); r.why = why0;
    if (/^(ns|sp|a):/.test(best.k[0])) r.suggestedUid=uOf(best.k);
    // R-1772: the moment ("when Black Rose Dragon attacked") and each play's targets ("targeting Black Luster Soldier"), named as the player saw them
    try { r.when = situation(h); const hb = AI.lineState(h, 0, best.k), tb = hb ? picksAfter(h, best.k, hb.history, hb.pzs) : '', td = picksAfter(h, d.keys, g.history, g.pzs);
      if (tb) r.better += ' ' + tb; if (td) r.did += ' ' + td; } catch (e) { /* the plain line still stands */ } r.didId = optId(h, d.keys); r.betterId = optId(h, best.k); }
  /* the play that wins, when the next best one doesn't: a right call too (a player's report R-2950, 2026-12-29: a Cyber-Stein win in one turn was never
   mentioned, since winning scores were left out). summary() keeps it only when that turn did win. */
  else if (d.type === 'idle' && keyEq(best.k, d.keys) && /^(?:ns|sp|a|set|flip):/.test(d.keys[0]) && best.v >= 1e6 && scores[1] && scores[1].v < 1e6) { r.good = r.win = true; r.gain = 1e6; r.why = ['it wins the duel this turn']; }
  else if (keyEq(best.k, d.keys) && !['pass', 'end', 'endbp', 'bp'].includes(d.keys[0]) && scores[1] && best.v - scores[1].v >= MISTAKE && best.v < 1e6) { r.good = true; r.gain = Math.round(best.v - scores[1].v); r.why = whyBetter(h, best.k, scores[1].k); }
  reviewed.push(r);
}
// the reviewer is a second full copy of the engine (100+ MB on a phone): once a duel's review is sent it's closed, and the next duel
// starts a fresh one, so its memory never piles up across duels (Zack, 2026-12-05: "leaner and lighter so crashes are limited")
function rvStop() {
  reviewBusy = false;
  if (RV) {
    RV.onerror = RV.onmessage = null;
    try { RV.terminate(); } catch {}
    RV = null;
  }
  inflight.clear();
}
// review in small steps while you think, so the duel never waits on it
function reviewer() {
  if (RV || rvFail || REVIEWER) return RV;
  if (typeof Worker === 'undefined') { rvFail = true; return null; }
  try { RV = new Worker(self.location.href.replace(/#.*$/, '') + (self.location.search ? '&' : '?') + 'reviewer'); }
  catch (e) { rvFail = true; return null; }
  RV.onmessage = ({ data: m }) => {
    if (m.type !== 'rv') return;
    const d = inflight.get(m.id); if (!d) return;   // a choice taken back by Undo or Rewind, or an earlier duel
    inflight.delete(m.id); if (m.r) reviewed.push(m.r);
    if (finishing) { if (!pending.length && !inflight.size) { finishing = false; self.postMessage({ type: 'summary', summary: summary() }); rvStop(); } }
    else reviewSoon();
  };
  RV.onerror = () => { rvFail = true; for (const d of inflight.values()) pending.unshift(d); rvStop();   // fall back to reviewing here
    // the duel is already over and its review was waiting on this reviewer: finish the rest here, or the results screen waits forever (R-1203, 2026-12-04)
    if (finishing) finishReview(); };
  return RV;
}
// one more try at a fresh reviewer after a failure, so one crash doesn't leave the rest of the duel unreviewed until the end
let rvTries = 0; function rvRetry() { if (rvTries >= 1 || REVIEWER || typeof Worker === 'undefined') return; rvTries++; rvFail = false; if (reviewer()) reviewSoon(); }
function reviewSoon() {
  // An opening hand, a resumed prompt or an empty queue needs no second engine.
  if (!pending.length || reviewBusy || inflight.size) return;
  if (reviewer()) {   // one choice at a time on the reviewer, so it never takes more than one core
    reviewBusy = true;
    const current = RV;
    setTimeout(() => { if (current !== RV) return; // previous duel or failed reviewer
      reviewBusy = false; if (inflight.size || !pending.length || !g) return;
      const d = pending.shift(), id = ++rvId; inflight.set(id, d);
      try { RV.postMessage({ type: 'rv', id, fmt, cfg: g.cfg, history: g.history.slice(0, d.at), pzs: (g.pzs || []).slice(0, d.at), d }); }
      catch (e) { inflight.delete(id); pending.unshift(d); rvFail = true; rvStop(); reviewSoon(); }
    }, lite ? 600 : 40);
    return;
  }
  /* no reviewer worker (it failed or can't start): never review here mid-duel. Each check replays the whole duel and scores it at Tournament level
     on the duel's own worker, so your next action waited seconds behind it (a player's report R-1702, 2026-12-13: Black Luster Soldier's banish
     screen took seconds on Firefox). The choices wait and are checked when the duel ends (finishReview). */
  if (!REVIEWER) { rvRetry(); return; }
  if (reviewBusy || !pending.length) return; reviewBusy = true;
  setTimeout(() => { try { const d = pending.shift(); if (d) reviewOne(d); } catch (e) { console.error('review', e); } reviewBusy = false; if (pending.length && g && g.prompt && g.prompt.p === 0) reviewSoon(); }, lite ? 600 : 40);
}
function logTurn(ev) { // per-turn tallies for the summary's turning points
  const t = ev.turn - ((g && g.turnAdd) || 0); if (!t) return; /* the engine's own count, like the curve */ let L = turnLog.get(t); if (!L) { L = { turn: t, tp: g.tp, dmg: [0, 0], lost: [0, 0], acts: [[], []], summons: [[], []] }; turnLog.set(t, L); }
  if (ev.type === 'damage') L.dmg[ev.p] += ev.n;
  if (ev.type === 'move' && ev.destroyed && ['m', 'st', 'fz'].includes(ev.from)) L.lost[ev.prevCtrl != null ? ev.prevCtrl : ev.owner]++;
  if (ev.type === 'chain') L.acts[ev.p].push(ev.name);
  if (ev.type === 'summon') for (const u of ev.us) { const c = [...g.p[ev.p].m].find(x => x && x.u === u); if (c) L.summons[ev.p].push(E.name(c)); }
}
function summary() {
  const turns = [...turnLog.values()]; const winner = g.winner;
  const seenBetter = new Set(); // the same better play missed several times in one turn is one mistake, not three
  // A short evaluation cannot disprove saving the same card for a winning line.
  const heldForWin = r => winner===0 && r.suggestedUid!=null &&
    !r.why?.includes('it wins the duel right now') && g.history.some((keys,i)=>{
      if(i<=r.at) return false;
      const move=/^(?:ns|sp|a):(\d+)(?::|$)/.exec(keys[0]);
      return move && +move[1]===r.suggestedUid;
    });
  /* You won on this turn: a "better play" from the turn before, or earlier this turn, would only have got in the way (R-2950: Scapegoat against one
   attack puts 4 Tokens where the winning monsters went a turn later). A win you missed is still a mistake. */
  const wonTurn = winner === 0 && g.tp === 0 && g.p[1].lp <= 0 ? g.turnNo : 0, beforeWin = r => wonTurn && r.turn >= wonTurn - 1 && !r.why?.includes('it wins the duel right now');
  const mistakes = reviewed.filter(r => r.mistake && !heldForWin(r) && !beforeWin(r) && !seenBetter.has(r.turn + '|' + r.better) && seenBetter.add(r.turn + '|' + r.better)).sort((a, b) => b.loss - a.loss).slice(0, 5).sort((a, b) => a.turn - b.turn);
  // one winning play a duel, the first of its turn; a play earlier that turn with no reason of its own set the win up
  const wins = reviewed.filter(r => r.win && r.turn === wonTurn).sort((a, b) => a.at - b.at)[0];
  const setUp = r => !r.win && wins && r.turn === wonTurn && r.at < wins.at && (r.why || []).every(w => /^the two plays end close/.test(w)) ? { ...r, why: ['it set up your win this turn'] } : r;
  const good = reviewed.filter(r => r.good && (!r.win || r === wins)).map(setUp).sort((a, b) => b.gain - a.gain).slice(0, 3).sort((a, b) => a.turn - b.turn);
  // the turning point: the biggest swing toward the winner in the computer's view of the position
  let turning = null; for (let i = 1; i < curve.length; i++) { const d = curve[i].v - curve[i - 1].v; const toward = winner === 1 ? -d : d; if (!turning || toward > turning.d) turning = { turn: curve[i].turn, d: toward }; }
  const tl = turning && turnLog.get(turning.turn);
  return { winner, why: g.why, turns: g.turnNo, acts: acts0, mistakes, good, reviewedCount: reviewed.length,
    turning: tl ? { turn: tl.turn, tp: tl.tp, dmg: tl.dmg, lost: tl.lost, acts: tl.acts, summons: tl.summons } : null,
    curve: curve.map(c => ({ turn: c.turn, v: Math.round(Math.max(-12000, Math.min(12000, c.v))) })),
    totals: { dealt: turns.reduce((a, t) => a + t.dmg[1], 0), taken: turns.reduce((a, t) => a + t.dmg[0], 0), lostMine: turns.reduce((a, t) => a + t.lost[0], 0), lostTheirs: turns.reduce((a, t) => a + t.lost[1], 0) } };
}
function finishReview() {
  // check anything still waiting, a few at a time, then send the summary (once the reviewer's last answer is in too)
  finishing = true; const my = ++revGen;
  const step = () => { if (my !== revGen) return;   // a new duel started: its start already sent this game's summary
    for (let i = 0; i < 3 && pending.length; i++) { try { reviewOne(pending.shift()); } catch (e) { console.error(e); } }
    if (pending.length) { self.postMessage({ type: 'reviewing', left: pending.length + inflight.size }); setTimeout(step, 0); }
    else if (!inflight.size) { finishing = false; self.postMessage({ type: 'summary', summary: summary() }); rvStop(); }
    else { self.postMessage({ type: 'reviewing', left: inflight.size });
      // waiting on the reviewer's last answer: if it never comes (stuck or crashed without an error), send the review with what's checked
      // rather than leave the results screen on "Reviewing your duel..." (R-1203, 2026-12-04)
      setTimeout(() => { if (my !== revGen || !finishing || !inflight.size) return; inflight.clear(); finishing = false;
        try { self.postMessage({ type: 'summary', summary: summary() }); } catch (e) { console.error(e); } rvStop(); }, 45000); } };
  step();
}

/* the key moments of one card in a saved duel, newest first, at most 3 (Report a problem, round 2, Dec 6):
   act   it was activated (and the Life Points its controller paid for it, when that came with the activation)
   neg   its activation or effect was negated
   stop  it stopped one of your monsters attacking, or your cards being summoned or used, at a moment you could act (E.why: by = this card)
   lock  it couldn't be used at a moment you could act (E.why on it), with the engine's reasons
   The rule checks run once per turn and phase, at your first free action there, so a long duel stays quick. */
function momentsOf(data, cid) {
  if (!data || !Array.isArray(data.history) || !data.decks || data.engine !== 'ygo') return { list: [], seen: [] };
  cid = cid == null || cid === '' ? null : String(cid);   // the form sends a number, saved lists a string
  const f = data.format || 'edison'; if (fmt !== f) { onlyScripts(f); E.init(CARDS(f), { format: f }); fmt = f; }
  const h = E.newDuel({ decks: data.decks, seed: data.seed, first: data.first || 0, names: ['You', 'Computer'], askPos: true, standbyWin: !!data.standbyWin, drawWin: !!data.drawWin, ssZone: data.ssZone != null ? data.ssZone : undefined, cz: !!data.cz, yv: data.yv || 1, board: data.board || undefined, ...(data.lp ? { lp: data.lp } : {}), ...twistCfg(data), ...(data.start ? { start: data.start } : {}), ...(data.nofind ? { nofind: true, ftfSeat: 0 } : {}), quiet: true });
  const out = [], seenK = new Set(), seenC = new Set(), saw = c => { if (c && c.id != null && typeof c.id !== 'string' && (c.owner === 0 || (/^(m|st|fz|gy|ban)$/.test(c.zone) && c.pos !== 'set'))) seenC.add(String(c.id)); }, turnOf = () => h.turnNo + (h.turnAdd || 0), idOf = c => c && String(E.cardId ? E.cardId(c) : c.id), is = c => c && String(c.id) === cid;
  const add = (k, x) => { const key = k + '|' + turnOf() + '|' + (k === 'lock' ? '' : h.phase + '|' + (x.key || '')); if (seenK.has(key)) return; seenK.add(key); delete x.key; out.push({ k, turn: turnOf(), phase: h.phase, ...x }); };
  const backs = [];   // your cards activated in this step: which monsters they couldn't bring back (R-2448)
  let paid = null;   // Life Points paid as a cost in this step, waiting for the activation it belongs to
  h.hooks = {
    ev: (g, e) => { saw(e.c); saw(e.a); saw(e.t); if (e.cs) e.cs.forEach(saw); if (e.type === 'damage' && !e.battle) paid = { p: e.p, n: e.n, to: g.p[e.p].lp }; },
    note: (g, n) => { const L = n.L; if (L) saw(L.c); if (!L || !cid || !is(L.c)) return;
      if (n.type === 'chain') { const cost = paid && paid.p === L.p ? { n: paid.n, from: paid.to + paid.n, to: paid.to } : null; add('act', { p: L.p, n: E.name(L.c), cost, key: h.history.length }); if (L.p === 0 && out.length && out[out.length - 1].k === 'act') backs.push([out[out.length - 1], L.c]); }
      if (n.type === 'resolve' && L.negated) add('neg', { p: L.p, n: E.name(L.c), key: h.history.length }); } };
  const checked = new Set();
  const look = () => { if (!cid) return; const pr = h.prompt; if (!pr || pr.p !== 0 || pr.type !== 'idle') return; const k = turnOf() + '|' + h.phase; if (checked.has(k)) return; checked.add(k);
    const P = h.p[0], mine = [...P.hand, ...P.m, ...P.st, P.fz].filter(Boolean);
    const onField = h.p.some(Q => [...Q.m, ...Q.st, Q.fz].some(c => c && is(c) && c.pos !== 'set'));
    for (const c of mine) { const self = is(c); if (!self && !onField) continue;
      let r = null; try { r = E.why(h, 0, c.u); } catch (e) { r = null; } if (!r) continue;
      for (const a of r.acts) { if (a.ok || !a.why) continue;
        if (self) { const why = a.why.filter(w => !['unknown', 'works_itself', 'other_place'].includes(w.code)); if (why.length) add('lock', { n: r.n, res: { u: c.u, n: r.n, zone: r.zone, id: +c.id, acts: [{ act: a.act, ok: false, why }] }, key: a.act }); }
        else { const w = a.why.find(w => w.by && is(cardByU(h, w.by.u))); if (w) add('stop', { n: E.name(cardByU(h, w.by.u)), by: w.by.p, tgt: r.n, tid: +c.id, atk: c.zone === 'm' ? (E.atk ? E.atk(h, c) : null) : null, act: a.act, key: c.u + a.act }); } } } };
  for (let i = 0; i < data.history.length && h.prompt; i++) { look(); paid = null; E.act(h, data.history[i], (data.pzs || [])[i] || undefined); for (const [x, c] of backs.splice(0)) { const l = E.stuck && E.stuck(h, 0, c); if (l) x.left = l.s; } }
  if (h.prompt) look();   // where the duel stopped (a give-up, or the report sent mid-turn)
  for (const P of h.p) for (const c of [...P.gy, ...P.ban.filter(x => x.pos !== 'set' || P === h.p[0]), ...P.m, ...P.st, P.fz, ...(P === h.p[0] ? P.hand : [])]) saw(c);
  return { list: out.reverse().slice(0, 3), seen: [...seenC] };
}
const cardByU = (g, u) => { for (const P of g.p) { for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'extra', 'deck']) for (const c of P[z]) if (c && c.u === u) return c; if (P.fz && P.fz.u === u) return P.fz; } return null; };
let waiting = null;   // messages that came in while a duel's card scripts download
function take(m) {
  if (waiting) { waiting.push(m); return; }
  if (m.type !== 'start' || self.ygoBoot || !hasScripts[m.format] || hasScripts[m.format]()) { handle(m); return; }
  waiting = []; fetchScripts(m.format).then(() => null, e => e).then(e => { const q = waiting; waiting = null;
    if (!q.some(x => x.type === 'start')) { if (e) self.postMessage({ type: 'error', dl: true, step: 'start', sid: m.sid, message: 'card scripts did not download (' + m.format + '): ' + (e.message || e) }); else handle(m); }   // a newer duel was asked for meanwhile: that one starts instead
    q.forEach(take); });
}
self.onmessage = ({ data: m }) => { if (BOOTED) take(m); else BOOT.then(() => take(m), e => self.postMessage({ type: 'error', boot: true, message: 'YGOPro failed to load: ' + (e && e.message || e) })); };
function handle(m) {
  try {
    if (m.type === 'rv') {   // the reviewer: check one of your choices and send back its row
      if (fmt !== m.fmt) { onlyScripts(m.fmt); E.init(CARDS(m.fmt), { format: m.fmt }); fmt = m.fmt; }
      g = { cfg: m.cfg, history: m.history, pzs: m.pzs }; reviewed = [];
      try { reviewOne(m.d); } catch (e) { console.error('review', e); }
      self.postMessage({ type: 'rv', id: m.id, r: reviewed[0] || null }); return;
    }
    if (m.type === 'warm') { warm(m.format); return; }
    if (m.type === 'init') {
      // a format whose scripts aren't loaded yet (Perfect Circle) is checked against its script names only (keys-<fmt>.js), then let go again
      const fmtInfo = f => { const K = self.YGO_KEYS && self.YGO_KEYS[f];
        if (K && dropScripts[f]) self.YGO_SCRIPTS[f] = K;
        try { const decks = readiness(f); return { decks, scripted: CARDS(f).filter(c => E.scripted(c.n)).map(c => String(c.id)) }; } finally { if (K && dropScripts[f]) dropScripts[f](); } };
      self.postMessage({ type: 'ready', formats: { goat: fmtInfo('goat'), pc: fmtInfo('pc'), edison: fmtInfo('edison'), ...Object.fromEntries(NEWER.map(f => [f, fmtInfo(f)])) }, tokens: self.TOKEN_ART });
    } else if (m.type === 'start') {
      SID = m.sid ?? null;
      fmt = m.format; level = m.level || 'intermediate'; lvv = m.replay ? (m.replay.lvv || null) : (m.lvv || null); lite = !!m.lite; if (AI.setTimeCap) AI.setTimeCap(lite ? CHOICE_CAP : 0); turnAt = ''; noReview = !!m.noReview; frozen = !!m.preview; showCpu = !!m.showCpu;
      onlyScripts(fmt); E.init(CARDS(fmt), { format: fmt });
      // a deck is a prebuilt deck's name, or a custom deck {name, main, extra} from the deck builder
      const D = self.FORMATS[fmt].decks; const deck = n => { const d = typeof n === 'string' ? D.find(x => x.name === n) : n; return { name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) }; };
      // the last game's review is still finishing (best of three, next game started fast): send its summary now with what's checked,
      // so the saved game gets its own review and the old loop can't send an empty one later (a player's report, 2026-12-03)
      if (finishing && g) { finishing = false; try { self.postMessage({ type: 'summary', summary: summary() }); } catch (e) { console.error(e); } }
      revGen++;
      rvStop(); // release any previous game's reviewer, including on restart or replay
      rvFail = false; rvTries = 0;
      buf = []; logAt = 0; pending = []; reviewed = []; turnLog = new Map(); curve = []; acts0 = 0; tokSent = new Set(); inflight.clear(); finishing = false;
      rp = m.replay ? { h: m.replay.history, pz: m.replay.pzs || [], i: 0, reveal: !!m.replay.reveal } : null;
      ME = m.replay && m.replay.you === 1 ? 1 : 0; OPPW = m.replay && m.replay.online ? ((m.replay.names || [])[1 - ME] || 'your opponent') : 'the computer'; marks = []; undos = 0; markInfo = []; markSnap = []; endWin = null; aiWhy = []; told = [];
      if (m.resume) {   // a saved duel picked up again: rebuilt from its seed and moves (as Undo does), then play goes on
        const R = m.resume; setup = { ...R.setup }; level = setup.level || level; lvv = setup.lvv || null; undos = R.undos || 0; aiWhy = Array.isArray(R.aiWhy) ? R.aiWhy.filter(x => x && x.at < R.history.length) : []; told = Array.isArray(R.told) ? R.told.slice(-50) : [];
        const rebuild = setup => { const g = E.newDuel({ loops: m.loops === true, decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.start ? { start: setup.start } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
          for (let i = 0; i < R.history.length; i++) E.act(g, R.history[i], (R.pzs || [])[i] || undefined);
          if (R.turn != null && g.turnNo !== R.turn) throw new Error('the rebuilt duel did not reach the saved turn');   // the engine changed since: never a wrong board
          return g; };
        g = rebuild(setup);
        // a duel saved with a realm rule it should never have had (2026-12-28) goes on without it, when the board is the same without it
        if (!m.sr && SR_RULES.some(k => setup[k])) { const plain = { ...setup }; for (const k of SR_RULES) delete plain[k]; try { const h = rebuild(plain); if (boardOf(h) === boardOf(g)) { g = h; setup = plain; } } catch (e) { /* the rule already changed this duel: it finishes as it was */ } }
        g.hooks = hooks; logAt = g.log.length;
        const vw = view(); self.postMessage({ type: 'update', events: [], view: vw, prompt: g.prompt && g.prompt.p === 0 ? promptFor0() : null, over: null, log: ['Duel resumed.'], resumed: true, undo: false, toks: tokenDefs(vw, []) });
        runComputer(); return;
      }
      tut = m.tutorial ? { steps: m.tutorial.steps, i: 0 } : null; tutSayOut = tutSayPend = null;
      if (tut) {   // the tutorial: the exact setup engine-ygo/tests/tutorial-duel.mjs checks (no shuffle, 4000 LP, you first from the preset board)
        noReview = true;
        g = E.newDuel({ decks: [deck(m.you), deck(m.cpu)], seed: 1, first: 0, noShuffle: true, names: ['You', 'Big Brother'], lp: 4000, yv: 6, board: m.board });   // yv 6: the rules revision the test plays (engine-ygo/test.mjs)
        setup = { format: fmt, level, decks: [deck(m.you), deck(m.cpu)], seed: 1, first: 0, board: m.board, lp: 4000, yv: 6, tutorial: true, ...(YGO ? { engine: 'ygo' } : {}) };
        g.hooks = hooks;
        for (const p of [0, 1]) for (const c of g.p[p].hand) buf.unshift({ type: 'move', u: c.u, id: p === ME ? cid(c) : null, from: 'deck', to: 'hand', owner: p, ctrl: p, reason: 'deal', zi: -1 });
        post(); runComputer(); return;
      }
      // the Standby Phase response window (2026-11-29); a saved duel replays with the setting it was played under (older duels had none)
      const standbyWin = m.replay ? !!m.replay.standbyWin : true, drawWin = m.replay ? !!m.replay.drawWin : true;
      // Special Summon zone pick (Dec 4): the player's seat when Zone selection is on; a saved duel replays with what it was played under
      const ssZone = (m.replay ? m.replay.ssZone : m.ssZone) === 0 ? 0 : undefined;
      // yv: the YGOPro layer's rules revision (game-engine, 2026-12-01): new duels play revision 2; a replayed duel uses the one it was saved with (1 before)
      const yv = m.replay ? (m.replay.yv || 1) : (+((/[?&]yv=([1-9]\d?)\b/.exec(self.location.search) || [])[1]) || 36);   // 36: Dekoichi counts Bokoichi as its effect resolves (tests/rev36-dekoichi.mjs); 35: in Goat, a negated Spell or Trap isn't paid for (tests/rev35-upkeep.mjs); 34: Substep 5 has its own chain in Edison and Tengu (tests/rev34-substep5.mjs); 33: Spirit of the Six Samurai protects from card effects in Perfect Circle (tests/rev33-spirit.mjs); 32: Deck costs under Macro Cosmos, chain order after a battle, Ultimate Offering (tests/rev32-dec31.mjs); 31: a face-down monster takes no ATK or DEF change from its own effect (tests/rev31-face-down-atk.mjs); 30: two Soul Exchanges give two Tributes outside Normal Summons too (tests/rev30-soul-exchange.mjs); 29: declining an on-Summon effect keeps ignition priority (tests/rev29-priority.mjs); 28: a Continuous Trap whose effect was negated doesn't hold its monster (tests/rev28-negated-hold.mjs); 27: Geartown misses the timing when its controller activates a new Field Spell (tests/rev27-geartown.mjs); 26: Sinister Serpent and Treeborn Frog can't be activated while negated in the Graveyard (tests/rev26-negated-gy.mjs). 25: a monster can Special Summon itself from the Graveyard under Necrovalley in Tengu, REDU and HAT (tests/rev25-necrovalley.mjs). 24: Inspection, Gladiator Beast Darius and A Wingbeat of Giant Dragon as ruled at the time (tests/rev24-dec26.mjs); 23: cards that send a card to the Graveyard "to" do something need it to get there (tests/rev23-sent-to-gy.mjs). 22: about 40 cards play by their period text and rulings (tests/rev22-period-text.mjs). 21: Appropriate works in your own Draw Phase, as printed (R-2507). 20: Royal Oppression can negate as it is flipped face-up, Edison and later (R-2539). 19: Nightmare Wheel keeps its hold on a monster turned face-down, Edison and later. 18: Mist Valley Falcon chooses its target before it returns a card, and can stop on a replay. 17: passing your own Solemn Judgment no longer uses up ignition priority after a Summon (R-2480). 16: Goat's Chaos Emperor Dragon has no once-per-turn limit and can follow other effects (R-2467). 15: negating Goblin Attack Force and the like lifts their hold in Defense Position (R-2369). 14: a Special Summon lock that loses a battle holds through Substep 5, Edison (R-2343). 13: a card with no zone picked goes to the free zone nearest the center (Dec 21). 12: PC Curtain lock. 11: restore owner triggers (R-1979). Replay-only 10: a leave-field trigger of a monster you control but don't own is yours (R-1920)   // 9: pick the Spell & Trap zone for a Relinquished / Thousand-Eyes equip (I-1604) and a negated equip Spell no longer equips (R-1624), 2026-12-12   // 8: a summon by the resolving Chain Link 1 gets ignition priority (R-1543, 2026-12-11)   // 7: dice and coins well mixed from the first roll (R-1372, 2026-12-08); 6: each player's own Deck shuffle (R-1236, 2026-12-05)   // new duels play rules revision 5 (5: Edison trigger and Set Trap windows kept open, 2026-12-02); before: 4 (2: since 1.85; 3: Edison rules; 4: Goat rules, game-engine 2026-12-01, 2026-12-01); saved duels keep their own; ?yv=1 or 2 tries an older one
      // an empty search (duel batch 2a, game-engine 2026-12-02): new duels tell the game when a search finds nothing, and pause for your
      // Fail to find; saved duels replay with the setting they were played under (older duels had none)
      const nofind = m.replay ? !!m.replay.nofind : true;
      // Starting Life Points (I-1294, Dec 6): 4000 duels carry lp in their setup; 8000 (every older duel) carries nothing
      const lp = (m.replay ? m.replay.lp : m.lp) === 4000 ? 4000 : 0;
      // the Gauntlet's twists (v1.96): each seat's own Life Points and opening hand; saved with the duel so it replays the same
      const tw0 = m.replay || m, twist = { ...(Array.isArray(tw0.lpp) ? { lpp: tw0.lpp.map(x => +x || 0) } : {}), ...(Array.isArray(tw0.hand0) ? { hand0: tw0.hand0.map(x => +x | 0) } : {}), ...(Array.isArray(tw0.peek) ? { peek: tw0.peek.map(x => x ? 1 : 0) } : {}), ...(Array.isArray(tw0.shuf) ? { shuf: tw0.shuf.map(x => +x | 0) } : {}), ...(Array.isArray(tw0.disc) ? { disc: tw0.disc.map(x => +x | 0) } : {}), ...(Array.isArray(tw0.open) ? { open: tw0.open.map(x => +x | 0) } : {}), ...(tw0.rise ? { rise: 1 } : {}), ...(tw0.light ? { light: 1 } : {}), ...(tw0.ward ? { ward: 1 } : {}), ...(tw0.tomb ? { tomb: 1 } : {}), ...(tw0.cast ? { cast: 1 } : {}), ...(tw0.toon ? { toon: 1 } : {}), ...(tw0.gust ? { gust: 1 } : {}), ...(tw0.hide ? { hide: 1 } : {}), ...(tw0.grass ? { grass: 1 } : {}) };
      g = E.newDuel({ decks: [deck(m.you), deck(m.cpu)], seed: m.seed, first: m.first || 0, names: m.replay && m.replay.online ? [0, 1].map(i => i === ME ? 'You' : (m.replay.names || [])[i] || 'Opponent') : ['You', 'Computer'], askPos: true, standbyWin, drawWin, ssZone, cz: !!(m.replay && m.replay.cz), yv, board: m.board || undefined, ...(lp ? { lp } : {}), ...twistCfg(twist), ...(m.start ? { start: m.start } : {}), ...(nofind ? { nofind: true, ftfSeat: 0 } : {}), ...(m.loops === true && !m.replay && !m.tutorial && E.loopFind ? { loops: true } : {}) });   // board: a preset position (the ?demo recordings); loops: the engine notes your answers so a loop can be repeated (Hotfix v856)
      setup = { format: fmt, level, decks: [deck(m.you), deck(m.cpu)], seed: m.seed, first: m.first || 0, board: m.board || null, ...(m.start ? { start: m.start, practice: true } : {}), standbyWin, drawWin, ...(lp ? { lp } : {}), ...twist, ...(ssZone === 0 ? { ssZone } : {}), ...(m.replay && m.replay.cz ? { cz: true } : {}), yv, ...(nofind ? { nofind: true } : {}), ...(lvv ? { lvv } : {}), ...(m.rule ? { rule: m.rule } : {}), ...(YGO ? { engine: 'ygo' } : {}) };   // rule: 'nobanlist' (No Banlist, v1.92)   // engine: which rules played it (a YGOPro duel replays only on YGOPro)
      // Dedicated export worker. Use the same setup, zone choices and version as Watch.
      if (m.exportLog && rp) {
        for (let i=0; i<rp.h.length; i++) {
          if (!g.prompt) throw Error('Replay ended before the final move');
          E.act(g,rp.h[i],rp.pz[i] || undefined);
        }
        self.postMessage({type:'exportLog',lines:g.log});
        return;
      }
      g.hooks = hooks;
      // the opening hands were dealt before the hooks were attached: send them as draws
      // a practice board (m.start) appears at once from the view, without dealing every placed card (it took about 25 s on Relaxed)
      mullWait = !!(m.mull && !m.replay && !m.start && !tut); if (mullWait) setup.mull = 1;   // Mulligan power-up: hold the duel until you keep or redraw
      if (!m.start) for (const p of [0, 1]) for (const c of g.p[p].hand) buf.unshift({ type: 'move', u: c.u, id: p === ME ? cid(c) : null, from: 'deck', to: 'hand', owner: p, ctrl: p, reason: 'deal', zi: -1 });
      post(); runComputer();
      if (rp) { let moves = []; rpEnd = null; try { moves = moveList(); } catch (e) { console.error('moves', e); rpEnd = { broken: true }; }
        // the check (1.89): a saved duel is only shown if replaying it ends the way it really ended (same turn, same winner, or a give-up
        // with no winner yet). A duel from an older engine revision can drift; it's refused rather than shown wrong
        const x = m.replay.expect, e2 = rpEnd || {}; let ok = !e2.broken;
        if (ok && x) { if (x.turn && e2.turn !== x.turn) ok = false; else if (x.winner != null && e2.winner !== x.winner && !(e2.winner == null && /gave up|surrender|quit|restart/i.test(x.why || ''))) ok = false; }
        self.postMessage({ type: 'rmoves', moves, ok, end: e2 }); }
    } else if (m.type === 'seek') {
      // replays (1.89): jump to a move. The duel is rebuilt from its seed up to move n, with no animations, and the board redrawn as it is there
      if (!rp || !g) return; const n = Math.max(0, Math.min(rp.h.length, m.to | 0));
      const h = E.newDuel({ ...g.cfg, quiet: true }); for (let i = 0; i < n && h.prompt; i++) E.act(h, rp.h[i], rp.pz[i] || undefined);
      g = h; g.hooks = hooks; rp.i = n; buf = []; logAt = g.log.length;
      const vw = view(); self.postMessage({ type: 'update', events: [], view: vw, prompt: null, over: null, log: [], reset: true, rewound: true, fullLog: true, toks: tokenDefs(vw, []) });
      buf = []; post();
    } else if (m.type === 'reveal') {
      // replays: Show both hands (for study) puts the other side's hand and Set cards face up
      if (!rp || !g) return; rp.reveal = !!m.on; post();
    } else if (m.type === 'rewindList') {
      // Rewind (a player's request, 2026-12-01: "go back to a chosen point and play on"): every play you made, newest last
      self.postMessage({ type: 'rewindList', points: markInfo.map((x, i) => ({ i, ...x })) });
    } else if (m.type === 'rewindPeek') {
      // Rewind preview (a player's ask, 2026-12-03: "a view window to see the board state... before sending you there"): the board just
      // before that play, rebuilt on a copy; the duel itself is untouched
      const i = m.i | 0; if (!setup || i < 0 || i >= marks.length) return;
      const target = marks[i], hist = g.history.slice(0, target), pz = (g.pzs || []).slice(0, target);
      const g2 = E.newDuel({ decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.start ? { start: setup.start } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
      for (let k = 0; k < hist.length; k++) E.act(g2, hist[k], pz[k] || undefined);
      const keep = g; let v = null; try { g = g2; v = view(); } finally { g = keep; }
      self.postMessage({ type: 'rewindPeek', i, view: v });
    } else if (m.type === 'rewind' || m.type === 'rewindAt') {
      // rewindAt (a judge's Go back, automated rulings 1.93): to your last choice before the move at history index m.at
      if (m.type === 'rewindAt') { let k = -1; marks.forEach((x, j) => { if (x < m.at) k = j; }); m.i = k; }
      const i = m.i | 0; if (!setup || i < 0 || i >= marks.length) return;
      endWin = null;
      const target = marks[i]; marks = marks.slice(0, i); markInfo = markInfo.slice(0, i); tallyBack(markSnap[i]); markSnap = markSnap.slice(0, i);
      const hist = g.history.slice(0, target), pz = (g.pzs || []).slice(0, target);
      const g2 = E.newDuel({ decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.start ? { start: setup.start } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
      for (let k = 0; k < hist.length; k++) E.act(g2, hist[k], pz[k] || undefined);
      g = g2; g.hooks = hooks; buf = []; logAt = g.log.length;
      pending = pending.filter(x => x.at < target); reviewed = reviewed.filter(x => x.at < target); aiWhy = aiWhy.filter(x => x.at < target); for (const [id, d] of inflight) if (d.at >= target) inflight.delete(id);
      setup.rewound = (setup.rewound || 0) + 1;   // a rewound duel is practice: the game doesn't count or send it
      self.postMessage({ type: 'update', events: [], view: view(), prompt: promptFor0(), over: null, log: g.log.slice(), fullLog: true, rewound: true, reset: true, undo: canUndo() });
    } else if (m.type === 'reopenEnd') {
      if (!endWinOk()) { self.postMessage({ type: 'update', events: [], view: view(), prompt: promptFor0(), over: null, log: [], undo: canUndo(), reopened: false }); return; }
      const target = endWin.at; endWin = null;
      const hist = g.history.slice(0, target), pz = (g.pzs || []).slice(0, target);
      const g2 = E.newDuel({ decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.start ? { start: setup.start } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
      for (let i = 0; i < hist.length; i++) E.act(g2, hist[i], pz[i] || undefined);
      g = g2; g.hooks = hooks; buf = []; logAt = g.log.length;
      pending = pending.filter(x => x.at < target); reviewed = reviewed.filter(x => x.at < target); aiWhy = aiWhy.filter(x => x.at < target); for (const [id, d] of inflight) if (d.at >= target) inflight.delete(id);
      self.postMessage({ type: 'update', events: [], view: view(), prompt: promptFor0(), over: null, log: g.log.slice(), fullLog: true, reset: true, rewound: true, reopened: true, undo: canUndo() });
    } else if (m.type === 'keep' || m.type === 'mulligan') {   // the Gauntlet's Mulligan: keep the opening hand, or redraw it once (v1.96)
      if (!mullWait || !g) return; mullWait = false; setup.mull = m.type === 'keep' ? 'kept' : 'redrew';
      if (m.type === 'mulligan') {
        setup.shuf = [1, 0];   // only your Deck is shuffled again; the computer's hand, the coin and the seed stay
        g = E.newDuel({ decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
        g.hooks = hooks; buf = []; logAt = g.log.length;
        self.postMessage({ type: 'update', events: [], view: view(), prompt: promptFor0(), over: null, log: ['You redrew your opening hand.'], reset: true, undo: canUndo() });
      } else post();
      runComputer();
    } else if (m.type === 'undo') {
      if (!canUndo() || !g.prompt || g.prompt.p !== 0) return;
      endWin = null;
      const target = marks.pop(), wasPass = (markInfo.pop() || {}).what === 'Passed'; tallyBack(markSnap.pop());
      const hist = g.history.slice(0, target), pz = (g.pzs || []).slice(0, target);
      const g2 = E.newDuel({ decks: setup.decks, seed: setup.seed, first: setup.first, names: ['You', 'Computer'], askPos: true, standbyWin: setup.standbyWin, drawWin: setup.drawWin, ssZone: setup.ssZone != null ? setup.ssZone : undefined, cz: !!setup.cz, yv: setup.yv || 1, board: setup.board || undefined, ...(setup.lp ? { lp: setup.lp } : {}), ...(setup.start ? { start: setup.start } : {}), ...(setup.nofind ? { nofind: true, ftfSeat: 0 } : {}), ...twistCfg(setup) });
      for (let i = 0; i < hist.length; i++) E.act(g2, hist[i], pz[i] || undefined);
      g = g2; g.hooks = hooks; buf = []; logAt = g.log.length;
      pending = pending.filter(x => x.at < target); reviewed = reviewed.filter(x => x.at < target); aiWhy = aiWhy.filter(x => x.at < target); for (const [id, d] of inflight) if (d.at >= target) inflight.delete(id);
      if (!m.back) { undos++; setup.undos = undos; }   // backing out of a pick (Cancel) isn't counted as an Undo
      self.postMessage({ type: 'update', events: [], view: view(), prompt: promptFor0(), over: null, log: [m.back ? 'You backed out.' : wasPass ? 'You took back your last pass.' : 'You took back your last play.'], reset: true, undo: canUndo() });
    } else if (m.type === 'step') {
      if (!rp || !g) return;
      for (let n = 0; n < (m.n || 1) && rp.i < rp.h.length && g.prompt; n++) { try { E.act(g, rp.h[rp.i], rp.pz[rp.i] || undefined); } catch (e) { self.postMessage({ type: 'error', message: 'replay stopped at move ' + rp.i + ': ' + e.message }); rp.i = rp.h.length; break; } rp.i++; if (!m.quiet) post(); }
      if (m.quiet) post();
    } else if (m.type === 'act') {
      if (!g || !g.prompt || g.prompt.p !== 0) return;
      if (tut) {   // the tutorial takes only this step's option; anything else (a stale tap) just shows the step again
        if (tutWhat() !== 'you' || m.keys[0] !== tutKey(g.prompt, tut.steps[tut.i])) { post(); return; }
        tutSayPend = tut.i; tut.i++; try { E.act(g, m.keys, m.pz || undefined); } catch (e) { console.error('tutorial step', e && e.message); tut.i--; tutSayPend = null; post(); return; }
        if (tutWhat() !== 'auto') { tutSayOut = tutSayPend; tutSayPend = null; }
        post(); runComputer(); return;
      }
      // remember your choice for the review (free actions and responses with more than one option)
      acts0++; if ((g.prompt.type === 'idle' || g.prompt.type === 'respond') && g.prompt.opts.length > 1) pending.push({ at: g.history.length, keys: m.keys, turn: g.turnNo, phase: g.phase, type: g.prompt.type });
      if (!rp && (g.prompt.type === 'idle' || (g.prompt.type === 'respond' && (m.keys[0] !== 'pass' || m.up)))) { marks.push(g.history.length); markInfo.push(m.keys[0] === 'pass' ? { turn: g.turnNo, phase: g.phase, what: 'Passed' } : playWords(m.keys[0])); markSnap.push(tallySnap()); }   // the start of a play, or a pass you chose (Undo one pass, Dec 5), for undo and Rewind   // the start of a play, for undo and Rewind
      if (!rp) endWin = g.prompt.type === 'respond' && m.keys[0] === 'pass' && g.phase === 'end' && g.tp !== 0 ? { at: g.history.length, turn: g.turnNo } : null;   // kept only until your next choice
      // an answer the engine turns down (a stale tap) is dropped and the same choice is shown again, so the duel never freezes (R-1317, 2026-12-07)
      try { E.act(g, m.keys, m.pz || undefined); } catch (e) { console.error('dropped an answer', e && e.message); if (pending.length && pending[pending.length - 1].at === g.history.length) pending.pop(); if (marks.length && marks[marks.length - 1] === g.history.length) { marks.pop(); markInfo.pop(); markSnap.pop(); } post(); return; }
      post(); runComputer();
    } else if (m.type === 'loop') {
      /* Repeat loop (Hotfix v856): play the loop again, one answer at a time through E.act (so every step stays legal), the computer
         answering its own windows as usual. Stops after m.times loops, when a step isn't on offer, the computer responds, or the duel ends. */
      if (!g?.cfg?.loops || g.winner != null || rp || tut || !g.prompt || g.prompt.p !== 0 || g.prompt.type !== 'idle' || !E.loopFind) return;
      const L = E.loopFind(g, 0); if (!L) { post(); return; }
      const want = Math.max(1, Math.min(99, m.times | 0 || 1)), run = { k: 0 }; let done = 0, guard = 0;
      while (g.winner == null && guard++ < 20000) {
        const x = E.loopNext(g, L, run);
        if (x === 'wait') { if (!g.prompt || g.prompt.p !== 1) break; runComputer(); continue; }
        if (!x) break;
        // a loop is counted done as the next one starts: stop there, back at your free action, once the asked number is played
        if ((run.done || 0) > done) { done = run.done; if (done >= want && g.prompt && g.prompt.p === 0 && g.prompt.type === 'idle') break; post(); }
        acts0++;
        try { E.act(g, x.keys, x.pz || undefined); } catch (e) { console.error('loop step', e && e.message); break; }
      }
      post(); runComputer();
    } else if (m.type === 'checksetup') {
      // Practice mode (v1.90): the engine's check of a setup before Play (E.checkSetup, game-engine Dec 5): one plain line per problem
      let lines = []; try { if (!g || fmt !== m.format) { fmt = m.format; E.init(CARDS(fmt), { format: fmt }); } lines = E.checkSetup({ decks: [deck0(m.you), deck0(m.cpu)], board: m.board, start: m.start, first: m.first }); } catch (e) { lines = ['This setup could not be checked: ' + (e && e.message || e)]; }
      // Practice under No banlist (m.nb): the format's Forbidden and Limited counts don't apply, 3 of a card still does (E.checkSetup has no rule switch yet, so its banlist lines are dropped here)
      if (m.nb) lines = lines.filter(l => !/ copies of .+; the limit is [0-2]\.$/.test(l));
      postMessage({ type: 'checksetup', id: m.id, lines });
    } else if (m.type === 'moments') {
      // Report a problem, round 2 (Zack approved, Dec 6; play/mockups/report-rules ?flow=after / ?flow=home): replay a saved duel on a copy
      // of the engine and list one card's key moments for the report form. Never touches the live duel (there is none on the results or home screen)
      const t0 = Date.now(); let list = [], seen = [], ok = true;
      try { ({ list, seen } = momentsOf(m.data, m.cid != null ? String(m.cid) : '')); } catch (e) { console.error('moments', e); ok = false; }
      postMessage({ type: 'moments', id: m.id, list, seen, ok, ms: Date.now() - t0 });
    } else if (m.type === 'why') {
      // (the real duel, never a copy: the probe needs it and puts the core's memory back after)
      // Why can't I do this? (option B, Hotfix v695): the engine's reasons for a card the player tapped (E.why, game-engine Dec 5). Never changes the duel
      let res = null; try { if (g && !rp) { const last0 = g.told && g.told[g.told.length - 1]; if (m.u != null) res = E.why(g, 0, m.u, { record: !!m.record });
        if (m.check) { const P = g.p[0], c = (m.u != null && [...P.hand, ...P.m, ...P.st, P.fz, ...P.gy].find(x => x && x.u === m.u)) || [...P.gy, ...P.ban].reverse().find(x => x && String(x.id) === String(m.cid)), stop = c ? E.stops(g, 0, c) : []; if (stop.length) res = { ...(res || { u: c.u, n: E.name(c), zone: c.zone, acts: [] }), stop }; } if (m.record && g.told && g.told.length && g.told[g.told.length - 1] !== last0) { told.push(g.told[g.told.length - 1]); if (told.length > 50) told.shift(); } } } catch (e) { console.error(e); res = null; }
      postMessage({ type: 'why', id: m.id, res });
    } else if (m.type === 'ruling') {
      /* Request a ruling (1.93): "Why did that happen?" for a play that resolved. game-engine's E.plays lists the resolved plays (newest
         first) and E.happened explains one in fixed sentences; both only read the duel. An engine without them answers [] and null. Each
         play also carries line, the last duel log line of its resolution (and lines, its last few), so the game can put its Why? key there. */
      let res = m.q === 'plays' ? [] : null;
      try { if (g && !rp && typeof E.plays === 'function' && typeof E.happened === 'function') {
        if (m.q === 'plays') res = E.plays(g, 0).map(x => { let h = null; try { h = E.happened(g, x.id, 0); } catch (e) { h = null; } const L = (h && h.lines) || []; return { ...x, line: L.length ? L[L.length - 1] : null, lines: L.slice(-6) }; });
        else if (m.q === 'happened') res = E.happened(g, m.pid, 0) || null; } } catch (e) { console.error(e); res = m.q === 'plays' ? [] : null; }
      postMessage({ type: 'ruling', id: m.id, q: m.q, res });
    } else if (m.type === 'costpeek') {
      // Pay the cost first, then pick the zone (a player's ask, Dec 3): does this play ask you to pick a card (a cost) before it lands?
      let cost = false; try { if (g && g.prompt && g.prompt.p === 0) { const h = E.clone(g); h.hooks = null; E.act(h, m.keys); cost = !!(h.prompt && h.prompt.p === 0 && h.prompt.type === 'pick'); } } catch (e) { cost = false; }
      postMessage({ type: 'costpeek', id: m.id, cost });
    } else if (m.type === 'sync') {
      /* a lost choice (R-1771, 2026-12-14): the screen said "The computer is playing…" with nothing queued, while the duel was waiting on
         you (Future Fusion's Standby Phase activation, Respond?). The game asks here when it has had no choice and no update for a while:
         a choice of yours is sent again; a computer's choice nobody answered is played now (once per spot, so a failing one can't loop) */
      self.postMessage({ type: 'alive' });   // the game restarts a duel host that never says this (R-2684)
      if (!g || rp || frozen || mullWait || g.winner != null || !g.prompt) return;
      if (g.prompt.p === 0) { const vw = view(); self.postMessage({ type: 'sync', view: vw, prompt: promptFor0(), undo: canUndo(), endWin: !!endWinOk(), toks: tokenDefs(vw, []) }); return; }
      if (syncKick !== g.history.length) { syncKick = g.history.length; runComputer(); }
    } else if (m.type === 'deckSummary') {
      if (!g || rp || ME !== 0 || g.winner != null) return;
      const counts = new Map();
      for (const c of g.p[0].deck) counts.set(c.id,(counts.get(c.id)||0)+1);
      self.postMessage({type:'deckSummary',request:m.request,cards:[...counts].sort(([a],[b])=>String(a).localeCompare(String(b)))});
    } else if (m.type === 'hint') {
      // the play Tournament would make here, and why it beats the next best. AI.best is the same decision path as the computer's own
      // (must-do plays, the lookahead, the last checks; only slips and noise left out), so every rule the computer learns reaches the
      // Hint too (Zack, 2026-11-30: "make sure the hint engine is being updated as the cpu gets smarter"; guard AI11)
      if (!g || !g.prompt || g.prompt.p !== 0) return;
      // tests can ask for a cheaper level (tools/test_worker.js quick mode); the game always uses Tournament
      const b = AI.best(g, 0, m.level || 'tournament'), keys = b.keys, alt = b.scores && b.scores[1] ? b.scores[1].k : null;
      const o = g.prompt.opts.find(x => x.key === keys[0]);
      let why = []; try { if (alt) why = whyBetter(g, keys, alt); } catch (e) { /* no reason */ }
      // the plan, not a menu (Zack, 2026-12-01: Tribute Summon Jinzo, "next best" Special Summon BLS, when you should do both): the
      // play the computer would make right after this one, while it's still your move, shows as "Then"
      let then = null; try { const hb = AI.lineState(g, 0, keys);
        if (hb && hb.prompt && hb.prompt.p === 0 && hb.prompt.type === 'idle' && hb.tp === 0 && hb.winner == null) { const nk = AI.best(hb, 0, m.level || 'tournament').keys;
          const no = nk && hb.prompt.opts.find(x => x.key === nk[0]); // never a card you'd only have drawn in the line (see unseen)
          if (nk && !['pass', 'end', 'endbp'].includes(nk[0]) && !(no && unseen(g, hb, no.u))) then = optWords(hb, nk);
          // a Trap lock goes first so the next summons are safe from their Set Traps
          const c0 = o && o.u != null && [...g.p[0].hand, ...g.p[0].m].find(c => c && c.u === o.u), tx = c0 ? (d0 => String(d0.ps && !/^No Edison-Accurate/i.test(d0.ps) ? d0.ps : d0.tx || ''))(E.data(c0) || {}) : '';
          if (then && (o.kind === 'ns' || o.kind === 'sp') && /Trap Cards?,? (and their effects on the field,? )?cannot be activated/i.test(tx) && g.p[1].st.some(c => c && c.pos === 'set'))
            why = [`do it first, so their Set Traps can't be used against your next plays`, ...why].slice(0, 3); } } catch (e) { /* no plan */ }
      self.postMessage({ type: 'hint', keys, label: o ? o.label : '', words: optWords(g, keys), why, next: alt && !then ? optWords(g, alt) : null, then, u: o && o.u != null ? o.u : null });
    } else if (m.type === 'report') {
      if (!g || !setup) return;
      const pr = g.prompt;
      self.postMessage({ type: 'report', for: m.for || 'report', data: { ...setup, v: parseInt(V) || 0, history: g.history, pzs: g.pzs || [], aiWhy: m.for === 'save' ? aiWhy : aiWhy.slice(-150), told: told.slice(-20), turn: g.turnNo, phase: g.phase, waiting: pr ? { p: pr.p, type: pr.type, text: pr.text || '' } : null, winner: g.winner, log: g.log.slice(-30) } });
    } else if (m.type === 'side') {
      // best of three (1.87): the computer sides between games with AI.side (game-engine), from the player's cards it saw last game
      const seen = []; if (g) { const P = g.p[0]; for (const c of [...P.gy, ...P.ban, ...P.m, ...P.st, P.fz]) if (c && c.pos !== 'set' && typeof cid(c) !== 'string') seen.push(String(cid(c))); }
      let out = { main: m.main, side: m.side };
      try { if (typeof AI !== 'undefined' && AI.side && (m.side || []).length) out = AI.side(m.main, m.side, m.extra, { fmt: m.fmt, game: m.game, oppSeen: seen, won: m.won }) || out; } catch (e) { console.error(e); }
      self.postMessage({ type: 'side', main: (out.main || m.main).map(String), side: (out.side || m.side || []).map(String) });
    } else if (m.type === 'giveup') {
      if (g && g.winner == null) { g.winner = 1; g.why = 'You gave up.'; finishReview(); }
    }
  } catch (e) {
    console.error(e);
    /* a YGOPro core failure is a WebAssembly.Exception with no message, so the player saw "[object WebAssembly.Exception]" and the report
       carried nothing to replay (R-1549, Dec 11): name it, say which step failed, and send the duel's setup so the crash note can be replayed */
    const wasm = typeof WebAssembly !== 'undefined' && WebAssembly.Exception && e instanceof WebAssembly.Exception;
    let su = null; try { if (setup) su = { format: setup.format, level: setup.level, seed: setup.seed, first: setup.first, decks: (setup.decks || []).map(d => ({ name: d.name, main: d.main, extra: d.extra })), moves: g && g.history ? g.history.length : 0 }; } catch (x) {}
    let core = null; try { core = E.coreInfo ? E.coreInfo() : null; } catch (x) {}   // R-1803, R-1806: where the start broke and what the core said
    self.postMessage({ type: 'error', message: wasm ? 'the rules core stopped (' + m.type + (core && core.stage ? ', ' + core.stage : '') + ')' : String(e && e.message || e), stack: String(e && e.stack || ''), step: m.type, setup: su, core });
  }
}
