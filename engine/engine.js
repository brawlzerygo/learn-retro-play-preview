/* Learn Edison rules engine (2026-11-20).
 A full Edison duel as one coroutine: the game runs until it needs a decision, then stops on a prompt
 ({p, type, text, opts, min, max}); E.act(g, keys) answers it and the game runs on to the next prompt.
 Every answer is recorded in g.history, and the duel is deterministic from its seed, so E.clone(g) rebuilds
 any position by replaying the answers. The computer uses that to try lines, and online play can later run
 the same code on a server.

 Rules: the April 2010 rules (see the site's Rules page): the first player draws, no Battle Phase on turn 1,
 chains with Spell Speed, priority, costs and targets, Trigger Effects on one chain in SEGOC order, optional
 "When ... you can" effects missing the timing, summon negation windows, the Damage Step in its steps.
 Card effects are scripted in SCRIPTS by card name; a card without a script plays as a vanilla monster, and a
 Spell or Trap without one can only be Set. E.scripted(name) says whether a card is automated.

 Known simplifications (2026-11-20): one Field Spell per player zone (none in the automated decks); phase
 response windows are offered to the opponent at the start of the Battle Phase and in the End Phase, plus
 after every summon, attack and activation. */
(function (root) {
'use strict';
const E = {};
let DATA = new Map(), BYNAME = new Map();
/* Formats (2026-11-24, for Learn Retro Play): the same core plays Edison and Goat. E.init(cards, {format}) picks the card pool's
 format; E.addScripts(obj, 'goat') adds scripts that only Goat uses (a card whose 2005 behavior differs, or a card Edison never needed),
 and they win over the shared SCRIPTS while that format is loaded. Edison (the default) is unchanged. */
let FMT = 'edison'; const FSCRIPTS = {};
let CARDLIST = [];
E.init = (cards, opts = {}) => {
  FMT = opts.format || 'edison'; CARDLIST = cards;
  DATA = new Map(); BYNAME = new Map(); GEMM.clear();
  // edisonformat.net puts a placeholder ("No Edison-Accurate PSCT available...", "No rulings...") in ps for most cards: drop it, so every
  // reader (Fusion and Synchro materials, summon rules, card scripts) falls back to the real text in tx (2026-11-26)
  for (const c of cards) { if (String(c.atk) === '-1') c.atk = '?'; if (String(c.def) === '-1') c.def = '?';   // "?" (the Goat data's -1): 0 off the field, never -1 (pool wave 2, goat-m08)
    if (c.ps && /^No (Edison-Accurate|rulings)/.test(c.ps)) delete c.ps; DATA.set(c.id, c); BYNAME.set(c.n, c); }
  for (const t of TOKENS) { DATA.set(t.id, t); BYNAME.set(t.n, t); }
  for (const t of SS_PROBES) DATA.set(t.id, t);   // not cards: ssBlanket()'s stand-ins (no BYNAME entry, so no card list shows them)
  SSC.clear();
};
const TOKENS = [
  { id: 'tok-sheep', n: 'Sheep Token', k: 'token', a: 'EARTH', r: 'Beast', lv: 1, atk: '0', def: '0' },
  { id: 'tok-gorz', n: 'Emissary of Darkness Token', k: 'token', a: 'LIGHT', r: 'Fairy', lv: 7, atk: '?', def: '?' },
];
const num = v => { const x = parseInt(v, 10); return isNaN(x) ? 0 : x; };
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
class Over { constructor() { this.over = true; } }

/* ---------- card facts ---------- */
const D = c => DATA.get(c.id);
const isMonD = d => d && !['spell', 'trap'].includes(d.k);
const isExtraD = d => d && (d.k === 'synchro' || d.k === 'fusion');
const isSpell = c => D(c).k === 'spell', isTrap = c => D(c).k === 'trap', isST = c => isSpell(c) || isTrap(c);
/* Trap Monsters (2026-11-28 audit, edison-21: Zoma the Spirit, Metal Reflect Slime, Embodiment of Apophis, Cyber Shadow Gardna, Stronghold
 the Moving Fortress, Machine King - 3000 B.C.): in a Monster Zone the card is a monster and still a Trap Card (isMon and isTrap are both
 true), with the Type, Attribute, Level and ATK/DEF its text gives; it keeps its Spell & Trap Zone (Apophis ruling 1); MST and Heavy Storm
 hit it (ruling 5: stOnField lists it); a Trap negator (Jinzo, Royal Decree, Trap Stun) sends it face-up to the Spell & Trap Zone, where it
 stays meaninglessly (ruling 7); turned face-down it goes face-down to the Spell & Trap Zone (ruling 9). Off the field it is a Trap Card. */
let TMPROBE = false;
const isTrapMon = c => !!(c && c.flags && c.flags.trapMon && c.zone === 'm');
const isMon = c => isMonD(D(c)) || (!TMPROBE && isTrapMon(c));
const onField = c => c.zone === 'm' || c.zone === 'st' || c.zone === 'fz';
/* An Effect Monster by its card data: k 'effect', or a Fusion/Synchro/Ritual whose text has more than its materials / Ritual Summon line
 (Stardust Dragon, Cyber End Dragon, Relinquished yes; Thousand Dragon, Black Luster Soldier no). Phantom of Chaos (pass2 edison-09). */
const effMemo = new Map();
// a Ritual Monster's summon lines aren't an effect: Edison "You can Ritual Summon this card with ...", Goat "This monster can only be Ritual
// Summoned with the Ritual Spell Card, ... You must also offer/Tribute monsters whose total Level Stars equal N or more ..." (pool wave 1, P1a,
// goat-h06 Non-Spellcasting Area); a Fusion/Synchro's "(This card is always treated as ...)" note isn't one either (Black Skull Dragon)
const RIT_LINE_RE = /(You can |This (card|monster) can only be )?Ritual Summon(ed)? (this card )?(with|by) [^.]*\.|You must also (offer|Tribute) monsters whose total Level Stars equal [^.]*\./gi;
const NOTE_LINE_RE = /^\(This (card|monster) is (always )?treated as [^)]*\)$/i;
function isEffectMonD(d) { if (!d) return false; if (d.k === 'effect') return true; if (!['fusion', 'synchro', 'ritual'].includes(d.k)) return false;
  if (effMemo.has(d.n)) return effMemo.get(d.n);
  let t = String(d.tx || '').split(/\r?\n/); if (d.k !== 'ritual') t = t.slice(1);
  const r = t.filter(x => !NOTE_LINE_RE.test(x.trim())).join(' ').replace(RIT_LINE_RE, '').trim().length > 0; effMemo.set(d.n, r); return r; }
/* "Is an Effect Monster" now (the one helper; pool wave 1, P1a, edison-h02/goat-h06): a monster card whose data makes it one (isEffectMonD:
 Effect, Flip, Union, Toon, Spirit...; Fusion/Synchro/Ritual Monsters with an effect), except a Gemini treated as a Normal Monster (face-up
 on the field or in the GY, not Gemini Summoned); a Trap Monster on the field when its text summons it "as an Effect Monster" (Metal Reflect
 Slime yes, Embodiment of Apophis no). Tokens and Normal Monsters never. */
function isEffectMon(c) {
  if (!c || !isMon(c)) return false; const d = D(c);
  if (d.k === 'trap') return /as an Effect Monster/i.test(d.tx || '');
  if (isGemini(c) && (c.zone === 'gy' || (c.zone === 'm' && c.pos !== 'set')) && !(c.zone === 'm' && c.flags.gemini)) return false;
  return isEffectMonD(d);
}
const faceUp = c => onField(c) && c.pos !== 'set';
const scByName = n => (FMT !== 'edison' && FSCRIPTS[FMT] && FSCRIPTS[FMT][n]) || SCRIPTS[n] || null;
/* A monster that copied another's effects (c.flags.copyEffs: Phantom of Chaos "gains that monster's effect(s)", archive; pass2 edison-09)
 has its continuous effects too, on the field: the copied card's self and cont joined to its own (its own keys first, both damage hooks
 apply; its own original ATK stays). Negation works as for its own (the copied effects are negated under Skill Drain, site ruling). */
const copyMemo = new Map();
function copiedSC(own, me, n) {
  const k = FMT + '|' + me + '|' + n; if (copyMemo.has(k)) return copyMemo.get(k);
  const cs = scByName(n); let out = own;
  if (cs && (cs.self || cs.cont)) { const cself = { ...(cs.self || {}) }; delete cself.origAtk; delete cself.origDef;
    const ownC = (own && own.cont) || {}, cc = cs.cont || {}; const cont = { ...cc, ...ownC };
    if (ownC.dmg && cc.dmg) cont.dmg = (g, src, p, n2, o) => { const r = ownC.dmg(g, src, p, n2, o); return typeof r === 'number' ? cc.dmg(g, src, p, r, o) : r; };
    out = { ...(own || {}), self: { ...cself, ...((own && own.self) || {}) }, cont: Object.keys(cont).length ? cont : undefined }; }
  copyMemo.set(k, out); return out;
}
const SC0 = c => (FMT !== 'edison' && FSCRIPTS[FMT] && FSCRIPTS[FMT][D(c).n]) || SCRIPTS[D(c).n] || null;
const SC = c => { const own = SC0(c), n = c && c.flags && c.flags.copyEffs; if (!n || c.zone !== 'm' || c.pos === 'set') return own; return copiedSC(own, D(c).n, n); };
/* a card's effects: its own, plus the monster effects it copied (c.flags.copyEffs = a card name: Phantom of Chaos and the like,
   2026-11-26: a launch report found Phantom of Chaos couldn't use Sky Scourge Norleras's effect). Copied effects work from the
   field only and keep their own conditions; summon rules and continuous effects aren't copied. */
const effsOf = c => { const sc = SC0(c), own = (sc && sc.effs) || []; const n = c && c.flags && c.flags.copyEffs; if (!n) return own;
  const cs = scByName(n); const cp = ((cs && cs.effs) || []).filter(e => e.type !== 'act' && (e.loc || 'm') === 'm'); return cp.length ? own.concat(cp) : own; };
/* A card's name now (2026-11-28 audit, findings edison-s01 and edison-15): "This card's name is always treated as "X"" everywhere (Harpie Lady
 1/2/3 and Cyber Harpie Lady are "Harpie Lady", A Legendary Ocean is "Umi": Karma Cut ruling 8, Harpies' Hunting Ground: nameIs, so the
 printed name still shows); names an effect
 gives on the field (Dupe Frog, Neos Alius, Proto-Cyber Dragon, Forgotten Temple of the Deep, Cyber Dragon Zwei after its effect) while that
 effect isn't negated; Cyber Dragon Zwei is "Cyber Dragon" in the GY. nameOff(c) is the name it has off the field (Karma Cut ruling 7:
 banishing Proto-Cyber Dragon takes other Proto-Cyber Dragons, not Cyber Dragons). */
const ALWAYS_RE = /This card's name is always treated as "([^"]+)"/;
const alwaysMemo = new Map();
function nameOff(c) { const d = D(c); let v = alwaysMemo.get(d.id); if (v === undefined) { const m = String(d.ps || '').match(ALWAYS_RE) || String(d.tx || '').match(ALWAYS_RE); v = m ? m[1] : null; alwaysMemo.set(d.id, v); } return v || d.n; }
function name(c) { const d = D(c); if (onField(c) && faceUp(c)) { const ng = () => (c.g ? negd(c.g, c) : c.flags.negated);
  if (d.n === 'Dupe Frog' && !ng()) return 'Des Frog';
  if (d.n === 'Elemental HERO Neos Alius' && c.zone === 'm' && c.flags.gemini && !ng()) return 'Elemental HERO Neos';   // its Gemini effect (2026-11-27 audit)
  if ((d.n === 'Proto-Cyber Dragon' || (d.n === 'Cyber Dragon Zwei' && c.flags.f04zwei)) && c.zone === 'm' && !ng()) return 'Cyber Dragon';
  if (d.n === 'Forgotten Temple of the Deep' && !ng()) return 'Umi';
  if (d.n === 'Harpie Queen' && c.zone === 'm' && !ng()) return 'Harpie Lady';   // and in the GY (its text; pool wave 2, edison-m21)
  // Phantom of Chaos, Elemental HERO Prisma: a name taken until the End Phase by a resolved effect, kept when they are negated later (site
  // rulings: "the copied name and ATK are not negated", Prisma ruling 3; pass2 edison-09)
  if (c.zone === 'm' && (c.flags.pocName || c.flags.prismaName)) return c.flags.pocName || c.flags.prismaName;
  } else if (d.n === 'Cyber Dragon Zwei' && c.zone === 'gy') return 'Cyber Dragon';
  else if (d.n === 'Harpie Queen' && c.zone === 'gy') return 'Harpie Lady';
  else if (d.n === 'The Lady in Wight' && c.zone === 'gy') return 'Skull Servant';   // "while it is in the GY" (pool wave 1, P2c, edison-h21)
  return d.n; }
/* The card whose hardcoded effects c has (2026-11-28 changed-value sweep): a monster that copied another's effects (Phantom of Chaos) has
 that card's; otherwise its own printed card. For checks keyed on "this card's effect" (piercing, battle damage, attack limits...); checks
 for a card *named* X read name(c). */
const effName = c => (c && c.zone === 'm' && c.pos !== 'set' && c.flags.copyEffs) || D(c).n;
/* A card that left the field (Tributed, sent): its facts as they were there (Strong Wind Dragon, Super Rejuvenation and Voltanis rulings:
 a monster treated as a Dragon/Fairy by DNA Surgery still counts once Tributed). On the field or never there: its facts now. */
const was = c => (!onField(c) && c.left) || { name: name(c), race: race(c), attr: attr(c), attrs: attrs(c), batk: baseAtk(c) };
// does c carry name n? (its current name, or the one its text always gives it: Harpie Lady 1 is a "Harpie Lady", A Legendary Ocean is "Umi")
const nameIs = (c, n) => name(c) === n || nameOff(c) === n;
/* An "Archfiend" card: the word in its name, or "(This card is always treated as an "Archfiend" card.)" (Summoned Skull, Axe of Despair,
 Shadow Tamer..., whose Goat names don't carry the word). One test for every "Archfiend" effect (2026-11-28, pool wave 1, P1c; goat-h01,
 goat-h03: five lists disagreed). isArchfiend: an Archfiend monster card. */
const ARCHFIEND_RE = /treated as an "Archfiend" card/i;
const isArchfiendCard = c => { if (!c) return false; const n = name(c); if (/Archfiend/.test(n)) return true; const d = D(c); return !!d && n === nameOff(c) && ARCHFIEND_RE.test(`${d.tx || ''} ${d.ps || ''}`); };
const isArchfiend = c => !!c && isMon(c) && isArchfiendCard(c);
const isUmi = c => nameIs(c, 'Umi');
const isBW = c => /^Blackwing/.test(name(c));
const isFrog = c => /frog/i.test(name(c));   // "Frog" cards include Unifrog (the word inside the name; 2026-11-28 audit)
const isHERO = c => /HERO/.test(name(c));
const isEHERO = c => /^Elemental HERO/.test(name(c));
/* Type and Attribute changes by a card's lasting effect (2026-11-28 audit, edison-11/goat-11): a static cont.race(g, src, c) or
 cont.attr(g, src, c) returns the new one for c, or null (Zombie World: "All monsters on the field and in the GYs become Zombie"; DNA
 Surgery / DNA Transplant: face-up monsters on the field become the declared Type / Attribute). The last one that applies wins. */
let TYPEDEPTH = 0;
function typeOver(c, k) {
  const g = c && c.g; if (!g || TYPEDEPTH || !c.id || !isMonD(D(c)) && !isTrapMon(c)) return null;
  // timestamp order, not board order (combination sweep; Netrep on DNA Surgery: the most recently resolved applies)
  TYPEDEPTH++; try { let v = null, t = -1; for (const [s, ct] of statics(g)) if (ct[k]) { const r = ct[k](g, s, c); if (r && upT(s) >= t) { v = r; t = upT(s); } } return v; } finally { TYPEDEPTH--; }
}
const attr = c => typeOver(c, 'attr') || (c && c.flags && c.flags.attrTo) || (isTrapMon(c) && c.flags.trapMon.a) || D(c).a || '';
/* Attributes a monster has now (2026-11-28 audit, E4b): its own, plus "while face-up on the field, this card is also X" (self.alsoAttr:
 Light and Darkness Dragon, Dark Simorgh; a continuous effect, so not while negated). isAttr(c, 'X'): it is X; notAttr(c, 'X'): a "non-X"
 monster, one with an Attribute other than X (Ally of Justice Catastor destroys Dark Simorgh: its ruling 3). Read by every literal Attribute
 check in the engine and the card files (codemod). */
function attrs(c) { const a = attr(c); const sc = c && SC(c), g = c && c.g, also = sc && sc.self && sc.self.alsoAttr;
  // a list (Doriado, Electrum: also WIND, WATER, FIRE, EARTH) stops once another effect changes their Attribute (Doriado ruling 4)
  if (also && g && c.zone === 'm' && faceUp(c) && !negd(g, c) && !(Array.isArray(also) && (typeOver(c, 'attr') || c.flags.attrTo))) { const out = [a, ...[].concat(also).filter(x => x !== a)]; return out; }
  return [a]; }
const isAttr = (c, A) => !!c && attrs(c).includes(A);
const notAttr = (c, A) => !!c && attrs(c).some(a => a !== A);
const race = c => typeOver(c, 'race') || (c && c.flags && c.flags.raceTo) || (isTrapMon(c) && c.flags.trapMon.r) || D(c).r || '';
/* Levels (2026-11-27, a player report: A Legendary Ocean didn't lower WATER Levels, so a Level 5 still needed a Tribute). A card knows its
 game (mk sets c.g, not enumerable, so it never travels in messages), and lv() applies ongoing Level effects the way stat() applies ATK:
 a face-up card's own self.lv(g, c) sets its Level (Morphtronic Scopen, Apocatequil), then every face-up cont.lv(g, src, c) adds to it
 (A Legendary Ocean, Stygian Dirge, Synchro Boost) for monsters face-up on the field, or in the hand when cont.lvHand is set. Never under 1. */
function lv(c) {
  let L = c.flags.lv || num(D(c).lv); const g = c.g;
  if (!g || !L || !(c.zone === 'hand' || (c.zone === 'm' && c.pos !== 'set'))) return L;
  if (c.zone === 'm' && !negd(g, c)) { const sc = SC(c); if (sc && sc.self && sc.self.lv) { const v = sc.self.lv(g, c); if (v) L = v; } }
  let d = 0; for (const [s, ct] of statics(g)) if (ct.lv && (c.zone === 'm' || ct.lvHand)) d += ct.lv(g, s, c) || 0;
  if (c.zone === 'm') for (const m of c.mods) if (m.lvd) d += m.lvd;   // Level changes by effects (lvAdd): they stack, not a new base
  return d ? Math.max(1, L + d) : L;
}
/* "Increase/reduce its Level by n" (2026-11-28 audit, E4b, edison-19 Level Eater: writing flags.lv = lv(t) - 1 made the result the new base,
 so A Legendary Ocean's -1 counted twice and Synchro Boost's +1 cancelled it). A Level mod, kept while face-up on the field; end: until the
 End Phase. */
function lvAdd(g, c, n, end) { addMod(g, c, { lvd: n, end: !!end }); g.seq++; }
/* c.flags.ownBaseAtk: the base ATK in c.flags.baseAtk comes from the card's own effect (Chimeratech Fortress Dragon's "its original ATK
 becomes 1000 x the materials"). While its effects are negated the printed ATK counts ("?" = 0), and dropOwnWhenNegated() makes that
 permanent (2026-11-27 audit: Chimeratech kept 3000 ATK under Skill Drain). */
// self.origAtk(c) / self.origDef(c): an original ATK/DEF the card's own effect sets (Gladiator Beast Laquari "its original ATK becomes 2100",
// Hoplomus' DEF 2400; pass2 edison-10), on the field, null when it doesn't apply
const origOwn = (c, k) => { const sc = c.zone === 'm' && SC(c), f = sc && sc.self && sc.self[k]; return f ? f(c) : null; };
function baseAtk0(c) { { const v = origOwn(c, 'origAtk'); if (v != null) return v; } if (c.flags.baseAtk != null && !(c.flags.ownBaseAtk && c.g && onField(c) && negd(c.g, c))) return c.flags.baseAtk; return num(D(c).atk); }
const baseDef0 = c => { const v = origOwn(c, 'origDef'); if (v != null) return v; if (c.flags.baseDef != null && !(c.flags.ownBaseAtk && c.g && onField(c) && negd(c.g, c))) return c.flags.baseDef; return num(D(c).def); };
/* "Switch the original ATK and DEF" (Ojama Country, cont.swapBase(g, src, c)): the switched values are the new original ATK and DEF (site
 ruling 5; 2026-11-28 audit, E4b, edison-19: Shrink on a switched Gene-Warped Warwolf halves 100, not 2000). Face-up monsters on the field. */
const baseSwapped = c => { const g = c.g; if (!g || c.zone !== 'm' || !faceUp(c) || g._bsw) return false; g._bsw = true; try { const st = statics(g); return !!st.swap && st.some(([s, ct]) => ct.swapBase && ct.swapBase(g, s, c)); } finally { g._bsw = false; } };
/* "its original ATK/DEF becomes X" (base mods: Alchemy Cycle, Triangle Power) is the original value every reader sees (Megamorph, Shrink,
 damage by original ATK), not only stat() and origStat (pool wave 2 final: Alchemy Cycle). Shrink's own halving is left to the stat layers:
 Shrink and Megamorph don't stack, the later one applies (Shrink site ruling). */
const isBased = m => m.base != null && !m.shrink;
const basedNow = c => c.zone === 'm' && c.pos !== 'set' && !!c.g && !c.g._bm && c.mods.some(isBased);
function baseMod(c, k) { const g = c.g; g._bm = true; try { return baseLayer(g, c, c.mods.some(m => isBased(m) && m.own) && negd(g, c), true)[k]; } finally { g._bm = false; } }
function baseAtk(c) { return basedNow(c) ? baseMod(c, 'atk') : baseSwapped(c) ? baseDef0(c) : baseAtk0(c); }
function baseDef(c) { return basedNow(c) ? baseMod(c, 'def') : baseSwapped(c) ? baseAtk0(c) : baseDef0(c); }
/* ---------- static effects (scripts' "self" and "cont") ----------
 A script can describe what is always true while its card is face-up:
   self: { piercing, directAttack, noBattleDestroy, noEffectDestroy, cantAttack, noAttackTarget, noBattleDamage,
           cantBeTargeted, unaffectedSpells, unaffectedTraps, atk(g,c), def(g,c) }  (each a value or a function (g,c))
   cont: { atk(g,src,c), def(g,src,c), grant(g,src,c,flag), forbid(g,src,action), dmg(g,src,p,n,o), negates(g,src,c), loc }
 cont works from the field (face-up), or from cont.loc ('gy'/'hand') when set; cont.lasting: true marks a cont that holds a lasting effect
 created when the card's effect resolved, which then applies from any zone (noteLasting). forbid() blocks actions:
 {type:'activate',c,eff,p}, {type:'ns',c,p}, {type:'set',c,p}, {type:'ss',c,p,how}, {type:'search',p}, {type:'attack',c},
 {type:'setST',c,p}, {type:'draw',p}, {type:'pos',c}. Temporary rules (g.rules) use the same forbid shape. */
function statics(g) {
  if (g._st && g._st.seq === g.seq && g._st.turn === g.turnNo && g._st.att === g.attempt) return g._st.list;
  const out = [];
  // a monster being summoned applies nothing until its summon succeeds (Jinzo ruling 1: Solemn Judgment and Horn of Heaven can negate
  // its summon; pass2 edison-s01): its summon negation window runs before its own continuous effects start
  // (cont.duringSummon: a lock that is about its own summon, the Egyptian Gods' "can't be negated")
  const summoning = c => !!g.attempt && g.attempt.cs.includes(c) && !(SC(c) && SC(c).cont && SC(c).cont.duringSummon);
  // a Continuous/Equip/Field card's lasting effects start once its activation has resolved (2026-11-28 audit, Rainbow Ruins site ruling 5:
  // "This card's effects are not applied until its activation is resolved"; Skill Drain or Gravity Bind with a chained MST)
  const onChain = c => g.activating === c || g.chain.some(L => L.c === c && L.cardAct);
  for (const c of allField(g)) { if (!faceUp(c) || summoning(c)) continue; const sc = SC(c); if (sc && sc.cont && (!sc.cont.loc || (sc.cont.loc === 'gy' && c.pendLeave)) && !(isMon(c) && c.flags.negated) && !(!sc.cont.loc && onChain(c))) out.push([c, sc.cont]); }
  for (const P of g.p) for (const z of ['gy', 'hand']) for (const c of P[z]) { const sc = SC(c); if (sc && sc.cont && sc.cont.loc === z) out.push([c, sc.cont]); }
  // lasting effects created when a card's effect resolved (cont.lasting, noteLasting): they apply wherever the card is now, banished under
  // Macro Cosmos or by D.D. Crow included, and not just while it sits in the GY (pool wave 1, P1a, edison-h13 R1: Kuriboh, Hanewata, Judgment
  // of the Pharaoh, Level Modulation, Reverse Trap, Rainbow Life, White Hole). The script's cont reads its own record on g to know when it ends.
  const lastingSet = new Set();
  if (g.lasting) for (const c of g.lasting) if (!out.some(([s]) => s === c)) { const sc = SC(c); if (sc && sc.cont && sc.cont.lasting) { out.push([c, sc.cont]); lastingSet.add(c); } }
  g._st = { seq: g.seq, turn: g.turnNo, att: g.attempt, list: out };
  // a face-up Spell/Trap whose effects are negated (Jinzo on Traps, flags.negated) stops applying its lasting effect too
  // (2026-11-26: Gravity Bind still stopped attacks under Jinzo). The unfiltered list is cached first, so negates() can read it.
  const nl = negLive(g, out);
  const prot = c => isST(c) && out.some(([s2, ct]) => s2 !== c && ct.protectST && ct.protectST(g, s2, c));
  const live = out.filter(([c]) => lastingSet.has(c) || prot(c) || !(onField(c) && (hardNeg(g, c) || out.some(([s2, ct]) => s2 !== c && ct.negates && !noNegate(c) && nl.has(s2) && ct.negates(g, s2, c)))));   // monsters too (Gora Turtle under Gorgon's Eye)
  g._st.list = live;
  live.swap = live.some(([, ct]) => ct.swapBase); live.lockZ = live.some(([, ct]) => ct.lockZones); live.setCtrl = live.some(([, ct]) => ct.setCtrl);   // fast paths
  return live;
}
/* "Negate the effects of monsters destroyed by battle" (pool wave 1, P1a, edison-h06 A; Dark Ruler Ha Des site rulings 2 and 3 and the
 archive: effects that activate after damage calculation, in the Damage Step and in the GY, Flip effects included, are negated; EDOPro at
 EVENT_BATTLED). Applied at the end of damage calculation to every monster marked for destruction (battleDoomed), before the afterCalc
 event, so its Flip and after-damage-calculation effects never activate (D.D. Warrior Lady, Man-Eater Bug, Morphing Jar). Sources, read
 for every victim before any is negated (two Ha Des that destroy each other): the killer's own self.negKill(g, killer, victim) while it
 is face-up and not negated (Dark Balter, Dark Lucius, Guardian Baou, the Element monsters), and any static cont.negKill(g, src, victim,
 killer) (Dark Ruler Ha Des, Wicked-Breaking Flamberge - Baou). The victim stays negated on the field, and its effects can't be activated
 in the zone it is sent to until it leaves it (Ha Des rulings 4, 5, 7). A monster a replacement saves isn't destroyed, so it isn't negated
 (Ha Des ruling 8: Relinquished with Sangan). */
// o.fieldOnly: the negation applies on the field only, not to effects that activate in the GY (Element monsters when the destroyed monster
// is the only EARTH one: Element Soldier ruling 2, Giant Rat; pool wave 1, pass 2)
function negKill(g, v, o = {}) {
  if (!v || v.flags.negKilled || v.flags.negKillVisit) return; const at = v.moved;
  if (onField(v)) { v.flags.negKilled = true; v.flags.negated = true; if (o.fieldOnly) v.flags.negKillField = true; } else v.flags.negKillVisit = true;
  g.seq++; log(g, `${D(v).n}'s effects are negated.`);
  addRule(g, (g2, a) => a.type === 'activate' && a.c === v && ((v.moved === at && !!v.flags.negKilled) || !!v.flags.negKillVisit) && !(o.fieldOnly && a.eff && a.eff.loc === 'gy'), { L: null });
}
function unNegKill(g, v) { if (v.flags.negKilled) { delete v.flags.negKilled; delete v.flags.negKillField; delete v.flags.negated; g.seq++; } }
// which victims a negKill source would negate: [v, killer, 'fieldOnly' or true]
function negKillHits(g, victims) {
  const hits = [];
  for (const [v, k] of victims) { if (!onField(v) || !v.flags.battleDoomed) continue;
    const sk = k && onField(k) && faceUp(k) && !negd(g, k) && SC(k), f = sk && sk.self && sk.self.negKill;
    let r = (f && f(g, k, v)) || false;
    if (r === 'fieldOnly' && statics(g).some(([s2, ct]) => ct.negKill && ct.negKill(g, s2, v, k))) r = true;
    if (!r && statics(g).some(([s2, ct]) => ct.negKill && ct.negKill(g, s2, v, k))) r = true;
    if (r) hits.push([v, k, r]); }
  return hits;
}
/* "Destroyed instead" replacements of a monster a negKill source would negate are applied first, before it is negated (Ha Des ruling 8 and
 Heavy Mech Support Platform ruling 5: Relinquished keeps Sangan's replacement, Reflect Bounder saved by Mech still destroys itself; pool wave
 1, pass 2). Returns the replacement answers given, for the monsters still to be destroyed. */
function* negKillSweep(g, victims) {
  const hits = negKillHits(g, victims); if (!hits.length) return null;
  const vs = victims.filter(([v]) => onField(v) && v.flags.battleDoomed).map(([v]) => v), hv = hits.map(([v]) => v);
  const prev = g.replPlan, plan = yield* askReplace(g, hv, { battle: true, killerOf: v => (victims.find(([x]) => x === v) || [])[1] });
  g.replPlan = plan;
  try {
    for (const [v, k, r] of hits) {
      v.flags.battleDoomed = false;
      if (onField(v) && replaced(g, v, { battle: true, killer: k, batch: vs })) continue;
      v.flags.battleDoomed = true; negKill(g, v, { fieldOnly: r === 'fieldOnly' });
    }
  } finally { g.replPlan = prev; }
  return plan;
}
/* A card whose effect created a lasting effect (its script's cont.lasting) is noted on g when that effect resolves, as a chain link or a
 no-chain step; statics() then applies its cont from any zone. */
function noteLasting(g, c) { const sc = SC(c); if (!sc || !sc.cont || !sc.cont.lasting) return; const a = g.lasting || (g.lasting = []); if (!a.includes(c)) { a.push(c); g.seq++; } }
/* Which continuous negators apply (2026-11-28 audit, Skill Drain site ruling: "VS. Jinzo: Whichever card was face-up first applies its
 effect"; Goat Netrep on Royal Decree: Skill Drain face-up, Jinzo summoned, then Royal Decree: Decree negates Skill Drain, so Jinzo applies
 and negates both). A negator that arrives while another one that negates it applies never applies; one that arrives free applies and
 switches off what it negates; a negator whose negator stopped applying comes back. g.negLive remembers the state between looks, keyed by
 the card's visit (c.moved), so the order the cards became face-up decides. Returns the set of negators that apply. */
function negLive(g, out) {
  const negs = out.filter(([c, ct]) => ct.negates), st = g.negLive || (g.negLive = {}), key = c => (c.moved || 0) + ':' + c.zone;
  const cur = new Set(negs.map(([c]) => String(c.u)));
  for (const u of Object.keys(st)) if (!cur.has(u)) delete st[u];
  const by = (c) => negs.filter(([s, ct]) => s !== c && st[s.u] && st[s.u].live && ct.negates(g, s, c));
  const fresh = negs.filter(([c]) => !st[c.u] || st[c.u].k !== key(c)).sort((a, b) => (a[0].moved || 0) - (b[0].moved || 0) || a[0].u - b[0].u);
  for (const [c] of fresh) { st[c.u] = { k: key(c), live: false }; st[c.u].live = !hardNeg(g, c) && !by(c).length; }
  for (let i = 0; i < 6; i++) { let ch = false;
    for (const [c] of negs) { const v = !hardNeg(g, c) && !by(c).length; if (v !== st[c.u].live) { st[c.u].live = v; ch = true; } }
    if (!ch) break; }
  return new Set(negs.filter(([c]) => st[c.u].live).map(([c]) => c));
}
/* Negations that aren't a face-up card's lasting effect: c.flags.negated, and Trap Stun's "Negate all other Trap effects on the field this
 turn" (2026-11-28 audit: it only stopped Trap activations, so face-up Gravity Bind and Skill Drain kept applying; Edison ruling: "This
 effect does not prevent Trap Cards from being activated", they are negated on the field). */
const ruleNeg = (g, c) => g.trapStun === g.turnNo && g.trapStunU !== c.u && onField(c) && isTrap(c);
// self.noNegate: "This card's activation and effect can't be negated" (Amplifier; pool wave 1, pass 2)
const noNegate = c => { const sc = SC(c); return !!(sc && sc.self && sc.self.noNegate); };
const hardNeg = (g, c) => !noNegate(c) && (!!c.flags.negated || ruleNeg(g, c));
// what negates c now: 'flag', 'rule', a static's source card, or null (resolveChain keeps it for a link whose card leaves: Jinzo ruling)
/* cont.protectST(g, src, c): the activation and effects of Spell/Trap c can't be negated (Splendid Venus: "Spell/Trap Cards activated on
 your field"; pool wave 2, edison-m38) */
const protectedST = (g, c) => !!c && isST(c) && statics(g).some(([s, ct]) => s !== c && ct.protectST && !hardNeg(g, s) && ct.protectST(g, s, c));
function negSource(g, c) { if (noNegate(c) || protectedST(g, c)) return null; if (c.flags.negated) return 'flag'; if (ruleNeg(g, c)) return 'rule'; for (const [s, ct] of statics(g)) if (ct.negates && s !== c && ct.negates(g, s, c)) return s; return null; }
/* A monster negated only by negators whose rulings let it still activate its effects (cont.actOk: Skill Drain, site ruling "Face-up Effect
 Monsters may still activate their effects and pay costs"; Gladiator Beast tag outs, Cyber Valley, Doomcaliber Knight, Silverwind): an
 effect with a cost can be activated, and resolves negated if the monster is still face-up on the field then (resolveChain). Effects
 without a cost would only resolve negated, so they stay off. Morphtronic "While in Attack/Defense Position" effects can't be activated:
 those effects are what is negated (Boomboxen, Celfon, Radion site rulings). 2026-11-28 audit, findings edison-11/12/19. */
const POSFX_RE = /While in (?:Attack|Defense|face-up (?:Attack|Defense)) Position/i;
function negActAllowed(g, c, eff) {
  // a mandatory trigger activates too and resolves negated (the same site ruling; EDOPro): it still makes its chain link (2026-11-28 audit,
  // E3b). "Does not start a chain" self-rules (Cloudians) are the continuous effect itself, which Skill Drain stops.
  const mandTrig = eff && eff.type === 'trig' && eff.mand && !eff.noChain && !eff.rule && (eff.loc || 'm') === 'm';
  // eff.negAct: a cost-less effect its own rulings say is activated under Skill Drain (Silverwind ruling 2, BLS - Envoy Goat ruling 4)
  // (combination sweep: Forbidden Chalice, Fiendish Chain, Plasma, Alien Mars "negate the effects" too; the Chalice ruling lets Lonefire pay)
  if (!eff || (!eff.cost && !mandTrig && !eff.negAct) || ruleNeg(g, c) || (c.flags.negated && !c.flags.negCostOk && !c.flags.negActOk) || POSFX_RE.test(D(c).ps || D(c).tx || '')) return false;
  let any = false; for (const [s, ct] of statics(g)) if (negsOn(g, s, ct, c)) { if (ct.noAct) return false; any = true; }
  return any || !!c.flags.negCostOk;
}
let NEGDEPTH = 0;
/* A negator doesn't reach a face-up monster that was already unaffected by its kind when it started applying: "Skill Drain, but only if
 Skill Drain was activated while this card's effect was already applying" doesn't negate Wildheart (its ruling 7; pool wave 1, P2a). Only
 the monster's own unaffected flag, so no recursion into has(). */
const negBlocked = (s, c) => c.zone === 'm' && faceUp(c) && !!SC(c) && !!SC(c).self && ((isTrap(s) && SC(c).self.unaffectedTraps === true) || (isSpell(s) && SC(c).self.unaffectedSpells === true)) && upT(c) < upT(s);
const negsOn = (g, s, ct, c) => ct.negates && s !== c && !noNegate(c) && ct.negates(g, s, c) && !negBlocked(s, c);
function negd(g, c) { // is this card's effect negated right now?
  if (c && isST(c) && NEGDEPTH === 0 && protectedST(g, c)) return false;
  if (hardNeg(g, c)) return true;
  if (NEGDEPTH > 2) return false; NEGDEPTH++;
  try { for (const [s, ct] of statics(g)) if (negsOn(g, s, ct, c)) return true; } finally { NEGDEPTH--; }
  return false;
}
/* self.lasting lists the self flags that an already resolved effect gave (Gear Golem's direct attack, Yaichi's and Kamon's "can't declare
 an attack this turn"): later negation doesn't switch them off (2026-11-28 audit; Gear Golem ruling 3, Yaichi/Kamon ruling 8). */
function has(g, c, flag) {
  const sc = SC(c);
  // like statics(): a Continuous/Equip/Field card's self flags wait for its own activation to resolve (Rainbow Ruins ruling 5: MST chained
  // to its activation destroys it; pass2 edison-16)
  if (sc && sc.self && sc.self[flag] != null && onField(c) && faceUp(c) && !(isST(c) && g.chain.some(L => L.c === c && L.cardAct)) && (!negd(g, c) || (sc.self.lasting && sc.self.lasting.includes(flag)))) { const v = sc.self[flag]; if (typeof v === 'function' ? v(g, c) : v) return true; }
  if (c.flags[flag]) return true;
  for (const [s, ct] of statics(g)) if (ct.grant && ct.grant(g, s, c, flag)) return true;
  return false;
}
/* "Unaffected by" (pool wave 1, P1a, edison-h04 and the h-wave findings): a face-up monster on the field that is unaffected by an effect
 ignores all of it, not only its destruction: stat changes, moves, control, position changes, continuous locks and costs (Deepsea Warrior
 rulings 2 to 8, Wildheart rulings 1 to 5, Guardian Kay'est with Creature Swap, Silent Swordsman LV5 archive ruling 1). It can still be
 targeted (Wildheart ruling 1), and what affects the player or the damage still applies (Waboku, Threatening Roar: Wildheart rulings 6 and
 the list). src is the card whose effect it is, by its controller. Sources:
   self/granted flags: unaffectedSpells (any Spell), unaffectedTraps (any Trap);
   self.unaffected(g, c, src, by) and cont.unaffected(g, s, c, src, by): any other rule (your opponent's Spells: Silent Swordsman LV5;
   your opponent's monster effects: Lone Wolf; Spells, Traps and other Effect Monsters: Vennominaga).
 A card is never unaffected by its own effects. */
function unaffBy(g, c, src, by) {
  if (!c || !src || src === c || c.zone !== 'm' || !faceUp(c) || g._unaff) return false;
  // a monster the resolving card itself just Special Summoned wasn't on the field when it was activated, so that card's follow-up affects it
  // (Celestial Transformation ruling 4: The Agent of Force - Mars is still halved; pool wave 2, edison-m06)
  if (g.ssBatch && g.resolvingL === g.ssBatch.L && g.resolvingL && src === g.resolvingL.c && g.ssBatch.cs.includes(c)) return false;
  if (by == null) by = onField(src) ? src.ctrl : src.owner;
  g._unaff = true;
  try {
    // a monster card equipped as an Equip Card is a Spell (Armored Cybern on a Cyber Twin under Pole Position; pool wave 1, pass 2)
    if ((isSpell(src) || (src.zone === 'st' && !!src.equipTo && isMon(src))) && has(g, c, 'unaffectedSpells')) return true;
    if (isTrap(src) && has(g, c, 'unaffectedTraps')) return true;
    const sc = SC(c); if (sc && sc.self && sc.self.unaffected && !negd(g, c) && sc.self.unaffected(g, c, src, by)) return true;
    for (const [s2, ct] of statics(g)) if (ct.unaffected && ct.unaffected(g, s2, c, src, by)) return true;
    return false;
  } finally { g._unaff = false; }
}
// the effect resolving now (its card and controller), for checks made inside a script's res
const unaffNow = (g, c) => !!g.resolvingL && !g.resolvingL.noUnaff && unaffBy(g, c, g.resolvingL.c, g.resolvingL.p);
/* "You can only control 1 face-up X" / "There can only be 1 X (monster) on the field" (2026-11-28 audit, edison-20 Grandmaster, edison-16
 Earthbound Immortals): read from a monster's text. Only face-up ones count (Grandmaster PS: "1 face-up"; Aslla piscu site ruling: a Set one
 is fine), so a summon or Flip Summon that would make a second one face-up can't happen, and one turned face-up by an effect while another
 is face-up is destroyed by the rule (uniqSweep; not "by its own effect", so Aslla piscu's effect still activates). A quoted name followed
 by "monster" is an archetype. */
const uniqMemo = new Map();
function uniqOf(c) {
  const d = D(c); if (!isMonD(d)) return null; if (uniqMemo.has(d.n)) return uniqMemo.get(d.n);
  const t = String(d.ps || '') + ' ' + String(d.tx || ''); let u = null;
  let m = /You can only control 1 (?:face-up )?"([^"]+)"( monster)?/i.exec(t), side = 'own';
  if (!m) { m = /There can only be 1 (?:face-up )?"([^"]+)"( monster)? on the field/i.exec(t); side = 'field'; }
  if (m) { const n = m[1], arch = !!m[2]; u = { side, match: x => isMon(x) && (arch ? name(x).includes(n) : name(x) === n) }; }
  uniqMemo.set(d.n, u); return u;
}
function uniqBlocked(g, a) {
  if (!['ns', 'ss', 'flip'].includes(a.type) || !a.c || !a.c.id || (a.type === 'ss' && a.pos === 'set')) return false;
  const u = uniqOf(a.c); if (!u) return false; const p = a.p != null ? a.p : a.c.ctrl;
  return fieldMons(g).some(x => x !== a.c && faceUp(x) && u.match(x) && (u.side === 'field' || x.ctrl === p) && !uniqOff(g, x));
}
// Goat: Skill Drain lifts Gravekeeper's Chief's "only 1" (Netrep: with Skill Drain gone, one of 2 face-up Chiefs is sent to the GY; pool
// wave 1, P2d, goat-h04), so a negated Chief doesn't count
const uniqOff = (g, x) => FMT === 'goat' && D(x).n === "Gravekeeper's Chief" && negd(g, x);
function uniqSweep(g) {
  if (g.uqBusy) return; const ms = fieldMons(g).filter(x => faceUp(x) && uniqOf(x)); if (ms.length < 2) return;
  g.uqBusy = true;
  try { const kill = [];
    // a monster flipped face-up by an attack is checked after damage calculation (Amazoness Tiger ruling; pool review goat-h01)
    const held = c => g.inDS && g.battle && g.battle.flipped === c && !g.dsCalcDone;
    for (const c of ms) { if (held(c)) continue; const u = uniqOf(c); const same = ms.filter(x => u.match(x) && (u.side === 'field' || x.ctrl === c.ctrl) && !uniqOff(g, x)).sort((a, b) => (a.flags.upAt || a.moved || 0) - (b.flags.upAt || b.moved || 0));
      if (same.length > 1 && same[0] !== c && !kill.includes(c)) kill.push(c); }
    if (kill.length) { log(g, `Only one ${kill.map(name).join(', ')} can be face-up.`); destroy(g, kill, { rule: true }); } }
  finally { g.uqBusy = false; }
}
function forbid(g, a) {
  if (a.type === 'activate' && a.cardAct == null && a.c && a.eff) a = { ...a, cardAct: isCardAct(a.c, a.eff) };   // the one Spell/Trap Card activation test (isCardAct), whoever asks
  if (a.type === 'setST' && g.coldWave) return true;   // Cold Wave: nobody can play or Set Spells/Traps (Toy Magician, Spell Calling)
  if (a.type === 'ss' && ssLimited(g, a)) return true;
  if (a.type === 'ss' && a.c && a.c.id && D(a.c) && !a.proc) { const sc = SC(a.c); if (sc && sc.self && sc.self.ssCond && !sc.self.ssCond(g, a.c, a.p, a)) return true; }
  if (uniqBlocked(g, a)) return true;
  const am = a.c && a.c.zone === 'm' && faceUp(a.c) ? a.c : null;   // a face-up monster ignores the locks of cards it is unaffected by (Deepsea Warrior ruling 4)
  for (const [s, ct] of statics(g)) if (ct.forbid && !(a.type === 'ss' && g.ssBatch && g.ssBatch.cs.includes(s)) && ct.forbid(g, s, a) && !(am && unaffBy(g, am, s, s.ctrl))) return true;
  for (const r of g.rules) if (!(r.L && r.L.actNegated) && !(a.inCond && legacyLock(r)) && r.forbid(g, a)) return true;   // a lock from an activation that was negated is gone
  return false;
}
/* The older per-card summon locks card files still install as permanent rules (their LOCKS tables, full-07's f07Rule, batch-1's hub)
 test the moment of the summon (the enabling Spell face-up, a link resolving), which an effect's activation condition can't see yet. A
 cond's summonability check (ssable, a.inCond) leaves the permanent rules out: the engine's own summoning conditions (ssLimited, read from
 the text) apply there, and the rules still apply when it resolves. Locks with an end (this turn) or from an activation still count. */
const legacyLock = r => r.end == null && r.startOf == null && r.sbOf == null && !r.L;
/* The stat layer order (2026-11-28 audit, fixer M; Shrink rulings 4, 5, 8, 10, Gishilnodon rulings 2 and 3, Black Rose Dragon ruling 5,
 Ojama Country ruling 6/7 with Curse of Anubis, Lily and Cipher Soldier vs Mirror Wall, EDOPro's SET_BASE / SET / UPDATE layers):
 1. Original values: the printed (or own) original ATK/DEF, then "switch the original ATK and DEF" (cont.swapBase) and "its original ATK/DEF
    becomes X" (base mods: Shrink, Curse of Anubis) in the order they started applying.
 2. Current values: every change in timestamp order. A "becomes X" (set mods, cont.atkSet: Megamorph) replaces what came before it, later
    gains and losses add on top; Mirror Wall halves the value under it while its wall is on the field and not negated. A continuous effect
    (cont.atk, self.atk, the built-in gains) counts from when it started applying to the monster: the later of its card's and the monster's
    arrival or turning face-up (self.calcGain: a "during damage calculation" gain, from the start of damage calculation). Shrink's new
    original ATK also drops current-ATK sets older than it (ruling 8: Limiter Removal, ruling 4: Megamorph), not gains (ruling 5).
 g.clk is the clock: arrivals (c.at), flips face-up (c.upClk), a Continuous/Equip/Field card's resolved activation (c.actClk), mods (m.t). */
const tick = g => (g.clk = (g.clk || 0) + 1);
const upT = c => Math.max(c.at || 0, c.upClk || 0, c.actClk || 0);
function swapSrc(c) { const g = c.g; if (!g || c.zone !== 'm' || !faceUp(c) || g._bsw) return null; g._bsw = true; try { const st = statics(g); if (!st.swap) return null; const e = st.find(([s, ct]) => ct.swapBase && ct.swapBase(g, s, c)); return e ? e[0] : null; } finally { g._bsw = false; } }
function baseLayer(g, c, neg, noShrink) {
  let A = baseAtk0(c), Dv = baseDef0(c); const ops = [];
  c.mods.forEach((m, i) => { if (m.base != null && !(m.own && neg) && !(noShrink && m.shrink)) ops.push({ t: m.t || 0, i, m }); });
  const sw = swapSrc(c); if (sw) ops.push({ t: Math.max(upT(sw), upT(c)), i: -1, swap: true });
  ops.sort((x, y) => x.t - y.t || x.i - y.i);
  let shrinkT = -1;
  for (const o of ops) { if (o.swap) { [A, Dv] = [Dv, A]; continue; } const m = o.m;
    if (m.which === 'atk' || m.which === 'both') A = m.base; if (m.which === 'def' || m.which === 'both') Dv = m.base;
    if (m.shrink && m.which !== 'def') shrinkT = Math.max(shrinkT, o.t); }
  return { atk: A, def: Dv, shrinkT, based: { atk: ops.some(o => o.m && (o.m.which === 'atk' || o.m.which === 'both')), def: ops.some(o => o.m && (o.m.which === 'def' || o.m.which === 'both')) } };
}
const mwLive = (g, m) => { const w = allField(g).find(x => x.u === m.mw); return !!w && faceUp(w) && !negd(g, w); };
function stat(g, c, which) { // current ATK or DEF
  const d = D(c); let v = which === 'atk' ? baseAtk(c) : baseDef(c);
  if (c.flags.tokAtk != null) v = c.flags.tokAtk;
  if (!onField(c) || !faceUp(c) || c.zone !== 'm') return v;
  const nm = d.n, neg = negd(g, c), bl = baseLayer(g, c, neg);
  if (c.flags.tokAtk == null || bl.based[which]) v = bl[which];
  const shrinkT = which === 'atk' ? bl.shrinkT : -1, tc = upT(c), es = [];
  const sc = SC(c); if (!neg && sc && sc.self && sc.self[which]) { const n = sc.self[which](g, c) || 0; if (n) es.push({ t: sc.self.calcGain && g.calcNow ? (g.calcT || tc) : tc, add: n }); }
  for (const [s, ct] of statics(g)) {
    if (ct[which]) { const n = ct[which](g, s, c) || 0; if (n && !unaffBy(g, c, s, s.ctrl)) es.push({ t: Math.max(upT(s), tc), add: n }); }
    const sf = ct[which + 'Set']; if (sf) { const n = sf(g, s, c); if (n != null && !unaffBy(g, c, s, s.ctrl)) es.push({ t: Math.max(upT(s), tc), set: n }); }
  }
  if (!neg) {
    if (nm === 'Colossal Fighter' && which === 'atk') es.push({ t: tc, add: 100 * allCards(g, 'gy').filter(x => isMon(x) && race(x) === 'Warrior').length });
    if (nm === 'Elemental HERO Absolute Zero' && which === 'atk') es.push({ t: tc, add: 500 * fieldMons(g).filter(x => faceUp(x) && isAttr(x, 'WATER') && name(x) !== 'Elemental HERO Absolute Zero').length });   // no other Absolute Zero (archive)
    if (nm === 'Tragoedia') es.push({ t: tc, add: 600 * g.p[c.ctrl].hand.length });
  }
  for (const m of c.mods) { if (m.base != null || (m.own && neg) || (m.calc && !g.calcNow)) continue; const t = m.t || 0;
    // m.whileEq: only while that card stays equipped to this monster (Armored Cybern ruling 3: the ATK it took comes back when it leaves)
    if (m.whileEq && !allField(g).some(x => x.u === m.whileEq.u && x.moved === m.whileEq.mv && x.equipTo === c.u)) continue;
    if (m.half && (m.which === which || m.which === 'both')) { if (!m.mw || mwLive(g, m)) es.push({ t, half: true }); }
    else if (m.set != null && (m.which === which || m.which === 'both')) es.push({ t, set: m.set });
    else if (m[which]) es.push({ t, add: m[which] }); }
  es.sort((x, y) => x.t - y.t);   // stable: mods keep their order
  // "all effects that add or subtract ATK or DEF are reversed" (cont.reverseAdd: Reverse Trap; sets, doubles and halves are not, its
  // ruling 1; pool wave 1, pass 2)
  const rev = statics(g).some(([s, ct]) => ct.reverseAdd && ct.reverseAdd(g, s, c) && !unaffBy(g, c, s, s.ctrl));
  for (const e of es) { if (e.set != null) { if (e.t >= shrinkT) v = e.set; } else if (e.half) v = Math.floor(Math.max(0, v) / 2); else v += rev ? -e.add : e.add; }
  return Math.max(0, v);
}
/* The original ATK/DEF after "switch" and "becomes" effects (the base stat() starts from): a Token's or Trap Monster's own value, Shrink's
 halved original, Ojama Country's switch (Reverse Trap reverses only what was added to this; pool wave 1, P2c, edison-h17). */
function origStat(g, c, which) {
  let v = which === 'atk' ? baseAtk(c) : baseDef(c);
  if (c.flags.tokAtk != null) v = c.flags.tokAtk;
  if (!onField(c) || !faceUp(c) || c.zone !== 'm') return v;
  const bl = baseLayer(g, c, negd(g, c));
  return c.flags.tokAtk == null || bl.based[which] ? bl[which] : v;
}
// would effect damage to p be turned into a LP gain (cont.dmgGain: Rainbow Life, Prime Material Dragon)? (Barrel Behind the Door ruling 4)
const dmgBecomesGain = (g, p) => statics(g).some(([s, ct]) => ct.dmgGain && ct.dmgGain(g, s, p));
E.atk = (g, c) => stat(g, c, 'atk'); E.def = (g, c) => stat(g, c, 'def');
E.name = name; E.data = D; E.lv = lv; E.onField = onField;

/* ---------- zones ---------- */
function allCards(g, zone) { const out = []; for (const P of g.p) { const a = P[zone]; if (Array.isArray(a)) for (const c of a) if (c) out.push(c); else if (a) out.push(a); } return out; }
const fieldMons = g => [...g.p[0].m, ...g.p[1].m].filter(Boolean);
const monsOf = (g, p) => g.p[p].m.filter(Boolean);
const stOf = (g, p) => [...g.p[p].st.filter(Boolean), ...(g.p[p].fz ? [g.p[p].fz] : [])];
const fieldOf = (g, p) => [...monsOf(g, p), ...stOf(g, p)];
const allField = g => [...fieldOf(g, 0), ...fieldOf(g, 1)];
/* Monster Zones a face-up card locks (cont.lockZones(g, src) -> { p, zs }: Ojama King, Ojama Knight; 2026-11-28 audit, E4b, edison-19 and
 goat-05): real zones, not a monster count, so a Fusion that frees zones still works and a zone freed later is usable. */
function lockedM(g, p) { let out = null; const st = statics(g); if (!st.lockZ) return null; for (const [s, ct] of st) if (ct.lockZones) for (const z of [].concat(ct.lockZones(g, s) || [])) if (z.p === p && z.zs.length) { out = out || new Set(); for (const i of z.zs) out.add(i); } return out; }
const freeM = (g, p) => { const lk = lockedM(g, p); return g.p[p].m.findIndex((z, i) => !z && !(lk && lk.has(i))); };
// a Trap Monster's Spell & Trap Zone stays taken (Embodiment of Apophis ruling 1)
const heldST = (g, p) => [...g.p[0].m, ...g.p[1].m].filter(x => isTrapMon(x) && x.flags.trapMon.p === p).map(x => x.flags.trapMon.zi);
const freeST = (g, p) => { const h = heldST(g, p); return g.p[p].st.findIndex((z, i) => !z && !h.includes(i)); };
const nFreeM = (g, p) => { const lk = lockedM(g, p); return g.p[p].m.filter((z, i) => !z && !(lk && lk.has(i))).length; };
E.fieldOf = fieldOf; E.monsOf = monsOf;

function mk(g, id, owner) { const c = { u: g.nextU++, id, owner, ctrl: owner, zone: 'deck', pos: null, mods: [], flags: {}, used: {}, attacks: 0 }; Object.defineProperty(c, 'g', { value: g }); return c; }
function detach(g, c) {
  if (c.zone === 'm' || c.zone === 'st') { const a = g.p[c.ctrl][c.zone]; const i = a.indexOf(c); if (i >= 0) a[i] = null; }
  else if (c.zone === 'fz') { if (g.p[c.ctrl].fz === c) g.p[c.ctrl].fz = null; }
  else if (g.p[c.owner][c.zone]) { const a = g.p[c.owner][c.zone]; const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); }
}
function snap(g, c) { return { effMon: isEffectMon(c), name: name(c), batk: baseAtk(c), bdef: baseDef(c), atk: onField(c) ? stat(g, c, 'atk') : baseAtk(c), def: onField(c) ? stat(g, c, 'def') : num(D(c).def), attr: attr(c), attrs: attrs(c), lv: lv(c), race: race(c), pos: c.pos, ctrl: c.ctrl, faceUp: faceUp(c), mon: isMon(c), negd: onField(c) && faceUp(c) ? negd(g, c) : false, equipTo: c.equipTo || null, flags: c.flags }; }
/* Move a card. to: hand, deck (shuffled in), deckTop, gy, ban, extra, m, st, fz. o: {reason, by (player), destroyed, battle, killer, ctrl, pos, zi, group, faceDown} */
function move(g, c, to, o = {}) {
  // who moves it: an effect move carries the player whose effect it is, the resolving link's controller (or the player paying a cost),
  // never the turn player by default (2026-11-28 audit, goat-11 and goat-s01: Despair from the Dark, Regenerating Mummy off Morphing Jar)
  if (o.by == null && !o.battle && (o.destroyed || ['effect', 'discard', 'cost', 'tribute'].includes(o.reason))) { const b = g.resolvingL ? g.resolvingL.p : g.inCost && g.costP != null ? g.costP : null; if (b != null) o = { ...o, by: b }; }
  // a monster sent from the field to the GY as the cost of an effect whose text Tributes is Tributed (2026-11-28 audit: about 50 scripts
  // paid "Tribute 1 monster" as a plain cost move, so "if this card is Tributed" cards and the Tribute rules never saw it)
  if (o.reason === 'cost' && g.inCost && to === 'gy' && c.zone === 'm' && g.costEff && costTributes(g.costEff.c, g.costEff.eff)) o = { ...o, reason: 'tribute' };
  // a hand win (Exodia) is checked once the effect adding the card has resolved (2026-11-27 audit, Graceful Charity ruling: drawing the
  // last pieces, "you must discard 2 cards before a victory can be declared"); a draw outside an effect checks at once
  // "Neither player can add cards from their Deck to their hand except by drawing" (Thunder King Rai-Oh, Deck Lockdown): every Deck-to-hand
  // move by an effect asks the search forbid, not only search() (2026-11-28 audit, edison-15: Crystal Seer and other excavations)
  // o.lockedToGY: the card's rulings send the card to the GY instead (Crystal Seer, Power Tool Dragon ruling 2, Magical Merchant; fixer E4d)
  if (to === 'hand' && c.zone === 'deck' && o.reason !== 'draw' && forbid(g, { type: 'search', p: c.owner, c })) {
    if (o.lockedToGY) { log(g, `Cards can\u2019t be added from the Deck right now: ${name(c)} is sent to the GY.`); return move(g, c, 'gy', { ...o, reason: 'effect', lockedToGY: false }); }
    log(g, 'Cards can\u2019t be added from the Deck right now.'); return null; }
  if (to === 'hand' && !o._hw) { const r = move(g, c, to, { ...o, _hw: true }); if (g.resolvingL) (g.hwPend || (g.hwPend = [])).push(c.owner); else handWin(g, c.owner); return r; }
  const from = c.zone, wasField = onField(c), s = wasField ? snap(g, c) : null, prevCtrl = c.ctrl;
  if (from === 'gone') return null;
  c.left = s && { name: s.name, race: s.race, attr: s.attr, attrs: s.attrs, batk: s.batk, bdef: s.bdef };   // read by was()
  // an effect can't move a face-up monster unaffected by it (bounce, banish, send: Deepsea Warrior rulings, Wildheart and Return from the
  // Different Dimension; pool wave 1, P1a). Destructions passed destroy()'s own check; costs, rules and battle aren't effects.
  if (o.reason === 'effect' && !o.destroyed && !o.rule && from === 'm' && faceUp(c) && (o.src ? unaffBy(g, c, o.src, o.by) : unaffNow(g, c))) { log(g, `${name(c)} is unaffected.`); if (to === 'ban') notMoved(g, c, 'ban'); return null; }
  // a resolved Normal/Quick-Play Spell or Normal/Counter Trap waiting to leave at the end of the chain (pendLeave) is already treated as
  // gone: only a destruction (or its own leave) moves it (2026-11-28 audit: Giant Trunade "non-continuous cards chained to this are not
  // returned to the hand", Raiza site ruling 1; Heavy Storm and Dust Tornado still destroy it)
  if (c.pendLeave && !o.destroyed && to !== 'gy') return null;
  // a card in a GY an effect can't move (Goat Necrovalley: "Negate any card effect that would move a card in the Graveyard to a different
  // place"; not a cost, not the card's own effect from the GY: Sinister Serpent): static cont.gyHold(g, src, c, to, o)
  if (from === 'gy' && to !== 'gy' && !g.inCost && g.resolvingL) for (const [s2, ct] of statics(g)) if (ct.gyHold && ct.gyHold(g, s2, c, to, o)) { log(g, `${D(s2).n} kept ${D(c).n} in the GY.`); return null; }
  c.pendLeave = false;
  /* One order for every "instead" (pool wave 1, P1b, goat-h04 and edison-h10/18/20/24: Samsara and Ritual of Destruction moved the card on
  after it reached the GY, Grave Protector and Storm Caller ran as destroy replacements that a Banisher, a Lesser Fiend or a card's own
  banish then overrode). The card never touches the GY, so nothing "sent to the GY" happens:
   1. static cont.ritualRedirect for a Ritual Summon's Tributes (Samsara: beats Banisher of the Light and Dark Magician of Chaos, its rulings);
   2. the card's own "if it leaves the field, banish it instead" (flags.banishOnLeave, self.banishLeave; Dark Magician of Chaos, Exodius,
      Plaguespreader): not a move within the field (an equip to a Spell & Trap or Field Zone isn't leaving: Exodius and Relinquished, archive);
   3. destroyed by battle: static cont.battleRedirect (Grave Protector: Deck; Ritual of Destruction: top of the Deck), unless a banish-instead
      static applies (Banisher with Grave Protector: banished, ruling 5); they beat Dark Magician of Chaos's and Lesser Fiend's battle banish
      (Grave Protector ruling 3);
   4. that battle banish (o.battleBanish, flags.bkBanish);
   5. self.gyToDeckTop (Archlord Kristya: not face-down, not under Skill Drain, still under Macro Cosmos, rulings 3 to 6);
   6. static cont.gyBan (Macro Cosmos, Dimensional Fissure, Banisher of the Light/Radiance).
  Storm Caller and the Crystal Beasts are optional choices made before this move (replaceAsk). Imperial Iron Wall stops a banish (site
  ruling: "Imperial Iron Wall trumps the effect of Macro Cosmos"), and then the card goes to the GY. */
  const inField = ['m', 'st', 'fz'].includes(to);
  const ritualTo = to === 'gy' && !o.noRedirect && o.reason === 'ritual' ? redirectTo(g, 'ritualRedirect', c, o) : null;
  if (ritualTo) { o = { ...o, insteadOf: 'gy' }; to = ritualTo.to; log(g, `${D(c).n} ${to === 'deck' ? 'is shuffled into the Deck' : 'is returned to the Deck'} instead (${D(ritualTo.src).n}).`); }
  else if (wasField && !inField && to !== 'ban' && banishesOnLeave(g, c) && !banBlocked(g, c, from, o)) { o = { ...o, insteadOf: o.insteadOf || to }; to = 'ban'; }
  if (wasField && D(c).k === 'token' && to !== 'm' && !(to === 'st' && o.reason === 'equip')) {   /* equipped, it stays (Relinquished; Token Thanksgiving ruling; pool wave 2) */ detach(g, c); c.zone = 'gone'; emit(g, { type: 'move', c, from, to: 'gone', wasField, snap: s, prevCtrl, ...o }, o.group); return null; }
  if (to === 'gy' && !o.noRedirect) {
    const gb = gyBanBy(g, c, o), gbOn = gb && !banBlocked(g, c, from, o), inBattle = o.battle && o.destroyed && wasField;
    const br = inBattle && !gbOn ? battleRedirect(g, c, o) : null;
    if (br) { o = { ...o, insteadOf: 'gy' }; to = br.to; log(g, `${D(c).n} ${br.to === 'deckTop' ? 'is put on top of the Deck' : 'is shuffled into the Deck'} instead (${D(br.src).n}).`); }
    else if (inBattle && (o.battleBanish || c.flags.bkBanish) && !banBlocked(g, c, from, o)) { o = { ...o, insteadOf: 'gy' }; to = 'ban'; }
    else if (wasField && faceUp(c) && !o.negSummon && selfFn(g, c, 'gyToDeckTop') && !negd(g, c) && !toDeckBlocked(g, c)) { o = { ...o, insteadOf: 'gy' }; to = 'deckTop'; log(g, `${D(c).n} is returned to the top of the Deck instead.`); }
    else if (gbOn) { o = { ...o, insteadOf: 'gy', banBy: gb.u }; to = 'ban'; notMoved(g, c, 'gy'); }
  }
  // "Monster Cards that would be returned from the field to the hand are removed from play instead" (Degenerate Circuit, static
  // cont.bounceRedirect): the card never reaches the hand (it was a chain link after it had)
  if (to === 'hand' && wasField && isMon(c) && !banBlocked(g, c, from, o)) for (const [s2, ct] of statics(g)) if (ct.bounceRedirect && ct.bounceRedirect(g, s2, c, o)) { o = { ...o, insteadOf: 'hand' }; to = 'ban'; log(g, `${D(c).n} is banished instead (${D(s2).n}).`); notMoved(g, c, 'hand'); break; }
  // an Extra Deck monster that would go to the hand or Deck goes back to the Extra Deck, from any zone (A Feather of the Phoenix archive:
  // "it is returned to the Fusion Deck"; Raiza, Brionac and every return from the GY or banished pile)
  if (isExtraD(D(c)) && ['hand', 'deck', 'deckTop'].includes(to)) to = 'extra';
  // "Cards on the field can't be returned to the Deck" (G.B. Hunter, forbid {type: 'toDeck'}; 2026-11-28 audit, E4b): the move doesn't
  // happen (Morphing Jar #2 ruling: it activates but isn't applied); a destroyed card goes to the GY instead (ruling 2, Grave Protector)
  if (wasField && ['deck', 'deckTop', 'extra'].includes(to) && toDeckBlocked(g, c)) { if (o.destroyed || o.insteadOf) to = 'gy'; else { log(g, `${D(c).n} can't be returned to the Deck.`); return null; } }
  // "Neither player can banish cards" (Imperial Iron Wall), "from the GY" (Necrovalley, Kycoo): a banish that can't happen. A destroy-and-banish
  // (Nobleman of Crossout, Bottomless Trap Hole) still destroys, and the card goes to the GY (Imperial Iron Wall site ruling); anything else
  // stays where it is (Caius, Allure of Darkness: "reveal it, but it isn't banished")
  if (to === 'ban' && banBlocked(g, c, from, o)) { notMoved(g, c, 'ban'); if (o.destroyed || (o.insteadOf && o.insteadOf !== 'ban')) to = o.insteadOf && o.insteadOf !== 'ban' ? o.insteadOf : 'gy'; else { log(g, `${D(c).n} can't be banished.`); return null; } }
  if (from === 'gy' && to !== 'gy') resetUsed(c);   // a soft once-per-turn GY effect can be used again after the card leaves the GY (Volcanic Shell, 2026-11-28 audit)
  const linkNeg = wasField && c.linkTo ? negd(g, c) : false;   // a negated Call of the Haunted (Jinzo) leaves its monster
  detach(g, c); g.seq++;   // fresh statics: the card that left negates nothing now (Jinzo revived by Call of the Haunted)
  // a card taken from the opponent's hand (Amazoness Chain Master) goes to its own owner when it later leaves that hand or the field
  // (its rulings 2 and 4); a temporary banish from the hand keeps it (Lightforce Sword ruling); pool wave 2, edison-m01
  if (c.trueOwner != null && (['gy', 'deck', 'deckTop', 'extra'].includes(to) || (wasField && (to === 'hand' || to === 'ban')))) { c.owner = c.trueOwner; delete c.trueOwner; }
  if (wasField && to !== 'm') {
    // equips on it go to the GY; its own equip link ends
    for (const P of g.p) for (const x of P.st) if (x && x.equipTo === c.u) { x.equipTo = null; g.later.push(x); }
    // Call of the Haunted and its kind (2026-11-27 audit): "when that monster is destroyed, destroy this card" only when it is destroyed
    // (Tributed, sent or bounced, the card stays "meaninglessly": archive), or on any move when the text says "leaves the field"; and
    // "when this card leaves the field, destroy that monster" not while this card's effect is negated (Jinzo: archive)
    for (const x of allField(g)) if (x.linkTo === c.u) { x.linkTo = null; if (linkFollows(x, o) && !negd(g, x)) laterDestroyBy(g, x, x, x.ctrl); }
    if (c.linkTo && !linkNeg) { const t = allField(g).find(x => x.u === c.linkTo); if (t) laterDestroyBy(g, t, c, prevCtrl); }
    // a negation that lasts for the monster's visit to the GY (cont.negVisit: Blade Knight, archive: "negated while the destroyed card is in
    // the Graveyard"; 2026-11-28 audit, goat-04), read while it is still on the field
    // (damageStep clears battleDoomed just before this move, so the destroy-by-battle mark is put back for the check: pass2 goat-11)
    if (to === 'gy' && o.battle && o.destroyed) c.flags.battleDoomed = true;
    const visitNeg = to === 'gy' && o.battle && statics(g).some(([s2, ct]) => ct.negVisit && ct.negates && s2 !== c && ct.negates(g, s2, c));
    const nkVisit = !!c.flags.negKilled && !c.flags.negKillField;   // "negate the effects of monsters destroyed by battle" (negKill): also where it goes, for that visit
    const keepBan = (to === 'st' || to === 'fz') && c.flags.banishOnLeave;
    c.mods = []; c.flags = keepBan ? { banishOnLeave: true } : {}; c.attacks = 0; c.negAtk = 0; c.equipTo = null; c.linkTo = null; c.ctr = {};
    if (visitNeg) { c.flags.negated = true; c.flags.visitNeg = true; }
    if (nkVisit) c.flags.negKillVisit = true;
    if (!['st', 'fz'].includes(to)) resetUsed(c);
  }
  if (inField && o.pos === 'set' && o.reason === 'set' && g.resolvingL && !canSetBy(g, g.resolvingL.p, c)) { log(g, `${D(c).n} can't be Set.`); return null; }
  if ((to === 'st' || to === 'fz') && o.pos === 'set' && o.reason !== 'rule' && g.coldWave && isST(c)) { log(g, `${D(c).n} can't be Set (Cold Wave).`); return null; }
  if (c.tempMarks) { if (from === 'ban' && to === 'm' && c.tempMarks.at === c.moved) Object.assign(c.flags, c.tempMarks.flags); c.tempMarks = null; }   // back from its temporary banish
  if (to === 'm' || to === 'st' || to === 'fz') {
    const P = g.p[o.ctrl != null ? o.ctrl : c.owner]; c.ctrl = o.ctrl != null ? o.ctrl : c.owner;
    if (to === 'fz') P.fz = c; else {
      // zone: an effect's own pick, else the zone the player chose in the client (E.act's hint), else the first free one
      const lk = to === 'm' ? lockedM(g, c.ctrl) : null, okZ = j => !P[to][j] && !(lk && lk.has(j));   // locked zones (Ojama King) aren't used
      let i = o.zi != null && okZ(o.zi) ? o.zi : -1;
      if (i < 0 && g.pz && g.pz.u === c.u && g.pz.to === to && g.pz.zi >= 0 && g.pz.zi < 5 && okZ(g.pz.zi)) { i = g.pz.zi; g.pz = null; }
      if (i < 0 && to === 'st') i = freeST(g, c.ctrl);
      if (i < 0) i = P[to].findIndex((z, j) => okZ(j));
      if (i < 0) i = P[to].findIndex(z => !z);
      P[to][i] = c;
    }
    c.pos = o.pos || (to === 'm' ? 'atk' : 'up'); c.zone = to; c.turnIn = g.turnNo; c.posChanged = false;
  } else {
    c.ctrl = c.owner; c.pos = null; c.zone = to === 'deckTop' ? 'deck' : to;
    if (to !== 'gy' && to !== 'ban') c.proper = false;   // properly summoned: kept on the field, in the GY and banished only
    const P = g.p[c.owner];
    if (to === 'deckTop') P.deck.push(c);
    else if (to === 'deck') { P.deck.push(c); shuffleDeck(g, c.owner); }
    else P[to].push(c);
  }
  if (from === 'gy' && c.flags.visitNeg) { delete c.flags.negated; delete c.flags.visitNeg; }
  if (!wasField && c.flags.negKillVisit) delete c.flags.negKillVisit;   // returned, banished or shuffled away: its effects are back (Ha Des rulings 4 and 5)
  if (to === 'ban') c.banCtrl = wasField ? prevCtrl : null;   // who controlled it when banished from the field (Dimension Fusion ruling 6)
  c.moved = g.moves = (g.moves || 0) + 1; c.at = tick(g);   // which arrival this is (Stardust Dragon: the same visit to the GY)
  // asCost: the move happened while a cost was paid (a discard for a cost is not "discarded by a card effect": Dark World archive)
  const ev = emit(g, { type: 'move', c, from, to, wasField, snap: s, prevCtrl, ...(g.inCost ? { asCost: true } : null), ...o }, o.group);
  if (!o.noLater) flushLater(g, ev.group);
  return ev;
}
// the card's own "if it leaves the field, banish it instead" (a summon's flag, or the card's text while face-up); a card with it doesn't
// come back from a temporary banish (Interdimensional Matter Transporter rulings: Exodius, Plaguespreader; Goat Dark Magician of Chaos)
const banishesOnLeave = (g, c) => onField(c) && (!!c.flags.banishOnLeave || (faceUp(c) && !!(SC(c) && SC(c).self && SC(c).self.banishLeave)));
// a static's "instead of the GY" destination: cont.ritualRedirect / cont.battleRedirect(g, src, c, o) returns a zone or null
function redirectTo(g, key, c, o) {
  if (toDeckBlocked(g, c)) return null;   // G.B. Hunter: to the GY instead (its ruling 2)
  for (const [s, ct] of statics(g)) { if (!ct[key] || s === c) continue; const to = ct[key](g, s, c, o); if (to) return { to, src: s }; }
  return null;
}
const battleRedirect = (g, c, o = {}) => redirectTo(g, 'battleRedirect', c, o);
// banish a monster for a while (Interdimensional Matter Transporter, Dimensionhole...): true when it is to come back, false when it couldn't
// be banished or its own banish-on-leave took it (IMT rulings: not returned)
function banishTemp(g, c, o) { const own = banishesOnLeave(g, c), sc = SC(c), kept = {};
  for (const k of (sc && sc.tempKeep) || []) if (c.flags[k] != null) kept[k] = c.flags[k];   // marks a temporary banish doesn't reset (Allure Queens)
  const back = !!move(g, c, 'ban', o) && c.zone === 'ban' && !own;
  if (back && Object.keys(kept).length) c.tempMarks = { at: c.moved, flags: kept };
  return back; }
/* Does the effect of link L inflict damage / roll a die when it resolves? Read per effect, not from the whole card (pool wave 1, P1b,
 edison-h05/h11/h13: Lifeforce Harmonizer, Dice Try!, Damage Polarizer, Barrel Behind the Door, Trap of Board Eraser and their kind
 matched any damage word on the card, so a burn card's other effects and its Continuous activation counted, and "your opponent takes
 damage" didn't). eff.burn (true, false, or (g, L)) and eff.dice tag the effects; a card with a single effect and no tag reads its text.
 A card whose damage isn't certain (coin, die call, optional) doesn't count (Harmonizer ruling: "might not inflict damage"). */
const DMG_TEXT = /inflicts?\b[^.]*damage|damage[^.]*(?:to your opponent|to you\b|to each player|to both players|to its controller|to the controller)|takes? [^.]*damage/i;
// cards whose damage text describes a prevention, a transfer or a continuous effect, not damage their own activation inflicts
// (Crimson Fire, Damage Polarizer against Simochi; Trap of Board Eraser against itself; pool wave 1, pass 2)
const NO_BURN = new Set(['Bad Reaction to Simochi', "Rod of the Mind's Eye", 'Barrel Behind the Door', 'Trap of Board Eraser', 'Damage Polarizer', 'Fusion Guard',
  'Ring of Defense', 'Shining Silver Force', 'Spell of Pain', 'Crimson Fire', 'Energy-Absorbing Monolith', "Nature's Reflection", "Pikeru's Circle of Enchantment",
  'Synchro Barrier', 'Hanewata', 'Rainbow Life', 'Lifeforce Harmonizer']);
const UNSURE_BURN = new Set(['Abare Ushioni', 'Time Wizard', 'The Paths of Destiny', 'Prepare to Strike Back', 'Ominous Fortunetelling', 'Wave-Motion Cannon', 'Thestalos the Firestorm Monarch', 'Judgment of Anubis', 'Crop Circles']);
function burns(L) {
  if (!L || !L.eff || !L.c) return false; const e = L.eff, g = L.c.g, d = D(L.c);
  if (UNSURE_BURN.has(d.n) || (NO_BURN.has(d.n) && e.burn == null)) return false;
  if (e.burn != null) return typeof e.burn === 'function' ? !!e.burn(g, L) : e.burn;
  const sc = SC(L.c); if (sc && sc.effs && sc.effs.length > 1) return false;
  return DMG_TEXT.test(String(d.ps || d.tx || '').replace(/(?:piercing )?battle damage/gi, ''));
}
const rollsDie = L => !!(L && L.eff && L.eff.dice);
// does link L's effect make a player discard when it resolves? who: 'self' (its activator: Gravekeeper's Watcher, "make them discard"),
// 'opp' (the activator's opponent: Gemini Imps, "make you discard"). eff.discards tags it ('self', 'opp', 'both'); a discard cost isn't one
// (eff.discardCost, Goblin of Greed: costs only, not Delinquent Duo's discard; pool wave 1, P1b, edison-h10/h11, goat-h04)
const discardsBy = (L, who) => !!(L && L.eff) && (L.eff.discards === who || L.eff.discards === 'both');
/* "The controller of this card pays N LP during each of their Standby Phases (this is not optional)": a maintenance cost, not an effect, so
 no chain and Skill Drain doesn't stop it ("Maintenance costs (ex: Armor Exe) must still be paid", "Archfiends"; EDOPro CANNOT_DISABLE
 continuous; pool wave 1, P1b, edison-h07). A static cont.freeUpkeep(g, src, c) waives it (Pandemonium). */
const upkeepFree = (g, c) => statics(g).some(([s, ct]) => ct.freeUpkeep && ct.freeUpkeep(g, s, c));
const upkeepLP = n => ({ type: 'trig', mand: true, noChain: true, rule: true, label: `Pay ${n} LP`, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl,
  res: function* (g, c, p) { if (!onField(c) || upkeepFree(g, c)) return; if (canPay(g, p, n)) pay(g, p, n); else destroy(g, [c], { by: p, rule: true }); } });
/* Banish-instead replacements (2026-11-28 audit): a face-up static cont.gyBan says which cards it banishes instead of the GY: 'all'
 (Macro Cosmos, Banisher of the Light/Radiance), 'mon' (Dimensional Fissure), or a function (g, src, c, o). A card's own replacement
 doesn't reach itself (Macro Cosmos destroyed goes to the GY). gyLock(g, kind) answers for a cost whose cards aren't known yet. */
function gyBanBy(g, c, o = {}) {
  for (const [s, ct] of statics(g)) {
    if (!ct.gyBan || s === c || (o.leaving && o.leaving.has(s))) continue;   // destroyed together with it (Banisher of the Light ruling)
    // a card in the Spell & Trap Zone isn't a monster there: an equipped Union (pass2 edison-06), a Crystal Beast as a Continuous Spell
    // (Amethyst Cat ruling 13; pool wave 1, P2a)
    const v = typeof ct.gyBan === 'function' ? ct.gyBan(g, s, c, o) : ct.gyBan === 'all' || (ct.gyBan === 'mon' && isMon(c) && !(c.zone === 'st' && !isTrapMon(c)));
    if (v) return s;
  }
  return null;
}
function gyLock(g, kind) {   // kind: 'mon' a monster, 'deck' unknown cards (could be monsters), 'st' Spells/Traps, 'any' cards the player picks
  // Imperial Iron Wall trumps Macro Cosmos / Dimensional Fissure (site ruling): the cards really go to the GY, so the cost can be paid
  if (forbid(g, { type: 'banish', from: 'any', inCond: true })) return false;
  for (const [, ct] of statics(g)) { const k = ct.gyBan; if (!k) continue; if (k === 'all') return true; if (k === 'mon' && (kind === 'mon' || kind === 'deck')) return true; }
  return false;
}
// a card on the field (or one about to be: field) that can't be returned to the Deck or Extra Deck (G.B. Hunter)
const toDeckBlocked = (g, c, field) => !!c && (field || onField(c)) && !!forbid(g, { type: 'toDeck', c, field: true });
// an effect whose cost shuffles this card from the field into the Deck (Gladiator Beast tag outs) can't be activated then (G.B. Hunter ruling 1)
const deckCostBlocked = (g, c, eff) => !!eff && !!eff.cost && onField(c) && /move\(g, c, '(?:deck|deckTop|extra)'/.test(String(eff.cost)) && toDeckBlocked(g, c);
// who banishes: the move's player, else the resolving link's, else the player paying a cost (Kycoo only stops the opponent)
const banBlocked = (g, c, from, o = {}) => forbid(g, { type: 'banish', c, from, destroyed: !!o.destroyed, p: o.by != null ? o.by : g.resolvingL ? g.resolvingL.p : g.costP != null ? g.costP : null });
/* Costs that send cards "to the GY" can't be paid while those cards would be banished instead (Dimensional Fissure and Macro Cosmos
 rulings: "Cards/effects whose cost send/discard a monster(s) 'to the Graveyard' CANNOT activate": Card Trooper, Charge of the Light
 Brigade, D.D. Crow, Brionac, Zombie Master, Thunder King Rai-Oh, Rescue Cat, Chimeratech Fortress Dragon's summon), while a plain
 "Discard 1 card" cost can (Magic Jammer, Trade-In, Dark Grepher). Read from the card's text: the phrase that sends to the GY as a cost,
 and what it sends (a monster, unknown cards from the Deck, Spells/Traps, or cards the player picks). */
const GYCOST_RE = /(?:\b(?:send|sending|discard|discarding)\b[^.;:]{0,140}?\bto the (?:Graveyard|GY)\b\s*(?:;|:|,? then\b|,? to (?!the\b|your\b|their\b|its\b)[a-z]+)|\bby (?:sending|discarding)\b[^.]{0,140}?\bto the (?:Graveyard|GY)\b)/i;
const gyCostMemo = new Map();
function gyCostKind(c) {
  const d = D(c), k = d.n + '|' + FMT; if (gyCostMemo.has(k)) return gyCostMemo.get(k);
  const m = String(d.ps || d.tx || '').match(GYCOST_RE); let v = null;
  if (m) { const s = m[0].replace(/"[^"]*"/g, ' ');   // a quoted archetype name is no Type ("Crystal Beast": Crystal Abundance)
    v = /\btop\b|from (?:the top of )?(?:your|their) Deck|cards? of your Deck/i.test(s) ? 'deck'
      : /\bmonsters?\b|\b(?:LIGHT|DARK|WATER|FIRE|WIND|EARTH|Dragon|Machine|Fairy|Zombie|Fiend|Warrior|Spellcaster|Beast|Plant|Insect|Gemini|Tuner)s?\b/.test(s) || (isMonD(d) && /\b(?:this|equipped) (?:face-up )?card\b|\bit\b/i.test(s)) ? 'mon'
      : /\b(?:Spell|Trap|Equip|Field)\b/.test(s) || /\bthis (?:face-up )?card\b/i.test(s) ? 'st' : 'any'; }
  gyCostMemo.set(k, v); return v;
}
/* A cost that banishes can't be paid while banishing is forbidden (2026-11-28 audit, edison-20/18: Psychic Lifetrancer, Djinn for Black
 Illusion Ritual, Maximus, Rooklord, Aztekipede under Imperial Iron Wall, Kycoo or Necrovalley): checked when the effect or the summon
 procedure is offered. The cost's script says it banishes ('ban'); its text says whether from the GY (banishesFromGY). */
function banCostBlocked(g, p, c, eff) {
  if (!eff || !eff.cost || !/['"]ban['"]/.test(String(eff.cost))) return false;
  const fromGY = banishesFromGY(c, eff === (SC(c) || {}).proc ? 'proc' : eff);
  return forbid(g, { type: 'banish', p, from: fromGY ? 'gy' : 'any', inCond: true });
}
function gyCostBlocked(g, c, eff) {   // eff: an effect, or a summon procedure (proc / 'cf')
  let kind = gyCostKind(c); if (!kind) return false;
  if (eff === 'cf' && kind === 'any') kind = 'mon';   // a contact Fusion's "above cards" are its monsters (Chimeratech under Dimensional Fissure: archive)
  if (eff && eff !== 'cf' && !(eff.cost && /'gy'|mill|discard|Cost\(/i.test(String(eff.cost)))) return false;
  return gyLock(g, kind);
}
// When does a linked card (Call of the Haunted) go when its monster leaves the field? Read from its text: "that monster leaves the field"
// on any move, "that monster is destroyed" only when destroyed, only "this card leaves the field, destroy that monster" (D.D.R.) never;
// other wording keeps the old rule (any move).
function linkFollows(x, o) {
  const t = String(D(x).ps || D(x).tx || '');
  if (/(?:when|if) (?:that|the) (?:monster|target|equipped monster) leaves the field,? destroy this card/i.test(t)) return true;
  if (/(?:when|if) (?:that|the) (?:monster|target|equipped monster) is destroyed,? destroy this card/i.test(t)) return !!o.destroyed;
  if (/(?:when|if) this card leaves the field,? destroy (?:that|the)/i.test(t)) return false;
  return true;
}
// destroy x right after the current move, as src's effect (Call of the Haunted's monster: src is Call, so "unaffected by Traps" sees a Trap,
// pool wave 1, P1b, edison-h08: Wildheart vs MST on Call of the Haunted)
function laterDestroyBy(g, x, src, by) { g.laterDestroy.push(x); (g.laterSrc || (g.laterSrc = {}))[x.u] = src; (g.laterBy || (g.laterBy = {}))[x.u] = by != null ? by : src.ctrl; }
function flushLater(g, group) {
  for (let i = 0; i < 6 && (g.later.length || g.laterDestroy.length); i++) {
    const l = g.later; g.later = []; for (const x of l) if (onField(x)) move(g, x, 'gy', { reason: 'rule', group, noLater: true });
    // a linked card's destroy (Call of the Haunted and its monster) goes through destroy()'s checks (2026-11-28 audit, Imperial Custom ruling:
    // "Continuous Traps which destroy themselves (ex: Call of the Haunted) are not destroyed"; a "can't be destroyed by card effects" monster
    // stays), by the player whose card's effect it is (the link's controller)
    const d = g.laterDestroy; g.laterDestroy = []; const lb = g.laterBy || {}, ls = g.laterSrc || {}; g.laterBy = {}; g.laterSrc = {};
    for (const x of d) if (onField(x)) destroy(g, [x], { group, by: lb[x.u] != null ? lb[x.u] : x.ctrl, src: ls[x.u] || x, quietLog: true, noFlush: true, linkDestroy: true });   // ev.linkDestroy: destroyed because its linked card left (Core Reinforcement ruling 3)
  }
}
function shuffleDeck(g, p) { const a = g.p[p].deck; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(g.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }

/* ---------- events and triggers ---------- */
function beginOp(g) { g.group++; g.sw = null; g.unmoved = null; }
// "X, then Y" in a resolving effect: Y happens after X, as its own moment, so a "when ... you can" effect on X misses the timing
// (Ryko destroys, then sends 3 from the Deck: Dupe Frog destroyed by it can't activate; R-1011, 2026-11-30). "and if you do" / "and" stay one moment.
function then(g) { g.group++; }
/* A monster's ATK/DEF changes from its own effect (addMod with own: true, and c.flags.ownBaseAtk) are lost for good once its effects are
 negated (Card Trooper ruling: "Even if Skill Drain leaves play, the increase in ATK will not return"; Chimeratech Fortress Dragon:
 "its ATK becomes 0 (permanently)"). stat() skips them while negated; this sweep, run on every event, makes it permanent. */
function dropOwnWhenNegated(g) {
  // a face-up Spell/Trap's self.onNegated too (Brain Research Lab: "If its effects are negated, remove all Psychic Counters"; fixer E4d)
  for (const c of stOnField(g)) { if (!faceUp(c) || isMon(c)) continue; const sc = SC(c); if (sc && sc.self && sc.self.onNegated && negd(g, c)) sc.self.onNegated(g, c); }
  for (const c of fieldMons(g)) {
    // a monster whose effects are negated can't hold Spell Counters and loses them (2026-11-28 audit; Skill Drain Edison ruling, Arcanite
    // Magician and Skilled Dark Magician archive: "Any Spell Counters that are on this monster are removed")
    if (c.ctr && c.ctr.spell > 0 && faceUp(c) && negd(g, c)) { c.ctr.spell = 0; log(g, `${D(c).n} lost its Spell Counters.`); }
    // a gain the card's own effect keeps in its flags (Bazoo, Gladiator Beast Laquari and Hoplomus): self.onNegated drops it for good
    // (2026-11-28 audit, goat-07 Bazoo and edison-11 Hoplomus site ruling 2: "Even if Skill Drain is later ... removed ... will remain")
    { const sc = SC(c); if (sc && sc.self && sc.self.onNegated && faceUp(c) && negd(g, c)) sc.self.onNegated(g, c); }
    if (!c.flags.ownBaseAtk && !c.mods.some(m => m.own)) continue;
    if (!faceUp(c) || !negd(g, c)) continue;
    c.mods = c.mods.filter(m => !m.own); if (c.flags.ownBaseAtk) { c.flags.baseAtk = null; c.flags.baseDef = null; c.flags.ownBaseAtk = false; }
  }
}
/* Superalloy Beast Raptinus (2026-11-27 audit): "All Gemini Monsters on the field are treated as Effect Monsters, and gain their effects".
 While a face-up Raptinus applies, every face-up Gemini on the field gets c.flags.gemini = 'rap' (scripts read c.flags.gemini as "is an
 Effect Monster"); once none applies, the ones it gave go back to Normal Monsters. Run on every event, like dropOwnWhenNegated. */
function raptinusSweep(g) {
  const ms = fieldMons(g); let on = null;
  for (const x of ms) if (effName(x) === 'Superalloy Beast Raptinus' && faceUp(x)) { if (on === null) on = false; if (!negd(g, x)) { on = true; break; } }
  for (const x of ms) { if (!isGemini(x)) continue; if (on && faceUp(x) && !x.flags.gemini) x.flags.gemini = 'rap'; else if (!on && x.flags.gemini === 'rap') x.flags.gemini = false; }
}
const TM_RE = /\(([A-Za-z -]+?)(?:-Type)?\/(DARK|LIGHT|EARTH|WATER|FIRE|WIND|DIVINE)\/Level (\d+)\/ATK (\d+|\?)\/DEF (\d+|\?)\)/i;
// Special Summon a face-up Trap Card from its Spell & Trap Zone as a monster; st overrides what the text gives ({atk, def, lv, a, r, pos})
function trapMonster(g, c, p, st = {}) {
  if (!onField(c) || c.zone !== 'st' || freeM(g, p) < 0) return false;
  const m = TM_RE.exec(String(D(c).tx || '')), zi = g.p[c.ctrl].st.indexOf(c), owner = c.ctrl;
  const s = { ...(m ? { r: m[1].trim(), a: m[2].toUpperCase(), lv: +m[3], atk: num(m[4]), def: num(m[5]) } : {}), ...st };
  if (!ss(g, p, c, s.pos || 'def')) return false;
  c.flags.baseAtk = s.atk || 0; c.flags.baseDef = s.def || 0; c.flags.lv = s.lv; c.flags.trapMon = { a: s.a, r: s.r, zi, p: owner };
  g.seq++; return true;
}
// is a Trap negator (not a monster negator like Skill Drain) negating this Trap Monster?
function trapNegated(g, c) {
  if (ruleNeg(g, c)) return true;
  TMPROBE = true; try { for (const [s, ct] of statics(g)) if (ct.negates && s !== c && ct.negates(g, s, c)) return true; } finally { TMPROBE = false; }
  return false;
}
// the Trap Monster goes back to the Spell & Trap Zone: face-up when a Trap negator applies (rule), face-down when turned face-down
function trapMonBack(g, c, pos) {
  const tm = c.flags.trapMon, p = c.ctrl, zi = tm.p === p && !g.p[p].st[tm.zi] ? tm.zi : null;
  if (zi == null && freeST(g, p) < 0) { move(g, c, 'gy', { reason: 'rule' }); return; }
  move(g, c, 'st', { ctrl: p, pos, reason: 'rule', zi: zi != null ? zi : undefined, trapBack: true });
  if (pos === 'up') c.flags.trapDone = true;   // "remains on the field meaninglessly"
  log(g, `${D(c).n} went back to the Spell & Trap Zone${pos === 'set' ? ' face-down' : ''}.`);
}
function trapMonSweep(g) {
  if (g.tmBusy) return; g.tmBusy = true;
  try { for (const c of fieldMons(g)) if (isTrapMon(c) && faceUp(c) && trapNegated(g, c)) trapMonBack(g, c, 'up'); } finally { g.tmBusy = false; }
}
/* "Equip only to X" (2026-11-28 audit, goat-11 Lightning Blade, Machina rulings: "If the target is no longer Machine-Type, it is destroyed by
 game mechanic"): an Equip Spell whose equipped monster stops being an X is destroyed. X read from the text: a Type and/or Attribute, an
 archetype in quotes, or a list of card names; other wordings (Levels, who controls it) aren't rechecked. */
const EQ_TYPES = ['Warrior', 'Machine', 'Psychic', 'Fairy', 'Insect', 'Reptile', 'Beast-Warrior', 'Beast', 'Aqua', 'Dinosaur', 'Zombie', 'Dragon', 'Plant', 'Spellcaster', 'Fiend', 'Pyro', 'Rock', 'Thunder', 'Sea Serpent', 'Fish', 'Winged Beast'];
const eqReqMemo = new Map();
function equipReq(c) {
  const d = D(c); if (eqReqMemo.has(d.n)) return eqReqMemo.get(d.n);
  let f = null; const m = /Equip only to ([^.;]*?)(?:[.;]|$)/i.exec(String(d.tx || '')), s = m ? m[1].trim().replace(/-Type\b/g, '') : '';   // Goat's 2005 wording: "a Warrior-Type monster" (pass2 goat-11)
  if (s && /^"[^"]+"(?:,? (?:or )?"[^"]+")*$/.test(s)) { const ns = [...s.matchAll(/"([^"]+)"/g)].map(x => x[1]); f = x => ns.includes(name(x)); }
  else if (s) { const mm = /^an? (?:(DARK|LIGHT|EARTH|WATER|FIRE|WIND) )?(?:"([^"]+)" |([A-Z][A-Za-z-]*(?: [A-Z][a-z]+)?) )?monster$/.exec(s);
    if (mm && (mm[1] || mm[2] || (mm[3] && EQ_TYPES.includes(mm[3])))) { const [, at, arch, ty] = mm; f = x => (!at || isAttr(x, at)) && (!arch || name(x).includes(arch)) && (!ty || race(x) === ty); } }
  eqReqMemo.set(d.n, f); return f;
}
// what a Union monster can be equipped to, from its text: quoted names, or a Type ("Machine monster"); "face-up monster" has none
const unionReqMemo = new Map();
function unionReq(c) {
  const d = D(c); if (unionReqMemo.has(d.n)) return unionReqMemo.get(d.n);
  let f = null; const m = /equip (?:this card|it) to (?:a |an |your |that |1 )?(.{0,90}?)(?: you control| on your side| as an Equip|, OR|; equip|\. |$)/i.exec(String(d.tx || '').replace(/-Type\b/g, ''));
  const tm = /Target 1 (?:face-up )?(.{0,60}?) (?:monster )?you control; equip this card/i.exec(String(d.tx || '').replace(/-Type\b/g, ''));
  const s = (tm ? tm[1] : m ? m[1] : '').trim();
  const qs = [...s.matchAll(/"([^"]+)"/g)].map(x => x[1]), ty = EQ_TYPES.find(t => new RegExp('(^|\\s)' + t + '(\\s|$)').test(s.replace(/"[^"]*"/g, '')));
  const full = String(d.tx || '');
  if (qs.length && qs.every(q => full.includes(`"${q}" monster`))) f = x => qs.some(q => name(x).includes(q));   // an archetype ("Six Samurai" monster)
  else if (qs.length) f = x => qs.includes(name(x)) || (D(x).k === 'fusion' && qs.some(q => (D(x).tx || '').includes(`"${q}"`)));
  else if (ty) f = x => race(x) === ty;
  unionReqMemo.set(d.n, f); return f;
}
function equipSweep(g) {
  if (g.eqBusy) return; g.eqBusy = true;
  try { for (const P of g.p) for (const x of P.st) { if (!x || !x.equipTo || !faceUp(x)) continue; const own = SC(x) && SC(x).self && SC(x).self.equipReq;   // self.equipReq(m): Plant Food Chain
    const req = own || (isSpell(x) && D(x).sub === 'Equip' ? equipReq(x) : x.flags.union ? unionReq(x) : null); if (!req) continue;
    const m = fieldMons(g).find(y => y.u === x.equipTo); if (m && faceUp(m) && !req(m)) { log(g, `${D(x).n} can't stay equipped to ${name(m)}.`); destroy(g, [x], { rule: true }); } } }
  finally { g.eqBusy = false; }
}
function eqKillSweep(g) {
  if (!g.eqKill || !g.eqKill.length) return; const ks = g.eqKill; g.eqKill = [];
  for (const [eu, tu] of ks) { const eq = allField(g).find(x => x.u === eu), t = fieldMons(g).find(x => x.u === tu);
    if (eq && t && eq.equipTo === t.u && faceUp(t) && !negd(g, t)) { log(g, `${name(t)} destroyed ${name(eq)}.`); destroy(g, [eq], { by: t.ctrl, src: t }); } }
}
function emit(g, ev, group) {
  eqKillSweep(g);
  g.seq++; dropOwnWhenNegated(g); raptinusSweep(g); trapMonSweep(g); equipSweep(g); uniqSweep(g); reaperSweep(g); defSweep(g); stateDestroySweep(g); ctrlSweep(g);   // the sweeps read the state as it is now (fresh statics)
  if (g.flipWatch && ev.c && (ev.type === 'flip' || ev.type === 'move')) g.flipWatch.push(ev.c.u);
  if (g.posWatch && ev.c && ev.type === 'pos') g.posWatch.push(ev.c.u);
  ev.group = group != null ? group : g.group; ev.seq = ++g.seq; ev.turn = g.turnNo; ev.phase = g.phase;
  if (ev.type === 'summon') { g.summoned[ev.p] = true; if (ev.how !== 'flip') (g.nsss || (g.nsss = []))[ev.p] = g.turnNo; }   // nsss: a Normal or Special Summon this turn
  if (ev.type === 'flip' && ev.c && ev.pos == null) ev.pos = ev.c.pos;
  if (ev.type === 'flip' && ev.c && ev.c.flags) { ev.c.flags.flippedUp = true; ev.c.flags.upAt = g.seq; if (!ev.battle) ev.c.upClk = tick(g); }
  g.events.push(ev); if (g.events.length > 120) g.events.splice(0, 40);
  if (g.hooks) g.hooks.ev(g, ev); // a client watching the live duel (Learn Retro Play); clones and tests have none
  // collect triggers from every card that can see it (g.inEmit: a rule a watcher installs here is never tied to an activation, see addRule)
  const prevE = g.inEmit; g.inEmit = true;
  try { for (const P of g.p) for (const z of ['m', 'st', 'fz', 'hand', 'gy', 'ban', 'deck', 'extra']) {
    const arr = z === 'fz' ? (P.fz ? [P.fz] : []) : P[z]; if (!arr) continue;
    for (const c of arr) {
      if (!c) continue; const es = effsOf(c); if (!es.length) continue;
      es.forEach((eff, ei) => {
        if (eff.type !== 'trig') return;
        const loc = eff.loc || 'm';
        if (loc === 'any' ? false : loc === 'm' ? c.zone !== 'm' || !faceUp(c) && !eff.faceDownOk : loc !== c.zone || ((loc === 'st' || loc === 'fz') && !faceUp(c))) return;
        // a Continuous/Equip/Field card whose activation is still on the chain does nothing yet (Level Limit - Area B under Solemn Judgment)
        if ((loc === 'st' || loc === 'fz') && isST(c) && ['Continuous', 'Equip', 'Field'].includes(D(c).sub) && (g.activating === c || g.chain.some(L => L.c === c && L.cardAct))) return;
        // eff.rule: not an effect at all (a maintenance cost: Koa'ki Meiru, Iron Core Specimen Lab; Skill Drain ruling "Maintenance costs
        // must still be paid"), so negation doesn't stop it (2026-11-28 audit, edison-18)
        if (loc === 'm' && negd(g, c) && !negActAllowed(g, c, eff) && !eff.rule) return;
        // a negated face-up Spell/Trap: its optional triggers and the lasting effects scripts run inside on() stop (2026-11-28 audit, goat-03:
        // Level Limit - Area B under Imperial Order, Swords of Revealing Light's count, Mirror Wall); mandatory ones resolve negated
        // a negated Spell/Trap's "does not start a chain" continuous-like effects stop too (Code A's counters, Swords of Concealing Light)
        if ((loc === 'st' || loc === 'fz') && (!eff.mand || eff.noChain) && !eff.rule && isST(c) && negd(g, c)) return;
        // eff.player(g, ev, c): the player who may use it, if not the card's controller (Iron Core Specimen Lab: both players)
        try { if (eff.on(g, ev, c)) g.pend.push({ c, eff, ei, ev, p: eff.player ? eff.player(g, ev, c) : onField(c) ? c.ctrl : c.owner }); } catch (e) { throw e; }
      });
    }
  } } finally { g.inEmit = prevE; }
  return ev;
}
const lastGroup = g => g.events.length ? g.events[g.events.length - 1].group : -1;

/* ---------- logging ---------- */
/* The log tells what happened, not what a script meant to do (combination sweep: "X can't be banished." followed by "X was banished.").
 move() notes each card that didn't go where asked; a later line of the same action that claims it did is corrected here, for every script. */
function log(g, t) { if (g.quiet) return;
  if (g.unmoved) for (const u of g.unmoved) { if (!t.includes(u.n) || /can\u2019t|can't|instead|isn't|unaffected|kept/.test(t)) continue;
    if (u.kind === 'gy') { if (/\bsent\b[^.]*\bto the (?:GY|Graveyard)|\b(?:sent|discarded) to the (?:GY|Graveyard)/.test(t)) t += ` (Banished instead: ${u.n}.)`; }
    else if (u.kind === 'hand') { if (/to (?:the|its owner\u2019s|its owner's|their) hand/.test(t)) return; }
    else if (/\bbanish(?:ed|es)\b|removed from play/i.test(t)) { const rest = t.replace(u.n + ', ', '').replace(new RegExp(',? (?:and )?' + u.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), ''); if (rest === t || !/, | and /.test(t)) return; t = rest; } }
  g.log.push(t); if (g.log.length > 300) g.log.splice(0, 100); }
const notMoved = (g, c, kind) => (g.unmoved || (g.unmoved = [])).push({ n: D(c).n, kind });
const PN = (g, p) => g.cfg.names ? g.cfg.names[p] : 'Player ' + (p + 1);
const shown = (g, c) => (c.zone === 'm' || c.zone === 'st') && c.pos === 'set' ? 'a face-down card' : name(c);

/* ---------- prompts ---------- */
function* ask(g, p, type, text, opts, min = 1, max = 1, extra = {}) {
  if (!opts.length) return [];
  if (type === 'pick' && min >= opts.length && max >= opts.length && !extra.always) return opts.map(o => o.key);
  const r = yield { p, type, text, opts, min: Math.min(min, opts.length), max: Math.min(max, opts.length), ...extra };
  return r;
}
function* pick(g, p, text, cards, min = 1, max = 1, hint) {
  cards = ssPickable(g, p, text, cards);
  // a card that can't be used to pay a cost (forbid {type: 'costUse'}: Vicious Claw ruling 5) isn't offered to one
  if (g.inCost) { const n = cards.length; cards = cards.filter(x => !(x && x.zone === 'hand' && forbid(g, { type: 'costUse', c: x, p }))); if (cards.length < n) min = Math.min(min, cards.length); }
  if (!cards.length) return [];
  const r = yield* ask(g, p, 'pick', text, cards.map(c => ({ key: 'u' + c.u, u: c.u, label: shown(g, c) === 'a face-down card' && c.ctrl !== p ? 'Face-down card' : name(c) })), min, max, { hint });
  return r.map(k => cards.find(c => 'u' + c.u === k)).filter(Boolean);
}
/* A choice of what an effect Special Summons lists only monsters that can be Special Summoned now (2026-11-28 audit, findings edison-05..21,
 goat-05/06/11: Call of the Haunted, Mystic Tomato, Pyramid Turtle, Book of Life and about 380 scripts offered Judgment Dragon, Tsukuyomi or
 Spirit of the Pharaoh and then summoned nothing). While a link is being activated or resolves (not its cost), a pick whose prompt says
 "Special Summon" drops the hand, Deck, GY and banished monsters forbid() refuses (summoning conditions, Vanity's Fiend, Koa'ki Meiru
 Drago). Extra Deck monsters are left to the script, which knows whether it is a Fusion or Synchro Summon. Zones are not checked here. */
function ssPickable(g, p, text, cards) {
  // a cost that Tributes doesn't offer a monster that can't be Tributed (Mind Control's monster for Metamorphosis, Summoner Monk)
  if (g.inCost && g.costEff && /Tribut/i.test(text || '') && costTributes(g.costEff.c, g.costEff.eff)) cards = cards.filter(x => !x || !x.flags || !noTribCost(x));
  // a pick made while a link is being activated (its target step) chooses targets: "can't be targeted" cards and Aurkus' Lightsworn are
  // left out, so the about 45 scripts that pick and fill L.t by hand target through the same check as tgt() (2026-11-28 audit)
  if (g.lockL && !g.inCost && !g.pickNoTarget) cards = cards.filter(x => !x || !x.id || canTarget(g, x, g.lockL));
  if (g.inCost || !(g.resolvingL || g.lockL) || !/Special Summon/i.test(text || '')) return cards;
  // L.ssProper: cards the resolving script summons as their own way (o.proper; Last Will with Toon Mermaid, fixer M)
  const pr = (g.resolvingL && g.resolvingL.ssProper) || [];
  return cards.filter(x => !(x && x.id && isMon(x) && ['hand', 'deck', 'gy', 'ban'].includes(x.zone)) || !forbid(g, { type: 'ss', c: x, p, how: 'special', inCond: true, proper: pr.includes(x.u) }));   // inCond: see legacyLock
}
function* yn(g, p, text) { const r = yield* ask(g, p, 'yesno', text, [{ key: 'y', label: 'Yes' }, { key: 'n', label: 'No' }]); return r[0] === 'y'; }
/* Declaring a card name (2026-11-28 audit, E4b: Mind Crush, Prohibition, Cloak and Dagger listed names from the opponent's Deck, which leaks
 hidden information online): every card name in the format's pool that passes filter(d), names seen in public zones (GYs, banished, face-up
 field) first (the AI answers with the first option). The prompt is a 'choose' with declare: true, so the client can show a search box. */
function* declareName(g, p, text, filter = () => true) {
  const ok = d => !!d && d.k !== 'token' && !d.probe && filter(d), pub = [];
  for (const q of [1 - p, p]) for (const z of ['gy', 'ban']) for (const x of g.p[q][z]) pub.push(D(x).n);
  for (const x of allField(g)) if (faceUp(x)) pub.push(D(x).n);
  const first = [...new Set(pub)].filter(n => ok(BYNAME.get(n))), rest = [...BYNAME.values()].filter(d => ok(d) && !first.includes(d.n)).map(d => d.n).sort();
  const names = [...first, ...rest]; if (!names.length) return null;
  const r = yield* ask(g, p, 'choose', text, names.map((l, i) => ({ key: 'c' + i, label: l })), 1, 1, { declare: true, suggested: first.length });
  return names[+r[0].slice(1)];
}
/* Cards shown to one player only (2026-11-28 audit, E4b: Morphtronic Celfon ruling 7, "you do not show your opponent the cards"): a 'choose'
 prompt to that player with reveal: [card u...], answered with OK. Nothing goes to the shared log. */
function* revealTo(g, p, cards, text) { if (!cards.length) return; yield* ask(g, p, 'choose', text, [{ key: 'ok', label: 'OK' }], 1, 1, { reveal: cards.map(x => x.u), private: true }); }
// "look at your opponent's hand": log it and show the whole hand to the player who looks, before any pick from it (R-1014, 2026-11-30:
// Trap Dustshoot only wrote the hand to the log and its pick listed only monsters, so with no monster the player saw nothing)
function* lookAtHand(g, p, who) { const h = g.p[who].hand; log(g, `${PN(g, who)}'s hand: ${h.length ? h.map(x => D(x).n).join(', ') : 'no cards'}.`); yield* revealTo(g, p, h, `${PN(g, who)}'s hand`); return h; }
function* choose(g, p, text, labels) { if (g.resolvingL && /which position\?$/i.test(text)) g.resolvingL.posAsked = true;
  const r = yield* ask(g, p, 'choose', text, labels.map((l, i) => ({ key: 'c' + i, label: l }))); return +r[0].slice(1); }

/* ---------- life points, drawing, moving by effects ---------- */
function checkLP(g) {
  const a = g.p[0].lp <= 0, b = g.p[1].lp <= 0;
  if (a || b) { g.p[0].lp = Math.max(0, g.p[0].lp); g.p[1].lp = Math.max(0, g.p[1].lp); g.winner = a && b ? -1 : a ? 1 : 0; g.why = a && b ? 'Both players hit 0 LP' : `${PN(g, a ? 0 : 1)} hit 0 LP`; log(g, g.why + '.'); throw new Over(); }
}
// the damage p takes after every "damage" static (Des Wombat, Ring of Defense, Prime Material Dragon): a number, or {gain}
/* cont.dmg(g, src, p, n, o) hooks: a number sets the amount, {gain} turns it into a gain, {redirect: q} sends it to q instead (Amazoness Swords
 Woman, Metal Fiend Token). A redirect is applied after every other hook has set the amount (Kuriboh's 0, Stone Statue of the Aztecs'
 double), and redirected damage is never redirected again (o.redirected: two Swords Women looped forever; pool reviews edison-h01, goat-h01). */
function dmgAmount(g, p, n, o) { let to = null;
  for (const [s, ct] of statics(g)) if (ct.dmg) { const r = ct.dmg(g, s, p, n, o); if (r && r.gain) { if (o.fromGain) continue; return { gain: r.gain }; } if (r && r.redirect != null) { if (!o.redirected && to == null) to = r.redirect; continue; } if (typeof r === 'number') n = r; }
  return to != null && n > 0 ? { redirect: to, n } : n; }
function damage(g, p, n, o = {}) { return damageMany(g, [[p, n]], o)[0]; }
/* Damage to several players at once (Ring of Destruction, Fairy Wind, Snake Deity...): every amount goes through the damage statics, all
 LP drop together, then one LP check, so both at 0 is a draw (2026-11-27 audit: Ring of Destruction lowered the opponent's LP by hand,
 skipping Des Wombat and Ring of Defense). Returns the damage each took. */
function damageMany(g, list, o = {}) {
  const amts = list.map(([p, n]) => [p, dmgAmount(g, p, n, o)]), out = [];
  for (const [p, r] of amts) { if (r && r.gain) { gain(g, p, r.gain, { fromDmg: true }); out.push(0); continue; } if (r && r.redirect != null) { out.push(0); damageMany(g, [[r.redirect, r.n]], { ...o, redirected: true }); continue; } const n = r > 0 ? r : 0; out.push(n); if (!n) continue;
    g.p[p].lp -= n; log(g, `${PN(g, p)} took ${n} ${o.battle ? 'battle ' : ''}damage.`); }
  amts.forEach(([p], i) => { if (out[i]) emit(g, { type: 'damage', p, n: out[i], battle: !!o.battle, src: o.src, srcP: o.srcP, direct: !!o.direct, ...(o.redirected ? { redirected: true } : null) }); });
  if (out.some(Boolean)) checkLP(g); return out;
}
// a card that wins the duel (Exodia, Destiny Board): p wins, why says how (Classic cards, 2026-11-25)
// "you win when you have all of these in your hand": a script's self.handWin(g, c, p) on any card in that hand
const handWinner = (g, p) => g.p[p].lp > 0 && g.p[p].hand.find(x => { const sc = SC(x); return !!(sc && sc.self && sc.self.handWin && sc.self.handWin(g, x, p)); });
function handWin(g, p) { const x = handWinner(g, p); if (x) winDuel(g, p, `${PN(g, p)} won with ${D(x).n}`); }
// both players completing it at once is a draw (Exodia ruling 1; pool wave 2, goat-m05)
function handWins(g, ps) { const w = ps.filter(p => handWinner(g, p)); if (w.length > 1) winDuel(g, -1, 'Both players won at once: a draw'); for (const p of ps) handWin(g, p); }
function winDuel(g, p, why) { g.winner = p; g.why = why; log(g, why + '.'); throw new Over(); }
// coin tosses and dice rolls, from the duel's own seeded random (replays and the computer's copies stay the same)
function coin(g, p) { const h = g.rnd() < 0.5; log(g, `${PN(g, p)} tossed a coin: ${h ? 'Heads' : 'Tails'}.`); return h; }
/* k coin tosses by one effect: p may redo all of them once per turn with a face-up Second Coin Toss (its text and rulings; pool wave 1,
 P1c: goat-h05, only Sand Gambler's file checked it). Returns the list of results (true for Heads). */
function* flips(g, p, k = 1) {
  let r = Array.from({ length: k }, () => coin(g, p));
  const sct = g.p[p].st.find(x => x && faceUp(x) && name(x) === 'Second Coin Toss' && !negd(g, x));
  const used = g.sctUsed || (g.sctUsed = [0, 0]);
  if (sct && used[p] !== g.turnNo && (yield* yn(g, p, `Your coin toss came up ${r.map(h => h ? 'Heads' : 'Tails').join(', ')}. Use Second Coin Toss to redo it?`))) {
    used[p] = g.turnNo; log(g, `${PN(g, p)} redid the coin toss with Second Coin Toss.`); r = Array.from({ length: k }, () => coin(g, p)); }
  if (g.resolvingL) (g.resolvingL.flips || (g.resolvingL.flips = [])).push(...r);   // the final results, after any redo
  return r;
}
function dice(g, p) { const n = 1 + Math.floor(g.rnd() * 6); log(g, `${PN(g, p)} rolled a ${n}.`); return n; }
/* One shared die roll (2026-11-28 audit, goat-07): rolls k dice for player p and lets a player with an unused Dice Re-Roll this turn
 (g.reroll[q] = {turn, used}) have them rolled again, every die of that roll together (Dice Re-Roll ruling 4: Roulette Barrel's two dice).
 Returns the number (k = 1) or the list. Card scripts call yield* L.roll(g, p) in place of dice(). */
function* roll(g, p, k = 1) {
  let ns = []; for (let i = 0; i < k; i++) ns.push(dice(g, p));
  for (const q of [p, 1 - p]) {
    const r = g.reroll && g.reroll[q];
    if (r && r.turn === g.turnNo && !r.used && (yield* yn(g, q, `${PN(g, p)} rolled ${ns.join(' and ')}. Use Dice Re-Roll to roll again?`))) { r.used = true; log(g, `${PN(g, q)} used Dice Re-Roll.`); ns = []; for (let i = 0; i < k; i++) ns.push(dice(g, p)); }
  }
  return k === 1 ? ns[0] : ns;
}
/* Gaining or paying LP is something that happens: an 'lp' event in its own group, so a "when ... you can" trigger on an earlier event of the
 same effect misses its timing (2026-11-28 audit, Upstart Goblin site ruling: "If Infernity Archfiend is drawn by this effect, it misses its
 timing"), and LP watchers can read it. */
// o.same: the gain happens at the same time as what came before it ("destroy ..., and if you do, gain": Ancient Fairy Dragon, so Geartown
// destroyed by it doesn't miss its timing; pass2 edison-05); by default it is a later event ("then": Upstart Goblin and Infernity Archfiend)
function lpEv(g, p, n, kind, o = {}) { if (!o.same) g.group++; emit(g, { type: 'lp', p, n, kind }); }
// cont.gainDmg(g, src, p, n) -> true: player p's LP gain is damage instead (Bad Reaction to Simochi, Darklord Nurse Reficule), a
// replacement, so the LP never goes up and negation (Skill Drain, Jinzo) is honored (pool wave 1, P2a, edison-h06). A gain that damage
// was turned into isn't turned back.
function gain(g, p, n, o) { if (n <= 0) return;
  if (!(o && o.noTurn)) for (const [s, ct] of statics(g)) if (ct.gainDmg && ct.gainDmg(g, s, p, n)) { log(g, `${name(s)} turned ${PN(g, p)}'s ${n} LP gain into damage.`); damage(g, p, n, { src: s, srcP: s.ctrl, fromGain: true }); return; }
  g.p[p].lp += n; log(g, `${PN(g, p)} gained ${n} LP.`); lpEv(g, p, n, 'gain', o); }
/* An LP payment hook (2026-11-28 audit, goat-09: Spell Economics, "You don't pay LP to activate Spell Cards"): while a Spell Card's
 activation pays its cost, a face-up, not negated static cont.noSpellLP(g, src, p) waives it (ruling 1: not a Spell's effect like
 Archfiend's Oath; ruling 2: only its controller). spellLPFree(g, p) answers for a cond. */
const spellLPFree = (g, p) => statics(g).some(([s, ct]) => ct.noSpellLP && ct.noSpellLP(g, s, p));
/* Can player p pay n LP as a cost (2026-11-28 audit, E4)? Goat: no payment may bring the LP to 0 (Netrep Q&A on Imperial Order, Curtis
 Schultz 2003: "They cannot choose to pay if it would make their Life Points become 0"; Skull Archfiend of Lightning: "enough Life Points to
 remain above 0"). Edison: the site and archive are silent, so EDOPro's Duel.CheckLPCost applies (a cost up to the current LP can be paid,
 and the player then loses). c (optional): the Spell Card whose activation pays, which Spell Economics makes free. */
/* The most LP player p can pay (lpPayable): all of it in Edison, all but 1 in Goat. */
const lpPayable = (g, p) => FMT === 'goat' ? g.p[p].lp - 1 : g.p[p].lp;
const canPay = (g, p, n, c) => (c && isSpell(c) && spellLPFree(g, p)) || (FMT === 'goat' ? g.p[p].lp > n : g.p[p].lp >= n);
// an effect whose activation cost pays a stated amount of LP ("pay 800 LP"; not "pay up to": Psychic Commander, Brain Research Lab ruling 14)
const LPCOST_RE = /\b(?:pay|paying) (?!up to)\d+ (?:LP|Life Points)/i;
function pay(g, p, n) {
  // a counter placed instead of the LP (Brain Research Lab: cont.lpInstead, chosen as the effect was activated; see activate)
  if (n > 0 && g.inCost && g.lpInstead && g.lpInstead.p === p && g.costEff && g.costEff.c === g.lpInstead.c) { const { src, ct } = g.lpInstead; g.lpInstead = null; ct.lpInstead.place(g, src, p, n); return; }
  if (n > 0 && g.inCost && g.costEff && g.costEff.eff && g.costEff.eff.type === 'act' && isSpell(g.costEff.c) && spellLPFree(g, p)) { log(g, `${PN(g, p)} paid no LP (Spell Economics).`); return; }
  g.p[p].lp -= n; log(g, `${PN(g, p)} paid ${n} LP.`); if (n > 0) lpEv(g, p, n, 'pay');
  if (g.p[p].lp <= 0) checkLP(g); }   // paying to 0 loses the duel, as damage does (Edison can pay its whole LP; pass2 edison-10)
/* Lingering effects that check drawn cards (Deck Devastation Virus: "is destroyed immediately and cannot chain its effect (because this
 does not start a Chain)"; a draw by an effect is checked once that effect has resolved: archive) register with E.lib.onDraw(f), called
 as f(g, cards) with no chain link. */
const DRAW_HOOKS = [];
function drawnCheck(g, cs) { for (const f of DRAW_HOOKS) f(g, cs); }
function draw(g, p, n = 1, o = {}) {
  const drawn = [];
  try {
    for (let i = 0; i < n; i++) {
      if (forbid(g, { type: 'draw', p })) return;
      const P = g.p[p]; if (!P.deck.length) { g.winner = 1 - p; g.why = `${PN(g, p)} couldn't draw`; log(g, g.why + '.'); throw new Over(); }
      const c = P.deck[P.deck.length - 1]; move(g, c, 'hand', { reason: 'draw', ...(o.normal ? { normal: true } : null) }); drawn.push(c);
    }
    if (n) log(g, `${PN(g, p)} drew ${n === 1 ? 'a card' : n + ' cards'}.`);
  } finally { if (drawn.length && DRAW_HOOKS.length && g.winner == null) { if (g.resolvingL) (g.drawPend || (g.drawPend = [])).push(...drawn); else drawnCheck(g, drawn); } }
}
function mill(g, p, n, o = {}) { const out = []; for (let i = 0; i < n && g.p[p].deck.length; i++) { const c = g.p[p].deck[g.p[p].deck.length - 1]; move(g, c, 'gy', { reason: o.reason || 'effect' }); out.push(c); } const gy = out.filter(c => c.zone === 'gy'), bn = out.filter(c => c.zone === 'ban');
  if (gy.length) log(g, `${PN(g, p)} sent ${gy.map(name).join(', ')} from the Deck to the GY.`); if (bn.length) log(g, `${bn.map(name).join(', ')} ${bn.length > 1 ? 'were' : 'was'} banished from the Deck instead.`); return out; }
function* search(g, p, filter, text, to = 'hand') {
  if (to === 'hand' && forbid(g, { type: 'search', p })) { log(g, 'Cards can\u2019t be added from the Deck right now.'); return null; }
  const cands = g.p[p].deck.filter(filter); if (!cands.length) { shuffleDeck(g, p); return null; }
  const [c] = yield* pick(g, p, text, cands, 1, 1, 'good');
  if (c) { if (to === 'hand') { move(g, c, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(c)} from the Deck to the hand.`); } else { move(g, c, to, { reason: 'effect' }); log(g, `${PN(g, p)} sent ${name(c)} from the Deck to the GY.`); } }
  shuffleDeck(g, p); return c;
}
/* Destroy: checks "can't be destroyed", returns the cards destroyed. */
function destroy(g, cards, o = {}) {
  const out = [], moved = []; const group = o.group != null ? o.group : g.group;
  const by = o.by != null ? o.by : !o.battle && g.resolvingL ? g.resolvingL.p : undefined;   // the player whose effect destroys (move's by)
  // the card doing the destroying: the script's src, else the chain link resolving now (2026-11-26: Mirror Force passed no src, so
  // "unaffected by Traps" monsters like Wildheart were still destroyed). Found before any replacement, so replace hooks read it, and the
  // destroy event carries it (pool wave 1, P1b, goat-h03 and edison-h15: Different Dimension Dragon, White Hole, Miracle Flipper)
  const src = o.src || (!o.battle && !o.rule && g.resolvingL ? g.resolvingL.c : null);
  const ro = { ...o, by, batch: o.batch || cards, ...(src ? { src } : null) };
  for (const c of cards) {
    if (!c || !onField(c)) continue;
    // a monster already destroyed by this battle (waiting to leave after damage calculation) isn't destroyed again by an effect: it is
    // destroyed by battle (2026-11-28 audit, edison-21: Red Dragon Archfiend's effect and XX-Saber Emmersblade)
    if (!o.battle && c.flags.battleDoomed) continue;
    if (o.battle && cantBattleDestroy(g, c)) continue;
    if (!o.battle && !o.rule && faceUp(c) && has(g, c, 'noEffectDestroy')) continue;
    const rp = replaced(g, c, ro); if (rp === 'moved') { moved.push(c); continue; } if (rp) { if (o.replacedOut) o.replacedOut.push(c); continue; }
    if (!o.battle && !o.rule && !o.noUnaff && src && unaffBy(g, c, src, by)) continue;
    if (!o.battle && !o.rule && src && faceUp(c) && isTrap(src) && has(g, c, 'noTrapDestroy')) continue;   // "can't be destroyed by Trap effects" (Jade Knight)
    out.push(c);
  }
  // cards destroyed together leave together: every protection is checked first, while all of them are still on the field
  // (2026-11-26: a Dark Hole that removed The Lady in Wight or Orichalcos Shunoros first also destroyed what they protect)
  const leaving = new Set(out);
  for (const c of out) move(g, c, o.banish ? 'ban' : 'gy', { leaving, reason: o.battle ? 'battle' : 'effect', destroyed: true, battle: !!o.battle, killer: o.killer, by, group, noLater: true, ...(src && !o.battle ? { src } : null), ...(o.rule ? { rule: true } : null), ...(o.linkDestroy ? { linkDestroy: true } : null) });
  if (!o.noFlush) flushLater(g, group);
  if (out.length && !o.quietLog) log(g, `${out.map(x => x.snapName || name(x)).join(', ')} ${out.length > 1 ? 'were' : 'was'} destroyed${o.banish ? ' and banished' : ''}.`);
  return moved.length ? [...out, ...moved] : out;   // a card destroyed that went elsewhere instead of the GY still counts as destroyed
}
function replaced(g, c, o) { // "destroy X instead" style effects
  const sc = SC(c); if (sc && sc.self && sc.self.replaceDestroy && faceUp(c) && !negd(g, c) && sc.self.replaceDestroy(g, c, o)) return true;
  for (const [s, ct] of statics(g)) if (ct.replaceDestroy && ct.replaceDestroy(g, s, c, o)) {
    // ct.standInStack: equips destroyed together instead (Ebon Steed with Spirit of the Six Samurai, its ruling 2; pool wave 1, pass 2)
    if (ct.standInStack) for (const [s2, ct2] of statics(g)) if (s2 !== s && ct2.standInStack && ct2.replaceDestroy && onField(s2)) ct2.replaceDestroy(g, s2, c, o);
    return true; }
  // optional replacements the player chooses ("you can destroy another ... instead"): the answer askReplace got, else the first option
  for (const [h, r] of replAsks(g, c)) {
    if (g.replBusy && g.replBusy.length) break;   // the card destroyed instead doesn't use a replacement of its own (no replacement loops)
    const xs = r.opts(g, h, c, o); if (!xs || !xs.length) continue;
    const plan = g.replPlan && g.replPlan[h.u + ':' + c.u];
    if (plan && plan.no) continue;
    if (!plan && r.unasked === 'no') continue;
    const x = plan && xs.includes(plan.pick) ? plan.pick : xs[0];
    (g.replBusy || (g.replBusy = [])).push(h);
    try { const v = r.apply(g, h, c, o, x); if (v) return v; } finally { g.replBusy.pop(); }
  }
  return false;
}
/* Optional "instead" replacements (2026-11-28 audit, E3b: Six Samurai, Nettles, Clear Vice Dragon, Morphtronic Slingen, Power Tool Dragon,
 Crystal Beasts). A card describes one as self.replaceAsk (while it is face-up and not negated) or cont.replaceAsk (a static, for any card):
   { opts(g, h, c, o): the cards it could use instead (or [true] for a plain yes/no), empty when it can't apply to c now; o.batch is every
     card destroyed together, which can't stand in for each other (Six Samurai ruling 14);
     text(g, h, c): the question; pickText; who(g, h, c): who answers (default the controller of h);
     apply(g, h, c, o, x): does it, true when c is no longer destroyed (or went elsewhere instead) }
 destroy() is synchronous, so the engine asks before the destruction while it still can (askReplace): when a chain link is about to
 resolve, for the cards it would destroy (wouldDestroy), and in the Damage Step before battle destruction. The answers sit in g.replPlan
 for that destruction; a destruction the engine couldn't foresee applies the first option (unasked: 'no' leaves it off instead).
 Rulings: Six Samurai "you choose ... when the destruction occurs", each protected one needs its own substitute (rulings 12 to 14); Crystal
 Beasts "you choose ... at the time the destroyed monster would be sent to the Graveyard" (ruling 3), no chain (ruling 4). */
function replAsks(g, c) {
  const out = []; const sc = SC(c);
  if (sc && sc.self && sc.self.replaceAsk && onField(c) && faceUp(c) && !negd(g, c)) out.push([c, sc.self.replaceAsk]);
  for (const [s, ct] of statics(g)) if (ct.replaceAsk) out[ct.replaceAsk.first ? 'unshift' : 'push']([s, ct.replaceAsk]);
  return out;
}
/* The common shape: "if this card would be destroyed, you can <destroy / discard / send to the GY> <a card from pool> instead". how: 'destroy'
 (default), 'discard' (from the hand) or 'gy'. A card destroyed in the same destruction can't stand in (o.batch). */
function replaceOther(pool, text, pickText, how = 'destroy', cond) {
  return { opts: (g, h, c, o) => h !== c || (cond && !cond(g, c, o)) ? [] : (pool(g, c, o) || []).filter(x => x && x !== c && !(o.batch && o.batch.includes(x)) && (how === 'discard' ? x.zone === 'hand' : onField(x))),
    text: (g, h, c) => text.replace('%s', name(c)), pickText: () => pickText,
    apply: (g, h, c, o, x) => {
      if (how === 'destroy') { const out = []; if (!destroy(g, [x], { by: c.ctrl, src: c, quietLog: true, replacedOut: out }).length && !out.length) return false; }
      else { move(g, x, 'gy', { reason: how === 'discard' ? 'discard' : 'effect', by: c.ctrl }); if (onField(x) || x.zone === 'hand') return false; }
      log(g, `${PN(g, c.ctrl)} ${how === 'destroy' ? 'destroyed' : how === 'discard' ? 'discarded' : 'sent'} ${name(x)} instead of ${name(c)}${how === 'gy' ? ' to the GY' : ''}.`); return true; } };
}
// A Union Monster equipped by its own effect: "If the equipped monster would be destroyed, destroy this card instead" (cont.replaceDestroy)
const unionStandIn = (g, src, m, o) => {
  if (o.rule || src.zone !== 'st' || src.equipTo !== m.u || !src.flags.union || !faceUp(src)) return false;
  if (o.batch && o.batch.includes(src)) return false;   // destroyed by the same effect as its monster: no replacement (pass2 edison-06: Gearframe, Peacekeeper)
  if (replaced(g, src, { ...o, battle: false, batch: [src] })) return true;
  move(g, src, 'gy', { reason: o.battle ? 'battle' : 'effect', destroyed: true, by: o.by, ...(o.src && !o.battle ? { src: o.src } : null) }); log(g, `${D(src).n} was destroyed instead of ${name(m)}.`); return true; };
// the Union Monsters printed before Machina Gearframe and Heavy Mech Support Platform replace destruction by battle only (their archive
// entries: "destroyed by battle"; Heavy Mech Support Platform's ruling: its wider wording "does not apply to previous Union Monsters")
const unionStandInBattle = (g, src, m, o) => !!o.battle && unionStandIn(g, src, m, o);
/* The Crystal Beast rule: "If this face-up card in your possession is destroyed in a Monster Zone, you can place it face-up in your Spell &
 Trap Zone as a Continuous Spell Card, instead of sending it to the GY" (2026-11-28 audit, edison-16): an optional replacement with no chain
 (rulings 3 and 4), chosen when it would go to the GY, by its controller then (ruling 7); not while negated (Skill Drain, ruling 11), not
 when it is banished instead (Bottomless Trap Hole, Dark Magician of Chaos: rulings 9 and 10); Macro Cosmos doesn't stop it (ruling 8).
 It is still destroyed (destroy() counts it). placed(g, p) tells the card file (Crystal Tree's event). */
// a zone held by an Equip Card equipped to it counts as free: that Equip leaves with it first (Premature Burial ruling: "Premature Burial is
// also destroyed and then you can choose to put that Crystal Beast into the now empty Zone"; pass2 edison-16)
const cbEquipZone = (g, c) => g.p[c.ctrl].st.find(x => x && x.equipTo === c.u);
const cbReplace = placed => ({ opts: (g, h, c, o) => h === c && c.zone === 'm' && !o.banish && !banishesOnLeave(g, c) && !(o.battle && (c.flags.bkBanish || battleRedirect(g, c, o) || (o.killer && onField(o.killer) && faceUp(o.killer) && has(g, o.killer, 'battleBanish')))) && (freeST(g, c.ctrl) >= 0 || cbEquipZone(g, c)) ? [true] : [],
  text: (g, h, c) => `Place ${name(c)} face-up in your Spell & Trap Zone instead of sending it to the GY?`,
  apply: (g, h, c, o) => { const p = c.ctrl; if (freeST(g, p) < 0) { const eq = cbEquipZone(g, c); if (eq) { eq.equipTo = null; move(g, eq, 'gy', { reason: 'rule', noLater: true }); } }
    move(g, c, 'st', { ctrl: p, pos: 'up', reason: o.battle ? 'battle' : 'effect', destroyed: true, battle: !!o.battle, killer: o.killer, by: o.by, noLater: true, ...(o.src && !o.battle ? { src: o.src } : null) });
    if (c.zone !== 'st') return false; log(g, `${PN(g, p)} placed ${D(c).n} in the Spell & Trap Zone as a Continuous Spell instead.`); if (placed) placed(g, p); return 'moved'; } });
function* askReplace(g, cs, o = {}) {
  const plan = {}, used = new Set(), once = new Map(); cs = [...new Set((cs || []).filter(c => c && onField(c)))];
  for (const c of cs) {
    if (!o.battle && faceUp(c) && has(g, c, 'noEffectDestroy')) continue;
    for (const [h, r] of replAsks(g, c)) {
      const xs = (r.opts(g, h, c, { ...o, batch: o.batch || cs, ...(o.killerOf ? { killer: o.killerOf(c) } : null) }) || []).filter(x => x === true || !used.has(x)); if (!xs.length) continue;
      const p = r.who ? r.who(g, h, c) : h.ctrl, key = h.u + ':' + c.u;
      // r.once: one answer covers every card of the destruction (Telekinetic Shocker ruling 3)
      if (r.once && once.has(h.u)) { plan[key] = once.get(h.u); if (plan[key].no) continue; break; }
      if (!(yield* yn(g, p, r.text(g, h, c)))) { plan[key] = { no: true }; if (r.once) once.set(h.u, plan[key]); continue; }
      let x = xs[0]; if (xs.length > 1) [x] = yield* pick(g, p, r.pickText ? r.pickText(g, h, c) : 'Use which card instead?', xs, 1, 1, 'cost');
      plan[key] = { pick: x }; if (x !== true) used.add(x); if (r.once) once.set(h.u, plan[key]); break;
    }
  }
  return plan;
}
/* What a chain link would destroy when it resolves (2026-11-27 audit: Starlight Road, My Body as a Shield, Prime Material Dragon and
 Stardust Dragon asked a hand-written list in batch-1.js, so Dark Hole, Raigeki, Fissure and Judgment Dragon read as "destroys nothing",
 and Stardust's own check only read the static destroy tag, so it could negate Red Dragon Archfiend's End Phase with nothing to destroy).
 Only what is certain counts (Stardust ruling 6: not "Barrel Dragon" or "Snipe Hunter", which may or may not destroy). In order:
 1. the effect's own eff.destroys(g, c, p, L), for effects whose cards the text can't name (Red Dragon Archfiend, Bottomless Trap Hole);
 2. a card that negates an activation "and destroys it" destroys the card below it on the chain, if that card is on the field
    (Solemn Judgment or Magic Jammer on a Spell/Trap; EDOPro's Solemn declares the destroy only then, and a summon isn't on the field yet,
    Stardust ruling 8);
 3. a destroy effect's one "destroy all ..." (or "the face-up monster ... with the lowest/highest ATK/DEF") sentence, read from the text,
    plus its targets; 4. its targets on the field; 5. the monster it battles or the monsters just summoned, when the text says "that monster". */
const DW_SUFFIX = [
  [/^on the field\b/, null], [/^(?:that )?(?:your opponent|they) controls?\b|^on your opponent's side of the field\b|^in your opponent's spell (?:&|and) trap (?:card )?zones\b/, 'opp'],
  [/^(?:that )?you control\b|^on your side of the field\b/, 'me'], [/^each player controls\b/, null],
];
function dwParse(g, L, phrase) {
  let s = phrase.toLowerCase().replace(/"/g, '').replace(/\s+/g, ' ').trim()
    .replace(/(?:,| and (?:inflict|draw|then|if|take|gain|you|your|banish|send|return|special)| then | also\b| \(| except this card| other than this card| during the end phase).*$/, '').trim();
  let other = /^other\b/.test(s); if (other) s = s.slice(6).trim();
  let own = null; let m;
  if ((m = s.match(/^(?:of )?(?:your opponent's|their|the opponent's)\s+/))) { own = 'opp'; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(?:of )?your\s+/))) { own = 'me'; s = s.slice(m[0].length); }
  if (/^other\b/.test(s)) { other = true; s = s.slice(6).trim(); }
  let face = null, pos = null, kind = null;
  if ((m = s.match(/^(face-up|face-down|set)\s+/))) { face = m[1] === 'face-up' ? 'up' : 'down'; s = s.slice(m[0].length); }
  if ((m = s.match(/^(attack|defense) position\s+/))) { pos = m[1] === 'attack' ? 'atk' : 'def'; s = s.slice(m[0].length); }
  const quals = [];   // words before the noun: a Level, an Attribute, a Type, "Special Summoned", "Normal", "Continuous" ...
  if ((m = s.match(/^and non-(dark|light|earth|water|fire|wind) /)) && face === 'down') { const a = m[1].toUpperCase(); face = null; quals.push(x => !faceUp(x) || notAttr(x, a)); s = s.slice(m[0].length); }
  for (let k = 0; k < 4; k++) {
    if ((m = s.match(/^level (\d+)(?: or (lower|less|higher|more))? /))) { const n = +m[1], dir = m[2]; quals.push(x => faceUp(x) && (!dir ? lv(x) === n : /lower|less/.test(dir) ? lv(x) <= n : lv(x) >= n)); }
    else if ((m = s.match(/^(dark|light|earth|water|fire|wind|divine) /))) { const a = m[1].toUpperCase(); quals.push(x => faceUp(x) && isAttr(x, a)); }
    else if ((m = s.match(/^(warrior|spellcaster|fairy|fiend|zombie|machine|aqua|pyro|rock|winged beast|plant|insect|thunder|dragon|beast-warrior|beast|dinosaur|fish|sea serpent|reptile|psychic)(?:-type)? /))) { const r = m[1]; quals.push(x => faceUp(x) && race(x).toLowerCase() === r); }
    else if ((m = s.match(/^special summoned /))) quals.push(x => ['special', 'synchro', 'fusion', 'ritual'].includes(x.summonType) || D(x).k === 'token');
    else if ((m = s.match(/^normal (?=monsters?)/))) quals.push(x => D(x).k === 'normal');
    else if ((m = s.match(/^(continuous|equip|field|quick-play) (?=spell|trap|cards?)/))) { const sub = m[1][0].toUpperCase() + m[1].slice(1); quals.push(x => faceUp(x) && D(x).sub === sub); }
    else break;
    s = s.slice(m[0].length);
  }
  if ((m = s.match(/^monsters equipped with (?:an )?equip cards?(?:\(s\))?/))) { quals.push(x => allField(g).some(y => y.equipTo === x.u)); s = 'monsters' + s.slice(m[0].length); }
  if ((m = s.match(/^monster cards?\b/))) s = 'monsters' + s.slice(m[0].length);
  if ((m = s.match(/^tokens?\b/))) { quals.push(x => D(x).k === 'token'); s = 'monsters' + s.slice(m[0].length); }
  if ((m = s.match(/^spells? ?(?:and|or|&|\/) ?traps?(?: cards?)?\b/))) kind = 'st';
  else if ((m = s.match(/^spells?(?: cards?)?\b/))) kind = 'spell';
  else if ((m = s.match(/^traps?(?: cards?)?\b/))) kind = 'trap';
  else if ((m = s.match(/^monsters?\b/))) kind = 'mon';
  else if ((m = s.match(/^cards?\b/))) kind = 'card';
  if (!kind) return null; s = s.slice(m[0].length).trim();
  for (let k = 0; k < 2; k++) for (const [re, o] of DW_SUFFIX) if ((m = s.match(re))) { if (o) own = o; s = s.slice(m[0].length).trim(); break; }
  let filt = null;
  if ((m = s.match(/^(?:with|that have) (\d+) or (less|lower|more|higher) (atk|def)\b/)) || (m = s.match(/^(?:with|that have) (atk|def) (\d+) or (less|lower|more|higher)\b/))) {
    const [n, dir, st] = /\d/.test(m[1]) ? [+m[1], m[2], m[3]] : [+m[2], m[3], m[1]];
    filt = x => faceUp(x) && (/less|lower/.test(dir) ? stat(g, x, st) <= n : stat(g, x, st) >= n); s = s.slice(m[0].length).trim();
  } else if ((m = s.match(/^(?:that are )?level (\d+) or (lower|less|higher|more)\b/))) {
    const n = +m[1], dir = m[2]; filt = x => faceUp(x) && (/lower|less/.test(dir) ? lv(x) <= n : lv(x) >= n); s = s.slice(m[0].length).trim();
  }
  if (s) return null;   // a condition the reader doesn't know (Ojamuscle's names, Makiu's "DEF less than that monster's ATK"): not certain
  let cs = kind === 'mon' ? fieldMons(g) : kind === 'card' ? allField(g) : stOnField(g);
  if (kind === 'spell') cs = cs.filter(isSpell); if (kind === 'trap') cs = cs.filter(isTrap);
  if (own) cs = cs.filter(x => (x.ctrl === L.p) === (own === 'me'));
  if (face) cs = cs.filter(x => faceUp(x) === (face === 'up'));
  if (pos) cs = cs.filter(x => (pos === 'atk' ? x.pos === 'atk' : x.pos !== 'atk'));
  if (filt) cs = cs.filter(filt);
  for (const q of quals) cs = cs.filter(q);
  if (other || L.cardAct) cs = cs.filter(x => x !== L.c);
  return cs;
}
function dwText(g, L) {
  const t = String(D(L.c).ps || D(L.c).tx || '').replace(/\n/g, ' ');
  const found = [];
  for (const m of t.matchAll(/\bdestroy (?:all|every) ([^.;:]*)/gi)) found.push(dwParse(g, L, m[1]));
  for (const m of t.matchAll(/\bdestroy the (?:1 )?face-up monsters? (your opponent controls|you control|on the field) (?:that has|with) the (lowest|highest) (ATK|DEF)/gi)) {
    let cs = fieldMons(g).filter(faceUp); if (m[1] !== 'on the field') cs = cs.filter(x => (x.ctrl === L.p) === (m[1] === 'you control'));
    // which one is decided at resolution, so no single card is certain (Morphtronic Forcefield ruling 2: "uncertain to destroy" a given
    // monster, "like Fissure or Smashing Ground"), but one of them will be (My Body as a Shield ruling 1 lists Fissure): maybe + n
    found.push(Object.assign([], cs.length ? { maybe: cs, n: 1 } : {}));
  }
  return found.length === 1 ? found[0] : (found.length ? null : undefined);   // undefined: no such sentence; null: can't tell
}
// "destroy ... and remove it from play / banish it": the destroyed card is banished, so a "send it elsewhere instead of the GY" replacement
// isn't asked (Crystal Beasts under Bottomless Trap Hole, its ruling; pass2 edison-16)
const DESBAN_RE = /\bdestroy\b[^.]*\b(?:and|then)(?:,? if you do,)? (?:remove (?:it|them|that monsters?|those monsters?|that card|those cards) from play|banish (?:it|them))/i;
const COINDIE_RE = /\b(?:toss|tosses|tossed|roll|rolls|rolled)\b[^.]{0,40}\b(?:coins?|dice|a die|die)\b/i;
// o.ifResolves: what it would destroy if it resolves with the coin/die going its way (Fake Trap vs Blowback Dragon, archive; pass2 goat-04),
// as against what it certainly destroys (Stardust Dragon)
function wouldDestroy(g, L, o = {}) {
  if (!L || L.negated) return [];
  const on = xs => [...new Set((xs || []).filter(x => x && onField(x)))];
  if (L.eff.destroys) { const r = L.eff.destroys(g, L.c, L.p, L) || []; return Object.assign(on(r), r.maybe ? { maybe: on(r.maybe), n: r.n } : {}); }
  // a coin toss or die roll decides it: never certain (Stardust Dragon ruling 6: not "Barrel Dragon"; 2026-11-28 audit)
  if (!o.ifResolves && COINDIE_RE.test(String(D(L.c).ps || D(L.c).tx || ''))) return [];
  const t = String(D(L.c).ps || D(L.c).tx || '');
  if (/negate (?:the|its|that|their)? ?(?:activation|summon)[^.]*\bdestroy (?:it|that card|the card|them)\b/i.test(t)) {
    const below = g.chain[g.chain.indexOf(L) - 1], ref = (L.data && L.data.L) || below;
    if (ref && ref !== L && L.data && L.data.mode !== 'summon') return on([ref.c]);
  }
  if (!(L.tags && L.tags.destroy)) return [];
  const tg = on(L.t), txt = dwText(g, L);
  if (txt) return Object.assign(on([...txt, ...tg]), txt.maybe ? { maybe: on(txt.maybe), n: txt.n } : {});
  if (tg.length) return tg;
  if (txt === null) return [];
  const ev = L.ev;
  if (ev && /\bdestroy (?:that|the|those) (?:opponent's |attacking |battling |summoned )?monsters?\b|\bdestroy it\b/i.test(t)) {
    if (ev.a && (ev.a === L.c || ev.t === L.c)) return on([ev.a === L.c ? ev.t : ev.a]);
    if (ev.type === 'summon' && ev.cs) return on(ev.cs);
  }
  return [];
}
// Will the link certainly destroy at least one card that passes f (default: any card)? Counts a "the 1 monster with the lowest ATK" pick
// when every card it could pick passes f.
function destroysSome(g, L, f = () => true) { const r = wouldDestroy(g, L); return r.some(f) || !!(r.maybe && r.n > 0 && r.maybe.length && r.maybe.every(f)); }
// could a non-targeting Spell/Trap effect destroy any of ms? Not when each is face-up and shielded from it (self.nonTargetSafe, Different
// Dimension Dragon ruling 2: "if it is your only monster, your opponent cannot activate Raigeki, Fissure, Mirror Force"; pool wave 1, P2d)
const someDestroyable = (g, ms) => ms.some(m => !(faceUp(m) && has(g, m, 'nonTargetSafe')));
/* Rivalry of Warlords (Type) and Gozen Match (Attribute), both formats (pool wave 1, P2d, goat-h07; archive and site rulings): no face-up
 Summon or Flip Summon of another one while you control face-up monsters of one (Sets and face-down Special Summons are fine); a Tribute
 Summon of another one only when the Tributes take all of your face-up monsters; a monster of another one that arrives anyway (flipped,
 taken with Snatch Steal) goes, the one already there stays (g.oneKind remembers it), after damage calculation when an attack flipped it,
 with no chain. key(c): the Type or Attribute. */
const oneKindTribs = c => (lv(c) >= 7 ? 2 : lv(c) >= 5 ? 1 : 0);
function oneKindForbid(g, a, key) {
  if (!['ns', 'ss', 'flip'].includes(a.type) || !a.c || !a.c.id || !isMon(a.c) || a.probe || (a.type === 'ss' && a.pos === 'set')) return false;
  // the field it arrives on (Lava Golem's procedure: the opponent's); monsters arriving with it in one Summon don't count, all are
  // Summoned and then sent down to one (site ruling; combination sweep)
  const sc0 = a.type === 'ss' && a.proc && SC(a.c), who = a.p != null ? a.p : a.c.ctrl, p = sc0 && sc0.proc && sc0.proc.toOpp ? 1 - who : who;
  const together = g.ssBatch && g.resolvingL === g.ssBatch.L ? g.ssBatch.cs : [];
  const mine = monsOf(g, p).filter(x => faceUp(x) && x !== a.c && !together.includes(x)); const ks = new Set(mine.map(key));
  const asField = a.c.zone === 'm' && faceUp(a.c) ? a.c : Object.assign(Object.create(a.c), { zone: 'm', pos: 'atk', ctrl: p });
  if (ks.size !== 1 || ks.has(key(asField))) return false;
  return !(a.type === 'ns' && oneKindTribs(a.c) >= mine.length);
}
function oneKindNote(g, tag, key) { const m = g.oneKind || (g.oneKind = {}); for (const p of [0, 1]) { const ks = new Set(monsOf(g, p).filter(faceUp).map(key)); if (ks.size <= 1) m[tag + p] = ks.size ? [...ks][0] : null; } }
// a monster the attack just flipped face-up: its state self-destructions wait until damage calculation is done
const heldByBattle = (g, c) => !!(g.inDS && g.battle && g.battle.flipped === c && !g.dsCalcDone);
const oneKindHeld = heldByBattle;
// a monster with more than one Attribute (Doriado) can't stay under Gozen Match (archive: "monsters treated as having an extra Attribute are
// sent to the GY"; pool wave 2, edison-m20)
const oneKindExtra = (tag, x) => tag === 'Attribute' && attrs(x).length > 1;
const oneKindMixed = (g, key, tag) => [0, 1].some(p => { const ms = monsOf(g, p).filter(x => faceUp(x) && !oneKindHeld(g, x)); return new Set(ms.map(key)).size > 1 || ms.some(x => oneKindExtra(tag, x)); });
function* oneKindApply(g, tag, key, card, choosing) {
  for (const p of [g.tp, 1 - g.tp]) {
    const extra = monsOf(g, p).filter(x => faceUp(x) && !oneKindHeld(g, x) && oneKindExtra(tag, x));
    if (extra.length) { for (const x of extra) move(g, x, 'gy', { reason: 'rule' }); log(g, `${PN(g, p)} sent ${extra.map(x => D(x).n).join(', ')} to the GY (${card}).`); }
    const ms = monsOf(g, p).filter(x => faceUp(x) && !oneKindHeld(g, x)), ks = [...new Set(ms.map(key))]; if (ks.length < 2) continue;
    let keep = !choosing && g.oneKind && g.oneKind[tag + p];
    if (!keep || !ks.includes(keep)) keep = ks[yield* choose(g, p, `${card}: keep which ${tag}?`, ks)];
    const out = ms.filter(x => key(x) !== keep); for (const x of out) move(g, x, 'gy', { reason: 'rule' });
    log(g, `${PN(g, p)} sent ${out.map(x => D(x).n).join(', ')} to the GY (${card}).`);
  }
  oneKindNote(g, tag, key);
}
const oneKindCard = (card, tag, key) => ({
  cont: { forbid: (g, src, a) => oneKindForbid(g, a, key) },
  effs: [{ type: 'act', res: function* (g) { yield* oneKindApply(g, tag, key, card, true); } },
    { type: 'trig', loc: 'st', mand: true, noChain: true, label: `Only 1 ${tag} each`, on: (g, ev, c) => { if (!faceUp(c)) return false; if (oneKindMixed(g, key, tag)) return true; oneKindNote(g, tag, key); return false; },
      res: function* (g) { yield* oneKindApply(g, tag, key, card, false); } }] });
function cantBattleDestroy(g, c) {
  if (!faceUp(c) && c.pos !== 'def') return false;
  const n = D(c).n, neg = negd(g, c);
  if (!neg && (n === 'Spirit Reaper' || n === 'Blackwing Armor Master')) return true;
  if (has(g, c, 'noBattleDestroy')) return true;
  if (g.p[c.ctrl].noBattleDestroy === g.turnNo) return true;   // Waboku: the player's monsters this turn
  if (isFrog(c) && name(c) !== 'Frog the Jam' && fieldMons(g).some(x => faceUp(x) && effName(x) === 'Substitoad' && !negd(g, x))) return true;   // both players' Frogs (site ruling)
  if (isBW(c) && g.tp !== c.ctrl && !g.silverwindUsed[c.ctrl] && monsOf(g, c.ctrl).some(x => faceUp(x) && effName(x) === 'Blackwing - Silverwind the Ascendant' && !negd(g, x))) { g.silverwindUsed[c.ctrl] = true; return true; }
  return false;
}
/* Position choice (2026-11-27, a player report: "you can't choose the position of the monster you are Special Summoning"): with cfg.askPos
 (the play client), a monster Special Summoned by an effect whose text names no position asks its controller Attack or Defense once the
 effect has resolved (askPositions), and inherent Special Summons (contact Fusion, a summon from the hand) ask before they happen, like
 Synchro Summons always have. Off by default, so tests and the Edison site's duel play as before. */
const POS_RE = /Attack Position|Defense Position|face-down|face-up Defense|in Defense|in Attack/i;
// Only the sentences that Special Summon count (2026-11-27, a second report: a position named anywhere else in the text, like Red-Eyes
// Zombie Dragon's or Infernity Necromancer's, used to skip the question). A text with no "Special Summon" sentence falls back to all of it.
function namesPos(tx) { const ss = String(tx || '').split(/(?<=[.:;])\s+|\n/).filter(x => /Special Summon/i.test(x)); return (ss.length ? ss : [String(tx || '')]).some(x => POS_RE.test(x)); }
E.namesPos = namesPos;
function askPosFor(g) { const L = g.resolvingL; if (!g.cfg.askPos || !L || L.posAsked) return false;   /* the script already asked (Troop Dragon was asked twice; pool wave 2, edison-m42) */ const d = D(L.c); return !namesPos(d.ps || d.tx || ''); }
E.askPosQueue = (g, c, p, pos) => { if (pos !== 'set' && askPosFor(g)) (g.posAsk = g.posAsk || []).push({ c, p }); };
function* askPositions(g) {
  const q = g.posAsk; g.posAsk = null; if (!q) return;
  for (const { c, p } of q) { if (c.zone !== 'm' || c.pos === 'set' || c.ctrl !== p) continue;
    const i = yield* choose(g, p, `${name(c)}: which position?`, ['Attack Position', 'Defense Position']);
    const pos = i ? 'def' : 'atk'; if (pos !== c.pos) { c.pos = pos; log(g, `${PN(g, p)} put ${name(c)} in ${i ? 'Defense' : 'Attack'} Position.`); } }
}
/* ---------- summoning conditions (2026-11-27 audit, Group B) ----------
 Read from the card's own text, so every card with the line gets it (Blizzard, Tsukuyomi, Dark Armed Dragon, Chaos Sorcerer, BLS -
 Envoy, Absolute Zero, Gaia...). forbid() applies them to every Special Summon by an effect (ss) and to the idle procedures:
 - "Cannot be Special Summoned." (never): from anywhere, by anything (Blizzard's own effect can't revive another Blizzard).
 - "Cannot be Special Summoned from the GY / hand / Deck": that place only.
 - Summon-only monsters (nomi): "Must be Special Summoned (from your hand) by ...", "Must be Special Summoned with/by "X"",
   "Must be Fusion/Synchro Summoned", "Cannot be Special Summoned except ...", "... and Cannot be Special Summoned by other ways":
   only their own way, and never back from the GY or banished pile, even after a proper summon (Dark Armed Dragon ruling 3, the
   Edison archive on Absolute Zero and Gaia, the Goat archive on Dark Paladin; EDOPro's summon condition says the same).
 - "Must first be Special Summoned ..." and "This card can only be Special Summoned by ..." (the older wording the 2010 text
   rewrote as "Must first be": Silpheed, Fenrir, Soul of Purity and Light, Air Neos): their own way first; once properly summoned
   they can come back from the GY or banished pile (Chaos Sorcerer archive: "If successfully summoned ... Call of the Haunted").
 - By rule, Fusion, Synchro and Ritual Monsters in the GY or banished come back only if they were properly summoned
   (Metamorphosis ruling: it "does not properly Summon a Fusion Monster, so you cannot use Monster Reborn on it afterwards").
 A summon is "its own way" when it is the card's procedure (specialProc, the idle option: a.proc), a Fusion/Synchro/Ritual Summon
 its text asks for (a.how), an effect of the card itself, or an effect of a card its condition names ("with "Dark Fusion"", "by
 "Armed Dragon LV5""), found from a.src, the card activating now (g.ssSrc) or the link resolving. c.proper marks a proper summon;
 it lasts through the field, GY and banished pile and is lost in the hand, Deck or Extra Deck. o.proper on ss() forces it. */
const SSC = new Map();
/* Stand-ins: a Token and a Level 8 Effect Monster, then every Attribute with every Type (Level 4 Effect Monsters). A lock counts as total
 only when all of them are forbidden: the Barrier Statues and Rivalry of Warlords forbid all but one Attribute or Type, so cards that
 Special Summon stay available there and each candidate is checked on its own (ssable/canSS) (2026-11-28 audit, pool review edison-h03:
 it probed only an EARTH Beast and a DARK Fiend, so Monster Reborn, Call of the Haunted and Reasoning were never offered under a Statue). */
const PROBE_TYPES = ['Aqua', 'Beast', 'Beast-Warrior', 'Dinosaur', 'Dragon', 'Fairy', 'Fiend', 'Fish', 'Insect', 'Machine', 'Plant', 'Psychic', 'Pyro', 'Reptile', 'Rock', 'Sea Serpent', 'Spellcaster', 'Thunder', 'Warrior', 'Winged Beast', 'Zombie', 'Divine-Beast'];
const SS_PROBES = [
  { id: 'probe-ss-a', n: '(any monster)', k: 'token', a: 'EARTH', r: 'Beast', lv: 1, atk: '0', def: '0' },
  { id: 'probe-ss-b', n: '(any monster)', k: 'effect', a: 'DARK', r: 'Fiend', lv: 8, atk: '2500', def: '2000' },
  ...['DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'DIVINE'].flatMap(a => PROBE_TYPES.map(r => ({ id: `probe-ss-${a}-${r}`, n: '(any monster)', k: 'effect', a, r, lv: 4, atk: '1000', def: '1000' }))),
];
function ssCond(c) {
  const d = D(c); if (!d) return null; if (SSC.has(d.id)) return SSC.get(d.id);
  const r = { never: false, nomi: false, first: false, how: null, names: [], zones: [] };
  const sents = String(d.ps || d.tx || '').replace(/[\u24b8\u24c8\u00a9\u25cf\u2460-\u2469]/g, ' ').split(/(?<=[.;])\s+|\n/).map(x => x.trim()).filter(Boolean);
  if (isMonD(d) && d.k !== 'token') for (const s of sents) {
    if (!/Special Summon|Fusion Summon|Synchro Summon|Ritual Summon/i.test(s)) continue;
    if (/^(?:This (?:card|monster) )?Cannot be Special Summoned\.?$/i.test(s)) { r.never = true; continue; }
    const fz = s.match(/^(?:This card )?Cannot be Special Summoned from (?:the |your )?(GY|Graveyard|hand\/Deck|hand or Deck|Deck|hand)\.?$/i);
    if (fz) { const z = fz[1].toLowerCase(); if (/gy|graveyard/.test(z)) r.zones.push('gy'); if (/hand/.test(z)) r.zones.push('hand'); if (/deck/.test(z)) r.zones.push('deck'); continue; }
    // conditions their own scripts handle (Felgrand Dragon, Vennominon, Tyrant Dragon, Destiny HERO - Disk Commander)
    if (/except from the (?:GY|Graveyard)|by another Effect Monster|unless|the turn this card/i.test(s)) continue;
    const nomi = /Must be (?:Special|Fusion|Synchro|Ritual) Summoned|Cannot be Special Summoned,? except|cannot be Special Summoned by other ways/i.test(s);
    const first = /Must first be (?:Special|Fusion|Synchro|Ritual) Summoned|can only be Special Summoned/i.test(s);
    if (!nomi && !first) continue;
    if (nomi) r.nomi = true; else r.first = true;
    const h = s.match(/Must be (Fusion|Synchro|Ritual) Summoned|except by (Fusion|Synchro|Ritual) Summon/i); if (h) r.how = (h[1] || h[2]).toLowerCase();
    for (const m of s.matchAll(/"([^"]+)"/g)) r.names.push(m[1]);
  }
  if (r.nomi && SS_AS_FIRST.includes(d.n)) { r.nomi = false; r.first = true; }
  SSC.set(d.id, r); return r;
}
// Texts that read "Must be Special Summoned" but were ruled revivable once properly summoned: Chaos Emperor Dragon (the format sites and
// archives are silent; its 2005 text read "can only be Special Summoned by", like BLS - Envoy, and EDOPro's pre-errata version only
// limits revival to a proper summon first).
const SS_AS_FIRST = ['Chaos Emperor Dragon - Envoy of the End'];
const ssSrcOf = (g, a) => a.src || g.ssSrc || (g.resolvingL && g.resolvingL.c) || null;
function ssOwnWay(g, c, a, k) {   // is this Special Summon the card's own way (its procedure, its Fusion/Synchro/Ritual Summon, its enabler)?
  if (a.proc || a.proper) return true;
  if (k.how && a.how === k.how) return true;
  const src = ssSrcOf(g, a); if (!src || !src.id) return false;
  if (src === c || k.names.includes(D(src).n)) return true;
  // a card whose summon "is treated as a Fusion Summon with "Dark Fusion"" (Dark Calling) counts as the card it names
  const as = String(D(src).ps || D(src).tx || '').match(/treated as (?:a |an )?(?:Special|Fusion|Synchro|Ritual) Summon (?:with|by) "([^"]+)"/i);
  return !!as && k.names.includes(as[1]);
}
function ssLimited(g, a) {   // a summoning condition stops this Special Summon (a: the forbid() action, type 'ss')
  const c = a.c; if (!c || !c.id || a.probe) return false;
  const d = D(c); if (!d || !isMonD(d) || d.k === 'token') return false;
  const k = ssCond(c), dead = c.zone === 'gy' || c.zone === 'ban';
  const src = ssSrcOf(g, a);   // "Special Summon ... ignoring its Summoning conditions" (Assault Revival) sets them all aside
  if (src && src.id && /ignoring (?:its|their|the) Summoning conditions/i.test(String(D(src).ps || D(src).tx || ''))) return false;
  if (k.never) return !a.proper && !a.proc;   // a procedure its own script gives it (The Wicked Avatar's 3-Tribute summon) is its own way
  if (k.zones.includes(c.zone)) return true;
  const own = ssOwnWay(g, c, a, k);
  if (k.nomi) return !own;
  // an Extra Deck or Ritual Monster's own effect is not its own way back: only a proper summon first (R-1006, 2026-11-30: Stardust Dragon
  // Special Summoned by Starlight Road revived itself; Starlight Road ruling: "it can't be Summoned again by any means")
  if (dead && !k.first && (isExtraD(d) || d.k === 'ritual')) return !c.proper && !(a.proc || a.proper || (k.how && a.how === k.how));
  if (dead && (k.first || isExtraD(d) || d.k === 'ritual')) return !own && !c.proper;
  if (k.first) return !own;
  return false;
}
function properSummon(g, c, o) {   // does this effect Special Summon count as properly summoning it (for a later revival)?
  const d = D(c), k = ssCond(c); if (!d || !k) return false;
  if (o.proper || (o.how && o.how === d.k)) return true;
  return (k.nomi || k.first) && ssOwnWay(g, c, { how: o.how, src: o.src }, k);
}
/* Can nothing be Special Summoned by p right now (Vanity's Fiend, the turn of Scapegoat)? Two unlike stand-in monsters are tried, so a
 lock on some monsters only (DARK only, no Tokens) doesn't count. Cards and effects that Special Summon can't be activated then
 (Vanity's Fiend rulings: "Scapegoat and Premature Burial cannot be activated"; mandatory effects still activate and summon nothing). */
function ssBlanket(g, p, src) {
  return SS_PROBES.every(pr => forbid(g, { type: 'ss', c: { id: pr.id, owner: p, ctrl: p, flags: {}, used: {}, zone: 'probe' }, p, how: 'special', src, probe: true }));
}
const canSS = (g, p, c, o = {}) => freeM(g, p) >= 0 && !forbid(g, { type: 'ss', c, p, how: o.how || 'special', src: o.src });
// can p Special Summon this monster by an effect (summoning conditions and locks; zones not counted)? Used by effects' conds
const ssable = (g, p, c, o = {}) => !!c && isMon(c) && !forbid(g, { type: 'ss', c, p, how: o.how || 'special', src: o.src, inCond: true });
// the card files' pick-list test (zones checked by the caller): summoning conditions and every lock, permanent rules included (pool wave 1, P1c)
const ssOk = (g, p, c) => !!c && isMon(c) && !forbid(g, { type: 'ss', c, p, how: 'special' });
// the generic "Special Summon from the hand/Deck" lists that never offered a Ritual Monster still not yet Ritual Summoned (kept as they were)
const rawRitual = c => D(c).k === 'ritual' && (c.zone === 'hand' || c.zone === 'deck');
function ss(g, p, c, pos = 'atk', o = {}) { // Special Summon by an effect (no negation window of its own)
  const zi = freeM(g, p); if (zi < 0) return false;
  if (forbid(g, { type: 'ss', c, p, pos, how: o.how || 'special', src: o.src, proper: o.proper })) { log(g, `${name(c)} can\u2019t be Special Summoned right now.`); return false; }
  const proper = properSummon(g, c, o);
  if (pos === 'set' && faceDownLocked(g)) pos = 'def';   // Light of Intervention ruling 4 (Cyber Jar, Nimble Momonga)
  if (pos === 'set' && !canSetBy(g, p, c)) { log(g, `${name(c)} can't be Set, so it isn't Special Summoned.`); return false; }   // Dark Simorgh
  // a move another card stopped (Necrovalley's gyHold, a forbid inside move) summons nothing and logs no summon (pass2 goat-07: Gilasaurus,
  // Spear Cretin under Necrovalley)
  if (!move(g, c, 'm', { ctrl: p, pos, reason: 'summon', group: o.group }) || c.zone !== 'm') return false;
  if (proper) c.proper = true;
  c.summonType = o.how || 'special'; c.attacks = 0; c.tributes = [];
  if (o.negate) { c.flags.negated = true; const rt = g.resolvingL ? String(D(g.resolvingL.c).ps || D(g.resolvingL.c).tx || '') : ''; if (!/effects? can(?:'t|not) be activated/i.test(rt)) c.flags.negActOk = true; }   // "it has its effects negated": they can still be activated, costs paid, and resolve negated (Junk Synchron site ruling)
  if (o.banishOnLeave) c.flags.banishOnLeave = true;
  // a text that names no position asks, whatever the script defaulted to (2026-11-27: Destiny HERO - Malicious's script forced Defense)
  if (pos !== 'set' && askPosFor(g)) (g.posAsk = g.posAsk || []).push({ c, p });
  log(g, `${PN(g, p)} Special Summoned ${pos === 'set' ? 'a monster face-down' : name(c)}${pos === 'def' ? ' in Defense Position' : ''}.`);
  if (ssBatchAdd(g, c, p, o.how || 'special', o.group)) return true;
  const ev = emit(g, { type: 'summon', cs: [c], how: o.how || 'special', p, byEffect: true }, o.group);
  g.sw = { cs: [c], p, how: o.how || 'special', group: ev.group, by: { [p]: [c] } };
  return true;
}
/* One effect that Special Summons several monsters summons them at the same time (2026-11-28 audit, findings goat-06 and edison-10: Cyber
 Jar, Return from the Different Dimension, Coelacanth, Rekindling, Rescue Cat; the King Tiger Wanghu and Bottomless Trap Hole archive
 rulings: "applies to both sides"). While a chain link resolves, every ss()/tokens() it makes joins one batch: one summon event per player
 after the link has resolved, and g.sw lists them all (g.sw.by[player] for each side's part). A summon lock from a monster placed by the
 same batch (Jowgen the Spiritualist flipped out of a Cyber Jar) doesn't stop the others (forbid skips the batch's own cards). */
function ssBatchAdd(g, c, p, how, group) {
  const b = g.ssBatch; if (!b || b.L !== g.resolvingL) return false;
  if (b.group == null) b.group = group != null ? group : g.group;
  let part = b.parts.find(x => x.p === p && x.how === how); if (!part) b.parts.push(part = { p, how, cs: [] });
  part.cs.push(c); b.cs.push(c); b.mark = g.seq; return true;
}
function ssBatchFlush(g, b) {
  if (!b || !b.parts.length) return;
  const by = {}; let ev = null;
  for (const part of b.parts) { ev = emit(g, { type: 'summon', cs: part.cs, all: b.cs.slice(), how: part.how, p: part.p, byEffect: true }, b.group);   /* ev.all: both players' monsters in the same summon */ (by[part.p] = by[part.p] || []).push(...part.cs); }
  // damage or an LP change after the last summon of the same resolution ends the summon moment (Telekinetic Power Well: "treated as happening
  // sequentially", Torrential Tribute and Bottomless Trap Hole can't respond; pass2 edison-12)
  const later = b.mark != null && g.events.some(e => e.seq > b.mark && (e.type === 'damage' || e.type === 'lp'));
  g.sw = b.noSw || later ? null : { cs: b.cs.slice(), p: b.parts[0].p, how: b.parts[0].how, group: ev.group, by };   // noSw: summoned in the Damage Step (ssx), no window
}
// the monsters player q summoned in the current summon moment (g.sw), or [] (both players' parts of a Cyber Jar are kept apart)
const bthSw = (g, p) => FMT === 'goat' ? [...swOf(g, opp(p)), ...swOf(g, p).filter(x => onField(x) && x.ctrl === opp(p))] : swOf(g, opp(p));
const swOf = (g, q) => !g.sw ? [] : g.sw.by ? (g.sw.by[q] || []) : g.sw.p === q ? g.sw.cs : [];
/* Control of monsters has layers (2026-11-28, pool wave 1, P1c; goat-h01 Charmers vs Snatch Steal): the latest change wins.
 - Continuous control: cont.setCtrl(g, src) -> { t, p } (Snatch Steal, Mark of the Rose, Dark Necrofear, Tuner's Scheme; while src is
   face-up and not negated), and a hold (src.flags.ctrlHold, holdControl: the Charmers, "while this card is face-up on the field").
   Its time is when its card started applying (upT), or when the hold began.
 - A one-time change (takeControl, swapControl) records c.flags.ctrlClk; a temporary one (Brain Control, Change of Heart, Mind Control)
   lasts to the End Phase, then the control effect under it applies again. A newer change beats an older continuous effect; a newer
   continuous effect beats an older change. Once a continuous effect stops, control goes back to the player who had it before
   (c.flags.ctrlBase), or the monster is sent to the GY with no free zone; a temporary control in place then is kept for good (Snatch Steal
   ruling: "if Snatch Steal is removed ... your opponent keeps the monster"). Run before each event collects its triggers, like the
   other sweeps. */
function ctrlSweep(g) {
  if (g.ctrlBusy) return;
  const holders = allField(g).filter(x => x.flags.ctrlHold);
  if (!statics(g).setCtrl && !holders.length && !fieldMons(g).some(m => m.flags.ctrlBase != null || m.flags.ctrlSrc)) return; g.ctrlBusy = true;
  try {
    // a monster taken until the End Phase by a card it is unaffected by goes back once face-up (Change of Heart on a Set Deepsea Warrior,
    // flipped with Umi: ruling 1; pool wave 1, pass 2)
    for (const m of fieldMons(g)) { const cs = m.flags.ctrlSrc; if (!cs || m.flags.ctrlUntil == null || !faceUp(m)) continue;
      const src = [0, 1].flatMap(q => [...g.p[q].gy, ...g.p[q].ban, ...g.p[q].st.filter(Boolean)]).find(x => x.u === cs.u);
      if (!src || !unaffBy(g, m, src, cs.p)) continue;
      const back = m.flags.ctrlFrom; delete m.flags.ctrlSrc; m.flags.ctrlUntil = null; m.flags.ctrlFrom = null;
      if (back != null && m.ctrl !== back && !takeControl(g, back, m, false) && freeM(g, back) < 0) move(g, m, 'gy', { reason: 'rule', destroyed: true }); }
    const want = new Map(), add = (t, p, at) => { if (!want.has(t) || want.get(t).at < at) want.set(t, { p, at }); };
    // a cont.setCtrl may return one { t, p } or a list of them, each with its own time (at: Alien Hypno takes several)
    for (const [s, ct] of statics(g)) if (ct.setCtrl) for (const r of [].concat(ct.setCtrl(g, s) || [])) { if (r && r.t && onField(r.t) && r.t.zone === 'm' && !unaffBy(g, r.t, s, s.ctrl)) add(r.t, r.p, r.at != null ? r.at : upT(s)); }
    for (const s of holders) {
      const h = s.flags.ctrlHold, t = fieldMons(g).find(x => x.u === h.u && x.moved === h.mv);
      if (t && faceUp(s) && faceUp(t) && (!h.attr || isAttr(t, h.attr))) { add(t, h.p, h.at); continue; }
      delete s.flags.ctrlHold; if (t && t.ctrl === h.p && t.flags.ctrlBase == null && t.flags.ctrlUntil == null) t.flags.ctrlBase = h.from;
    }
    for (const m of fieldMons(g)) {
      const w = want.get(m);
      if (w) { if (w.at < (m.flags.ctrlClk || 0)) continue;   // a newer one-time change holds it
        if (m.flags.ctrlBase == null) m.flags.ctrlBase = m.flags.ctrlUntil != null ? m.flags.ctrlFrom : m.ctrl; m.flags.ctrlUntil = null; m.flags.ctrlFrom = null;
        if (m.ctrl !== w.p && freeM(g, w.p) >= 0) takeControl(g, w.p, m, false, { by: w.p }); }
      else if (m.flags.ctrlBase != null) { const p = m.flags.ctrlBase; delete m.flags.ctrlBase;
        if (m.flags.ctrlUntil != null) { m.flags.ctrlUntil = null; m.flags.ctrlFrom = null; continue; }
        if (m.ctrl !== p && !takeControl(g, p, m, false) && freeM(g, p) < 0) move(g, m, 'gy', { reason: 'rule', destroyed: true }); }
    }
  } finally { g.ctrlBusy = false; }
}
// "Take control of that monster while this card is face-up on the field" (the Charmers): held by src, not ended by negation; attr: the
// monster must keep that Attribute (the Charmers whose rulings say so)
function holdControl(g, src, t, p, attr) {
  const from = t.flags.ctrlUntil != null ? t.flags.ctrlFrom : t.flags.ctrlBase != null ? t.flags.ctrlBase : t.ctrl;
  if (!takeControl(g, p, t, false, { cont: true })) return false;
  t.flags.ctrlBase = from; src.flags.ctrlHold = { u: t.u, mv: t.moved, p, from, at: tick(g), attr }; g.seq++; return true;
}
// a one-time control change on c: its clock, and what the End Phase return of a temporary one goes back to
function ctrlStamp(g, c, untilEnd) {
  if (untilEnd) { if (c.flags.ctrlUntil == null) c.flags.ctrlPrevClk = c.flags.ctrlClk || 0; }
  else { delete c.flags.ctrlBase; delete c.flags.ctrlPrevClk; }
  c.flags.ctrlClk = tick(g);
}
// switch control of two monsters (Creature Swap, Invader of the Throne...): nothing switches if either can't (EDOPro SwapControl)
function swapControl(g, a, b, o = {}) {
  if (!a || !b || !onField(a) || !onField(b) || a.zone !== 'm' || b.zone !== 'm' || a.ctrl === b.ctrl) return false;
  if (a.flags.battleDoomed || b.flags.battleDoomed) return false;   // destroyed by this battle (Dummy Golem ruling 1)
  if ([a, b].some(x => faceUp(x) && has(g, x, 'noCtrlSwitch'))) { log(g, "Control of those monsters can't switch."); return false; }
  if ([a, b].some(x => unaffNow(g, x))) { log(g, 'One of those monsters is unaffected: nothing switches.'); return false; }
  const pa = a.ctrl, pb = b.ctrl, ia = g.p[pa].m.indexOf(a), ib = g.p[pb].m.indexOf(b); if (ia < 0 || ib < 0) return false;
  g.p[pa].m[ia] = b; g.p[pb].m[ib] = a; a.ctrl = pb; b.ctrl = pa;
  for (const x of [a, b]) x.ctrlBy = g.resolvingL ? g.resolvingL.p : null;
  for (const x of [a, b]) { ctrlStamp(g, x, o.untilEnd); x.flags.ctrlUntil = o.untilEnd ? g.turnNo : null; x.flags.ctrlFrom = o.untilEnd ? 1 - x.ctrl : null; }
  g.seq++; if (!o.quiet) log(g, `${name(a)} and ${b.pos === 'set' ? 'a face-down monster' : name(b)} switched control.`); return true;
}
// can a control-taking effect take this monster? (a face-up "control can't switch" monster: Change of Heart, Snatch Steal and the like can't
// be activated on it: Mataza ruling, pass2 goat-07)
const ctrlLocked = (g, c) => faceUp(c) && has(g, c, 'noCtrlSwitch');
function takeControl(g, p, c, untilEnd, o = {}) {   // o.cont: a continuous effect taking it (not a one-time change)
  const zi = freeM(g, p);
  // no free zone when a one-time effect resolves: the monster is destroyed (Change of Heart with Ojama Trio chained: Netrep; pool wave 1, pass 2)
  if (zi < 0 && onField(c) && c.ctrl !== p && g.resolvingL && !o.cont && !g.ctrlBusy && !has(g, c, 'noCtrlSwitch') && !unaffNow(g, c)) { log(g, `No zone for ${name(c)}: it is destroyed.`); move(g, c, 'gy', { reason: 'rule', destroyed: true }); return false; }
  if (zi < 0 || !onField(c) || c.flags.battleDoomed) return false;
  // "Control of this card can't switch" (self.noCtrlSwitch while face-up and not negated: Botanical Lion, Horus LV4, Mataza, Blindly Loyal
  // Goblin; 2026-11-28 audit, edison-09)
  if (c.ctrl !== p && faceUp(c) && has(g, c, 'noCtrlSwitch')) { log(g, `Control of ${name(c)} can't switch.`); return false; }
  if (c.ctrl !== p && !g.ctrlBusy && unaffNow(g, c)) { log(g, `${name(c)} is unaffected.`); return false; }   // Change of Heart on Deepsea Warrior with Umi (pool wave 1, P1a)
  if (!o.cont && !g.ctrlBusy) ctrlStamp(g, c, untilEnd);
  c.ctrlBy = g.ctrlBusy ? (o.by != null ? o.by : null) : g.resolvingL ? g.resolvingL.p : null;   // whose effect moved it (Trojan Blast)
  detach(g, c); c.ctrl = p; g.p[p].m[zi] = c; c.flags.ctrlUntil = untilEnd ? g.turnNo : null; if (untilEnd) c.flags.ctrlFrom = 1 - p;
  if (untilEnd && g.resolvingL && !g.ctrlBusy) c.flags.ctrlSrc = { u: g.resolvingL.c.u, p: g.resolvingL.p }; else if (!g.ctrlBusy) delete c.flags.ctrlSrc;
  log(g, `${PN(g, p)} took control of ${name(c)}.`); return true;
}
/* Turning a monster face-down (2026-11-27 audit; Book of Moon, Snatch Steal, Premature Burial, Mind Control, Card Trooper and Call of the
 Haunted rulings). It forgets the lingering effects on it (mods, flags), its counters, its once-per-turn uses and "banish it when it
 leaves the field" (Plaguespreader, Battle Fader). It keeps the control changes and the locks that come with them (KEEP_FACE_DOWN):
 Brain Control, Change of Heart and Mind Control still give it back in the End Phase, and Mind Control's no-Tribute lock lasts to then.
 Equip Cards on it go to the GY, their target lost (move option lostTarget: Snatch Steal's control stays), and Call of the Haunted's
 link to it is cut for good. Its summon type, the turn it came out and its attacks are remembered (they live outside flags). */
const KEEP_FACE_DOWN = ['ctrlUntil', 'ctrlSrc', 'ctrlFrom', 'ctrlClk', 'ctrlPrevClk', 'b1mc',
  'f41mind', 'f41hyp', 'f34sc'];
/* Tokens can't be turned face-down (2026-11-27 audit, Book of Moon rulings 9 and 11, the Goat archive: "Tokens may not be turned face
 down"): effects that turn a monster face-down target face-up non-Tokens (canFaceDown), and setFaceDown leaves a Token as it is. */
/* "Monster Cards cannot be Set or flipped face-down" (Light of Intervention, cont.noFaceDown; 2026-11-28 audit, goat-08 and its rulings 3 to 5):
 no effect turns a monster face-down, a face-down Special Summon is face-up Defense instead, and a Set is a Normal Summon in face-up Defense. */
const faceDownLocked = g => { for (const [, ct] of statics(g)) if (ct.noFaceDown) return true; return false; };
/* "Your opponent can't Set any cards", by an effect too (Dark Simorgh: Book of Moon, Shallow Grave, Nimble Momonga, Scrap-Iron Scarecrow;
 pool wave 1, P2a, edison-h06): forbid {type: 'setByEffect', p} for the player whose effect would Set the card. */
const canSetBy = (g, p, c) => p == null || !forbid(g, { type: 'setByEffect', p, c });
const canFaceDown = c => faceUp(c) && c.zone === 'm' && D(c).k !== 'token' && !(c.g && (faceDownLocked(c.g) || !canSetBy(c.g, c.g.resolvingL ? c.g.resolvingL.p : null, c)));
function setFaceDown(g, c) {
  if (D(c).k === 'token') return false;
  if (c.zone === 'm' && faceUp(c) && faceDownLocked(g)) { log(g, `${name(c)} can't be turned face-down.`); return false; }   // Light of Intervention
  if (c.zone === 'm' && unaffNow(g, c)) { log(g, `${name(c)} is unaffected.`); return false; }   // Book of Moon on Deepsea Warrior with Umi (pool wave 1, P1a)
  { const by = g.resolvingL ? g.resolvingL.p : g.inCost && g.costP != null ? g.costP : null;
    if (c.pos !== 'set' && !canSetBy(g, by, c)) { log(g, `${name(c)} can't be Set.`); return false; } }
  if (isTrapMon(c)) { trapMonBack(g, c, 'set'); return true; }   // Embodiment of Apophis ruling 9
  const was = c.zone === 'm' && c.pos !== 'set' ? c.pos : null;
  g.seq++; c.pos = 'set'; c.mods = []; c.ctr = {};
  const keep = {}; for (const k of KEEP_FACE_DOWN) if (c.flags[k] != null) keep[k] = c.flags[k];
  if (c.flags.b1mc != null && c.flags.noTribute) keep.noTribute = true;   // Mind Control: can't be Tributed until the End Phase
  if (c.flags.battleDoomed) keep.battleDoomed = true;
  if (c.flags.negKilled) { keep.negKilled = true; keep.negated = true; }   // negated as it is destroyed by battle (negKill)   // already destroyed by battle: turning it face-down doesn't save it (2026-11-28 audit, Tsukuyomi ruling)
  c.flags = keep; resetUsed(c);
  for (const x of allField(g)) if (x.linkTo === c.u) x.linkTo = null;
  for (const x of allField(g)) if (x.flags.chainT === c.u) x.flags.chainT = null;   // Fiendish Chain loses its target too (EDOPro's card target)
  log(g, `${D(c).n} was turned face-down.`);
  for (const P of g.p) for (const x of P.st) if (x && x.equipTo === c.u) { x.equipTo = null; move(g, x, 'gy', { reason: 'rule', lostTarget: true }); }
  if (was && c.zone === 'm') emit(g, { type: 'faceDown', c, p: c.ctrl, from: was });   // Morphtronic Map: a battle position change
  return true;
}
/* "You can't conduct your Battle Phase the turn you activate this card" (Soul Exchange and the like): the lock belongs to the link, so a
 negated activation lifts it and a negated effect doesn't (Soul Exchange site rulings 9). g.noBP stays for locks with no link. */
function lockBP(g, p, L) { L = L || g.afterL || g.lockL; if (!L) { g.noBP[p] = true; return; } (g.noBPL || (g.noBPL = [])).push({ p, L, turn: g.turnNo }); }
// cont.bpLock(g, src, p): a face-up card that keeps player p out of the Battle Phase while it applies (D.D. Borderline, Chacu Challhua)
const bpLocked = (g, p) => !!g.noBP[p] || !!(g.noBPL && g.noBPL.some(x => x.p === p && x.turn === g.turnNo && !x.L.actNegated)) || statics(g).some(([s, ct]) => ct.bpLock && ct.bpLock(g, s, p));
/* Once-per-turn uses (c.used[effect index]) belong to one stay on the field: a card that leaves the field or is turned face-down can use
 them again (2026-11-27 audit: Swap Frog, Card Trooper). Script keys (c.used.union, .bjack, .proper...) and the uses of cards whose text
 says "You can only use this effect ... once per turn" (a hard once per turn) are kept. */
const HARD_OPT_RE = /only (use|activate) this effect( of "[^"]+")? once per (turn|Duel)|use this effect only once per turn/i;
function resetUsed(c) { const d = D(c); if (HARD_OPT_RE.test(d.ps || d.tx || '')) return; for (const k of Object.keys(c.used)) if (/^\d+$/.test(k)) delete c.used[k]; }
/* Negation (2026-11-27 audit): L.negated means nothing of the link resolves; L.actNegated means the activation itself was negated, so
 "the turn you activate this card" locks don't apply (Scapegoat, Soul Exchange, Sirocco site rulings; Spirit Reaper ruling 5). The
 negating card's text tells which: "negate the activation" (Solemn Judgment, Magic Jammer, Dark Bribe, Divine Wrath, Stardust Dragon)
 or only its effect (Royal Oppression, Pulling the Rug). Imperial Order sets L.negated alone, so it negates the effect only. o.effect
 or o.activation overrides the text. */
function negate(g, L, destroyIt, o = {}) {
  const by = g.resolvingL && g.resolvingL !== L ? g.resolvingL.c : null, bt = by ? String(D(by).ps || D(by).tx || '') : '';
  if ((L.cardAct || onField(L.c) || ['st', 'fz'].includes(L.eff && L.eff.loc)) && protectedST(g, L.c)) { log(g, `${name(L.c)} can't be negated.`); return; }   // Splendid Venus
  const effOnly = o.effect || (!o.activation && by && !/activation/i.test(bt) && /negat\w*[^.]*\beffects?\b/i.test(bt));
  L.negated = true; if (!effOnly) L.actNegated = true;
  log(g, `${name(L.c)}'s ${L.eff.type === 'act' && !effOnly ? 'activation' : 'effect'} was negated.`);
  // an activated card that stays on the field after its effect is negated (a Continuous card, or one that remains like Swords of Revealing
  // Light) keeps its effects negated for as long as it stays, even once the negating card is gone (Dark Balter archive: Swords "will remain
  // meaninglessly on the field for 3 turns ... even if Dark Balter is later destroyed"; pass2 goat-05). Its rule-like parts (the count) go on.
  if (effOnly && L.cardAct && L.eff.type === 'act' && isST(L.c) && onField(L.c) && (L.keep || ['Continuous', 'Equip', 'Field'].includes(D(L.c).sub))) { L.c.flags.negated = true; g.seq++; }
  emit(g, { type: 'negated', c: L.c, L, p: L.p });   // a card whose rulings let it activate again after a negation reads this (Treeborn Frog ruling 6)
  if (destroyIt && onField(L.c)) { const got = destroy(g, [L.c], { by: L.negBy != null ? L.negBy : by ? g.resolvingL.p : undefined });
    // a Spell/Trap whose activation was negated never was face-up on the field: it goes to the GY even if "can't be destroyed" protects it
    // (2026-11-28 audit, Imperial Custom site ruling: "If the activation of a Continuous Trap Card is negated, it is sent to the GY")
    if (!got.length && onField(L.c) && isST(L.c) && L.cardAct && !effOnly) move(g, L.c, 'gy', { reason: 'rule', by: L.negBy }); }
  // "negate ... and destroy it" destroys the card wherever it is: in the hand or the Extra Deck too (2026-11-28 audit, pass2 edison-03:
  // Battle Fader's hand effect, Absolute Zero), never in the GY or banished
  // a negated activation of a Continuous/Equip/Field card sends it to the GY even when it isn't destroyed (Light and Darkness Dragon's
  // negation; pass2 edison-09)
  else if (!destroyIt && !o.stays && !effOnly && L.cardAct && isST(L.c) && onField(L.c) && ['Continuous', 'Equip', 'Field'].includes(D(L.c).sub)) move(g, L.c, 'gy', { reason: 'rule', by: L.negBy });
  // only where it was activated: a Gladiator Beast tag out negated after it returned to the Deck stays there (pass2 edison-10)
  else if (destroyIt && ['hand', 'extra'].includes(L.c.zone) && (L.actZone == null || L.actZone === L.c.zone)) { move(g, L.c, 'gy', { reason: 'effect', destroyed: true, by: L.negBy != null ? L.negBy : by ? g.resolvingL.p : undefined }); log(g, `${D(L.c).n} was destroyed.`); }
}
// m.replace: "becomes X" whose rulings drop earlier "becomes" changes of that value for good (Gishilnodon ruling 3: Gale's halving is gone)
function addMod(g, c, m) {
  // a stat change from an effect the monster is unaffected by never applies (Deepsea Warrior, Cannonball Spear Shellfish, Vennominaga ruling 4)
  if (c.zone === 'm' && (m.src ? unaffBy(g, c, m.src, m.by) : unaffNow(g, c))) { log(g, `${name(c)} is unaffected.`); return; }
  // Fairy Box zeroed it this battle: "Trap Cards and Quick-Play Spell Cards cannot further increase the monster's ATK" (its ruling 2)
  const rs = c.flags.fairyZero === g.turnNo && m.atk > 0 && g.resolvingL && g.resolvingL.c; if (rs && (isTrap(rs) || (isSpell(rs) && D(rs).sub === 'Quick-Play'))) m = { ...m, atk: 0 };
  if (m.replace && m.set != null) { const ws = m.which === 'both' ? ['atk', 'def'] : [m.which]; const out = [];
    for (const x of c.mods) { if (x.set == null || x.base != null) { out.push(x); continue; } const left = (x.which === 'both' ? ['atk', 'def'] : [x.which]).filter(w => !ws.includes(w)); if (left.length === 2) out.push(x); else if (left.length === 1) out.push({ ...x, which: left[0] }); }
    c.mods = out; }
  c.mods.push({ ...m, turn: g.turnNo, t: tick(g) }); }

/* ---------- Synchro and summon rules ---------- */
/* Material lines (2026-11-28 audit, findings edison-17 and edison-10). A Synchro's or Fusion's materials are read from the first line of its
 Edison text that is a material line, else from its TCG text (tx): Underground Arachnid, Zeman, Red Dragon Archfiend and Iron Chain Dragon
 open their Edison text with an effect, and Revived King Ha Des' Edison line lost its opening quote. One reader for Synchro (synReq) and
 Fusion (fusionRecipe) materials. */
const textOf = d => String(d.ps && !/No Edison-Accurate/i.test(d.ps) ? d.ps : d.tx || '');
function matLine(c, kind) {
  const d = D(c); if (!d) return '';
  const ok = l => /\s\+\s|"\s*\+/.test(l) && (kind !== 'synchro' || /Tuner/.test(l)) && ((l.match(/"/g) || []).length % 2 === 0);
  for (const src of [d.ps, d.tx]) { if (!src || /No Edison-Accurate/i.test(src)) continue; const l = String(src).split('\n')[0].replace(/^[\u2460\s]+/, '').trim(); if (ok(l)) return l; }
  return '';
}
const RACES = ['Beast-Warrior', 'Winged Beast', 'Sea Serpent', 'Divine-Beast', 'Beast', 'Insect', 'Fish', 'Spellcaster', 'Machine', 'Fiend', 'Fairy', 'Aqua', 'Reptile', 'Rock', 'Warrior', 'Dragon', 'Plant', 'Thunder', 'Zombie', 'Psychic', 'Dinosaur', 'Pyro'];
// one material part ("1 DARK Tuner", "1 or more non-Tuner Zombies", "1 Level 3 non-Tuner", '1 "Blackwing" Tuner') as a test on a card
function matPred(part) {
  const fs = [], q = part.match(/"\s*([^"]+?)\s*"/);
  if (q) { const nm = q[1]; if (/^\s*"[^"]+"\s*$/.test(part)) fs.push(c => name(c) === nm); else fs.push(c => name(c).includes(nm)); }
  const at = ATTRS.find(a => new RegExp('\\b' + a + 's?\\b').test(part)); if (at) fs.push(c => isAttr(c, at));
  const rc = RACES.find(r => new RegExp('\\b' + r + '(?:s|-Type)?\\b').test(part.replace(/"[^"]*"/g, ''))); if (rc) fs.push(c => race(c) === rc);
  const lm = part.match(/Level (\d+)/); if (lm) fs.push(c => lv(c) === +lm[1]);
  if (/\bGemini\b/.test(part)) fs.push(c => isGemini(c));
  return c => fs.every(f => f(c));
}
function synReq(sx) {
  const line = matLine(sx, 'synchro');
  const r = { tuner: () => true, non: () => true, minNon: 1, maxNon: 99, line, tunerName: null };
  if (!line) return r;
  const parts = line.split(/\s+\+\s+|(?<=")\s*\+\s*/).filter(Boolean); if (parts.length !== 2) return r;   // "Majestic Dragon" + "Stardust Dragon" + 1 non-Tuner: their own procedures
  const [tp, np] = parts;
  r.tuner = matPred(tp);
  const named = tp.match(/^\s*"([^"]+)"\s*$/); if (named) r.tunerName = named[1];
  const cm = np.match(/^(\d+)\s*(\+|or more)?/); if (cm) { r.minNon = +cm[1]; r.maxNon = cm[2] ? 99 : +cm[1]; }
  r.non = matPred(np.replace(/^(\d+)\s*(\+|or more)?\s*/, '').replace(/\bnon-Tuners?\b/, ''));
  return r;
}
/* A material's own rules (its text): "can't be used as Synchro Material" (Blackwing - Vayu), "..., except for a Dragon Synchro / the Synchro
 Summon of a Warrior Synchro Monster / a "Majestic" monster / a monster that lists a "Synchron" Tuner" (Debris Dragon, Torapart, Majestic
 Dragon, Quickdraw Synchron), "all other Materials must be WATER / Fish" (Fishborg Blaster, Royal Swamp Eel), "the other Material(s) can't be
 Level 4" (Debris Dragon). Quickdraw Synchron stands in for a named "Synchron" Tuner. */
const MATRULE = new Map();
function matRules(c) {
  const d = D(c); if (MATRULE.has(d.id)) return MATRULE.get(d.id);
  const srcs = [d.ps, d.tx].filter(x => x && !/No Edison-Accurate/i.test(x)).map(x => String(x).replace(/\s*\n\s*/g, ' ')), r = [];
  const first = re => { for (const t of srcs) { const m = t.match(re); if (m && ((m[0].match(/"/g) || []).length % 2 === 0)) return m; } return null; };   // a cut-off Edison line (Quickdraw Synchron) falls back to tx
  const ex = first(/can(?:'t|not) be used as (?:a )?Synchro Material(?: Monster)?(?:,? except for (?:the Synchro Summon of )?(?:an? )?([^.]+))?\./i);
  if (ex) {
    const what = ex[1] || '';
    if (!what) r.push((sx, mats, m, g) => !!g && negd(g, m));   // Vayu's is an effect: Skill Drain lifts it (EDOPro: no CANNOT_DISABLE); the others are rules
    else if (/lists a "([^"]+)" Tuner/i.test(what)) { const a = what.match(/"([^"]+)"/)[1]; r.push(sx => (synReq(sx).tunerName || '').includes(a) || /"[^"]*" Tuner/.test(synReq(sx).line) && synReq(sx).line.includes(a)); }
    else { const q = what.match(/"([^"]+)"/), rc = RACES.find(x => new RegExp('\\b' + x + '\\b').test(what)); r.push(sx => (!q || name(sx).includes(q[1])) && (!rc || race(sx) === rc)); }
  }
  const oth = first(/all (?:the )?other (?:Synchro )?Material(?: Monster)?s must be ([A-Za-z-]+)/i);
  if (oth) { const w = oth[1], at = ATTRS.includes(w.toUpperCase()) ? w.toUpperCase() : null; r.push((sx, mats, me) => mats.every(m => m === me || (at ? isAttr(m, at) : race(m) === w.replace(/s$/, '')))); }
  const nl = first(/the other (?:Synchro )?Material(?: Monster)?\(?s?\)? can(?:'t|not) be Level (\d+)/i);
  if (nl) r.push((sx, mats, me) => mats.every(m => m === me || lv(m) !== +nl[1]));
  const v = r.length ? (sx, mats, me, g) => r.every(f => f(sx, mats, me, g)) : null; MATRULE.set(d.id, v); return v;
}
const isQuickdraw = c => effName(c) === 'Quickdraw Synchron';
// are these materials legal for this Synchro? (the Synchro's material line, and every material's own rules); line: false checks the
// material rules only (a script's own procedure reads the line itself: batch-2 synMats, batch-3 synSets...)
/* A Tuner right now: its card says so, or a Gemini Summoned Tuned Magician ("is treated as a Tuner", not negated: edison-12). */
/* A Tuner now: printed, a Gemini Summoned Tuned Magician, or "treated as a Tuner" while face-up on the field (c.flags.isTuner: Natural Tune,
 Lightwave Tuning; c.flags.tunerBy = a card's uid: Psychic Tuning, while that card is face-up and not negated). Flags end when it leaves the
 field or is turned face-down (pool wave 2, edison-m32). */
function isTunerNow(g, c) { if (D(c).tu) return true; if (!g || c.zone !== 'm' || !faceUp(c)) return false;
  if (c.flags.isTuner) return true; if (c.flags.tunerBy != null) { const s = allField(g).find(x => x.u === c.flags.tunerBy); if (s && faceUp(s) && !negd(g, s)) return true; }
  return D(c).n === 'Tuned Magician' && !!c.flags.gemini && !negd(g, c); }
/* A Normal Monster (yellow): a Normal card or a Token; a Gemini treated as one (in the GY, or face-up and not Gemini Summoned); a Trap Monster
 not summoned as an Effect Monster; a card whose text says so in the hand (Simorgh, Bird of Ancestry). One test for every "Normal Monster"
 check (pool wave 2: Man-Thro' Tro', Order to Charge, The Law of the Normal, Justi-Break, Secrets of the Gallant, Simorgh). */
function isNormalMon(c) { if (!c || !isMon(c)) return false; const d = D(c); if (d.k === 'normal' || d.k === 'token') return true;
  if (d.k === 'trap') return c.zone === 'm' && !/as an Effect Monster/i.test(d.tx || '');
  if (isGemini(c)) return c.zone === 'gy' || (c.zone === 'm' && c.pos !== 'set' && !c.flags.gemini);
  return c.zone === 'hand' && /treated as a Normal Monster while (?:it is )?in your hand/i.test(`${d.ps || ''} ${d.tx || ''}`); }
// "can't be used as Fusion/Synchro Material" (Prohibition's declared name, its site list and ruling 10): forbid({type: 'material', c, how})
const matBlocked = (g, c, how) => !!forbid(g, { type: 'material', c, how, p: c.ctrl });
function synOk(g, sx, mats, o = {}) {
  if (mats.some(c => matBlocked(g, c, 'synchro'))) return false;
  if (o.line !== false) {
    const r = synReq(sx), tun = mats.filter(c => isTunerNow(g, c)), non = mats.filter(c => !isTunerNow(g, c));
    if (tun.length !== 1 || non.length < r.minNon || non.length > r.maxNon) return false;
    const t = tun[0], qd = isQuickdraw(t) && r.tunerName && /Synchron/.test(r.tunerName);
    if (!qd && !r.tuner(t)) return false;
    if (!non.every(r.non)) return false;
  }
  for (const m of mats) { const f = matRules(m); if (f && !f(sx, mats, m, g)) return false; }
  return true;
}
const monCap = (g, p) => statics(g).reduce((m, [s, ct]) => ct.monCap ? Math.min(m, ct.monCap(g, s, p)) : m, Infinity);
// do these materials' Levels add up to L? Tuningware may count as Level 2 for a Synchro Summon (its text; pool wave 1, pass 2)
function lvSum(g, mats, L) {
  let sums = [0];
  for (const c of mats) { const ls = effName(c) === 'Tuningware' && !(faceUp(c) && negd(g, c)) && lv(c) !== 2 ? [lv(c), 2] : [lv(c)]; sums = [...new Set(sums.flatMap(s => ls.map(l => s + l)))]; }
  return sums.includes(L);
}
function synCombos(g, p, sx) {
  const d = D(sx); if (d.k !== 'synchro') return [];
  // script.handMat (Eccentric Boy): "the other Synchro Material Monster is 1 monster in your hand", never with field partners
  const handMat = c => !!(SC(c) || {}).handMat;
  const mons = monsOf(g, p).filter(c => faceUp(c) && !handMat(c) && !(effName(c) === 'Blackwing - Vayu the Emblem of Honor' && !negd(g, c)));
  const out = [], n = mons.length, L = num(d.lv), cap = monCap(g, p), have = monsOf(g, p).length;
  for (let mask = 1; mask < (1 << n); mask++) {
    const mats = mons.filter((_, i) => mask & (1 << i)); if (mats.length < 2) continue;
    if (!lvSum(g, mats, L)) continue;
    if (have - mats.length + 1 > cap || !synOk(g, sx, mats)) continue;
    out.push(mats);
  }
  for (const c of monsOf(g, p).filter(c => faceUp(c) && handMat(c))) for (const h of g.p[p].hand) {
    if (!isMon(h) || isExtraD(D(h)) || D(h).k === 'token') continue;
    if (lvSum(g, [c, h], L) && have <= cap && synOk(g, sx, [c, h])) out.push([c, h]);
  }
  return out;
}
// the Synchro Summons offered for sx: a script with its own procedure (noSynchro) still takes a handMat pair (Eccentric Boy with
// Arcanite Magician) when its material line reads as "Tuner + non-Tuners"
const synOffer = (g, p, sx) => !(SC(sx) && SC(sx).noSynchro) ? synCombos(g, p, sx)
  : matLine(sx, 'synchro').split(/\s+\+\s+|(?<=")\s*\+\s*/).filter(Boolean).length === 2 ? synCombos(g, p, sx).filter(m => m.some(c => (SC(c) || {}).handMat)) : [];
const GEMM = new Map();
const isGemini = c => { let v = GEMM.get(c.id); if (v === undefined) { v = /treated as a Normal Monster while face-up on the field or in the GY/.test(D(c).tx || ''); GEMM.set(c.id, v); } return v; };
/* Contact fusions (2026-11-27 audit): the player chooses the materials. Chimeratech Fortress Dragon: "Cyber Dragon" + 1 or more Machines
 from either field, your face-down monsters too (not the opponent's), never a Token or a Chimeratech (it can't be Fusion Material), and a
 second Cyber Dragon counts as a Machine (site rulings, archive). Superalloy Beast Raptinus: 2 Gemini monsters you control.
 cfPool lists who may be used; cfCombos says whether a summon is possible (one sample combination). */
function cfPool(g, p, fx) {
  const n = D(fx).n, okMat = c => D(c).k !== 'token' && (faceUp(c) || c.ctrl === p) && !/can(?:'t|not) be used as(?: a)? Fusion Material/i.test(D(c).ps || D(c).tx || '');
  if (n === 'Chimeratech Fortress Dragon') { const all = fieldMons(g).filter(okMat).filter(c => c.ctrl === p || monsOf(g, p).length + 1 <= monCap(g, p)); return { first: all.filter(c => name(c) === 'Cyber Dragon'), rest: all.filter(c => race(c) === 'Machine'), restMin: 1, restMax: 99 }; }
  if (n === 'Superalloy Beast Raptinus') { const gem = monsOf(g, p).filter(c => okMat(c) && isGemini(c)); return { first: gem, rest: gem, restMin: 1, restMax: 1 }; }
  return null;
}
function cfCombos(g, p, fx) {
  const P = cfPool(g, p, fx); if (!P) return [];
  for (const a of P.first) { const r = P.rest.filter(x => x !== a); if (r.length >= P.restMin && (monsOf(g, p).some(x => x === a || r.includes(x)) || freeM(g, p) >= 0)) return [[a, r[0]]]; }
  return [];
}
/* Can it be Normal Summoned (kind 'ns') or Set ('set') from the hand? (2026-11-26: "Cannot be Normal Summoned" was read as a full ban,
   so Cave Dragon could never be summoned and Mystic Swordsman LV4/LV6 couldn't be Set.) */
function canNormal(c, kind, g, p) { const d = D(c); if (!isMonD(d) || isExtraD(d) || d.k === 'token' || d.k === 'ritual') return false; const t = d.ps || d.tx || '';
  // under Light of Intervention a Set is a Normal Summon in Defense Position, so a "can be Normal Set" monster can't be Set at all (Mystic
  // Swordsman LV4/LV6; pool wave 2, goat-m10)
  if (kind === 'set' && g && faceDownLocked(g)) kind = 'ns';
  if (!/Cannot be Normal Summoned/i.test(t)) return true;
  // "Cannot be Normal Summoned or Set except by Tributing 3 monsters" (the Wicked gods: self.tribExact): a real Tribute Summon or Set
  if (/Cannot be Normal Summoned or Set except by Tributing 3 monsters/i.test(t)) return true;
  if (/Cannot be Normal Summoned\s*\(but can be Normal Set\)/i.test(t)) return kind === 'set';
  if (/Cannot be Normal Summoned while you control a monster/i.test(t)) return kind === 'set' || !g || !monsOf(g, p).length;   // Cave Dragon: the ruling allows the Set
  // Terrorking Archfiend: "unless you have an Archfiend Monster Card on your side of the field" (a Set is allowed either way)
  if (FLIP_COND_RE.test(t)) return kind === 'set' || !g || monsOf(g, p).some(x => faceUp(x) && isArchfiend(x));
  return false; }
const FLIP_COND_RE = /Cannot be Normal Summoned or Flip Summoned unless you have an Archfiend/i;
// Terrorking's condition covers its Flip Summon too, Skill Drain or not (Goat archive ruling 2; pool wave 1, P1c)
// self.flipCond(g, c, p) / self.ssCond(g, c, p, a): a script's own conditions on Flip Summoning and Special Summoning it (Goat Toons)
const canFlipSummon = (g, p, c) => !(SC(c) && SC(c).self && SC(c).self.flipCond && !SC(c).self.flipCond(g, c, p)) && (!FLIP_COND_RE.test(D(c).tx || D(c).ps || '') || monsOf(g, p).some(x => x !== c && faceUp(x) && isArchfiend(x)));
function tribNeed(g, p, c, set) { // [standard, alternatives...]; set: for a Set (Malicious Edge's 1 Tribute is for a face-up Tribute Summon only)
  const L = lv(c), need = L >= 7 ? 2 : L >= 5 ? 1 : 0, n = D(c).n, oppHas = monsOf(g, 1 - p).length > 0;
  const alts = [need];
  const sc0 = SC(c); if (sc0 && sc0.self && sc0.self.tribExact) return [sc0.self.tribExact];
  if (sc0 && sc0.self && sc0.self.tributes) for (const n2 of [].concat(sc0.self.tributes(g, c, p, !!set) || [])) alts.push(n2);   // set: for a Set ("but not Set": Goryu, Gilford, Barbaros)
  for (const [s, ct] of statics(g)) if (ct.tributes) { const n2 = ct.tributes(g, s, c, p, need); if (n2 != null) alts.push(n2); }
  if (n === 'Blackwing - Sirocco the Dawn' && !monsOf(g, p).length && oppHas) alts.push(0);
  if (n === 'Evil HERO Malicious Edge' && oppHas && !set) alts.push(1);
  return [...new Set(alts)];
}
/* A card that is Tributed instead of all of a face-up Tribute Summon's monsters (cont.tribStandIn(g, src, c, p, need): Ancient Gear
 Castle, "if the number of its counters is equal to or greater than the number of required Tribute(s)"). need: the fewest Tributes this
 summon takes. Not for a Set, and not while Tributes are forbidden (pool wave 1, P2a). */
function tribStandIns(g, p, c) {
  if (forbid(g, { type: 'tribute', p, summon: true })) return [];
  const need = Math.min(...tribNeed(g, p, c).filter(n => n > 0)); if (!isFinite(need)) return [];
  const out = []; for (const [s, ct] of statics(g)) if (ct.tribStandIn && ct.tribStandIn(g, s, c, p, need)) out.push(s); return out;
}
// self.tribOk(g, c, t): may monster t be Tributed for the Normal Summon or Set of c ("the Tribute must be DARK")? (pool wave 1, P2b)
// self.altTribOk(g, c, t): when c is Tribute Summoned with fewer Tributes than its Level needs, those Tributes must pass it ("by Tributing 1
// Dinosaur monster": Sauropod Brachion, Rock-Lizard...; pool wave 2, edison-m31/m35)
const stdTrib = c => { const L = lv(c); return L >= 7 ? 2 : L >= 5 ? 1 : 0; };
const altCands = (g, c, cands, n) => { const f = SC(c) && SC(c).self && SC(c).self.altTribOk; return f && n > 0 && n < stdTrib(c) ? cands.filter(t => f(g, c, t)) : cands; };
const tribFits = (g, c, cands, n) => tribTotal(g, altCands(g, c, cands, n), c) >= n;
const tribOkFor = (g, c, cands) => { const f = SC(c) && SC(c).self && SC(c).self.tribOk; return f ? cands.filter(t => f(g, c, t)) : cands; };
function tributeCands(g, p) {
  if (forbid(g, { type: 'tribute', p, summon: true })) return [];   // Mask of Restrict: "Monsters can't be Tributed"
  const can = c => D(c).n !== 'Sheep Token' && (!noTribOf(c) || noTribOf(c) === 'cost');   // 'cost': Tribute Summons only (Level Eater)
  return [...monsOf(g, p).filter(can), ...soulExOf(g, p).filter(can)];   // Soul Exchange doesn't lift "can't be Tributed" (Sheep, Ojama Tokens)
}
/* Tributes (2026-11-28 audit, findings edison-05/08/12..21, goat-03..11). c.flags.noTribute is true for "can't be Tributed" (Mind Control,
 Summoner Monk, Archfiend's Roar) and 'summon' for "can't be Tributed for a Tribute Summon" (Fluff, Ojama, Metabo, Kuriboh, Seed,
 Rockstone and Thunder Option Tokens, Fox Fire, Nimble Musasabi): those can still pay a Tribute cost (Ojama Trio Netrep Q&A, EDOPro's
 EFFECT_UNRELEASABLE_SUM only). A Tribute forbid ({type: 'tribute'}, Mask of Restrict) empties both lists. Does this effect Tribute,
 read from the card's text (a Tribute that isn't the Tribute Summon rule) and the effect's own script (its prompts say Tribute)? */
// a script's self.noTribute is a continuous effect read live: face-up and not negated (Summoner Monk site ruling: "① is a continuous
// effect. It can be negated"; 2026-11-28 audit, edison-09)
const noTribOf = c => { if (c.flags.noTribute) return c.flags.noTribute; const sc = SC(c), g = c.g;
  if (!(sc && sc.self && sc.self.noTribute && g && onField(c) && faceUp(c) && !negd(g, c))) return false; const v = sc.self.noTribute; return typeof v === 'function' ? v(g, c) : v; };
const noTribCost = c => { const v = noTribOf(c); return !!v && v !== 'summon'; };
const TRIB_TXT = /\bTribut(?:e|ing)\b|\bas (?:a )?Tributes?\b/i;
const tribTxtMemo = new Map();
function textTributes(c) {
  const d = D(c); if (!d) return false; const k = d.n + '|' + FMT; if (tribTxtMemo.has(k)) return tribTxtMemo.get(k);
  const t = String(d.ps || d.tx || '').replace(/Tribute Summon(?:ed|s)?|Tribute Set|can(?:'t|not) be Tributed[^.]*|(?:is|was|are|were|been) Tributed[^.]*|Tributed for[^.]*|requires? \d+ Tributes?|\d+ Tributes? to|for (?:1|one|2|two|3|three) (?:less |fewer )?Tributes?|Tribute(?:s)? (?:of|for) (?:a|an|1)/gi, ' ');
  const v = TRIB_TXT.test(t); tribTxtMemo.set(k, v); return v;
}
// an effect that Tributes is blocked by a Tribute forbid; one whose script takes its Tributes from tribPool/tributeCands already finds them
// empty there (Enemy Controller keeps its position mode under Mask of Restrict)
// eff.tribPool: true says the script builds its Tributes from a pool that already honors the forbid (Black Illusion Ritual: Djinn in the GY
// can still be banished under Mask of Restrict, pass2 edison-20; fixer E4d)
// eff.tribPool: its cond checks the Tribute pool (tribPool/tributeCands, empty under Mask of Restrict) itself; anything else that Tributes
// is blocked here (pool wave 1, P1b, edison-h16: Pollinosis's cost used the pool but its cond didn't; the old check trusted the source)
const tribBlocked = (g, p, c, eff) => (selfTribute(c, eff) && noTribCost(c)) || (costTributes(c, eff) && !eff.tribPool && forbid(g, { type: 'tribute', p, c, eff }));
// "Tribute this card" as a cost (the script moves the card itself)
const selfTribute = (c, eff) => !!eff && eff !== 'proc' && !!eff.cost && /move\(g, c, /.test(String(eff.cost)) && /\bTribut(?:e|ing) this (?:face-up )?card\b/i.test(String(D(c).ps || '') + ' ' + String(D(c).tx || ''));
function costTributes(c, eff) {
  if (!c || !textTributes(c)) return false;
  if (eff === 'proc') { const o = (SC(c) || {}).proc; return !!o && /Tribut/.test(Object.values(o).filter(f => typeof f === 'function').map(String).join('\n')); }
  return !!eff && /Tribut|tribPool|tributeCands|'tribute'/.test(['cost', 'target', 'res', 'cond'].map(k => String(eff[k] || '')).join('\n'));
}
/* Soul Exchange (2026-11-27 audit, site rulings 3 and 5): each copy adds its target, so two copies let you Tribute both, and the target can
 be Tributed for any Tribute, costs included (Enemy Controller, Substitoad, Metamorphosis), not only a Tribute Summon. A face-down target
 has no Level, Type or Attribute (rulings 7, Goat archive). tribPool: what you may Tribute for a cost (Mind Control's monster can't be). */
const soulExOf = (g, p) => { const us = g.soulEx[p] || []; return us.length ? monsOf(g, 1 - p).filter(c => us.includes(c.u)) : []; };
const tribPool = (g, p, o = {}) => forbid(g, { type: 'tribute', p }) ? [] : [...monsOf(g, p).filter(c => !noTribCost(c)), ...soulExOf(g, p).filter(c => !o.known || faceUp(c))];
function combos(arr, k) { const out = []; const rec = (s, cur) => { if (cur.length === k) { out.push(cur.slice()); return; } for (let i = s; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); } }; rec(0, []); return out; }

/* ---------- what a player may activate now ---------- */
// player p may activate Trap Cards from the hand this turn (Makyura the Destructor: g.handTraps[p] = turn; pool wave 1, P2b, edison-h14)
const handTrapOk = (g, p) => !!(g.handTraps && g.handTraps[p] === g.turnNo) && freeST(g, p) >= 0;
// a trigger-modeled Trap (the card files' trapTrig): Set before this turn, or in a hand that may play Traps; trapFlip turns it face-up
const trapLive = (g, c) => c.zone === 'st' && c.pos === 'set' && c.turnIn !== g.turnNo || c.zone === 'hand' && handTrapOk(g, c.owner);
function trapFlip(g, c) { if (c.zone === 'hand') move(g, c, 'st', { ctrl: c.owner, pos: 'up', reason: 'activate' }); else { c.pos = 'up'; g.seq++; } }
function speedOf(c, eff) {
  if (eff.speed) return eff.speed;
  if (eff.type === 'act') { const d = D(c); if (d.k === 'trap') return d.sub === 'Counter' ? 3 : 2; return d.sub === 'Quick-Play' ? 2 : 1; }
  if (eff.type === 'quick') return 2;
  return 1;
}
/* An effect whose only job is adding a card from the Deck to the hand can't be activated while that is forbidden (2026-11-28 audit,
 pass2 edison-03: Rai-Oh is checked at activation, not only in search(); Sangan, Witch of the Black Forest, Reinforcement of the Army).
 Read from the text ("add ... from your Deck to your hand") and the effect's script (it searches, and offers no other choice). */
const SEARCH_TXT = /\badd\b[^.;]{0,120}\bfrom (?:your|their|his) Deck to (?:your|their|his) hand/i;
// eff.search: true (its job is the Deck search, even with a later optional step: Preparation of Rites ruling 1) or false (the search is an
// optional extra) says it outright; otherwise the effect is read: it searches (search()/searchN/addFromDeck, or a pick from the Deck moved
// to the hand: Ojama Blue) and offers no other choice (pass2 edison-19/20, fixer E4d)
// "from your Deck or GY to your hand": only the GY while cards can't be added from the Deck (Thunder King Rai-Oh)
const deckGy = (g, p) => [...(forbid(g, { type: 'search', p }) ? [] : g.p[p].deck), ...g.p[p].gy];
function searchLocked(g, p, c, eff) {
  if (!eff || eff.search === false) return false;
  if (eff.search !== true) {
    if (!SEARCH_TXT.test(D(c).ps || D(c).tx || '')) return false;
    const src = ['res', 'target'].map(k => String(eff[k] || '')).join('\n');
    const searches = /search\(|searchN|addFromDeck/.test(src) || (/pick\(/.test(src) && /\.deck\b/.test(src) && /move\([^;]*'hand'/.test(src));
    if (!searches || /choose\(|yn\(/.test(src)) return false;
  }
  return forbid(g, { type: 'search', p });
}
function usable(g, p, c, eff, ei, mode) {
  if (eff.type === 'trig' || !eff.res) return false;
  const d = D(c), top = g.chain[g.chain.length - 1], sp = speedOf(c, eff);
  const holder = onField(c) ? c.ctrl : c.owner;
  if (!eff.anyPlayer && holder !== p) return false;
  // the same effect of the same card can't be activated twice in one chain (2026-11-26: Toon Defense and Winged Kuriboh LV9 could chain to themselves)
  // eff.sameChain: its rulings let it be activated again in the same chain (Dark Paladin ruling 4, Horus LV8 ruling 3, Rainbow Ruins ruling 9)
  if (!eff.sameChain && g.chain.some(L => L.c === c && L.eff === eff)) return false;
  if (eff.anyPlayer && !(onField(c) && faceUp(c))) return false;
  if (eff.opt && c.used[ei] === g.turnNo) return false;
  if (top) { if (sp < 2 || sp < top.speed) return false; }
  else if (mode !== 'idle' && sp < 2 && !(mode === 'ign' && g.tp === p)) return false;
  if (sp === 1 && (g.tp !== p || !['main1', 'main2'].includes(g.phase))) return false;
  if (g.inDS && !(eff.ds || (eff.type === 'act' && d.sub === 'Counter') || eff.speed === 3)) return false;
  if (eff.dcalc && !g.chain.length && !(g.inDS && g.battle && g.battle.preCalc)) return false;   // "during damage calculation": the window before it (damageStep)
  if (g.attempt && !top && !eff.negSummon) return false;
  if (eff.type === 'act') {
    if (c.zone === 'hand') {
      if (d.k === 'trap') { if (!handTrapOk(g, p)) return false; }
      else if (g.tp !== p) return false;
      else if (d.sub === 'Field' ? false : freeST(g, p) < 0) return false;
    } else if ((c.zone === 'st' || c.zone === 'fz') && c.ctrl === p && c.pos === 'set') {
      if ((d.k === 'trap' || d.sub === 'Quick-Play') && c.turnIn === g.turnNo) return false;
      if (d.k === 'spell' && d.sub !== 'Quick-Play' && (g.tp !== p)) return false;
    } else return false;
  } else {
    if (isMonD(d) && (eff.loc || 'm') === 'm' && negd(g, c) && !c.flags.negActOk && !negActAllowed(g, c, eff)) return false;
    // a monster destroyed by battle, waiting to leave after damage calculation, can't activate its effects on the field (2026-11-28 audit,
    // Stardust Dragon ruling 14: a Stardust destroyed by Red Dragon Archfiend's attack can't negate its effect); its triggers still can
    if ((eff.loc || 'm') === 'm' && c.zone === 'm' && c.flags.battleDoomed) return false;
    if (isMonD(d) && c.flags.gemini === false && eff.gemini) return false;
    const loc = eff.loc || 'm';
    // eff.faceDownOnly: an effect a face-down monster activates (Big Shield Gardna: "targets this face-down card"; 2026-11-28 audit, E4c)
    if (loc === 'm') { if (c.zone !== 'm' || (eff.faceDownOnly ? c.pos !== 'set' : !faceUp(c))) return false; }
    else if (loc === 'st' || loc === 'fz') { if (c.zone !== loc || !faceUp(c)) return false; }
    else if (c.zone !== loc) return false;
  }
  if (eff.type === 'ign' && (mode !== 'idle' && mode !== 'ign')) return false;
  if (eff.gemini && !c.flags.gemini) return false;
  // Cold Wave (2026-11-27 audit: its lock tested an object as a number, so nothing was ever blocked): until its controller's next turn,
  // no Spell/Trap Card can be activated, and no effect of a Spell/Trap on the field (Royal Oppression, Armory Arm as an Equip) either.
  if (g.coldWave && (isST(c) || (isMon(c) && c.zone === 'st')) && (eff.type === 'act' || onField(c))) return false;   // a Monster Card equipped (Armory Arm, Unions) counts as an Equip Spell (archive)
  if (g.aw && attackMoment(c, eff) && !(p === g.aw.ctrl ? g.aw.tpOpen : g.aw.open)) return false;
  if (forbid(g, { type: 'activate', c, eff, p, cardAct: isCardAct(c, eff) })) return false;
  if (gyCostBlocked(g, c, eff)) return false;   // its cost sends cards to the GY that would be banished instead (Dimensional Fissure, Macro Cosmos)
  if (deckCostBlocked(g, c, eff)) return false;   // G.B. Hunter: a cost that shuffles this card into the Deck
  if (banCostBlocked(g, p, c, eff)) return false;   // its cost banishes, and banishing is forbidden (Imperial Iron Wall, Kycoo, Necrovalley)
  if (tribBlocked(g, p, c, eff)) return false;   // Mask of Restrict: an effect that Tributes can't be activated (archive)
  if (searchLocked(g, p, c, eff)) return false;   // Rai-Oh: an effect that adds from the Deck can't be activated
  const prevS = g.ssSrc; g.ssSrc = c;
  try {
    if (eff.tags && eff.tags.ss && !eff.tags.ssOpt && ssBlanket(g, p, c)) return false;
    return eff.cond ? !!eff.cond(g, c, p, { top, mode }) : true;
  } finally { g.ssSrc = prevS; }
}
/* Cards that answer an attack declaration ("When an opponent's monster declares an attack": Mirror Force, Sakuretsu Armor, Magic Cylinder,
 Dimensional Prison, Negate Attack...) can only be activated in the first chain right after it, and not once a player has passed on it
 (2026-11-27 audit, Mirror Force forum rulings 1 to 3: after a pass, an MST from the attacker gets no Mirror Force; after Solemn negates one
 Mirror Force, no second). g.aw stays set until the Damage Step for "the attacking monster"; g.aw.open is that first moment. Read from the
 card's text, for the effect whose condition reads g.aw. */
const ATK_MOMENT = /declares? (?:an|a direct) attack|declared an attack|attack declaration|(?:is|are) (?:selected as an attack target|targeted for an attack)|an attack is declared/i;
const atkMomentMemo = new WeakMap();
// The engine asks the attacked player first. Their pass ends the moment for their cards (the attacker had priority before it, so an MST
// the attacker plays after that pass gets no Mirror Force: ruling 2's example); the attacker's own "when your monster declares an attack"
// cards (Strike Slash) stay open until the attacker passes, and a chain the attacker starts with one is still the first chain.
function awPass(g, p) { if (g.aw && !g.chain.length) { if (p === g.aw.ctrl) g.aw.tpOpen = false; else g.aw.open = false; } }
function attackMoment(c, eff) {
  if (atkMomentMemo.has(eff)) { const m = atkMomentMemo.get(eff); if (m.has(D(c).n)) return m.get(D(c).n); }
  const v = ATK_MOMENT.test(D(c).ps || D(c).tx || '') && /g\.aw\b/.test(String(eff.cond || ''));
  if (!atkMomentMemo.has(eff)) atkMomentMemo.set(eff, new Map()); atkMomentMemo.get(eff).set(D(c).n, v); return v;
}
// Is t still "the attacking monster"? Not once it changed position, was turned face-down, changed control, its attack was negated or the
// Battle Phase ended (Dimensional Prison site ruling; Sakuretsu Armor and Dimensional Prison archive: Book of Moon, Enemy Controller, Scrubbed Raid).
// Did c declare an attack this turn that wasn't negated? (Red Dragon Archfiend ruling 4: a monster whose attack Magic Cylinder negated is
// destroyed by its End Phase effect.) c.declared alone stays true for "declared an attack" texts (Chaos Sorcerer, BLS: negated counts).
const attackWent = c => !!c.declared && (c.negAtk || 0) < c.attacks;
const attackingNow = (g, t) => !!(g.aw && t && g.aw.a === t && onField(t) && faceUp(t) && t.pos === 'atk' && t.ctrl === g.aw.ctrl && !g.attackNegated && !g.bpEnd);
function activatable(g, p, mode) {
  const out = [];
  const seen = new Set();
  const consider = (c) => { if (!c || seen.has(c.u)) return; seen.add(c.u); const es = effsOf(c); if (!es.length) return; es.forEach((eff, ei) => { if (usable(g, p, c, eff, ei, mode) && !(g.afterHandLimit && !(isTrap(c) && D(c).sub === 'Counter'))) out.push({ c, eff, ei }); }); };   // after the hand-limit discard: Counter Traps only
  const P = g.p[p];
  P.hand.forEach(consider); P.st.forEach(consider); P.m.forEach(consider); P.gy.forEach(consider); if (P.fz) consider(P.fz); P.ban.forEach(consider);
  // the opponent's face-up "either player" cards (Royal Oppression); your own were already considered above, so they aren't listed twice
  for (const x of [...g.p[1 - p].st, g.p[1 - p].fz]) if (x && faceUp(x) && effsOf(x).some(e => e.anyPlayer)) consider(x);
  return out;
}
function actLabel(g, a) { const sc = SC(a.c); const lab = a.eff.label || (a.eff.type === 'act' ? (a.c.zone === 'hand' || a.c.pos === 'set' ? 'Activate' : 'Activate') : 'Use effect'); return `${lab}: ${name(a.c)}`; }

/* ---------- activation, chains ---------- */
function* activate(g, p, c, eff, ei, ev) {
  const d = D(c);
  const L = { c, eff, ei, p, speed: speedOf(c, eff), t: [], data: {}, negated: false, cardAct: isCardAct(c, eff), tags: eff.tags || {}, link: g.chain.length + 1, actZone: c.zone, ev, clk: g.clk || 0, actPos: c.zone === 'm' ? c.pos : null };   // actPos: its position at activation (Gorgon's Eye)   // clk: when it was activated (Iris)   // ev: a trigger's event, readable in its cost and target too   // actZone: where it was activated (Light-Imprisoning Mirror)
  if (eff.type === 'act' && (d.k === 'spell' || d.k === 'trap')) L.upAt = allField(g).filter(faceUp).map(x => x.u);   // who saw it activated (spellCtrEv, Blast Asmodian)
  if (L.cardAct) g.cardActs = [...(g.cardActs || []).filter(e => e.turn === g.turnNo), { p, L, turn: g.turnNo, clk: tick(g) }];   // cardActsSince
  const prevAct = g.activating; if (L.cardAct) g.activating = c;   // until its link is on the chain (Level Limit - Area B)
  if (eff.type === 'act') {
    if (c.zone === 'hand') { if (d.sub === 'Field') { if (g.p[p].fz) { destroy(g, [g.p[p].fz], { rule: true, by: p }); const sw = g.sw; beginOp(g); g.sw = sw; } move(g, c, 'fz', { ctrl: p, pos: 'up', reason: 'activate' }); } else move(g, c, 'st', { ctrl: p, pos: 'up', reason: 'activate' }); }
    else { c.pos = 'up'; g.seq++; }
  }
  c.used[ei] = g.turnNo;
  // what was activated this turn (cards are reset when they leave the field): E.lib.actsThisTurn
  g.acts = [...(g.acts || []).filter(e => e.turn >= g.turnNo - 2), { p, n: name(c), k: d.k, card: eff.type === 'act' || L.cardAct, u: c.u, turn: g.turnNo, L }];
  if (g.aw && !g.chain.length && p === g.aw.ctrl && g.aw.tpOpen && attackMoment(c, eff)) g.aw.open = true;
  log(g, `${PN(g, p)} activated ${name(c)}${eff.type !== 'act' ? "'s effect" : ''}${g.chain.length ? ` (Chain Link ${g.chain.length + 1})` : ''}.`);
  const prevS = g.ssSrc; g.ssSrc = c;
  try {
    // a cost every activation of this kind pays (cont.actCost(g, src, L) -> LP: Chain Energy for effects activated from the hand; 2026-11-28 audit, E4b)
    for (const [s2, ct] of statics(g)) if (ct.actCost) { const n = ct.actCost(g, s2, L); if (n > 0) pay(g, p, n); }
    // a monster negated in the GY (Revived King Ha Des, Ancient Gear Beast: flags.negated) can activate its GY effect, which resolves negated
    // (Ha Des ruling 1; pass2 edison-06); read before a cost moves it out of the GY
    if (c.zone === 'gy' && isMon(c) && c.flags.negated) L.gyNegated = true;
    // a monster on the field whose own effects an effect negated (Black Salvo, Junk Synchron: flags.negated) is negated as it activates: the
    // link resolves negated even when its cost or a chained card moves it away (Cannon Soldier site ruling: Tributing itself, "the effect is
    // negated"; pass2 edison-15). Skill Drain and other field-only negators stay live checks (Doomcaliber Knight, Silverwind).
    if (isMon(c) && onField(c) && c.flags.negated && !['gy', 'hand', 'ban', 'deck'].includes(eff.loc)) L.monNegFlag = true;
    // "place a counter instead of paying LP to activate a ... monster's effect" (Brain Research Lab, cont.lpInstead {ok(g, src, p, c, eff), text,
    // place}: rulings 11-15, only effects that are activated and pay a stated LP cost; 2026-11-28 audit, E4e)
    if (eff.dcalc && g.inDS && g.battle) g.battle.calcStarted = true;   // "during damage calculation" (damageStep: g.battle.pre)
    if (eff.cost && LPCOST_RE.test(String(D(c).ps || D(c).tx || ''))) for (const [s2, ct] of statics(g)) if (ct.lpInstead && ct.lpInstead.ok(g, s2, p, c, eff)) {
      if (yield* yn(g, p, ct.lpInstead.text(g, s2, c))) g.lpInstead = { p, c, src: s2, ct }; break; }
    if (eff.cost) { const pc = g.inCost, pp = g.costP, pe = g.costEff; g.inCost = true; g.costP = p; g.costEff = { c, eff }; try { yield* eff.cost(g, c, p, L); } finally { g.inCost = pc; g.costP = pp; g.costEff = pe; g.lpInstead = null; } }
    g.lockL = L; if (eff.target) yield* eff.target(g, c, p, L);   // lockBP() in a target reads the link from g.lockL
  } finally { g.ssSrc = prevS; g.lockL = null; }
  L.offAtAct = !onField(c);   // its own cost sent it away (Wave-Motion Cannon): it still resolves
  L.tUp = L.t.filter(x => x && onField(x) && faceUp(x)).map(x => x.u);   // targets face-up on the field when it was activated (Spirit Reaper ruling 7)
  L.tGY = L.t.filter(x => x && x.zone === 'gy');   // targets in a GY when it was activated (Necrovalley)
  L.gyAt = new Set([...g.p[0].gy, ...g.p[1].gy].map(x => x.u));   // what was in the GYs then (Goat Necrovalley: gyHold)
  if (isST(c) && onField(c) && (eff.loc || c.zone) === c.zone) L.negSrc = negSource(g, c);   // negated as it was activated (resolveChain)
  g.chain.push(L); g.activating = prevAct; g.seq++;   // statics() reads the chain (a card's lasting effects wait for its activation)
  if (g.hooks) g.hooks.note(g, { type: 'chain', L });
  if (eff.after) { g.afterL = L; try { eff.after(g, c, p, L); } finally { g.afterL = null; } }
  return L;
}
function* orderTrigs(g, p, ts) {
  const nc = ts.filter(t => t.eff.noChain || t.eff.ownChain), ch = ts.filter(t => !t.eff.noChain && !t.eff.ownChain);
  // asked in the play game (cfg.askPos, the game's "ask the player" mode, or cfg.askOrder); scripted tests keep the event order
  if (!(g.cfg.askOrder != null ? g.cfg.askOrder : g.cfg.askPos) || ch.length < 2 || new Set(ch.map(t => t.c.u + ':' + t.ei)).size < 2) return [...nc, ...ch];
  const out = [], rest = ch.slice();
  while (rest.length > 1) { const i = yield* choose(g, p, 'These effects activate at the same time. Which goes on the chain first? (the last one resolves first)', rest.map(t => `${name(t.c)}${t.eff.label ? ' (' + t.eff.label + ')' : ''}`)); out.push(rest.splice(i, 1)[0]); }
  return [...nc, ...out, ...rest];
}
/* Mandatory Quick Effects (eff.mandQuick, 2026-11-28 audit, E4b): "it must activate whenever its activation requirement is met" (Light and
 Darkness Dragon site ruling 6 and EDOPro; Doomcaliber Knight rulings 3 and E3). They go on the chain by themselves at the first chance,
 before either player responds. Several that answer the same link activate together, the turn player's first (Doomcaliber Knight ruling 8:
 every copy is Tributed); g.mqTop is the link they answer, so each one's cost reads it, and only the one directly after that link does
 anything (its res checks the adjacency: rulings E12/E14). */
function* mandQuicks(g) {
  const top = g.chain[g.chain.length - 1]; if (!top || g.mqBusy) return null;
  if (!fieldMons(g).some(c => effsOf(c).some(e => e.mandQuick && (faceUp(c) || e.faceDownOnly)))) return null;   // fast path: no monster has one
  const list = []; for (const q of [g.tp, 1 - g.tp]) for (const a of activatable(g, q, 'respond')) if (a.eff.mandQuick) list.push({ ...a, q });
  if (!list.length) return null;
  const prev = g.mqTop; g.mqTop = top; g.mqBusy = true; let last = null;
  try { for (const a of list) { if ((a.eff.loc || 'm') === 'm' && !(a.c.zone === 'm' && (a.eff.faceDownOnly ? a.c.pos === 'set' : faceUp(a.c)))) continue; if (g.chain.some(L => L.c === a.c && L.eff === a.eff)) continue; yield* activate(g, a.q, a.c, a.eff, a.ei); last = a.q; } }
  finally { g.mqTop = prev; g.mqBusy = false; }
  return last;
}
function* respondLoop(g, p, mode) { // players respond to the chain until both pass
  let passes = 0;
  while (passes < 2) {
    const mq = yield* mandQuicks(g); if (mq != null) { passes = 0; p = 1 - mq; continue; }
    const acts = activatable(g, p, 'respond');
    if (!acts.length) { passes++; p = 1 - p; continue; }
    const top = g.chain[g.chain.length - 1];
    const k = (yield* ask(g, p, 'respond', top ? `${name(top.c)} was activated. Respond?` : 'Respond?', [...acts.map(a => ({ key: `a:${a.c.u}:${a.ei}`, u: a.c.u, label: actLabel(g, a) })), { key: 'pass', label: 'Pass' }]))[0];
    if (k === 'pass') { passes++; p = 1 - p; continue; }
    const [, u, ei] = k.split(':'); const a = acts.find(x => x.c.u === +u && x.ei === +ei);
    yield* activate(g, p, a.c, a.eff, a.ei); passes = 0; p = 1 - p;
  }
}
/* A face-down monster an effect turns face-up activates its Flip effect after that effect resolves (2026-11-27 audit, Black Rose Dragon
 ruling 4: Black Rose's ② on a Set Morphing Jar never let the Jar's effect activate). Scripts only set c.pos, so the engine compares the
 face-down monsters from before the link with after it and emits the flip event for any it turned face-up, unless the script emitted
 one itself or the card moved (g.flipWatch collects those), or the resolving card's text says Flip effects are not activated. */
const NO_FLIP_RE = /Flip(?: monsters'?| monster's)? effects? (are not|aren't|is not|isn't) activated/i;   // the Goat wording too: "Flip monsters' effects are not activated" (Ceasefire, 2026-11-28 audit)
/* A face-up monster an effect changed between Attack and Defense Position gets its 'pos' event (2026-11-28 audit: about 100 scripts set c.pos
 by hand, so "when this card is changed to Defense Position" cards like Dream Clown and Gravekeeper's Assailant never saw it). Unless the
 script emitted one itself, or the card left and came back (c.moved). */
function posByEffect(g, posAt, seen, L) {
  for (const [x, from, mv] of posAt) if (x.zone === 'm' && x.moved === mv && x.pos !== 'set' && x.pos !== from && L && !L.noUnaff && unaffBy(g, x, L.c, L.p)) { x.pos = from; g.seq++; log(g, `${name(x)} is unaffected.`); }   // (pool wave 1, P1a: Stop Defense on Deepsea Warrior with Umi)
  for (const [x, from, mv] of posAt) if (x.zone === 'm' && x.moved === mv && x.pos !== 'set' && x.pos !== from && !seen.includes(x.u)) { g.seq++; emit(g, { type: 'pos', c: x, p: x.ctrl, from, byEffect: true }); }
}
function flipsByEffect(g, L, downs, seen) {
  if (!downs.length) return; for (const x of downs) if (x.zone === 'm' && faceUp(x)) x.flags.flippedUp = true;   // "was flipped face-up", whatever flipped it (Ceasefire: Batteryman Micro-Cell ruling)
  const d = D(L.c); if (NO_FLIP_RE.test(d.ps || d.tx || '')) return;
  for (const x of downs) if (x.zone === 'm' && faceUp(x) && !seen.includes(x.u)) emit(g, { type: 'flip', c: x, p: x.ctrl, byEffect: true });
}
const MAINT_RE = /\bor destroy this card\b/i;
function* resolveChain(g) {
  const leave = [], links = g.chain.slice(), reapEnd = [];   // Normal and Quick-Play Spells, Normal and Counter Traps: on the field until the whole chain has resolved
  while (g.chain.length) {
    const L = g.chain.pop(); g.seq++; beginOp(g);
    if (g.hooks) g.hooks.note(g, { type: 'resolve', L });
    g.negL = L;   // negators may read the link resolving (Gorgon's Eye: Book of Moon chained doesn't make it a Defense Position effect)
    // "Before resolving an opponent's monster effect that targets this face-up card" (self.preTargeted(g, c, L): Machina Fortress ②, fixer M):
    // a continuous effect, not a chain link; it still applies when the effect resolves negated, not when its activation was negated (site
    // rulings), and only while the card is still the opponent's target (ruling 8: not after Enemy Controller took it); each copy (ruling 9)
    if (!L.actNegated && !L.cardAct && isMonD(D(L.c))) for (const x of (L.t || []).slice()) { const sc = x && x !== L.c && x.zone === 'm' && faceUp(x) && SC(x), f = sc && sc.self && sc.self.preTargeted;
      if (f && x.ctrl !== L.p && !negd(g, x)) yield* f(g, x, L); }
    // Necrovalley: "Negate any card effect that targets a card(s) in the GY" (Edison), "...that would move a card in the GY" (Goat); a
    // static cont.gyNegate(g, src, L) says when (2026-11-28 audit: Call of the Haunted, Premature Burial, Monster Reborn, Monster Reincarnation)
    if (!L.negated) for (const [s, ct] of statics(g)) if (ct.gyNegate && s !== L.c && ct.gyNegate(g, s, L)) { L.negated = true; log(g, `${D(s).n} negated ${name(L.c)}'s effect.`); break; }
    // "Negate any Spell/Trap effects that target this card (and destroy it)" (Ryu Senshi, Fiend Skull Dragon, Silent Swordsman LV3): a
    // continuous effect of the targeted card, applied as the link resolves, not a chain link (2026-11-28 audit, E4b: Ryu Senshi ruling 1 "not
    // optional", ruling 3 "may be activated, but it will be negated and destroyed"; Fiend Skull Dragon ruling 3). self.negTarget(g, c, L)
    // returns 'destroy' or true; the card must still be face-up on the field and not negated.
    // An Equip Spell negated without being destroyed still equips, with its effect negated (Gora Turtle of Illusion ruling 1, Rare
    // Metalmorph ruling: "equipped but its effect is negated"; pool wave 1, P1c)
    const negEquip = t => { if (t && L.eff.type === 'act' && D(L.c).sub === 'Equip' && onField(L.c) && !L.c.equipTo && !L.c.linkTo && onField(t) && t.zone === 'm' && faceUp(t)) equip(g, L.c, t); };
    if (!L.negated) for (const x of L.t || []) { const sc = x && x !== L.c && onField(x) && faceUp(x) && SC(x); const nt = sc && sc.self && sc.self.negTarget; const r = nt && !negd(g, x) && nt(g, x, L);
      if (r) { L.negated = true; L.negBy = x.ctrl; log(g, `${name(x)} negated ${name(L.c)}'s effect.`); if (r === 'destroy' && onField(L.c)) destroy(g, [L.c], { by: x.ctrl, src: x }); else negEquip(x); break; } }
    // the same from another card's continuous effect: cont.negLink(g, src, L) (Cyber Phoenix, Rod of Silence - Kay'est, Voltech Dragon's Batteryman D)
    if (!L.negated) for (const [s2, ct] of statics(g)) { const r = ct.negLink && s2 !== L.c && onField(s2) && ct.negLink(g, s2, L);
      if (r) { L.negated = true; L.negBy = s2.ctrl; log(g, `${name(s2)} negated ${name(L.c)}'s effect.`); if (r === 'destroy' && onField(L.c)) destroy(g, [L.c], { by: s2.ctrl, src: s2 }); else negEquip((L.t || [])[0]); break; } }
    // "When ... is targeted by the effect of a card controlled by your opponent, when resolving the effect, roll a die" (the Archfiends):
    // a roll made as the link resolves, not a chain link, and not for a link already negated (site rulings; pool wave 1, P1c). cont.dieNeg(g,
    // src, L) returns the numbers that negate (and destroy) it, or nothing.
    if (!L.negated) for (const [s2, ct] of statics(g)) { const hits = ct.dieNeg && s2 !== L.c && onField(s2) && L.p !== s2.ctrl && ct.dieNeg(g, s2, L);
      if (!hits) continue; const n = yield* roll(g, s2.ctrl);
      if (!hits.includes(n)) { log(g, `${name(s2)}'s die: nothing happens.`); continue; }
      L.negated = true; L.negBy = s2.ctrl; log(g, `${name(s2)} negated ${name(L.c)}'s effect.`); if (onField(L.c)) destroy(g, [L.c], { by: s2.ctrl, src: s2 }); break; }
    // a Spell/Trap link whose card is negated when it resolves (Jinzo, Royal Decree, Trap Stun, Spell Canceller, Imperial Order summoned or
    // activated mid-chain: 2026-11-28 audit, goat-08; Jinzo and Trap Stun rulings: "Negate the effect(s) of a Trap Card that activates on
    // the field, even if it is removed from the field"). Effects that work in the GY or hand aren't touched (Royal Decree ruling: Dark Coffin).
    if (!L.negated && L.gyNegated) { L.negated = true; log(g, `${name(L.c)}'s effect was negated.`); }
    if (!L.negated && L.monNegFlag && !onField(L.c)) { L.negated = true; log(g, `${name(L.c)}'s effect was negated.`); }
    if (!L.negated && isST(L.c) && !['gy', 'hand', 'ban', 'deck'].includes(L.eff.loc) && !MAINT_RE.test(L.eff.label || '')) {   // a maintenance cost is still paid (Skill Drain ruling: "Maintenance costs must still be paid")
      const ns = onField(L.c) ? negSource(g, L.c) : L.negSrc && (L.negSrc === 'flag' || (L.negSrc === 'rule' ? g.trapStun === g.turnNo : statics(g).some(([s2]) => s2 === L.negSrc))) ? L.negSrc : null;
      if (ns) { L.negated = true; log(g, `${name(L.c)}'s effect was negated${ns !== 'flag' && ns !== 'rule' ? ' by ' + D(ns).n : ''}.`); }
    }
    // "This card's activation and effect cannot be negated" (eff.noNeg: Spiritualism; 2026-11-28 audit, E4b, Spell Canceller archive ruling 5)
    if (L.negated && L.eff.noNeg) { L.negated = false; L.actNegated = false; log(g, `${name(L.c)} can't be negated.`); }
    if (!L.negated) {
      const d = D(L.c);
      if (L.cardAct && onField(L.c)) L.c.actClk = tick(g);   // its lasting effects start applying now (the stat layer order)
      noteLasting(g, L.c);
      // a Continuous/Equip/Field card that left the field doesn't resolve its activation, nor any effect it uses from the S/T or Field Zone
      // (2026-11-28 audit, edison-12: Ultimate Offering and Mausoleum of the Emperor after a chained MST)
      const stillThere = L.eff.type !== 'act' ? !(['st', 'fz'].includes(L.eff.loc) && !onField(L.c) && !L.offAtAct) : onField(L.c) || !['Continuous', 'Equip', 'Field'].includes(d.sub);
      const monGone = isMonD(d) && L.eff.type !== 'trig' && L.eff.needsSelf && !onField(L.c);
      // say so when a negated monster's effect resolves with no effect (R-1012, 2026-11-30: Magician of Faith flipped by Blade Knight, which
      // negates it, "did not resolve" and the log said nothing)
      if (stillThere && !monGone && isMonD(d) && onField(L.c) && negd(g, L.c) && L.eff.loc !== 'gy' && L.eff.loc !== 'hand') { const ns = negSource(g, L.c); log(g, `${name(L.c)}'s effect was negated${ns && ns.id ? ' by ' + D(ns).n : ''}.`); }
      if (stillThere && !monGone && !(isMonD(d) && onField(L.c) && negd(g, L.c) && L.eff.loc !== 'gy' && L.eff.loc !== 'hand')) { g.negL = L; const prevPlan = g.replPlan, wd = wouldDestroy(g, L); g.replPlan = (wd.length || (wd.maybe && wd.maybe.length)) ? yield* askReplace(g, [...wd, ...(wd.maybe || [])], { by: L.p, src: L.c, batch: [...wd], banish: DESBAN_RE.test(String(D(L.c).ps || D(L.c).tx || '')) }) : null; const prevR = g.resolvingL, prevW = g.flipWatch, downs = fieldMons(g).filter(x => x.pos === 'set'), posAt = fieldMons(g).filter(x => x.pos !== 'set').map(x => [x, x.pos, x.moved]), prevP = g.posWatch; g.flipWatch = []; g.posWatch = []; g.resolvingL = L; const prevB = g.ssBatch, bat = g.ssBatch = { L, parts: [], cs: [], group: null }; const wasNeg = !g.attempt || g.attempt.negated; try { yield* L.eff.res(g, L.c, L.p, L); } finally { g.ssBatch = prevB; }
        // who destroys a monster whose Summon this link negated: the negating card's controller (Royal Oppression ruling 8: your own Oppression
        // used by your opponent isn't "destroyed by an opponent's card" for Dark Necrofear)
        if (!wasNeg && g.attempt && g.attempt.negated) g.attempt.negBy = L.c.ctrl; ssBatchFlush(g, bat); g.replPlan = prevPlan; g.resolvingL = prevR; if (!prevR && g.hwPend) { const ps = [...new Set(g.hwPend)]; g.hwPend = null; handWins(g, ps); } if (!prevR && g.drawPend) { const ds = g.drawPend; g.drawPend = null; drawnCheck(g, ds); } const seen = g.flipWatch; g.flipWatch = prevW; flipsByEffect(g, L, downs, seen); const pw = g.posWatch; g.posWatch = prevP; posByEffect(g, posAt, pw, L); yield* askPositions(g); }
    }
    g.negL = null;
    // an Equip the link put on Gearfried the Iron Knight is destroyed as the link finishes, inside the chain (Netrep Trap Hole Q&A: Blast with
    // Chain chained to Trap Hole is destroyed before Trap Hole resolves; pass2 goat-09), not at the next event
    eqKillSweep(g);
    // a resolution that only changes state (DNA Surgery, Skill Drain) emits no event: the continuous checks run now
    g.seq++; dropOwnWhenNegated(g); trapMonSweep(g); equipSweep(g); defSweep(g); stateDestroySweep(g);
    // a Spell Card activation has resolved (its effect may have been negated, its activation wasn't): Spell Counter cards and the like read
    // this event (spellCtrEv), Continuous/Equip/Field Spells and Set Spells flipped up included (2026-11-27 audit, Skilled White Magician ruling)
    if (L.cardAct && isSpell(L.c) && !L.actNegated) { const pr = g.resolvingL; g.resolvingL = L; try { emit(g, { type: 'spellResolved', sc: L.c, p: L.p, L }); } finally { g.resolvingL = pr; } }   // seen as part of the link
    // (2026-11-27 audit, Heavy Storm site ruling and Dust Tornado: a chained Normal Trap that was targeted is still there to destroy)
    if (L.eff.type === 'act' && onField(L.c) && L.c.zone === 'st' && !['Continuous', 'Equip', 'Field'].includes(D(L.c).sub) && !L.keep) { leave.push([L.c, L.link]); L.c.pendLeave = true; g.seq++; }   // a lasting effect it left (a 'gy' static, Damage Translation) applies already
    if (L.eff.type === 'act' && onField(L.c) && D(L.c).sub === 'Equip' && !L.c.equipTo && !L.c.linkTo) move(g, L.c, 'gy', { reason: 'rule' });
    if (L.eff.type === 'act' && !L.negated && onField(L.c) && D(L.c).sub === 'Field') { const o = g.p[1 - L.p].fz; if (o && o.pos !== 'set') destroy(g, [o], { rule: true }); }
    // Spirit Reaper: destroyed after an effect that targeted it resolves, even one whose effect was negated (ruling 5: Imperial Order); after
    // the whole chain when an Equip Spell targeted it, after damage calculation in the Damage Step (archive)
    // ruling 7: only a Reaper face-up on the field when the effect was activated (Monster Reborn on it, Book of Taiyou on a Set one don't
    // count); ruling 14: Premature Burial and Call of the Haunted target it in the GY and still destroy it once it is on the field.
    // ruling 20: an Equip Spell on a negated Reaper destroys it once the negation ends (flags.reapLater, reaperSweep).
    ctrlSweep(g);   // control set by the link applies now, not at the next event (Mark of the Rose; pass2 edison-09)
    // a Continuous/Equip/Field card destroyed before its activation resolved did nothing (Snatch Steal destroyed by a chained MST; pass2 goat-03)
    const actGone = L.eff.type === 'act' && ['Continuous', 'Equip', 'Field'].includes(D(L.c).sub) && !onField(L.c) && !L.offAtAct;
    if (!actGone) for (const t of L.t) if (t && reapOnTarget(t) && onField(t) && faceUp(t) && !L.actNegated && ((L.tUp || []).includes(t.u) || /^(Premature Burial|Call of the Haunted)$/.test(D(L.c).n))) {
      const eq = D(L.c).sub === 'Equip' && L.eff.type === 'act'; if (negd(g, t) && !eq) continue;
      if (g.inDS && !g.dsCalcDone && !negd(g, t)) (g.dsReap || (g.dsReap = [])).push(t); else if (eq) reapEnd.push(t); else destroy(g, [t]); }
  }
  // they leave together; the move says which link each was and the whole chain (chainLinks), for scripts that count links or read what
  // a Counter Trap negated (Blast Asmodian, Iris, Van'Dalgyon)
  if (leave.length) { const grp = g.group; for (const [x, link] of leave) { const was = x.pendLeave; x.pendLeave = false; if (was && onField(x) && x.zone === 'st') move(g, x, 'gy', { reason: 'rule', chainEnd: true, link, chainLinks: links, group: grp }); } }
  if (links.length > 1) emit(g, { type: 'chainDone', links });   // a chain of 2 or more links has resolved (Blast Asmodian; pool wave 2)
  reapSpirit(g, reapEnd);
  if (g.aw) { if (g.aw.reopen) g.aw.reopen = false; else g.aw.open = g.aw.tpOpen = false; }   // a chain has resolved: the attack declaration's moment is over (Jetroid's readied Traps keep it: reopen)
  if (g.pendNS && g.pendNS.length) yield* runEffectNS(g);
}
// "When this card is targeted by an effect, destroy this card" after it resolves: Spirit Reaper and Reaper on the Nightmare (self.reapOnTarget;
// pass2 edison-19: Reaper on the Nightmare ② under an Equip Spell or Call of the Haunted)
const reapOnTarget = c => { const sc = SC(c); return !!(sc && sc.self && sc.self.reapOnTarget); };
function reapSpirit(g, xs) { const all = (xs || []).filter(t => onField(t) && faceUp(t) && reapOnTarget(t)); for (const t of all) if (negd(g, t)) t.flags.reapLater = true;
  const ts = all.filter(t => !negd(g, t)); if (ts.length) destroy(g, [...new Set(ts)]); }
/* "If this card is in face-up Defense Position, destroy this card" (self.destroyInDef: Berserk Gorilla): a continuous check applied the moment
 it is true, inside a chain too, not a chain link after it (archive, Zero Gravity chained to Ring of Destruction: Gorilla is destroyed then
 and Ring's effect disappears; pass2 goat-05). Its own effect (Skill Drain stops it). */
function defSweep(g) { if (g.defBusy) return; const ts = fieldMons(g).filter(c => faceUp(c) && c.pos === 'def' && !c.flags.battleDoomed && has(g, c, 'destroyInDef')); if (!ts.length) return;
  g.defBusy = true; try { for (const c of ts) { log(g, `${name(c)} is in face-up Defense Position: it is destroyed.`); destroy(g, [c], { by: c.ctrl, src: c }); } } finally { g.defBusy = false; } }
/* "Destroy this card unless/when ..." as a state of the game (self.destroyWhen(g, c); pool wave 1, P2d): applied as soon as it is true, even
 in the middle of a chain (Falling Down ruling 1; the Talismans, "destroyed immediately when Sealmaster Meisei is not on the field"), not
 while the card's effects are negated (it is destroyed once the negation stops: the Talisman rulings) or its own activation is on the chain.
 A destruction by its own effect (Imperial Custom keeps it). */
function stateDestroySweep(g) { if (g.dwBusy) return; const ts = allField(g).filter(c => { if (!faceUp(c) || heldByBattle(g, c)) return false; const sc = SC(c); return !!(sc && sc.self && sc.self.destroyWhen) && !g.chain.some(L => L.c === c && L.cardAct) && !negd(g, c) && sc.self.destroyWhen(g, c); });
  // cont.destroyNow(g, src) -> cards a continuous effect destroys as soon as it is true (Alien Hypno: its last A-Counter gone; pool wave 1, pass 2)
  const more = []; for (const [s, ct] of statics(g)) if (ct.destroyNow) for (const t of ct.destroyNow(g, s) || []) if (onField(t)) more.push([t, s]);
  if (!ts.length && !more.length) return; g.dwBusy = true; try { for (const c of ts) if (onField(c)) destroy(g, [c], { by: c.ctrl, src: c }); for (const [t, s] of more) if (onField(t)) destroy(g, [t], { by: s.ctrl, src: s }); } finally { g.dwBusy = false; } }
function reaperSweep(g) { if (g.reapBusy || g.resolvingL) return; const ts = fieldMons(g).filter(t => t.flags.reapLater && faceUp(t) && reapOnTarget(t) && !negd(g, t)); if (!ts.length) return;
  g.reapBusy = true; try { for (const t of ts) delete t.flags.reapLater; log(g, `${ts.map(name).join(', ')} ${ts.length > 1 ? 'are' : 'is'} destroyed: targeted while negated.`); destroy(g, ts); } finally { g.reapBusy = false; } }
/* Effects that can't share a chain (2026-11-27 audit): only one effect that Special Summons a card from the hand by itself (Gorz,
 Tragoedia: site rulings, "only one hand trigger that Special Summons itself per chain"), and eff.oneName: one copy of the card per
 chain (Treeborn Frog: "You cannot activate two copies of Treeborn Frog in the same chain"). */
const handSelfSS = eff => eff.type === 'trig' && eff.loc === 'hand' && !!(eff.tags && eff.tags.ss);
function onePerChain(g, t) {
  if (handSelfSS(t.eff) && g.chain.some(L => handSelfSS(L.eff) && !(t.eff.multiSelf && L.eff === t.eff))) return true;   // multiSelf: copies may chain to each other (Infernity Archfiend; pool wave 2, edison-m22)
  if (t.eff.oneName && g.chain.some(L => L.eff === t.eff && D(L.c).n === D(t.c).n)) return true;
  return false;
}
/* A "when/if this card is sent to the GY" trigger still activates when the card has left the GY before its chain was built (2026-11-28
 audit, Dandylion rulings: "activates even if Dandylion is moved from the Graveyard during the chain": discarded for Monster
 Reincarnation and returned by it, banished by D.D. Crow, shuffled into the Deck by The Transmigration Prophecy). Only for a GY trigger
 set off by the card's own arrival in the GY, and not once it is back on the field. */
const gyLeft = t => (t.eff.loc === 'gy') && t.ev && t.ev.type === 'move' && t.ev.c === t.c && t.ev.to === 'gy' && ['hand', 'ban', 'deck', 'extra'].includes(t.c.zone);
/* Effects the rulings say "do not start a Chain" (2026-11-28 audit, findings edison-09/14/15: Alien Ammonite's End Phase destroy, Junk Archer's
 return, the Cloudians' self-destruction): a trigger with eff.noChain (mandatory) happens at once, as part of the game state, with no chain
 link: no one can respond to it and nothing negates it at resolution (Junk Archer flipped face-down or negated still returns the monster). */
function* runNoChain(g, t) {
  const L = { c: t.c, eff: t.eff, ei: t.ei, p: t.p, t: [], data: {}, ev: t.ev, tags: t.eff.tags || {}, noChain: true, link: 0 };
  const prevR = g.resolvingL; g.resolvingL = L; beginOp(g); noteLasting(g, t.c);
  try { yield* t.eff.res(g, t.c, t.p, L); } finally { g.resolvingL = prevR; }
  ctrlSweep(g);
  if (!prevR && g.hwPend) { const ps = [...new Set(g.hwPend)]; g.hwPend = null; handWins(g, ps); }
}
function* processTriggers(g) {
  let guard = 0;
  while (g.pend.length && guard++ < 30) {
    const last = lastGroup(g); let list = g.pend; g.pend = [];
    const seen = new Set();
    list = list.filter(t => {
      // one pending trigger per card, effect and event group (eff.each: one per event, a link each: Verdant Sanctuary, pass2 edison-17) (2026-11-28 audit, pass2 goat-03: Desert Sunlight then Book of Moon twice flips
      // Morphing Jar twice, so its Flip effect activates twice); a no-chain rule fires once per event (Ojama Trio: 300 for each Token)
      const k = t.c.u + ':' + t.ei + ':' + t.ev.group + ((t.eff.noChain || t.eff.rule || t.eff.each) && !t.eff.onceGroup ? ':' + t.ev.seq : '') + (t.eff.perGroup ? ':' + t.p : ''); if (seen.has(k)) return false; seen.add(k);   // perGroup: once per event group and player (Specimen Lab)
      if (t.eff.when && !t.eff.mand && t.ev.group !== last && !t.held) return false; // missed the timing (a held battle Flip effect doesn't)
      // a card that left as Fusion or Synchro Material went before its monster was summoned, so when the summon is the last thing that
      // happened, a "when ... you can" effect on it misses the timing (Dupe Frog archive: "will NOT activate if Dupe Frog was used as Fusion
      // or Synchro Material"; R-1019, 2026-11-30). Effects that trigger on being used as Material itself are kept (the cost test, as dropMatTrigs).
      if (t.eff.when && !t.eff.mand && !t.held && matThenSummon(g, t)) return false;
      if (g.afterHandLimit && !t.eff.mand && !t.eff.handLimitOk) return false;   // after the hand-limit discard: mandatory effects only
      const loc = t.eff.loc || 'm'; if (loc !== 'any' && !(t.held && ['gy', 'ban', 'deck', 'hand', 'extra'].includes(t.c.zone)) && !gyLeft(t) && (loc === 'm' ? t.c.zone !== 'm' : t.c.zone !== loc)) return false;
      if (t.eff.cost && gyCostBlocked(g, t.c, t.eff)) return false;
      if (deckCostBlocked(g, t.c, t.eff)) return false;   // G.B. Hunter: no tag out
      if (tribBlocked(g, t.p, t.c, t.eff)) return false;   // Mask of Restrict
      if (!t.eff.mand && !t.eff.noChain && !t.eff.rule && forbid(g, { type: 'activate', c: t.c, eff: t.eff, p: t.p, cardAct: isCardAct(t.c, t.eff) })) return false;   // not offered (pool wave 2)
      if (searchLocked(g, t.p, t.c, t.eff)) return false;   // Rai-Oh
      if (t.eff.cost && banCostBlocked(g, t.p, t.c, t.eff)) return false;   // a trigger whose cost banishes (Rooklord under Imperial Iron Wall / Necrovalley; fixer E4d)
      if (t.eff.opt && t.c.used[t.ei] === g.turnNo) return false;
      if (!t.eff.rule && g.coldWave && (isST(t.c) || (isMon(t.c) && t.c.zone === 'st')) && onField(t.c)) return false;   // Cold Wave: no Spell/Trap effects on the field either (maintenance is not an effect)
      const prevS = g.ssSrc; g.ssSrc = t.c;
      try {
        if (!t.eff.mand && t.eff.tags && t.eff.tags.ss && !t.eff.tags.ssOpt && ssBlanket(g, t.p, t.c)) return false;   // Vanity's Fiend: optional summoners stay off
        return !t.eff.cond || t.eff.cond(g, t.c, t.p, { ev: t.ev });
      } finally { g.ssSrc = prevS; }
    });
    if (!list.length) continue;
    // a player puts their own simultaneous mandatory triggers on the chain in the order they choose (Solemn Wishes + Skull Invitation, Goat
    // ruling 2: gain before the damage; pass2 goat-01). The default (the first option each time) is the event order, as before.
    const tp = g.tp, order = [...(yield* orderTrigs(g, tp, list.filter(t => t.eff.mand && t.p === tp))), ...(yield* orderTrigs(g, 1 - tp, list.filter(t => t.eff.mand && t.p !== tp))), ...(yield* orderTrigs(g, tp, list.filter(t => !t.eff.mand && t.p === tp))), ...(yield* orderTrigs(g, 1 - tp, list.filter(t => !t.eff.mand && t.p !== tp)))];   // optional ones ordered too (Last Will + Sangan: Netrep, pass2 goat-06)
    // a player's own-chain triggers (Gladiator Beast tag outs) against their other triggers of the same moment (Ancient Forest at the end of
    // the Battle Phase): the controller decides which go first (Ancient Forest site ruling 3; pass2 edison-11), asked like orderTrigs
    if (g.cfg.askOrder != null ? g.cfg.askOrder : g.cfg.askPos) for (const q of [tp, 1 - tp]) {
      const own = order.filter(t => t.p === q && t.eff.ownChain), rest = order.filter(t => t.p === q && !t.eff.ownChain && !t.eff.noChain);
      if (!own.length || !rest.length) continue;
      const i = yield* choose(g, q, 'These effects happen at the same time. Which resolve first?', [own.map(t => name(t.c)).join(', '), rest.map(t => name(t.c)).join(', ')]);
      if (i === 0) { const others = order.filter(t => !own.includes(t)); others.splice(others.indexOf(rest[0]), 0, ...own); order.splice(0, order.length, ...others); }
    }
    let ownDone = false;
    for (const t of order) {
      if (t.eff.noChain) { if (!t.eff.rule && t.ev.type === 'move' && t.ev.c === t.c && t.ev.wasField && t.ev.snap && t.ev.snap.negd) continue; yield* runNoChain(g, t); continue; }
      // eff.ownChain: each such effect activates on its own chain (Gladiator Beast end-of-Battle-Phase effects, site ruling): the chain
      // built so far resolves first, and a later one checks again that it can still activate
      if (t.eff.ownChain && g.chain.length) { yield* respondLoop(g, 1 - g.chain[g.chain.length - 1].p); yield* resolveChain(g); ownDone = true; }
      if (t.eff.ownChain && ownDone) { const loc = t.eff.loc || 'm'; if ((loc === 'm' ? t.c.zone !== 'm' : loc !== 'any' && t.c.zone !== loc) || (t.eff.cond && !t.eff.cond(g, t.c, t.p, { ev: t.ev }))) continue; }
      if (!t.eff.mand && !(yield* yn(g, t.p, `Use ${name(t.c)}'s effect?${t.eff.label ? ' (' + t.eff.label + ')' : ''}`))) continue;
      if (t.eff.opt && t.c.used[t.ei] === g.turnNo) continue;   // once per turn: a second event's copy of it
      if (t.eff.ok && !t.eff.ok(g, t.c, t.p, { ev: t.ev })) continue;
      if (forbid(g, { type: 'activate', c: t.c, eff: t.eff, p: t.p, cardAct: isCardAct(t.c, t.eff) })) continue;
      if (onePerChain(g, t)) continue;
      const L = yield* activate(g, t.p, t.c, t.eff, t.ei, t.ev); L.ev = t.ev;
      if (t.eff.ownChain && g.chain.length) { yield* respondLoop(g, 1 - g.chain[g.chain.length - 1].p); yield* resolveChain(g); ownDone = true; }
      // what its own chain set off comes before the next one (Garoth after each Lyla mill: site ruling; pass2 edison-07)
      if (t.eff.ownChain && g.pend.length) yield* processTriggers(g);
    }
    if (g.chain.length) { yield* respondLoop(g, 1 - g.chain[g.chain.length - 1].p); yield* resolveChain(g); }
  }
  // steps an effect left for after its chain and the triggers that chain caused (g.postSteps: plain data, run by E.lib.STEPS[k]; Last Turn:
  // "That is all that happens when Last Turn resolves", the summon and the battle come after the triggered effects; 2026-11-28 audit, goat-11)
  if (g.postSteps && g.postSteps.length && !g.pend.length && !g.chain.length && !g.resolvingL) {
    const st = g.postSteps.shift(), f = STEPS[st.k]; if (f) { beginOp(g); yield* f(g, st); } yield* processTriggers(g); }
}
const STEPS = {};
/* A response window with an empty chain (after a summon, an attack, at a phase). */
function* openWindow(g, first, o = {}) {
  let p = first, passes = 0, guard = 0;
  while (passes < 2 && guard++ < 40) {
    const mode = o.ign && p === g.tp ? 'ign' : 'respond';
    const acts = activatable(g, p, mode);
    if (!acts.length) { if (o.oppOnly) return; passes++; awPass(g, p); p = 1 - p; continue; }
    const k = (yield* ask(g, p, 'respond', o.text || 'Activate a card or effect?', [...acts.map(a => ({ key: `a:${a.c.u}:${a.ei}`, u: a.c.u, label: actLabel(g, a) })), { key: 'pass', label: 'Pass' }]))[0];
    if (k === 'pass') { if (o.oppOnly) return; passes++; awPass(g, p); p = 1 - p; continue; }
    const [, u, ei] = k.split(':'); const a = acts.find(x => x.c.u === +u && x.ei === +ei);
    yield* activate(g, p, a.c, a.eff, a.ei);
    yield* respondLoop(g, 1 - p); yield* resolveChain(g); if (g.attempt && g.attempt.negated) dropMatTrigs(g, g.attempt.matGroup); yield* processTriggers(g);
    if (o.oppOnly) return;   // one chain: the turn player then acts from the idle prompt
    if (g.attempt) return; // a summon negation window ends after one chain
    passes = 0; p = g.tp;
  }
}
function* afterAction(g) { yield* processTriggers(g); if (g.sw) yield* openWindow(g, g.tp, { ign: true, text: 'Respond to the summon?' }); }

/* ---------- summoning ---------- */
/* A negated Synchro (or contact Fusion) Summon never used its materials: "sent to the GY as a material" triggers don't activate (Tuningware
 ruling; pool wave 1, P1c, edison-h22). A trigger that would also fire on any other send to the GY (Sangan) stays. */
function matThenSummon(g, t) {
  const e = t.ev; if (!e || e.type !== 'move' || (e.reason !== 'synchro' && e.reason !== 'fusion')) return false;
  const lastEv = g.events[g.events.length - 1]; if (!lastEv || lastEv.type !== 'summon' || lastEv.group !== e.group) return false;
  return !!t.eff.on(g, { ...e, reason: 'cost' }, t.c);   // false: the effect is about being used as Material, so it isn't a generic "sent" trigger
}
function dropMatTrigs(g, group) {
  if (group == null) return;
  g.pend = g.pend.filter(t => { const e = t.ev; return !(e && e.type === 'move' && e.group === group && (e.reason === 'synchro' || e.reason === 'fusion')) || !!t.eff.on(g, { ...e, reason: 'cost' }, t.c); });
}
function* summonAttempt(g, p, cs, how, matGroup) {
  g.attempt = { cs, how, p, negated: false, matGroup };
  yield* openWindow(g, 1 - p, { text: `${PN(g, p)} is summoning ${cs.map(name).join(', ')}. Negate it?` });
  const neg = g.attempt.negated, negBy = g.attempt.negBy; g.attempt = null;
  if (neg) {
    emit(g, { type: 'summonNegated', cs, how, p }, g.group);   // Summon Limit counts it
    dropMatTrigs(g, matGroup);
    // the Summon never happened, so the monster wasn't on the field: "sent from the field" and "leaves the field" effects don't activate
    // (2026-11-27 audit, Sangan ruling: "If the Summon of this card is negated with Horn of Heaven or Solemn Judgment you do not get its
    // effect"; Witch of the Black Forest, Absolute Zero alike). It is destroyed, so "destroyed"/"sent to the GY" effects still can.
    const grp = g.group, out = cs.filter(onField);
    for (const c of out) move(g, c, 'gy', { reason: 'effect', destroyed: true, by: negBy != null ? negBy : 1 - p, group: grp, noLater: true, wasField: false, from: 'summon', negSummon: true });
    flushLater(g, grp); if (out.length) log(g, `${out.map(name).join(', ')} ${out.length > 1 ? 'were' : 'was'} destroyed.`);
    return false;
  }
  return true;
}
/* "This card can be treated as 2 Tributes for the Tribute Summon of a DARK monster" (self.tribWorth(g, t, c), Double Coston; 2026-11-28 audit,
 E4b): a real Tribute Summon (Solemn Judgment, "when Tribute Summoned" effects). tribWorthOf: what this Tribute counts for summoning c. */
const tribWorthOf = (g, t, c) => { const f = SC(t) && SC(t).self && SC(t).self.tribWorth; return f && onField(t) && !negd(g, t) ? (f(g, t, c) || 1) : 1; };
const tribTotal = (g, cands, c) => cands.reduce((n, t) => n + tribWorthOf(g, t, c), 0);
/* A Normal Summon forbid that a Tribute lifts (Consecrated Light site ruling: "You can Tribute this card to Tribute Summon a DARK monster";
 2026-11-28 audit, edison-05 (a)): null when the summon isn't forbidden, else the Tributes that let it happen (forbid read with tribs: [x]). */
function nsTribUnlock(g, p, c, cands) { if (!forbid(g, { type: 'ns', c, p })) return null; return cands.filter(x => !forbid(g, { type: 'ns', c, p, tribs: [x] })); }
/* An extra Normal Summon (never a Set) a face-up card grants: cont.extraNS {ok(g, src, p, c), use(g, src, p, c)} (Brain Research Lab: a
 Psychic, once per turn, before or after the standard Normal Summon: its rulings 4 to 8; 2026-11-28 audit, E4e). */
const extraNSBy = (g, p, c) => { for (const [s2, ct] of statics(g)) if (ct.extraNS && ct.extraNS.ok(g, s2, p, c)) return s2; return null; };
/* o (an effect's Normal Summon/Set, effectNS): byEffect (no turn Normal Summon used unless o.consume, no window of its own),
 noTrib (Mausoleum of the Emperor), cands (the Tributes the effect allows: Legion the Fiend Jester). */
function* normalSummon(g, p, c, set, o = {}) {
  // with both the standard Normal Summon and an extra one left, the player says which this is (ruling 4: the extra one may come first)
  let xNS = set || o.byEffect ? null : extraNSBy(g, p, c);
  if (xNS && g.ns[p] < 1 && !(g.frogNS[p] && isFrog(c)) && !(yield* yn(g, p, `Use ${D(xNS).n}'s extra Normal Summon for ${name(c)}? (No: use your standard Normal Summon)`))) xNS = null;
  const alts0 = o.noTrib ? [0] : tribNeed(g, p, c, set); let need = Math.min(...alts0);
  let cands = tribOkFor(g, c, o.cands || tributeCands(g, p)); const tot = tribTotal(g, cands, c);
  const unl = set ? null : nsTribUnlock(g, p, c, cands), alts = unl ? alts0.filter(n => n > 0) : alts0;
  const usable = alts.filter(n => tot >= n && tribFits(g, c, cands, n));
  if (usable.length > 1) { const i = yield* choose(g, p, `Summon ${name(c)} with how many Tributes?`, usable.map(n => n ? `${n} Tribute${n > 1 ? 's' : ''}` : 'No Tribute')); need = usable[i]; } else need = usable[0];
  let tribs = [];
  // Ancient Gear Castle instead of the monsters (face-up only): offered when a Tribute is needed, the only way when too few monsters
  const stand = !set && !o.noTrib && !o.cands && !(unl && need) ? tribStandIns(g, p, c) : [];
  let stood = null;
  if (stand.length && (need > 0 || !usable.length) && (!usable.length || (yield* yn(g, p, `Tribute ${name(stand[0])} instead of monsters?`)))) { stood = stand[0]; if (!need) need = Math.min(...alts0.filter(n => n > 0)); }
  cands = altCands(g, c, cands, need);
  const dbl = need >= 2 ? cands.filter(t => tribWorthOf(g, t, c) >= 2) : [];
  if (stood) tribs = [stood];
  else if (unl && need) {   // one of the Tributes must be the card that allows it
    const [u1] = yield* pick(g, p, `Choose a monster to Tribute (${unl.length === 1 ? name(unl[0]) + ' must be one' : 'one of these first'})`, unl, 1, 1, 'cost');
    const rest = need - (u1 ? tribWorthOf(g, u1, c) : 0); tribs = [u1, ...(rest > 0 ? yield* pick(g, p, `Choose ${rest} more monster${rest > 1 ? 's' : ''} to Tribute`, cands.filter(x => x !== u1), rest, rest, 'cost') : [])].filter(Boolean);
  } else if (dbl.length && (cands.length < need || (yield* yn(g, p, `Tribute ${name(dbl[0])} as 2 Tributes?`)))) {
    const [d1] = dbl.length > 1 ? yield* pick(g, p, 'Tribute which one as 2 Tributes?', dbl, 1, 1, 'cost') : [dbl[0]];
    const rest = need - tribWorthOf(g, d1, c); tribs = [d1, ...(rest > 0 ? yield* pick(g, p, `Choose ${rest} more monster${rest > 1 ? 's' : ''} to Tribute`, cands.filter(x => x !== d1), rest, rest, 'cost') : [])];
  } else if (need) { tribs = yield* pick(g, p, `Choose ${need} monster${need > 1 ? 's' : ''} to Tribute`, cands, need, need, 'cost'); }
  // the Tributes are sent before the monster is summoned (2026-11-27 audit, Dupe Frog archive: its "when" effect doesn't activate when it is
  // Tributed for a Tribute Summon), so they get their own event group and a "when ... you can" effect on a Tribute misses the timing
  if (set && faceDownLocked(g)) set = false, c.flags.nsDef = true;   // Light of Intervention: "it must be Normal Summoned in face-up Defense Position"
  const tg = g.group; if (tribs.length) g.group++; const group = g.group;
  for (const t of tribs) { const wasOpp = t.ctrl !== p; move(g, t, 'gy', { reason: 'tribute', by: p, group: tg, tributeFor: c.u }); if (wasOpp) g.soulEx[p] = (g.soulEx[p] || []).filter(u => u !== t.u); }
  if (tribs.length) log(g, `${PN(g, p)} Tributed ${tribs.map(x => x.snapName || D(x).n).join(', ')}.`);
  if (o.byEffect) { if (o.consume) g.ns[p]++; }
  else if (xNS) { const ct = statics(g).find(([s2]) => s2 === xNS); if (ct && ct[1].extraNS.use) ct[1].extraNS.use(g, xNS, p, c); }
  else if (!set && g.frogNS[p] && isFrog(c) && !['Swap Frog', 'Frog the Jam'].includes(name(c))) g.frogNS[p] = false; else g.ns[p]++;
  const zi = freeM(g, p); if (zi < 0) return;
  const defUp = !!c.flags.nsDef; c.flags.nsDef = false;
  move(g, c, 'm', { ctrl: p, pos: set ? 'set' : defUp ? 'def' : 'atk', reason: set ? 'set' : 'summon', group });
  // a Set isn't a Summon, so it has no summon type ("Summoned this turn" checks: Vengeful Bog Spirit; pool wave 1, P1c)
  const how = tribs.length ? 'tribute' : 'normal'; c.summonType = set ? null : how; c.tributes = tribs.map(t => t.u); c.attacks = 0;
  if (set) { log(g, `${PN(g, p)} Set a monster.`); emit(g, { type: 'set', c, p }, group); if (!o.byEffect) yield* processTriggers(g); return; }
  log(g, `${PN(g, p)} ${tribs.length ? 'Tribute' : 'Normal'} Summoned ${name(c)}${defUp ? ' in face-up Defense Position' : ''}.`);
  if (!(yield* summonAttempt(g, p, [c], how))) { if (!o.byEffect) yield* processTriggers(g); return; }
  const ev = emit(g, { type: 'summon', cs: [c], how, p, tribs, ...(o.byEffect ? { byEffect: true } : null) }, group);
  g.sw = { cs: [c], p, how, group: ev.group };
  if (!o.byEffect) yield* afterAction(g);
}
/* Normal Summons and Sets done by an effect (Gemini Summoner, Ultimate Offering, Mausoleum of the Emperor, Cry Havoc!, Legion): the same
 routine as the turn's own (locks, Tribute counts, Light of Intervention, a summon negation window), once the chain has finished
 resolving (EDOPro's Duel.Summon). canEffectNS is the cond's check (2026-11-28, pool wave 1, P1c; edison-h10 Gemini Summoner). */
function canEffectNS(g, p, c, o = {}) {
  const set = !!o.set;
  // not inside a summon negation window (an Ultimate Offering chained to Solemn Judgment can't summon while the first one is pending)
  if (!c || g.attempt || c.zone !== 'hand' || !isMon(c) || g.noSummon[p] || !canNormal(c, set ? 'set' : 'ns', g, p)) return false;
  const cands = tribOkFor(g, c, o.cands || tributeCands(g, p)), unl = set ? null : nsTribUnlock(g, p, c, cands);
  if (set ? forbid(g, { type: 'set', c, p }) || forbid(g, { type: 'ns', c, p }) : unl && !unl.length) return false;
  const alts = (o.noTrib ? [0] : tribNeed(g, p, c, set)).filter(n => !unl || n > 0);
  if (!set && !o.noTrib && !o.cands && !unl && freeM(g, p) >= 0 && tribStandIns(g, p, c).length) return true;
  return alts.some(n => tribFits(g, c, cands, n) && (n > 0 || freeM(g, p) >= 0));
}
const canEffectSummon = (g, p, c, o = {}) => canEffectNS(g, p, c, o) || !!o.setOk && canEffectNS(g, p, c, { ...o, set: true });
const canGeminiBy = (g, p, c) => !g.attempt && !!c && onField(c) && faceUp(c) && isGemini(c) && !c.flags.gemini && !g.noSummon[p] && !forbid(g, { type: 'ns', c, p });
// queue the Normal Summon (or the Gemini Summon of a face-up Gemini) an effect makes; o.setOk lets the player Set it instead
function* effectNS(g, p, c, o = {}) {
  if (!c) return false;
  let set = !!o.set;
  if (c.zone === 'm') { if (!canGeminiBy(g, p, c)) return false; }
  else {
    const ns = canEffectNS(g, p, c, o), st = (o.setOk || set) && canEffectNS(g, p, c, { ...o, set: true });
    if (!ns && !st) return false;
    if (ns && st && o.setOk) set = (yield* choose(g, p, `${name(c)}: Normal Summon or Set?`, ['Normal Summon', 'Set face-down'])) === 1;
    else set = !ns;
  }
  (g.pendNS || (g.pendNS = [])).push({ p, c, o, set });
  return true;
}
function* runEffectNS(g) {
  while (g.pendNS && g.pendNS.length) {
    const { p, c, o, set } = g.pendNS.shift(); beginOp(g);
    if (c.zone === 'm') {   // a Gemini Summon of a face-up Gemini
      if (!canGeminiBy(g, p, c)) continue;
      const group = g.group; log(g, `${PN(g, p)} Gemini Summoned ${name(c)}.`);
      if (!(yield* summonAttempt(g, p, [c], 'normal'))) continue;
      c.flags.gemini = true; const ev = emit(g, { type: 'summon', cs: [c], how: 'gemini', p, byEffect: true }, group); g.sw = { cs: [c], p, how: 'gemini', group: ev.group };
      continue;
    }
    if (!canEffectNS(g, p, c, { ...o, set })) continue;
    yield* normalSummon(g, p, c, set, { ...o, byEffect: true });
  }
}
function* specialProc(g, p, c, how, cost, pos = 'atk', toP = p) { // inherent Special Summons: from the hand, Synchro, contact Fusion (toP: whose field, Lava Golem)
  const group = g.group;
  if (cost) { const pc = g.inCost, pp = g.costP, pe = g.costEff; g.inCost = true; g.costP = p; g.costEff = { c, eff: 'proc' }; try { yield* cost(group); } finally { g.inCost = pc; g.costP = pp; g.costEff = pe; } }
  const zi = freeM(g, toP); if (zi < 0) return;
  move(g, c, 'm', { ctrl: toP, pos, reason: 'summon', group, summonBy: p }); c.summonType = how; c.attacks = 0; c.tributes = [];
  log(g, `${PN(g, p)} ${how === 'synchro' ? 'Synchro' : how === 'fusion' ? 'Fusion' : 'Special'} Summoned ${name(c)}${pos === 'def' ? ' in Defense Position' : ''}.`);
  if (!(yield* summonAttempt(g, p, [c], how, group))) { yield* processTriggers(g); return; }
  c.proper = true;   // its own procedure (or a Synchro / contact Fusion Summon): it can be revived later where its text allows
  const ev = emit(g, { type: 'summon', cs: [c], how, p }, group);
  g.sw = { cs: [c], p, how, group: ev.group };
  yield* afterAction(g);
}

/* ---------- the duel ---------- */
E.newDuel = function (cfg) {
  const seed = cfg.seed != null ? cfg.seed : Math.floor(Math.random() * 2 ** 31);
  cfg = { ...cfg, seed };
  const g = {
    cfg, rnd: mulberry(seed), nextU: 1, p: [], tp: cfg.first || 0, turnNo: 0, phase: 'start', chain: [], events: [], pend: [], later: [], laterDestroy: [], rules: [],
    group: 0, seq: 0, summoned: [false, false], history: [], log: [], winner: null, why: '', ns: [0, 0], frogNS: [false, false], soulEx: [[], []],
    noBP: [false, false], noSummon: [false, false], onlyAttacker: [null, null], silverwindUsed: [false, false], roar: null,
    coldWave: null, flipWatch: null, goldSarc: [], attempt: null, sw: null, aw: null, inDS: false, battle: null, quiet: !!cfg.quiet,
  };
  for (const pi of [0, 1]) {
    const dk = cfg.decks[pi];
    const P = { lp: 8000, deck: [], hand: [], gy: [], ban: [], extra: [], m: [null, null, null, null, null], st: [null, null, null, null, null], fz: null, name: PN(g, pi), deckName: dk.name };
    g.p.push(P);
    for (const id of dk.main) { if (!DATA.has(id)) continue; const c = mk(g, id, pi); P.deck.push(c); }
    for (const id of dk.extra || []) { if (!DATA.has(id)) continue; const c = mk(g, id, pi); c.zone = 'extra'; P.extra.push(c); }
  }
  g.gen = duel(g); step(g, undefined); return g;
};
function step(g, input) {
  try { const r = g.gen.next(input); g.prompt = r.done ? null : r.value; }
  catch (e) { if (e instanceof Over || (e && e.over)) { g.prompt = null; } else throw e; }
}
E.act = function (g, keys, pz) { // pz: optional zone hint {u, to: 'm'|'st', zi} for where the player put the card
  const pr = g.prompt; if (!pr) throw new Error('No prompt');
  if (!Array.isArray(keys)) keys = [keys];
  const valid = new Set(pr.opts.map(o => o.key));
  if (keys.length < pr.min || keys.length > pr.max || keys.some(k => !valid.has(k)) || new Set(keys).size !== keys.length) throw new Error('Bad answer ' + JSON.stringify(keys) + ' to ' + pr.type + ': ' + pr.text);
  g.history.push(keys); (g.pzs || (g.pzs = []))[g.history.length - 1] = pz || null; if (pz) g.pz = pz; step(g, keys);
};
E.clone = function (g, quiet = true) {
  const h = E.newDuel({ ...g.cfg, quiet });
  g.history.forEach((k, i) => E.act(h, k, g.pzs && g.pzs[i]));
  return h;
};
E.scripted = n => { if (SCRIPTS[n] || (FMT !== 'edison' && FSCRIPTS[FMT] && FSCRIPTS[FMT][n])) return true; const d = BYNAME.get(n); return !!d && (d.k === 'normal' || d.k === 'token'); };
E.hasScript = n => !!SCRIPTS[n];

/* A preset position (tutorials, tests): cfg.board = [side0, side1], each {hand, m, st, gy, ban, extra, lp, turn}
 with card names or {n, pos}. Listed hand cards replace the drawn hand; new cards are made for every list. */
function applyBoard(g, board) {
  const idOf = n => { const d = BYNAME.get(n); if (!d) throw new Error('Unknown card ' + n); return d.id; };
  board.forEach((b, p) => {
    if (!b) return; const P = g.p[p];
    if (b.lp != null) P.lp = b.lp;
    const make = (x, zone) => { const nm = typeof x === 'string' ? x : x.n; const c = mk(g, idOf(nm), p); c.zone = zone; return c; };
    if (b.hand) { for (const c of P.hand.splice(0)) { c.zone = 'deck'; P.deck.unshift(c); } for (const x of b.hand) P.hand.push(make(x, 'hand')); }
    // a monster placed in the GY or banished counts as properly summoned before ({n, proper: false} for one that never was), so a preset
    // position can revive its Fusions, Synchros and Ritual Monsters (summoning conditions, 2026-11-27)
    for (const z of ['gy', 'ban', 'extra']) if (b[z]) for (const x of b[z]) { const c = make(x, z); if (z !== 'extra' && !(typeof x === 'object' && x.proper === false)) c.proper = true; P[z].push(c); }
    if (b.deckTop) for (const x of b.deckTop.slice().reverse()) P.deck.push(make(x, 'deck'));
    (b.m || []).forEach((x, i) => { if (!x) return; const c = make(x, 'm'); c.pos = x.pos || 'atk'; c.turnIn = 0; if (!(typeof x === 'object' && x.proper === false)) c.proper = true; P.m[x.zi != null ? x.zi : i] = c; });   // on the field: properly summoned too (R-1006)
    (b.st || []).forEach((x, i) => { if (!x) return; const c = make(x, 'st'); c.pos = x.pos || 'set'; c.turnIn = 0; P.st[x.zi != null ? x.zi : i] = c; });
    if (b.fz) { const c = make(b.fz, 'fz'); c.pos = b.fz.pos || 'up'; c.turnIn = 0; P.fz = c; }   // a Field Spell (face-up unless {pos: 'set'})
  });
  const tn = board.turn || (board[0] && board[0].turn); if (tn) g.turnNo = tn - 1;
}
function* duel(g) {
  if (!g.cfg.noShuffle) { shuffleDeck(g, 0); shuffleDeck(g, 1); } else for (const P of g.p) P.deck.reverse();
  for (let i = 0; i < 5; i++) { for (const p of [0, 1]) move(g, g.p[p].deck[g.p[p].deck.length - 1], 'hand', { reason: 'draw', _hw: true }); }
  handWins(g, [0, 1]);
  if (g.cfg.board) applyBoard(g, g.cfg.board);
  log(g, `${PN(g, g.tp)} ${g.tp === 0 && g.cfg.names && g.cfg.names[0] === 'You' ? 'go' : 'goes'} first.`);
  for (;;) { yield* turn(g); g.tp = 1 - g.tp; }
}
function* turn(g) {
  const tp = g.tp; g.turnNo++; g.ns = [0, 0]; g.summoned = [false, false]; g.frogNS = [false, false]; g.noBP = [false, false]; g.noSummon = [false, false]; g.onlyAttacker = [null, null]; g.silverwindUsed = [false, false]; g.roar = null; g.bpEnd = false; g.goBattle = false; g.soulEx = [[], []];
  if (g.coldWave && g.coldWave.p === tp) g.coldWave = null;
  g.rules = g.rules.filter(r => r.startOf !== tp);
  for (const c of fieldMons(g)) { c.attacks = 0; c.posChanged = false; c.declared = false; c.negAtk = 0; }
  log(g, `— Turn ${g.turnNo}: ${PN(g, tp)} —`);
  g.phase = 'draw'; beginOp(g); draw(g, tp, 1, { normal: true }); yield* processTriggers(g);
  // Draw Phase window (a player's report, Facebook 2026-11-29: Trap Dustshoot could not be activated in the Draw Phase): the same as the Standby one,
  // its own flag so duels saved with only the Standby window replay as played (cfg.drawWin, play/js/worker.js; guard PH2).
  if (g.cfg.drawWin) yield* openWindow(g, 1 - tp, { text: 'Draw Phase. Activate a card or effect?' });
  g.phase = 'standby'; beginOp(g);
  g.rules = g.rules.filter(r => r.sbOf !== tp);   // "until your next Standby Phase"
  // Gold Sarcophagus: the card comes to the hand in the activator's second Standby Phase
  for (const gs of g.goldSarc.filter(x => x.p === tp)) { gs.n++; if (gs.n >= 2 && gs.c.zone === 'ban') { move(g, gs.c, 'hand', { reason: 'effect' }); log(g, `${PN(g, tp)} added ${name(gs.c)} to the hand (Gold Sarcophagus).`); gs.done = true; } }
  g.goldSarc = g.goldSarc.filter(x => !x.done);
  emit(g, { type: 'phase', ph: 'standby', tp }); yield* processTriggers(g);
  // Both players may activate cards in the Standby Phase (Trap Dustshoot, MST, Call of the Haunted in the opponent's Standby Phase;
  // a player's report, 2026-11-29, Zack: "yes add it"). openWindow only asks a player who has something to activate, so most turns show
  // no prompt. Asked in the play game (cfg.standbyWin, set with askPos in play/js/worker.js); scripted tests keep the old flow (guard PH1).
  if (g.cfg.standbyWin) yield* openWindow(g, 1 - tp, { text: 'Standby Phase. Activate a card or effect?' });
  g.bpCount = 0; g.phase = 'main1'; g.mainStart = true; yield* mainPhase(g);
  while (g.goBattle) { g.goBattle = false; if (g.bpCount) for (const c of fieldMons(g)) { c.attacks = 0; c.declared = false; c.negAtk = 0; } g.bpCount++;
    yield* battlePhase(g); g.phase = 'main2'; g.mainStart = false; yield* mainPhase(g); }
  g.phase = 'end'; beginOp(g); emit(g, { type: 'phase', ph: 'end', tp }); yield* processTriggers(g);
  yield* openWindow(g, 1 - tp, { text: 'End Phase. Activate a card or effect?' });
  // end of turn: "until the End Phase" effects end, control returns
  for (const c of fieldMons(g)) { c.mods = c.mods.filter(m => !m.end); if (c.flags.lvUntil) { c.flags.lv = null; c.flags.lvUntil = null; } }
  g.rules = g.rules.filter(r => !(r.end != null && r.end <= g.turnNo));
  // a face-up "control can't switch" monster (Mataza flipped face-up by the player who took it) stays (its ruling; pass2 goat-07)
  for (const c of fieldMons(g)) if (c.flags.ctrlUntil != null) { const back = c.flags.ctrlFrom; c.flags.ctrlUntil = null; c.flags.ctrlFrom = null; if (faceUp(c) && has(g, c, 'noCtrlSwitch')) continue; c.flags.ctrlClk = c.flags.ctrlPrevClk; delete c.flags.ctrlPrevClk; const zi = freeM(g, back); if (zi >= 0) { detach(g, c); c.ctrl = back; g.p[back].m[zi] = c; log(g, `${name(c)} returned to ${PN(g, back)}.`); } else move(g, c, 'gy', { reason: 'rule' }); }
  // hand limit
  const P = g.p[tp];
  // after the hand-limit discard only mandatory effects and Counter Traps can be activated, and if a card was added the player discards
  // down to 6 again (The White Stone of Legend site bullets 3 and 4; 2026-11-28 audit, pass2 edison-07)
  for (let i = 0; i < 10 && P.hand.length > 6; i++) { const n = P.hand.length - 6; const ds = yield* pick(g, tp, `Discard ${n} card${n > 1 ? 's' : ''} (hand limit 6)`, P.hand, n, n, 'cost'); beginOp(g); for (const c of ds) move(g, c, 'gy', { reason: 'discard' }); log(g, `${PN(g, tp)} discarded ${ds.map(name).join(', ')} for the hand limit.`);
    g.afterHandLimit = true; try { yield* processTriggers(g); } finally { g.afterHandLimit = false; } }
  for (const c of fieldMons(g)) c.flags.wedgeZero = false;
}

// a summon procedure whose cost can't be paid: cards sent or banished where they can't go, or a Tribute while "monsters can't be Tributed"
// (Mask of Restrict on Gate Guardian, Volcanic Queen; pool wave 2, edison-m18/m44)
const procBlocked = (g, p, c, proc) => gyCostBlocked(g, c, proc) || banCostBlocked(g, p, c, proc) || (costTributes(c, 'proc') && forbid(g, { type: 'tribute', p }));
/* Main Phase: the turn player's free actions */
function idleOpts(g) {
  const p = g.tp, P = g.p[p], out = [], main = ['main1', 'main2'].includes(g.phase);
  if (!main) return out;
  if (!g.noSummon[p]) for (const c of P.hand) {
    if (!isMon(c)) continue;
    const nsOk = canNormal(c, 'ns', g, p), setOk = canNormal(c, 'set', g, p);
    // Swap Frog's extra Normal Summon is for a Frog's Summon only, never a Set (site rulings)
    const frogX = (g.frogNS[p] && isFrog(c) && !['Swap Frog', 'Frog the Jam'].includes(name(c))) || (nsOk && !!extraNSBy(g, p, c));
    if ((nsOk || setOk) && (g.ns[p] < 1 || frogX)) {
      const cands = tribOkFor(g, c, tributeCands(g, p)), fits = alts => alts.some(n => tribFits(g, c, cands, n) && (n > 0 || freeM(g, p) >= 0));
      const altsN = tribNeed(g, p, c), altsS = tribNeed(g, p, c, true);
      const unl = nsOk ? nsTribUnlock(g, p, c, cands) : null, altsU = unl ? altsN.filter(n => n > 0) : altsN;
      const stand = nsOk && !unl && freeM(g, p) >= 0 && !fits(altsU) && tribStandIns(g, p, c).length > 0;   // Ancient Gear Castle alone
      if (stand) out.push({ key: 'ns:' + c.u, u: c.u, kind: 'ns', label: 'Tribute Summon' });
      else if (nsOk && fits(altsU) && (!unl || unl.length)) out.push({ key: 'ns:' + c.u, u: c.u, kind: 'ns', label: Math.min(...altsU.filter(n => tribFits(g, c, cands, n))) ? 'Tribute Summon' : 'Normal Summon' });
      if (setOk && g.ns[p] < 1 && fits(altsS) && !forbid(g, { type: 'set', c, p })) out.push({ key: 'set:' + c.u, u: c.u, kind: 'set', label: faceDownLocked(g) ? 'Normal Summon in Defense' : 'Set face-down' });
    }
    const sc = SC(c);
    if (sc && sc.proc && !sc.proc.extra && (sc.proc.toOpp || freeM(g, p) >= 0) && sc.proc.cond(g, c, p) && (sc.proc.how === 'normal' || !forbid(g, { type: 'ss', c, p, how: 'special', proc: true })) && !(sc.proc.cost && procBlocked(g, p, c, sc.proc))) out.push({ key: 'sp:' + c.u, u: c.u, kind: 'sp', label: sc.proc.label || 'Special Summon' });
  }
  // a summon procedure that also works from the GY (proc.from: ['hand', 'gy']: Machina Fortress "from your hand or GY", rulings 2 and 3: no
  // chain, Solemn Judgment and Rai-Oh can negate it; fixer M)
  if (!g.noSummon[p] && freeM(g, p) >= 0) for (const c of P.gy) { const sc = SC(c);
    if (sc && sc.proc && sc.proc.from && sc.proc.from.includes('gy') && sc.proc.cond(g, c, p) && !forbid(g, { type: 'ss', c, p, how: 'special', proc: true }) && !(sc.proc.cost && procBlocked(g, p, c, sc.proc))) out.push({ key: 'sp:' + c.u, u: c.u, kind: 'sp', label: sc.proc.label || 'Special Summon' }); }
  // inherent summons from the Deck (proc.from ['deck']: Metalzoa, Red-Eyes Black Metal Dragon, only in a Main Phase; one copy offered;
  // proc.anchor(g, c, p) is the card the option is shown on, since the Deck has nothing to click; pool wave 2, goat-m09/m12)
  if (!g.noSummon[p]) { const seenD = new Set(); for (const c of P.deck) { const sc = SC(c); if (!sc || !sc.proc || !sc.proc.from || !sc.proc.from.includes('deck') || seenD.has(c.id)) continue;
    if (!sc.proc.cond(g, c, p) || forbid(g, { type: 'ss', c, p, how: 'special', proc: true }) || (sc.proc.cost && procBlocked(g, p, c, sc.proc))) continue; seenD.add(c.id);
    const an = sc.proc.anchor ? sc.proc.anchor(g, c, p) : null; out.push({ key: 'sp:' + c.u, u: an != null ? an : c.u, kind: 'sp', label: sc.proc.label || 'Special Summon' }); } }
  if (!g.noSummon[p] && freeM(g, p) >= 0 || monsOf(g, p).length) {
    for (const x of P.extra) {
      if (g.noSummon[p]) break;
      const xs = SC(x);
      if (forbid(g, { type: 'ss', c: x, p, how: xs && xs.proc && xs.proc.extra ? xs.proc.how || 'special' : D(x).k === 'fusion' ? 'special' : D(x).k, proc: true })) continue;
      if (xs && xs.proc && xs.proc.extra && monsOf(g, p).length - 1 <= monCap(g, p) && xs.proc.cond(g, x, p) && !(xs.proc.cost && procBlocked(g, p, x, xs.proc))) out.push({ key: 'sp:' + x.u, u: x.u, kind: 'sp', label: xs.proc.label || 'Special Summon' });
      if (D(x).k === 'synchro' && synOffer(g, p, x).length) out.push({ key: 'syn:' + x.u, u: x.u, kind: 'syn', label: 'Synchro Summon' });
      if (D(x).k === 'fusion' && !gyCostBlocked(g, x, 'cf') && cfCombos(g, p, x).length) out.push({ key: 'cf:' + x.u, u: x.u, kind: 'cf', label: 'Special Summon' });
    }
  }
  for (const c of monsOf(g, p)) {
    // an attacker turned face-down can't be Flip Summoned in Main Phase 2 (Book of Moon Goat ruling: no position change after attacking)
    if (c.pos === 'set' && c.turnIn !== g.turnNo && !c.posChanged && !c.attacks && canFlipSummon(g, p, c) && !forbid(g, { type: 'flip', c, p }) && !forbid(g, { type: 'pos', c, flip: true })) out.push({ key: 'flip:' + c.u, u: c.u, kind: 'flip', label: 'Flip Summon' });
    if (faceUp(c) && isGemini(c) && !c.flags.gemini && (g.ns[p] < 1) && !g.noSummon[p] && !forbid(g, { type: 'ns', c, p })) out.push({ key: 'gem:' + c.u, u: c.u, kind: 'gem', label: 'Gemini Summon (gain its effect)' });
    if (c.pos !== 'set' && c.turnIn !== g.turnNo && !c.posChanged && !c.attacks && !forbid(g, { type: 'pos', c })) out.push({ key: 'pos:' + c.u, u: c.u, kind: 'pos', label: c.pos === 'atk' ? 'Change to Defense' : 'Change to Attack' });
  }
  for (const a of activatable(g, p, 'idle')) out.push({ key: `a:${a.c.u}:${a.ei}`, u: a.c.u, kind: 'act', label: a.eff.label || (a.eff.type === 'act' ? 'Activate' : 'Use effect') });
  if (!g.coldWave) for (const c of P.hand) if (isST(c) && D(c).sub === 'Field' && !forbid(g, { type: 'setST', c, p })) out.push({ key: 'setst:' + c.u, u: c.u, kind: 'setst', label: 'Set' });
  if (freeST(g, p) >= 0 && !(g.coldWave)) for (const c of P.hand) if (isST(c) && D(c).sub !== 'Field' && !forbid(g, { type: 'setST', c, p })) out.push({ key: 'setst:' + c.u, u: c.u, kind: 'setst', label: 'Set' });
  // a second Battle Phase from Main Phase 2: g.extraBP[p] = the turn it may be done (Weather Report; pool wave 2, edison-m44)
  const bpOk = (g.phase === 'main1' || g.phase === 'main2' && g.bpCount === 1 && !!g.extraBP && g.extraBP[p] === g.turnNo) && g.turnNo > 1 && !bpLocked(g, p);
  if (bpOk) out.push({ key: 'bp', kind: 'phase', label: 'Battle Phase' });
  if (!(bpOk && mustAttackNow(g))) out.push({ key: 'end', kind: 'phase', label: 'End turn' });
  return out;
}
E.idleOpts = idleOpts;
function* mainPhase(g) {
  for (let guard = 0; guard < 200; guard++) {
    g.sw = null;   // the last summon's moment passed in its own response window (afterAction); a fresh prompt doesn't reopen it
    const opts = idleOpts(g);
    const k = (yield* ask(g, g.tp, 'idle', g.phase === 'main1' ? 'Main Phase 1' : 'Main Phase 2', opts))[0];
    if (k === 'bp') { g.goBattle = true; return; }
    if (k === 'end') {
      // "you must use this effect during your turn" (eff.mustUse: VWXYZ site ruling 1): ending the turn uses it first
      const m = idleOpts(g).find(o => { if (o.kind !== 'act') return false; const x = monsOf(g, g.tp).find(y => y.u === o.u); const e = x && effsOf(x)[+o.key.split(':')[2]]; return !!(e && e.mustUse); });
      if (!m) return;
      g.mainStart = false; beginOp(g); log(g, 'That effect must be used this turn.'); yield* doIdle(g, m.key); continue;
    }
    // A new action ends the last summon's moment (2026-11-27, a player report: Bottomless Trap Hole was offered against a later card after
    // both players had passed on the summon). The summon's own window (afterAction) already let the turn player act first, then the opponent.
    g.mainStart = false; beginOp(g);
    yield* doIdle(g, k);
  }
}
function* doIdle(g, k) {
  const p = g.tp, P = g.p[p]; const [kind, a, b] = k.split(':'); const u = +a;
  const find = u => [...P.hand, ...P.extra, ...monsOf(g, p), ...stOf(g, p), ...P.gy, ...P.ban, ...fieldOf(g, 1 - p), ...P.deck].find(c => c.u === u);
  const c = find(u);
  if (kind === 'ns' || kind === 'set') return yield* normalSummon(g, p, c, kind === 'set');
  if (kind === 'sp') { const pr = SC(c).proc, fromDeck = c.zone === 'deck'; let pos = pr.pos || 'atk'; if (!pr.pos && g.cfg.askPos) pos = (yield* choose(g, p, `${name(c)}: which position?`, ['Attack Position', 'Defense Position'])) ? 'def' : 'atk'; const cost = pr.cost ? (grp) => pr.cost(g, c, p, grp) : null;
    return yield* specialProc(g, p, c, pr.how || 'special', fromDeck ? function* (grp) { if (cost) yield* cost(grp); shuffleDeck(g, p); } : cost, pos, pr.toOpp ? 1 - p : p); }
  if (kind === 'syn') {
    const cs = synOffer(g, p, c); let mats = cs[0];
    if (cs.length > 1) { const i = yield* choose(g, p, `Synchro Summon ${name(c)} with which monsters?`, cs.map(m => m.map(name).join(' + '))); mats = cs[i]; }
    const posI = yield* choose(g, p, `${name(c)}: which position?`, ['Attack Position', 'Defense Position']);
    return yield* specialProc(g, p, c, 'synchro', function* (grp) { for (const m of mats) move(g, m, 'gy', { reason: 'synchro', by: p, group: grp }); log(g, `${PN(g, p)} sent ${mats.map(m => m.snapName || D(m).n).join(' + ')} to the GY for a Synchro Summon.`); }, posI ? 'def' : 'atk');
  }
  if (kind === 'cf') {
    const P = cfPool(g, p, c), firstOk = P.first.filter(a => P.rest.some(x => x !== a));
    const [a1] = firstOk.length > 1 ? yield* pick(g, p, D(c).n === 'Chimeratech Fortress Dragon' ? 'Send which "Cyber Dragon"?' : 'Send which Gemini monster?', firstOk, 1, 1, 'cost') : firstOk;
    const rest = P.rest.filter(x => x !== a1);
    const more = rest.length > P.restMin || P.restMax > 1 && rest.length > 1 ? yield* pick(g, p, D(c).n === 'Chimeratech Fortress Dragon' ? 'Send which Machine monsters (1 or more)?' : 'Send which other Gemini monster?', rest, P.restMin, Math.min(P.restMax, rest.length), 'cost') : rest.slice(0, P.restMin);
    const mats = [a1, ...more];
    const pos = g.cfg.askPos && (yield* choose(g, p, `${name(c)}: which position?`, ['Attack Position', 'Defense Position'])) ? 'def' : 'atk';
    return yield* specialProc(g, p, c, 'special', function* (grp) { for (const m of mats) move(g, m, 'gy', { reason: 'fusion', by: p, group: grp }); if (D(c).n === 'Chimeratech Fortress Dragon') { c.flags.baseAtk = 1000 * mats.length; c.flags.ownBaseAtk = true; } }, pos);
  }
  if (kind === 'flip') {
    const group = g.group; c.pos = 'atk'; c.posChanged = true; c.flipSumT = g.turnNo; log(g, `${PN(g, p)} Flip Summoned ${name(c)}.`);
    if (!(yield* summonAttempt(g, p, [c], 'flip'))) { yield* processTriggers(g); return; }
    emit(g, { type: 'flip', c, p }, group); const ev = emit(g, { type: 'summon', cs: [c], how: 'flip', p }, group);
    g.sw = { cs: [c], p, how: 'flip', group: ev.group }; return yield* afterAction(g);
  }
  if (kind === 'gem') {
    const group = g.group; g.ns[p]++; log(g, `${PN(g, p)} Gemini Summoned ${name(c)}.`);
    if (!(yield* summonAttempt(g, p, [c], 'normal'))) { yield* processTriggers(g); return; }
    c.flags.gemini = true; const ev = emit(g, { type: 'summon', cs: [c], how: 'gemini', p }, group);
    g.sw = { cs: [c], p, how: 'gemini', group: ev.group }; return yield* afterAction(g);
  }
  if (kind === 'pos') { c.pos = c.pos === 'atk' ? 'def' : 'atk'; c.posChanged = true; log(g, `${PN(g, p)} changed ${name(c)} to ${c.pos === 'atk' ? 'Attack' : 'Defense'} Position.`); emit(g, { type: 'pos', c, p, from: c.pos === 'atk' ? 'def' : 'atk' }); yield* processTriggers(g); return; }
  if (kind === 'setst') { if (D(c).sub === 'Field') { if (P.fz) destroy(g, [P.fz], { rule: true, by: p }); // replacing your Field Spell destroys it (Geartown rulings: its effect can activate when you Set over it, misses the timing when you activate over it)
 move(g, c, 'fz', { ctrl: p, pos: 'set', reason: 'set' }); log(g, `${PN(g, p)} Set a Field Spell.`); yield* processTriggers(g); return; } move(g, c, 'st', { ctrl: p, pos: 'set', reason: 'set' }); log(g, `${PN(g, p)} Set a card.`);
    // the opponent may respond to a Set before the turn player's next action, e.g. MST it before a Synchro Summon (MST site ruling 1)
    yield* openWindow(g, 1 - p, { text: `${PN(g, p)} Set a card. Respond?`, oppOnly: true }); return; }
  if (kind === 'a') {
    const ei = +b; const eff = effsOf(c)[ei];
    yield* activate(g, p, c, eff, ei); yield* respondLoop(g, 1 - p); yield* resolveChain(g); yield* afterAction(g);
  }
}

/* ---------- battle ---------- */
/* Goat hook (2026-11-24): a script's self.maxAttacks(g, c) sets how many attacks it has this turn, and self.attackOk(g, c, t)
 filters its attack targets (Asura Priest: each opponent's monster once). No Edison script uses either key. */
const selfFn = (g, c, k) => { const sc = SC(c); return sc && sc.self && typeof sc.self[k] === 'function' && faceUp(c) && !negd(g, c) ? sc.self[k] : null; };
// how many attacks this monster may make this turn, read live (conditional double attacks: The Six Samurai - Nisashi)
function maxAttacksOf(g, c) { const mx = selfFn(g, c, 'maxAttacks'); return mx ? mx(g, c) : c.flags.maxAttacks && c.flags.maxAttacksTurn === g.turnNo ? c.flags.maxAttacks : c.flags.extraAttack && c.flags.extraAttack === g.turnNo ? 2 : 1; }
function canAttack(g, c) {
  if (c.ctrl !== g.tp || c.pos !== 'atk' || c.attacks >= maxAttacksOf(g, c)) return false;
  if (has(g, c, 'cantAttack') || forbid(g, { type: 'attack', c })) return false;
  { const ac = selfFn(g, c, 'attackCost'); if (ac && g.p[c.ctrl].lp <= ac(g, c)) return false; }
  if (g.onlyAttacker[g.tp] && g.onlyAttacker[g.tp] !== c.u) return false;
  return true;
}
/* "Cannot attack" (EFFECT_CANNOT_ATTACK: Gravity Bind, Wall of Revealing Light, Paralyzing Potion; cont.attackStops, or a cantAttack
 grant) also stops an attack already declared; "cannot declare an attack" (Messenger of Peace, Swords of Revealing Light) doesn't. */
// (a card's own cantAttack isn't one: Panther Warrior's Tribute at the declaration leaves it alone, and its attack goes on)
const attackBanned = (g, c) => statics(g).some(([s, ct]) => s !== c && !unaffBy(g, c, s, s.ctrl) && ((ct.grant && ct.grant(g, s, c, 'cantAttack')) || (ct.attackStops && ct.forbid && ct.forbid(g, s, { type: 'attack', c }))));
// is the direct attack this monster just declared still allowed? (read as of before the declaration, which already counted it)
function directStill(g, a) { a.attacks--; try { return attackTargets(g, a).includes('d'); } finally { a.attacks++; } }
function attackTargets(g, c) {
  const opp = monsOf(g, 1 - g.tp);
  const dupe = opp.filter(x => faceUp(x) && effName(x) === 'Dupe Frog' && !negd(g, x));
  const aok = selfFn(g, c, 'attackOk');
  // "can only attack this monster" (cont.attackOnly: Ring of Magnetism) beats "can't be attacked" locks on it (Ring site ruling: Toon and
  // direct attackers too; Amazoness Tiger, Marauding Captain, Bone Tower, Volcanic Doomfire rulings). Not for an attacker or an equipped
  // monster unaffected by the card; a Marauding Captain another Captain covers can't be attacked even so (Captain ruling 4).
  const only = attackOnly(g, c, opp);
  if (only) return only.filter(t => !(effName(t) === 'Marauding Captain' && opp.some(x => x !== t && faceUp(x) && effName(x) === 'Marauding Captain' && !negd(g, x))) && (!aok || aok(g, c, t))).map(t => t.u);
  const targetable = opp.filter(t => !(faceUp(t) ? has(g, t, 'noAttackTarget') : has(g, t, 'noAttackTargetSet')) && (!aok || aok(g, c, t)));
  // "can't target any monsters for attacks, except this one": with two face-up Dupe Frogs, each excepts only itself, so none can be attacked (pass2 edison-04)
  const out = (dupe.length === 1 ? dupe : dupe.length ? [] : targetable).map(t => t.u);
  // a direct attack only with no monsters to attack, or by permission: a monster that "can't be targeted for attacks, but does not prevent
  // your opponent from attacking you directly" (self.openDirect: The Legendary Fisherman under Umi, Guardian Kay'est) doesn't count; any
  // other untargetable monster still blocks it (two Marauding Captains or Solar Flare Dragons: rulings; EDOPro IGNORE_BATTLE_TARGET;
  // pool wave 1, P1b, goat-h05 and edison-h15)
  if (opp.every(t => faceUp(t) && has(g, t, 'openDirect')) || (effName(c) === 'Unifrog' && !negd(g, c)) || has(g, c, 'directAttack')) out.push('d');
  if (has(g, c, 'noDirect')) return out.filter(x => x !== 'd');   // "cannot attack directly" (Zombyra the Dark, even with a direct-attack grant: goat-04)
  // "can only attack directly" (self.directOnly: Inaba White Rabbit); once a card stops the direct attack, it attacks monsters (Marshmallon
  // Glasses ruling 8; pool wave 1, pass 2)
  if (out.includes('d') && selfFn(g, c, 'directOnly')) return ['d'];
  return out;
}
// the monsters of opp an attacker must attack, or null when no "only attack this" card applies to it
function attackOnly(g, a, opp) {
  let out = null;
  for (const [s, ct] of statics(g)) if (ct.attackOnly) { const m = ct.attackOnly(g, s, a);
    if (!m || !opp.includes(m) || !faceUp(m) || unaffBy(g, m, s, s.ctrl) || unaffBy(g, a, s, s.ctrl)) continue;
    out = out || []; if (!out.includes(m)) out.push(m); }
  return out;
}
/* Who picks this attack's target when the attacker doesn't: the controller of a face-up "You choose the attack targets for your opponent's
 attacks" card (cont.picksTarget: Patrician of Darkness), or of two or more Ring of Magnetism monsters (Ring site ruling 2). */
function targetChooser(g, a) {
  for (const [s, ct] of statics(g)) if (ct.picksTarget && s.ctrl !== a.ctrl && ct.picksTarget(g, s, a)) return { p: s.ctrl, src: s };
  const only = attackOnly(g, a, monsOf(g, 1 - g.tp)); return only && only.length > 1 ? { p: 1 - g.tp, src: null } : null;
}
// a monster that "must attack if able" and can attack now (Berserk Gorilla, Malicious Fiend's opponents): the Battle Phase can't end, and in
// Main Phase 1 its controller must enter it (Berserk Gorilla archive: "If you control Berserk Gorilla you must enter your Battle Phase";
// pass2 goat-05)
const mustAttackNow = g => (g.roar == null || g.roar !== g.tp) && monsOf(g, g.tp).some(c => faceUp(c) && has(g, c, 'mustAttack') && canAttack(g, c) && attackTargets(g, c).length > 0);
function battleOpts(g) {
  const out = [];
  if (g.roar == null || g.roar !== g.tp) for (const c of monsOf(g, g.tp)) if (canAttack(g, c)) for (const t of attackTargets(g, c)) {
    const tc = t === 'd' ? null : fieldMons(g).find(x => x.u === t);
    out.push({ key: `atk:${c.u}:${t}`, u: c.u, t: t === 'd' ? null : t, kind: 'atk', label: t === 'd' ? 'Attack directly' : `Attack ${tc.pos === 'set' ? 'the face-down monster' : name(tc)}` });
  }
  for (const a of activatable(g, g.tp, 'respond')) out.push({ key: `a:${a.c.u}:${a.ei}`, u: a.c.u, kind: 'act', label: a.eff.label || 'Activate' });
  // "This card must attack if able" (self.mustAttack or a grant: Berserk Gorilla, Evil HERO Malicious Fiend's opponents; 2026-11-28 audit,
  // E4b): the Battle Phase can't end while such a monster can still attack
  const forced = mustAttackNow(g);
  if (!forced || !out.some(o => o.kind === 'atk')) out.push({ key: 'endbp', kind: 'phase', label: 'End Battle Phase' });
  return out;
}
E.battleOpts = battleOpts;
function* battlePhase(g) {
  g.phase = 'battle'; beginOp(g); log(g, `${PN(g, g.tp)} entered the Battle Phase.`);
  // the start of the Battle Phase, before its first response window (Evil HERO Malicious Fiend's positions: rulings "applies the entirety
  // of your opponent's Battle Phase"; pass2 edison-16)
  emit(g, { type: 'phase', ph: 'battle', tp: g.tp }); yield* processTriggers(g);
  yield* openWindow(g, 1 - g.tp, { text: 'Start of the Battle Phase. Activate a card or effect?' });
  for (let guard = 0; guard < 60 && !g.bpEnd; guard++) {
    g.sw = null;   // as in mainPhase: "when a monster is Summoned" cards were offered here and crashed once beginOp cleared it (test_engine)
    const k = (yield* ask(g, g.tp, 'idle', 'Battle Phase', battleOpts(g)))[0];
    if (k === 'endbp') break;
    beginOp(g);   // a new action ends the last summon's moment (see mainPhase)
    if (k.startsWith('a:')) { const [, u, ei] = k.split(':'); const c = [...g.p[g.tp].hand, ...allField(g), ...g.p[g.tp].gy, ...g.p[g.tp].ban].find(x => x.u === +u); yield* activate(g, g.tp, c, effsOf(c)[+ei], +ei); yield* respondLoop(g, 1 - g.tp); yield* resolveChain(g); yield* processTriggers(g); continue; }
    const [, au, tu] = k.split(':'); const a = fieldMons(g).find(x => x.u === +au); const t = tu === 'd' ? null : fieldMons(g).find(x => x.u === +tu);
    yield* attack(g, a, t);
  }
  g.bpEnd = false; g.keepAtk = null; beginOp(g); emit(g, { type: 'phase', ph: 'bpEnd', tp: g.tp }); yield* processTriggers(g);
}
/* A special Battle Phase run from inside a card (Last Turn ruling 5: "treated like a standard Battle Phase in every other way, with a Start
 Step, Battle Step, Damage Step, and End Step"; only a attacks, t its target; o.noDamage: battle damage is 0, this battle only, ruling 7). It
 is extra to the turn's own Battle Phase (ruling 4): the phase it ran in comes back after it, and the monster can attack again later. */
function* specialBattle(g, a, t, o = {}) {
  const prevPh = g.phase, prevEnd = g.bpEnd, nb = [g.p[0].noBattleDamage, g.p[1].noBattleDamage];
  g.phase = 'battle'; g.bpEnd = false; if (o.noDamage) g.p[0].noBattleDamage = g.p[1].noBattleDamage = g.turnNo;
  log(g, 'A special Battle Phase begins.');
  try {
    beginOp(g); emit(g, { type: 'phase', ph: 'battle', tp: g.tp, special: true }); yield* processTriggers(g);
    yield* openWindow(g, 1 - g.tp, { text: 'Start of the special Battle Phase. Activate a card or effect?' });
    if (!g.bpEnd && onField(a) && a.zone === 'm' && a.ctrl === g.tp && a.pos === 'atk' && onField(t) && t.zone === 'm' && t.ctrl !== g.tp) { const n = a.attacks; yield* attack(g, a, t); if (onField(a)) a.attacks = n; }
    g.bpEnd = false; beginOp(g); emit(g, { type: 'phase', ph: 'bpEnd', tp: g.tp, special: true }); yield* processTriggers(g);
  } finally { g.phase = prevPh; g.bpEnd = prevEnd; if (o.noDamage) { g.p[0].noBattleDamage = nb[0]; g.p[1].noBattleDamage = nb[1]; } }
  log(g, 'The special Battle Phase ends.');
}
function* attack(g, a, t) {
  const tp = g.tp, op = 1 - tp;
  for (let replay = 0; replay < 4; replay++) {
    if (!replay) { const ac = selfFn(g, a, 'attackCost'); if (ac) pay(g, tp, ac(g, a)); const af = selfFn(g, a, 'attackCostFn'); if (af) yield* af(g, a, tp); }   // attackCostFn: a cost that does more than pay (Jirai Gumo's coin)
    const ch = targetChooser(g, a);
    if (ch) { const tg = attackTargets(g, a); if (tg.length > 1) {
      const opts = tg.map(x => x === 'd' ? { key: 'd', label: 'Attack directly' } : { key: 'u' + x, label: 'Attack ' + shown(g, fieldMons(g).find(m => m.u === x)) });
      const k = (yield* ask(g, ch.p, 'choose', `${ch.src ? D(ch.src).n : 'Ring of Magnetism'}: choose the target of ${name(a)}'s attack`, opts))[0];
      t = k === 'd' ? null : fieldMons(g).find(m => 'u' + m.u === k); }
    else if (tg.length) t = tg[0] === 'd' ? null : fieldMons(g).find(m => m.u === tg[0]); }
    a.attacks++; a.declared = true; g.attackStopped = false;
    log(g, `${name(a)} attacks ${t ? (t.pos === 'set' ? 'a face-down monster' : name(t)) : 'directly'}.`);
    // which monsters are there, not how many (combination sweep: Compulsory + Call of the Haunted swapped one for another, no replay)
    const monKey = () => monsOf(g, op).map(m => m.u + ':' + m.moved).sort().join();
    const before = monKey(), banned0 = attackBanned(g, a); beginOp(g);
    (g.atkTurn || (g.atkTurn = {}))[tp] = g.turnNo;   // the player declared an attack this turn (Blaze Accelerator's lock; g.events is trimmed)
    const ev = emit(g, { type: 'attack', a, t, p: tp, direct: !t });
    g.aw = { a, t, group: ev.group, ctrl: tp, open: true, tpOpen: true };   // the attack declaration's own moment, per side (see attackMoment)
    yield* processTriggers(g);
    if (g.aw) yield* openWindow(g, op, { text: `${name(a)} is attacking. Respond?` });
    // "make this card the attack target instead" (redirectAttack: Crystal Beast Amber Mammoth; 2026-11-28 audit, E4b): no replay
    const nt = g.aw && g.aw.newT; g.aw = null;
    let redirected = false;
    if (nt === 'd' && onField(a)) { t = null; redirected = true; log(g, `${name(a)}'s attack became a direct attack.`); }   // Astral Barrier, Toon Defense
    else if (nt && onField(nt) && nt.ctrl === op && nt.zone === 'm' && onField(a) && t !== nt) { t = nt; redirected = true; log(g, `${name(a)} now attacks ${name(nt)}.`); }
    if (g.attackNegated) { g.attackNegated = false; g.attackStopped = false; a.negAtk = (a.negAtk || 0) + 1; log(g, 'The attack was negated.'); return; }
    if (g.attackStopped) { g.attackStopped = false; log(g, 'The attack stopped.'); return; }   // "can't attack" applied mid-attack: stopped, not negated (Gravity Bind)
    if ((g.bpEnd && g.keepAtk !== a) || !onField(a) || a.ctrl !== tp || a.pos !== 'atk') return;
    // a "can't attack" that started applying after the declaration stops it (A Legendary Ocean destroyed under Gravity Bind)
    if (!banned0 && attackBanned(g, a)) { log(g, 'The attack stopped.'); return; }
    const now = monKey();
    // "a conditional extra attack ... is negated" once its condition is gone (Nisashi ruling 1)
    if (a.attacks > maxAttacksOf(g, a)) { a.negAtk = (a.negAtk || 0) + 1; log(g, `${name(a)} can't make this attack anymore: it is negated.`); return; }
    // a replay when the monsters changed, the target is gone, or a direct attack is no longer allowed (Yariza ruling 3); a changed attack
    // target (Decoy Dragon ruling 2, Astral Barrier) causes none
    if ((!redirected && now !== before) || (t && (!onField(t) || t.ctrl !== op)) || (!t && !redirected && !directStill(g, a))) { // replay
      const tg = attackTargets(g, a); if (g.roar === tp) return;
      if (targetChooser(g, a)) {   // the attacker only decides whether to attack again
        const k = (yield* ask(g, tp, 'choose', 'The opponent’s monsters changed: attack again? (replay)', [...(tg.length ? [{ key: 'go', label: 'Attack again' }] : []), { key: 'stop', label: "Don't attack" }]))[0];
        if (k === 'stop') return; a.attacks--; continue; }
      const opts = tg.map(x => x === 'd' ? { key: 'd', label: 'Attack directly' } : { key: 'u' + x, label: 'Attack ' + shown(g, fieldMons(g).find(m => m.u === x)) });
      opts.push({ key: 'stop', label: "Don't attack" });
      const k = (yield* ask(g, tp, 'choose', 'The opponent’s monsters changed: choose a new target (replay)', opts))[0];
      if (k === 'stop') return;
      t = k === 'd' ? null : fieldMons(g).find(m => 'u' + m.u === k); a.attacks--; continue;
    }
    break;
  }
  yield* damageStep(g, a, t);
}
// does this attacker inflict piercing damage, and does player p take no battle damage from a battle of c1 and c2? (damageStep, Defense Draw)
const piercesNow = (g, c) => (!negd(g, c) && ['Blackwing - Bora the Spear', 'Blackwing Armed Wing', 'Flamvell Uruquizas', 'Evil HERO Malicious Edge'].includes(effName(c))) || has(g, c, 'piercing');
const noBattleDmg = (g, p, c1, c2) => [c1, c2].some(c => c && c.ctrl === p && faceUp(c) && ((effName(c) === 'Blackwing Armor Master' && !negd(g, c)) || has(g, c, 'noBattleDamage'))) || g.p[p].noBattleDamage === g.turnNo;
function* damageStep(g, a, t) {
  const tp = g.tp, op = 1 - tp;
  g.inDS = true; g.dsCalcDone = false; g.calcNow = false; g.dsReap = null; g.battle = { a, t }; beginOp(g);
  emit(g, { type: 'dsStart', a, t }); yield* processTriggers(g);
  yield* openWindow(g, op, { text: 'Damage Step. Activate a card or effect?' });
  const alive = () => onField(a) && a.ctrl === tp && (!t || (onField(t) && t.ctrl === op));
  if (!alive()) { g.inDS = false; g.battle = null; if (g.dsReap) { const r = g.dsReap; g.dsReap = null; reapSpirit(g, r); } return; }
  let flipped = false;
  if (t && t.pos === 'set') { t.pos = 'def'; t.upClk = tick(g); flipped = true; g.battle.flipped = t; g.seq++; log(g, `The face-down monster was ${name(t)}.`); }
  // right after the flip, before damage calculation (2026-11-28 audit, E4b; EDOPro EVENT_BATTLE_CONFIRM): Drillroid and Ehren, Lightsworn
  // Monk trigger here, on the monster already face-up (Drillroid ruling 2, Ehren rulings 3 and 4)
  if (t) { beginOp(g); emit(g, { type: 'battleConfirm', a, t, flipped }); yield* processTriggers(g); }
  // the values damage calculation would use now: an effect activated "during damage calculation" (eff.dcalc: Kuriboh) starts it, so a monster
  // that leaves in this window afterwards still has its damage calculated (Doomcaliber Knight ruling 5: "Damage has already been
  // calculated"; pass2 edison-12)
  g.battle.preCalc = true; g.battle.pre = { A: stat(g, a, 'atk'), TA: t ? stat(g, t, 'atk') : 0, TD: t ? stat(g, t, 'def') : 0, tpos: t ? t.pos : null };
  yield* openWindow(g, op, { text: 'Before damage calculation. Activate a card or effect?' });
  const calcGone = !alive() && g.battle && g.battle.calcStarted && (onField(a) || (t && onField(t)));   // calculated anyway (above)
  if (!alive() && !calcGone) {
    // a monster flipped by the attack that left before damage calculation still activates its Flip effect (Drillroid ruling 2, Ehren
    // ruling 4: "after it is returned to its owner's Deck"; Nightmare Penguin too)
    if (flipped && !onField(t) && ['gy', 'ban', 'deck', 'hand', 'extra'].includes(t.zone)) { beginOp(g); const ev = emit(g, { type: 'flip', c: t, p: op, battle: true }); effsOf(t).forEach((eff, ei) => { if (eff.type === 'trig' && (eff.loc || 'm') === 'm' && eff.on(g, ev, t)) g.pend.push({ c: t, eff, ei, ev, p: op, held: true }); }); yield* processTriggers(g); }
    g.inDS = false; g.battle = null; if (g.dsReap) { const r = g.dsReap; g.dsReap = null; reapSpirit(g, r); } return;
  }
  beginOp(g);
  // damage calculation itself (2026-11-28 audit, E4b): "during damage calculation only" effects apply only now (dcalc(), mods with calc: true)
  g.calcNow = true; g.calcT = tick(g);
  // damage calculation starts: continuous checks on the values it uses (Heart of Clear Water with Injection Fairy Lily's +3000)
  g.seq++; emit(g, { type: 'calcStart', a, t });
  const pre = g.battle.pre, tPos = t && !onField(t) ? pre.tpos : t && t.pos;
  const A = (onField(a) ? stat(g, a, 'atk') : pre.A) + (onField(a) && t && t.pos !== 'atk' && effName(a) === 'Blackwing Armed Wing' && !negd(g, a) ? 500 : 0);
  const pierce = c => piercesNow(g, c), noDmg = (p, c1, c2) => noBattleDmg(g, p, c1, c2);
  let killA = false, killT = false, dmgTo = null, dmg = 0, pierceBy = null;
  const tDef = t && tPos !== 'atk';
  if (!t) { dmgTo = op; dmg = A; }
  else if (tPos === 'atk') { const T = onField(t) ? stat(g, t, 'atk') : pre.TA; if (A > T) { killT = true; dmgTo = op; dmg = A - T; } else if (A < T) { killA = true; dmgTo = tp; dmg = T - A; } else if (A > 0) { killA = killT = true; } }   // equal ATK: both destroyed, but two 0 ATK monsters both survive (2026-11-26)
  // piercing damage goes to the attacker's opponent, or where the piercing grant says (cont.pierceTo: Big Bang Shot equipped to the
  // opponent's monster hits the opponent of its own controller, ruling 8; the damage still comes from the monster, ruling 9; fixer M)
  else { const Dv = onField(t) ? stat(g, t, 'def') : pre.TD; if (A > Dv) { killT = true; if (onField(a) && pierce(a)) { dmgTo = op; for (const [s2, ct] of statics(g)) if (ct.pierceTo && ct.grant && ct.grant(g, s2, a, 'piercing')) { dmgTo = ct.pierceTo(g, s2, a); break; } pierceBy = a; dmg = A - Dv; } } else if (A < Dv) { dmgTo = tp; dmg = Dv - A; } }
  // self.battleAsEffect (Gravekeeper's Vassal): its battle damage to the opponent is effect damage, so Waboku, Kuriboh and "takes no battle
  // damage" don't stop it (rulings; pool wave 1, P2b, edison-h11)
  const dealer = dmgTo != null ? pierceBy || (dmgTo === op ? a : t) : null, asEff = !!dealer && dmg > 0 && onField(dealer) && dealer.ctrl !== dmgTo && has(g, dealer, 'battleAsEffect');
  if (dmgTo != null && !asEff && noDmg(dmgTo, a, t)) dmg = 0;
  if (dmg > 0) damage(g, dmgTo, dmg, asEff ? { src: dealer, srcP: dealer.ctrl } : { battle: true, src: dealer, srcP: 1 - dmgTo, direct: !t });
  g.dsCalcDone = true; if (g.dsReap) { const r = g.dsReap; g.dsReap = null; reapSpirit(g, r); }   // Spirit Reaper targeted earlier in the Damage Step
  const victims = [];
  if (killT && t && onField(t) && !cantBattleDestroy(g, t)) victims.push([t, a]);
  if (killA && onField(a) && !cantBattleDestroy(g, a)) victims.push([a, t]);
  for (const [v] of victims) v.flags.battleDoomed = true;
  const nkPlan = yield* negKillSweep(g, victims);
  g.calcNow = false; for (const x of [a, t]) if (x && x.mods.some(m => m.calc)) { x.mods = x.mods.filter(m => !m.calc); g.seq++; }   // "during that damage calculation only" gains end
  emit(g, { type: 'afterCalc', a, t, tWasDef: tDef, flipped });
  // the battle's own triggers (damage, after damage calculation) activate and resolve before the flipped monster's Flip effect, which
  // starts a new chain (2026-11-27 audit: Red Dragon Archfiend site ruling 1 and archive; Airknight Parshath draws before the Flip effect)
  // (the Flip effect is collected now, while the monster is on the field, and held back: it still activates if the first chain destroyed it)
  if (flipped && onField(t)) emit(g, { type: 'flip', c: t, p: op, battle: true });
  if (flipped) { const held = g.pend.filter(x => x.ev.type === 'flip' && x.ev.battle); if (held.length) { g.pend = g.pend.filter(x => !held.includes(x)); yield* processTriggers(g); for (const x of held) x.held = true; g.pend.push(...held); } }
  yield* processTriggers(g);
  beginOp(g);
  const grp = g.group;
  // "A monster destroyed by this monster as a result of battle is removed from play instead of going to the Graveyard" (Goat Dark Magician
  // of Chaos, self.battleBanish): read for every victim before any leaves, so two that destroy each other are both banished (archive)
  const banV = victims.filter(([v, k]) => k && k.ctrl !== v.ctrl && onField(k) && faceUp(k) && has(g, k, 'battleBanish')).map(([v]) => v);
  // optional "instead" replacements are asked now, before any victim leaves (askReplace)
  const prevPlan = g.replPlan, vs = victims.filter(([v]) => onField(v) && v.flags.battleDoomed && !banV.includes(v)).map(([v]) => v);
  // monsters negKillSweep already asked about keep their answers
  const toAsk = vs.filter(v => !v.flags.negKilled);
  g.replPlan = toAsk.length ? yield* askReplace(g, toAsk, { battle: true, killerOf: v => (victims.find(([x]) => x === v) || [])[1] }) : null;
  if (nkPlan) g.replPlan = { ...nkPlan, ...(g.replPlan || {}) };   // each victim's killer (Storm Caller's replacement reads it)
  // the killer's ATK at the battle, for effects that read it after it left (Zoma the Spirit; 2026-11-28 audit, edison-21)
  const kAtk = new Map(victims.map(([v, k]) => [v, k && onField(k) ? stat(g, k, 'atk') : null]));
  const leaving = new Set(victims.map(([v]) => v).filter(v => onField(v) && v.flags.battleDoomed));
  for (const [v, k] of victims) if (onField(v) && v.flags.battleDoomed) { v.flags.battleDoomed = false; if (replaced(g, v, { battle: true, killer: k, batch: vs })) { unNegKill(g, v); continue; } move(g, v, 'gy', { leaving, reason: 'battle', destroyed: true, battle: true, killer: k, killerAtk: kAtk.get(v), ...(banV.includes(v) ? { battleBanish: true } : null), group: grp, noLater: true }); log(g, `${D(v).n} was destroyed by battle${v.zone === 'ban' ? ' and banished' : ''}.`); }
  g.replPlan = prevPlan; flushLater(g, grp);
  emit(g, { type: 'dsEnd', a, t, attackedMonster: !!t });
  yield* processTriggers(g);
  g.inDS = false; g.battle = null; if (g.dsReap) { const r = g.dsReap; g.dsReap = null; reapSpirit(g, r); }
}

/* ---------- card scripts ---------- */
const swapRet = x => !isExtraD(D(x)) && D(x).k !== 'token' && !banishesOnLeave(x.g, x);   // a monster that can go back to the hand as a cost
const opp = p => 1 - p;
const evSummoned = (ev, c, hows) => ev.type === 'summon' && ev.cs.includes(c) && (!hows || hows.includes(ev.how));
const fromFieldToGY = (ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.to === 'gy';
/* c destroyed ev.c by battle. Texts that say "destroys ... by battle and sends it to the Graveyard" need it to land in the GY; plain "destroys ... by battle" texts count a Token or a monster banished instead (2026-11-28 audit,
 findings edison-17 and goat-10: Spyder Spider, Horus LV6, Mystic Swordsman LV2, Nitro Warrior, Brain Golem...; EDOPro EVENT_BATTLE_DESTROYING). */
const BK_GY_RE = /\bdestroys? [^.]{0,80}?(?:(?:by battle|as a result of battle),? )?and sends? (?:it|that monster|the monster|them) to (?:the|its owner's|their owner's|your opponent's) (?:GY|Graveyard)/i;
const bkGY = new Map();
const battleKill = (ev, c, src) => { if (!(ev.type === 'move' && ev.battle && ev.killer === c && ev.destroyed !== false)) return false;
  const d = D(src || c);   /* src: the card whose text asks (an Equip Card watching its monster: Junk Barrage) */ let need = bkGY.get(d.n + FMT); if (need === undefined) { need = BK_GY_RE.test(d.ps || d.tx || ''); bkGY.set(d.n + FMT, need); }
  return need ? ev.to === 'gy' && ev.c.zone === 'gy' : ['gy', 'ban', 'gone', 'hand', 'deck', 'extra'].includes(ev.to); };
/* "Can attack all your opponent's monsters once each" (Asura Priest, Berserk Dragon, Gemini Asura copies): each monster once, a direct
 attack only before it attacked a monster, and none after a direct attack (2026-11-27 audit, Asura ruling 2: a monster that appears
 after its direct attack, from Scapegoat or Call of the Haunted, can't be attacked). For self.maxAttacks / self.attackOk. */
const attacksThisTurn = (g, c) => g.events.filter(e => e.type === 'attack' && e.a === c && e.turn === g.turnNo);
const attackEach = {
  maxAttacks: (g, c) => { const es = attacksThisTurn(g, c); if (es.some(e => e.direct)) return c.attacks; const hit = new Set(es.filter(e => e.t).map(e => e.t.u));
    const rest = monsOf(g, opp(c.ctrl)).filter(m => !hit.has(m.u)).length; return c.attacks + (rest || (c.attacks ? 0 : 1)); },
  attackOk: (g, c, t) => !attacksThisTurn(g, c).some(e => e.t && e.t.u === t.u),
};
// can L (a link, or {c, p} before one exists) target x? ("cannot be targeted", narrowed by the card's own targetFilter)
/* Does this effect (or 'proc', the card's own Special Summon procedure) banish cards from a GY, as a cost or as its effect? Read from the
 card's text, for the effect whose script moves a card to the banished pile (2026-11-27 audit: Kycoo the Ghost Destroyer listed card names,
 so it blocked D.D. Survivor and Burial from a Different Dimension and missed Gigantes, Dark Necrofear, Inferno, Silpheed and Soul of
 Purity and Light; archive: "cannot activate cards/effects that remove cards in the GY from play, whether as cost or as part of their
 effect" and "cannot Summon monsters like Chaos Sorcerer"). */
const GYBAN_RE = /(?:banish|remov\w* from play)[^.;]*?\b(?:from|in) (?:your|their|your opponent's|the opponent's|his|its owner's|either player's|either|each player's|any|both players') (?:own )?(?:GY|Graveyard)|(?:from|in) (?:your|their|your opponent's|either player's|either|any) (?:GY|Graveyard)s?\b[^.]*?;\s*(?:banish|remove)|(?:GY|Graveyard)s?\b[^.]*?\b(?:also banish the second target|and remove them from play)/i;   // the last two: Book of Life, Goat Dark Blade (goat-05)
const PROC_SENT = /[^.]*\bSpecial Summon(?:ed)?\b[^.]*\bby (?:banishing|remov\w*)[^.]*\.?/gi;
const gybanMemo = new Map();
function banishesFromGY(c, eff) {
  if (eff && eff.kycooOk) return false;   // its rulings let it be activated under Kycoo; the GY banish then doesn't happen (Karma Cut)
  if (eff && eff.gyOpt) return false;   // it can use the field instead (Miracle Fusion under Kycoo: site ruling 1); the script asks forbid({type:'banish', from:'gy'})
  const d = D(c), k = d.n + '|' + (eff === 'proc' ? 'proc' : effsOf(c).indexOf(eff)) + '|' + FMT; if (gybanMemo.has(k)) return gybanMemo.get(k);
  // the summon condition ("Must first be Special Summoned ... by banishing ... from your GY") belongs to 'proc', the rest to the effects
  const t = String(d.ps || d.tx || '').replace(/\n/g, ' '), procS = (t.match(PROC_SENT) || []).join(' ');
  let v = GYBAN_RE.test(eff === 'proc' ? procS : t.replace(PROC_SENT, ' '));
  if (v) { const o = eff === 'proc' ? (SC(c) || {}).proc : eff; const src = o ? Object.values(o).filter(f => typeof f === 'function').map(String).join('\n') : ''; v = /['"]ban['"]/.test(src); }
  gybanMemo.set(k, v); return v;
}
/* Can this card be targeted (2026-11-28 audit)? A face-up card on the field with "can't be targeted" (its own or granted), and a card in
 the GY or banished that a static grants it to (Aurkus, Lightsworn Druid: "Neither player can target Lightsworn monsters", site ruling 1:
 on the field, in the GY and banished too). */
// cont.noTarget(g, src, x, L): a static that stops some players' effects targeting x (King Dragun: only the opponent's; 2026-11-28 audit,
// goat-05 PARTIAL); with no link known it counts as stopping
const canTarget = (g, x, L) => !(x && (onField(x) ? faceUp(x) : ['gy', 'ban'].includes(x.zone)) && has(g, x, 'cantBeTargeted') && (!L || !L.c || !(SC(x) && SC(x).self && SC(x).self.targetFilter) || SC(x).self.targetFilter(g, x, L)))
  && !(x && statics(g).some(([s, ct]) => ct.noTarget && ct.noTarget(g, s, x, L)));
function* tgt(g, p, L, text, cands, min = 1, max = 1, hint) { cands = cands.filter(x => canTarget(g, x, L)); const t = yield* pick(g, p, text, cands, min, max, hint); L.t = t; return t; }
const live = (L) => L.t.filter(x => onField(x));
const oppFaceUp = (g, p) => monsOf(g, opp(p)).filter(faceUp);
const stOnField = g => [...stOf(g, 0), ...stOf(g, 1), ...fieldMons(g).filter(isTrapMon)];   // Trap Monsters are Trap Cards too
const lastSummonOk = (g, f) => g.sw && f(g.sw);
const spellTrapAct = L => L && L.cardAct && isST(L.c);
/* Spell/Trap Card activations by p this turn since clock `since` (a card's face-up time: upT), a negated activation not counted (Great
 Shogun Shien rulings 3 and 4; pool wave 1, P2b, edison-h11) */
const cardActsSince = (g, p, since = 0) => (g.cardActs || []).filter(e => e.p === p && e.turn === g.turnNo && !e.L.actNegated && e.clk > since).length;
/* "A Spell/Trap Card activation" (pool wave 1, P1a, edison-h01 R1): the card itself is activated, played from the hand or flipped from its
 Set position, whatever its script type: eff.type 'act', or a Set Spell/Trap's trigger-modeled activation (the trapTrig helpers in about 24
 card files script Normal Traps that answer an event as 'trig'; eff.cardAct marks any other). Never a face-up card's or a GY/hand effect.
 Every "can't activate Spell/Trap Cards" lock reads it: forbid's {type:'activate'} carries it as a.cardAct, a chain link as L.cardAct. */
function isCardAct(c, eff) {
  if (!c || !eff || !isST(c)) return false; if (eff.type === 'act' || eff.cardAct) return true;
  return eff.type !== 'ign' && (['st', 'fz'].includes(c.zone) && c.pos === 'set' && !['gy', 'hand'].includes(eff.loc) || c.zone === 'hand' && eff.loc === 'any' && isTrap(c) && !!c.g && handTrapOk(c.g, c.owner));
}

const SCRIPTS = {
  /* ----- Blackwing ----- */
  'Blackwing - Blizzard the Far North': { effs: [{ type: 'trig', when: true, tags: { ss: 1 },
    on: (g, ev, c) => evSummoned(ev, c, ['normal', 'tribute']),
    cond: (g, c, p) => g.p[p].gy.some(x => isBW(x) && isMon(x) && lv(x) <= 4 && canSS(g, p, x)),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon a Level 4 or lower Blackwing from your GY', g.p[p].gy.filter(x => isBW(x) && isMon(x) && lv(x) <= 4 && canSS(g, p, x)), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t, 'def'); } }] },
  'Blackwing - Bora the Spear': { proc: { cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && isBW(x) && name(x) !== 'Blackwing - Bora the Spear'), label: 'Special Summon (you control a Blackwing)' } },
  'Blackwing - Gale the Whirlwind': { proc: { cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && isBW(x) && name(x) !== 'Blackwing - Gale the Whirlwind'), label: 'Special Summon (you control a Blackwing)' },
    effs: [{ type: 'ign', opt: true, label: 'Halve ATK/DEF',
      cond: (g, c, p) => oppFaceUp(g, p).length > 0,
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Halve the ATK and DEF of', oppFaceUp(g, p), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (t && faceUp(t)) { const A = stat(g, t, 'atk'), Dv = stat(g, t, 'def'); addMod(g, t, { set: Math.floor(A / 2), which: 'atk' }); addMod(g, t, { set: Math.floor(Dv / 2), which: 'def' }); log(g, `${name(t)}'s ATK and DEF were halved.`); } } }] },
  'Blackwing - Kalut the Moon Shadow': { effs: [{ type: 'quick', loc: 'hand', ds: true, label: '+1400 ATK',
    cond: (g, c, p) => g.inDS && g.battle && [g.battle.a, g.battle.t].some(x => x && x.ctrl === p && faceUp(x) && isBW(x)),
    cost: function* (g, c, p, L) { L.data.m = [g.battle.a, g.battle.t].find(x => x && x.ctrl === p && isBW(x)); move(g, c, 'gy', { reason: 'cost' }); },
    res: function* (g, c, p, L) { const m = L.data.m; if (m && onField(m) && faceUp(m)) { addMod(g, m, { atk: 1400, end: true }); log(g, `${name(m)} gained 1400 ATK.`); } } }] },
  'Blackwing - Shura the Blue Flame': { effs: [{ type: 'trig', tags: { ss: 1 },
    on: (g, ev, c) => battleKill(ev, c), cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].deck.filter(x => ssable(g, p, x)).some(x => isBW(x) && isMon(x) && baseAtk(x) <= 1500),
    res: function* (g, c, p, L) { const cands = g.p[p].deck.filter(x => isBW(x) && isMon(x) && baseAtk(x) <= 1500); const [x] = yield* pick(g, p, 'Special Summon a Blackwing with 1500 or less ATK from your Deck', cands, 1, 1, 'good'); if (x) ss(g, p, x, 'atk', { negate: true }); shuffleDeck(g, p); } }] },
  'Blackwing - Sirocco the Dawn': { effs: [{ type: 'ign', opt: true, label: 'Pump a Blackwing',
    cond: (g, c, p) => g.phase === 'main1' && monsOf(g, p).some(x => faceUp(x) && isBW(x)),   // itself alone is fine (ruling 3)
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Which Blackwing gains the ATK?', monsOf(g, p).filter(x => faceUp(x) && isBW(x)), 1, 1, 'good'); },
    after: (g, c, p, L) => { const u = L.t[0] && L.t[0].u; addRule(g, (g2, a) => a.type === 'attack' && a.c && a.c.ctrl === p && a.c.u !== u, { end: g.turnNo }); },   // only the target can attack; gone if the activation is negated (ruling 8)
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t)) return; const add = fieldMons(g).filter(x => x !== t && faceUp(x) && isBW(x)).reduce((s, x) => s + stat(g, x, 'atk'), 0); addMod(g, t, { atk: add, end: true }); log(g, `${name(t)} gained ${add} ATK.`); } }] },
  'Blackwing - Vayu the Emblem of Honor': { effs: [{ type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Summon a Blackwing Synchro',
    cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].gy.filter(x => ssable(g, p, x)).some(x => x !== c && isBW(x) && isMon(x) && !isTunerNow(g, x) && g.p[p].extra.some(e => D(e).k === 'synchro' && isBW(e) && num(D(e).lv) === lv(x) + lv(c))),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Banish which non-Tuner Blackwing with Vayu?', g.p[p].gy.filter(x => x !== c && isBW(x) && isMon(x) && !isTunerNow(g, x) && g.p[p].extra.some(e => D(e).k === 'synchro' && isBW(e) && num(D(e).lv) === lv(x) + lv(c))), 1, 1, 'cost'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (!t || t.zone !== 'gy' || c.zone !== 'gy') return; const L2 = lv(t) + lv(c); move(g, c, 'ban', { reason: 'effect' }); move(g, t, 'ban', { reason: 'effect' }); const cands = g.p[p].extra.filter(e => D(e).k === 'synchro' && isBW(e) && num(D(e).lv) === L2); const [x] = yield* pick(g, p, 'Special Summon which Blackwing Synchro?', cands, 1, 1, 'good'); if (x) ss(g, p, x, 'atk', { negate: true }); } }] },
  'Dark Armed Dragon': { proc: { cond: (g, c, p) => g.p[p].gy.filter(x => isMon(x) && isAttr(x, 'DARK')).length === 3, label: 'Special Summon (exactly 3 DARKs in your GY)' },
    effs: [{ type: 'ign', tags: { destroy: 1 }, label: 'Banish a DARK: destroy a card',
      cond: (g, c, p) => g.p[p].gy.some(x => isMon(x) && isAttr(x, 'DARK')) && allField(g).some(x => x !== c),
      cost: function* (g, c, p, L) { const [x] = yield* pick(g, p, 'Banish a DARK from your GY', g.p[p].gy.filter(x => isMon(x) && isAttr(x, 'DARK')), 1, 1, 'cost'); move(g, x, 'ban', { reason: 'cost' }); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which card?', allField(g).filter(x => x !== c), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Allure of Darkness': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 2,
    res: function* (g, c, p, L) { draw(g, p, 2); const darks = g.p[p].hand.filter(x => isMon(x) && isAttr(x, 'DARK')); if (darks.length) { const [x] = yield* pick(g, p, 'Banish a DARK from your hand', darks, 1, 1, 'cost'); if (move(g, x, 'ban', { reason: 'effect' })) log(g, `${PN(g, p)} banished ${name(x)}.`); else log(g, `${PN(g, p)} revealed ${name(x)}.`); } else {   // Imperial Iron Wall chained: revealed, not banished (site ruling)
       const h = g.p[p].hand.slice(); for (const x of h) move(g, x, 'gy', { reason: 'effect' }); log(g, `${PN(g, p)} had no DARK and sent the whole hand to the GY.`); } } }] },
  'Black Whirlwind': { effs: [{ type: 'act', res: function* () {} },
    { type: 'trig', loc: 'st', when: true,
      on: (g, ev, c) => ev.type === 'summon' && ['normal', 'tribute'].includes(ev.how) && ev.p === c.ctrl && ev.cs.some(isBW),
      res: function* (g, c, p, L) { const m = L.ev.cs.find(isBW) || L.ev.cs[0]; if (!onField(m) || !faceUp(m)) return; const A = stat(g, m, 'atk'); yield* search(g, p, x => isBW(x) && isMon(x) && baseAtk(x) < A, `Add a Blackwing with less than ${A} ATK`); } }] },
  'Book of Moon': { effs: [{ type: 'act', cond: (g) => fieldMons(g).some(canFaceDown),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Turn which monster face-down?', fieldMons(g).filter(canFaceDown), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t && faceUp(t)) setFaceDown(g, t); } }] },
  'Brain Control': { effs: [{ type: 'act', cond: (g, c, p) => canPay(g, p, 800, c) && oppFaceUp(g, p).length && freeM(g, p) >= 0,
    cost: function* (g, c, p) { pay(g, p, 800); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Take control of which monster?', oppFaceUp(g, p), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t && faceUp(t) && t.ctrl !== p) takeControl(g, p, t, true); } }] },
  'Heavy Storm': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c) => stOnField(g).some(x => x !== c),
    res: function* (g, c, p) { destroy(g, stOnField(g).filter(x => x !== c), { by: p }); } }] },
  'Mystical Space Typhoon': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c) => stOnField(g).some(x => x !== c),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOnField(g).filter(x => x !== c), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Bottomless Trap Hole': { effs: [{ type: 'act', tags: { destroy: 1 },
    // Goat archive (Lava Golem): you can Summon Lava Golem to the opponent's field and then use your Bottomless Trap Hole on it; Edison's
    // Lava Golem site ruling says you can't (2026-11-28 audit, pass2 goat-04; RULINGS_DECIDED E4c)
    cond: (g, c, p) => bthSw(g, p).some(x => onField(x) && faceUp(x) && stat(g, x, 'atk') >= 1500),
    target: function* (g, c, p, L) { L.data.cs = bthSw(g, p).slice(); L.data.seq = g.seq; },
    destroys: (g, c, p, L) => bthCands(g, p, L),
    res: function* (g, c, p, L) { destroy(g, bthCands(g, p, L), { by: p, banish: true }); } }] },
  'Dimensional Prison': { effs: [{ type: 'act', cond: (g, c, p) => !!g.aw && g.aw.a.ctrl !== p && canTarget(g, g.aw.a, { c, p }),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Target the attacking monster', [g.aw.a], 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (attackingNow(g, t)) { move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${D(t).n} was banished.`); } } }] },
  'Icarus Attack': { effs: [{ type: 'act', tags: { destroy: 1 }, tribPool: true, cond: (g, c, p) => tribPool(g, p, { known: true }).some(x => race(x) === 'Winged Beast' && allField(g).filter(y => y !== c && y !== x).length >= 2),   // 2 targets left after the Tribute, face-down Winged Beasts count
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute a Winged Beast', tribPool(g, p, { known: true }).filter(x => race(x) === 'Winged Beast'), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which 2 cards?', allField(g).filter(x => x !== c), 2, 2, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  // the effect is chosen on activation; "draw 2" only while the opponent controls a face-up Spirit, and it still draws 2 if the Spirit leaves (site ruling)
  'Legacy of Yata-Garasu': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length >= 1,
    target: function* (g, c, p, L) { L.data.n = 1; if (oppFaceUp(g, p).some(x => /\bSpirit\b/.test(D(x).ab || '')) && g.p[p].deck.length >= 2 && (yield* choose(g, p, 'Legacy of Yata-Garasu: which effect?', ['Draw 1 card', 'Draw 2 cards (your opponent controls a Spirit)'])) === 1) L.data.n = 2; },
    res: function* (g, c, p, L) { draw(g, p, L.data.n || 1); } }] },
  'Mirror Force': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => g.aw && g.aw.a.ctrl !== p && someDestroyable(g, monsOf(g, g.aw.a.ctrl).filter(m => m.pos === 'atk')),
    res: function* (g, c, p) { destroy(g, monsOf(g, opp(p)).filter(x => x.pos === 'atk'), { by: p }); } }] },
  'Solemn Judgment': { effs: [{ type: 'act', negSummon: true,
    cond: (g, c, p, x) => (!x.top && g.attempt) || spellTrapAct(x.top),
    cost: function* (g, c, p, L) { pay(g, p, Math.floor(g.p[p].lp / 2)); },
    target: function* (g, c, p, L) { L.data.mode = g.chain.length ? 'link' : 'summon'; L.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L) { if (L.data.mode === 'summon') { if (g.attempt) { g.attempt.negated = true; log(g, 'The summon was negated.'); } } else { L.data.L.negBy = p; negate(g, L.data.L, true); } } }] },
  // Trap Dustshoot shows the whole hand, monsters or not (forum ruling 2)
  'Trap Dustshoot': { effs: [{ type: 'act', cond: (g, c, p) => g.p[opp(p)].hand.length >= 4,
    res: function* (g, c, p) { const h = yield* lookAtHand(g, p, opp(p)); const mons = h.filter(isMon); if (!mons.length) return; const [x] = yield* pick(g, p, 'Shuffle which monster into the Deck?', mons, 1, 1, 'bad'); move(g, x, 'deck', { reason: 'effect' }); log(g, `${name(x)} was shuffled into the Deck.`); } }] },
  'Ally of Justice Catastor': { effs: [{ type: 'trig', mand: true, tags: { destroy: 1 },
    on: (g, ev, c) => ev.type === 'dsStart' && (ev.a === c || ev.t === c) && (() => { const o = ev.a === c ? ev.t : ev.a; return o && faceUp(o) && faceUp(c) && notAttr(o, 'DARK'); })(),   // face-down at the start of the Damage Step: no effect (site rulings 1-2, archive)
    res: function* (g, c, p, L) { const o = L.ev.a === c ? L.ev.t : L.ev.a; if (o && onField(o)) destroy(g, [o], { by: p }); } }] },
  'Black Rose Dragon': { effs: [
    { type: 'trig', when: true, tags: { destroy: 1 }, label: 'Destroy all cards on the field', on: (g, ev, c) => evSummoned(ev, c, ['synchro']),
      res: function* (g, c, p) { destroy(g, allField(g), { by: p }); } },
    { type: 'ign', opt: true, label: 'Make a Defense monster 0 ATK',
      cond: (g, c, p) => g.p[p].gy.some(x => isMon(x) && race(x) === 'Plant') && monsOf(g, opp(p)).some(x => x.pos !== 'atk'),
      cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Banish a Plant from your GY', g.p[p].gy.filter(x => isMon(x) && race(x) === 'Plant'), 1, 1, 'cost'); move(g, x, 'ban', { reason: 'cost' }); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Change which Defense Position monster?', monsOf(g, opp(p)).filter(x => x.pos !== 'atk'), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (t && t.pos !== 'atk') { if (t.pos === 'set') log(g, `It was ${name(t)}.`); t.pos = 'atk'; addMod(g, t, { set: 0, which: 'atk', end: true }); log(g, `${name(t)} is in Attack Position with 0 ATK.`); } } }] },
  // ruling 2: under Skill Drain it can still be activated (resolves negated, and the Battle Phase is still locked); the lock goes through
  // lockBP, so a negated activation (Divine Wrath) lifts it (pass2 edison-03)
  'Blackwing - Silverwind the Ascendant': { effs: [{ type: 'trig', when: true, negAct: true, tags: { destroy: 1 }, label: 'Destroy up to 2 monsters',
    on: (g, ev, c) => evSummoned(ev, c, ['synchro']),
    cond: (g, c, p) => fieldMons(g).some(x => x !== c && faceUp(x) && stat(g, x, 'def') < stat(g, c, 'atk')),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy up to 2 face-up monsters', fieldMons(g).filter(x => x !== c && faceUp(x) && stat(g, x, 'def') < stat(g, c, 'atk')), 1, 2, 'bad'); lockBP(g, p, L); },
    res: function* (g, c, p, L) { destroy(g, live(L).filter(x => faceUp(x) && onField(c) && faceUp(c) && stat(g, x, 'def') < stat(g, c, 'atk')), { by: p }); } }] },   // turned face-down: nothing (ruling 5)
  'Blackwing Armor Master': { effs: [
    { type: 'trig', when: true, on: (g, ev, c) => ev.type === 'dsEnd' && ev.a === c && ev.t && onField(ev.t), label: 'Place a Wedge Counter',
      res: function* (g, c, p, L) { const t = L.ev.t; if (t && onField(t)) { t.flags.wedge = 1; log(g, `${name(t)} got a Wedge Counter.`); } } },
    // ④ is an Ignition Effect; removing the counters is its cost (text, archive), so only the monsters that had them become 0
    { type: 'ign', label: 'Remove Wedge Counters', cond: (g, c, p) => monsOf(g, opp(p)).some(x => x.flags.wedge),
      cost: function* (g, c, p, L) { L.data.had = monsOf(g, opp(p)).filter(x => x.flags.wedge); for (const x of L.data.had) x.flags.wedge = 0; log(g, `${PN(g, p)} removed the Wedge Counters.`); },
      res: function* (g, c, p, L) { for (const x of L.data.had) if (onField(x) && faceUp(x)) { addMod(g, x, { set: 0, which: 'both', end: true }); log(g, `${name(x)}'s ATK and DEF became 0.`); } } }] },
  'Brionac, Dragon of the Ice Barrier': { effs: [{ type: 'ign', label: 'Discard to bounce cards',
    cond: (g, c, p) => g.p[p].hand.length > 0 && allField(g).length > 0,
    discardCost: true, cost: function* (g, c, p, L) { const n = yield* choose(g, p, 'Discard how many cards?', [...Array(Math.min(g.p[p].hand.length, allField(g).length)).keys()].map(i => String(i + 1))); const ds = yield* pick(g, p, `Discard ${n + 1} card${n ? 's' : ''}`, g.p[p].hand, n + 1, n + 1, 'cost'); for (const x of ds) move(g, x, 'gy', { reason: 'cost' }); L.data.n = n + 1; },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, `Return ${L.data.n} card(s) to the hand`, allField(g), L.data.n, L.data.n, 'bad'); },
    res: function* (g, c, p, L) { for (const t of live(L)) move(g, t, 'hand', { reason: 'effect', by: p }); log(g, `${L.t.map(D).map(d => d.n).join(', ')} returned to the hand.`); } }] },
  'Colossal Fighter': { effs: [{ type: 'trig', loc: 'gy', tags: { ss: 1 },
    on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.battle && ev.to === 'gy',
    cond: (g, c, p) => freeM(g, p) >= 0 && allCards(g, 'gy').filter(x => ssable(g, p, x)).some(x => isMon(x) && race(x) === 'Warrior'),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon which Warrior from either GY?', allCards(g, 'gy').filter(x => isMon(x) && race(x) === 'Warrior'), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t); } }] },
  'Dark End Dragon': { effs: [{ type: 'ign', opt: true, label: 'Send a monster to the GY', cond: (g, c, p) => monsOf(g, opp(p)).length > 0 && stat(g, c, 'atk') >= 500 && stat(g, c, 'def') >= 500,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Send which monster to the GY?', monsOf(g, opp(p)), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { if (!onField(c) || !faceUp(c) || stat(g, c, 'atk') < 500 || stat(g, c, 'def') < 500) return; addMod(g, c, { atk: -500, def: -500, own: true }); const t = live(L)[0]; if (t) { move(g, t, 'gy', { reason: 'effect', by: p }); log(g, `${D(t).n} was sent to the GY.`); } } }] },
  'Goyo Guardian': { effs: [{ type: 'trig', tags: { ss: 1 }, on: (g, ev, c) => battleKill(ev, c), cond: (g, c, p, x) => freeM(g, p) >= 0 && x.ev.c.zone === 'gy',
    res: function* (g, c, p, L) { const t = L.ev.c; if (t.zone === 'gy') ss(g, p, t, 'def'); } }] },
  'Magical Android': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && ev.tp === c.ctrl,
    res: function* (g, c, p) { gain(g, p, 600 * monsOf(g, p).filter(x => faceUp(x) && race(x) === 'Psychic').length); } }] },
  'Stardust Dragon': { effs: [
    // usable in the Damage Step (ruling 2); the End Phase summon needs the negation to have resolved (ruling 17: not after Divine Wrath)
    // and Stardust still in the GY it went to (rulings 10, 19)
    { type: 'quick', ds: true, label: 'Tribute to negate', speed: 2,
      cond: (g, c, p, x) => destroysSome(g, x.top),   // only what will certainly destroy a card (rulings 6, 9)
      cost: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; move(g, c, 'gy', { reason: 'cost' }); L.data.at = c.moved; },
      res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); if (c.zone === 'gy' && c.moved === L.data.at) { (g.stardust || (g.stardust = {}))[c.u] = { t: g.turnNo, at: c.moved }; if (g.phase === 'end') emit(g, { type: 'stardustEnd', c }); } } },   // used during the End Phase: it can return again in that End Phase (ruling 11)
    { type: 'trig', loc: 'gy', tags: { ss: 1 }, on: (g, ev, c) => ((ev.type === 'phase' && ev.ph === 'end') || (ev.type === 'stardustEnd' && ev.c === c)) && g.stardust && g.stardust[c.u] && g.stardust[c.u].t === g.turnNo && g.stardust[c.u].at === c.moved,
      cond: (g, c, p) => canSS(g, p, c, { src: c }), res: function* (g, c, p) { if (c.zone === 'gy') ss(g, p, c); } }] },   // canSS: not when it was never properly summoned (R-1006)
  'Thought Ruler Archfiend': { effs: [
    { type: 'trig', mand: true, on: (g, ev, c) => battleKill(ev, c), res: function* (g, c, p, L) { gain(g, p, baseAtk(L.ev.c)); } },
    { type: 'quick', ds: true, label: 'Pay 1000 to negate', cond: (g, c, p, x) => spellTrapAct(x.top) && x.top.t.length === 1 && isMon(x.top.t[0]) && race(x.top.t[0]) === 'Psychic' && canPay(g, p, 1000),
      cost: function* (g, c, p, L) { pay(g, p, 1000); L.data.L = g.chain[g.chain.length - 1]; }, res: function* (g, c, p, L) { L.data.L.negBy = p; negate(g, L.data.L, true); } }] },
  /* ----- Hybrid / Dark ----- */
  'Armageddon Knight': { effs: [{ type: 'trig', when: true, on: (g, ev, c) => evSummoned(ev, c), cond: (g, c, p) => g.p[p].deck.some(x => isMon(x) && isAttr(x, 'DARK')),
    res: function* (g, c, p) { yield* search(g, p, x => isMon(x) && isAttr(x, 'DARK'), 'Send a DARK monster from your Deck to the GY', 'gy'); } }] },
  'Plaguespreader Zombie': { effs: [{ type: 'ign', loc: 'gy', tags: { ss: 1 }, label: 'Special Summon from the GY', cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].hand.length > 0,
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Put a card from your hand on top of your Deck', g.p[p].hand, 1, 1, 'cost'); move(g, x, 'deckTop', { reason: 'cost' }); },
    res: function* (g, c, p) { if (c.zone === 'gy') ss(g, p, c, 'atk', { banishOnLeave: true }); } }] },
  'Caius the Shadow Monarch': { effs: [{ type: 'trig', mand: true, burn: (g, L) => (L.t || []).some(t => onField(t) && faceUp(t) && isAttr(t, 'DARK')), on: (g, ev, c) => evSummoned(ev, c, ['tribute']), cond: (g) => allField(g).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Banish which card?', allField(g), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t) return; const o = t.ctrl, cond = !!t.flags.banishOnLeave; move(g, t, 'ban', { reason: 'effect', by: p }); log(g, `${D(t).n} was banished.`);
      // a DARK Monster Card in the banished pile, a face-down one too; not a Token or one banished by its own condition (archive, Plaguespreader and Caius rulings)
      const dark = t.zone === 'ban' && isMon(t) && D(t).k !== 'token' && isAttr(t, 'DARK') && !cond; if (dark) damage(g, o === p ? opp(p) : o, 1000, { src: c, srcP: p }); } }] },
  'Card Trooper': { effs: [
    { type: 'ign', opt: true, label: 'Send 1-3 cards to the GY for ATK', cond: (g, c, p) => g.p[p].deck.length > 0,
      // sending the cards is the cost (site ruling, archive): they are sent even if the effect is negated, and are in the GY while the chain builds
      cost: function* (g, c, p, L) { const n = yield* choose(g, p, 'Send how many cards from the top of your Deck?', ['1', '2', '3'].slice(0, Math.min(3, g.p[p].deck.length))); L.data.n = mill(g, p, n + 1, { reason: 'cost' }).filter(x => x.zone === 'gy').length; },   // "for each card sent to the GY this way"
      res: function* (g, c, p, L) { if (onField(c) && faceUp(c)) addMod(g, c, { atk: 500 * L.data.n, end: true, own: true }); } },
    { type: 'trig', loc: 'gy', mand: true, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.destroyed && ev.wasField && ev.to === 'gy' && ev.prevCtrl === c.owner,
      res: function* (g, c, p) { draw(g, p, 1); } }] },
  'Dark Grepher': { proc: { label: 'Special Summon (discard a Level 5+ DARK)', cond: (g, c, p) => g.p[p].hand.some(x => x !== c && isMon(x) && lv(x) >= 5 && isAttr(x, 'DARK')),
      cost: function* (g, c, p, grp) { const [x] = yield* pick(g, p, 'Discard a Level 5 or higher DARK', g.p[p].hand.filter(x => x !== c && isMon(x) && lv(x) >= 5 && isAttr(x, 'DARK')), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'discard', group: grp }); log(g, `${PN(g, p)} discarded ${name(x)}.`); } },
    effs: [{ type: 'ign', opt: true, label: 'Discard a DARK: send a DARK', cond: (g, c, p) => g.p[p].hand.some(x => isMon(x) && isAttr(x, 'DARK')) && g.p[p].deck.some(x => isMon(x) && isAttr(x, 'DARK')),
      discardCost: true, cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Discard a DARK monster', g.p[p].hand.filter(x => isMon(x) && isAttr(x, 'DARK')), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
      res: function* (g, c, p) { yield* search(g, p, x => isMon(x) && isAttr(x, 'DARK'), 'Send a DARK monster from your Deck to the GY', 'gy'); } }] },
  // the Flip effect activates even with no Beast left; whether to summon is chosen on resolution (rulings)
  'Super-Nimble Mega Hamster': { effs: [{ type: 'trig', mand: true, tags: { ss: 1, ssOpt: 1 }, faceDownOk: true, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    res: function* (g, c, p) { const cands = g.p[p].deck.filter(x => isMon(x) && race(x) === 'Beast' && lv(x) <= 3 && canSS(g, p, x)); if (!cands.length || !(yield* yn(g, p, 'Special Summon a Level 3 or lower Beast from your Deck face-down?'))) return; const [x] = yield* pick(g, p, 'Special Summon a Level 3 or lower Beast face-down', cands, 1, 1, 'good'); if (x) ss(g, p, x, 'set'); shuffleDeck(g, p); } }] },
  'Ryko, Lightsworn Hunter': { effs: [{ type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    target: function* (g, c, p, L) { const cands = allField(g).filter(x => x !== c && canTarget(g, x, L)); if (cands.length && (yield* yn(g, p, 'Ryko: target a card to destroy?'))) yield* tgt(g, p, L, 'Destroy which card?', cands, 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); then(g); mill(g, p, 3); } }] },
  'Spirit Reaper': { self: { reapOnTarget: true }, effs: [{ type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.direct && ev.src === c,
    discards: 'opp', res: function* (g, c, p) { const h = g.p[opp(p)].hand; if (!h.length) return; const x = h[Math.floor(g.rnd() * h.length)]; move(g, x, 'gy', { reason: 'discard' }); log(g, `${PN(g, opp(p))} discarded ${name(x)} at random.`); } }] },
  // Goat archive: it can be activated with no Level 4 or lower Warrior left in the Deck, and then the Deck is shown to the opponent and
  // shuffled; Edison (EDOPro) needs one (findings goat-04; 2026-11-28 audit, E4c)
  'Reinforcement of the Army': { effs: [{ type: 'act', cond: (g, c, p) => FMT === 'goat' || g.p[p].deck.some(x => isMon(x) && race(x) === 'Warrior' && lv(x) <= 4),
    res: function* (g, c, p) { const ok = x => isMon(x) && race(x) === 'Warrior' && lv(x) <= 4;
      if (!g.p[p].deck.some(ok)) { log(g, `${PN(g, p)} showed their Deck: no Level 4 or lower Warrior.`); shuffleDeck(g, p); return; }
      yield* search(g, p, ok, 'Add a Level 4 or lower Warrior'); } }] },
  'Burial from a Different Dimension': { effs: [{ type: 'act', cond: (g) => allCards(g, 'ban').some(isMon),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return up to 3 banished monsters to the GY', allCards(g, 'ban').filter(isMon), 1, 3, 'good'); },
    res: function* (g, c, p, L) { for (const t of L.t) if (t.zone === 'ban') move(g, t, 'gy', { reason: 'effect' }); log(g, `${L.t.map(x => D(x).n).join(', ')} returned to the GY.`); } }] },
  'Dust Tornado': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => stOf(g, opp(p)).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOf(g, opp(p)), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { if (!destroy(g, live(L), { by: p }).length) return;   // you may Set only if this destroyed it (site and archive)
      then(g); const st = g.p[p].hand.filter(isST); if (st.length && freeST(g, p) >= 0 && (yield* yn(g, p, 'Set a Spell/Trap from your hand?'))) { const [x] = yield* pick(g, p, 'Set which card?', st, 1, 1, 'good'); move(g, x, 'st', { ctrl: p, pos: 'set', reason: 'set' }); log(g, `${PN(g, p)} Set a card.`); } } }] },
  // Edison (site ruling): "You can activate this card's effect the moment it is activated (flipped face-up)": flipping it can pay 800
  // and negate at once (combination sweep). Goat forbids that (its archive), so there the flip only turns it face-up.
  'Royal Oppression': (() => {
    const target = (g, x) => (!x.top && g.attempt && !['normal', 'tribute', 'flip'].includes(g.attempt.how)) || !!(x.top && x.top.tags && x.top.tags.ss && !x.top.negated);
    const aim = function* (g, c, p, L) { pay(g, p, 800); L.data.mode = g.chain.length ? 'link' : 'summon'; L.data.L = g.chain[g.chain.length - 1]; };
    const negateIt = function* (g, c, p, L) { if (L.data.mode === 'summon') { if (g.attempt) { g.attempt.negated = true; log(g, 'The Special Summon was negated.'); } } else if (L.data.mode) { L.data.L.negBy = p; negate(g, L.data.L, true); } };
    return { effs: [{ type: 'act', negSummon: true,
      cond: (g, c, p, x) => !g.attempt || !!x.top || (FMT !== 'goat' && canPay(g, p, 800) && target(g, x)),
      cost: function* (g, c, p, L) { const x = { top: g.chain[g.chain.length - 1] }; if (FMT === 'goat' || !canPay(g, p, 800) || !target(g, x)) return;
        if (x.top && !(yield* yn(g, p, `Royal Oppression: pay 800 LP to negate ${name(x.top.c)}?`))) return; yield* aim(g, c, p, L); },
      res: negateIt },
    { type: 'quick', loc: 'st', anyPlayer: true, negSummon: true, label: 'Pay 800: negate the Special Summon',
      cond: (g, c, p, x) => canPay(g, p, 800) && !g.chain.some(L => L.c === c && L.eff.type === 'act') && target(g, x),
      cost: aim, res: negateIt }] };
  })(),
  'Compulsory Evacuation Device': { effs: [{ type: 'act', cond: (g) => fieldMons(g).some(m => !(isExtraD(D(m)) && toDeckBlocked(g, m))),   // G.B. Hunter ruling 1: not an Extra Deck monster
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which monster to the hand?', fieldMons(g).filter(m => !(isExtraD(D(m)) && toDeckBlocked(g, m))), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t) { move(g, t, 'hand', { reason: 'effect', by: p }); log(g, `${D(t).n} returned to the ${isExtraD(D(t)) ? 'Extra Deck' : 'hand'}.`); } } }] },
  'Torrential Tribute': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g) => !!g.sw && someDestroyable(g, fieldMons(g)),
    res: function* (g, c, p) { destroy(g, fieldMons(g), { by: p }); } }] },
  'Dark Bribe': { effs: [{ type: 'act', cond: (g, c, p, x) => spellTrapAct(x.top) && x.top.p !== p && g.p[x.top.p].deck.length > 0,   // not when they can't draw (site ruling 2)
    target: function* (g, c, p, L) { L.data.L = g.chain[g.chain.length - 1]; },
    res: function* (g, c, p, L) { const o = L.data.L.p; draw(g, o, 1); L.data.L.negBy = p; negate(g, L.data.L, true); } }] },
  'Battle Fader': { effs: [{ type: 'trig', loc: 'hand', tags: { ss: 1 }, on: (g, ev, c) => ev.type === 'attack' && ev.direct && ev.p !== c.owner,
    cond: (g, c, p) => freeM(g, p) >= 0,
    res: function* (g, c, p) { if (c.zone === 'hand' && ss(g, p, c, 'def', { banishOnLeave: true })) { g.bpEnd = true; g.aw = null; log(g, 'The Battle Phase ended.'); } } }] },
  /* ----- Frogs and HEROes ----- */
  'Dupe Frog': { effs: [{ type: 'trig', loc: 'gy', when: true, on: (g, ev, c) => fromFieldToGY(ev, c),
    cond: (g, c, p) => deckGy(g, p).some(x => isMon(x) && /frog/i.test(D(x).n) && D(x).n !== 'Dupe Frog'),
    res: function* (g, c, p) { const cands = deckGy(g, p).filter(x => isMon(x) && /frog/i.test(D(x).n) && D(x).n !== 'Dupe Frog'); if (!cands.length) return; const [x] = yield* pick(g, p, 'Add a Frog from your Deck or GY to your hand', cands, 1, 1, 'good'); if (x) { const fromDeck = x.zone === 'deck'; move(g, x, 'hand', { reason: 'effect' }); log(g, `${PN(g, p)} added ${name(x)} to the hand.`); if (fromDeck) shuffleDeck(g, p); } } }] },
  'Elemental HERO Ocean': { effs: [{ type: 'trig', opt: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.ctrl,
    cond: (g, c, p) => [...monsOf(g, p).filter(faceUp), ...g.p[p].gy].some(x => isMon(x) && isHERO(x)),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which HERO to your hand?', [...monsOf(g, p).filter(faceUp), ...g.p[p].gy].filter(x => isMon(x) && isHERO(x)), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (t && (t.zone === 'gy' || onField(t))) { move(g, t, 'hand', { reason: 'effect' }); log(g, `${D(t).n} returned to the hand.`); } } }] },
  // the effect is declared on activation (site ruling, archive); "destroy" needs another face-up HERO then, counts them on resolution and may
  // destroy 0; it picks on resolution, so nothing is certain to be destroyed (Starlight Road and Stardust can't answer it: site)
  'Elemental HERO Stratos': { effs: [{ type: 'trig', when: true, on: (g, ev, c) => evSummoned(ev, c) && ev.how !== 'flip',
    cond: (g, c, p) => { const canD = monsOf(g, p).some(x => x !== c && faceUp(x) && isHERO(x));
      return forbid(g, { type: 'search', p }) ? canD && stOnField(g).length > 0 : canD || g.p[p].deck.some(x => isMon(x) && isHERO(x)); },   // Rai-Oh: no add choice
    destroys: () => [],
    target: function* (g, c, p, L) { const canD = monsOf(g, p).some(x => x !== c && faceUp(x) && isHERO(x)), canS = g.p[p].deck.some(x => isMon(x) && isHERO(x)) && !forbid(g, { type: 'search', p });
      L.data.mode = canD && canS ? yield* choose(g, p, 'Stratos: choose an effect', ['Destroy Spells/Traps', 'Add a HERO from your Deck']) : canD ? 0 : 1; log(g, `Stratos: ${L.data.mode ? 'add a HERO' : 'destroy Spells/Traps'}.`); },
    res: function* (g, c, p, L) { if (L.data.mode === 0) { const heroes = monsOf(g, p).filter(x => x !== c && faceUp(x) && isHERO(x)).length; const st = stOnField(g); if (!heroes || !st.length) return; const ts = yield* pick(g, p, `Destroy up to ${heroes} Spell/Trap card(s)`, st, 0, Math.min(heroes, st.length), 'bad'); if (ts.length) destroy(g, ts, { by: p }); }
      else yield* search(g, p, x => isMon(x) && isHERO(x), 'Add a HERO from your Deck'); } }] },
  'Evil HERO Infernal Prodigy': { proc: { cond: (g, c, p) => monsOf(g, p).length === 0, label: 'Special Summon (you control no monsters)' },
    // ② draws in the End Phase if it was Tributed for a HERO's Tribute Summon this turn and is in the GY or banished: banished when Tributed
    // (Macro Cosmos) or later (Soul Release) still draws; back in the GY from banished, or anywhere else, doesn't (site rulings 2, 3)
    effs: [{ type: 'trig', loc: 'any', mand: true, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && c.flags.prodigy === g.turnNo && (c.zone === 'gy' || c.zone === 'ban'), res: function* (g, c, p) { draw(g, p, 1); } },
      { type: 'trig', loc: 'any', mand: true, on: (g, ev, c) => { if (ev.type === 'summon' && ev.how === 'tribute' && ev.tribs && ev.tribs.includes(c) && ev.cs.some(isHERO) && (c.zone === 'gy' || c.zone === 'ban')) c.flags.prodigy = g.turnNo;
        else if (ev.type === 'move' && ev.c === c && c.flags.prodigy && !(ev.from === 'gy' && ev.to === 'ban')) c.flags.prodigy = 0; return false; }, res: function* () {} }] },
  'Gorz the Emissary of Darkness': { effs: [{ type: 'trig', loc: 'hand', when: true, tags: { ss: 1 },
    on: (g, ev, c) => ev.type === 'damage' && ev.p === c.owner && ev.srcP === 1 - c.owner,
    cond: (g, c, p) => fieldOf(g, p).length === 0,
    burn: true, res: function* (g, c, p, L) { if (c.zone !== 'hand' || fieldOf(g, p).length) return; if (!ss(g, p, c)) return; const ev = L.ev;
      if (ev.battle) { if (freeM(g, p) >= 0) { const t = mk(g, 'tok-gorz', p); t.zone = 'tok'; t.flags.tokAtk = ev.n; move(g, t, 'm', { ctrl: p, pos: 'atk', reason: 'summon' }); t.flags.tokAtk = ev.n; t.flags.tokDef = ev.n; addMod(g, t, { set: ev.n, which: 'def' }); log(g, `${PN(g, p)} Special Summoned an Emissary of Darkness Token with ${ev.n} ATK.`); } }
      else damage(g, opp(p), ev.n, { src: c, srcP: p }); } }] },
  'Junk Synchron': { effs: [{ type: 'trig', when: true, tags: { ss: 1 }, on: (g, ev, c) => evSummoned(ev, c, ['normal']),
    cond: (g, c, p) => g.p[p].gy.some(x => isMon(x) && lv(x) <= 2 && canSS(g, p, x)),
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Special Summon a Level 2 or lower monster from your GY', g.p[p].gy.filter(x => isMon(x) && lv(x) <= 2 && canSS(g, p, x)), 1, 1, 'good'); },
    res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy') ss(g, p, t, 'def', { negate: true }); } }] },
  'Raiza the Storm Monarch': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => evSummoned(ev, c, ['tribute']), cond: g => allField(g).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return which card to the top of the Deck?', allField(g), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t && move(g, t, 'deckTop', { reason: 'effect', by: p })) log(g, `${D(t).n} was put on top of the Deck.`); } }] },   // a chained Spell/Trap that resolved stays (site ruling 1)
  'Substitoad': { effs: [{ type: 'ign', tags: { ss: 1 }, label: 'Tribute a monster: summon a Frog', cond: (g, c, p) => tribPool(g, p).length > 0 && g.p[p].deck.filter(x => ssable(g, p, x)).some(x => isMon(x) && /frog/i.test(D(x).n)),
    cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Tribute a monster', tribPool(g, p), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost', by: p }); log(g, `${PN(g, p)} Tributed ${D(x).n}.`); },
    res: function* (g, c, p) { const cands = g.p[p].deck.filter(x => isMon(x) && /frog/i.test(D(x).n)); const [x] = yield* pick(g, p, 'Special Summon a Frog from your Deck', cands, 1, 1, 'good'); if (x) ss(g, p, x); shuffleDeck(g, p); } }] },
  'Swap Frog': { proc: { label: 'Special Summon (discard a WATER)', cond: (g, c, p) => g.p[p].hand.some(x => x !== c && isMon(x) && isAttr(x, 'WATER')),
      cost: function* (g, c, p, grp) { const [x] = yield* pick(g, p, 'Discard a WATER monster', g.p[p].hand.filter(x => x !== c && isMon(x) && isAttr(x, 'WATER')), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'discard', group: grp }); log(g, `${PN(g, p)} discarded ${name(x)}.`); } },
    effs: [{ type: 'trig', when: true, on: (g, ev, c) => evSummoned(ev, c), cond: (g, c, p) => [...g.p[p].deck, ...monsOf(g, p).filter(x => x !== c && faceUp(x))].some(x => isMon(x) && lv(x) <= 2 && isAttr(x, 'WATER') && race(x) === 'Aqua'),
      res: function* (g, c, p) { const cands = [...g.p[p].deck, ...monsOf(g, p).filter(x => faceUp(x))].filter(x => isMon(x) && lv(x) <= 2 && isAttr(x, 'WATER') && race(x) === 'Aqua'); const [x] = yield* pick(g, p, 'Send a Level 2 or lower WATER Aqua to the GY', cands, 1, 1, 'cost'); if (x) { const fromDeck = x.zone === 'deck'; move(g, x, 'gy', { reason: 'effect' }); log(g, `${PN(g, p)} sent ${D(x).n} to the GY.`); if (fromDeck) shuffleDeck(g, p); } } },
      { type: 'ign', opt: true, label: 'Return a monster: extra Frog summon', cond: (g, c, p) => monsOf(g, p).some(swapRet),
        cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Return a monster you control to the hand', monsOf(g, p).filter(swapRet), 1, 1, 'cost'); move(g, x, 'hand', { reason: 'cost' }); log(g, `${PN(g, p)} returned ${D(x).n} to the hand.`); },
        // "you can't gain more than 1 additional Summon this way" (site, ruling 5, archive): one per turn
        res: function* (g, c, p) { g.frogGiven = g.frogGiven || [null, null]; if (g.frogGiven[p] === g.turnNo) { log(g, `${PN(g, p)} already gained an extra Frog summon this turn.`); return; }
          g.frogGiven[p] = g.turnNo; g.frogNS[p] = true; log(g, `${PN(g, p)} can Normal Summon a Frog once more this turn.`); } }] },
  // also when it is sent to the GY again during that same Standby Phase (site ruling 1)
  'Treeborn Frog': { effs: [{ type: 'trig', loc: 'gy', tags: { ss: 1 }, oneName: true, on: (g, ev, c) => (ev.type === 'phase' && ev.ph === 'standby' && ev.tp === c.owner) || (ev.type === 'move' && ev.c === c && ev.to === 'gy' && g.phase === 'standby' && g.tp === c.owner)
      || (ev.type === 'negated' && ev.c === c && c.zone === 'gy' && g.phase === 'standby' && g.tp === c.owner),   // ruling 6: negated, it can activate again in that phase
    cond: (g, c, p) => freeM(g, p) >= 0 && stOf(g, p).length === 0 && !monsOf(g, p).some(x => faceUp(x) && name(x) === 'Treeborn Frog'),
    res: function* (g, c, p) { if (c.zone === 'gy' && stOf(g, p).length === 0 && !monsOf(g, p).some(x => faceUp(x) && name(x) === 'Treeborn Frog')) ss(g, p, c); } }] },
  'E - Emergency Call': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.some(x => isMon(x) && /^Elemental HERO/.test(D(x).n)),
    res: function* (g, c, p) { yield* search(g, p, x => isMon(x) && /^Elemental HERO/.test(D(x).n), 'Add an Elemental HERO'); } }] },
  'Enemy Controller': { effs: [{ type: 'act', tribPool: true, cond: (g, c, p) => oppFaceUp(g, p).length > 0,
    cost: function* (g, c, p, L) { const canTake = tribPool(g, p).length > 0; L.data.mode = canTake ? yield* choose(g, p, 'Enemy Controller: choose', ['Change its battle position', 'Tribute a monster and take control']) : 0;
      if (L.data.mode === 1) { const [x] = yield* pick(g, p, 'Tribute a monster', tribPool(g, p), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost', by: p }); } },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, L.data.mode ? 'Take control of which monster?' : 'Change the position of which monster?', oppFaceUp(g, p), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t)) return; if (L.data.mode) takeControl(g, p, t, true); else { t.pos = t.pos === 'atk' ? 'def' : 'atk'; log(g, `${name(t)} changed to ${t.pos === 'atk' ? 'Attack' : 'Defense'} Position.`); } } }] },
  /* Miracle Fusion (2026-11-27 audit): any "Elemental HERO" Fusion whose listed materials are on your field (face-down ones too) or in your
   GY, banished on resolution (not a cost); under Kycoo only field materials (site ruling 1, archive). The generic fusionSummon reads each
   Fusion's material line, so every E-HERO Fusion in the pool works, not only Absolute Zero and Gaia. */
  'Miracle Fusion': { effs: [{ type: 'act', tags: { ss: 1 }, gyOpt: true, cond: (g, c, p) => canFusion(g, p, mfOpts(g, p)),
    res: function* (g, c, p) { yield* fusionSummon(g, p, mfOpts(g, p)); } }] },
  // a Level 1 to Summon must be left once the cost is paid (ruling 3): some monster to send that isn't the only Level 1
  'One for One': { effs: [{ type: 'act', tags: { ss: 1 }, cond: (g, c, p) => { if (freeM(g, p) < 0) return false; const l1 = [...g.p[p].hand, ...g.p[p].deck].filter(x => x !== c && isMon(x) && lv(x) === 1 && !isExtraD(D(x)) && canSS(g, p, x)); return g.p[p].hand.some(x => x !== c && isMon(x) && l1.some(y => y !== x)); },
    cost: function* (g, c, p, L) { const [x] = yield* pick(g, p, 'Send a monster from your hand to the GY', g.p[p].hand.filter(x => x !== c && isMon(x)), 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
    res: function* (g, c, p) { const cands = [...g.p[p].hand, ...g.p[p].deck].filter(x => isMon(x) && lv(x) === 1 && canSS(g, p, x)); const [x] = yield* pick(g, p, 'Special Summon a Level 1 monster from your hand or Deck', cands, 1, 1, 'good'); if (x) { const fromDeck = x.zone === 'deck'; ss(g, p, x); if (fromDeck) shuffleDeck(g, p); } } }] },
  'Soul Exchange': { effs: [{ type: 'act', cond: (g, c, p) => monsOf(g, opp(p)).length > 0 && g.phase === 'main1',
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Tribute which of their monsters this turn?', monsOf(g, opp(p)), 1, 1, 'bad'); lockBP(g, p, L); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (t) { g.soulEx[p] = [...(g.soulEx[p] || []), t.u]; log(g, `${PN(g, p)} can Tribute ${shown(g, t)} this turn.`); } } }] },
  'Raigeki Break': { effs: [{ type: 'act', tags: { destroy: 1 }, cond: (g, c, p) => g.p[p].hand.length > 0 && allField(g).some(x => x !== c),
    discardCost: true, cost: function* (g, c, p) { const [x] = yield* pick(g, p, 'Discard a card', g.p[p].hand, 1, 1, 'cost'); move(g, x, 'gy', { reason: 'cost' }); },
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which card?', allField(g).filter(x => x !== c), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Elemental HERO Absolute Zero': { effs: [{ type: 'trig', loc: 'any', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'move' && ev.c === c && ev.wasField && ev.snap && ev.snap.faceUp,   // not when it left face-down (site, archive)
    res: function* (g, c, p) { destroy(g, monsOf(g, opp(p)), { by: p }); } }] },
  'Elemental HERO Gaia': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => evSummoned(ev, c, ['fusion']), cond: (g, c, p) => oppFaceUp(g, p).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Halve the ATK of which monster?', oppFaceUp(g, p), 1, 1, 'bad'); },
    res: function* (g, c, p, L) { const t = live(L)[0]; if (!t || !faceUp(t) || !onField(c) || !faceUp(c)) return; const A = stat(g, t, 'atk'), h = A - Math.floor(A / 2); addMod(g, t, { set: Math.floor(A / 2), which: 'atk', end: true }); addMod(g, c, { atk: h, end: true }); log(g, `${name(t)} lost ${h} ATK and Gaia gained it.`); } }] },
  /* Armory Arm (2026-11-27 audit; site rulings and archive): once per turn either equip (effect 0, from the Monster Zone) or unequip and
   Special Summon itself in Attack Position (effect 2, from the Spell/Trap Zone), one or the other; the +1000 is its own lasting effect
   (cont.atk), on whichever player's monster it is equipped to, and it stays in your zone; your opponent takes the damage (it is still your
   card). If the target leaves before the equip resolves, Armory Arm is destroyed. While equipped its effects are an Equip Spell's (Cold Wave). */
  'Armory Arm': { cont: { atk: (g, s, m) => s.zone === 'st' && s.equipTo === m.u ? 1000 : 0 },
    effs: [{ type: 'ign', opt: true, label: 'Equip to a monster', cond: (g, c, p) => c.used[2] !== g.turnNo && fieldMons(g).some(x => x !== c && faceUp(x)) && freeST(g, p) >= 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Equip Armory Arm to which monster?', fieldMons(g).filter(x => x !== c && faceUp(x)), 1, 1, 'good'); },
    res: function* (g, c, p, L) { if (!onField(c)) return; const t = live(L)[0]; if (!t || !faceUp(t)) { destroy(g, [c], { by: p }); log(g, 'Armory Arm had nothing to equip to and was destroyed.'); return; } if (freeST(g, p) < 0) return; move(g, c, 'st', { ctrl: p, pos: 'up', reason: 'equip' }); c.used[0] = g.turnNo; c.equipTo = t.u; log(g, `Armory Arm was equipped to ${name(t)} (+1000 ATK).`); } },
    { type: 'trig', loc: 'st', mand: true, on: (g, ev, c) => ev.type === 'move' && ev.battle && ev.killer && ev.killer.u === c.equipTo && ev.to === 'gy',
      burn: true, res: function* (g, c, p, L) { damage(g, opp(p), L.ev.snap ? L.ev.snap.atk : 0, { src: c, srcP: p }); } },   // the ATK it had on the field, even if it left the GY (site ruling, archive)
    { type: 'ign', loc: 'st', opt: true, tags: { ss: 1 }, label: 'Unequip and Special Summon', cond: (g, c, p) => c.used[0] !== g.turnNo && !!c.equipTo && freeM(g, p) >= 0 && canSS(g, p, c),
      res: function* (g, c, p) { if (c.zone !== 'st' || !faceUp(c)) return; c.equipTo = null; if (ss(g, p, c, 'atk')) { c.used[2] = g.turnNo; log(g, 'Armory Arm was unequipped and Special Summoned.'); } } }] },
  'Junk Warrior': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => evSummoned(ev, c, ['synchro']),
    res: function* (g, c, p) { if (!onField(c)) return; const add = monsOf(g, p).filter(x => faceUp(x) && lv(x) <= 2).reduce((s, x) => s + stat(g, x, 'atk'), 0); addMod(g, c, { atk: add }); log(g, `Junk Warrior gained ${add} ATK.`); } }] },
  'Mist Wurm': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => evSummoned(ev, c, ['synchro']), cond: (g, c, p) => fieldOf(g, opp(p)).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Return up to 3 of their cards to the hand', fieldOf(g, opp(p)), 1, 3, 'bad'); },
    res: function* (g, c, p, L) { const ts = live(L); for (const t of ts) move(g, t, 'hand', { reason: 'effect', by: p }); if (ts.length) log(g, `${ts.length} card(s) returned to the hand.`); } }] },
  'Unifrog': { effs: [{ type: 'trig', on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.direct && ev.src === c,
    cond: (g, c, p) => monsOf(g, p).some(x => faceUp(x) && isFrog(x) && !['Unifrog', 'Frog the Jam'].includes(name(x))) && stOf(g, opp(p)).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy which Spell/Trap?', stOf(g, opp(p)), 1, 1, 'bad'); },
    tags: { destroy: 1 }, res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  // a "when ... you can" effect: it misses the timing when Tribute Summoned mid-chain (Ultimate Offering: site ruling 4, archive; RULINGS_DECIDED)
  'Mobius the Frost Monarch': { effs: [{ type: 'trig', when: true, tags: { destroy: 1 }, on: (g, ev, c) => evSummoned(ev, c, ['tribute']), cond: g => stOnField(g).length > 0,
    target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Destroy up to 2 Spells/Traps', stOnField(g), 1, 2, 'bad'); },
    res: function* (g, c, p, L) { destroy(g, live(L), { by: p }); } }] },
  'Tragoedia': { effs: [
    { type: 'trig', loc: 'hand', tags: { ss: 1 }, on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.p === c.owner, cond: (g, c, p) => freeM(g, p) >= 0,
      res: function* (g, c, p) { if (c.zone === 'hand') ss(g, p, c); } },
    { type: 'ign', opt: true, label: 'Take control of a monster', cond: (g, c, p) => freeM(g, p) >= 0 && g.p[p].hand.some(x => isMon(x) && oppFaceUp(g, p).some(t => lv(t) === lv(x))),
      cost: function* (g, c, p, L) { const [x] = yield* pick(g, p, 'Send a monster from your hand to the GY', g.p[p].hand.filter(x => isMon(x) && oppFaceUp(g, p).some(t => lv(t) === lv(x))), 1, 1, 'cost'); L.data.lv = lv(x); move(g, x, 'gy', { reason: 'cost' }); },
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Take control of which monster?', oppFaceUp(g, p).filter(t => lv(t) === L.data.lv), 1, 1, 'bad'); },
      res: function* (g, c, p, L) { const t = live(L)[0]; if (t && faceUp(t)) takeControl(g, p, t, false); } },
    { type: 'ign', opt: true, label: 'Copy a Level', cond: (g, c, p) => g.p[p].gy.some(isMon),
      target: function* (g, c, p, L) { yield* tgt(g, p, L, 'Copy the Level of which monster in your GY?', g.p[p].gy.filter(isMon), 1, 1, 'good'); },
      res: function* (g, c, p, L) { const t = L.t[0]; if (t && t.zone === 'gy' && onField(c) && faceUp(c)) { c.flags.lv = lv(t); c.flags.lvUntil = true; log(g, `Tragoedia's Level became ${lv(t)}.`); } } }] },
  'Gold Sarcophagus': { effs: [{ type: 'act', cond: (g, c, p) => g.p[p].deck.length > 0,
    res: function* (g, c, p) { const [x] = yield* pick(g, p, 'Banish which card from your Deck?', g.p[p].deck, 1, 1, 'good'); if (x) { move(g, x, 'ban', { reason: 'effect' }); g.goldSarc.push({ c: x, p, n: 0 }); log(g, `${PN(g, p)} banished ${name(x)} face-up with Gold Sarcophagus.`); } shuffleDeck(g, p); } }] },
  'Scapegoat': { effs: [{ type: 'act', tags: { ss: 1 }, cond: (g, c, p) => !g.summoned[p] && canTokens(g, p, 4, 'tok-sheep', { src: c }),
    // "You can't Summon other monsters the turn you activate this card" (2026-11-27 audit): Normal, Flip and Special Summons, not Sets
    // (ruling 7); from the activation on, and gone if the activation is negated but not if only its effect is (site rulings, ruling 3,
    // ruling 5: Royal Oppression). The rule is added in `after`, so it belongs to this link (addRule).
    after: (g, c, p) => { addRule(g, (g2, a) => ['ns', 'flip', 'ss'].includes(a.type) && a.p === p && ssSrcOf(g2, a) !== c, { end: g.turnNo }); },
    res: function* (g, c, p) { if (!canTokens(g, p, 4, 'tok-sheep', { src: c })) return; const grp = g.group; const toks = []; for (let i = 0; i < 4; i++) { if (freeM(g, p) < 0) break; if (forbid(g, { type: 'ss', c: { id: 'tok-sheep', owner: p, flags: {}, used: {}, zone: 'tok' }, p, how: 'special', src: c })) break; const t = mk(g, 'tok-sheep', p); t.zone = 'tok'; move(g, t, 'm', { ctrl: p, pos: 'def', reason: 'summon', group: grp }); toks.push(t); } if (!toks.length) return; log(g, `${PN(g, p)} Special Summoned ${toks.length} Sheep Tokens.`); const ev = emit(g, { type: 'summon', cs: toks, how: 'special', p, byEffect: true }, grp); g.sw = { cs: toks, p, how: 'special', group: ev.group }; } }] },
  'Cold Wave': { effs: [{ type: 'act', cond: (g, c, p) => g.phase === 'main1' && g.mainStart,
    res: function* (g, c, p) { g.coldWave = { p }; log(g, 'Until their next turn, no Spells or Traps can be Set or activated.'); } }] },
  'Threatening Roar': { effs: [{ type: 'act', cond: (g, c, p) => g.tp !== p && ['standby', 'main1', 'battle', 'draw'].includes(g.phase) && !g.inDS,
    res: function* (g, c, p) { g.roar = opp(p); log(g, `${PN(g, opp(p))} can't declare an attack this turn.`); } }] },
  'Flamvell Uruquizas': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl, res: function* (g, c) { if (onField(c)) { addMod(g, c, { atk: 300, own: true }); log(g, 'Flamvell Uruquizas gained 300 ATK.'); } } }] },
  'X-Saber Urbellum': { effs: [{ type: 'trig', mand: true, on: (g, ev, c) => ev.type === 'damage' && ev.battle && ev.src === c && ev.p !== c.ctrl && g.p[ev.p].hand.length >= 4,
    res: function* (g, c, p) { const h = g.p[opp(p)].hand; if (!h.length) return; const x = h[Math.floor(g.rnd() * h.length)]; move(g, x, 'deckTop', { reason: 'effect' }); log(g, `A random card from ${PN(g, opp(p))}'s hand went on top of the Deck.`); } }] },
  'Red Dragon Archfiend': { effs: [
    { type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'afterCalc' && ev.a === c && ev.t && ev.tWasDef,
      destroys: (g, c, p) => monsOf(g, opp(p)).filter(x => x.pos !== 'atk'),
      res: function* (g, c, p) { destroy(g, monsOf(g, opp(p)).filter(x => x.pos !== 'atk'), { by: p }); } },
    { type: 'trig', mand: true, tags: { destroy: 1 }, on: (g, ev, c) => ev.type === 'phase' && ev.ph === 'end' && ev.tp === c.ctrl,
      destroys: (g, c, p) => onField(c) && faceUp(c) ? monsOf(g, p).filter(x => x !== c && !attackWent(x)) : [],
      res: function* (g, c, p) { if (onField(c) && faceUp(c)) destroy(g, monsOf(g, p).filter(x => x !== c && !attackWent(x)), { by: p }); } }] },
};
const mfOpts = (g, p) => ({ from: forbid(g, { type: 'banish', from: 'gy', p }) ? ['m'] : ['m', 'gy'], banish: true, filter: fx => /^Elemental HERO/.test(D(fx).n) });
SCRIPTS['Chimeratech Fortress Dragon'] = { effs: [] }; // its summon rule is in cfCombos
// Cyber Dragon and Neos Alius: no script needed for the Best decks beyond their summon rule.
SCRIPTS['Cyber Dragon'] = { proc: { cond: (g, c, p) => monsOf(g, p).length === 0 && monsOf(g, opp(p)).length > 0, label: 'Special Summon (only they control a monster)' } };
// Gemini (Neos Alius) and the 2010-only monsters plays as their printed stats.
['Elemental HERO Neos Alius', 'Evil HERO Malicious Edge', 'Superalloy Beast Raptinus', 'Blackwing Armed Wing', 'Blackwing - Bora the Spear'].forEach(n => { SCRIPTS[n] = SCRIPTS[n] || { effs: [] }; });
SCRIPTS['Blackwing - Bora the Spear'].effs = SCRIPTS['Blackwing - Bora the Spear'].effs || [];

/* ---------- helpers for card scripts (also used by js/cards/*.js) ---------- */
function equip(g, eq, target) { if (!onField(eq) || !onField(target)) return false; eq.equipTo = target.u; emit(g, { type: 'equip', c: eq, t: target }); /* an event: refreshes the cached lasting effects and lets equip triggers (Gearfried) fire at once (2026-11-26) */ log(g, `${name(eq)} was equipped to ${name(target)}.`);
  // "destroy Equip Cards equipped to this card" as a continuous effect (Gearfried the Iron Knight: Netrep, Trap Hole and Snatch Steal Q&A,
  // 2026-11-28 audit, goat-09): destroyed at once, inside the chain, no chain link (self.destroyEquips, face-up and not negated)
  // (done at the next game event, so the equipping effect finishes first: Smoke Grenade of the Thief records its monster, then is destroyed)
  const ts = SC(target); if (ts && ts.self && ts.self.destroyEquips && faceUp(target) && !negd(g, target) && onField(eq)) (g.eqKill = g.eqKill || []).push([eq.u, target.u]);
  return true; }
const equippedTo = (g, eq) => eq.equipTo ? fieldMons(g).find(x => x.u === eq.equipTo) || null : null;
function link(g, st, m) { st.linkTo = m.u; g.seq++; }
function addCtr(g, c, kind, n = 1) { c.ctr = c.ctr || {}; c.ctr[kind] = Math.max(0, (c.ctr[kind] || 0) + n); }
const ctr = (c, kind) => (c.ctr && c.ctr[kind]) || 0;
/* Bottomless Trap Hole's monsters at resolution: the ones it answered; if they are all gone, the opponent's monsters summoned in this chain
 after it was activated (Goat archive: Ultimate Offering Tributes Dark Blade for Summoned Skull, BTH "removes Summoned Skull from play";
 2026-11-28 audit, E4b: the archive comes before EDOPro, which keeps the first group) */
function bthCands(g, p, L) {
  const ok = x => onField(x) && faceUp(x) && stat(g, x, 'atk') >= 1500, cs = (L.data.cs || []).filter(ok);
  if (cs.length || (L.data.cs || []).some(onField)) return cs;
  return [...new Set(g.events.filter(e => e.type === 'summon' && e.p === opp(p) && e.seq > (L.data.seq || 0)).flatMap(e => e.cs))].filter(x => x.ctrl === opp(p) && ok(x));
}
function negateAttack(g) { const a = (g.aw && g.aw.a) || (g.battle && g.battle.a); if (a && unaffNow(g, a)) { log(g, `${name(a)} is unaffected: its attack isn't negated.`); return false; } g.attackNegated = true; return true; }   // Negate Attack on Wildheart (ruling 2)
function redirectAttack(g, x) { if (g.aw) { g.aw.newT = x; g.seq++; } }   // x: the new target, or 'd' for a direct attack
// "can't attack" from a card activated during the attack (Gravity Bind, Wall of Revealing Light): the attack stops after the chain but isn't
// negated, so the monster is still the attacking monster for the rest of it (2026-11-28 audit, Gravity Bind site ruling: "If you chain this
// to Dimensional Prison, Dimensional Prison still banishes the attacking monster"; archive: "the attack stops but is not negated")
function stopAttack(g) { g.attackStopped = true; }
function endBattle(g) { const a = g.aw && g.aw.a; g.bpEnd = true;
  if (a && unaffNow(g, a)) { g.keepAtk = a; log(g, `${name(a)} is unaffected: its attack goes on. The Battle Phase ends after it.`); return; }
  g.aw = null; g.attackNegated = true; log(g, 'The Battle Phase ended.'); }
/* A temporary rule: forbid(g, action) like cont.forbid; end: the turn number at whose End Phase it ends; startOf: the player whose next turn ends it; sbOf: the player whose next Standby Phase ends it (Ritual Buster) */
/* A rule added while a card is being activated (its `after`) belongs to that chain link: if the activation is negated, the rule is
 gone ("If this card's activation is negated, you can still summon", Scapegoat; Soul Exchange, Sirocco, Chaos Sorcerer). A negated
 effect keeps it (Imperial Order, Royal Oppression). o.L names the link, o.L === null opts out. */
function addRule(g, forbidFn, o = {}) { g.rules.push({ forbid: forbidFn, end: o.end, startOf: o.startOf, sbOf: o.sbOf, L: o.L !== undefined ? o.L : (!g.inEmit && g.afterL) || null }); }
function tokenData(t) {
  const id = 'tok-' + t.n.replace(/\s+/g, '-').toLowerCase();
  if (!DATA.has(id)) { const d = { id, n: t.n, k: 'token', a: t.a || 'EARTH', r: t.r || 'Fiend', lv: t.lv || 1, atk: String(t.atk || 0), def: String(t.def || 0) }; DATA.set(id, d); BYNAME.set(d.n, d); }
  return id;
}
/* Can p Special Summon n of these Tokens at once? "Special Summon 4 Sheep Tokens" needs room and permission for all of them (Scapegoat's
 cond checked 4 zones only, so a Kaiser Colosseum let it summon part: goat-h05). t: the token's facts, or an existing token id. o.field: the
 side they go to (default p); o.freed: zones the cost will free; o.src: the summoning card. a.n tells a monster-count lock how many. */
function canTokens(g, p, n, t, o = {}) {
  const fp = o.field != null ? o.field : p;
  if (nFreeM(g, fp) + (o.freed || 0) < n) return false;
  const id = typeof t === 'string' ? t : tokenData(t);
  return !forbid(g, { type: 'ss', c: { id, owner: fp, ctrl: fp, flags: {}, used: {}, zone: 'tok' }, p, how: 'special', src: o.src, n });
}
function token(g, p, t, pos = 'def', o = {}) {
  const id = tokenData(t);
  // o.field: the field it goes to (default the summoner's); o.owner: its owner (default that field's player). p summons it, so p's
  // summon locks apply (Black Garden: its controller summons the Rose Token to the other field, owned by the player who summoned;
  // site ruling 11 and bullet, ruling 24; pass2 edison-13)
  const fp = o.field != null ? o.field : p, ow = o.owner != null ? o.owner : fp;
  if (freeM(g, fp) < 0) return null;
  if (forbid(g, { type: 'ss', c: { id, owner: ow, flags: {}, zone: 'tok' }, p, how: 'special' })) return null;
  const c = mk(g, id, ow); c.zone = 'tok'; move(g, c, 'm', { ctrl: fp, pos, reason: 'summon', group: o.group });
  E.askPosQueue(g, c, fp, pos);   // a Token whose text names no position asks too, like ss() (Oyster Meister; pass2 edison-10)
  if (o.noTribute) c.flags.noTribute = o.noTribute;   // true, or 'summon' ("can't be Tributed for a Tribute Summon")
  return c;
}
function tokens(g, p, t, n, pos = 'def', o = {}) {
  const grp = g.group, out = [];
  for (let i = 0; i < n; i++) { const c = token(g, p, t, pos, { ...o, group: grp }); if (c) out.push(c); }
  if (out.length) { log(g, `${PN(g, p)} Special Summoned ${out.length} ${t.n}${out.length > 1 ? 's' : ''}.`); if (!out.every(x => ssBatchAdd(g, x, p, 'special', grp))) { const ev = emit(g, { type: 'summon', cs: out, how: 'special', p, byEffect: true }, grp); g.sw = { cs: out, p, how: 'special', group: ev.group, by: { [p]: out } }; } }
  return out;
}
/* Fusion materials: a script's `mats` (array of predicates) or the first line of the Fusion's text. */
const ATTRS = ['DARK', 'LIGHT', 'FIRE', 'WATER', 'EARTH', 'WIND'];
function fusionRecipe(fx) {
  const sc = SCRIPTS[D(fx).n]; if (sc && sc.mats) return sc.mats;
  const first = matLine(fx, 'fusion'); if (!first) return null;   // the shared material-line reader (Edison text, else tx)
  const parts = first.split(/\s\+\s/); const out = [];
  for (let part of parts) {
    part = part.trim(); let n = 1; const m = part.match(/^(\d+)\s+/); if (m) { n = +m[1]; part = part.slice(m[0].length); }
    let f = null; const q = part.match(/^"([^"]+)"$/) || part.match(/^"?([^"]+?)"?$/);
    const qq = part.match(/"([^"]+)"/);
    if (/^"[^"]+"$/.test(part) || (!/monster/i.test(part) && qq)) { const nm = qq ? qq[1] : q[1]; f = c => D(c).n === nm || name(c) === nm; f.named = nm; }
    else if (qq && /monster/i.test(part)) { const nm = qq[1]; f = c => name(c).includes(nm); }
    else { const at = ATTRS.find(a => part.includes(a)); const rc = part.match(/([A-Z][a-z]+(?: [A-Z][a-z]+)?)-Type/); if (at) f = c => isAttr(c, at); else if (rc) f = c => race(c) === rc[1]; }
    if (!f || /or more/.test(part)) return null;
    for (let i = 0; i < n; i++) out.push(f);
  }
  return out.length >= 2 ? out : null;
}
/* Fusion substitutes (King of the Swamp, Goddess with the Third Eye: "can be used as a substitute for any 1 Fusion Material Monster"): one of
 them can stand in for 1 named material, not for a material given by Attribute or Type, and not for a Fusion that can only be Fusion
 Summoned with its listed materials (2026-11-28 audit, E4; pass2 edison-03, goat-05). fx: the Fusion being made. */
const SUB_RE = /substitute for any 1 (?:Specifically Listed )?Fusion Material/i;
const isFusionSub = c => SUB_RE.test(D(c).ps || D(c).tx || '');
const namedMat = f => !!f.named || /\bD\(\w+\)\.n === '|\bname\(\w+\) === '|\bnamed\(\w+, '|\bnm\(\w+\) === '/.test(String(f));
function assignMats(preds, pool, limit = 12, fx) {
  const out = [], sub = !!fx && !/can only be (?:conducted|done|Fusion Summoned) with the above/i.test(D(fx).tx || '') && pool.some(isFusionSub);
  const rec = (i, used, subUsed) => { if (out.length >= limit) return; if (i === preds.length) { out.push(used.slice()); return; }
    for (const c of pool) { if (used.includes(c) || !isMon(c)) continue; const asSub = !preds[i](c);
      if (asSub && !(sub && !subUsed && c.zone !== 'deck' && isFusionSub(c) && namedMat(preds[i]))) continue;   /* not from the Deck (King of the Swamp; pool wave 2) */ used.push(c); rec(i + 1, used, subUsed || asSub); used.pop(); } };
  rec(0, [], false);
  const seen = new Set(); return out.filter(m => { const k = m.map(c => c.u).sort().join(','); if (seen.has(k)) return false; seen.add(k); return true; });
}
// face-down monsters you control can be Fusion Material (Miracle Fusion and Chimeratech site rulings, archive: "You can always use face-down monsters")
function fusionPool(g, p, from) { const out = []; for (const z of from) { if (z === 'hand') out.push(...g.p[p].hand); else if (z === 'm') out.push(...monsOf(g, p)); else if (z === 'gy') out.push(...g.p[p].gy); else if (z === 'deck') out.push(...g.p[p].deck); } return out.filter(c => !isMon(c) || (!matBlocked(g, c, 'fusion') && !spellImmune(g, c))); }
const spellImmune = (g, c) => c.zone === 'm' && faceUp(c) && has(g, c, 'unaffectedSpells');
/* o.banish: the materials are banished, so a card that can't be banished isn't a material (Overload Fusion, Dragon's Mirror, Fusion Gate,
 Chain Material under Imperial Iron Wall, Macro Cosmos' banish forbid, Necrovalley for the GY: pass2 edison-15, Overload Fusion site ruling) */
const fusionPoolOk = (g, p, o, pool) => o.banish ? pool.filter(c => !banBlocked(g, c, c.zone, { by: p })) : pool;
/* "1 or more" materials (Chimeratech Overdragon: mats.more): the last material line repeats, the player picks how many (2026-11-28 audit,
 pass2 edison-15: Polymerization used exactly 2). */
function* moreMats(g, p, fx, mats, pool) {
  const rec = fusionRecipe(fx); if (!rec || !rec.more) return mats;
  const last = rec[rec.length - 1], extra = pool.filter(c => !mats.includes(c) && isMon(c) && last(c)); if (!extra.length) return mats;
  const add = yield* pick(g, p, `Use more Fusion Materials for ${D(fx).n}? (pick any number)`, extra, 0, extra.length, 'good');
  return [...mats, ...add];
}
function canFusion(g, p, o = {}) { const from = o.from || ['hand', 'm']; const pool = fusionPoolOk(g, p, o, fusionPool(g, p, from)); return g.p[p].extra.some(fx => D(fx).k === 'fusion' && (!o.filter || o.filter(fx)) && !forbid(g, { type: 'ss', c: fx, p, how: 'fusion' }) && fusionRecipe(fx) && assignMats(fusionRecipe(fx), pool, 1, fx).length); }
function* fusionSummon(g, p, o = {}) {
  const from = o.from || ['hand', 'm']; const pool = fusionPoolOk(g, p, o, fusionPool(g, p, from));
  // a Fusion its summoning condition keeps out (Evil HEROes need "Dark Fusion") isn't offered, so no Fusion Material is lost
  const fs = g.p[p].extra.filter(fx => D(fx).k === 'fusion' && (!o.filter || o.filter(fx)) && !forbid(g, { type: 'ss', c: fx, p, how: 'fusion' }) && fusionRecipe(fx) && assignMats(fusionRecipe(fx), pool, 1, fx).length);
  if (!fs.length) return null;
  const [fx] = yield* pick(g, p, 'Fusion Summon which monster?', fs, 1, 1, 'good');
  const cs = assignMats(fusionRecipe(fx), pool, 12, fx); let mats = cs[0];
  if (cs.length > 1) { const i = yield* choose(g, p, 'Use which Fusion Materials?', cs.map(m => m.map(c => D(c).n + (c.zone === 'hand' ? ' (hand)' : c.zone === 'm' ? ' (field)' : c.zone === 'gy' ? ' (GY)' : ' (Deck)')).join(' + '))); mats = cs[i]; }
  mats = yield* moreMats(g, p, fx, mats, pool);
  const grp = g.group; const moved = mats.filter(m => move(g, m, o.banish ? 'ban' : 'gy', { reason: 'fusion', group: grp, by: p }));
  log(g, `${PN(g, p)} used ${moved.map(c => D(c).n).join(' + ')} as Fusion Material.`);
  // every material must really be used: one that couldn't be banished (a forbid applied after the check) leaves the summon undone
  if (o.banish && moved.some(m => m.zone !== 'ban') || moved.length < mats.length) return null;
  if (freeM(g, p) < 0) return null;
  ss(g, p, fx, 'atk', { how: 'fusion', group: grp }); return fx;
}
const RITGY_RE = /banish this card from your (?:GY|Graveyard) as (?:1|one) of the monsters required for the Ritual Summon/i;
/* Ritual Summon: o.monster (predicate for the Ritual Monster), o.exact (levels must equal) or at least its Level. */
function ritualCombos(g, p, rm, o = {}) {
  // hand monsters are Tributed too, so a Tribute forbid (Mask of Restrict) takes them out with the field (its rulings: no monster is Tributed)
  // a "Djinn ... of Rituals" in the GY can be banished as 1 of the monsters required (its text; not a Tribute, so Mask of Restrict doesn't stop
  // it: Djinn ruling 8), unless it can't be banished (Imperial Iron Wall, Necrovalley); 2026-11-28 audit, E4e (only BIR offered it before)
  const pool = [...(forbid(g, { type: 'tribute', p }) ? [] : g.p[p].hand.filter(c => c !== rm && isMon(c))), ...tribPool(g, p, { known: true }).filter(c => !spellImmune(g, c)), ...g.p[p].gy.filter(c => isMon(c) && RITGY_RE.test(D(c).tx || '') && !banBlocked(g, c, 'gy', { by: p }))];   // a face-up Soul Exchange target can be Tributed for a Ritual Summon (its rulings 3 and 7)
  // the requirement is the Ritual Monster's printed Level (Cost Down doesn't lower it: Contract with the Abyss ruling 2); only minimal
  // Tribute sets (no extra monster), copies that are the same choice offered once, and with no free zone a monster on your own field
  // among them (pool wave 1, P1c: edison-h05, h08, goat-h02; the old list was capped at 11 and could waste the Tributes)
  const L = num(D(rm).lv), groups = new Map(), noZone = freeM(g, p) < 0;
  for (const c of pool) { if (!(lv(c) > 0)) continue; const k = c.zone === 'm' ? 'm' + c.u : `${c.zone}:${D(c).id}:${lv(c)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
  const gs = [...groups.values()], out = [];
  const rec = (i, cur, sum) => {
    if (out.length >= 200) return;
    if (i >= gs.length) { if (cur.length && (o.exact ? sum === L : sum >= L && sum - Math.min(...cur.map(c => lv(c))) < L) && (!noZone || cur.some(c => c.zone === 'm' && c.ctrl === p))) out.push(cur.slice()); return; }
    const l = lv(gs[i][0]);
    for (let k = 0; k <= gs[i].length; k++) {
      const s = sum + k * l; if (o.exact ? s > L : s >= L + l) break;
      cur.push(...gs[i].slice(0, k)); rec(i + 1, cur, s); cur.splice(cur.length - k, k);
    }
  };
  rec(0, [], 0); return out.sort((x, y) => x.length - y.length);
}
// a Ritual Monster that a lock stops from being Summoned (Gozen Match, Rivalry: before any Tribute leaves; combination sweep) isn't summonable
// (another card's lock only: the monster's own "Ritual Summon with X" condition is what this summon meets)
const ritualLocked = (g, p, c) => statics(g).some(([s, ct]) => s !== c && ct.forbid && ct.forbid(g, s, { type: 'ss', c, p, how: 'ritual' }));
const ritualOk = (g, p, c, o) => isMon(c) && D(c).k === 'ritual' && o.monster(c) && !ritualLocked(g, p, c) && ritualCombos(g, p, c, o).length;
function canRitual(g, p, o) { return g.p[p].hand.some(c => ritualOk(g, p, c, o)); }
function* ritualSummon(g, p, o) {
  const rms = g.p[p].hand.filter(c => ritualOk(g, p, c, o)); if (!rms.length) return null;
  const [rm] = yield* pick(g, p, 'Ritual Summon which monster?', rms, 1, 1, 'good');
  const cs = ritualCombos(g, p, rm, o); let trib = cs[0];
  if (cs.length > 1) { const i = yield* choose(g, p, 'Tribute which monsters?', cs.map(m => m.map(c => `${D(c).n} (Lv ${lv(c)})${c.zone === 'gy' ? ' (banished from the GY)' : ''}`).join(' + '))); trib = cs[i]; }
  const grp = g.group; for (const t of trib) move(g, t, t.zone === 'gy' ? 'ban' : 'gy', { reason: 'ritual', group: grp, by: p });
  if (freeM(g, p) < 0) return null;
  ss(g, p, rm, 'atk', { how: 'ritual', group: grp }); return rm;
}
E.lib = {
  trapMonster, isTrapMon, replAsks, askReplace, replaceOther, unionStandIn, unionStandInBattle, cbReplace, gyBanBy, gyLock, banBlocked, banishesOnLeave, banishTemp, battleRedirect, upkeepFree, upkeepLP, burns, rollsDie, discardsBy, laterDestroy: laterDestroyBy, cardActsSince, handTrapOk, trapLive, trapFlip, upT, gyCostBlocked, nameOff, nameIs, isUmi, NO_FLIP_RE, negSource, negActAllowed, hardNeg,
  stopAttack, ask, pick, yn, choose, tgt: null, move, destroy, ss, draw, damage, gain, pay, mill, search, takeControl, setFaceDown, negate, addMod,
  equip, equippedTo, link, addCtr, ctr, negateAttack, endBattle, addRule, token, tokens, fusionSummon, canFusion, fusionRecipe, ritualSummon, canRitual,
  piercesNow, noBattleDmg, deckGy, ritualLocked,
  damageMany, origStat, dmgBecomesGain, stat, atk: (g, c) => stat(g, c, 'atk'), def: (g, c) => stat(g, c, 'def'), name, D, isMon, isMonD, isST, isSpell, isTrap, isExtraD, onField, faceUp, attr, race, lv, baseAtk,
  monsOf, stOf, fieldOf, allField, fieldMons, freeM, freeST, nFreeM, allCards, shuffleDeck, log, PN, has, forbid, negd, num, shown, emit, beginOp, then,
  noTribOf, effName, was, canSS, ssOk, rawRitual, canTokens, holdControl, swapControl, canFaceDown, lockBP, bpLocked, ssCond, wouldDestroy, destroysSome, someDestroyable, oneKindCard, attackEach, attackingNow, attackWent, canTarget, banishesFromGY, winDuel, coin, flips, dice, roll, spellLPFree, canPay, lpPayable, isBW, isFrog, isHERO, isEHERO, isGemini, evSummoned, fromFieldToGY, battleKill, oppFaceUp, stOnField, spellTrapAct, live, opp, tributeCands, tribPool, cantBattleDestroy, synCombos, swOf, synOk, synReq, matLine, ssable, costTributes, noTribCost,
};
E.lib.tgt = tgt;
E.lib.declareName = declareName; E.lib.revealTo = revealTo; E.lib.lookAtHand = lookAtHand;   // a searchable declared name; cards shown to one player only
E.lib.attackTargets = attackTargets; E.lib.dmgAmount = dmgAmount; E.lib.statics = statics;
E.lib.redirectAttack = redirectAttack;   // the attack's new target, applied once the declaration's chain is done
E.lib.canSetBy = canSetBy; E.lib.isTunerNow = isTunerNow; E.lib.attrs = attrs; E.lib.isAttr = isAttr; E.lib.notAttr = notAttr;   // multi-Attribute checks (also DARK, also WIND)
E.lib.baseDef = baseDef;   // original DEF (Ojama Country's switch included)
E.lib.lockedM = lockedM;
E.lib.STEPS = STEPS;
E.lib.faceDownLocked = faceDownLocked;   // handlers for g.postSteps (processTriggers)   // Monster Zones locked by cont.lockZones
/* A flag that holds for this turn only (a name, Attribute or Type an effect gives "until the End Phase"). */
E.lib.turnFlag = (g, c, flag, val) => { const T = g.turnNo; Object.defineProperty(c.flags, flag, { configurable: true, enumerable: true,
  get: () => (g.turnNo === T ? val : undefined), set: v => { Object.defineProperty(c.flags, flag, { value: v, writable: true, configurable: true, enumerable: true }); } }); g.seq++; };
E.lib.lvAdd = lvAdd;   // Level +n/-n as a mod (end: until the End Phase)
/* The Charmers: "take control of 1 <Attribute> monster your opponent controls while this card remains face-up on the field". Nothing if the
 Charmer left, turned face-down or changed control before it resolved (Aussa ruling: Enemy Controller). keep: false for the Charmers
 with no ruling on a later Attribute change (Dharc, Lyna: EDOPro keeps control); the others lose control with the Attribute (rulings). */
E.lib.charmer = (A, keep = true) => ({ effs: [
  { type: 'trig', mand: true, faceDownOk: true, label: `Take control of a ${A} monster`, on: (g, ev, c) => ev.type === 'flip' && ev.c === c,
    target: function* (g, c, p, L2) { const cs = monsOf(g, 1 - p).filter(m => faceUp(m) && isAttr(m, A)); if (cs.length) yield* tgt(g, p, L2, `Take control of which ${A} monster?`, cs, 1, 1, 'bad'); },
    res: function* (g, c, p, L2) { const t = live(L2)[0]; if (!t || !faceUp(t) || !isAttr(t, A) || t.ctrl === p || !onField(c) || !faceUp(c) || c.ctrl !== p) return;
      holdControl(g, c, t, p, keep ? A : null); } }] });
/* "Remove n Spell Counters from this card" as a cost, with Magical Citadel of Endymion ③: "Once per turn, if you would activate a card
 effect by removing a Spell Counter(s) from a card you control, you can remove that many Spell Counters from this card instead" (even
 from a card with none: Breaker). maxSpellCost: the most that can be paid for c; canSpellCost: n can; spellCost pays it (pool wave 1,
 P1c; edison-h14: nothing let a cost come from Endymion). */
const endyCitadel = (g, p, c) => { const f = g.p[p].fz; return f && f !== c && faceUp(f) && name(f) === 'Magical Citadel of Endymion' && f.used.endy !== g.turnNo && !negd(g, f) ? f : null; };
const maxSpellCost = (g, c, p = c.ctrl) => { const f = c.ctrl === p ? endyCitadel(g, p, c) : null; return Math.max(ctr(c, 'spell'), f ? ctr(f, 'spell') : 0); };
const canSpellCost = (g, c, n, p) => maxSpellCost(g, c, p) >= n;
function* spellCost(g, p, c, n) {
  const f = c.ctrl === p ? endyCitadel(g, p, c) : null;
  const use = f && ctr(f, 'spell') >= n && (ctr(c, 'spell') < n || (yield* yn(g, p, `Remove the ${n} Spell Counter${n > 1 ? 's' : ''} from Magical Citadel of Endymion instead?`)));
  const from = use ? f : c; if (use) f.used.endy = g.turnNo;
  addCtr(g, from, 'spell', -n); log(g, `${PN(g, p)} removed ${n} Spell Counter${n > 1 ? 's' : ''} from ${name(from)}.`);
}
E.lib.maxSpellCost = maxSpellCost; E.lib.canSpellCost = canSpellCost; E.lib.spellCost = spellCost;
E.lib.isSpellCard = c => isSpell(c) || (c.zone === 'st' && !!c.equipTo && isMon(c));
E.lib.isArchfiend = isArchfiend; E.lib.isArchfiendCard = isArchfiendCard;
E.lib.canEffectNS = canEffectNS; E.lib.canEffectSummon = canEffectSummon; E.lib.canGeminiBy = canGeminiBy; E.lib.effectNS = effectNS; E.lib.canNormal = canNormal; E.lib.tribNeed = tribNeed;   // Normal Summons by effects
E.lib.tribWorth = tribWorthOf; E.lib.tribTotal = tribTotal;   // what a Tribute counts for summoning c (Double Coston: 2 for a DARK)
E.lib.toDeckBlocked = toDeckBlocked;   // G.B. Hunter: can this card on the field be returned to the Deck/Extra Deck?
E.lib.specialBattle = specialBattle; E.lib.tick = tick; E.lib.upT = upT; E.lib.isEffectMon = isEffectMon; E.lib.wasEffectMon = ev => ev && ev.snap ? !!ev.snap.effMon : isEffectMon(ev.c);   // a moved card: as it was on the field
E.lib.dcalc = g => !!(g.inDS && g.calcNow);   // during damage calculation (Skyscraper, Alien counters, Cipher Soldier, Clear Vice Dragon...)
E.lib.assignMats = assignMats; E.lib.SC = SC; E.lib.scByName = scByName;   // a card's script for the duel's format (Goat overrides first; pool review goat-h01)
 E.lib.ctrlLocked = ctrlLocked; E.lib.matBlocked = matBlocked; E.lib.isFusionSub = isFusionSub; E.lib.moreMats = moreMats;   // Fusion material sets (with a Fusion substitute: pass the Fusion as fx)
/* "Each time a Spell Card is activated" (Spell Counters): the activation resolved (not negated), and the card c was face-up on the field
 both when it was activated and now (Skilled White Magician rulings: one Special Summoned in a chain to it gets none). Returns the activator or -1. */
E.lib.spellCtrEv = (g, ev, c) => ev.type === 'spellResolved' && ev.sc !== c && onField(c) && faceUp(c) && (!ev.L.upAt || ev.L.upAt.includes(c.u)) ? ev.p : -1;
E.lib.spellResolvedBy = ev => ev.type === 'spellResolved' ? ev.p : -1;
E.lib.onDraw = f => { if (!DRAW_HOOKS.includes(f)) DRAW_HOOKS.push(f); };
E.lib.noteLasting = noteLasting;   // a lasting effect from this card's resolved effect (cont.lasting): applies from any zone
E.lib.negKill = negKill;   // negate a monster destroyed by battle (its effects, for that visit and the next zone)
// "Umi" is on the field: a face-up card named Umi (A Legendary Ocean, Forgotten Temple of the Deep), or Maiden of the Aqua with no face-up Field
// Spell (her rulings 3 to 5: "the field is treated as Umi"). Cards that send or count an actual "Umi" card don't use it (pool wave 2).
E.lib.umiOn = g => allField(g).some(x => faceUp(x) && isUmi(x)) || (![0, 1].some(p => g.p[p].fz && faceUp(g.p[p].fz)) && fieldMons(g).some(m => faceUp(m) && name(m) === 'Maiden of the Aqua' && !negd(g, m)));
/* Can this face-up card hold a Spell Counter now? Read from its text ("place / put ... Spell Counter(s) on this card / it", "by placing ...
 Spell Counters on it"), under its maximum; a negated monster can't. Every "a card you can place a Spell Counter on" effect asks it
 (Apprentice Magician, Spell Power Grasp, Mandragola...; pool wave 2, edison-m38, goat-m01). */
const ROOM_RE = /(?:place|put|placing)[^.]*Spell Counters?[^.]*on (?:this card|it)\b/i;
E.lib.spellRoom = (g, c) => { if (!c || !faceUp(c) || (isMon(c) && c.zone === 'm' && negd(g, c))) return false; const d = D(c), t = `${d.ps || ''} ${d.tx || ''}`;
  if (!ROOM_RE.test(t)) return false; const m = t.match(/\(max(?:imum)?\.?\s*(\d+)\)|maximum (?:of )?(\d+)/i); return !m || ctr(c, 'spell') < +(m[1] || m[2]); };
E.lib.heldByBattle = heldByBattle; E.lib.isNormalMon = isNormalMon; E.lib.isNonTokenNormal = c => isNormalMon(c) && D(c).k !== 'token';   // "(except Tokens)" texts
E.lib.protectedST = protectedST;
// actsThisTurn(g, f): the activations this turn ({p, n: name, k: kind, card: a card activation, u, L}); a negated activation counts unless f says
E.lib.actsThisTurn = (g, f = () => true) => (g.acts || []).filter(e => e.turn === g.turnNo && f(e));
// the original ATK/DEF of a monster now, or as it was on the field when it left it (Gladiator Beast Gaiodiaz, Guardian Angel Joan)
E.lib.leftOrig = (g, c, which) => onField(c) ? origStat(g, c, which) : c.left && c.left[which === 'atk' ? 'batk' : 'bdef'] != null ? c.left[which === 'atk' ? 'batk' : 'bdef'] : which === 'atk' ? baseAtk(c) : baseDef(c);
// "the turn it is Summoned": Normal or Special Summoned (or Set) this turn, or Flip Summoned this turn
E.lib.summonedThisTurn = (g, c) => c.turnIn === g.turnNo || c.flipSumT === g.turnNo;
E.lib.isCardAct = isCardAct;   // a Spell/Trap Card activation (trigger-modeled Traps included)
E.lib.unaffBy = unaffBy;   // is face-up monster c unaffected by src's effect (controller by)?
E.lib.effsOf = effsOf;   // a card's effects, copied ones included (set c.flags.copyEffs = name to copy a monster's effects)
E.addScripts = (obj, format) => { const into = format && format !== 'edison' ? (FSCRIPTS[format] || (FSCRIPTS[format] = {})) : SCRIPTS; for (const k in obj) into[k] = obj[k]; };
E.format = () => FMT;
E.cards = () => CARDLIST;   // the card list E.init loaded (the computer re-inits with it plus its stand-ins)
E.SCRIPTS = SCRIPTS;
root.EdisonEngine = E;
E._internal = { dwText, stat, synCombos, activatable, fieldMons, monsOf, stOf, faceUp, isMon, isST, D, ssBatchFlush, resolveChain };
})(typeof window !== 'undefined' ? window : globalThis);
