/* Full pool batch 05: Dark Balter the Terrible to Dark-Piercing Light.
 Card scripts for js/engine.js (see build/CARD_SCRIPTS.md, "Full pool"). Shared scripts (Edison and Goat) unless noted. */
(function () {
'use strict';
const E = window.EdisonEngine, L = E.lib;
const { then, pick, tgt, yn, choose, move, destroy, ss, draw, damage, gain, pay, mill, search, takeControl, setFaceDown, negate, addMod,
  equip, equippedTo, link, addCtr, ctr, negateAttack, endBattle, addRule, token, tokens, fusionSummon, canFusion, ritualSummon, canRitual,
  name, D, isMon, isST, isSpell, isTrap, onField, faceUp, attr, race, lv, baseAtk, monsOf, stOf, fieldOf, allField, fieldMons,
  freeM, freeST, nFreeM, allCards, shuffleDeck, log, PN, has, live, opp, oppFaceUp, stOnField, spellTrapAct, evSummoned,
  fromFieldToGY, battleKill, negd, stat, emit, forbid } = L;
const atk = L.atk, def = L.def;

/* ----- small helpers for this batch ----- */
const named = (c, n) => name(c) === n;
const isEffectMon = c => L.isEffectMon(c);   // the engine's one helper (pool wave 1, P1a)
const isNormalSpell = c => isSpell(c) && D(c).sub === 'Normal';
const darkMon = c => isMon(c) && E.lib.isAttr(c, 'DARK');
// negate an effect (not the activation) of a chain link, optionally destroying the card
function negLink(g, T, p, destroyIt) { if (!T || T.negated) return; T.negated = true; T.negBy = p; log(g, `${name(T.c)}'s effect was negated.`); if (destroyIt && onField(T.c)) destroy(g, [T.c], { by: p }); }
function* discardPick(g, p, n, text, not) { const h = g.p[p].hand.filter(x => x !== not); if (!h.length) return []; const xs = yield* pick(g, p, text, h, Math.min(n, h.length), Math.min(n, h.length), 'cost'); for (const x of xs) move(g, x, 'gy', { reason: 'discard', by: g.resolvingL && !g.inCost ? g.resolvingL.p : p }); if (xs.length) log(g, `${PN(g, p)} discarded ${xs.map(name).join(', ')}.`); return xs; }
function randomDiscard(g, p, by) { const h = g.p[p].hand; if (!h.length) return null; const x = h[Math.floor(g.rnd() * h.length)]; move(g, x, 'gy', { reason: 'discard', by }); log(g, `${PN(g, p)} discarded ${name(x)} at random.`); return x; }
const fromHandDeck = (g, p, n) => [...g.p[p].hand, ...g.p[p].deck].filter(x => named(x, n));
function* ssFromHandDeck(g, p, n, text) { const cs = fromHandDeck(g, p, n); if (!cs.length || freeM(g, p) < 0) return null; const [x] = yield* pick(g, p, text, cs, 1, 1, 'good'); if (!x) return null; const fromDeck = x.zone === 'deck'; const ok = ss(g, p, x); if (fromDeck) shuffleDeck(g, p); return ok ? x : null; }
// "Negate the effects of monsters destroyed by battle": the engine's negKill at the end of damage calculation (self.negKill on the
// killer, cont.negKill for a static; pool wave 1, P1a, edison-h06 A). negKillOf: this card's own kills of the opponent's monsters.
const negKillOf = test => (g, c, v) => v.ctrl !== c.ctrl && test(g, c, v);
const LUCNEG_RE = /\bFLIP:|when this card (?:is )?(?:sent|destroyed)|if this card is (?:sent|destroyed)|destroyed (?:by battle )?and sent|when this card battles|after damage calculation|end of the Damage Step/i;
const wouldActivate = ev => { const t = String(D(ev.c).ps || D(ev.c).tx || ''); return LUCNEG_RE.test(t) && (ev.to === 'gy' || /FLIP:|when this card battles|after damage calculation/i.test(t)); };
const killedHere = (ev, c) => ev.type === 'move' && ev.battle && ev.destroyed && ev.killer === c && ev.c !== c && ev.prevCtrl !== c.ctrl;
// a Spell/Trap activation that is the top chain link
const topSpellAct = top => !!(top && top.cardAct && isSpell(top.c) && !top.negated);
// Dark Spirit of the Silent: a battle worked out by the card (from classic-5.js)
const toAtk = (g, c) => { if (!onField(c) || c.zone !== 'm' || c.pos === 'atk') return; c.pos = 'atk'; g.seq++; log(g, `${name(c)} was changed to Attack Position.`); };
const stopAttack = g => { negateAttack(g); g.aw = null; };
function miniBattle(g, a, t) {
  if (!a || !onField(a) || a.zone !== 'm') return;
  if (t && (!onField(t) || t.zone !== 'm')) return;
  const ap = a.ctrl, keep = g.battle; g.battle = { a, t };
  try {
    log(g, `${name(a)} attacks ${t ? (t.pos === 'set' ? 'a face-down monster' : name(t)) : 'directly'}.`);
    let flipped = false;
    if (t && t.pos === 'set') { t.pos = 'def'; g.seq++; flipped = true; log(g, `The face-down monster was ${name(t)}.`); }
    const A = stat(g, a, 'atk'); let killA = false, killT = false, to = null, dmg = 0;
    if (!t) { to = opp(ap); dmg = A; }
    else if (t.pos === 'atk') { const T = stat(g, t, 'atk'); if (A > T) { killT = true; to = t.ctrl; dmg = A - T; } else if (A < T) { killA = true; to = ap; dmg = T - A; } else if (A > 0) { killA = killT = true; } }
    else { const Dv = stat(g, t, 'def'); if (A > Dv) { killT = true; if (has(g, a, 'piercing')) { to = t.ctrl; dmg = A - Dv; } } else if (A < Dv) { to = ap; dmg = Dv - A; } }
    if (to != null && dmg > 0) {
      const noD = g.p[to].noBattleDamage === g.turnNo || [a, t].some(x => x && x.ctrl === to && faceUp(x) && has(g, x, 'noBattleDamage'));
      if (!noD) damage(g, to, dmg, { battle: true, src: t && to === ap ? t : a, srcP: opp(to), direct: !t });
    }
    if (flipped && onField(t)) emit(g, { type: 'flip', c: t, p: t.ctrl, battle: true });
    const vs = []; if (killT) vs.push([t, a]); if (killA) vs.push([a, t]);
    for (const [v, k] of vs) if (onField(v)) destroy(g, [v], { battle: true, killer: k });
    emit(g, { type: 'dsEnd', a, t, attackedMonster: !!t });
  } finally { g.battle = keep; }
}

/* Summon locks. The Edison card data has no text for these cards, so the engine's "Cannot be Normal Summoned" reader
 can't see it. One duel-long rule, installed by the first event any of these cards sees, blocks their Normal Summon/Set
 and the Special Summons their text rules out. In Goat, cards that keep their own Goat script are left to it. */
const GOAT_OWN = ['Dark Necrofear', 'Dark Sage', 'Dark Paladin'];
const LOCKS = {
  // PARTIAL: "cannot be Special Summoned by other ways": only Special Summons from the hand are allowed, so another
  // effect that Special Summons from the hand isn't blocked.
  'Dark Eradicator Warlock': { ns: true, ss: (g, a) => a.c.zone !== 'hand' },
  // Knight's Title is face-up in its Spell/Trap Zone while it resolves.
  'Dark Magician Knight': { ns: true, ss: (g, a) => !stOf(g, a.p).some(x => faceUp(x) && named(x, "Knight's Title")) },
  // Must first be Special Summoned from the hand by its own rule (nomiOk); after that it can be revived.
  'Dark Necrofear': { ns: true, ss: (g, a) => !a.c.nomiOk && a.c.zone !== 'hand' },
  // Time Wizard's script marks a properly summoned Dark Sage (c.nomi).
  'Dark Sage': { ns: true, ss: (g, a) => !a.c.nomi },
  'Dark Paladin': { ss: (g, a) => a.how !== 'fusion' },
  'Dark General Freed': { ss: () => true },
  'Dark Ruler Ha Des': { ss: (g, a) => a.c.zone === 'gy' },
};
const lockEff = { type: 'trig', loc: 'any', res: function* () {},
  on: (g) => {
    if (!g.f05lock) {
      g.f05lock = true;
      addRule(g, (g2, a) => {
        if (!a.c || !a.c.id) return false; const d = D(a.c); if (!d) return false; const lk = LOCKS[d.n]; if (!lk) return false;
        if (E.format() === 'goat' && GOAT_OWN.includes(d.n)) return false;
        if ((a.type === 'ns' || a.type === 'set') && lk.ns) return true;
        if (a.type === 'ss' && lk.ss && lk.ss(g2, a)) return true;
        return false;
      });
    }
    return false; } };

/* Spell Counter each time a Spell is activated and resolves (as goat-7.js): a Normal or Quick-Play Spell as it leaves for
 the GY after resolving; Continuous, Equip and Field Spells as they are activated from the hand.
 Read from the engine's spellResolved event (L.spellCtrEv). */
const spellCounterAny = { type: 'trig', res: function* () {}, on: (g, ev, c) => {
  if (L.spellCtrEv(g, ev, c) < 0) return false;   // a Spell Card activation resolved while this card was face-up (engine event, 2026-11-27 audit)
  { addCtr(g, c, 'spell', 1); log(g, `${name(c)} got a Spell Counter (${ctr(c, 'spell')}).`); }
  return false; } };

const DSC = ['Don Zaloog', 'Dark Scorpion - Cliff the Trap Remover', 'Dark Scorpion - Chick the Yellow', 'Dark Scorpion - Gorg the Strong', 'Dark Scorpion - Meanae the Thorn'];
const lucius = (next, flag) => ({ type: 'trig', opt: true, tags: { ss: 1 }, label: `Send it: summon ${next}`,
  on: (g2, ev, c2) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c2.ctrl && c2.flags[flag] != null && g2.turnNo > c2.flags[flag] && g2.turnNo - c2.flags[flag] <= 2,
  cond: (g2, c2, p2) => fromHandDeck(g2, p2, next).length > 0,
  cost: function* (g2, c2) { move(g2, c2, 'gy', { reason: 'cost' }); log(g2, `${name(c2)} was sent to the GY.`); },
  res: function* (g2, c2, p2) { const x = yield* ssFromHandDeck(g2, p2, next, `Special Summon ${next} from your hand or Deck`); if (x) x.flags.lucFrom = D(c2).n; } });
let cityGuard = false;
const shown = (g, c) => c.pos === "set" ? "A face-down monster" : name(c);

E.addScripts({
  /* ----- Fusions ----- */
  // Edison and Goat share this text. "Pay 1000 LP: negate the effect of a Normal Spell Card" is a Quick Effect (not the
  // activation, so a Continuous Normal Spell stays). The battle negation works like Dark Ruler Ha Des.
  'Dark Balter the Terrible': { effs: [
    { type: 'quick', label: 'Pay 1000: negate the Normal Spell',
      cond: (g, c, p, x) => { const t = x.top; return !!(t && t.cardAct && isNormalSpell(t.c) && !t.negated) && E.lib.canPay(g, p, 1000); },
      cost: function* (g, c, p, L2) { pay(g, p, 1000); L2.data.L = g.chain[g.chain.length - 1]; },
      res: function* (g, c, p, L2) { const T = L2.data.L; if (!T || T.negated) return; T.negBy = p; E.lib.negate(g, T, false, { effect: true }); } },   // a lasting negation for a card that stays (Swords of Revealing Light: archive)
    ], self: { negKill: negKillOf((g, c, v) => isEffectMon(v)) } },
  'Dark Blade the Dragon Knight': {
    effs: [{ type: 'trig', label: 'Banish up to 3 monsters from their GY',
      on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl,
      cond: (g, c, p) => g.p[opp(p)].gy.some(isMon),
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Banish up to 3 monsters from their GY', g.p[opp(p)].gy.filter(isMon), 1, 3, 'bad'); },
      res: function* (g, c, p, L2) { const xs = L2.t.filter(x => x.zone === 'gy');
        for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(name).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  'Dark Flare Knight': { self: { noBattleDamage: true },
    effs: [{ type: 'trig', loc: 'gy', mand: true, tags: { ss: 1 }, label: 'Summon Mirage Knight',
      on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.destroyed && ev.to === 'gy',
      res: function* (g, c, p) { const cs = fromHandDeck(g, p, 'Mirage Knight'); if (!cs.length || freeM(g, p) < 0) return;
        const [x] = yield* pick(g, p, 'Special Summon Mirage Knight from your hand or Deck', cs, 1, 1, 'good');
        if (x) { const fromDeck = x.zone === 'deck'; x.nomi = true; x.flags.byDFK = true; ss(g, p, x, 'atk'); if (fromDeck) shuffleDeck(g, p); } } }] },
  // PARTIAL: substitute Fusion Materials (Goddess with the Third Eye) aren't read.
  'Dark Paladin': {
    self: { atk: (g, c) => 500 * (fieldMons(g).filter(x => faceUp(x) && race(x) === 'Dragon').length + allCards(g, 'gy').filter(x => isMon(x) && race(x) === 'Dragon').length) },
    effs: [lockEff,
      { type: 'quick', ds: true, sameChain: true, label: 'Discard: negate the Spell',   // several times in one chain (ruling 4)
        cond: (g, c, p, x) => topSpellAct(x.top) && g.p[p].hand.length > 0,
        discardCost: true, cost: function* (g, c, p, L2) { L2.data.L = g.chain[g.chain.length - 1]; yield* discardPick(g, p, 1, 'Discard 1 card'); },
        // Edison ruling: the Spell is still negated if Dark Paladin left the field or was turned face-down.
        res: function* (g, c, p, L2) { L2.data.L.negBy = p; negate(g, L2.data.L, true); } }] },

  /* ----- monsters ----- */
  // "When this card is Normal Summoned, select and Special Summon 1 Level 3 Tuner monster from your GY. Its effects are negated."
  'Dark Bug': { effs: [{ type: 'trig', mand: true, tags: { ss: 1 }, label: 'Summon a Level 3 Tuner from the GY',
    on: (g, ev, c) => evSummoned(ev, c, ['normal', 'tribute']),
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => E.lib.ssable(g, p, x)).some(x => isMon(x) && E.lib.isTunerNow(x.g, x) && lv(x) === 3),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which Level 3 Tuner?', g.p[p].gy.filter(x => isMon(x) && E.lib.isTunerNow(x.g, x) && lv(x) === 3), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy' && ss(g, p, t, 'atk', { negate: true })) log(g, `${name(t)}'s effects are negated.`); } }] },
  'Dark Cat with White Tail': { effs: [{ type: 'trig', mand: true, faceDownOk: true, label: 'Return 3 monsters to the hand',
    on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    // the Cat itself may be your 1 monster unless it was attacked and destroyed (ruling 4; pool wave 2, edison-m09, goat-m03)
    cond: (g, c, p) => monsOf(g, opp(p)).filter(x => !x.flags.battleDoomed).length >= 2 && monsOf(g, p).some(x => !x.flags.battleDoomed),
    target: function* (g, c, p, L2) { const a = yield* tgt(g, p, L2, 'Return which 2 of their monsters?', monsOf(g, opp(p)).filter(x => !x.flags.battleDoomed), 2, 2, 'bad');
      const b = yield* tgt(g, p, L2, 'Return which of your monsters?', monsOf(g, p).filter(x => !x.flags.battleDoomed), 1, 1, 'cost'); L2.t = [...a, ...b]; },
    res: function* (g, c, p, L2) { const xs = live(L2).filter(x => x.zone === 'm'); for (const x of xs) move(g, x, 'hand', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} returned to the hand.`); } }] },
  'Dark Catapulter': { effs: [
    { type: 'trig', mand: true, label: 'Place a counter',
      on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl && c.pos === 'def',
      res: function* (g, c) { if (onField(c) && c.pos === 'def') { addCtr(g, c, 'catapult', 1); log(g, `${name(c)} got a counter (${ctr(c, 'catapult')}).`); } } },
    { type: 'ign', tags: { destroy: 1 }, label: 'Banish cards: destroy Spells/Traps',
      cond: (g, c, p) => { const n = ctr(c, 'catapult'); return n > 0 && g.p[p].gy.length >= n && stOnField(g).length >= n; },
      cost: function* (g, c, p, L2) { const n = ctr(c, 'catapult'); L2.data.n = n; const xs = yield* pick(g, p, `Banish ${n} card${n > 1 ? 's' : ''} from your GY`, g.p[p].gy, n, n, 'cost'); for (const x of xs) move(g, x, 'ban', { reason: 'cost' }); log(g, `${PN(g, p)} banished ${xs.map(name).join(', ')}.`); },
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, `Destroy ${L2.data.n} Spell/Trap card(s)`, stOnField(g), L2.data.n, L2.data.n, 'bad'); },
      res: function* (g, c, p, L2) { destroy(g, live(L2), { by: p }); then(g); if (onField(c)) { addCtr(g, c, 'catapult', -ctr(c, 'catapult')); log(g, `${name(c)}'s counters were removed.`); } } }, // "then": two moments (TIM1)
    // its counters are removed while its effects are negated (Skill Drain, ruling 7; pool wave 2, edison-m09)
    { type: 'trig', rule: true, res: function* () {}, on: (g, ev, c) => { if (ctr(c, 'catapult') > 0 && negd(g, c)) { addCtr(g, c, 'catapult', -ctr(c, 'catapult')); log(g, `${name(c)}'s counters were removed.`); } return false; } }] },
  'Dark Crusader': { effs: [{ type: 'ign', label: 'Send a DARK: +400 ATK',
    cond: (g, c, p) => g.p[p].hand.some(darkMon),
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Send a DARK monster from your hand to the GY', g.p[p].hand.filter(darkMon), 1, 1, 'cost'); if (x) { move(g, x, 'gy', { reason: 'cost' }); log(g, `${PN(g, p)} sent ${name(x)} to the GY.`); } },
    res: function* (g, c) { if (onField(c) && faceUp(c)) { addMod(g, c, { atk: 400, own: true }); log(g, `${name(c)} gained 400 ATK.`); } } }] },
  'Dark Driceratops': { self: { piercing: true } },
  'Dark Effigy': { self: { tribWorth: (g, t, c) => E.lib.isNormalMon(c) && E.lib.isAttr(c, 'DARK') ? 2 : 1 }, effs: [] },
  'Dark Elf': { self: { attackCost: () => 1000 } },
  'Dark Eradicator Warlock': {
    proc: { label: 'Special Summon (Tribute Dark Magician)', cond: (g, c, p) => c.zone === 'hand' && E.lib.tribPool(g, p, { known: true }).some(x => named(x, 'Dark Magician')),
      cost: function* (g, c, p, grp) { const [x] = yield* pick(g, p, 'Tribute which Dark Magician?', E.lib.tribPool(g, p, { known: true }).filter(x => named(x, 'Dark Magician')), 1, 1, 'cost'); if (x) { move(g, x, 'gy', { reason: 'tribute', by: p, group: grp }); log(g, `${PN(g, p)} Tributed Dark Magician.`); } } },
    effs: [lockEff,
      // each Normal Spell whose activation resolves (Swords of Revealing Light, one destroyed first: pool wave 2, edison-m10)
      { type: 'trig', mand: true, label: '1000 damage',
        on: (g, ev, c) => E.lib.spellCtrEv(g, ev, c) >= 0 && isNormalSpell(ev.sc),
        burn: true, res: function* (g, c, p) { damage(g, opp(p), 1000, { src: c, srcP: p }); } }] },
  'Dark General Freed': {
    // The normal draw is skipped when a Level 4 DARK is in the Deck; the choice to draw or search is offered at the
    // start of the Standby Phase instead. PARTIAL: the choice is made one step late (no Draw Phase prompt in the engine).
    // "Negate any Spell effects that target a face-up DARK monster(s) you control, and if you do, destroy that Spell Card": continuous
    cont: { negLink: (g, src, L) => isSpell(L.c) && (L.t || []).some(m => m && onField(m) && m.zone === 'm' && faceUp(m) && m.ctrl === src.ctrl && E.lib.isAttr(m, 'DARK')) && 'destroy',
      forbid: (g, src, a) => {
      if (a.type !== 'draw' || g.phase !== 'draw' || a.p !== src.ctrl || g.tp !== src.ctrl || negd(g, src)) return false;
      if (g.f05freed && g.f05freed.t === g.turnNo) return false;
      if (!g.p[a.p].deck.some(x => darkMon(x) && lv(x) === 4)) return false;
      g.f05freed = { t: g.turnNo, u: src.u }; return true; } },
    effs: [lockEff,
      { type: 'trig', loc: 'any', mand: true, label: 'Draw or add a Level 4 DARK',
        on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && g.f05freed && g.f05freed.t === g.turnNo && g.f05freed.u === c.u,
        res: function* (g, c, p) {
          const ok = onField(c) && faceUp(c) && g.p[p].deck.some(x => darkMon(x) && lv(x) === 4);
          const k = ok ? yield* choose(g, p, 'Dark General Freed: instead of your normal draw?', ['Add a Level 4 DARK monster', 'Draw normally']) : 1;
          if (k === 0) yield* search(g, p, x => darkMon(x) && lv(x) === 4, 'Add which Level 4 DARK monster?'); else draw(g, p, 1); } }] },
  'Dark Hunter': {
    self: { atk: (g, c) => { const n = g.p[c.ctrl].gy.filter(darkMon).length; return n <= 1 ? -400 : n <= 4 ? 400 : 0; } },
    effs: [{ type: 'ign', tags: { destroy: 1 }, label: 'Send it: destroy face-down monsters',
      cond: (g, c, p) => !negd(g, c) && g.p[p].gy.filter(darkMon).length >= 5 && monsOf(g, opp(p)).some(x => x.pos === 'set'),   // Skill Drain negates all of it (ruling 2)
      cost: function* (g, c) { move(g, c, 'gy', { reason: 'cost' }); log(g, 'Dark Hunter was sent to the GY.'); },
      res: function* (g, c, p) { destroy(g, monsOf(g, opp(p)).filter(x => x.pos === 'set'), { by: p, src: c }); } }] },
  'Dark Jeroid': { effs: [{ type: 'trig', mand: true, label: 'A monster loses 800 ATK',
    on: (g, ev, c) => evSummoned(ev, c),
    cond: g => fieldMons(g).some(faceUp),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Which monster loses 800 ATK?', fieldMons(g).filter(faceUp), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (t && faceUp(t)) { addMod(g, t, { atk: -800 }); log(g, `${name(t)} lost 800 ATK.`); } } }] },
  'Dark Lucius LV4': { effs: [
    { type: 'trig', loc: 'any', res: function* () {},
      on: (g, ev, c) => { if (killedHere(ev, c) && onField(c) && !negd(g, c)) c.flags.lucKill = g.turnNo; return false; } },
    lucius('Dark Lucius LV6', 'lucKill')], self: { negKill: negKillOf((g, c, v) => isEffectMon(v)) } },
  // "after this card negated your opponent's monster effect": a Flip effect, or one that activates on being destroyed by battle and sent
  // to the GY (rulings: not Exiled Force's ignition effect, not Sangan sent elsewhere)
  'Dark Lucius LV6': { effs: [
    { type: 'trig', loc: 'any', res: function* () {},
      on: (g, ev, c) => { if (killedHere(ev, c) && onField(c) && c.flags.lucFrom === 'Dark Lucius LV4' && !negd(g, c) && L.wasEffectMon(ev) && wouldActivate(ev)) c.flags.lucNeg = g.turnNo; return false; } },
    lucius('Dark Lucius LV8', 'lucNeg')], self: { negKill: negKillOf((g, c, v) => c.flags.lucFrom === 'Dark Lucius LV4' && isEffectMon(v)) } },
  // PARTIAL: the destroyed monster reaches the GY first and is banished by a chain link right after.
  'Dark Lucius LV8': { effs: [
    { type: 'trig', loc: 'any', res: function* () {},
      on: (g, ev, c) => { if (killedHere(ev, c) && onField(c) && c.flags.lucFrom === 'Dark Lucius LV6' && !negd(g, c)) c.flags.lucBan = (c.flags.lucBan || []).concat(ev.c.u); return false; } },
    { type: 'trig', mand: true, label: 'Banish the destroyed monster',
      on: (g, ev, c) => killedHere(ev, c) && c.flags.lucFrom === 'Dark Lucius LV6' && ev.to === 'gy',
      res: function* (g, c, p, L2) { const t = L2.ev.c; if (t.zone === 'gy') { move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${name(t)} was banished.`); } } }],
    self: { negKill: negKillOf((g, c) => c.flags.lucFrom === 'Dark Lucius LV6') } },
  'Dark Magician Girl': { self: { atk: (g, c) => 300 * allCards(g, 'gy').filter(x => named(x, 'Dark Magician') || named(x, 'Magician of Black Chaos')).length } },
  'Dark Magician Knight': { effs: [lockEff,
    { type: 'trig', mand: true, tags: { destroy: 1 }, label: 'Destroy 1 card',
      on: (g, ev, c) => ev.type === 'summon' && ev.cs.includes(c) && !['normal', 'tribute', 'flip', 'gemini'].includes(ev.how),
      cond: g => allField(g).length > 0,
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which card?', allField(g), 1, 1, 'bad'); },
      res: function* (g, c, p, L2) { destroy(g, live(L2), { by: p, src: c }); } }] },
  // Original 2004/2010 text: no once-per-turn on the End Phase Spell return (added by later errata).
  // "You can only use this effect of Dark Magician of Chaos once per turn" (card text, site ruling 5: only one in the End Phase; the site's
  // other bullets describe a summon trigger, so EDOPro decides: pool wave 1, P2a, edison-h06)
  'Dark Magician of Chaos': { effs: [
    { type: 'trig', label: 'Add a Spell from the GY',
      on: (g, ev, c) => { if (evSummoned(ev, c) && ev.how !== 'flip') c.flags.dmoc = g.turnNo; return ev.type === 'phase' && ev.ph === 'end' && c.flags.dmoc === g.turnNo; },
      cond: (g, c, p) => g.p[p].gy.some(isSpell) && !(g.dmocTurn && g.dmocTurn[p] === g.turnNo),
      ok: (g, c, p) => !(g.dmocTurn && g.dmocTurn[p] === g.turnNo),
      after: (g, c, p) => { (g.dmocTurn || (g.dmocTurn = {}))[p != null ? p : c.ctrl] = g.turnNo; },
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Add which Spell from your GY to your hand?', g.p[p].gy.filter(isSpell), 1, 1, 'good'); },
      res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') { move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(t)} to the hand.`); } } },
    // "If this card destroys an opponent's monster by battle, after damage calculation: Banish that opponent's monster" (Edison text): banished
    // from the field after damage calculation, so it never goes to the GY (2026-11-28 audit: Sangan searched; a face-down Fiber Jar is
    // banished and its Flip effect still activates, and with equal ATK both are banished: site rulings)
    { type: 'trig', mand: true, label: 'Banish the destroyed monster', on: (g, ev, c) => { if (ev.type !== 'afterCalc' || !(ev.a === c || ev.t === c)) return false; const o = ev.a === c ? ev.t : ev.a; return !!o && o.ctrl !== c.ctrl && !!o.flags.battleDoomed; },
      res: function* (g, c, p, L2) { const t = L2.ev.a === c ? L2.ev.t : L2.ev.a; if (t && onField(t) && t.flags.battleDoomed && !L.battleRedirect(g, t, { battle: true, destroyed: true }) && move(g, t, 'ban', { reason: 'effect', by: p })) log(g, `${name(t)} was banished.`); } }],
    self: { banishLeave: true } },
  'Dark Mimic LV1': { effs: [
    { type: 'trig', mand: true, faceDownOk: true, label: 'Draw 1 card', on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
      res: function* (g, c, p) { draw(g, p, 1); } },
    { type: 'trig', opt: true, tags: { ss: 1 }, label: 'Send it: summon Dark Mimic LV3', on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl,
      cond: (g, c, p) => fromHandDeck(g, p, 'Dark Mimic LV3').length > 0,
      cost: function* (g, c) { move(g, c, 'gy', { reason: 'cost' }); },
      res: function* (g, c, p) { const x = yield* ssFromHandDeck(g, p, 'Dark Mimic LV3', 'Special Summon Dark Mimic LV3'); if (x) x.flags.mimic = true; } }] },
  'Dark Mimic LV3': { effs: [{ type: 'trig', loc: 'gy', mand: true, label: 'Draw', on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.destroyed && ev.to === 'gy',
    res: function* (g, c, p, L2) { const n = L2.ev.snap && L2.ev.snap.flags && L2.ev.snap.flags.mimic ? 2 : 1; draw(g, p, n); } }] },
  'Dark Necrofear': {
    // "While equipped by this effect, take control of that monster": a continuous effect of the Equip (pool wave 1, P1c; goat-h02)
    proc: { label: 'Special Summon (banish 3 Fiends from your GY)',
      cond: (g, c, p) => c.zone === 'hand' && g.p[p].gy.filter(x => isMon(x) && race(x) === 'Fiend').length >= 3,
      cost: function* (g, c, p, grp) {
        const xs = yield* pick(g, p, 'Banish 3 Fiend monsters from your GY', g.p[p].gy.filter(x => isMon(x) && race(x) === 'Fiend'), 3, 3, 'cost');
        for (const x of xs) move(g, x, 'ban', { reason: 'cost', group: grp });
        log(g, `${PN(g, p)} banished ${xs.map(name).join(', ')}.`); c.nomiOk = true;
      } },
    cont: { setCtrl: (g, src) => { const t = src.flags.necroEq && E.lib.equippedTo(g, src); return t ? { t, p: src.ctrl } : null; } },
    effs: [lockEff,
      { type: 'trig', loc: 'gy', mand: true, label: 'Equip to and take control of a monster',
        on: (g, ev, c) => {
          if (ev.type === 'move' && ev.c === c && (ev.from === 'm' || ev.negSummon) && ev.to === 'gy' && ev.destroyed && ev.prevCtrl === c.owner) {
            const byOpp = ev.battle ? ev.killer && ev.killer.ctrl !== c.owner : ev.by != null && ev.by !== c.owner;
            if (byOpp) c.flags.necro = g.turnNo;
          }
          return ev.type === 'phase' && ev.ph === 'end' && c.flags.necro === g.turnNo;
        },
        cond: (g, c, p) => oppFaceUp(g, p).length > 0 && freeST(g, p) >= 0 && freeM(g, p) >= 0,
        target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Equip Dark Necrofear to which of their monsters?', oppFaceUp(g, p), 1, 1, 'bad'); },
        res: function* (g, c, p, L2) {
          c.flags.necro = null;
          const t = live(L2)[0]; if (!t || !faceUp(t) || t.ctrl === p || c.zone !== 'gy' || freeST(g, p) < 0 || freeM(g, p) < 0) return;
          const from = t.ctrl;
          move(g, c, 'st', { ctrl: p, pos: 'up', reason: 'equip', by: p });
          c.equipTo = t.u; c.flags.necroEq = { u: t.u, from }; g.seq++;
          log(g, `Dark Necrofear was equipped to ${name(t)}.`);
        } }] },
  'Dark Nephthys': { effs: [
    { type: 'ign', loc: 'hand', label: 'Banish 2 DARKs: send it to the GY',
      cond: (g, c, p) => c.zone === 'hand' && g.p[p].gy.filter(darkMon).length >= 3,
      cost: function* (g, c, p) { const xs = yield* pick(g, p, 'Banish 2 DARK monsters from your GY', g.p[p].gy.filter(darkMon), 2, 2, 'cost'); for (const x of xs) move(g, x, 'ban', { reason: 'cost' }); log(g, `${PN(g, p)} banished ${xs.map(name).join(', ')}.`); },
      res: function* (g, c, p) { if (c.zone !== 'hand') return; move(g, c, 'gy', { reason: 'effect', by: p }); c.flags.neph = g.turnNo; log(g, 'Dark Nephthys was sent to the GY.'); } },
    { type: 'trig', loc: 'gy', mand: true, tags: { ss: 1 }, label: 'Special Summon itself',
      on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.owner && c.flags.neph != null && c.flags.neph < g.turnNo,
      res: function* (g, c, p) { c.flags.neph = null; if (c.zone === 'gy') ss(g, p, c); } },
    { type: 'trig', mand: true, tags: { destroy: 1 }, label: 'Destroy a Spell/Trap',
      on: (g, ev, c) => ev.type === 'summon' && ev.cs.includes(c) && !['normal', 'tribute', 'flip', 'gemini'].includes(ev.how),
      cond: g => stOnField(g).length > 0,
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which Spell/Trap?', stOnField(g), 1, 1, 'bad'); },
      res: function* (g, c, p, L2) { destroy(g, live(L2), { by: p, src: c }); } }] },
  'Dark Red Enchanter': { self: { atk: (g, c) => 300 * ctr(c, 'spell') },
    effs: [spellCounterAny,
      { type: 'trig', mand: true, label: 'Place 2 Spell Counters', on: (g, ev, c) => evSummoned(ev, c, ['normal', 'tribute']),
        res: function* (g, c) { if (onField(c) && faceUp(c)) { addCtr(g, c, 'spell', 2); log(g, `${name(c)} got 2 Spell Counters.`); } } },
      { type: 'ign', opt: true, label: 'Remove 2 Spell Counters: random discard',
        cond: (g, c, p) => E.lib.canSpellCost(g, c, 2, p) && g.p[opp(p)].hand.length > 0,
        cost: function* (g, c, p) { yield* E.lib.spellCost(g, p, c, 2); },
        discards: 'opp', res: function* (g, c, p) { randomDiscard(g, opp(p), p); } }] },
  'Dark Resonator': { self: { replaceDestroy: (g, c, o) => { if (!o || !o.battle || c.flags.resUsed === g.turnNo) return false; c.flags.resUsed = g.turnNo; log(g, 'Dark Resonator was not destroyed.'); return true; } } },
  // the monsters your Fiends destroy by battle, Ha Des itself while it is a Fiend (site ruling 1, Zombie World), negated at the end of damage
  // calculation (the engine's negKill: site rulings 2 and 3)
  'Dark Ruler Ha Des': { effs: [lockEff],
    cont: { negKill: (g, src, v, k) => !!k && onField(k) && k.ctrl === src.ctrl && v.ctrl !== src.ctrl && race(k) === 'Fiend' } },
  'Dark Sage': { effs: [lockEff,
    { type: 'trig', mand: true, label: 'Add a Spell from the Deck', on: (g, ev, c) => ev.type === 'summon' && ev.cs.includes(c) && c.flags.darkSage,
      res: function* (g, c, p) { yield* search(g, p, isSpell, 'Add which Spell to your hand?'); } }] },
  'Dark Scorpion Burglars': { effs: [{ type: 'trig', mand: true, label: 'They send a Spell from the Deck to the GY',
    on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl,
    res: function* (g, c, p) { const o = opp(p); const cs = g.p[o].deck.filter(isSpell); if (!cs.length) { shuffleDeck(g, o); return; }
      const [x] = yield* pick(g, o, 'Send a Spell from your Deck to the GY', cs, 1, 1, 'cost'); if (x) { move(g, x, 'gy', { reason: 'effect', by: p }); log(g, `${PN(g, o)} sent ${name(x)} from the Deck to the GY.`); } shuffleDeck(g, o); } }] },
  'Dark Simorgh': { self: { alsoAttr: 'WIND' },   // ④ "also WIND" (the engine's attrs(), 2026-11-28 audit, E4b). ③ covers Sets by effects (canSetBy; pool wave 1, P2a)
    cont: { forbid: (g, src, a) => (a.type === 'set' || a.type === 'setST' || a.type === 'setByEffect') && a.p !== src.ctrl },
    effs: [
      { type: 'ign', loc: 'hand', tags: { ss: 1 }, label: 'Banish a DARK and a WIND from the GY: summon',
        cond: (g, c, p) => c.zone === 'hand' && freeM(g, p) >= 0 && g.p[p].gy.some(darkMon) && g.p[p].gy.some(x => isMon(x) && E.lib.isAttr(x, 'WIND')),
        cost: function* (g, c, p) { const [a] = yield* pick(g, p, 'Banish a DARK monster from your GY', g.p[p].gy.filter(darkMon), 1, 1, 'cost'); const [w] = yield* pick(g, p, 'Banish a WIND monster from your GY', g.p[p].gy.filter(x => isMon(x) && E.lib.isAttr(x, 'WIND')), 1, 1, 'cost');
          for (const x of [a, w]) if (x) move(g, x, 'ban', { reason: 'cost' }); log(g, `${PN(g, p)} banished ${[a, w].filter(Boolean).map(name).join(' and ')}.`); },
        res: function* (g, c, p) { if (c.zone === 'hand') ss(g, p, c); } },
      { type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Banish a DARK and a WIND from the hand: summon',
        cond: (g, c, p) => c.zone === 'gy' && freeM(g, p) >= 0 && g.p[p].hand.some(darkMon) && g.p[p].hand.some(x => isMon(x) && E.lib.isAttr(x, 'WIND')),
        cost: function* (g, c, p) { const [a] = yield* pick(g, p, 'Banish a DARK monster from your hand', g.p[p].hand.filter(darkMon), 1, 1, 'cost'); const [w] = yield* pick(g, p, 'Banish a WIND monster from your hand', g.p[p].hand.filter(x => isMon(x) && E.lib.isAttr(x, 'WIND')), 1, 1, 'cost');
          for (const x of [a, w]) if (x) move(g, x, 'ban', { reason: 'cost' }); log(g, `${PN(g, p)} banished ${[a, w].filter(Boolean).map(name).join(' and ')}.`); },
        res: function* (g, c, p) { if (c.zone === 'gy') ss(g, p, c); } }] },
  'Dark Spider': { effs: [{ type: 'ign', opt: true, label: 'An Insect gains 2 Levels',
    cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && race(x) === 'Insect'),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Which Insect gains 2 Levels?', monsOf(g, p).filter(x => faceUp(x) && race(x) === 'Insect'), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (t && faceUp(t)) { L.lvAdd(g, t, 2, true); log(g, `${name(t)} is now Level ${lv(t)}.`); } } }] },
  // "once per turn" by name: a second copy can't use it (pool wave 2, edison-m10)
  'Dark Strike Fighter': { effs: [{ type: 'ign', opt: true, label: 'Tribute a monster: Level x 200 damage',
    tribPool: true, cond: (g, c, p) => g.phase === 'main1' && (g.dsfTurn || [])[p] !== g.turnNo && E.lib.tribPool(g, p).length > 0,
    cost: function* (g, c, p, L2) { (g.dsfTurn || (g.dsfTurn = []))[p] = g.turnNo; const [x] = yield* pick(g, p, 'Tribute which monster?', E.lib.tribPool(g, p), 1, 1, 'cost'); if (!x) return; L2.data.n = lv(x); const nm = x.pos === 'set' ? 'a face-down monster' : name(x); move(g, x, 'gy', { reason: 'tribute', by: p }); log(g, `${PN(g, p)} Tributed ${nm}.`); },
    burn: true, res: function* (g, c, p, L2) { if (L2.data.n) damage(g, opp(p), L2.data.n * 200, { src: c, srcP: p }); } }] },
  'Dark Tinker': { effs: [{ type: 'trig', loc: 'gy', mand: true, label: 'Look at the top card',
    on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.to === 'gy' && ev.prevCtrl === c.owner,
    cond: (g, c, p) => g.p[p].deck.length > 0,
    res: function* (g, c, p) { const d = g.p[p].deck; if (!d.length) return; const top = d[d.length - 1];
      const k = yield* choose(g, p, `The top card is ${D(top).n}. Where does it go?`, ['Top of the Deck', 'Bottom of the Deck']);
      if (k === 1) { d.pop(); d.unshift(top); log(g, `${PN(g, p)} put the top card on the bottom of the Deck.`); } else log(g, `${PN(g, p)} left the top card on top.`); } }] },
  'Dark Verger': { effs: [{ type: 'trig', loc: 'gy', when: true, tags: { ss: 1 }, label: 'Special Summon from the GY',
    on: (g, ev, c) => ev.type === 'summon' && ['normal', 'tribute'].includes(ev.how) && ev.p === c.owner && ev.cs.some(x => race(x) === 'Plant' && E.lib.isTunerNow(x.g, x)),
    cond: (g, c, p) => freeM(g, p) >= 0,
    res: function* (g, c, p) { if (c.zone === 'gy') ss(g, p, c, 'atk'); } }] },
  'Dark Voltanis': { effs: [{ type: 'trig', loc: 'hand', tags: { ss: 1, destroy: 1 }, label: 'Tribute a DARK: Special Summon',
    on: (g, ev, c) => ev.type === 'move' && ev.from === 'st' && ev.to === 'gy' && ev.reason === 'rule' && isTrap(ev.c) && D(ev.c).sub === 'Counter' && ev.prevCtrl === c.owner,
    tribPool: true, cond: (g, c, p) => c.zone === 'hand' && E.lib.tribPool(g, p, { known: true }).some(darkMon),
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute a DARK monster', E.lib.tribPool(g, p, { known: true }).filter(darkMon), 1, 1, 'cost'); if (x) { const nm = x.pos === 'set' ? 'a face-down monster' : name(x); move(g, x, 'gy', { reason: 'tribute', by: p }); log(g, `${PN(g, p)} Tributed ${nm}.`); } },
    res: function* (g, c, p) { if (c.zone !== 'hand') return; c.flags.voltSS = true; if (!ss(g, p, c)) delete c.flags.voltSS; } },
    // "If Summoned this way, destroy 1 card": its own targeting trigger after the summon (EDOPro; pool wave 2, edison-m10)
    { type: 'trig', mand: true, tags: { destroy: 1 }, label: 'Destroy 1 card', on: (g, ev, c) => { if (!(evSummoned(ev, c) && c.flags.voltSS)) return false; delete c.flags.voltSS; return true; },
      cond: g => allField(g).length > 0,
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy 1 card on the field', allField(g), 1, 1, 'bad'); },
      res: function* (g, c, p, L2) { destroy(g, live(L2), { by: p, src: c }); } }] },
  'Dark Zebra': { effs: [{ type: 'trig', mand: true, label: 'Change to Defense Position',
    on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl && c.pos === 'atk' && monsOf(g, c.ctrl).length === 1,
    res: function* (g, c) { if (!onField(c) || c.pos !== 'atk' || monsOf(g, c.ctrl).length !== 1) return; c.pos = 'def'; c.posChanged = true; g.seq++; log(g, `${name(c)} changed to Defense Position.`); } }] },
  'Dark-Eyes Illusionist': { effs: [{ type: 'trig', mand: true, faceDownOk: true, label: 'A monster can’t attack',
    on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    cond: (g, c) => fieldMons(g).length > 0 && !c.flags.battleDoomed,   // not when attacked face-down and destroyed (ruling 2)
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Which monster can’t attack?', fieldMons(g), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (!t || !onField(c) || !faceUp(c)) return;
      const tok = g.seq + ':' + c.u; c.flags.eye = tok; t.flags.eyeT = tok; log(g, `${shown(g, t)} can’t attack while Dark-Eyes Illusionist is face-up.`);
      // negated later (Royal Command, Skill Drain), the lock stops (ruling 3)
      addRule(g, (g2, a) => a.type === 'attack' && a.c === t && t.flags.eyeT === tok && onField(c) && faceUp(c) && c.flags.eye === tok && !negd(g2, c));
      if (g.aw && g.aw.a === t) E.lib.stopAttack(g); } }] },

  /* ----- Spells ----- */
  // A Field Spell. PARTIAL: the 1000 ATK lasts through the whole Damage Step, not only damage calculation.
  'Dark City': { effs: [{ type: 'act', res: function* () {} }],
    cont: { atk: (g, src, c) => {
      if (cityGuard || !E.lib.dcalc(g) || !g.battle || g.battle.a !== c || !g.battle.t || !/^Destiny HERO/.test(name(c)) || !faceUp(g.battle.t)) return 0;
      cityGuard = true; try { return stat(g, c, 'atk') < stat(g, g.battle.t, 'atk') ? 1000 : 0; } finally { cityGuard = false; } } } },
  'Dark Core': { effs: [{ type: 'act',
    cond: (g, c, p) => fieldMons(g).some(faceUp) && g.p[p].hand.filter(x => x !== c).length > 0,
    discardCost: true, cost: function* (g, c, p) { yield* discardPick(g, p, 1, 'Discard 1 card', c); },
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Banish which face-up monster?', fieldMons(g).filter(faceUp), 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (t && faceUp(t)) { move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${D(t).n} was banished.`); } } }] },
  // You declare from the monster names in both players' deck lists (the engine has no full card name list for a prompt).
  'Dark Designator': { effs: [{ type: 'act', cond: (g, c, p) => g.p[opp(p)].deck.length > 0,
    target: function* (g, c, p, L2) { const s = new Set(); for (const P of g.p) for (const z of ['deck', 'hand', 'gy', 'ban', 'extra']) for (const x of P[z]) if (isMon(x) && !['fusion', 'synchro'].includes(D(x).k)) s.add(D(x).n);
      for (const x of allField(g)) if (isMon(x) && !['fusion', 'synchro', 'token'].includes(D(x).k)) s.add(D(x).n);
      const ns = [...s].sort(); const k = yield* choose(g, p, 'Declare a monster card name', ns); L2.data.n = ns[k]; log(g, `${PN(g, p)} declared ${ns[k]}.`); },
    res: function* (g, c, p, L2) { const o = opp(p); const x = g.p[o].deck.find(y => D(y).n === L2.data.n);
      if (x) { move(g, x, 'hand', { reason: 'effect', by: p }); log(g, `${PN(g, o)} added ${name(x)} from the Deck to the hand.`); } else log(g, `${PN(g, o)} has no ${L2.data.n} in the Deck.`); shuffleDeck(g, o); } }] },
  // Equip Spell for a Fiend.
  'Dark Energy': { cont: { atk: (g, src, m) => src.equipTo === m.u ? 300 : 0, def: (g, src, m) => src.equipTo === m.u ? 300 : 0 },
    effs: [{ type: 'act', cond: g => fieldMons(g).some(m => faceUp(m) && race(m) === 'Fiend'),
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Equip to which face-up Fiend?', fieldMons(g).filter(m => faceUp(m) && race(m) === 'Fiend'), 1, 1, 'good'); },
      res: function* (g, c, p, L2) { const t = live(L2)[0]; if (t && faceUp(t) && race(t) === 'Fiend' && onField(c)) equip(g, c, t); } }] },
  'Dark Eruption': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].gy.some(x => darkMon(x) && baseAtk(x) <= 1500),
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Add which DARK monster to your hand?', g.p[p].gy.filter(x => darkMon(x) && baseAtk(x) <= 1500), 1, 1, 'good'); },
    res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') { move(g, t, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(t)} to the hand.`); } } }] },
  'Dark Factory of Mass Production': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].gy.filter(x => E.lib.isNormalMon(x)).length >= 2,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Add which 2 Normal Monsters to your hand?', g.p[p].gy.filter(x => E.lib.isNormalMon(x)), 2, 2, 'good'); },
    res: function* (g, c, p, L2) { const xs = L2.t.filter(x => x.zone === 'gy'); for (const x of xs) move(g, x, 'hand', { reason: 'effect' }); if (xs.length) log(g, `${PN(g, p)} added ${xs.map(name).join(', ')} to the hand.`); } }] },
  // PARTIAL: the Fusion Monster can't be targeted by either player this turn (tgt() has no "only the opponent's effects").
  'Dark Fusion': { effs: [
    { type: 'act', tags: { ss: 1 }, cond: (g, c, p) => canFusion(g, p, { filter: fx => race(fx) === 'Fiend' }),
      res: function* (g, c, p) { const fx = yield* fusionSummon(g, p, { filter: x => race(x) === 'Fiend' }); if (fx && onField(fx)) { fx.flags.cantBeTargeted = true; fx.flags.darkFusion = g.turnNo; log(g, `${name(fx)} can't be targeted this turn.`); } } },
    { type: 'trig', loc: 'any', res: function* () {},
      on: (g, ev) => { if (ev.type === 'phase' && ev.ph === 'end') for (const m of fieldMons(g)) if (m.flags.darkFusion === g.turnNo) { m.flags.cantBeTargeted = false; m.flags.darkFusion = null; } return false; } }] },
  'Dark Hole': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: g => E.lib.someDestroyable(g, fieldMons(g)),
    res: function* (g, c, p) { destroy(g, fieldMons(g), { by: p, src: c }); } }] },
  'Dark Magic Attack': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && named(x, 'Dark Magician')) && stOnField(g).some(x => x.ctrl === opp(p)),   // Trap Monsters too
    res: function* (g, c, p) { destroy(g, stOnField(g).filter(x => x.ctrl === opp(p)), { by: p, src: c }); } }] },
  // ENGINE: Flip Summons can't be forbidden, so they aren't blocked after it.
  'Dark Magic Curtain': { effs: [{ type: 'act', tags: { ss: 1 },
    cond: (g, c, p) => !g.summoned[p] && freeM(g, p) >= 0 && g.p[p].deck.filter(x => E.lib.ssable(g, p, x)).some(x => named(x, 'Dark Magician')),
    cost: function* (g, c, p) { pay(g, p, Math.floor(g.p[p].lp / 2));
      addRule(g, (g2, a) => (a.type === 'ns' || a.type === 'flip' || a.type === 'ss') && a.p === p && !g2.f05curtain, { end: g.turnNo }); },
    res: function* (g, c, p) { const cs = g.p[p].deck.filter(x => named(x, 'Dark Magician')); if (!cs.length) return;
      g.f05curtain = true; try { ss(g, p, cs[0]); } finally { g.f05curtain = false; } shuffleDeck(g, p); } }] },
  // Edison's random-discard wording is Dark Coffin's, Dark Deal's and Dark Red Enchanter's (randomDiscard).
  'Dark Room of Nightmare': { effs: [{ type: 'act', res: function* () {} },
    { type: 'trig', loc: 'st', mand: true, label: '300 damage',
      on: (g, ev, c) => ev.type === 'damage' && !ev.battle && ev.p !== c.ctrl && !(ev.src && D(ev.src) && named(ev.src, 'Dark Room of Nightmare')),
      burn: true, res: function* (g, c, p) { damage(g, opp(p), 300, { src: c, srcP: p }); } }] },
  'Dark Snake Syndrome': { effs: [{ type: 'act', res: function* () {} },
    { type: 'trig', loc: 'st', mand: true, label: 'Damage to both players',
      on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl,
      burn: true, res: function* (g, c, p) { if (!onField(c)) return; const k = c.flags.snake || 0; c.flags.snake = k + 1; const n = 200 * Math.pow(2, k);
        // both players take it at once: if both would hit 0, the duel is a draw
        L.damageMany(g, [[opp(p), n], [p, n]], { src: c, srcP: p }); } }] },
  'Dark World Dealings': { effs: [{ type: 'act', cond: g => g.p[0].deck.length > 0 && g.p[1].deck.length > 0,
    discards: 'both', res: function* (g, c, p) { draw(g, p, 1); draw(g, opp(p), 1); for (const q of [p, opp(p)]) yield* discardPick(g, q, 1, 'Discard 1 card'); } }] },
  // PARTIAL: any discard of a monster during your End Phase counts, not only the hand size discard.
  'Dark World Grimoire': { effs: [{ type: 'act', res: function* () {} },
    { type: 'trig', loc: 'st', tags: { ss: 1 }, label: 'Special Summon a discarded monster',
      on: (g, ev, c) => { if (ev.type === 'move' && ev.from === 'hand' && ev.to === 'gy' && ev.reason === 'discard' && g.phase === 'end' && g.tp === c.ctrl && ev.c.owner === c.ctrl && isMon(ev.c)) { if (!c.flags.grim || c.flags.grim.t !== g.turnNo) c.flags.grim = { t: g.turnNo, us: [] }; c.flags.grim.us.push(ev.c.u); return true; } return false; },
      cond: (g, c, p) => freeM(g, p) >= 0 && c.flags.grim && g.p[p].gy.some(x => c.flags.grim.us.includes(x.u)),
      target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Special Summon which discarded monster?', g.p[p].gy.filter(x => c.flags.grim.us.includes(x.u)), 1, 1, 'good'); },
      res: function* (g, c, p, L2) { const t = L2.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Dark World Lightning': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c, p) => allField(g).some(x => x !== c && x.pos === 'set') && g.p[p].hand.filter(x => x !== c).length > 0,
    target: function* (g, c, p, L2) { yield* tgt(g, p, L2, 'Destroy which Set card?', allField(g).filter(x => x !== c && x.pos === 'set'), 1, 1, 'bad'); },
    discards: 'self', res: function* (g, c, p, L2) { const t = live(L2)[0]; if (!t || t.pos !== 'set') return; const out = destroy(g, [t], { by: p, src: c }); if (out.length) { then(g); yield* discardPick(g, p, 1, 'Discard 1 card'); } } }] },
  'Dark-Piercing Light': { effs: [{ type: 'act', cond: (g, c, p) => monsOf(g, opp(p)).some(x => x.pos === 'set'),
    res: function* (g, c, p) { const xs = monsOf(g, opp(p)).filter(x => x.pos === 'set'); for (const x of xs) { x.pos = 'def'; g.seq++; log(g, `${PN(g, opp(p))}'s face-down monster was ${name(x)}.`); }
      for (const x of xs) if (onField(x) && faceUp(x)) emit(g, { type: 'flip', c: x, p: x.ctrl }); } }] },

  /* ----- Traps ----- */
  // No activation: the effect starts in the GY. "If" (Edison) / "When" (Goat): mandatory either way.
  'Dark Coffin': { effs: [{ type: 'trig', loc: 'gy', mand: true, label: 'Your opponent discards or destroys',
    on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.from === 'st' && ev.to === 'gy' && ev.destroyed && ev.snap && ev.snap.pos === 'set',
    discards: 'opp', res: function* (g, c, p) { const o = opp(p), canD = g.p[o].hand.length > 0, canM = monsOf(g, o).length > 0; if (!canD && !canM) return;
      const k = canD && canM ? yield* choose(g, o, 'Dark Coffin: choose one', ['Discard 1 random card', 'Destroy 1 of your monsters']) : canD ? 0 : 1;
      if (k === 0) randomDiscard(g, o, p);
      else { const [x] = yield* pick(g, o, 'Destroy which of your monsters?', monsOf(g, o), 1, 1, 'cost'); if (x) destroy(g, [x], { by: p }); } } }] },
  'Dark Cure': { effs: [{ type: 'act', res: function* () {} },
    { type: 'trig', loc: 'st', mand: true, label: 'Your opponent gains LP',
      on: (g, ev, c) => ev.type === 'summon' && ev.p !== c.ctrl,
      res: function* (g, c, p, L2) { const cs = L2.ev.cs.filter(x => x && (onField(x) || x.zone === 'gy')); if (!cs.length) return;
        const [x] = cs.length > 1 ? yield* pick(g, p, 'Which summoned monster’s ATK counts?', cs, 1, 1, 'cost') : cs;
        const A = onField(x) && faceUp(x) ? atk(g, x) : baseAtk(x); gain(g, opp(p), Math.floor(A / 2)); } }] },
  'Dark Deal': { effs: [{ type: 'act',
    cond: (g, c, p, x) => { const t = x.top; return !!(t && t.p !== p && t.cardAct && isNormalSpell(t.c) && !t.negated) && E.lib.canPay(g, p, 1000, c) && g.p[p].hand.length > 0; },
    cost: function* (g, c, p, L2) { pay(g, p, 1000); L2.data.T = g.chain[g.chain.length - 1]; },
    discards: 'opp', res: function* (g, c, p, L2) { const T = L2.data.T; if (!T || !g.chain.includes(T)) return;
      T.eff = { ...T.eff, cost: null, target: null, res: function* (g2, c2, p2) { randomDiscard(g2, opp(p2), p2); } }; T.t = []; T.data = {};
      log(g, `${name(T.c)}'s effect became "Your opponent discards 1 random card".`); } }] },
  'Dark Illusion': { effs: [{ type: 'act', tags: { destroy: 1 },
    cond: (g, c, p, x) => { const t = x.top; if (!t || t.negated) return false; const kind = spellTrapAct(t) || (isMon(t.c) && !t.cardAct);
      return !!kind && (t.t || []).some(m => onField(m) && m.zone === 'm' && faceUp(m) && E.lib.isAttr(m, 'DARK')); },
    target: function* (g, c, p, L2) { L2.data.T = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L2) { const T = L2.data.T; T.negBy = p; negate(g, T, true); } }] },
  'Dark Mirror Force': { effs: [{ type: 'act',
    cond: (g, c, p) => !!(g.aw && g.aw.a.ctrl !== p) && monsOf(g, opp(p)).some(x => x.pos !== 'atk'),
    res: function* (g, c, p) { const xs = monsOf(g, opp(p)).filter(x => x.pos !== 'atk'); for (const x of xs) move(g, x, 'ban', { reason: 'effect', by: p }); if (xs.length) log(g, `${xs.map(x => D(x).n).join(', ')} ${xs.length > 1 ? 'were' : 'was'} banished.`); } }] },
  // The five face-up when it resolves may attack directly this turn, for 400 battle damage each when they do.
  'Dark Scorpion Combination': {
    cont: { loc: 'gy', lasting: true,
      grant: (g, src, c, flag) => flag === 'directAttack' && c.flags.dsc === g.turnNo,
      dmg: (g, src, p, n, o) => o && o.battle && o.direct && o.src && o.src.flags && o.src.flags.dsc === g.turnNo ? 400 : n },
    effs: [{ type: 'act', cond: (g, c, p) => DSC.every(n => monsOf(g, p).some(x => faceUp(x) && named(x, n))),
      res: function* (g, c, p) { for (const x of monsOf(g, p)) if (faceUp(x) && DSC.includes(name(x))) x.flags.dsc = g.turnNo; log(g, 'The Dark Scorpions can attack directly this turn.'); } }] },
  'Dark Spirit of the Silent': { effs: [{ type: 'act',
    cond: (g, c, p) => !!(g.aw && g.aw.a.ctrl !== p && monsOf(g, opp(p)).some(m => faceUp(m) && m !== g.aw.a)),
    target: function* (g, c, p, L2) { L2.data.a = g.aw.a; L2.data.t = g.aw.t; L2.t = [g.aw.a]; },
    res: function* (g, c, p, L2) {
      if (g.aw && g.aw.a === L2.data.a) stopAttack(g); log(g, 'The attack was negated.');
      const cs = monsOf(g, opp(p)).filter(m => faceUp(m) && m !== L2.data.a); if (!cs.length) return;
      const [n] = yield* pick(g, p, 'Which of their monsters attacks instead?', cs, 1, 1, 'bad'); if (!n) return;
      toAtk(g, n); miniBattle(g, n, L2.data.t && onField(L2.data.t) ? L2.data.t : null); } }] },
});
})();
