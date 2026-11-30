/* Batch 1: Blackwing, Vayu Turbo, Hybrid, Hero Frog, Junk Frog, Diva Zombie, Diva Hero, Diva Hero Beat, Dragon Turbo.
 Card scripts for js/engine.js (see build/CARD_SCRIPTS.md). */
(function () {
'use strict';
const E = window.EdisonEngine, L = E.lib;
const { then, pick, tgt, yn, choose, move, destroy, ss, draw, damage, gain, pay, mill, search, takeControl, setFaceDown, negate, addMod,
  equip, equippedTo, link, addCtr, ctr, negateAttack, endBattle, addRule, token, tokens, fusionSummon, canFusion, ritualSummon, canRitual,
  name, D, isMon, isST, isSpell, isTrap, onField, faceUp, attr, race, lv, baseAtk, monsOf, stOf, fieldOf, allField, fieldMons,
  freeM, freeST, nFreeM, allCards, shuffleDeck, log, PN, has, live, opp, oppFaceUp, stOnField, spellTrapAct, evSummoned,
  fromFieldToGY, battleKill, isGemini } = L;
const atk = L.atk, def = L.def;
const isExtraD = L.isExtraD, synCombos = L.synCombos, fusionRecipe = L.fusionRecipe;

/* ---------- shared helpers ---------- */
const isZombie = c => isMon(c) && race(c) === 'Zombie';
const isDragon = c => isMon(c) && race(c) === 'Dragon';
const named = (c, n) => name(c) === n;
// Instant Fusion: a Level 5 or lower Fusion it can summon; not one that "can only be conducted with the above Fusion Material Monsters" (site ruling 1)
const ifOk = (g, p, fx) => D(fx).k === 'fusion' && L.num(D(fx).lv) <= 5 && !/can only be (?:conducted|Fusion Summoned) with the above/i.test(D(fx).tx || '') && !L.forbid(g, { type: 'ss', c: fx, p, how: 'fusion' });
// Phoenix Wing Wind Blast (and other "return a card" targets): a face-up Normal/Quick-Play Spell or Normal/Counter Trap is resolving or waiting to leave
// only one on the chain or waiting to leave after it; a face-up Normal Spell that stays (Swords of Revealing Light) is a target (pass2 edison-05)
// a Normal Monster in the GY, Gemini monsters included (Hero Blast archive; pass2 edison-07)
const heroNormal = x => L.isNormalMon(x);
const pwwbOk = (g, x) => !(isST(x) && faceUp(x) && !L.isTrapMon(x) && !['Continuous', 'Equip', 'Field'].includes(D(x).sub) && (x.pendLeave || g.chain.some(l => l.c === x)));
const upNamed = (g, n) => allField(g).filter(x => faceUp(x) && D(x).n === n);
// a face-up Trap applies unless its effects are negated (Royal Decree, Jinzo, Trap Stun: the engine's negd, 2026-11-28 audit: Mask of Restrict
// and Light-Imprisoning Mirror kept applying under Jinzo; two Royal Decrees: the one face-up first applies, engine negLive)
const decreeOn = (g, src) => L.negd(g, src);
const trapLive = (g, c) => faceUp(c) && !L.negd(g, c);
const maskOn = g => allField(g).some(x => D(x).n === 'Mask of Restrict' && trapLive(g, x));
// a "?" ATK isn't "1500 or less" outside the field, so Sangan can't add Gren Maju Da Eiza or Maju Garzett (Goat Sangan ruling)
const atkLE = (x, n) => /^\d+$/.test(String(D(x).atk)) && baseAtk(x) <= n;
/* Deck Devastation Virus (2026-11-27 audit): the cost may Tribute a face-down DARK whose ATK is 2000 or more (archive: a Set Fusilier
 Dragon), never a face-down Soul Exchange target; drawn monsters with 1500 or less ATK are destroyed at once, without a chain (engine onDraw;
 "?" ATK counts as 0 in the hand: ruling 2). */
const ddvCost = (g, p) => L.tributeCands(g, p).filter(x => E.lib.isAttr(x, 'DARK') && (faceUp(x) ? atk(g, x) : x.ctrl === p ? baseAtk(x) : -1) >= 2000);
function ddvDrawn(g, cs) { if (!g.b1ddv || !g.b1ddv.length) return; for (const r of g.b1ddv) { if (g.turnNo > r.until) continue;
  const xs = cs.filter(x => x.owner === r.victim && x.zone === 'hand' && isMon(x) && baseAtk(x) <= 1500); if (!xs.length) continue;
  for (const x of xs) move(g, x, 'gy', { reason: 'effect', destroyed: true, by: r.p }); log(g, `Deck Devastation Virus destroyed ${xs.map(name).join(', ')}.`); } }
L.onDraw(ddvDrawn);
const mirrorOn = g => allField(g).some(x => D(x).n === 'Light-Imprisoning Mirror' && trapLive(g, x));
const isFlipMon = c => isMon(c) && /FLIP:/.test(D(c).tx || '');
const ssed = c => ['special', 'synchro', 'fusion', 'ritual'].includes(c.summonType) || D(c).k === 'token';
const discard = (g, p, x, reason = 'cost') => { move(g, x, 'gy', { reason }); log(g, `${PN(g, p)} discarded ${name(x)}.`); };
function* discardN(g, p, n, filter, text) { const xs = yield* pick(g, p, text || `Discard ${n} card${n > 1 ? 's' : ''}`, g.p[p].hand.filter(filter || (() => true)), n, n, 'cost'); for (const x of xs) discard(g, p, x); return xs; }
function assign(preds, pool) { // one way to give each predicate its own card, or null
  const rec = (i, used) => { if (i === preds.length) return used.slice(); for (const c of pool) if (!used.includes(c) && isMon(c) && preds[i](c)) { used.push(c); const r = rec(i + 1, used); if (r) return r; used.pop(); } return null; };
  return rec(0, []);
}
function allAssign(preds, pool, limit = 8) {
  const out = []; const rec = (i, used) => { if (out.length >= limit) return; if (i === preds.length) { const k = used.map(c => c.u).sort().join(); if (!out.some(m => m.map(c => c.u).sort().join() === k)) out.push(used.slice()); return; } for (const c of pool) if (!used.includes(c) && isMon(c) && preds[i](c)) { used.push(c); rec(i + 1, used); used.pop(); } };
  rec(0, []); return out;
}
/* What a chain link would destroy: the engine's wouldDestroy (Starlight Road, My Body as a Shield, Prime Material Dragon). */
const destroyList = (g, Lk) => L.wouldDestroy(g, Lk);
const wouldDestroyMine = (g, Lk, p) => destroyList(g, Lk).filter(x => x.ctrl === p);

/* Synchro material rules (Doomkaiser, Ha Des, Gishilnodon, Exploder Dragonwing, Tempest Magician, Trident Dragion, Debris Dragon) are read
 from each card's text by the engine's synCombos (synReq, matRules: 2026-11-28 audit), so the material menu offers legal sets only. */
/* The hub: rules and bookkeeping for this batch, run on every event by the HOOK effect below (no prompts here). */
function blockedTrig(g, t) {
  const c = t.c; if (!c || !c.flags) return false;
  if (c.flags.b1hades && (c.zone === 'gy' || onField(c))) return true; // Revived King Ha Des
  return false;
}
function hubInit(g) {
  g.b1 = { seq: -1, rej: { turn: -1, n: [0, 0] } };
  // trigger effects that are negated never reach the chain (filtered when the engine reads the pending list)
  let pend = g.pend;
  Object.defineProperty(g, 'pend', { configurable: true, enumerable: true,
    get() { for (let i = pend.length - 1; i >= 0; i--) if (blockedTrig(g, pend[i])) pend.splice(i, 1); return pend; },
    set(v) { pend = v; } });
  addRule(g, (g2, a) => {
    if (a.type === 'ss') {
      const n = D(a.c).n;
      if (n === "Vanity's Fiend") return true;
      if ((n === 'Five-Headed Dragon' || n === 'Elemental HERO Mariner') && a.how !== 'fusion') return true;
      if (n === 'Trident Dragion' && a.how !== 'synchro') return true;
    }
    // (a GY effect of a Ha Des-negated monster can be activated and resolves negated: engine activate's L.gyNegated; pass2 edison-06)
    return false;
  });
}
function hub(g, ev) {
  if (!g.b1) hubInit(g);
  if (g.b1.seq === ev.seq) return; g.b1.seq = ev.seq;
  // Revived King Ha Des: monsters destroyed by battle with your Zombies have their effects negated
  const hades = p => monsOf(g, p).some(x => faceUp(x) && L.effName(x) === 'Revived King Ha Des' && !L.negd(g, x));
  if (ev.type === 'afterCalc' && ev.t) for (const [v, k] of [[ev.t, ev.a], [ev.a, ev.t]]) {
    if (v && k && v.flags.battleDoomed && race(k) === 'Zombie' && faceUp(k) && hades(k.ctrl) && isMon(v) && D(v).k !== 'normal') { v.flags.negated = true; v.flags.b1hades = true; }
  }
  // the negation lasts for that GY visit only: revived or shuffled away, the monster is a new card (edison-06)
  if (ev.type === 'move' && ev.from === 'gy' && ev.c && ev.c.flags && ev.c.flags.b1hades) { delete ev.c.flags.b1hades; delete ev.c.flags.negated; }
  if (ev.type === 'move' && ev.battle && ev.to === 'gy' && ev.killer && race(ev.killer) === 'Zombie' && hades(ev.killer.ctrl) && ev.c.zone === 'gy' && D(ev.c).k !== 'normal') { ev.c.flags.negated = true; ev.c.flags.b1hades = true; }
  // Doomkaiser Dragon: the Zombie it summoned is destroyed when it leaves the field
  // the tie is kept on Doomkaiser too (flags.b1doomTie), so turning it face-down (setFaceDown clears its flags) ends it (EDOPro RESET_TURN_SET; pass2 edison-06)
  if (ev.type === 'move' && ev.wasField && D(ev.c).n === 'Doomkaiser Dragon') for (const x of fieldMons(g)) if (x.flags.b1doom === ev.c.u && ev.snap && ev.snap.flags && (ev.snap.flags.b1doomTie || []).includes(x.u)) E.lib.laterDestroy(g, x, ev.c);
  // Super Rejuvenation: Dragons discarded or Tributed this turn
  if (ev.type === 'move' && ev.to === 'gy') {
    const fromHand = ev.from === 'hand' && ['discard', 'cost'].includes(ev.reason);
    const fromField = ev.wasField && ['tribute', 'cost'].includes(ev.reason);
    const wasDragon = ev.snap ? ev.snap.race === 'Dragon' && ev.snap.mon : isDragon(ev.c);
    if ((fromHand || fromField) && wasDragon) {
      const who = ev.by != null ? ev.by : fromField ? ev.prevCtrl : ev.c.owner;
      if (g.b1.rej.turn !== g.turnNo) g.b1.rej = { turn: g.turnNo, n: [0, 0] };
      g.b1.rej.n[who]++;
    }
  }
  // Mind Control: the monster can be Tributed again once its turn has ended (not at the End Phase: Ectoplasmer resolves in it)
  for (const x of fieldMons(g)) if (x.flags.b1mc != null && x.flags.b1mc < g.turnNo) { x.flags.b1mc = null; x.flags.noTribute = false; }
}
const HOOK = { type: 'trig', loc: 'any', on: (g, ev) => { hub(g, ev); return false; }, res: function* () {} };


const S = {
  /* ----- Blackwing ----- */
  'D.D. Crow': { effs: [{ type: 'quick', loc: 'hand', label: 'Discard: banish a card from their GY',
    cond: (g, c, p) => g.p[opp(p)].gy.length > 0,
    discardCost: true, cost: function* (g, c, p) { discard(g, p, c); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Banish which card from their GY?', g.p[opp(p)].gy, 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') { move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${name(t)} was banished.`); } } }] },
  'Fossil Dyna Pachycephalo': { cont: { forbid: (g, src, a) => a.type === 'ss' },
    effs: [{ type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
      destroys: g => fieldMons(g).filter(ssed),
      res: function* (g, c, p) { destroy(g, fieldMons(g).filter(ssed), { by: p, src: c }); } }] },
  'Nobleman of Crossout': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: g => fieldMons(g).some(x => x.pos === 'set'),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which Set monster?', fieldMons(g).filter(x => x.pos === 'set'), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (!t || t.pos !== 'set') return; const flip = isFlipMon(t), n = D(t).n;
      if (!destroy(g, [t], { by: p, banish: true, src: c }).length) return; then(g); // "then": two moments (TIM1)
      // Imperial Iron Wall chained: the target is destroyed, nothing else (site ruling)
      if (flip && !L.banBlocked(g, t, 'deck', { by: p })) for (const P of [0, 1]) { const xs = g.p[P].deck.filter(x => D(x).n === n); for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${PN(g, P)} banished ${xs.length} ${n} from the Deck.`); } } }] },
  'Deck Devastation Virus': { effs: [
    { type: 'act', tags: { destroy: 1 },
      cond: (g, c, p) => !maskOn(g) && ddvCost(g, p).length > 0,
      destroys: (g, c, p) => monsOf(g, opp(p)).filter(x => faceUp(x) && atk(g, x) <= 1500),   // face-up only: a face-down one's ATK isn't known (My Body as a Shield ruling)
      cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute a DARK with 2000 or more ATK', ddvCost(g, p), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'tribute', by: p }); log(g, `${PN(g, p)} Tributed ${D(x).n}.`); },
      res: function* (g, c, p) { const o = opp(p); yield* E.lib.lookAtHand(g, p, o);   /* the whole hand on screen (LOOK1) */
        destroy(g, monsOf(g, o).filter(x => (faceUp(x) ? atk(g, x) : baseAtk(x)) <= 1500), { by: p, src: c });
        const hs = g.p[o].hand.filter(x => isMon(x) && baseAtk(x) <= 1500); for (const x of hs) move(g, x, 'gy', { reason: 'effect', destroyed: true, by: p }); if (hs.length) log(g, `${hs.map(name).join(', ')} in the hand ${hs.length > 1 ? 'were' : 'was'} destroyed.`);
        // until the end of their 3rd turn, the activation turn counting as the first (ruling 4): their turns T, T+2, T+4 when it is activated
        // on their turn, T+1, T+3, T+5 on yours
        g.b1ddv = (g.b1ddv || []).filter(r => r.u !== c.u); g.b1ddv.push({ u: c.u, p, victim: o, until: g.turnNo + (g.tp === o ? 4 : 5) }); } }] },
  // negates and destroys the monster whose effect it negates: tags.destroy and destroys, so Starlight Road / Stardust see it (roles lead; fixer M)
  'Pulling the Rug': { effs: [{ type: 'act', tags: { destroy: 1 }, destroys: (g, c, p, L2) => L2.data.L && !L2.data.L.negated ? [L2.data.L.c] : [],
    cond: (g, c, p, x) => { const t = x.top; return !!(t && !t.negated && t.eff.type === 'trig' && t.ev && t.ev.type === 'summon' && ['normal', 'tribute'].includes(t.ev.how) && isMon(t.c)); },   // any monster's effect triggered by the Normal Summon, not only the summoned one's (site ruling 3, archive: King Tiger Wanghu)
    target: function* (g, c, p, L2) { L2.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L2) { L2.data.L.negBy = p; negate(g, L2.data.L, true); } }] },
  /* ----- Vayu Turbo ----- */
  "Vanity's Fiend": { hook: true, cont: { forbid: (g, src, a) => a.type === 'ss' }, effs: [] },
  'Mind Crush': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].hand.length > 0 && g.p[opp(p)].hand.length > 0,   // both players need a card in hand (site ruling 1, archive)
    target: function* (g, c, p, L2) { const n = yield* L.declareName(g, p, 'Declare a card name', d => !['fusion', 'synchro'].includes(d.k)); if (!n) return; L2.data.n = n; log(g, `${PN(g, p)} declared ${n}.`); },   // any name in the pool (2026-11-28 audit)
    discards: 'both', res: function* (g, c, p, L2) { const o = opp(p), n = L2.data.n; const xs = g.p[o].hand.filter(x => D(x).n === n || E.lib.nameOff(x) === n);
      if (xs.length) { for (const x of xs) move(g, x, 'gy', { reason: 'discard' }); log(g, `${PN(g, o)} discarded ${xs.length} ${n}.`); }
      else { log(g, `${PN(g, o)} revealed the hand.`); const h = g.p[p].hand; if (h.length) { const x = h[Math.floor(g.rnd() * h.length)]; move(g, x, 'gy', { reason: 'discard' }); log(g, `${PN(g, p)} discarded ${name(x)} at random.`); } } } }] },
  /* ----- Hybrid ----- */
  'Starlight Road': { effs: [{ type: 'act', tags: { ss: 1, ssOpt: 1 },   // Royal Oppression can negate it (Starlight ruling 11); the summon is optional, so Vanity's Fiend doesn't stop it
    cond: (g, c, p, x) => wouldDestroyMine(g, x.top, p).length >= 2,
    target: function* (g, c, p, L2) { L2.data.L = g.chain[g.chain.length - 1]; },
    // "and if you do, destroy it": the card is destroyed wherever it is, the Extra Deck included (Absolute Zero archive), then Stardust
    res: function* (g, c, p, L2) { const Lk = L2.data.L, z0 = Lk.c.zone, mv0 = Lk.c.moved; Lk.negBy = p; negate(g, Lk, true);
      if (!(['m', 'st', 'fz', 'hand', 'extra', 'deck'].includes(z0) && Lk.c.moved !== mv0)) return;
      const sd = g.p[p].extra.filter(x => D(x).n === 'Stardust Dragon');
      if (sd.length && freeM(g, p) >= 0 && (yield* yn(g, p, 'Special Summon Stardust Dragon from your Extra Deck?'))) ss(g, p, sd[0]); } }] },
  'Lightning Vortex': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => g.p[p].hand.some(x => x !== c) && oppFaceUp(g, p).length > 0,
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 1, x => x !== c); },
    res: function* (g, c, p) { destroy(g, oppFaceUp(g, p), { by: p, src: c }); } }] },
  /* ----- Hero Frog / Junk Frog ----- */
  'Snowman Eater': { effs: [{ type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    cond: (g, c) => fieldMons(g).some(x => faceUp(x) && !(x === c && c.flags.battleDoomed)),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which face-up monster?', fieldMons(g).filter(x => faceUp(x) && !(x === c && c.flags.battleDoomed)), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { destroy(g, live(L2).filter(faceUp), { by: p }); } }] },
  'Super Polymerization': { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => g.p[p].hand.some(x => x !== c) && g.p[p].extra.some(fx => D(fx).k === 'fusion' && fusionRecipe(fx) && assign(fusionRecipe(fx), fieldMons(g).filter(x => !L.matBlocked(g, x, 'fusion') && !(faceUp(x) && E.lib.has(g, x, 'unaffectedSpells')))) && !L.forbid(g, { type: 'ss', c: fx, p, how: 'fusion' })),
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 1, x => x !== c); },
    after: (g, c, p, L2) => { addRule(g, (g2, a) => a.type === 'activate' && g.chain.includes(L2), { end: g.turnNo }); },
    res: function* (g, c, p) { const pool = fieldMons(g).filter(x => !L.matBlocked(g, x, 'fusion') && !(faceUp(x) && E.lib.has(g, x, 'unaffectedSpells')));   // Prohibition
      const fs = g.p[p].extra.filter(fx => D(fx).k === 'fusion' && fusionRecipe(fx) && assign(fusionRecipe(fx), pool)); if (!fs.length) return;
      const [fx] = yield* pick(g, p, 'Fusion Summon which monster?', fs, 1, 1, 'good'); if (!fx) return;
      const cs = allAssign(fusionRecipe(fx), pool); let mats = cs[0];
      if (cs.length > 1) { const i = yield* choose(g, p, 'Use which Fusion Materials?', cs.map(m => m.map(x => `${D(x).n} (${x.ctrl === p ? 'yours' : 'theirs'})`).join(' + '))); mats = cs[i]; }
      const grp = g.group; for (const m of mats) move(g, m, 'gy', { reason: 'fusion', by: p, group: grp });
      log(g, `${PN(g, p)} used ${mats.map(x => D(x).n).join(' + ')} as Fusion Material.`);
      ss(g, p, fx, 'atk', { how: 'fusion', group: grp }); } }] },
  'My Body as a Shield': { effs: [{ type: 'act',
    cond: (g, c, p, x) => !g.inDS && x.top && x.top.p !== p && E.lib.canPay(g, p, 1500, c) && L.destroysSome(g, x.top, y => y.zone === 'm'),
    cost: function* (g, c, p, L2) { pay(g, p, 1500); L2.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L2) { L2.data.L.negBy = p; negate(g, L2.data.L, true); } }] },
  /* ----- Diva Zombie ----- */
  'Deep Sea Diva': { effs: [{ type: 'trig', when: true, tags: { ss: 1 }, on: (g, ev, c) => evSummoned(ev, c, ['normal']),
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && race(x) === 'Sea Serpent' && lv(x) <= 3),
    res: function* (g, c, p) { const cands = g.p[p].deck.filter(x => isMon(x) && race(x) === 'Sea Serpent' && lv(x) <= 3); const [x] = yield* pick(g, p, 'Special Summon a Level 3 or lower Sea Serpent from your Deck', cands, 1, 1, 'good'); if (x) ss(g, p, x); shuffleDeck(g, p); } }] },
  'Goblin Zombie': { effs: [
    { type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl,
      res: function* (g, c, p) { mill(g, opp(p), 1); } },
    { type: 'trig', loc: 'gy', mand: true, on: (g, ev, c) => fromFieldToGY(ev, c),
      res: function* (g, c, p) { yield* search(g, p, x => isZombie(x) && L.num(D(x).def) <= 1200, 'Add a Zombie with 1200 or less DEF'); } }] },
  'Mezuki': { effs: [{ type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Banish: revive a Zombie',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => x !== c && isZombie(x)),
    cost: function* (g, c, p) { move(g, c, 'ban', { reason: 'cost' }); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which Zombie from your GY?', g.p[p].gy.filter(isZombie), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy' && isZombie(t)) ss(g, p, t); } }] },
  'Mystic Tomato': { effs: [{ type: 'trig', loc: 'gy', tags: { ss: 1 },
    on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.to === 'gy',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && E.lib.isAttr(x, 'DARK') && atkLE(x, 1500)),
    res: function* (g, c, p) { const cands = g.p[p].deck.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK') && atkLE(x, 1500)); const [x] = yield* pick(g, p, 'Special Summon a DARK with 1500 or less ATK', cands, 1, 1, 'good'); if (x) ss(g, p, x, 'atk'); shuffleDeck(g, p); } }] },
  'Pyramid Turtle': { effs: [{ type: 'trig', loc: 'gy', tags: { ss: 1 },
    on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.to === 'gy',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isZombie(x) && L.num(D(x).def) <= 2000),
    res: function* (g, c, p) { const cands = g.p[p].deck.filter(x => isZombie(x) && L.num(D(x).def) <= 2000); const [x] = yield* pick(g, p, 'Special Summon a Zombie with 2000 or less DEF', cands, 1, 1, 'good');
      if (x) { const i = yield* choose(g, p, `${name(x)}: which position?`, ['Attack Position', 'Defense Position']); ss(g, p, x, i ? 'def' : 'atk'); } shuffleDeck(g, p); } }] },
  'Sangan': { effs: [{ type: 'trig', loc: 'gy', mand: true, on: (g, ev, c) => fromFieldToGY(ev, c),
    res: function* (g, c, p) { yield* search(g, p, x => isMon(x) && atkLE(x, 1500), 'Add a monster with 1500 or less ATK'); } }] },
  'Zombie Master': { effs: [{ type: 'ign', opt: true, tags: { ss: 1 }, label: 'Send a monster: revive a Zombie',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].hand.some(isMon) && allCards(g, 'gy').filter(x => E.lib.ssable(g, p, x)).some(x => isZombie(x) && lv(x) <= 4),   // ruling 4: not with a Zombie only in the hand
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Send a monster from your hand to the GY', g.p[p].hand.filter(isMon), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which Level 4 or lower Zombie?', allCards(g, 'gy').filter(x => isZombie(x) && lv(x) <= 4), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy' && isZombie(t) && onField(c) && faceUp(c)) ss(g, p, t); } }] },
  'Book of Life': { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.some(x => isZombie(x) && E.lib.ssable(g, p, x) && L.canTarget(g, x, { c, p })) && g.p[opp(p)].gy.some(x => isMon(x) && L.canTarget(g, x, { c, p })),
    target: function* (g, c, p, L2) { const [a] = yield* pick(g, p, 'Special Summon which Zombie from your GY?', g.p[p].gy.filter(x => isZombie(x) && L.canTarget(g, x, L2)), 1, 1, 'good'); const [b] = yield* pick(g, p, 'Banish which monster from their GY?', g.p[opp(p)].gy.filter(x => isMon(x) && L.canTarget(g, x, L2)), 1, 1, 'bad'); L2.t = [a, b].filter(Boolean); L2.data.a = a; L2.data.b = b; },
    res: function* (g, c, p, L2) { const { a, b } = L2.data; if (a && a.zone === 'gy' && isZombie(a)) ss(g, p, a); if (b && b.zone === 'gy') { move(g, b, 'ban', { reason: 'effect', by: p }); if (b.zone === 'ban') log(g, `${name(b)} was banished.`); } } }] },
  'Foolish Burial': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.some(isMon),
    res: function* (g, c, p) { yield* search(g, p, isMon, 'Send a monster from your Deck to the GY', 'gy'); } }] },
  'Mind Control': { effs: [{ type: 'act', cond: (g, c, p) => monsOf(g, opp(p)).some(x => !E.lib.ctrlLocked(g, x)) && freeM(g, p) >= 0,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Take control of which monster?', monsOf(g, opp(p)).filter(x => !E.lib.ctrlLocked(g, x)), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (!t || t.ctrl === p) return; if (!takeControl(g, p, t, true)) return;
      t.flags.noTribute = true; t.flags.b1mc = g.turnNo; const u = t.u; addRule(g, (g2, a) => a.type === 'attack' && a.c.u === u, { end: g.turnNo }); } }, HOOK] },
  'Phoenix Wing Wind Blast': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].hand.length > 0 && fieldOf(g, opp(p)).some(x => pwwbOk(g, x)),
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 1); },
    // ruling 1 and archive: not a face-up Normal/Quick-Play Spell or Normal/Counter Trap (it is already resolving or waiting to leave)
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Put which card on top of the Deck?', fieldOf(g, opp(p)).filter(x => pwwbOk(g, x)), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (t) { move(g, t, 'deckTop', { reason: 'effect', by: p }); if (['deck', 'extra'].includes(t.zone)) log(g, `${D(t).n} was put on top of the Deck.`); } } }] },   // the log only when it went there (pass2 goat-08)
  'Doomkaiser Dragon': { hook: true, effs: [{ type: 'trig', when: true, tags: { ss: 1 }, on: (g, ev, c) => evSummoned(ev, c, ['special', 'synchro', 'fusion', 'ritual']),
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[opp(p)].gy.filter(x => E.lib.ssable(g, p, x)).some(isZombie),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which Zombie from their GY?', g.p[opp(p)].gy.filter(isZombie), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (!t || t.zone !== 'gy' || !isZombie(t)) return; if (ss(g, p, t, 'atk') && onField(c) && faceUp(c)) { t.flags.b1doom = c.u; (c.flags.b1doomTie = c.flags.b1doomTie || []).push(t.u); } else if (!onField(c) && onField(t)) destroy(g, [t], { by: p }); } }] },
  // PARTIAL: effects activated by a negated monster are stopped before they reach the chain instead of being negated on it.
  'Revived King Ha Des': { hook: true, effs: [] },
  // PARTIAL: LIGHT monster effects on the field or in the GY are stopped from activating (Ignition/Quick) or reaching the chain (Triggers) instead of being negated after activating.
  // "If the effect of a LIGHT monster is activated on the field/GY, negate that effect": it activates and is negated as it resolves, the
  // Attribute read then (cont.negLink; 2026-11-28 audit, E4b: rulings 1 and 2, costs are paid; not Continuous Effects, ruling 3)
  'Light-Imprisoning Mirror': { hook: true, cont: { negLink: (g, src, L2) => isMon(L2.c) && L2.eff.type !== 'act' && ['m', 'gy'].includes(L2.actZone) && E.lib.isAttr(L2.c, 'LIGHT') },
    effs: [{ type: 'act', res: function* () {} }] },
  'Return from the Different Dimension': { effs: [
    { type: 'act', tags: { ss: 1 }, cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].ban.filter(x => E.lib.ssable(g, p, x)).some(isMon),
      cost: function* (g, c, p) { pay(g, p, Math.floor(g.p[p].lp / 2)); },
      res: function* (g, c, p) { const cands = g.p[p].ban.filter(x => isMon(x) && !L.forbid(g, { type: 'ss', c: x, p, how: 'special' })); const n = Math.min(nFreeM(g, p), cands.length); if (!n) return;
        const xs = yield* pick(g, p, `Special Summon ${n} banished monster${n > 1 ? 's' : ''}`, cands, n, n, 'good'); const grp = g.group, out = [];
        for (const x of xs) if (x.zone === 'ban' && freeM(g, p) >= 0 && ss(g, p, x, 'atk', { group: grp })) { x.flags.b1rfdd = c.u; out.push(x); }
      } },
    // a lingering effect with no chain (archive; site rulings 2 and 5: a Jinzo it summoned is still banished, D.D. Survivor returns that End
    // Phase): noChain + rule, so the face-up Trap lock and negation don't stop it (2026-11-28 audit, pass2 edison-05)
    { type: 'trig', loc: 'any', mand: true, noChain: true, rule: true, label: 'Banish the summoned monsters', on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.b1rfdd === c.u),
      // ruling 6 and archive: a monster unaffected by Traps (Elemental HERO Wildheart) stays
      res: function* (g, c, p) { const xs = fieldMons(g).filter(x => x.flags.b1rfdd === c.u && !E.lib.unaffBy(g, x, c, p)); for (const x of xs) move(g, x, 'ban', { reason: 'effect' }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  /* ----- Diva Hero ----- */
  'Destiny HERO - Malicious': { effs: [{ type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Banish: summon a Malicious',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => D(x).n === 'Destiny HERO - Malicious'),
    cost: function* (g, c, p) { move(g, c, 'ban', { reason: 'cost' }); },
    // site ruling 1: with no free zone at resolution the Deck copy is destroyed and sent to the GY
    res: function* (g, c, p) { const x = g.p[p].deck.find(x => D(x).n === 'Destiny HERO - Malicious'); if (x) { if (freeM(g, p) < 0) { move(g, x, 'gy', { reason: 'rule', destroyed: true }); log(g, 'Destiny HERO - Malicious had no zone and was destroyed.'); } else ss(g, p, x, 'def'); } shuffleDeck(g, p); } }] },
  'Spined Gillman': { cont: { atk: (g, src, c) => c.ctrl === src.ctrl && ['Fish', 'Sea Serpent', 'Aqua'].includes(race(c)) ? 400 : 0 }, effs: [] },
  'Future Fusion': { effs: [
    { type: 'act', tags: { ss: 1 },
      cond: (g, c, p) => g.p[p].extra.some(fx => D(fx).k === 'fusion' && fusionRecipe(fx) && assign(fusionRecipe(fx), g.p[p].deck) && !L.forbid(g, { type: 'ss', c: fx, p, how: 'fusion' })),
      res: function* (g, c, p) { const fs = g.p[p].extra.filter(fx => D(fx).k === 'fusion' && fusionRecipe(fx) && assign(fusionRecipe(fx), g.p[p].deck) && !L.forbid(g, { type: 'ss', c: fx, p, how: 'fusion' })); if (!fs.length) return;
        const [fx] = yield* pick(g, p, 'Reveal which Fusion Monster?', fs, 1, 1, 'good'); if (!fx) return; log(g, `${PN(g, p)} revealed ${D(fx).n}.`);
        // the player picks the materials one card at a time, not from a list of combinations (a player's report, 2026-11-30: "let us
        // select each one individually"); same-name copies in the Deck are interchangeable, so each name shows once
        let cs = allAssign(fusionRecipe(fx), g.p[p].deck, 200); const need = cs[0].length, chosen = [];
        while (cs.length > 1 && chosen.length < need) {
          const byName = new Map(); for (const m of cs) for (const x of m) if (!chosen.includes(x) && !byName.has(D(x).n)) byName.set(D(x).n, x);
          const opts = [...byName.values()];
          const [x] = opts.length === 1 ? opts : yield* pick(g, p, `Send which Fusion Material from your Deck? (${chosen.length + 1} of ${need})`, opts, 1, 1, 'good');
          if (!x) break; chosen.push(x); cs = cs.filter(m => chosen.every(y => m.includes(y)));
        }
        let mats = cs[0];
        mats = yield* L.moreMats(g, p, fx, mats, g.p[p].deck);   // "1 or more" (Chimeratech Overdragon): pick how many, as Polymerization does (R-1013)
        for (const m of mats) move(g, m, 'gy', { reason: 'effect' }); log(g, `${PN(g, p)} sent ${mats.map(x => D(x).n).join(', ')} from the Deck to the GY.`); shuffleDeck(g, p);
        if (onField(c)) c.flags.b1ff = { name: D(fx).n, n: 0 }; } },
    { type: 'trig', loc: 'st', mand: true, noChain: true, tags: { ss: 1 }, label: 'Fusion Summon the revealed monster',   // ruling 22: "without starting a chain"
      on: (g, ev, c) => { if (ev.type !== 'phase' || ev.ph !== 'standby' || ev.tp !== c.ctrl || !c.flags.b1ff || c.flags.b1ff.done || !faceUp(c)) return false; c.flags.b1ff.n++; return c.flags.b1ff.n === 2; },
      res: function* (g, c, p) { const f = c.flags.b1ff; if (!f || !onField(c)) return; f.done = true; const fx = g.p[p].extra.find(x => D(x).n === f.name);
        if (fx && freeM(g, p) >= 0 && ss(g, p, fx, 'atk', { how: 'fusion' })) link(g, c, fx); } }] },
  'Consecrated Light': { cont: { forbid: (g, src, a) => (['ns', 'ss'].includes(a.type) && E.lib.isAttr(a.c, 'DARK') && !(a.type === 'ns' && a.tribs && a.tribs.includes(src))) || (a.type === 'attack' && E.lib.isAttr(a.c, 'DARK')) },   // site ruling: it can be Tributed for a DARK's Tribute Summon
    self: { noBattleDestroy: (g, c) => !!(g.battle && [g.battle.a, g.battle.t].some(x => x && x !== c && E.lib.isAttr(x, 'DARK'))),
      noBattleDamage: (g, c) => !!(g.battle && [g.battle.a, g.battle.t].includes(c) && [g.battle.a, g.battle.t].some(x => x && x !== c && E.lib.isAttr(x, 'DARK'))) }, effs: [] },
  'Smashing Ground': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => E.lib.someDestroyable(g, oppFaceUp(g, p)),
    res: function* (g, c, p) { const f = oppFaceUp(g, p); if (!f.length) return; const m = Math.max(...f.map(x => def(g, x))); const [t] = yield* pick(g, p, 'Destroy which monster with the highest DEF?', f.filter(x => def(g, x) === m), 1, 1, 'bad'); if (t) destroy(g, [t], { by: p, src: c }); } }] },
  'Soul Release': { effs: [{ type: 'act', cond: g => allCards(g, 'gy').length > 0,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Banish up to 5 cards from the GYs', allCards(g, 'gy'), 1, 5, 'bad'); },
    res: function* (g, c, p, L2) { const xs = L2.t.filter(x => x.zone === 'gy'); for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  // "Monsters can't be Tributed": no Tribute Summons, no Ritual Summons, and no card or effect that Tributes, as a cost or as part of
  // its effect (archive), through the engine's Tribute forbid (type 'tribute': tribPool, tributeCands, costTributes; 2026-11-28 audit)
  'Mask of Restrict': { cont: { forbid: (g, src, a) => { if (decreeOn(g, src)) return false;
      if (a.type === 'tribute') return true;
      if ((a.type === 'ns' || a.type === 'set') && lv(a.c) >= 5) return !(D(a.c).n === 'Blackwing - Sirocco the Dawn' && !monsOf(g, a.p).length && monsOf(g, opp(a.p)).length);
      // no blanket Ritual Summon lock: Ritual Tributes (hand and field) go through the 'tribute' forbid, and Djinn banished from the GY is no
      // Tribute (Djinn ruling 8, Mask ruling 5; pass2 edison-20, fixer E4d)
      if (a.type === 'activate' && D(a.c).n === 'Soul Exchange') return true;   // its whole use is the Tribute it allows
      return false; } },
    effs: [{ type: 'act', res: function* () {} }] },
  // "Negate all other Trap effects on the field": Traps can still be activated and resolve negated on the field, a Trap sent off the field
  // by a chained card is still negated, Trap effects in the GY aren't (Edison rulings; engine negd, resolveChain)
  'Royal Decree': { hook: true, cont: { negates: (g, src, c) => c !== src && isTrap(c) && onField(c) },
    effs: [{ type: 'act', res: function* () {} }] },
  /* ----- Diva Hero Beat ----- */
  // (destroyed by battle with Dark Ruler Ha Des' Fiend, it is negated before this activates: the engine's negKill; Netrep, pass2 goat-02)
  'D.D. Warrior Lady': { effs: [{ type: 'trig', label: 'Banish both monsters',
    on: (g, ev, c) => ev.type === 'afterCalc' && ev.t && (ev.a === c || ev.t === c),
    res: function* (g, c, p, L2) { const o = L2.ev.a === c ? L2.ev.t : L2.ev.a;
      if (o && onField(o)) { move(g, o, 'ban', { reason: 'effect', by: p }); log(g, `${D(o).n} was banished.`); }
      if (onField(c)) { move(g, c, 'ban', { reason: 'effect', by: p }); log(g, 'D.D. Warrior Lady was banished.'); } } }] },
  'Honest': { effs: [
    { type: 'ign', label: 'Return Honest to the hand', res: function* (g, c, p) { if (onField(c) && faceUp(c)) {   // archive: flipped face-down, it stays
      move(g, c, 'hand', { reason: 'effect' }); log(g, 'Honest returned to the hand.'); } } },
    { type: 'quick', loc: 'hand', ds: true, label: 'Gain the opponent’s ATK',
      cond: (g, c, p) => !!(g.inDS && !g.dsCalcDone && g.battle && g.battle.t && [g.battle.a, g.battle.t].some(x => x.ctrl === p && faceUp(x) && E.lib.isAttr(x, 'LIGHT')) && [g.battle.a, g.battle.t].some(x => x.ctrl !== p)),
      cost: function* (g, c, p, L2) { const b = g.battle; L2.data.m = [b.a, b.t].find(x => x.ctrl === p && E.lib.isAttr(x, 'LIGHT')); L2.data.o = [b.a, b.t].find(x => x.ctrl !== p); move(g, c, 'gy', { reason: 'cost' }); },
      res: function* (g, c, p, L2) { const { m, o } = L2.data; if (m && onField(m) && faceUp(m) && o && onField(o)) { const n = atk(g, o); addMod(g, m, { atk: n, end: true }); log(g, `${name(m)} gained ${n} ATK.`); } } }] },
  'Gemini Spark': { effs: [{ type: 'act', tags: { destroy: 1 },
    tribPool: true, cond: (g, c, p) => !maskOn(g) && g.p[p].deck.length > 0 && L.tributeCands(g, p).some(x => faceUp(x) && isGemini(x) && lv(x) === 4) && allField(g).some(x => x !== c),
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute a face-up Level 4 Gemini', L.tributeCands(g, p).filter(x => faceUp(x) && isGemini(x) && lv(x) === 4), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'tribute', by: p }); log(g, `${PN(g, p)} Tributed ${D(x).n}.`); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which card?', allField(g).filter(x => x !== c), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { if (destroy(g, live(L2), { by: p, src: c }).length) draw(g, p, 1); } }] },
  // The link (engine move): Call of the Haunted is destroyed only when its monster is destroyed, and a negated one (Jinzo) leaves its monster.
  'Call of the Haunted': { effs: [{ type: 'act', tags: { ss: 1 }, cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(isMon),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which monster from your GY?', g.p[p].gy.filter(isMon), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy' && onField(c) && ss(g, p, t, 'atk')) link(g, c, t); } }] },
  // tags.destroy + destroys: "destroy 1 of them" is certain when one would be there (site: Stardust "only if there is a monster on the field
  // that would be destroyed"); which one is chosen at resolution, so it is a maybe of 1 (engine wouldDestroy)
  'Hero Blast': { effs: [{ type: 'act', tags: { destroy: 1 }, destroys: (g, c, p, L2) => { const t = L2.t[0]; if (!t || t.zone !== 'gy') return []; const cs = oppFaceUp(g, p).filter(x => atk(g, x) <= baseAtk(t)); return Object.assign([], cs.length ? { maybe: cs, n: 1 } : {}); }, cond: (g, c, p) => g.p[p].gy.some(x => heroNormal(x) && /^Elemental HERO/.test(D(x).n)),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Add which Elemental HERO Normal Monster?', g.p[p].gy.filter(x => heroNormal(x) && /^Elemental HERO/.test(D(x).n)), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (!t || t.zone !== 'gy') return; move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(t)} to the hand.`); then(g);
      const A = baseAtk(t), cs = oppFaceUp(g, p).filter(x => atk(g, x) <= A); if (!cs.length) return; const [x] = yield* pick(g, p, 'Destroy which monster?', cs, 1, 1, 'bad'); if (x) destroy(g, [x], { by: p, src: c }); } }] },
  'Sea Dragon Lord Gishilnodon': { hook: true, effs: [{ type: 'trig', mand: true,
    on: (g, ev, c) => ev.type === 'move' && ev.wasField && ev.to === 'gy' && ev.snap && ev.snap.faceUp && ev.snap.mon && ev.snap.lv <= 3,
    res: function* (g, c) { if (onField(c) && faceUp(c)) { addMod(g, c, { set: 3000, which: 'atk', end: true, own: true, replace: true }); log(g, 'Sea Dragon Lord Gishilnodon’s ATK became 3000.'); } } }] },   // replace: an earlier halving of its ATK is gone for good (ruling 3)
  // "Your opponent can't banish cards from either GY": no effect that banishes from a GY, as cost or effect, and no summon procedure that
  // does (Chaos Sorcerer, Gigantes): read from each card's text by the engine (banishesFromGY), not a list of names.
  'Kycoo the Ghost Destroyer': { cont: { forbid: (g, src, a) => a.p != null && a.p !== src.ctrl && ((a.type === 'banish' && a.from === 'gy') || (!!a.c &&
      ((a.type === 'activate' && L.banishesFromGY(a.c, a.eff)) || (a.type === 'ss' && a.proc && L.banishesFromGY(a.c, 'proc'))))) },
    effs: [{ type: 'trig', label: 'Banish up to 2 monsters from their GY', on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl,
      cond: (g, c, p) => g.p[opp(p)].gy.some(isMon),
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Banish up to 2 monsters from their GY', g.p[opp(p)].gy.filter(isMon), 1, 2, 'bad'); },
      res: function* (g, c, p, L2) { const xs = L2.t.filter(x => x.zone === 'gy'); for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  /* ----- Dragon Turbo ----- */
  // "If this card would be destroyed by an opponent's card effect, you can discard 1 card instead" (replaceOther, 2026-11-28 audit)
  // PARTIAL: the doubled ATK applies through the whole Damage Step, not only during damage calculation.
  'Clear Vice Dragon': { self: { replaceAsk: L.replaceOther((g, c) => g.p[c.ctrl].hand, 'Discard 1 card instead of %s being destroyed?', 'Discard which card?', 'discard', (g, c, o) => !o.battle && !o.rule && o.by != null && o.by !== c.ctrl), atk: (g, c) => { const b = g.battle; if (!L.dcalc(g) || !b || b.a !== c || !b.t || L.effName(b.t) === 'Clear Vice Dragon') return 0; return 2 * atk(g, b.t) - baseAtk(c); } }, effs: [] },
  'Debris Dragon': { hook: true, effs: [{ type: 'trig', when: true, tags: { ss: 1 }, on: (g, ev, c) => evSummoned(ev, c, ['normal']),
    cond: (g, c, p) => g.p[p].gy.some(x => isMon(x) && baseAtk(x) <= 500 && L.canSS(g, p, x)),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon a monster with 500 or less ATK from your GY', g.p[p].gy.filter(x => isMon(x) && baseAtk(x) <= 500 && L.canSS(g, p, x)), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') ss(g, p, t, 'atk', { negate: true }); } }] },
  // PARTIAL: the End Phase upkeep is a trigger on the chain (it should not start a chain).
  "Koa'ki Meiru Drago": { cont: { forbid: (g, src, a) => a.type === 'ss' && E.lib.attrs(a.c).some(a_ => ['LIGHT', 'DARK'].includes(a_)) },
    // the maintenance cost is no effect: no chain link, paid under Skill Drain, no "send" option while cards would be banished (E3b's
    // Koa'ki Meiru call, applied to Drago too: E4)
    effs: [{ type: 'trig', mand: true, noChain: true, rule: true, label: 'Upkeep', on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && ev.tp === c.ctrl,
      res: function* (g, c, p) { if (!onField(c) || !faceUp(c)) return; const h = g.p[p].hand, core = L.gyLock(g, 'any') ? [] : h.filter(x => D(x).n === "Iron Core of Koa'ki Meiru"), drg = h.filter(isDragon);
        const opts = []; if (core.length) opts.push('Send Iron Core of Koa’ki Meiru to the GY'); if (drg.length) opts.push('Reveal a Dragon'); opts.push('Destroy Koa’ki Meiru Drago');
        const i = yield* choose(g, p, 'Koa’ki Meiru Drago: keep it?', opts); const k = opts[i];
        if (k.startsWith('Send')) { move(g, core[0], 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} sent Iron Core of Koa'ki Meiru to the GY.`); }
        else if (k.startsWith('Reveal')) { const [x] = yield* pick(g, p, 'Reveal which Dragon?', drg, 1, 1, 'good'); log(g, `${PN(g, p)} revealed ${name(x)}.`); }
        else destroy(g, [c], { rule: true }); } }] },
  'Prime Material Dragon': { cont: { dmg: (g, src, p, n, o) => (o && o.battle) ? undefined : { gain: n }, dmgGain: () => true },
    effs: [{ type: 'quick', ds: true, label: 'Discard to negate',
      cond: (g, c, p, x) => g.p[p].hand.length > 0 && x.top && L.destroysSome(g, x.top, y => y.zone === 'm'),
      cost: function* (g, c, p, L2) { L2.data.L = g.chain[g.chain.length - 1]; const [x] = yield* pick(g, p, 'Send a card from your hand to the GY', g.p[p].hand, 1, 1, 'cost'); if (x) { move(g, x, 'gy', { reason: 'cost', by: p }); log(g, `${PN(g, p)} sent ${name(x)} from the hand to the GY.`); } },   // "send", not a discard (Super Rejuvenation doesn't count it; pass2 edison-07)
      res: function* (g, c, p, L2) { L2.data.L.negBy = p; negate(g, L2.data.L, true); } }] },
  'Red-Eyes Darkness Metal Dragon': { proc: { label: 'Special Summon (banish a face-up Dragon)', cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && isDragon(x)),
      cost: function* (g, c, p, grp) { const [x] = yield* pick(g, p, 'Banish a face-up Dragon you control', monsOf(g, p).filter(x => faceUp(x) && isDragon(x)), 1, 1, 'cost'); move(g, x, 'ban', { reason: 'cost', group: grp }); log(g, `${PN(g, p)} banished ${D(x).n}.`); } },
    effs: [{ type: 'ign', opt: true, tags: { ss: 1 }, label: 'Special Summon a Dragon',
      // any Dragon it can Special Summon (a properly summoned Synchro Dragon in the GY too: summoning conditions through ssable)
      cond: (g, c, p) => freeM(g, p) >= 0 && [...g.p[p].hand, ...g.p[p].gy].some(x => isDragon(x) && D(x).n !== 'Red-Eyes Darkness Metal Dragon' && E.lib.ssable(g, p, x)),
      res: function* (g, c, p) { const cs = [...g.p[p].hand, ...g.p[p].gy].filter(x => isDragon(x) && D(x).n !== 'Red-Eyes Darkness Metal Dragon' && E.lib.ssable(g, p, x)); const [x] = yield* pick(g, p, 'Special Summon a Dragon from your hand or GY', cs, 1, 1, 'good'); if (x) ss(g, p, x); } }] },
  'The White Stone of Legend': { effs: [{ type: 'trig', loc: 'gy', mand: true, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.to === 'gy',
    res: function* (g, c, p) { yield* search(g, p, x => D(x).n === 'Blue-Eyes White Dragon', 'Add Blue-Eyes White Dragon'); } }] },
  'Card Destruction': { effs: [{ type: 'act',
    cond: (g, c, p) => { const mine = g.p[p].hand.filter(x => x !== c).length; return (mine > 0 || g.p[opp(p)].hand.length > 0) && g.p[p].deck.length >= mine; },
    discards: 'both', res: function* (g, c, p) { const n = [0, 1].map(P => g.p[P].hand.length); const grp = g.group;
      for (const P of [0, 1]) { for (const x of g.p[P].hand.slice()) move(g, x, 'gy', { reason: 'discard', group: grp }); if (n[P]) log(g, `${PN(g, P)} discarded ${n[P]} card${n[P] > 1 ? 's' : ''}.`); }
      for (const P of [g.tp, 1 - g.tp]) if (n[P]) draw(g, P, n[P]); } }] },
  'Cards of Consonance': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 2 && g.p[p].hand.some(x => isDragon(x) && E.lib.isTunerNow(x.g, x) && baseAtk(x) <= 1000),
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 1, x => isDragon(x) && E.lib.isTunerNow(x.g, x) && baseAtk(x) <= 1000, 'Discard a Dragon Tuner with 1000 or less ATK'); },
    res: function* (g, c, p) { draw(g, p, 2); } }] },
  'Giant Trunade': { effs: [{ type: 'act', cond: (g, c) => stOnField(g).some(x => x !== c),
    res: function* (g, c, p) { const xs = stOnField(g).filter(x => x !== c && !x.pendLeave && !g.chain.some(l => l.c === x && !['Continuous', 'Equip', 'Field'].includes(D(x).sub)));   // a resolved chained card waiting to leave isn't returned (site ruling; 2026-11-28 audit)
      for (const x of xs) move(g, x, 'hand', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.length} Spell/Trap card${xs.length > 1 ? 's' : ''} returned to the hand.`); } }] },
  'Instant Fusion': { effs: [
    { type: 'act', tags: { ss: 1 }, cond: (g, c, p) => E.lib.canPay(g, p, 1000, c) && freeM(g, p) >= 0 && !(g.b1ifL && g.b1ifL.some(x => x.p === p && x.turn === g.turnNo && !x.L.actNegated)) && g.p[p].extra.some(fx => ifOk(g, p, fx)),
      cost: function* (g, c, p) { pay(g, p, 1000); },
      // its once per turn counts the activations that weren't negated (Dark Bribe: the turn isn't used up)
      after: (g, c, p, L2) => { (g.b1ifL = g.b1ifL || []).push({ p, L: L2, turn: g.turnNo }); },
      res: function* (g, c, p) { const fs = g.p[p].extra.filter(fx => ifOk(g, p, fx)); const [fx] = yield* pick(g, p, 'Fusion Summon which Level 5 or lower Fusion Monster?', fs, 1, 1, 'good');
        if (fx && ss(g, p, fx, 'atk', { how: 'fusion' })) { fx.flags.cantAttack = true; fx.flags.b1if = c.u; } } },
    // "The destruction during the End Phase does not start a chain" (site)
    { type: 'trig', loc: 'any', mand: true, noChain: true, label: 'Destroy the summoned monster', on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.b1if === c.u),
      res: function* (g, c, p) { destroy(g, fieldMons(g).filter(x => x.flags.b1if === c.u), { by: p, noUnaff: true }); } }] },
  'Magical Stone Excavation': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].hand.filter(x => x !== c).length >= 2 && g.p[p].gy.some(isSpell),
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 2, x => x !== c); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Add which Spell from your GY?', g.p[p].gy.filter(isSpell), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') { move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(t)} to the hand.`); } } }] },
  'Pot of Avarice': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 2 && g.p[p].gy.filter(isMon).length >= 5,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Shuffle which 5 monsters into the Deck?', g.p[p].gy.filter(isMon), 5, 5, 'cost'); },
    res: function* (g, c, p, L2) { if (L2.t.length < 5 || L2.t.some(x => x.zone !== 'gy')) { log(g, 'Not all 5 monsters were in the GY.'); return; }
      for (const x of L2.t) move(g, x, isExtraD(D(x)) ? 'extra' : 'deck', { reason: 'effect' }); shuffleDeck(g, p); log(g, `${PN(g, p)} shuffled 5 monsters into the Deck.`); then(g); draw(g, p, 2); } }] },
  // PARTIAL: the End Phase draw is a trigger on the chain (it should resolve without starting a chain).
  'Super Rejuvenation': { hook: true, effs: [
    // activated during the End Phase (after the phase began, e.g. a copy drawn by the first one): it still applies in this End Phase,
    // so it draws as it resolves (site ruling 2: "activate at any time outside the Damage Step, and the effect will be applied during the
    // End Phase"; copies are cumulative; a player's report, 2026-11-30)
    { type: 'act', res: function* (g, c, p) { if (g.phase === 'end') { const n = g.b1 && g.b1.rej.turn === g.turnNo ? g.b1.rej.n[p] : 0; if (n) draw(g, p, n); else log(g, 'Super Rejuvenation: no Dragons were discarded or Tributed.'); return; }
      g.b1rejQ = g.b1rejQ || []; g.b1rejQ.push({ u: c.u, p, turn: g.turnNo }); log(g, 'Dragons discarded or Tributed this turn will be counted in the End Phase.'); } },
    // the End Phase draw doesn't start a chain (its site rulings; pass2 edison-07)
    { type: 'trig', loc: 'any', mand: true, noChain: true, label: 'Draw for each Dragon', on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && (g.b1rejQ || []).some(r => r.u === c.u && r.turn === g.turnNo),
      res: function* (g, c) { const rs = g.b1rejQ.filter(r => r.u === c.u && r.turn === g.turnNo); g.b1rejQ = g.b1rejQ.filter(r => !rs.includes(r));
        for (const r of rs) { const n = g.b1 && g.b1.rej.turn === g.turnNo ? g.b1.rej.n[r.p] : 0; if (n) draw(g, r.p, n); else log(g, 'Super Rejuvenation: no Dragons were discarded or Tributed.'); } } }] },
  'Trade-In': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 2 && g.p[p].hand.some(x => isMon(x) && lv(x) === 8),
    discardCost: true, cost: function* (g, c, p) { yield* discardN(g, p, 1, x => isMon(x) && lv(x) === 8, 'Discard a Level 8 monster'); },
    res: function* (g, c, p) { draw(g, p, 2); } }] },
  'Upstart Goblin': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 1, res: function* (g, c, p) { draw(g, p, 1); gain(g, opp(p), 1000); } }] },
  'Darkfire Dragon': { mats: [c => name(c) === 'Firegrass', c => name(c) === 'Petit Dragon'], effs: [] },
  'Elemental HERO Mariner': { hook: true, mats: [c => name(c) === 'Elemental HERO Bubbleman', c => name(c) === 'Elemental HERO Avian'],
    self: { directAttack: (g, c) => g.p[c.ctrl].st.some(x => x && x.pos === 'set') }, effs: [] },
  'Five-Headed Dragon': { hook: true, mats: Array(5).fill(isDragon),
    self: { noBattleDestroy: (g, c) => !!(g.battle && [g.battle.a, g.battle.t].some(x => x && x !== c && E.lib.attrs(x).some(a_ => ['DARK', 'EARTH', 'WATER', 'FIRE', 'WIND'].includes(a_)))) }, effs: [] },
  'Musician King': { mats: [c => name(c) === 'Witch of the Black Forest', c => name(c) === 'Lady of Faith'], effs: [] },
  'Ancient Fairy Dragon': { effs: [
    { type: 'ign', opt: true, tags: { ss: 1 }, label: 'Special Summon a Level 4 or lower monster',
      // archive: not in Main Phase 2 after a Battle Phase this turn
      cond: (g, c, p) => !(g.phase === 'main2' && g.goBattle) && freeM(g, p) >= 0 && g.p[p].hand.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && lv(x) <= 4 && !isExtraD(D(x))),
      after: (g, c, p) => { E.lib.lockBP(g, p); },   // the Battle Phase lock belongs to the activation (lifted if it is negated)
      res: function* (g, c, p) { const cs = g.p[p].hand.filter(x => isMon(x) && lv(x) <= 4 && !isExtraD(D(x))); const [x] = yield* pick(g, p, 'Special Summon a Level 4 or lower monster from your hand', cs, 1, 1, 'good'); if (x) ss(g, p, x); } },
    // site ruling 4 and archive: "Destroy all (face-up / face-down) Field Spells", then the 1000 LP and the optional search
    { type: 'ign', opt: true, tags: { destroy: 1 }, label: 'Destroy all Field Spells', destroys: g => [g.p[0].fz, g.p[1].fz].filter(Boolean),
      cond: g => !!(g.p[0].fz || g.p[1].fz),
      res: function* (g, c, p) { const fz = [g.p[0].fz, g.p[1].fz].filter(Boolean); if (!fz.length || !destroy(g, fz, { by: p }).length) return;
        gain(g, p, 1000, { same: true }); if (g.p[p].deck.some(y => D(y).sub === 'Field') && (yield* yn(g, p, 'Add a Field Spell from your Deck?'))) yield* search(g, p, y => D(y).sub === 'Field', 'Add a Field Spell'); } }] },
  'Exploder Dragonwing': { hook: true, effs: [{ type: 'trig', tags: { destroy: 1 }, label: 'Destroy it and inflict its ATK',
    on: (g, ev, c) => ev.type === 'dsStart' && ev.t && (ev.a === c || ev.t === c),
    // RULING? decided (EDOPro): only against a face-up monster
    cond: (g, c, p, x) => { const o = x.ev.a === c ? x.ev.t : x.ev.a; return !!(o && onField(o) && faceUp(o) && atk(g, c) >= atk(g, o)); },
    burn: true, res: function* (g, c, p, L2) { const o = L2.ev.a === c ? L2.ev.t : L2.ev.a; if (!o || !onField(o) || !faceUp(o) || !onField(c) || atk(g, c) < atk(g, o)) return; const n = atk(g, o);
      if (destroy(g, [o], { by: p }).length) damage(g, opp(p), n, { src: c, srcP: p }); } }] },
  'Tempest Magician': { hook: true, effs: [
    { type: 'trig', mand: true, on: (g, ev, c) => evSummoned(ev, c, ['synchro']), res: function* (g, c) { if (onField(c)) { addCtr(g, c, 'spell', 1); log(g, 'Tempest Magician got a Spell Counter.'); } } },
    { type: 'ign', opt: true, label: 'Discard for Spell Counters', cond: (g, c, p) => g.p[p].hand.length > 0,
      discardCost: true, cost: function* (g, c, p, L2) { const n = yield* choose(g, p, 'Discard how many cards?', g.p[p].hand.map((_, i) => String(i + 1))); const xs = yield* discardN(g, p, n + 1); L2.data.n = xs.length; },
      res: function* (g, c, p, L2) { const ok = monsOf(g, p).filter(x => E.lib.spellRoom(g, x));
        for (let i = 0; i < L2.data.n && ok.length; i++) { const [x] = ok.length > 1 ? yield* pick(g, p, `Place Spell Counter ${i + 1} of ${L2.data.n} on which monster?`, ok, 1, 1, 'good') : [ok[0]]; if (x && onField(x)) addCtr(g, x, 'spell', 1); for (let k = ok.length - 1; k >= 0; k--) if (!E.lib.spellRoom(g, ok[k])) ok.splice(k, 1); }
        log(g, `${PN(g, p)} placed ${L2.data.n} Spell Counter${L2.data.n > 1 ? 's' : ''}.`); } },
    { type: 'ign', label: 'Remove all Spell Counters: 500 damage each', cond: g => allField(g).some(x => ctr(x, 'spell') > 0),
      cost: function* (g, c, p, L2) { let n = 0; for (const x of allField(g)) { n += ctr(x, 'spell'); if (ctr(x, 'spell')) addCtr(g, x, 'spell', -ctr(x, 'spell')); } L2.data.n = n; log(g, `${PN(g, p)} removed ${n} Spell Counter${n > 1 ? 's' : ''}.`); },
      burn: true, res: function* (g, c, p, L2) { damage(g, opp(p), 500 * L2.data.n, { src: c, srcP: p }); } }] },
  // ENGINE: a monster can attack at most twice a turn, so destroying 2 cards gives 1 extra attack instead of 2.
  'Trident Dragion': { hook: true, effs: [{ type: 'trig', tags: { destroy: 1 }, label: 'Destroy up to 2 of your cards',
    on: (g, ev, c) => evSummoned(ev, c, ['synchro']), cond: (g, c, p) => fieldOf(g, p).some(x => x !== c),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy up to 2 other cards you control', fieldOf(g, p).filter(x => x !== c), 1, 2, 'cost'); },
    res: function* (g, c, p, L2) { const n = destroy(g, live(L2), { by: p }).length; if (n && onField(c)) { c.flags.maxAttacks = n + 1; c.flags.maxAttacksTurn = g.turnNo; log(g, `Trident Dragion can attack ${n + 1} times this turn.`); } } }] },
  'Red-Eyes Wyvern': { effs: [{ type: 'trig', loc: 'gy', tags: { ss: 1 }, label: 'Banish: revive a Red-Eyes',
    on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && ev.tp === c.owner,
    cond: (g, c, p) => g.ns[p] === 0 && freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => x !== c && isMon(x) && /Red-Eyes/.test(D(x).n)),
    cost: function* (g, c, p) { move(g, c, 'ban', { reason: 'cost' }); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which Red-Eyes monster?', g.p[p].gy.filter(x => isMon(x) && /Red-Eyes/.test(D(x).n)), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { g.noSummon[p] = true; const t = L2.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Treacherous Trap Hole': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => !g.p[p].gy.some(isTrap) && fieldMons(g).length >= 2,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which 2 monsters?', fieldMons(g), 2, 2, 'bad'); },
    res: function* (g, c, p, L2) { destroy(g, live(L2), { by: p, src: c }); } }] },
};
for (const k in S) if (S[k].hook) { delete S[k].hook; S[k].effs = [...(S[k].effs || []), HOOK]; }
E.addScripts(S);
})();
