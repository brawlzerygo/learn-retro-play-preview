/* Batch 4: Diva FLIP, Gemini, Gravekeeper, Hopeless Dragon, Kuraz, Machina Gadget, Machina Roid, Quickdraw Volcanic,
 TeleDAD, Alien. Card scripts for js/engine.js (see build/CARD_SCRIPTS.md). */
(function () {
'use strict';
const E = window.EdisonEngine, L = E.lib;
const { then, pick, tgt, yn, choose, move, destroy, ss, draw, damage, gain, pay, mill, search, takeControl, setFaceDown, negate, addMod,
  equip, equippedTo, link, addCtr, ctr, negateAttack, endBattle, addRule, token, tokens, fusionSummon, canFusion, ritualSummon, canRitual,
  name, D, isMon, isST, isSpell, isTrap, onField, faceUp, attr, race, lv, baseAtk, monsOf, stOf, fieldOf, allField, fieldMons,
  freeM, freeST, nFreeM, allCards, shuffleDeck, log, PN, has, live, opp, oppFaceUp, stOnField, spellTrapAct, evSummoned,
  fromFieldToGY, battleKill, isGemini } = L;
const atk = L.atk, def = L.def;
const forbid = L.forbid, emit = L.emit, tributeCands = L.tributeCands, isExtraD = L.isExtraD, negd = L.negd;

/* ---------- shared helpers for this batch ---------- */
// ENGINE: statics() is cached by g.seq, and turning a Set card face-up emits no event, so a Continuous card's cont would
// stay invisible until the next event. touch() invalidates the cache when a Continuous card resolves.
const touch = g => { g.seq++; };
const NSS = ['normal', 'tribute', 'special', 'synchro', 'fusion', 'ritual']; // "Normal/Special Summoned"
const nm = c => name(c);   // the name now (Prisma, Phantom of Chaos...)
const gem = c => !!c.flags.gemini; // a Gemini treated as an Effect Monster
const isAlien = c => /Alien/.test(name(c));
const isRoid = c => /roid/i.test(name(c)) && !/android|necroid/i.test(name(c));
E.lib.isRoid = isRoid;
const isGK = c => /^Gravekeeper's/.test(name(c));
const normalInGY = c => E.lib.isNormalMon(c);
const isEffectMon = c => L.isEffectMon(c);   // the engine's one helper (pool wave 1, P1a)
const fieldSpells = g => [g.p[0].fz, g.p[1].fz].filter(Boolean);
// Necrovalley face-up on the field
const nvUp = g => fieldSpells(g).some(x => faceUp(x) && nm(x) === 'Necrovalley');
// Necrovalley's GY negation is the engine's now (nvRules below, resolveChain's gyNegate): a link whose targets are in a GY never reaches
// its res. The old per-card checks stay as no-ops so a script reads the same.
function nvNeg() { return false; }
/* Necrovalley, read from each format's own text (2026-11-28 audit), shared with Gravekeeper's Priestess (on: when it applies):
 Edison: "② Neither player can banish cards from GY(s). ③ Negate any card effect that targets a card(s) in the GY." Only targeting effects
   are negated (site ruling: Red-Eyes Darkness Metal Dragon, Goyo Guardian, Treeborn Frog aren't; archive: Gigaplant, Rekindling, Ancient
   Sacred Wyvern aren't), plus the four the site names though they don't target (Question, Fiber Jar, Penguin Knight, Agido).
 Goat: "Cards in the Graveyard cannot be banished. Negate any card effect that would move a card in the Graveyard to a different place."
   Targeting effects are negated, and any effect's move of a card out of a GY doesn't happen; not costs, and not a card's own effect from
   the GY or what is sent to it (Sinister Serpent, Sangan, Mystic Tomato: archive).
 Both: summon procedures that banish from the GY can't be done (Chaos Sorcerer, BLS - Envoy, Dark Necrofear: archive and site rb).
 Gravekeeper's Chief: "Your GY is unaffected by Necrovalley". */
const NV_ALSO = ['Question', 'Fiber Jar', 'Penguin Knight', 'Agido'];
const NV_TGT_RE = /\b(?:target|select)(?:s|ing)?\b[^.;:]{0,80}?\b(?:in|from) (?:your|either|any|their|your opponent's|the|each)?\s*(?:player's |players' )?(?:Graveyards?|GYs?)\b/i;
const nvTargetsGY = (c, eff) => !!eff.target && /gy/.test(String(eff.target)) && (NV_TGT_RE.test(D(c).ps || D(c).tx || '') || /\btgt\([^;]*\.gy\b/.test(String(eff.target)));
// "Each player ... from their GY": your own Chief doesn't open the opponent's GY (Gravekeeper's Chief ruling: The Shallow Grave)
const NV_EACH_RE = /\beach player (?:selects?|targets?)\b[^.;]*\b(?:GY|Graveyard)/i;
// a card whose own text puts it out of Necrovalley's reach (Rite of Spirit: "unaffected by Necrovalley"; Gravekeeper's Stele: "can't be
// negated by the effect of Necrovalley")
const nvImmune = c => !!c && /(?:unaffected by|(?:can't|cannot) be negated by(?: the effect of)?) "?Necrovalley/i.test(D(c).ps || D(c).tx || '');
const nvSafe = (g, q) => q != null && monsOf(g, q).some(x => faceUp(x) && nm(x) === "Gravekeeper's Chief" && !negd(g, x));
// Goat: a card that can target either GY may target the Chief owner's (ruling 3: the opponent can use Monster Reborn on the Chief owner's GY)
const nvChiefTarget = (g, a) => a.p != null && nvSafe(g, 1 - a.p) && g.p[1 - a.p].gy.length > 0 && /\b(?:either|any|your opponent's|their)\s*(?:player's )?(?:Graveyards?|GYs?)\b/i.test(D(a.c).ps || D(a.c).tx || '');
L.nvRules = (on = () => true) => ({
  forbid: (g, src, a) => on(g, src) && (((a.type === 'banish' && a.from === 'gy') && !(a.c && nvSafe(g, a.c.owner)) && !(!a.c && a.inCond && nvSafe(g, a.p)))
    // Goat: an effect that targets the GY can't even be activated (archive: "neither player may activate Book of Life"; Netrep: it "will
    // negate and prevent the activation of any effects that target the Graveyard"); read from the text and the script's target step
    || (E.format() === 'goat' && a.type === 'activate' && !!a.c && !!a.eff && !nvImmune(a.c) && nvTargetsGY(a.c, a.eff) && (NV_EACH_RE.test(D(a.c).ps || D(a.c).tx || '') ? !(nvSafe(g, 0) && nvSafe(g, 1)) : !nvSafe(g, a.p) && !nvChiefTarget(g, a)))
    // Gravekeeper's Chief: "Your GY is unaffected": the opponent can still banish from it (D.D. Crow, Disappear, Soul Release)
    || (a.type === 'activate' && GY_BANISH(a) && !nvSafe(g, a.p) && !nvChiefTarget(g, a))
    || (a.type === 'ss' && a.proc && !!a.c && L.banishesFromGY(a.c, 'proc') && !nvSafe(g, a.p))),
  gyNegate: (g, src, Lk) => on(g, src) && !nvImmune(Lk.c) && ((Lk.tGY || []).some(x => !nvSafe(g, x.owner)) || (E.format() !== 'goat' && NV_ALSO.includes(nm(Lk.c)))
    // Goat: Fiber Jar resolves only with a Chief on both sides, else its whole effect disappears (ruling; pool wave 1, P2d, goat-h04)
    || (E.format() === 'goat' && nm(Lk.c) === 'Fiber Jar' && !(nvSafe(g, 0) && nvSafe(g, 1)))
    || (E.format() === 'goat' && nm(Lk.c) === 'Agido' && !nvSafe(g, Lk.p))),
  // only a card that was already in the GY when the effect was activated, and not the card whose arrival set the effect off (Winged Sage
  // Falcos, Mystical Knight of Jackal: the monster they destroyed goes to the Deck, archive)
  gyHold: (g, src, c, to, o) => { const R = g.resolvingL; return E.format() === 'goat' && on(g, src) && !!R && R.c !== c && !nvImmune(R.c) && o.reason !== 'cost' && !nvSafe(g, c.owner)
    && !!R.gyAt && R.gyAt.has(c.u) && !(R.ev && (R.ev.c === c || (R.ev.cs && R.ev.cs.includes(c)))); },
});
// Imperial Iron Wall / Necrovalley: can cards be banished (from the GY)?
const noBanish = (g, from) => forbid(g, { type: 'banish', from });
const aCount = g => fieldMons(g).concat(stOnField(g)).reduce((s, x) => s + ctr(x, 'A'), 0);
function* removeA(g, p, n) { // remove n A-Counters from cards on the field (the player picks)
  for (let i = 0; i < n; i++) {
    const cs = allField(g).filter(x => ctr(x, 'A') > 0); if (!cs.length) return false;
    const [x] = yield* pick(g, p, `Remove an A-Counter from which card? (${i + 1} of ${n})`, cs, 1, 1, 'cost');
    addCtr(g, x, 'A', -1);
  }
  log(g, `${PN(g, p)} removed ${n} A-Counter${n > 1 ? 's' : ''}.`); return true;
}
// Can this monster be Normal Summoned at all (from the hand)?
const canNS = c => { const d = D(c); return isMon(c) && !isExtraD(d) && !['token', 'ritual'].includes(d.k) && !/Cannot be Normal Summoned/i.test(d.ps || d.tx || ''); };
const tribFor = c => lv(c) >= 7 ? 2 : lv(c) >= 5 ? 1 : 0;
/* Synchro materials for Synchro Monsters whose material line the engine can't read (they use noSynchro + this proc).
 A Gemini "Tuned Magician" treated as an Effect Monster counts as a Tuner here. */
const isTuner = (g, c) => E.lib.isTunerNow(g, c);
function synMats(g, p, level, tunerF, nonF, sx) {
  const mons = monsOf(g, p).filter(faceUp), out = [];
  for (let mask = 1; mask < (1 << mons.length) && out.length < 8; mask++) {
    const ms = mons.filter((_, i) => mask & (1 << i)); if (ms.length < 2) continue;
    const tun = ms.filter(x => isTuner(g, x)), non = ms.filter(x => !isTuner(g, x));
    if (tun.length !== 1 || !non.length || !tunerF(tun[0]) || !non.every(nonF)) continue;
    if (ms.reduce((s, x) => s + lv(x), 0) !== level) continue;
    if (sx && !E.lib.synOk(g, sx, ms, { line: false })) continue;
    out.push(ms);
  }
  return out;
}
function synProc(level, tunerF, nonF) {
  return { extra: true, how: 'synchro', label: 'Synchro Summon',
    cond: (g, c, p) => synMats(g, p, level, tunerF, nonF, c).length > 0,
    cost: function* (g, c, p, grp) {
      const cs = synMats(g, p, level, tunerF, nonF, c); let mats = cs[0];
      if (cs.length > 1) mats = cs[yield* choose(g, p, `Synchro Summon ${name(c)} with which monsters?`, cs.map(m => m.map(name).join(' + ')))];
      for (const m of mats) move(g, m, 'gy', { reason: 'synchro', by: p, group: grp });
      log(g, `${PN(g, p)} sent ${mats.map(m => D(m).n).join(' + ')} to the GY for a Synchro Summon.`);
    } };
}
// "until the end of the opponent's 3rd turn": the turn number it runs through
const thirdTurn = (g, p) => g.turnNo + (g.tp === p ? 5 : 4);

// Cards the engine scripts that banish (for Imperial Iron Wall) or banish from / target the GY (for Necrovalley).
const SC = n => E.lib.scByName(n);   // the format's script (Goat overrides)
const effIs = (a, n, i) => nm(a.c) === n && SC(n) && SC(n).effs && SC(n).effs[i] === a.eff;
const BANISHERS = ['Dark Armed Dragon', 'Allure of Darkness', 'Bottomless Trap Hole', 'Dimensional Prison', 'Blackwing - Vayu the Emblem of Honor',
  'Miracle Fusion', 'Gold Sarcophagus', 'Cyber Valley', 'Nobleman of Extermination', 'Macro Cosmos', 'D.D. Crow', 'Nobleman of Crossout', 'Book of Life'];
const GY_BANISH = a => !!a.c && !!a.eff && L.banishesFromGY(a.c, a.eff);   // read from the card's text (engine), not a list of names
/* Imperial Iron Wall: "Cards CANNOT activate if their cost / effect would remove a card(s) from play" (site ruling; combination sweep).
 Cards whose (non-mandatory) effect banishes as its own action; only the effects of theirs that banish. Kept out: mandatory ones (Caius
 still activates), Rekindling and the Appointer of the Red Lotus (their rulings), later "banish it when it leaves" riders. */
const BANFX = new Set(['Blackwing - Vayu the Emblem of Honor', 'Gold Sarcophagus', 'D.D. Crow', 'Soul Release', 'Disappear', 'D.D. Designator', 'Karma Cut', 'Chain Disappearance', 'Chaos Sorcerer', 'Black Luster Soldier - Envoy of the Beginning', 'Drill Warrior', 'Dimensional Alchemist', 'Sky Scourge Enrise', 'Phantom of Chaos', 'D.D. Warrior Lady', 'Kycoo the Ghost Destroyer', 'Gravedigger Ghoul', 'Big Burn', 'Inferno Tempest', 'Dark Mirror Force', 'Fiend Comedian', 'Different Dimension Capsule', 'Iron Chain Dragon', 'Junk Archer', 'Gladiator Beast Retiari', 'System Down', 'Cyber Valley', 'Card Ejector', 'D.D. Trap Hole', 'Dark Blade the Dragon Knight', 'Dark Core', 'Different Dimension Gate', 'Ancient Gear Factory', 'Power Pickaxe', 'Soul Demolition', 'Soul of Fire', 'Spell Chronicle', 'The Puppet Magic of Dark Ruler', 'Chaosrider Gustaph', 'Interdimensional Matter Transporter', 'Lightforce Sword', 'Arcana Call', 'Cybernetic Zone', 'Destiny HERO - Doom Lord', 'Evil HERO Infernal Gainer', 'Psychic Trigger', 'Night\'s End Sorcerer', 'Common Charity', 'Diskblade Rider', 'Factory of 100 Machines', 'VWXYZ-Dragon Catapult Cannon', 'Slip of Fortune', 'Bending Destiny', 'Trap of Darkness', 'Morphtronic Remoten', 'Forgotten Temple of the Deep', 'Dimensionhole', 'Elemental Absorber', 'Nobleman of Extermination']);
const banFx = a => !!a.eff && !a.eff.mand && !a.eff.rule && BANFX.has(nm(a.c))
  && /['"]ban['"]|banish(?:Temp)?\s*[(:]/i.test(['cost', 'target', 'res'].map(k => String(a.eff[k] || '')).join('\n').replace(/zone\s*[!=]==?\s*'ban'/g, ''));   // reading banished cards isn't banishing

E.addScripts({
  /* ----- Diva FLIP ----- */
  'Cyber Valley': { effs: [
    { type: 'trig', label: 'Banish it: draw 1 and end the Battle Phase',
      on: (g, ev, c) => ev.type === 'attack' && ev.t === c && ev.p !== c.ctrl,
      cond: (g, c, p) => !noBanish(g) && g.p[p].deck.length > 0,
      cost: function* (g, c, p) { move(g, c, 'ban', { reason: 'cost' }); log(g, `${PN(g, p)} banished Cyber Valley.`); },
      res: function* (g, c, p) { draw(g, p, 1); then(g); endBattle(g); } }, // "then": two moments (TIM1)
    { type: 'ign', label: 'Banish it and a monster: draw 2',
      cond: (g, c, p) => !noBanish(g) && monsOf(g, p).some(x => x !== c && faceUp(x)) && g.p[p].deck.length >= 2,
      target: function* (g, c, p, L) { const [x] = yield* pick(g, p, 'Banish which other face-up monster you control?', monsOf(g, p).filter(x => x !== c && faceUp(x)), 1, 1, 'cost'); L.t = [c, x]; },
      res: function* (g, c, p, L) { const [a, b] = L.t; if (!onField(a) || !b || !onField(b) || !faceUp(b) || noBanish(g)) return; move(g, b, 'ban', { reason: 'effect' }); move(g, a, 'ban', { reason: 'effect' }); log(g, `${PN(g, p)} banished Cyber Valley and ${D(b).n}.`); then(g); draw(g, p, 2); } },
    { type: 'ign', label: 'Banish it and a hand card: GY card to Deck top',
      cond: (g, c, p) => !noBanish(g) && g.p[p].gy.length > 0 && g.p[p].hand.length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Put which card from your GY on top of your Deck?', g.p[p].gy, 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (nvNeg(g, c)) return; if (!onField(c) || !g.p[p].hand.length || noBanish(g)) return;
        const [h] = yield* pick(g, p, 'Banish which card from your hand?', g.p[p].hand, 1, 1, 'cost');
        move(g, c, 'ban', { reason: 'effect' }); move(g, h, 'ban', { reason: 'effect' }); log(g, `${PN(g, p)} banished Cyber Valley and ${name(h)}.`); then(g);
        if (t && t.zone === 'gy') { move(g, t, 'deckTop', { reason: 'effect' }); log(g, `${D(t).n} was put on top of the Deck.`); } } }] },
  // ① is a mandatory Quick Effect (eff.mandQuick, 2026-11-28 audit: rulings 3 and E3, "can (and must) activate"); every face-up copy is
  // Tributed, and only the one chained directly to the monster effect negates it (ruling 8, E12). Under Skill Drain it still activates
  // and resolves (ruling 6: its cost takes it off the field); not under Mask of Restrict (ruling 4: the Tribute is a cost).
  // "Cannot be Special Summoned": the engine's summoning-condition check (forbid, 2026-11-27) applies its text everywhere (hand and Deck too).
  'Doomcaliber Knight': {
    cont: { loc: 'gy', forbid: (g, src, a) => a.type === 'ss' && a.c === src },
    effs: [{ type: 'quick', ds: true, mandQuick: true, label: 'Tribute: negate a monster effect', tags: { destroy: 1 },
      cond: (g, c, p, x) => x.top && x.top.c !== c && isMon(x.top.c) && x.top.eff.type !== 'act' && !x.top.negated && !g.chain.some(l => D(l.c).n === 'Doomcaliber Knight' && l.eff.mandQuick),
      cost: function* (g, c, p, L) { L.data.L = g.mqTop || g.chain[g.chain.length - 1]; move(g, c, 'gy', { reason: 'tribute', by: p }); log(g, `${PN(g, p)} Tributed Doomcaliber Knight.`); },
      res: function* (g, c, p, L) { const T = L.data.L; if (T.link !== L.link - 1) return; T.negBy = p; negate(g, T, false); if (onField(T.c) && isMon(T.c) && T.c.zone === 'm') destroy(g, [T.c], { by: p, src: c }); } }] },

  /* ----- Gemini ----- */
  'Gigaplant': { effs: [{ type: 'ign', gemini: true, opt: true, tags: { ss: 1 }, label: 'Summon an Insect or Plant',
    cond: (g, c, p) => freeM(g, p) >= 0 && [...g.p[p].hand, ...g.p[p].gy].filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && ['Insect', 'Plant'].includes(race(x))),
    res: function* (g, c, p) { const cs = [...g.p[p].hand, ...g.p[p].gy].filter(x => isMon(x) && ['Insect', 'Plant'].includes(race(x))); const [x] = yield* pick(g, p, 'Special Summon an Insect or Plant from your hand or GY', cs, 1, 1, 'good'); if (x) ss(g, p, x); } }] },
  'Dark Valkyria': {
    self: { atk: (g, c) => gem(c) ? 300 * ctr(c, 'spell') : 0 },
    effs: [
      { type: 'ign', gemini: true, label: 'Place a Spell Counter',
        cond: (g, c) => !c.flags.valkUsed,
        res: function* (g, c) { if (!onField(c) || !faceUp(c)) return; c.flags.valkUsed = true; addCtr(g, c, 'spell', 1); log(g, 'Dark Valkyria got a Spell Counter.'); } },
      { type: 'ign', gemini: true, tags: { destroy: 1 }, label: 'Remove a Spell Counter: destroy a monster',
        cond: (g, c, p) => E.lib.canSpellCost(g, c, 1, p) && fieldMons(g).length > 0,
        cost: function* (g, c, p) { yield* E.lib.spellCost(g, p, c, 1); },
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which monster?', fieldMons(g), 1, 1, 'bad'); },
        res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Blazewing Butterfly': { effs: [{ type: 'ign', gemini: true, tags: { ss: 1 }, label: 'Tribute: revive a Gemini',
    cond: (g, c, p) => g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isGemini(x) && nm(x) !== 'Blazewing Butterfly'),
    cost: function* (g, c, p) { move(g, c, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed Blazewing Butterfly.`); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Gemini from your GY?', g.p[p].gy.filter(x => isGemini(x) && nm(x) !== 'Blazewing Butterfly'), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (nvNeg(g, c)) return; if (t && t.zone === 'gy' && ss(g, p, t)) { t.flags.gemini = true; log(g, `${D(t).n} became an Effect Monster.`); } } }] },
  'Gemini Soldier': { effs: [
    // once per turn not destroyed by battle (applied when damage calculation dooms it; no chain)
    { type: 'trig', on: (g, ev, c) => { if (ev.type === 'afterCalc' && (ev.a === c || ev.t === c) && gem(c) && c.flags.battleDoomed && c.flags.gsSafe !== g.turnNo) { c.flags.battleDoomed = false; c.flags.gsSafe = g.turnNo; log(g, 'Gemini Soldier was not destroyed by battle.'); } return false; }, res: function* () {} },
    { type: 'trig', tags: { ss: 1 }, label: 'Summon a Gemini from the Deck',
      on: (g, ev, c) => ev.type === 'afterCalc' && (ev.a === c || ev.t === c) && gem(c),
      cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isGemini(x) && lv(x) <= 4 && nm(x) !== 'Gemini Soldier'),
      res: function* (g, c, p) { const cs = g.p[p].deck.filter(x => isGemini(x) && lv(x) <= 4 && nm(x) !== 'Gemini Soldier'); const [x] = yield* pick(g, p, 'Special Summon a Level 4 or lower Gemini from your Deck', cs, 1, 1, 'good'); if (x) ss(g, p, x); shuffleDeck(g, p); } }] },
  'Evocator Chevalier': { effs: [{ type: 'ign', gemini: true, tags: { destroy: 1 }, label: 'Send an Equip: destroy a card',
    cond: (g, c, p) => stOf(g, p).some(x => faceUp(x) && x.equipTo) && fieldOf(g, opp(p)).length > 0,
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Send which face-up Equip Card to the GY?', stOf(g, p).filter(x => faceUp(x) && x.equipTo), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} sent ${D(x).n} to the GY.`); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which card?', fieldOf(g, opp(p)), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  // A Gemini Summoned Tuned Magician is a Tuner for the engine's Synchro check (isTunerNow) and this batch's own Synchro procs.
  'Tuned Magician': { effs: [] },
  // "If this face-up card would be destroyed, you can destroy 1 face-up Plant monster you control instead" (replaceOther, 2026-11-28 audit:
  // card effects too, ruling 2: not when it was attacked face-down)
  'Nettles': { self: { replaceAsk: L.replaceOther((g, c) => monsOf(g, c.ctrl).filter(x => faceUp(x) && race(x) === 'Plant'), 'Destroy a face-up Plant monster instead of %s?', 'Destroy which Plant instead?', 'destroy',
    (g, c, o) => !(o.battle && g.battle && g.battle.flipped === c)) }, effs: [] },
  'Supervise': { effs: [
    { type: 'act', cond: g => fieldMons(g).some(x => faceUp(x) && isGemini(x)),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Equip Supervise to which Gemini monster?', fieldMons(g).filter(x => faceUp(x) && isGemini(x)), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || !equip(g, c, t)) return; if (!t.flags.gemini) { t.flags.gemini = true; t.flags.supervisedBy = c.u; log(g, `${name(t)} became an Effect Monster.`); } } },
    // when it leaves the field, the monster it made an Effect Monster turns back into a Normal Monster (no chain)
    { type: 'trig', loc: 'any', on: (g, ev, c) => { if (ev.type === 'move' && ev.c === c && ev.wasField) for (const m of fieldMons(g)) if (m.flags.supervisedBy === c.u) { m.flags.gemini = false; m.flags.supervisedBy = null; if (m.ctr) m.ctr.spell = 0; } return false; }, res: function* () {} },
    { type: 'trig', loc: 'gy', mand: true, tags: { ss: 1 }, label: 'Special Summon a Normal Monster',
      on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.to === 'gy' && ev.snap && ev.snap.faceUp,
      cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(normalInGY),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Normal Monster from your GY?', g.p[p].gy.filter(normalInGY), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (nvNeg(g, c)) return; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Reinforce Truth': { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && race(x) === 'Warrior' && lv(x) <= 2),
    after: (g, c, p) => { E.lib.lockBP(g, p); },   // the Battle Phase lock is the activation's: it holds when only its effect is negated (Trap Stun, Royal Decree)
    res: function* (g, c, p) { const cs = g.p[p].deck.filter(x => isMon(x) && race(x) === 'Warrior' && lv(x) <= 2); const [x] = yield* pick(g, p, 'Special Summon a Level 2 or lower Warrior from your Deck', cs, 1, 1, 'good'); if (x) ss(g, p, x); shuffleDeck(g, p); log(g, `${PN(g, p)} can't conduct the Battle Phase this turn.`); } }] },
  'Ultimate Offering': { effs: [{ type: 'act', res: function* (g) { touch(g); } },
    { type: 'quick', loc: 'st', label: 'Pay 500: extra Normal Summon/Set', sameChain: true,   // "you can chain this effect to itself" (site ruling 1; pass2 edison-12)
      cond: (g, c, p) => E.lib.canPay(g, p, 500) && !g.inDS && !g.chain.some(L => L.c === c && L.eff.type === 'act') &&
        ((g.tp === p && ['main1', 'main2'].includes(g.phase)) || (g.tp !== p && g.phase === 'battle')) &&
        g.p[p].hand.some(x => E.lib.canEffectSummon(g, p, x, { setOk: true })),
      cost: function* (g, c, p) { pay(g, p, 500); },
      // the Summon/Set is the engine's own (Tribute counts, locks, a summon negation window; pool wave 1, P1c)
      res: function* (g, c, p) { const cs = g.p[p].hand.filter(x => E.lib.canEffectSummon(g, p, x, { setOk: true })); if (!cs.length) return; const [x] = yield* pick(g, p, 'Normal Summon or Set which monster?', cs, 1, 1, 'good'); if (x) yield* E.lib.effectNS(g, p, x, { setOk: true }); } }] },
  // Every banish checks this forbid in move() (2026-11-28 audit: Caius, Allure of Darkness and Nobleman of Crossout with it chained);
  // activations of the known banishing cards are blocked while it applies (site ruling; list above).
  'Imperial Iron Wall': { effs: [{ type: 'act', res: function* (g) { touch(g); } }],
    cont: { forbid: (g, src, a) => a.type === 'banish' || (a.type === 'activate' && !!a.c && (BANISHERS.includes(nm(a.c)) || effIs(a, 'Black Rose Dragon', 1) || banFx(a))) } },
  'Scrap-Iron Scarecrow': { effs: [{ type: 'act', cond: (g, c, p) => (g.aw && g.aw.a.ctrl !== p) && !!g.aw && E.lib.canTarget(g, g.aw.a, { c, p }),
    target: function* (g, c, p, L) { L.t = [g.aw.a]; },
    res: function* (g, c, p, L) { negateAttack(g); if (onField(c) && E.lib.canSetBy(g, p, c)) { L.keep = true; c.pos = 'set'; c.turnIn = g.turnNo; log(g, 'Scrap-Iron Scarecrow was Set again.'); } } }] },   // under Dark Simorgh it goes to the GY
  'Black Brutdrago': { noSynchro: true, proc: synProc(8, () => true, isGemini),
    effs: [
      { type: 'ign', opt: true, tags: { destroy: 1 }, label: 'Discard a Gemini: destroy a Spell/Trap',
        cond: (g, c, p) => g.p[p].hand.some(isGemini) && stOf(g, opp(p)).length > 0,
        cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Send which Gemini from your hand to the GY?', g.p[p].hand.filter(isGemini), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOf(g, opp(p)), 1, 1, 'bad'); },
        res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } },
      { type: 'trig', loc: 'gy', when: true, tags: { ss: 1 }, label: 'Revive a Gemini',
        on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.destroyed && ev.wasField && ev.to === 'gy',
        cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(isGemini),
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Gemini from your GY?', g.p[p].gy.filter(isGemini), 1, 1, 'good'); },
        res: function* (g, c, p, L) { const t = L.t[0]; if (nvNeg(g, c)) return; if (t && t.zone === 'gy' && ss(g, p, t)) t.flags.gemini = true; } }] },

  /* ----- Gravekeeper ----- */
  "Gravekeeper's Assailant": { effs: [{ type: 'trig', when: true, label: 'Change a monster’s position',
    on: (g, ev, c) => ev.type === 'attack' && ev.a === c && nvUp(g),
    cond: (g, c, p) => oppFaceUp(g, p).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Change the battle position of which monster?', oppFaceUp(g, p), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t)) return; t.pos = t.pos === 'atk' ? 'def' : 'atk'; log(g, `${name(t)} changed to ${t.pos === 'atk' ? 'Attack' : 'Defense'} Position.`); } }] },
  "Gravekeeper's Commandant": { effs: [{ type: 'ign', loc: 'hand', label: 'Discard: add Necrovalley',
    cond: (g, c, p) => g.p[p].deck.some(x => nm(x) === 'Necrovalley'),
    discardCost: true, cost: function* (g, c, p) { move(g, c, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded Gravekeeper's Commandant.`); },
    res: function* (g, c, p) { yield* search(g, p, x => nm(x) === 'Necrovalley', 'Add Necrovalley'); } }] },
  "Gravekeeper's Stele": { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].gy.filter(x => isMon(x) && isGK(x)).length >= 2,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, "Add which 2 Gravekeeper's monsters to your hand?", g.p[p].gy.filter(x => isMon(x) && isGK(x)), 2, 2, 'good'); },
    res: function* (g, c, p, L) { const ts = L.t.filter(x => x.zone === 'gy'); for (const t of ts) move(g, t, 'hand', { reason: 'effect' }); if (ts.length) log(g, `${PN(g, p)} added ${ts.map(x => D(x).n).join(', ')} to the hand.`); } }] },
  // Necrovalley: nvRules above (the engine negates targeting links at resolution and stops the banishes in move()).
  'Necrovalley': { effs: [{ type: 'act', res: function* (g) { touch(g); } }],
    cont: { atk: (g, src, c) => isGK(c) ? 500 : 0, def: (g, src, c) => isGK(c) ? 500 : 0,
      ...L.nvRules() } },
  'Royal Tribute': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].fz && faceUp(g.p[p].fz) && nm(g.p[p].fz) === 'Necrovalley',
    discards: 'both', res: function* (g, c, p) { for (const q of [p, opp(p)]) { const ms = g.p[q].hand.filter(isMon); for (const x of ms) move(g, x, 'gy', { reason: 'discard' }); log(g, ms.length ? `${PN(g, q)} discarded ${ms.map(x => D(x).n).join(', ')}.` : `${PN(g, q)} had no monsters in hand.`); } } }] },
  'Rite of Spirit': { effs: [{ type: 'act', tags: { ss: 1 }, cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && isGK(x)),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, "Special Summon which Gravekeeper's monster?", g.p[p].gy.filter(x => isMon(x) && isGK(x)), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  // PARTIAL: the card data lists it as a Main Deck monster; it is summoned here by its own Synchro rule from the Extra Deck
  // and can't be Normal Summoned. If returned to the hand it goes to the hand, not the Extra Deck.
  'Gaia Knight, the Force of Earth': { effs: [] },   // a plain Synchro: the engine's Synchro Summon (one menu entry; a Gemini Tuned Magician counts)

  /* ----- Hopeless Dragon ----- */
  // PARTIAL: "after resolving a Spell Card" is read as a Normal/Quick-Play Spell going to the GY after it resolves
  // (activated Continuous Spells don't trigger it).
  'Dark Horus': { effs: [{ type: 'trig', when: true, opt: true, tags: { ss: 1 }, label: 'Revive a Level 4 DARK',
    on: (g, ev, c) => ev.type === 'move' && ev.reason === 'rule' && ev.from === 'st' && ev.to === 'gy' && isSpell(ev.c) && ['main1', 'main2'].includes(ev.phase) && g.tp !== c.ctrl,
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && lv(x) === 4 && E.lib.isAttr(x, 'DARK')),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Level 4 DARK from your GY?', g.p[p].gy.filter(x => isMon(x) && lv(x) === 4 && E.lib.isAttr(x, 'DARK')), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (!onField(c) || !faceUp(c) || nvNeg(g, c)) return; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Electric Virus': { effs: [{ type: 'ign', loc: 'hand', label: 'Discard: take a Machine or Dragon',
    cond: (g, c, p) => freeM(g, p) >= 0 && oppFaceUp(g, p).some(x => ['Machine', 'Dragon'].includes(race(x))),
    discardCost: true, cost: function* (g, c, p) { move(g, c, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} discarded Electric Virus.`); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Take control of which Machine or Dragon?', oppFaceUp(g, p).filter(x => ['Machine', 'Dragon'].includes(race(x))), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t && faceUp(t) && t.ctrl !== p && ['Machine', 'Dragon'].includes(race(t))) takeControl(g, p, t, true); } }] },
  'Eradicator Epidemic Virus': { effs: [
    { type: 'act', tags: { destroy: 1 },
      tribPool: true, cond: (g, c, p) => E.lib.tribPool(g, p, { known: true }).some(x => E.lib.isAttr(x, 'DARK') && atk(g, x) >= 2500),
      cost: function* (g, c, p, L) { const [x] = yield* pick(g, p, 'Tribute a DARK monster with 2500 or more ATK', E.lib.tribPool(g, p, { known: true }).filter(x => E.lib.isAttr(x, 'DARK') && atk(g, x) >= 2500), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed ${D(x).n}.`);
        L.data.kind = (yield* choose(g, p, 'Declare a card type', ['Spell Cards', 'Trap Cards'])) ? 'trap' : 'spell'; log(g, `${PN(g, p)} declared ${L.data.kind === 'spell' ? 'Spell' : 'Trap'} Cards.`); },
      res: function* (g, c, p, L) { const o = opp(p), kind = L.data.kind, is = x => D(x).k === kind;
        yield* E.lib.lookAtHand(g, p, o);   /* the whole hand on screen (LOOK1) */
        const hs = g.p[o].hand.filter(is); for (const x of hs) move(g, x, 'gy', { reason: 'effect', destroyed: true, by: p });
        const fs = destroy(g, stOf(g, o).filter(is), { by: p, quietLog: true });
        if (hs.length + fs.length) log(g, `${[...hs, ...fs].map(x => D(x).n).join(', ')} ${hs.length + fs.length > 1 ? 'were' : 'was'} destroyed.`);
        g.eev = g.eev || {}; g.eev[c.u] = { o, kind, until: thirdTurn(g, p), hits: [] }; } },
    // lingering: cards of the declared type they draw are destroyed (works while this card is in the GY)
    { type: 'trig', loc: 'any', mand: true,
      on: (g, ev, c) => { const r = g.eev && g.eev[c.u]; if (!r || ev.type !== 'move' || ev.reason !== 'draw' || ev.c.owner !== r.o || g.turnNo > r.until) return false; log(g, `${PN(g, r.o)} drew ${D(ev.c).n}.`); if (D(ev.c).k !== r.kind) return false; r.hits.push(ev.c); return true; },
      res: function* (g, c, p) { const r = g.eev && g.eev[c.u]; if (!r) return; const hs = r.hits.filter(x => x.zone === 'hand'); r.hits = []; for (const x of hs) move(g, x, 'gy', { reason: 'effect', destroyed: true, by: p }); if (hs.length) log(g, `${hs.map(x => D(x).n).join(', ')} ${hs.length > 1 ? 'were' : 'was'} destroyed by Eradicator Epidemic Virus.`); } }] },

  /* ----- Kuraz ----- */
  'Kuraz the Light Monarch': {
    self: { cantAttack: (g, c) => c.turnIn === g.turnNo && NSS.includes(c.summonType) },
    effs: [{ type: 'trig', when: true, tags: { destroy: 1 }, label: 'Destroy up to 2 cards',
      on: (g, ev, c) => evSummoned(ev, c, NSS), cond: g => allField(g).length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy up to 2 cards', allField(g), 1, 2, 'bad'); },
      res: function* (g, c, p, L) { const ts = live(L), was = new Map(ts.map(x => [x, x.ctrl])); const ds = destroy(g, ts, { by: p });
        for (const q of [p, opp(p)]) { const n = ds.filter(x => was.get(x) === q).length; if (n && g.p[q].deck.length >= n && (yield* yn(g, q, `Draw ${n} card${n > 1 ? 's' : ''} (Kuraz)?`))) draw(g, q, n); } } }] },
  // A summon by this card's own effect is marked byGarden.
  'Black Garden': { effs: [{ type: 'act', res: function* (g) { touch(g); } },
    { type: 'trig', loc: 'fz', mand: true,
      on: (g, ev, c) => ev.type === 'summon' && !ev.byGarden && !g.gardenSS && ev.how !== 'flip' && faceUp(c),   // ruling 13: a Gemini Summon counts
      // both players' monsters of one summon (Shallow Grave: ev.all) give each summoning player's opponent a Rose Token (archive, ruling 23);
      // Garden's controller summons it (a Scapegoat lock stops it: ruling 11), owned by the player who summoned (ruling 24) (pass2 edison-13)
      res: function* (g, c, p, L) { const cs = (L.ev.all || L.ev.cs).filter(onField); for (const m of cs) if (faceUp(m)) { const A = atk(g, m); addMod(g, m, { set: Math.floor(A / 2), which: 'atk' }); log(g, `${name(m)}'s ATK was halved.`); }
        const ts = [];
        for (const sp of [...new Set(cs.map(m => m.ctrl))]) { const to = opp(sp); const t = token(g, p, { n: 'Rose Token', a: 'DARK', r: 'Plant', lv: 2, atk: 800, def: 800 }, 'atk', { field: to, owner: sp }); if (t) { ts.push(t); log(g, `${PN(g, p)} Special Summoned a Rose Token to ${PN(g, to)}'s field.`); } }
        if (ts.length) emit(g, { type: 'summon', cs: ts, how: 'special', p, byEffect: true, byGarden: true }); } },
    { type: 'ign', loc: 'fz', tags: { ss: 1, destroy: 1 }, label: 'Destroy Plants: revive a monster',
      // not while Garden can't be destroyed (ruling 15: Field Barrier)
      cond: (g, c, p) => { if (has(g, c, 'noEffectDestroy')) return false; const s = fieldMons(g).filter(x => faceUp(x) && race(x) === 'Plant').reduce((a, x) => a + atk(g, x), 0); return g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && baseAtk(x) === s); },
      target: function* (g, c, p, L) { const s = fieldMons(g).filter(x => faceUp(x) && race(x) === 'Plant').reduce((a, x) => a + atk(g, x), 0); yield* tgt(g, p, L, 'Special Summon which monster from your GY?', g.p[p].gy.filter(x => isMon(x) && baseAtk(x) === s), 1, 1, 'good'); },
      // the Plants' ATK as they are destroyed must still equal the target's (ruling 7: changed in the chain, nothing is summoned, but Garden
      // and the Plants are still destroyed)
      res: function* (g, c, p, L) { const t = L.t[0]; const pl = fieldMons(g).filter(x => faceUp(x) && race(x) === 'Plant'); const sum = pl.reduce((a, x) => a + atk(g, x), 0); const ds = destroy(g, [c, ...pl], { by: p }); /* face-up Plants only */ then(g); if (ds.length === pl.length + 1 && t && t.zone === 'gy' && baseAtk(t) === sum && !nvNeg(g, c)) { g.gardenSS = true; try { ss(g, p, t); } finally { g.gardenSS = false; } } } }] },
  // ENGINE: Field Zone Ignition effects are not offered by activatable() (see Black Garden), so this effect doesn't run yet.
  'Mausoleum of the Emperor': { effs: [{ type: 'act', res: function* (g) { touch(g); } },
    { type: 'ign', loc: 'fz', anyPlayer: true, label: 'Pay LP: summon without Tributes',
      cond: (g, c, p) => g.tp === p && g.ns[p] < 1 && g.p[p].hand.some(x => canNS(x) && tribFor(x) > 0 && E.lib.canPay(g, p, 1000 * tribFor(x)) && freeM(g, p) >= 0 && !forbid(g, { type: 'ns', c: x, p })),
      cost: function* (g, c, p, L) { const opts = [1, 2].filter(n => g.p[p].hand.some(x => canNS(x) && tribFor(x) === n) && E.lib.canPay(g, p, 1000 * n)); const n = opts.length > 1 ? opts[yield* choose(g, p, 'Pay how much LP?', opts.map(n => `${n * 1000} LP (${n} Tribute${n > 1 ? 's' : ''})`))] : opts[0]; pay(g, p, 1000 * n); L.data.n = n; },
      res: function* (g, c, p, L) { if (g.ns[p] >= 1) return; const o = { noTrib: true, setOk: true, consume: true }; const cs = g.p[p].hand.filter(x => canNS(x) && tribFor(x) === L.data.n && E.lib.canEffectSummon(g, p, x, o)); if (!cs.length) return; const [x] = yield* pick(g, p, 'Normal Summon or Set which monster without Tributing?', cs, 1, 1, 'good'); if (x) yield* E.lib.effectNS(g, p, x, o); } }] },

  /* ----- Machina Gadget ----- */
  'Green Gadget': { effs: [{ type: 'trig', when: true, label: 'Add Red Gadget', on: (g, ev, c) => evSummoned(ev, c, NSS), cond: (g, c, p) => g.p[p].deck.some(x => nm(x) === 'Red Gadget'),
    res: function* (g, c, p) { yield* search(g, p, x => nm(x) === 'Red Gadget', 'Add Red Gadget'); } }] },
  'Red Gadget': { effs: [{ type: 'trig', when: true, label: 'Add Yellow Gadget', on: (g, ev, c) => evSummoned(ev, c, NSS), cond: (g, c, p) => g.p[p].deck.some(x => nm(x) === 'Yellow Gadget'),
    res: function* (g, c, p) { yield* search(g, p, x => nm(x) === 'Yellow Gadget', 'Add Yellow Gadget'); } }] },
  'Yellow Gadget': { effs: [{ type: 'trig', when: true, label: 'Add Green Gadget', on: (g, ev, c) => evSummoned(ev, c, NSS), cond: (g, c, p) => g.p[p].deck.some(x => nm(x) === 'Green Gadget'),
    res: function* (g, c, p) { yield* search(g, p, x => nm(x) === 'Green Gadget', 'Add Green Gadget'); } }] },
  'Solidarity': { effs: [{ type: 'act', res: function* (g) { touch(g); } }],
    cont: { atk: (g, src, c) => { if (c.ctrl !== src.ctrl) return 0; const ts = new Set(g.p[src.ctrl].gy.filter(isMon).map(x => D(x).r)); return ts.size === 1 && ts.has(race(c)) ? 800 : 0; } } },
  // PARTIAL: wrong-Type monsters are sent to the GY by a mandatory trigger (a chain link) after summons, not as a pure rule,
  // and Flip Summons of the wrong Type aren't blocked.
  'Rivalry of Warlords': E.lib.oneKindCard('Rivalry of Warlords', 'Type', c => race(c)),

  /* ----- Machina Roid ----- */
  'Expressroid': { effs: [{ type: 'trig', when: true, label: 'Add 2 "roid" monsters',
    on: (g, ev, c) => evSummoned(ev, c), cond: (g, c, p) => g.p[p].gy.filter(x => isMon(x) && isRoid(x) && nm(x) !== 'Expressroid').length >= 2,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Add which 2 "roid" monsters to your hand?', g.p[p].gy.filter(x => isMon(x) && isRoid(x) && nm(x) !== 'Expressroid'), 2, 2, 'good'); },
    res: function* (g, c, p, L) { if (nvNeg(g, c)) return; const ts = L.t.filter(x => x.zone === 'gy'); for (const t of ts) move(g, t, 'hand', { reason: 'effect' }); if (ts.length) log(g, `${PN(g, p)} added ${ts.map(x => D(x).n).join(', ')} to the hand.`); } }] },
  // On the engine's battleConfirm event, after a face-down monster is flipped (2026-11-28 audit, E4b: ruling 2, its Flip effect still activates).
  'Drillroid': { effs: [{ type: 'trig', mand: true, tags: { destroy: 1 },
    on: (g, ev, c) => ev.type === 'battleConfirm' && ev.a === c && ev.t && ev.t.pos !== 'atk',
    res: function* (g, c, p, L) { const t = L.ev.t; if (t && onField(t) && t.pos !== 'atk') destroy(g, [t], { by: p, src: c }); } }] },
  'Armoroid': { effs: [{ type: 'trig', mand: true,
    on: (g, ev, c) => evSummoned(ev, c, ['tribute']) && (ev.tribs || []).some(t => { const n = E.lib.was(t).name; return /roid/i.test(n) && !/android/i.test(n); }),
    res: function* (g, c, p) { if (noBanish(g)) return; const sts = stOnField(g); for (const x of sts) move(g, x, 'ban', { reason: 'effect', by: p }); if (sts.length) log(g, `${sts.map(x => D(x).n).join(', ')} ${sts.length > 1 ? 'were' : 'was'} banished.`); } }] },
  'Nobleman of Extermination': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c) => !noBanish(g) && stOnField(g).some(x => x !== c && x.pos === 'set'),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which face-down Spell/Trap?', stOnField(g).filter(x => x !== c && x.pos === 'set'), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || t.pos !== 'set') return; const trap = isTrap(t), n = D(t).n, ban = !noBanish(g);
      if (!destroy(g, [t], { by: p, banish: ban }).length || !trap || !ban) return; then(g);
      for (const P of g.p) { const xs = P.deck.filter(x => D(x).n === n); for (const x of xs) move(g, x, 'ban', { reason: 'effect' }); }
      log(g, `Each player banished every ${n} from the Deck.`); } }] },

  /* ----- Quickdraw Volcanic ----- */
  'Volcanic Rocket': { effs: [{ type: 'trig', when: true, label: 'Add a Blaze Accelerator card',
    on: (g, ev, c) => evSummoned(ev, c), cond: (g, c, p) => L.deckGy(g, p).some(x => /Blaze Accelerator/.test(nm(x))),
    res: function* (g, c, p) { const fromDeckOk = !forbid(g, { type: 'search', p }); const cs = [...(fromDeckOk ? g.p[p].deck : []), ...g.p[p].gy].filter(x => /Blaze Accelerator/.test(nm(x))); const [x] = yield* pick(g, p, 'Add a "Blaze Accelerator" card from your Deck or GY', cs, 1, 1, 'good');
      if (x) { const fromDeck = x.zone === 'deck'; move(g, x, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${D(x).n} to the hand.`); if (fromDeck) shuffleDeck(g, p); } } }] },
  'Volcanic Shell': { effs: [{ type: 'ign', loc: 'gy', opt: true, label: 'Pay 500: add Volcanic Shell',
    cond: (g, c, p) => E.lib.canPay(g, p, 500) && g.p[p].deck.some(x => nm(x) === 'Volcanic Shell'),
    cost: function* (g, c, p) { pay(g, p, 500); },
    res: function* (g, c, p) { if (c.zone !== 'gy') return; yield* search(g, p, x => nm(x) === 'Volcanic Shell', 'Add Volcanic Shell'); } }] },
  'Blaze Accelerator': { effs: [{ type: 'act', res: function* (g) { touch(g); } },
    { type: 'ign', loc: 'st', tags: { destroy: 1 }, label: 'Send a Pyro: destroy a monster',
      // "You can't attack during the turn you activate this effect": not after an attack this turn (EDOPro's cost; pass2 edison-13)
      cond: (g, c, p) => monsOf(g, opp(p)).length > 0 && g.p[p].hand.some(x => isMon(x) && race(x) === 'Pyro' && baseAtk(x) <= 500) && !g.chain.some(L => L.c === c) && !(g.atkTurn && g.atkTurn[p] === g.turnNo),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which monster?', monsOf(g, opp(p)), 1, 1, 'bad'); addRule(g, (g2, a) => a.type === 'attack' && a.c.ctrl === p, { end: g.turnNo }); },
      res: function* (g, c, p, L) { const cs = g.p[p].hand.filter(x => isMon(x) && race(x) === 'Pyro' && baseAtk(x) <= 500); if (!cs.length) return; const [x] = yield* pick(g, p, 'Send which Pyro with 500 or less ATK to the GY?', cs, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'effect' }); log(g, `${PN(g, p)} sent ${D(x).n} to the GY.`); destroy(g, live(L), { by: p, src: c }); } }] },
  'Destiny HERO - Plasma': {
    proc: { label: 'Special Summon (Tribute 3 monsters)', cond: (g, c, p) => tributeCands(g, p).length >= 3,
      cost: function* (g, c, p, grp) { const ts = yield* pick(g, p, 'Tribute 3 monsters', tributeCands(g, p), 3, 3, 'cost'); for (const t of ts) move(g, t, 'gy', { reason: 'tribute', by: p, group: grp }); log(g, `${PN(g, p)} Tributed ${ts.map(x => D(x).n).join(', ')}.`); } },
    self: { atk: (g, c) => { const e = stOf(g, c.ctrl).find(x => x.equipTo === c.u && isMon(x)); return e ? Math.floor(baseAtk(e) / 2) : 0; } },
    cont: { negates: (g, src, c) => c.zone === 'm' && c.ctrl !== src.ctrl && faceUp(c) },
    effs: [{ type: 'ign', opt: true, label: 'Equip an opponent’s monster',
      cond: (g, c, p) => monsOf(g, opp(p)).length > 0 && freeST(g, p) >= 0 && !stOf(g, p).some(x => x.equipTo === c.u && isMon(x)),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Equip which monster to Plasma?', monsOf(g, opp(p)), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !onField(c) || !faceUp(c) || freeST(g, p) < 0 || stOf(g, p).some(x => x.equipTo === c.u && isMon(x))) return;
        move(g, t, 'st', { ctrl: p, pos: 'up', reason: 'equip', by: p }); t.equipTo = c.u; log(g, `${D(t).n} was equipped to Destiny HERO - Plasma.`); } }] },
  'Legendary Jujitsu Master': { effs: [
    { type: 'trig', loc: 'any', on: (g, ev, c) => { if (ev.type === 'afterCalc' && ev.t === c && ev.tWasDef) { g.jujitsu = g.jujitsu || {}; g.jujitsu[c.u] = { turn: g.turnNo, a: ev.a }; } return false; }, res: function* () {} },
    { type: 'trig', loc: 'any', mand: true,
      on: (g, ev, c) => ev.type === 'dsEnd' && ev.t === c && g.jujitsu && g.jujitsu[c.u] && g.jujitsu[c.u].a === ev.a && g.jujitsu[c.u].turn === g.turnNo,
      res: function* (g, c, p, L) { g.jujitsu[c.u] = null; const a = L.ev.a; if (a && onField(a) && a.zone === 'm') { move(g, a, 'deckTop', { reason: 'effect', by: p }); log(g, `${D(a).n} was put on top of the Deck.`); } } }] },

  /* ----- TeleDAD ----- */
  'Elemental HERO Bubbleman': {
    proc: { label: 'Special Summon (only card in hand)', cond: (g, c, p) => g.p[p].hand.length === 1 && g.p[p].hand[0] === c },
    effs: [{ type: 'trig', when: true, label: 'Draw 2',
      on: (g, ev, c) => evSummoned(ev, c), cond: (g, c, p) => fieldOf(g, p).every(x => x === c) && !g.p[p].hand.length && g.p[p].deck.length >= 2,
      res: function* (g, c, p) { if (fieldOf(g, p).some(x => x !== c) || g.p[p].hand.length) return; draw(g, p, 2); } }] },
  'Krebons': { effs: [{ type: 'trig', label: 'Pay 800: negate the attack',
    on: (g, ev, c) => ev.type === 'attack' && ev.t === c, cond: (g, c, p) => E.lib.canPay(g, p, 800),
    cost: function* (g, c, p) { pay(g, p, 800); },
    res: function* (g) { negateAttack(g); } }] },
  'Emergency Teleport': { effs: [
    { type: 'act', tags: { ss: 1 }, cond: (g, c, p) => freeM(g, p) >= 0 && [...g.p[p].hand, ...g.p[p].deck].filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && race(x) === 'Psychic' && lv(x) <= 3),
      res: function* (g, c, p) { const cs = [...g.p[p].hand, ...g.p[p].deck].filter(x => isMon(x) && race(x) === 'Psychic' && lv(x) <= 3); const [x] = yield* pick(g, p, 'Special Summon a Level 3 or lower Psychic from your hand or Deck', cs, 1, 1, 'good');
        if (x) { const fromDeck = x.zone === 'deck'; if (ss(g, p, x)) { x.flags.etBy = c.u; x.flags.etTurn = g.turnNo; } if (fromDeck) shuffleDeck(g, p); } } },
    { type: 'trig', loc: 'any', mand: true, noChain: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.etBy === c.u),   // ruling 1: no chain
      // only that turn's End Phase: if the banish can't happen then (Imperial Iron Wall), it never does later (edison-12)
      res: function* (g, c) { const all = fieldMons(g).filter(x => x.flags.etBy === c.u), xs = all.filter(x => x.flags.etTurn === g.turnNo); for (const x of all) delete x.flags.etBy; if (noBanish(g)) return; for (const x of xs) move(g, x, 'ban', { reason: 'effect' }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished (Emergency Teleport).`); } }] },
  'Telekinetic Power Well': { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && race(x) === 'Psychic' && lv(x) <= 2),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Level 2 or lower Psychics?', g.p[p].gy.filter(x => isMon(x) && race(x) === 'Psychic' && lv(x) <= 2), 1, nFreeM(g, p), 'good'); },
    burn: true, res: function* (g, c, p, L) { if (nvNeg(g, c)) return; let s = 0; for (const t of L.t) if (t.zone === 'gy' && ss(g, p, t)) s += lv(t); if (s) damage(g, p, s * 300, { src: c, srcP: p }); } }] },
  // The name is any card name in the pool (E.lib.declareName, 2026-11-28 audit); Fusion/Synchro Material blocked through the engine's 'material' forbid (E4e).
  'Prohibition': { effs: [{ type: 'act',
    target: function* (g, c, p, L) { const n = yield* E.lib.declareName(g, p, 'Declare a card name'); if (!n) return; L.data.n = n; log(g, `${PN(g, p)} declared ${L.data.n}.`); },
    // site rulings: copies already on the field when it resolves aren't affected (1); Special Summons from the Deck, GY or banished are
    // fine, only the hand and Extra Deck are blocked (4); no Flip Summon (11) (E4)
    res: function* (g, c, p, L) { if (onField(c) && L.data.n) { c.flags.prohibit = L.data.n; for (const x of allField(g)) if (D(x).n === L.data.n) x.flags.prohibitOk = c.u; touch(g); } } }],
    cont: { forbid: (g, src, a) => { const n = src.flags.prohibit; if (!n || !a.c || (D(a.c).n !== n && E.lib.nameOff(a.c) !== n)) return false; if (a.c.flags && a.c.flags.prohibitOk === src.u && onField(a.c)) return false;
        if (a.type === 'activate' && a.c.zone === 'st') return false; if (a.type === 'ss') return !!a.proc || ['hand', 'extra'].includes(a.c.zone);   /* its own summon procedure from anywhere (Red-Eyes Black Metal Dragon's from the Deck) */ return ['activate', 'ns', 'set', 'setST', 'attack', 'pos', 'flip', 'material'].includes(a.type); },   // 'material': no Fusion/Synchro Material (site list, ruling 10)
      negates: (g, src, c) => !!src.flags.prohibit && (D(c).n === src.flags.prohibit || E.lib.nameOff(c) === src.flags.prohibit) && c.zone === 'm' && c.flags.prohibitOk !== src.u } },

  /* ----- Alien ----- */
  'Alien Ammonite': { effs: [
    { type: 'trig', when: true, tags: { ss: 1 }, label: 'Revive a Level 4 or lower Alien',
      on: (g, ev, c) => evSummoned(ev, c, ['normal']), cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && isAlien(x) && lv(x) <= 4),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Alien from your GY?', g.p[p].gy.filter(x => isMon(x) && isAlien(x) && lv(x) <= 4), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (nvNeg(g, c)) return; if (t && t.zone === 'gy' && ss(g, p, t)) t.flags.ammoBy = c.u; } },
    // the End Phase destroy doesn't start a chain (site ruling 2, archive): engine noChain
    { type: 'trig', loc: 'any', mand: true, noChain: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && fieldMons(g).some(x => x.flags.ammoBy === c.u),
      res: function* (g, c, p) { destroy(g, fieldMons(g).filter(x => x.flags.ammoBy === c.u), { by: p }); } }] },
  'Alien Telepath': {
    cont: { atk: (g, src, c) => aBattle(g, c), def: (g, src, c) => aBattle(g, c) },
    effs: [{ type: 'ign', opt: true, tags: { destroy: 1 }, label: 'Remove an A-Counter: destroy a Spell/Trap',
      cond: (g, c, p) => monsOf(g, opp(p)).some(x => ctr(x, 'A') > 0) && stOnField(g).length > 0,
      cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Remove an A-Counter from which monster?', monsOf(g, opp(p)).filter(x => ctr(x, 'A') > 0), 1, 1, 'bad'); addCtr(g, x, 'A', -1); log(g, `${PN(g, p)} removed an A-Counter from ${name(x)}.`); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOnField(g), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Alien Warrior': {
    cont: { atk: (g, src, c) => aBattle(g, c), def: (g, src, c) => aBattle(g, c) },
    effs: [{ type: 'trig', loc: 'gy', mand: true,
      on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.to === 'gy' && !!ev.killer,
      res: function* (g, c, p, L) { const k = L.ev.killer; if (k && onField(k) && k.zone === 'm') { addCtr(g, k, 'A', 2); log(g, `${name(k)} got 2 A-Counters.`); } } }] },
  'Code A Ancient Ruins': { effs: [{ type: 'act', res: function* (g) { touch(g); } },
    { type: 'trig', loc: 'st', mand: true, noChain: true, onceGroup: true,   // ruling 2: "does not start a chain"; "monster(s)": one counter per destruction (pass2 edison-14)
      on: (g, ev, c) => faceUp(c) && ev.type === 'move' && ev.destroyed && ev.wasField && ev.snap && ev.snap.faceUp && ev.snap.mon && /Alien/.test(ev.snap.name),
      res: function* (g, c) { if (!onField(c)) return; addCtr(g, c, 'A', 1); log(g, 'Code A Ancient Ruins got an A-Counter.'); } },
    { type: 'ign', loc: 'st', opt: true, tags: { ss: 1 }, label: 'Remove 2 A-Counters: revive an Alien',
      cond: (g, c, p) => aCount(g) >= 2 && freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && isAlien(x)),
      cost: function* (g, c, p) { yield* removeA(g, p, 2); },
      res: function* (g, c, p) { const cs = g.p[p].gy.filter(x => isMon(x) && isAlien(x)); const [x] = yield* pick(g, p, 'Special Summon which Alien from your GY?', cs, 1, 1, 'good'); if (x) ss(g, p, x); } }] },
  'Fiendish Chain': { effs: [
    { type: 'act', cond: g => fieldMons(g).some(x => faceUp(x) && isEffectMon(x)),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Chain which Effect Monster?', fieldMons(g).filter(x => faceUp(x) && isEffectMon(x)), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || !onField(c)) return; c.flags.chainT = t.u; touch(g); t.flags.chainedBy = c.u; log(g, `${name(t)}'s effects are negated and it can't attack.`); } },
    // when this card leaves the field, the negation ends (no chain)
    { type: 'trig', loc: 'any', on: (g, ev, c) => { if (ev.type === 'move' && ev.c === c && ev.wasField) for (const m of fieldMons(g)) if (m.flags.chainedBy === c.u) m.flags.chainedBy = null; return false; }, res: function* () {} },
    { type: 'trig', loc: 'st', mand: true, tags: { destroy: 1 },
      noChain: true, on: (g, ev, c) => ev.type === 'move' && ev.destroyed && ev.wasField && c.flags.chainT === ev.c.u,
      res: function* (g, c, p) { if (onField(c)) destroy(g, [c], { by: p }); } }],
    // its negation is a lasting effect while it is face-up: it stops while Fiendish Chain is negated (Jinzo, Royal Decree; 2026-11-28 audit)
    cont: { negates: (g, src, c) => c.zone === 'm' && src.flags.chainT === c.u && c.flags.chainedBy === src.u,
      grant: (g, src, c, flag) => flag === 'cantAttack' && src.flags.chainT === c.u && c.flags.chainedBy === src.u } },
  'Offering to the Snake Deity': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && race(x) === 'Reptile') && fieldOf(g, opp(p)).length >= 2,
    target: function* (g, c, p, L) { const [r] = yield* pick(g, p, 'Target which face-up Reptile you control?', monsOf(g, p).filter(x => faceUp(x) && race(x) === 'Reptile'), 1, 1, 'cost'); const ts = yield* pick(g, p, 'Target which 2 cards your opponent controls?', fieldOf(g, opp(p)), 2, 2, 'bad'); L.t = [r, ...ts]; },
    res: function* (g, c, p, L) { if (live(L).length < 3) { log(g, 'A target left the field, so nothing happened.'); return; } destroy(g, L.t, { by: p, src: c }); } }] },
  'Planet Pollutant Virus': { effs: [
    { type: 'act', tags: { destroy: 1 }, tribPool: true, cond: (g, c, p) => E.lib.tribPool(g, p, { known: true }).some(x => /Alien/.test(name(x))),
      cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute an Alien monster', E.lib.tribPool(g, p, { known: true }).filter(x => /Alien/.test(name(x))), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} Tributed ${D(x).n}.`); },
      res: function* (g, c, p) { destroy(g, monsOf(g, opp(p)).filter(x => faceUp(x) && !ctr(x, 'A')), { by: p, src: c }); g.ppv = g.ppv || {}; g.ppv[c.u] = { o: opp(p), until: thirdTurn(g, p) }; log(g, `${PN(g, opp(p))}'s monsters get an A-Counter when Summoned.`); } },
    // lingering: an A-Counter on each monster they Summon (no chain)
    { type: 'trig', loc: 'any', on: (g, ev, c) => { const r = g.ppv && g.ppv[c.u]; if (r && ev.type === 'summon' && ev.p === r.o && g.turnNo <= r.until) for (const m of ev.cs) if (onField(m) && faceUp(m)) addCtr(g, m, 'A', 1); return false; }, res: function* () {} }] },
  "Cosmic Fortress Gol'gar": { noSynchro: true, proc: synProc(5, x => nm(x) === 'Alien Ammonite', x => isAlien(x)),
    effs: [
      { type: 'ign', opt: true, label: 'Return Spells/Traps: place A-Counters',
        cond: g => stOnField(g).some(faceUp),
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which face-up Spells/Traps to the hand?', stOnField(g).filter(faceUp), 1, stOnField(g).filter(faceUp).length, 'bad'); },
        res: function* (g, c, p, L) { const ts = live(L).filter(faceUp); for (const t of ts) move(g, t, 'hand', { reason: 'effect', by: p }); if (!ts.length) return; log(g, `${ts.map(x => D(x).n).join(', ')} returned to the hand.`);
          for (let i = 0; i < ts.length; i++) { const ms = fieldMons(g).filter(faceUp); if (!ms.length) break; const [m] = yield* pick(g, p, `Place an A-Counter on which monster? (${i + 1} of ${ts.length})`, ms, 1, 1, 'bad'); addCtr(g, m, 'A', 1); log(g, `${name(m)} got an A-Counter.`); } } },
      { type: 'ign', opt: true, tags: { destroy: 1 }, label: 'Remove 2 A-Counters: destroy a card',
        cond: (g, c, p) => aCount(g) >= 2 && fieldOf(g, opp(p)).length > 0,
        cost: function* (g, c, p) { yield* removeA(g, p, 2); },
        target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which card?', fieldOf(g, opp(p)), 1, 1, 'bad'); },
        res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  // PARTIAL: Flip Summons by the opponent are not blocked (the engine's Flip Summon option checks no forbid rule).
  'Swords of Concealing Light': { effs: [
    { type: 'act', res: function* (g, c, p) { touch(g); if (!onField(c)) return; c.flags.scl = 0; for (const m of monsOf(g, opp(p))) { if (D(m).k === 'token') { m.pos = 'def'; continue; } if (faceUp(m)) setFaceDown(g, m); } log(g, `${PN(g, opp(p))}'s monsters were changed to face-down Defense Position.`); } },
    { type: 'trig', loc: 'st', mand: true, noChain: true, tags: { destroy: 1 },   // ruling 5: the self-destruction "does not start a chain"
      on: (g, ev, c) => { if (ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl && c.flags.scl != null && faceUp(c)) { c.flags.scl++; return c.flags.scl >= 2; } return false; },
      res: function* (g, c, p) { if (onField(c)) destroy(g, [c], { by: p, rule: true }); } }],
    cont: { forbid: (g, src, a) => ['pos', 'flip'].includes(a.type) && a.c && a.c.ctrl !== src.ctrl } },   // no position change and no Flip Summon (its text)
});

/* Alien Telepath / Alien Warrior: -300 ATK/DEF per A-Counter on a monster battling an "Alien" monster. */
function aBattle(g, c) {
  const n = ctr(c, 'A'); if (!n || !L.dcalc(g) || !g.battle) return 0;
  const { a, t } = g.battle; const o = a === c ? t : t === c ? a : null;
  return o && isAlien(o) ? -300 * n : 0;
}
})();
