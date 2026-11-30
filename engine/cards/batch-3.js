/* Batch 3: Fish OTK, Flamvell, Gladiator Beast, Hero Beat, Norleras, Quickdraw Plant, Ancient Gear.
 Card scripts for js/engine.js (see build/CARD_SCRIPTS.md). */
(function () {
'use strict';
const E = window.EdisonEngine, L = E.lib;
const { then, pick, tgt, yn, choose, move, destroy, ss, draw, damage, gain, pay, mill, search, takeControl, setFaceDown, negate, addMod,
  equip, equippedTo, link, addCtr, ctr, negateAttack, endBattle, addRule, token, tokens, fusionSummon, canFusion, ritualSummon, canRitual,
  name, D, isMon, isST, isSpell, isTrap, onField, faceUp, attr, race, lv, baseAtk, monsOf, stOf, fieldOf, allField, fieldMons,
  freeM, freeST, nFreeM, allCards, shuffleDeck, log, PN, has, live, opp, oppFaceUp, stOnField, spellTrapAct, evSummoned,
  fromFieldToGY, battleKill, isGemini } = L;
const atk = L.atk, def = L.def, num = L.num, isFrog = L.isFrog, isEHERO = L.isEHERO;

/* ---------- shared helpers ---------- */
const nm = x => name(x);   // the name now (Prisma, Phantom of Chaos...)
const isGB = x => /^Gladiator Beast/.test(name(x));
const gbMon = x => isMon(x) && isGB(x);
const isGK = x => isMon(x) && /^Gravekeeper's/.test(nm(x));
const isAG = x => isMon(x) && /Ancient Gear/.test(nm(x));   // Ultimate Ancient Gear Golem is an Ancient Gear monster too
const isFish = x => isMon(x) && race(x) === 'Fish';
const hasAb = (x, s) => (D(x).ab || '').split(' ').includes(s);
const mon = x => isMon(x) && !L.isExtraD(D(x));
function* posPick(g, p, x) { const i = yield* choose(g, p, `${nm(x)}: which position?`, ['Attack Position', 'Defense Position']); return i ? 'def' : 'atk'; }
/* "Special Summoned by the effect of a Gladiator Beast monster": the flag is set before the summon so "when summoned" checks see it. */
function gbSS(g, p, x, pos = 'atk') { x.flags.gb = true; const ok = ss(g, p, x, pos); if (!ok) delete x.flags.gb; return ok; }
const byGB = (ev, c) => evSummoned(ev, c) && c.flags.gb;
/* Remembers that this monster was in damage calculation this turn (for the Gladiator Beast tag out). */
// bookkeeping, not an effect: read from any zone so Skill Drain doesn't hide that it battled (tag outs can be activated under it)
const battledHook = { type: 'trig', loc: 'any', on: (g, ev, c) => { if (ev.type === 'afterCalc' && c.zone === 'm' && (ev.a === c || ev.t === c)) c.flags.battled = g.turnNo; return false; }, res: function* () {} };
/* Tag out (2026-11-28 audit, edison-11): "At the end of the Battle Phase, if this card battled, you can shuffle it into the Deck: Special
 Summon n Gladiator Beasts from your Deck". An optional trigger at the end of either player's Battle Phase (bpEnd), for the card's
 controller; read from any zone so Skill Drain doesn't stop it (site: "can activate and resolve while Skill Drain is applying"); each tag
 out on its own chain, the turn player's first (ownChain; site ruling, archive). */
const endBP = (g, ev, c) => ev.type === 'phase' && ev.ph === 'bpEnd' && c.zone === 'm' && faceUp(c) && c.flags.battled === g.turnNo;
function tagOut(self, n = 1, except = self) {
  const cands = (g, p) => g.p[p].deck.filter(y => gbMon(y) && nm(y) !== except && E.lib.ssable(g, p, y));
  return { type: 'trig', loc: 'any', ownChain: true, tags: { ss: 1 }, label: 'Tag out',
    on: (g, ev, c) => endBP(g, ev, c),
    cond: (g, c, p) => c.zone === 'm' && faceUp(c) && cands(g, p).length >= n && nFreeM(g, p) + 1 >= n,
    cost: function* (g, c, p, L2) { L2.data.dar = !!c.flags.dariusBy && L.negd(g, c); move(g, c, 'deck', { reason: 'cost' }); log(g, `${PN(g, p)} shuffled ${nm(c)} into the ${L.isExtraD(D(c)) ? 'Extra Deck' : 'Deck'}.`); },
    res: function* (g, c, p, L2) { if (L2.data.dar) { log(g, `${nm(c)}'s effect was negated (Gladiator Beast Darius).`); return; }   // Darius ruling 3
      for (let i = 0; i < n; i++) {
        const cs = g.p[p].deck.filter(y => gbMon(y) && nm(y) !== except); if (!cs.length || freeM(g, p) < 0) break;
        const [x] = yield* pick(g, p, 'Special Summon a Gladiator Beast from your Deck', cs, 1, 1, 'good'); if (!x) break;
        gbSS(g, p, x, yield* posPick(g, p, x));
      }
      shuffleDeck(g, p);
    } };
}
/* Contact Fusion: shuffle the listed monsters you control into the Deck. preds: one test per material. */
// fd: face-down monsters you control count too (Gladiator Beast Gyzarus/Heraklinos/Gaiodiaz site rulings: "Face-up & face-down Fusion
// Material Monsters you control may be used"); the Neos Fusions keep face-up only (no ruling says otherwise).
function contactSets(g, p, preds, fd) {
  const pool = (fd ? monsOf(g, p) : monsOf(g, p).filter(faceUp)).filter(x => !L.matBlocked(g, x, 'fusion')), out = [];   // Prohibition
  const rec = (i, used) => { if (out.length > 6) return; if (i === preds.length) { out.push(used.slice()); return; } for (const x of pool) if (!used.includes(x) && preds[i](x)) { used.push(x); rec(i + 1, used); used.pop(); } };
  rec(0, []);
  const seen = new Set(); return out.filter(m => { const k = m.map(x => x.u).sort().join(','); if (seen.has(k)) return false; seen.add(k); return true; });
}
function contactProc(preds, label, fd) {
  return { extra: true, label, cond: (g, c, p) => contactSets(g, p, preds, fd).length > 0,
    cost: function* (g, c, p, grp) {
      const cs = contactSets(g, p, preds, fd); let mats = cs[0];
      if (cs.length > 1) { const i = yield* choose(g, p, 'Shuffle which monsters into the Deck?', cs.map(m => m.map(nm).join(' + '))); mats = cs[i]; }
      for (const m of mats) move(g, m, 'deck', { reason: 'fusion', group: grp });
      log(g, `${PN(g, p)} shuffled ${mats.map(nm).join(' + ')} into the Deck.`);
    } };
}
/* Synchro Summon with a named Tuner (or Quickdraw Synchron in its place) + 1 or more non-Tuners. */
function synSets(g, p, sx, tuners) {
  const mons = monsOf(g, p).filter(faceUp), Lv = num(D(sx).lv), out = [];
  const tun = mons.filter(x => E.lib.isTunerNow(x.g, x) && tuners.includes(nm(x))), non = mons.filter(x => !E.lib.isTunerNow(x.g, x));
  for (const t of tun) for (let mask = 1; mask < (1 << non.length); mask++) {
    const ms = non.filter((_, i) => mask & (1 << i));
    if (ms.reduce((s, x) => s + lv(x), lv(t)) === Lv && E.lib.synOk(g, sx, [t, ...ms], { line: false })) out.push([t, ...ms]);
    if (out.length > 8) return out;
  }
  return out;
}
function synProc(tuners) {
  return { extra: true, how: 'synchro', label: 'Synchro Summon', cond: (g, c, p) => synSets(g, p, c, tuners).length > 0,
    cost: function* (g, c, p, grp) {
      const cs = synSets(g, p, c, tuners); let mats = cs[0];
      if (cs.length > 1) { const i = yield* choose(g, p, `Synchro Summon ${nm(c)} with which monsters?`, cs.map(m => m.map(nm).join(' + '))); mats = cs[i]; }
      for (const m of mats) move(g, m, 'gy', { reason: 'synchro', by: p, group: grp });
      log(g, `${PN(g, p)} sent ${mats.map(nm).join(' + ')} to the GY for a Synchro Summon.`);
    } };
}
const cantSSFromGY = { loc: 'gy', forbid: (g, src, a) => a.type === 'ss' && a.c === src }; // PARTIAL: only blocks a Special Summon from the GY
const skyUp = g => [g.p[0].fz, g.p[1].fz].some(f => f && f.pos !== 'set' && nm(f) === 'Skyscraper');
const atkLock = { forbid: (g, src, a) => a.type === 'activate' && a.cardAct && isST(a.c) && a.p !== src.ctrl && ((g.aw && g.aw.a === src) || (g.battle && g.battle.a === src)) };
E.addScripts({
  /* ===== Fish OTK ===== */
  'Fishborg Blaster': { effs: [{ type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Discard: Special Summon from the GY',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].hand.length > 0 && monsOf(g, p).some(x => faceUp(x) && E.lib.isAttr(x, 'WATER') && lv(x) <= 3),
    discardCost: true, cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Discard a card', g.p[p].hand, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded ${nm(x)}.`); },
    res: function* (g, c, p) { if (c.zone === 'gy') ss(g, p, c); } }] },
  'Flip Flop Frog': { effs: [
    { type: 'ign', opt: true, label: 'Set this card',
      // Site: it "remembers" if it used this effect even after being Set (EDOPro: the use survives RESET_TURN_SET), so its own Set keeps the use.
      res: function* (g, c) { if (onField(c) && faceUp(c)) { const used = { ...c.used }; setFaceDown(g, c); Object.assign(c.used, used); } } },
    // Printed text (archive, EDOPro): "return monsters your opponent controls ... up to the number of face-up "Frog" monsters you control,
    // except "Frog the Jam"" (the site's ps paraphrase says "from the field"; RULINGS_DECIDED, E4).
    { type: 'trig', when: true, label: 'Return monsters to the hand', on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
      cond: (g, c, p) => monsOf(g, opp(p)).length > 0,
      res: function* (g, c, p) { const n = monsOf(g, p).filter(x => faceUp(x) && isFrog(x) && nm(x) !== 'Frog the Jam').length; if (!n) return;
        const ts = yield* pick(g, p, `Return up to ${n} of your opponent's monsters to the hand`, monsOf(g, opp(p)), 1, n, 'bad');
        for (const t of ts) move(g, t, 'hand', { reason: 'effect', by: p }); if (ts.length) log(g, `${ts.map(nm).join(', ')} returned to the hand.`); } }] },
  'Metabo-Shark': { effs: [{ type: 'trig', when: true, on: (g, ev, c) => evSummoned(ev, c, ['normal']),
    cond: (g, c, p) => g.p[p].gy.filter(isFish).length >= 2,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Shuffle which 2 Fish into the Deck?', g.p[p].gy.filter(isFish), 2, 2, 'good'); },
    res: function* (g, c, p, L) { const ts = L.t.filter(x => x.zone === 'gy'); for (const t of ts) move(g, t, 'deck', { reason: 'effect' }); if (ts.length) log(g, `${ts.map(nm).join(', ')} shuffled into the Deck.`); } }] },
  'Oyster Meister': { effs: [{ type: 'trig', loc: 'gy', mand: true, tags: { ss: 1 },
    on: (g, ev, c) => fromFieldToGY(ev, c) && !(ev.destroyed && ev.battle), cond: (g, c, p) => freeM(g, p) >= 0,
    res: function* (g, c, p) { tokens(g, p, { n: 'Oyster Token', a: 'WATER', r: 'Fish', lv: 1, atk: 0, def: 0 }, 1, 'def'); } }] },
  'Royal Swamp Eel': { effs: [] },
  'Superancient Deepsea King Coelacanth': { effs: [
    { type: 'ign', opt: true, tags: { ss: 1 }, label: 'Discard: summon Fish from the Deck',
      cond: (g, c, p) => g.p[p].hand.length > 0 && freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isFish(x) && lv(x) <= 4),
      discardCost: true, cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Discard a card', g.p[p].hand, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded ${nm(x)}.`); },
      res: function* (g, c, p) {
        let cands = g.p[p].deck.filter(x => isFish(x) && lv(x) <= 4); const n = Math.min(cands.length, nFreeM(g, p)); if (!n) return;
        if (cands.length > n) cands = yield* pick(g, p, `Special Summon ${n} Fish from your Deck`, cands, n, n, 'good');
        for (const x of cands) if (ss(g, p, x, 'atk', { negate: true })) x.flags.cantAttack = true;
        shuffleDeck(g, p); } },
    { type: 'quick', ds: true, label: 'Tribute a Fish: negate', tags: { destroy: 1 },
      tribPool: true, cond: (g, c, p, x) => x.top && !x.top.negated && x.top.p !== undefined && x.top.t && x.top.t.includes(c) && E.lib.tribPool(g, p, { known: true }).some(y => y !== c && isFish(y)),
      cost: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; const [y] = yield* pick(g, p, 'Tribute a Fish', E.lib.tribPool(g, p, { known: true }).filter(y => y !== c && isFish(y)), 1, 1, 'cost'); move(g, y, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed ${nm(y)}.`); },
      res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); } }] },
  'Moray of Greed': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 3 && g.p[p].hand.filter(x => isMon(x) && E.lib.isAttr(x, 'WATER')).length >= 2,
    res: function* (g, c, p) { const w = g.p[p].hand.filter(x => isMon(x) && E.lib.isAttr(x, 'WATER')); if (w.length < 2) return;
      const xs = yield* pick(g, p, 'Shuffle 2 WATER monsters into the Deck', w, 2, 2, 'cost'); for (const x of xs) move(g, x, 'deck', { reason: 'effect' });
      log(g, `${PN(g, p)} shuffled 2 WATER monsters into the Deck.`); draw(g, p, 3); } }] },
  'Salvage': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'WATER') && baseAtk(x) <= 1500).length >= 2,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Add which 2 WATER monsters to your hand?', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'WATER') && baseAtk(x) <= 1500), 2, 2, 'good'); },
    res: function* (g, c, p, L) { const ts = L.t.filter(x => x.zone === 'gy'); for (const t of ts) move(g, t, 'hand', { reason: 'effect' }); if (ts.length) log(g, `${PN(g, p)} added ${ts.map(nm).join(', ')} to the hand.`); } }] },
  // "Cannot be Special Summoned": the engine's summoning-condition check (forbid, 2026-11-27) applies its text everywhere.
  'Dark Dust Spirit': { cont: cantSSFromGY, effs: [
    { type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => { const hit = evSummoned(ev, c, ['normal', 'tribute']) || (ev.type === 'flip' && ev.c === c); if (hit) c.flags.spirit = g.turnNo; return hit; },
      res: function* (g, c, p) { destroy(g, fieldMons(g).filter(x => x !== c && faceUp(x)), { by: p }); } },
    { type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && c.flags.spirit === g.turnNo,
      res: function* (g, c) { if (onField(c) && faceUp(c)) { move(g, c, 'hand', { reason: 'effect' }); log(g, 'Dark Dust Spirit returned to the hand.'); } } }] },
  // ② "also DARK": self.alsoAttr (the engine's attrs(), 2026-11-28 audit, E4b). ③ is a mandatory Quick Effect (eff.mandQuick, 2026-11-28 audit: site
  // ruling 6, "ALWAYS activates"); with two, only the one chained directly to the activation does anything (ruling 14).
  // "Cannot be Special Summoned": the engine's summoning-condition check (forbid, 2026-11-27) applies its text everywhere.
  'Light and Darkness Dragon': { cont: cantSSFromGY, self: { alsoAttr: 'DARK' }, effs: [
    { type: 'quick', ds: true, mandQuick: true, label: 'Negate (lose 500 ATK/DEF)',
      cond: (g, c, p, x) => x.top && !x.top.negated && (spellTrapAct(x.top) || (!x.top.cardAct && isMon(x.top.c))) && !g.chain.some(l => l.c === c),   // it always activates; with under 500 ATK or DEF it negates nothing (rulings)
      cost: function* (g, c, p, L) { L.data.L = g.mqTop || g.chain[g.chain.length - 1]; },
      res: function* (g, c, p, L) { if (L.data.L.link !== L.link - 1 || !onField(c) || !faceUp(c) || atk(g, c) < 500 || def(g, c) < 500) return; addMod(g, c, { atk: -500, def: -500, own: true }); log(g, 'Light and Darkness Dragon lost 500 ATK and DEF.'); L.data.L.negBy = p; negate(g, L.data.L, false); } },
    { type: 'trig', loc: 'gy', mand: true, tags: { ss: 1, ssOpt: 1, destroy: 1 }, // any zone, a negated summon included (site: "even if ... summon was negated by a card like Solemn Judgment"; ruling: hand, Deck, field, equipped)
      on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.destroyed && ev.to === 'gy',
      target: function* (g, c, p, L) { const cs = g.p[p].gy.filter(x => x !== c && isMon(x)); if (cs.length) yield* tgt(g, p, L, 'Special Summon which monster from your GY?', cs, 1, 1, 'good'); },
      res: function* (g, c, p, L) { destroy(g, fieldOf(g, p), { by: p }); const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Twister': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => E.lib.canPay(g, p, 500, c) && stOnField(g).some(x => x !== c && faceUp(x)),
    cost: function* (g, c, p) { pay(g, p, 500); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which face-up Spell/Trap?', stOnField(g).filter(x => x !== c && faceUp(x)), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L).filter(faceUp), { by: p }); } }] },

  /* ===== Flamvell ===== */
  'Flamvell Firedog': { effs: [{ type: 'trig', tags: { ss: 1 }, on: (g, ev, c) => battleKill(ev, c) && ev.prevCtrl !== c.ctrl,
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && E.lib.isAttr(x, 'FIRE') && num(D(x).def) <= 200 && nm(x) !== 'Flamvell Firedog'),
    res: function* (g, c, p) { const cs = g.p[p].deck.filter(x => isMon(x) && E.lib.isAttr(x, 'FIRE') && num(D(x).def) <= 200 && nm(x) !== 'Flamvell Firedog'); const [x] = yield* pick(g, p, 'Special Summon a FIRE with 200 or less DEF', cs, 1, 1, 'good'); if (x) ss(g, p, x); shuffleDeck(g, p); } }] },
  'Flamvell Magician': { self: { atk: (g, c) => monsOf(g, c.ctrl).some(x => faceUp(x) && /^Ally of Justice/.test(name(x))) ? 400 : 0 }, effs: [] },
  "Gravekeeper's Descendant": { effs: [{ type: 'ign', tags: { destroy: 1 }, label: "Tribute a Gravekeeper's: destroy a card",
    cond: (g, c, p) => E.lib.tribPool(g, p, { known: true }).some(x => x !== c && faceUp(x) && isGK(x)) && fieldOf(g, opp(p)).length > 0,
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, "Tribute a face-up Gravekeeper's monster", E.lib.tribPool(g, p, { known: true }).filter(x => x !== c && faceUp(x) && isGK(x)), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed ${nm(x)}.`); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which card?', fieldOf(g, opp(p)), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L).filter(x => x.ctrl !== p), { by: p }); } }] },
  "Gravekeeper's Spy": { effs: [{ type: 'trig', mand: true, faceDownOk: true, tags: { ss: 1 }, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    // a mandatory Flip effect: it activates with nothing to summon too; the engine asks the position (its text names none)
    res: function* (g, c, p) { const cs = g.p[p].deck.filter(x => isGK(x) && baseAtk(x) <= 1500 && E.lib.ssable(g, p, x)); if (!cs.length || freeM(g, p) < 0) { shuffleDeck(g, p); return; } const [x] = yield* pick(g, p, "Special Summon a Gravekeeper's with 1500 or less ATK", cs, 1, 1, 'good'); if (x && freeM(g, p) >= 0) ss(g, p, x); shuffleDeck(g, p); } }] },
  'Rekindling': { effs: [
    { type: 'act', tags: { ss: 1 }, cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && E.lib.isAttr(x, 'FIRE') && num(D(x).def) === 200),
      res: function* (g, c, p) {
        let cs = g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'FIRE') && num(D(x).def) === 200 && E.lib.ssable(g, p, x));
        const n = Math.min(cs.length, nFreeM(g, p)); if (!n) return;
        if (cs.length > n) cs = yield* pick(g, p, `Special Summon ${n} FIRE monsters`, cs, n, n, 'good');
        for (const x of cs) if (ss(g, p, x)) { x.flags.rekindleBy = c.u; x.flags.rekindleTurn = g.turnNo; } } },
    // the End Phase banish, tied to the summoned monsters (rekindleBy), from wherever Rekindling is (2026-11-28 audit, E4b: banished by Macro
    // Cosmos, D.D. Crow or Retiari it still applies)
    { type: 'trig', loc: 'any', mand: true, noChain: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.rekindleBy === c.u && x.flags.rekindleTurn === g.turnNo),
      res: function* (g, c) { const xs = fieldMons(g).filter(x => x.flags.rekindleBy === c.u && x.flags.rekindleTurn === g.turnNo); for (const x of xs) move(g, x, 'ban', { reason: 'effect' }); if (xs.length) log(g, `${xs.map(nm).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished (Rekindling).`); } }] },

  /* ===== Gladiator Beast ===== */
  'Gladiator Beast Laquari': { self: { origAtk: c => c.flags.gb && !c.flags.gbOff ? 2100 : null, onNegated: (g, c) => { c.flags.gbOff = true; } }, effs: [battledHook, tagOut('Gladiator Beast Laquari')] },
  'Gladiator Beast Equeste': { effs: [battledHook, tagOut('Gladiator Beast Equeste'),
    { type: 'trig', mand: true, on: (g, ev, c) => byGB(ev, c), cond: (g, c, p) => g.p[p].gy.some(isGB),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which Gladiator Beast card to your hand?', g.p[p].gy.filter(isGB), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') { move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${nm(t)} to the hand.`); } } }] },
  'Gladiator Beast Samnite': { effs: [battledHook, tagOut('Gladiator Beast Samnite'),
    { type: 'trig', on: (g, ev, c) => battleKill(ev, c) && c.flags.gb && ev.prevCtrl !== c.ctrl, cond: (g, c, p) => g.p[p].deck.some(isGB),
      res: function* (g, c, p) { yield* search(g, p, isGB, 'Add a Gladiator Beast card from your Deck'); } }] },
  'Gladiator Beast Retiari': { effs: [battledHook, tagOut('Gladiator Beast Retiari'),
    { type: 'trig', when: true, on: (g, ev, c) => byGB(ev, c), cond: (g, c, p) => g.p[opp(p)].gy.length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, "Banish which card from your opponent's GY?", g.p[opp(p)].gy, 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') { move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${nm(t)} was banished.`); } } }] },
  // 2026-11-28 audit, E4b (edison-11): the link lives on both cards (dariusBy on the target, dariusT on Darius), so turning either one
  // face-down cuts it (bullet: "Darius stops targeting it"); the shuffle when Darius leaves is decided from Darius as it left (face-up and
  // not negated: rulings 4 and 5) and doesn't start a chain (rulings 2 and 4); its target's tag out resolves negated (ruling 3); banished
  // by Bottomless Trap Hole before ① resolves, the target stays negated for good (the site bullet and the archive).
  'Gladiator Beast Darius': {
    cont: { negates: (g, src, c) => c.flags.dariusBy === src.u && src.flags.dariusT === c.u && faceUp(c) },
    effs: [battledHook, tagOut('Gladiator Beast Darius'),
      { type: 'trig', when: true, tags: { ss: 1 }, on: (g, ev, c) => byGB(ev, c), cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.some(gbMon),
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Gladiator Beast from your GY?', g.p[p].gy.filter(gbMon), 1, 1, 'good'); },
        res: function* (g, c, p, L) { const t = L.t[0]; if (!t || t.zone !== 'gy') return; const up = onField(c) && faceUp(c); if (up) t.flags.dariusBy = c.u; if (!gbSS(g, p, t)) { delete t.flags.dariusBy; return; }
          if (up) c.flags.dariusT = t.u; else if (c.zone === 'ban') { t.flags.negated = true; log(g, `${nm(t)}'s effects are negated.`); } } },
      { type: 'trig', loc: 'any', mand: true, noChain: true, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.snap && ev.snap.faceUp && !ev.snap.negd && ev.snap.flags && ev.snap.flags.dariusT != null && fieldMons(g).some(x => x.u === ev.snap.flags.dariusT && x.flags.dariusBy === c.u),
        res: function* (g, c, p, L) { const u = L.ev.snap.flags.dariusT; for (const x of fieldMons(g).filter(x => x.u === u && x.flags.dariusBy === c.u)) { move(g, x, 'deck', { reason: 'effect', by: p }); log(g, `${nm(x)} was shuffled into the Deck.`); } } }] },
  'Gladiator Beast Bestiari': { effs: [battledHook, tagOut('Gladiator Beast Bestiari'),
    { type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => byGB(ev, c), cond: g => stOnField(g).length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOnField(g), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Gladiator Beast Murmillo': { effs: [battledHook, tagOut('Gladiator Beast Murmillo'),
    { type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => byGB(ev, c), cond: g => fieldMons(g).some(faceUp),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which face-up monster?', fieldMons(g).filter(faceUp), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { destroy(g, live(L).filter(faceUp), { by: p }); } }] },
  'Test Tiger': {
    proc: { label: 'Special Summon (you control a Gladiator Beast)', cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && gbMon(x)) },
    effs: [{ type: 'ign', tags: { ss: 1 }, label: 'Tribute: swap a Gladiator Beast',
      cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && gbMon(x)) && g.p[p].deck.some(gbMon),
      cost: function* (g, c, p) { move(g, c, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed Test Tiger.`); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Shuffle which Gladiator Beast into the Deck?', monsOf(g, p).filter(x => faceUp(x) && gbMon(x)), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t)) return; move(g, t, 'deck', { reason: 'effect' }); log(g, `${nm(t)} was shuffled into the Deck.`); then(g); // "then": two moments (TIM1)
        const cs = g.p[p].deck.filter(gbMon); if (!cs.length || freeM(g, p) < 0) return; const [x] = yield* pick(g, p, 'Special Summon a Gladiator Beast from your Deck', cs, 1, 1, 'good'); if (x) gbSS(g, p, x, yield* posPick(g, p, x)); shuffleDeck(g, p); } }] },
  // Its name is read by name() until the End Phase (flags.prismaName).
  'Elemental HERO Prisma': { effs: [{ type: 'ign', opt: true, label: 'Send a Fusion Material to the GY',
    cond: (g, c, p) => g.p[p].extra.some(f => D(f).k === 'fusion' && fusionNames(f).some(n => g.p[p].deck.some(x => isMon(x) && nm(x) === n))),
    res: function* (g, c, p) { if (!onField(c) || !faceUp(c)) return;
      const fs = g.p[p].extra.filter(f => D(f).k === 'fusion' && fusionNames(f).some(n => g.p[p].deck.some(x => isMon(x) && nm(x) === n))); if (!fs.length) return;
      const [f] = yield* pick(g, p, 'Reveal which Fusion Monster?', fs, 1, 1, 'good'); log(g, `${PN(g, p)} revealed ${nm(f)}.`);
      const names = fusionNames(f); const x = yield* search(g, p, x => isMon(x) && names.includes(nm(x)), 'Send which listed monster to the GY?', 'gy');
      if (x && onField(c)) { c.flags.prismaName = nm(x); c.flags.prismaTurn = g.turnNo; g.seq++; log(g, `Elemental HERO Prisma's name became ${nm(x)} until the End Phase.`); } } },
    { type: 'trig', rule: true, on: (g, ev, c) => { if (ev.type === 'phase' && ev.ph === 'end' && c.flags.prismaName) { delete c.flags.prismaName; delete c.flags.prismaTurn; g.seq++; } return false; }, res: function* () {} }] },
  // Shrink: the original ATK becomes half, then other changes apply on top. A second Shrink does nothing more.
  'Shrink': { effs: [{ type: 'act', ds: true, cond: g => fieldMons(g).some(faceUp),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Halve the original ATK of which monster?', fieldMons(g).filter(faceUp), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || t.mods.some(m => m.shrink)) return; const b = baseAtk(t);   // Laquari's 2100 is its original ATK (self.origAtk)
      // a Token whose "?" ATK is the amount its effect gave (Emissary of Darkness Token): its original ATK is 0, so it becomes 0 (Gorz archive)
      if (t.flags.tokAtk != null && isNaN(parseInt(D(t).atk, 10))) { addMod(g, t, { set: 0, which: 'atk', end: true, shrink: true }); log(g, `${name(t)}'s ATK became 0.`); return; }
      addMod(g, t, { base: Math.ceil(b / 2), which: 'atk', end: true, shrink: true }); log(g, `${name(t)}'s original ATK became ${Math.ceil(b / 2)}.`); } }] },   // a new original ATK: later changes add to it
  'Gladiator Beast War Chariot': { effs: [{ type: 'act',
    cond: (g, c, p, x) => x.top && !x.top.negated && !x.top.cardAct && isMon(x.top.c) && monsOf(g, p).some(y => faceUp(y) && gbMon(y)),
    target: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); } }] },
  'Gladiator Beast Gyzarus': {
    proc: contactProc([x => name(x) === 'Gladiator Beast Bestiari', gbMon], 'Special Summon (shuffle Bestiari + 1 Gladiator Beast)', true),
    effs: [battledHook, tagOut('Gladiator Beast Gyzarus', 2, 'Gladiator Beast Bestiari'),
      { type: 'trig', when: true, tags: { destroy: 1 }, label: 'Destroy up to 2 cards', on: (g, ev, c) => evSummoned(ev, c), cond: g => allField(g).length > 1,
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy up to 2 cards', allField(g).filter(x => x !== c), 1, 2, 'bad'); },
        res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Gladiator Beast Heraklinos': {
    proc: contactProc([x => name(x) === 'Gladiator Beast Laquari', gbMon, gbMon], 'Special Summon (shuffle Laquari + 2 Gladiator Beasts)', true),
    effs: [{ type: 'quick', ds: true, label: 'Discard: negate a Spell/Trap',
      cond: (g, c, p, x) => spellTrapAct(x.top) && !x.top.negated && g.p[p].hand.length > 0,
      discardCost: true, cost: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; const [y] = yield* pick(g, p, 'Discard a card', g.p[p].hand, 1, 1, 'cost'); move(g, y, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded ${nm(y)}.`); },
      res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); } }] },
  'Elemental HERO Grand Neos': {
    proc: contactProc([x => name(x) === 'Elemental HERO Neos', x => name(x) === 'Neo-Spacian Grand Mole'], 'Special Summon (shuffle Neos + Grand Mole)'),
    effs: [{ type: 'ign', opt: true, label: 'Return a monster to the hand', cond: (g, c, p) => monsOf(g, opp(p)).length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which monster to the hand?', monsOf(g, opp(p)), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (t) { move(g, t, 'hand', { reason: 'effect', by: p }); log(g, `${D(t).n} returned to the hand.`); } } },
    { type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end',
      res: function* (g, c) { if (onField(c)) { move(g, c, 'extra', { reason: 'effect' }); log(g, 'Elemental HERO Grand Neos was shuffled into the Extra Deck.'); } } }] },
  'Gladiator Beast Hoplomus': { self: { origDef: c => c.flags.gb && !c.flags.gbOff ? 2400 : null, onNegated: (g, c) => { c.flags.gbOff = true; } }, effs: [battledHook, tagOut('Gladiator Beast Hoplomus')] },
  'Neo-Spacian Grand Mole': { effs: [{ type: 'trig', label: 'Return both battling monsters to the hand',
    on: (g, ev, c) => ev.type === 'dsStart' && (ev.a === c || ev.t === c) && !!ev.a && !!ev.t,
    res: function* (g, c, p, L) { const o = L.ev.a === c ? L.ev.t : L.ev.a; if (!onField(c) || !o || !onField(o)) return; move(g, o, 'hand', { reason: 'effect', by: p }); move(g, c, 'hand', { reason: 'effect', by: p }); log(g, `${D(o).n} and Neo-Spacian Grand Mole returned to the hand.`); } }] },
  'Hedge Guard': { effs: [
    { type: 'quick', loc: 'hand', ds: true, label: 'Halve ATK: survive this battle',
      cond: (g, c, p) => g.inDS && g.battle && g.battle.t && [g.battle.a, g.battle.t].some(x => x && x.ctrl === p && onField(x) && faceUp(x)),
      cost: function* (g, c, p, L) { L.data.m = [g.battle.a, g.battle.t].find(x => x && x.ctrl === p); move(g, c, 'gy', { reason: 'cost' }); },
      res: function* (g, c, p, L) { const m = L.data.m; if (!m || !onField(m) || !faceUp(m)) return; const A = atk(g, m); addMod(g, m, { set: Math.ceil(A / 2), which: 'atk', end: true }); m.flags.noBattleDestroy = true; m.flags.hedgeBy = c.u; log(g, `${name(m)}'s ATK was halved and it can't be destroyed by this battle.`); } },
    { type: 'trig', loc: 'gy', on: (g, ev, c) => { if (ev.type === 'dsEnd') for (const m of fieldMons(g)) if (m.flags.hedgeBy === c.u) { delete m.flags.noBattleDestroy; delete m.flags.hedgeBy; } return false; }, res: function* () {} }] },
  // ②: at the end of the Battle Phase (site: "the same timing as the tag out"), the monsters that declared an attack (attackWent: not
  // every attack of theirs negated) (2026-11-28 audit, edison-11)
  'Ancient Forest': { effs: [
    { type: 'act', res: function* (g, c, p) { for (const m of fieldMons(g)) if (m.pos !== 'atk') { if (m.pos === 'set') log(g, `The face-down monster was ${nm(m)}.`); m.pos = 'atk'; } log(g, 'All Defense Position monsters changed to Attack Position.'); } },
    { type: 'trig', loc: 'fz', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'bpEnd' && fieldMons(g).some(L.attackWent),
      destroys: (g, c) => onField(c) ? fieldMons(g).filter(L.attackWent) : [],
      res: function* (g, c, p) { if (onField(c)) destroy(g, fieldMons(g).filter(L.attackWent), { by: p }); } }] },
  // "Any monster sent to the GY is banished instead": a replacement in move() (cont.gyBan), no chain link (2026-11-28 audit)
  'Dimensional Fissure': { effs: [{ type: 'act', res: function* (g) { g.seq++; } }], cont: { gyBan: 'mon' } },
  'Trap Hole': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c, p) => !!g.sw && g.events.length && g.events[g.events.length - 1].group === g.sw.group && E.lib.swOf(g, 1 - p).length > 0 && ['normal', 'tribute', 'flip'].includes(g.sw.how) && g.sw.cs.length === 1 && onField(g.sw.cs[0]) && faceUp(g.sw.cs[0]) && atk(g, g.sw.cs[0]) >= 1000,
    target: function* (g, c, p, L) { L.t = g.sw ? [g.sw.cs[0]] : []; },
    res: function* (g, c, p, L) { destroy(g, live(L).filter(x => faceUp(x) && atk(g, x) >= 1000), { by: p }); } }] },

  /* ===== Hero Beat ===== */
  // PARTIAL: the ② self-destruction is a mandatory trigger checked after events, not an instant rule.
  'Elemental HERO Captain Gold': { effs: [
    { type: 'ign', loc: 'hand', label: 'Discard: add Skyscraper', cond: (g, c, p) => g.p[p].deck.some(x => nm(x) === 'Skyscraper'),
      discardCost: true, cost: function* (g, c, p) { move(g, c, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded Elemental HERO Captain Gold.`); },
      res: function* (g, c, p) { yield* search(g, p, x => nm(x) === 'Skyscraper', 'Add Skyscraper'); } },
    { type: 'trig', mand: true, tags: { destroy: 1 }, noChain: true, on: (g, ev, c) => ['move', 'summon', 'phase'].includes(ev.type) && !skyUp(g), cond: (g, c) => !skyUp(g) && onField(c) && faceUp(c),
      res: function* (g, c, p) { if (onField(c) && faceUp(c) && !skyUp(g)) destroy(g, [c], { by: p }); } }] },
  'Skyscraper': { effs: [{ type: 'act', res: function* () {} }],
    cont: { atk: (g, src, c) => { const b = g.battle; if (!L.dcalc(g) || !b || b.a !== c || !b.t || !isEHERO(c) || g._sky) return 0; g._sky = true; try { return atk(g, b.t) > atk(g, c) ? 1000 : 0; } finally { g._sky = false; } } } },

  /* ===== Norleras ===== */
  'Sky Scourge Norleras': { cont: cantSSFromGY,
    proc: { label: 'Special Summon (banish 1 LIGHT Fairy + 3 DARK Fiends)',
      cond: (g, c, p) => g.p[p].gy.some(x => isMon(x) && E.lib.isAttr(x, 'LIGHT') && race(x) === 'Fairy') && g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK') && race(x) === 'Fiend').length >= 3,
      cost: function* (g, c, p, grp) { const [a] = yield* pick(g, p, 'Banish a LIGHT Fairy from your GY', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'LIGHT') && race(x) === 'Fairy'), 1, 1, 'cost');
        const ds = yield* pick(g, p, 'Banish 3 DARK Fiends from your GY', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK') && race(x) === 'Fiend'), 3, 3, 'cost');
        for (const x of [a, ...ds]) move(g, x, 'ban', { reason: 'cost', group: grp }); log(g, `${PN(g, p)} banished ${[a, ...ds].map(nm).join(', ')}.`); } },
    effs: [{ type: 'ign', label: 'Pay 1000: send all hands and fields to the GY', cond: (g, c, p) => E.lib.canPay(g, p, 1000),
      cost: function* (g, c, p) { pay(g, p, 1000); },
      res: function* (g, c, p) { const grp = g.group; const xs = [...g.p[0].hand, ...g.p[1].hand, ...allField(g)]; for (const x of xs) move(g, x, 'gy', { reason: 'effect', by: p, group: grp, noLater: true });
        if (xs.length) { log(g, 'Every card in both hands and on the field was sent to the GY.'); draw(g, p, 1); } } }] },
  'The Dark Creator': {
    proc: { label: 'Special Summon (5+ DARKs in your GY, no monsters)', cond: (g, c, p) => monsOf(g, p).length === 0 && g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK')).length >= 5 },
    effs: [{ type: 'ign', opt: true, tags: { ss: 1 }, label: 'Banish a DARK: revive a DARK',
      cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK')).length >= 2 && g.p[p].gy.some(x => E.lib.isAttr(x, 'DARK') && E.lib.ssable(g, p, x)),
      cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Banish a DARK from your GY', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK')), 1, 1, 'cost'); move(g, x, 'ban', { reason: 'cost' }); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which DARK from your GY?', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'DARK')), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  // Copies the name, original ATK and effects (E.lib.effsOf for the activated ones, the engine's SC() for the continuous ones) until the
  // End Phase; any Effect Monster but a Gemini, Extra Deck and Ritual ones included (archive, EDOPro TYPE_EFFECT; pass2 edison-09)
  'Phantom of Chaos': {
    cont: { dmg: (g, src, p, n, o) => o.battle && p !== src.ctrl && g.battle && (g.battle.a === src || g.battle.t === src) ? 0 : n },
    effs: [{ type: 'ign', opt: true, label: 'Copy a monster in the GY',
      cond: (g, c, p) => g.p[p].gy.some(x => E.lib.isEffectMon(x) && !isGemini(x)),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Banish which Effect Monster to copy?', g.p[p].gy.filter(x => E.lib.isEffectMon(x) && !isGemini(x)), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (!t || t.zone !== 'gy' || !onField(c) || !faceUp(c)) return; move(g, t, 'ban', { reason: 'effect' });
        // a new original ATK in timestamp order with Shrink and the like (combination sweep: Shrink, then copy, gave 0)
        const a0 = baseAtk(t); E.lib.addMod(g, c, { base: a0, which: 'atk', end: true, poc: true });
        c.flags.poc = g.turnNo; c.flags.pocName = nm(t); c.flags.copyEffs = D(t).n; /* its effects too (E.lib.effsOf) */ g.seq++; log(g, `Phantom of Chaos copied ${nm(t)} (${baseAtk(t)} ATK) until the End Phase.`); } },
    { type: 'trig', rule: true, on: (g, ev, c) => { if (ev.type === 'phase' && ev.ph === 'end' && c.flags.poc) { c.mods = c.mods.filter(m => !m.poc); delete c.flags.poc; delete c.flags.pocName; delete c.flags.copyEffs; g.seq++; } return false; }, res: function* () {} }] },

  /* ===== Quickdraw Plant ===== */
  'Night Assailant': { effs: [
    { type: 'trig', mand: true, faceDownOk: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,   // a Flip effect activates even with no target (pass2 edison-11)
      target: function* (g, c, p, L) { if (monsOf(g, opp(p)).length) yield* tgt(g, p, L, 'Destroy which monster?', monsOf(g, opp(p)), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } },
    { type: 'trig', loc: 'gy', mand: true, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.from === 'hand' && ev.to === 'gy',
      cond: (g, c, p) => g.p[p].gy.some(x => x !== c && isMon(x) && hasAb(x, 'Flip')),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which Flip monster to your hand?', g.p[p].gy.filter(x => x !== c && isMon(x) && hasAb(x, 'Flip')), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') { move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${nm(t)} to the hand.`); } } }] },
  // ENGINE: the Synchron substitution only works for the Synchros scripted here (their own summon rule); the engine's generic
  // Synchro Summon still lets Quickdraw Synchron be material for any Synchro.
  'Quickdraw Synchron': { effs: [{ type: 'ign', loc: 'hand', tags: { ss: 1 }, label: 'Send a monster: Special Summon',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].hand.some(x => x !== c && isMon(x)),
    res: function* (g, c, p) { if (c.zone !== 'hand' || freeM(g, p) < 0) return; const ms = g.p[p].hand.filter(x => x !== c && isMon(x)); if (!ms.length) return;
      const [x] = yield* pick(g, p, 'Send a monster from your hand to the GY', ms, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'effect' }); log(g, `${PN(g, p)} sent ${nm(x)} to the GY.`); ss(g, p, c); } }] },
  'Drill Warrior': { noSynchro: true, proc: synProc(['Drill Synchron', 'Quickdraw Synchron']),
    self: { directAttack: (g, c) => c.flags.drillDirect === g.turnNo },
    effs: [
      { type: 'ign', opt: true, label: 'Halve ATK: attack directly', cond: g => g.phase === 'main1',
        res: function* (g, c) { if (!onField(c) || !faceUp(c)) return; const A = atk(g, c); addMod(g, c, { set: Math.ceil(A / 2), which: 'atk', own: true }); c.flags.drillDirect = g.turnNo; log(g, 'Drill Warrior halved its ATK and can attack directly this turn.'); } },
      { type: 'ign', opt: true, label: 'Discard: banish until your next Standby Phase', cond: (g, c, p) => g.p[p].hand.length > 0,
        discards: 'self', res: function* (g, c, p) { if (!g.p[p].hand.length) return; const [x] = yield* pick(g, p, 'Discard a card', g.p[p].hand, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'discard' }); log(g, `${PN(g, p)} discarded ${nm(x)}.`);
          if (onField(c)) { move(g, c, 'ban', { reason: 'effect' }); c.flags.drillRet = { p: c.owner, turn: g.turnNo }; log(g, 'Drill Warrior was banished.'); } } },
      { type: 'trig', loc: 'ban', mand: true, tags: { ss: 1 }, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && c.flags.drillRet && ev.tp === c.flags.drillRet.p && g.turnNo > c.flags.drillRet.turn,
        res: function* (g, c, p) { if (c.zone !== 'ban') return; delete c.flags.drillRet; const o = c.owner;
          if (freeM(g, o) < 0 || !ss(g, o, c)) { move(g, c, 'gy', { reason: 'rule' }); return; }
          const ms = g.p[o].gy.filter(isMon); if (ms.length) { const [x] = yield* pick(g, o, 'Add a monster from your GY to your hand', ms, 1, 1, 'good'); if (x) { move(g, x, 'hand', { reason: 'effect' }); log(g, `${PN(g, o)} added ${nm(x)} to the hand.`); } } } }] },
  'Junk Archer': { noSynchro: true, proc: synProc(['Junk Synchron', 'Quickdraw Synchron']),
    effs: [{ type: 'ign', opt: true, label: 'Banish a monster until the End Phase', cond: (g, c, p) => monsOf(g, opp(p)).length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Banish which monster until the End Phase?', monsOf(g, opp(p)), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t) return; const pos = t.pos, ctrl = t.ctrl; if (E.lib.banishTemp(g, t, { reason: 'effect', by: p })) { t.flags.archerBy = c.u; t.flags.archerTurn = g.turnNo; t.flags.archerPos = pos; t.flags.archerCtrl = ctrl; } log(g, `${D(t).n} was banished until the End Phase.`); } },
    // "The target returns without starting a Chain", even if Junk Archer is flipped face-down, negated or gone (archive): engine noChain
    { type: 'trig', loc: 'any', mand: true, noChain: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && allCards(g, 'ban').some(x => x.flags.archerBy === c.u && x.flags.archerTurn === g.turnNo),
      res: function* (g, c) { for (const x of allCards(g, 'ban').filter(x => x.flags.archerBy === c.u && x.flags.archerTurn === g.turnNo)) { const f = x.flags; x.flags = {};
        if (freeM(g, f.archerCtrl) >= 0) { move(g, x, 'm', { ctrl: f.archerCtrl, pos: f.archerPos, reason: 'effect' }); log(g, `${x.pos === 'set' ? 'A face-down monster' : nm(x)} returned to the field.`); }
        else { move(g, x, 'gy', { reason: 'rule' }); log(g, `${nm(x)} was sent to the GY (no free zone).`); } } } }] },
  // PARTIAL: Spell activations are seen when a Spell is activated from the hand or a Normal/Quick-Play Spell leaves after resolving;
  // the second attack is a normal extra attack, not forced onto the changed monster.
  'Nitro Warrior': { noSynchro: true, proc: synProc(['Nitro Synchron', 'Quickdraw Synchron']),
    self: { atk: (g, c) => c.flags.nitro && L.dcalc(g) && g.battle && g.battle.a === c ? 1000 : 0 },
    effs: [
      { type: 'trig', on: (g, ev, c) => {
          if (ev.type === 'move' && g.tp === c.ctrl && ev.c.ctrl === c.ctrl && isSpell(ev.c) && c.flags.nitroTurn !== g.turnNo && (ev.reason === 'activate' || (ev.from === 'st' && ev.to === 'gy' && ev.reason === 'rule' && ['Normal', 'Quick-Play'].includes(D(ev.c).sub) && !ev.destroyed))) { c.flags.nitro = true; c.flags.nitroTurn = g.turnNo; }
          if (ev.type === 'afterCalc' && ev.a === c) c.flags.nitro = false;
          return false; }, res: function* () {} },
      { type: 'trig', opt: true, label: 'Second attack', on: (g, ev, c) => battleKill(ev, c) && g.battle && g.battle.a === c,
        cond: (g, c, p) => monsOf(g, opp(p)).some(x => faceUp(x) && x.pos === 'def'),
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Change which Defense Position monster to Attack Position?', monsOf(g, opp(p)).filter(x => faceUp(x) && x.pos === 'def'), 1, 1, 'bad'); },
        res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || t.pos !== 'def') return; t.pos = 'atk'; log(g, `${name(t)} changed to Attack Position.`); then(g); if (onField(c)) { c.flags.extraAttack = g.turnNo; log(g, 'Nitro Warrior can attack again.'); } } }] },
  // ENGINE: "can't be targeted by Level 6 or lower monsters' effects" is not enforced by tgt().
  // ② "can't be targeted by the effects of Level 6 or lower monsters" (targetFilter; 2026-11-28 audit, E4b: it blocked every targeting effect)
  'Turbo Warrior': { noSynchro: true, proc: synProc(['Turbo Synchron', 'Quickdraw Synchron']),
    self: { cantBeTargeted: true, targetFilter: (g, x, L2) => !!L2.c && isMon(L2.c) && !(L2.eff && L2.eff.type === 'act') && lv(L2.c) <= 6 },
    effs: [
      { type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'attack' && ev.a === c && ev.t && faceUp(ev.t) && D(ev.t).k === 'synchro' && lv(ev.t) >= 6,
        res: function* (g, c, p, L) { const t = g.aw ? g.aw.t : L.ev.t; if (!t || !onField(t) || !faceUp(t)) return; const A = atk(g, t); addMod(g, t, { set: Math.ceil(A / 2), which: 'atk', end: true, turbo: c.u }); log(g, `${name(t)}'s ATK was halved.`); } },
      // the halving lasts for that battle only: it ends at the end of the Damage Step, or as soon as the attack is over without one (negated
      // or stopped before the Damage Step; pass2 edison-09)
      { type: 'trig', loc: 'any', rule: true, on: (g, ev, c) => { const on = (g.aw && g.aw.a === c) || (g.battle && g.battle.a === c);
        if ((ev.type === 'dsEnd' && ev.a === c) || !on) for (const m of fieldMons(g)) if (m.mods.some(x => x.turbo === c.u)) { m.mods = m.mods.filter(x => x.turbo !== c.u); g.seq++; }
        return false; }, res: function* () {} }] },
  // Site ruling 2: under Kycoo the Machines in the GY aren't banished, the ones on the field still are (gyOpt: Kycoo doesn't stop the activation).
  'System Down': { effs: [{ type: 'act', gyOpt: true, cond: (g, c, p) => E.lib.canPay(g, p, 1000, c) && [...monsOf(g, opp(p)).filter(faceUp), ...(L.forbid(g, { type: 'banish', from: 'gy', p }) ? [] : g.p[opp(p)].gy)].some(x => isMon(x) && race(x) === 'Machine'),
    cost: function* (g, c, p) { pay(g, p, 1000); },
    res: function* (g, c, p) { const xs = [...monsOf(g, opp(p)).filter(faceUp), ...(L.forbid(g, { type: 'banish', from: 'gy', p }) ? [] : g.p[opp(p)].gy)].filter(x => isMon(x) && race(x) === 'Machine'); for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(nm).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  "Gottoms' Emergency Call": { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => nFreeM(g, p) >= 2 && fieldMons(g).some(x => faceUp(x) && /X-Saber/.test(name(x))) && allCards(g, 'gy').filter(x => isMon(x) && /X-Saber/.test(nm(x)) && E.lib.ssable(g, p, x) && L.canTarget(g, x, { c, p })).length >= 2,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which 2 X-Sabers?', allCards(g, 'gy').filter(x => isMon(x) && /X-Saber/.test(nm(x))), 2, 2, 'good'); },
    res: function* (g, c, p, L) { if (L.t.length < 2 || L.t.some(x => x.zone !== 'gy') || nFreeM(g, p) < 2) return; for (const t of L.t) ss(g, p, t); } }] },
  'Swallow Flip': { effs: [{ type: 'act',
    cond: (g, c, p, x) => x.top && !x.top.negated && !x.top.cardAct && isMon(x.top.c) && x.top.eff.type === 'trig' && x.top.ev && x.top.ev.type === 'summon' && !['normal', 'tribute', 'flip', 'gemini'].includes(x.top.ev.how),
    target: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); } }] },

  /* ===== Ancient Gear ===== */
  // ③ "If the equipped monster would be destroyed, destroy this card instead" (a Union's replacement, mandatory: unionStandIn)
  'Machina Peacekeeper': { cont: { replaceDestroy: L.unionStandIn }, effs: [
    { type: 'trig', loc: 'gy', when: true, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.destroyed && ev.to === 'gy',
      cond: (g, c, p) => g.p[p].deck.some(x => isMon(x) && hasAb(x, 'Union')),
      res: function* (g, c, p) { yield* search(g, p, x => isMon(x) && hasAb(x, 'Union'), 'Add a Union monster from your Deck'); } },
    { type: 'ign', label: 'Equip to a Machine',
      cond: (g, c, p) => c.used.union !== g.turnNo && freeST(g, p) >= 0 && monsOf(g, p).some(x => x !== c && faceUp(x) && race(x) === 'Machine' && !stOf(g, p).some(s => s.equipTo === x.u && s.flags.union)),
      after: (g, c) => { c.used.union = g.turnNo; },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Equip Machina Peacekeeper to which Machine?', monsOf(g, p).filter(x => x !== c && faceUp(x) && race(x) === 'Machine' && !stOf(g, p).some(s => s.equipTo === x.u && s.flags.union)), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || !onField(c) || c.zone !== 'm' || freeST(g, p) < 0) return; move(g, c, 'st', { ctrl: p, pos: 'up', reason: 'equip' }); c.equipTo = t.u; c.flags.union = true; log(g, `Machina Peacekeeper was equipped to ${name(t)}.`); } },
    { type: 'ign', loc: 'st', tags: { ss: 1 }, label: 'Unequip and Special Summon', cond: (g, c, p) => c.used.union !== g.turnNo && !!c.equipTo && freeM(g, p) >= 0,
      after: (g, c) => { c.used.union = g.turnNo; },
      res: function* (g, c, p) { if (c.zone !== 'st' || !c.equipTo) return; c.equipTo = null; ss(g, p, c, 'atk'); } }] },
  'Ancient Gear Gadjiltron Dragon': { cont: atkLock,
    self: { piercing: (g, c) => !!c.flags.green },
    effs: [
      { type: 'trig', on: (g, ev, c) => { if (evSummoned(ev, c, ['tribute']) && ev.tribs) for (const t of ev.tribs) { const n = E.lib.was(t).name; if (n === 'Green Gadget') c.flags.green = true; if (n === 'Red Gadget') c.flags.red = true; if (n === 'Yellow Gadget') c.flags.yellow = true; } return false; }, res: function* () {} },
      { type: 'trig', mand: true, on: (g, ev, c) => c.flags.red && ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl, burn: true, res: function* (g, c, p) { damage(g, opp(p), 400, { src: c, srcP: p }); } },
      { type: 'trig', mand: true, on: (g, ev, c) => c.flags.yellow && battleKill(ev, c) && ev.prevCtrl !== c.ctrl, burn: true, res: function* (g, c, p) { damage(g, opp(p), 600, { src: c, srcP: p }); } }] },
  // "Cannot be Special Summoned": the engine's summoning-condition check (forbid, 2026-11-27) applies its text everywhere. "Negate the effects
  // of a monster destroyed by battle with this card": a negation of the monster doomed in its battle that lasts for its visit to the GY
  // (engine cont.negVisit, like Blade Knight), so its GY triggers activate and resolve negated (archive: "Effects that activate in Substep 7
  // ... are negated (ex: Mystic Tomato)"; Doomcaliber Knight can answer them; pass2 edison-12); Flip effects in the battle are negated too.
  'Ancient Gear Beast': {
    cont: { forbid: (g, src, a) => atkLock.forbid(g, src, a),
      negVisit: true, negates: (g, src, c) => c !== src && !!c.flags.battleDoomed && !!g.battle && ((g.battle.a === src && g.battle.t === c) || (g.battle.t === src && g.battle.a === c)) },
    effs: [{ type: 'trig', on: (g, ev, c) => {
        if (ev.type === 'afterCalc' && ev.t && (ev.a === c || ev.t === c)) { const o = ev.a === c ? ev.t : ev.a; if (o && o.flags.battleDoomed) o.flags.negated = true; }   // attacking or attacked (edison-12)
        return false; }, res: function* () {} }] },
  'Terraforming': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.some(x => isSpell(x) && D(x).sub === 'Field'),
    res: function* (g, c, p) { yield* search(g, p, x => isSpell(x) && D(x).sub === 'Field', 'Add a Field Spell'); } }] },
  // ENGINE: ① (1 less Tribute for Ancient Gear monsters) needs tribNeed() support.
  'Geartown': { effs: [{ type: 'act', res: function* () {} },
    // ruling 5: also when destroyed in the hand or Deck
    { type: 'trig', loc: 'gy', when: true, tags: { ss: 1 }, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.destroyed && ev.to === 'gy',
      cond: (g, c, p) => freeM(g, p) >= 0 && [...g.p[p].hand, ...g.p[p].deck, ...g.p[p].gy].filter(x => E.lib.ssable(g, p, x)).some(isAG),
      res: function* (g, c, p) { const cs = [...g.p[p].hand, ...g.p[p].deck, ...g.p[p].gy].filter(isAG); if (!cs.length || freeM(g, p) < 0) return; const [x] = yield* pick(g, p, 'Special Summon an Ancient Gear monster', cs, 1, 1, 'good'); if (x) { const fromDeck = x.zone === 'deck'; ss(g, p, x); if (fromDeck) shuffleDeck(g, p); } } }] },
  // ① every monster on the field and in the GYs is a Zombie (cont.race); ② only Zombies can be Tribute Summoned
  'Zombie World': { effs: [{ type: 'act', res: function* () {} }],
    cont: { race: (g, src, c) => (onField(c) && faceUp(c)) || c.zone === 'gy' ? 'Zombie' : null, forbid: (g, src, a) => a.type === 'ns' && lv(a.c) >= 5 && race(a.c) !== 'Zombie' } },   // race: face-up monsters only (pass2 edison-11)
  'Limiter Removal': { effs: [
    { type: 'act', ds: true, cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && race(x) === 'Machine'),
      res: function* (g, c, p) { const ms = monsOf(g, p).filter(x => faceUp(x) && race(x) === 'Machine'); for (const m of ms) { addMod(g, m, { set: 2 * atk(g, m), which: 'atk', end: true }); /* doubling sets the value, like halving (2026-11-28 audit) */ m.flags.limiterBy = c.u; m.flags.limiterTurn = g.turnNo; } if (ms.length) log(g, `${ms.map(name).join(', ')} doubled ATK.`); } },
    // the End Phase destruction is a lasting effect of the resolved card: it happens wherever Limiter Removal is now (goat-08)
    { type: 'trig', loc: 'any', mand: true, tags: { destroy: 1 }, noChain: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.limiterBy === c.u && x.flags.limiterTurn === g.turnNo),
      res: function* (g, c, p) { destroy(g, fieldMons(g).filter(x => x.flags.limiterBy === c.u && x.flags.limiterTurn === g.turnNo), { by: p }); } }] },
  // "Any card that would be sent to the GY is banished instead": a replacement in move() (cont.gyBan)
  'Banisher of the Radiance': { cont: { gyBan: 'all' } },
});

function fusionNames(f) { const first = (D(f).tx || D(f).ps || '').split('\n')[0]; return [...first.matchAll(/"([^"]+)"/g)].map(m => m[1]); }
})();
