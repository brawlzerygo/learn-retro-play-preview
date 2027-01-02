/* The YGOPro stand-in engine (2026-11-30, Zack approved the move to YGOPro; plan: notes/sessions/game-engine/YGOPRO_PLAN.md).
 From the outside this is our engine: the same E.newDuel / E.act / E.clone, the same duel object (g.p[i].hand, m, st, gy...,
 g.prompt {p, type, text, opts}, g.history, g.log, g.hooks events), so the game's screens, the computer (ai.js), Hints, the
 review and undo work unchanged. Inside, EDOPro's core (YGOPro, AGPL-3.0, through ocgcore-wasm) plays every rule and card.
 Players see no change: this is purely under the hood (Zack, 2026-11-30).

 Loading: data.js (YGO_DATA) and scripts-<fmt>.js (YGO_SCRIPTS) first, then E.boot(lib, mod) with the core from ocgcore-wasm
 (createCore({sync: true})) and its module of enums. Copies (E.clone) save and restore the core's memory (about 1 ms).
 Cards keep our ids (a Goat-era version reports the card it stands for), so card art, names and the computer's values are ours. */
(function (root) {
'use strict';
const E = {}; let LIB = null, M = null, MOD = null, BASE = null, ACTIVE = null;
let LUAOUT = null;
/* what the core said and where newDuel was when a start failed on some iPhones (R-1803, R-1806, 2026-12-14: "the rules core stopped (start)"
   with no message, even on a fresh duel host): the last few core error lines, the step inside newDuel and the core's memory size go with
   the crash note (E.coreInfo, read by worker.js), so the next report says what broke */
let STAGE = '', CORELOG = [];
E.coreInfo = () => { let mb = null; try { mb = Math.round(M.HEAPU8.length / 1048576); } catch (e) {} return { stage: STAGE, log: CORELOG.slice(-6), mb }; };   // E.why's probe: Debug.Message lines from a Lua query, caught here instead of logged
let FMT = 'edison', CARDLIST = [], BYID = new Map(), BYNAME = new Map();
// Perfect Circle ('pc', Jan 2008) plays the Goat rules: MODE_GOAT, GOAT_LUA and the Goat-era card versions (PERFECT_CIRCLE_RULES.md;
// game-engine OK 2026-12-04). Its script bundle scripts-pc.js already layers pc > Goat > Edison > stock (build.mjs).
const GOATLIKE = () => FMT === 'goat' || FMT === 'yk' || FMT === 'pc';
const GOAT1 = () => FMT === 'goat' || FMT === 'yk';   // Goat's rules without Perfect Circle's changes: Yugi Kaiba (May 2002) plays by them (YUGI_KAIBA_RULES.md)
const NOPRIO = () => FMT === 'redu' || FMT === 'hat';
const SUB5 = () => FMT === 'edison' || FMT === 'tengu';   // the formats whose rulings give Substep 5 its own chain (revision 34)
const XYZ = () => FMT === 'tengu' || FMT === 'redu' || FMT === 'hat';   // the formats with Xyz Monsters
const Y = () => root.YGO_DATA;
const LOC = { DECK: 1, HAND: 2, MZONE: 4, SZONE: 8, GRAVE: 16, REMOVED: 32, EXTRA: 64, OVERLAY: 128 };
const POS = { FUA: 1, FDA: 2, FUD: 4, FDD: 8 };
const R = { DESTROY: 0x1, RELEASE: 0x2, MATERIAL: 0x8, SUMMON: 0x10, BATTLE: 0x20, EFFECT: 0x40, COST: 0x80, DISCARD: 0x4000, RETURN: 0x20000, DRAW: 0x2000000 };
const TYPE = { MONSTER: 0x1, SPELL: 0x2, TRAP: 0x4, NORMAL: 0x10, EFFECT: 0x20, FUSION: 0x40, RITUAL: 0x80, SYNCHRO: 0x2000, TOKEN: 0x4000, FIELD: 0x80000 };
const PH = { 1: 'draw', 2: 'standby', 4: 'main1', 8: 'battle', 16: 'battle', 32: 'battle', 64: 'battle', 128: 'battle', 256: 'main2', 512: 'end' };
const PHNAME = { draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' };
// the core's "select" hints (system strings), the ones a prompt needs
// a script's own instruction (aux.Stringid: the card id times 2^20 plus the line), like Pineapple Blast's "Select the monster(s) to not destroy"
const cardHint = h => { const n = Number(h); return n >= 2 ** 20 ? ((Y().S || {})[Math.floor(n / 2 ** 20)] || [])[n % 2 ** 20] || '' : ''; };
const HINTMSG = { 573: 'Add to hand', 574: 'Send to the Graveyard', 1213: 'Yes', 1214: 'No', 19209662758913: 'Choose a card to discard', /* Ice Barrier discard costs (Brionac, Trishula...) use aux.Stringid(CARD_REVEALER_ICEBARRIER,1); unmapped it read "Choose a card" and a player took Brionac's second discard for a Deck search (R-1200, 2026-12-04) */
  500: 'Choose a monster to Tribute', 501: 'Choose a card to discard', 502: 'Choose a card to destroy', 503: 'Choose a card to banish',
  504: 'Choose a card to send to the GY', 505: 'Choose a card to return to the hand', 506: 'Choose a card to add to your hand', 507: 'Choose a card to return to the Deck',
  508: 'Choose a monster to Normal Summon', 509: 'Choose a monster to Special Summon', 510: 'Choose a card to Set', 511: 'Choose a Fusion Material',
  512: 'Choose a Synchro Material', 514: 'Choose a face-up card', 515: 'Choose a face-down card', 516: 'Choose an Attack Position monster', 517: 'Choose a Defense Position monster',
  518: 'Choose a card to equip', 520: 'Choose a monster to take control of', 521: 'Choose a monster to change position', 522: 'Choose a face-up Attack Position monster',
  523: 'Choose a face-up Defense Position monster', 524: 'Choose a face-down Attack Position monster', 525: 'Choose a face-down Defense Position monster',
  526: 'Choose a card to confirm', 527: 'Choose a card for the field', 529: 'Choose a card for its effect', 549: 'Choose the attack target', 550: 'Choose an effect to activate',
  551: 'Choose a target', 552: 'Choose a coin side', 60: 'Heads', 61: 'Tails', 553: 'Choose a number', 555: 'Choose a card to apply',
  70: 'Monster', 71: 'Spell', 72: 'Trap' };   // card types to declare (Vampire Lady...): they read "Option 1/2/3" before (a player's report R-1168, 2026-12-04)
const COST_HINTS = new Set([500, 501, 503, 504]);
/* removal hints (destroy, banish, send, bounce, take control): when the choice includes the opponent's cards on the field, the prompt
 is marked 'bad' like our engine's targets, so the computer's lookahead aims it at their cards (2026-12-01: weighing Black Luster
 Soldier's banish, it banished its own Jinzo, so it never banished Spirit Reaper) */
const BAD_HINTS = new Set([502, 503, 504, 505, 507, 520]);

/* ---------- data: our cards first, YGOPro's for anything else (tokens, the core's own cards) ---------- */
E.init = (cards, opts = {}) => { FMT = opts.format || 'edison'; CARDLIST = cards; BYID = new Map(cards.map(c => [String(c.id), c])); BYNAME = new Map(cards.map(c => [c.n, c])); GVBACK = null; };
E.format = () => FMT; E.cards = () => CARDLIST;
function ydata(code) { const d = Y().D[code]; if (!d) return null; return { alias: d[0], setcode: BigInt(d[1]), type: d[2], atk: d[3], def: d[4], level: d[5], race: d[6], attribute: d[7] }; }
let GVBACK = null;
function ourId(code) { // a Goat-era version or an alias stands for its card; tokens get a 'tok-' id
  if (code === STAND_MON) return 'unk-mon'; if (code === STAND_ST) return 'unk-st';
  if (BYID.has(String(code))) return code; const d = ydata(code);
  // a Goat-era version of an alternate-art id in our data (Mystic Tomato 83011278 plays as 504700142, whose alias is the original
  // 83011277, not in our list): back to our id, so its name isn't YGOPro's "Mystic Tomato (GOAT)" (2026-12-01, seen in a Hint)
  if (!GVBACK) { GVBACK = new Map(); for (const [k, v] of Object.entries(Y().goatVer || {})) if (BYID.has(String(k))) GVBACK.set(+v, +k); }
  if (GVBACK.has(+code)) return GVBACK.get(+code);
  if (d && d.alias && BYID.has(String(d.alias))) return d.alias;
  if (d && (d.type & TYPE.TOKEN)) { const ta = root.TOKEN_ART || {}; for (const [k, ids] of Object.entries(ta)) if (ids.includes(code)) return k; return 'tok-' + code; }
  // our list has a few cards under an id YGOPro doesn't know (Barrel Dragon: ours 81480461, YGOPro 81480460). codeFor() sends them
  // in by name, so map them back by name too, or the card has no data or art and shows blank (players' reports, 2026-12-04)
  const nm = Y().N[code], ours = nm && BYNAME.get(nm); if (ours && BYID.has(String(ours.id))) return +ours.id;
  return code;
}
const ATTR = { 1: 'EARTH', 2: 'WATER', 4: 'FIRE', 8: 'WIND', 16: 'LIGHT', 32: 'DARK', 64: 'DIVINE' };
const RACE = ['Warrior', 'Spellcaster', 'Fairy', 'Fiend', 'Zombie', 'Machine', 'Aqua', 'Pyro', 'Rock', 'Winged Beast', 'Plant', 'Insect', 'Thunder', 'Dragon', 'Beast', 'Beast-Warrior', 'Dinosaur', 'Fish', 'Sea Serpent', 'Reptile', 'Psychic', 'Divine-Beast'];
const tokData = new Map();
function D(c) {
  if (!c) return null; const id = c.id; const d = BYID.get(String(id)); if (d) return d;
  if (tokData.has(String(id))) return tokData.get(String(id));
  // a token or a card outside our list: built from YGOPro's record
  const code = typeof id === 'string' && id.startsWith('tok-') ? (+id.slice(4) || (root.TOKEN_ART && root.TOKEN_ART[id] ? root.TOKEN_ART[id][0] : 0)) : +c.code || +id;
  const y = ydata(code); if (!y) return null; let r = 0; while (r < 22 && !(Number(y.race) & (1 << r))) r++;
  const rec = { id, n: (Y().N[code] || 'Token'), k: y.type & TYPE.TOKEN ? 'token' : y.type & TYPE.MONSTER ? 'effect' : y.type & TYPE.SPELL ? 'spell' : 'trap', a: ATTR[y.attribute], r: RACE[r], lv: y.level & 0xff, atk: String(y.atk), def: String(y.def) };
  tokData.set(String(id), rec); return rec;
}
E.data = D; E.name = c => { const d = D(c); return d ? d.n : '?'; };
E.onField = c => !!c && (c.zone === 'm' || c.zone === 'st' || c.zone === 'fz');
/* the core sends ATK/DEF unsigned, and a "?" stat (Tragoedia, -2 in the card data) stays -2 while the monster is still being summoned,
 before its own effect applies: Tragoedia showed 4294967294 in the summon's response window (a player's report, 2026-12-02). Read it
 signed; a "?" counts as 0 until its effect gives it a value */
const stat = v => v == null ? null : Math.max(0, v | 0);
E.atk = (g, c) => c && c.zone === 'm' && c.atk != null ? c.atk : Math.max(0, parseInt((D(c) || {}).atk, 10) || 0);
E.def = (g, c) => c && c.zone === 'm' && c.def != null ? c.def : Math.max(0, parseInt((D(c) || {}).def, 10) || 0);
E.lv = c => { const d = D(c); return d?.k === 'xyz' ? 0 : XYZ() && c?.zone === 'm' && c.pos !== 'set' && c.currentLevel != null ? c.currentLevel : d?.lv || 0; };
E.rank = c => { const d = D(c); return d?.k === 'xyz' ? d.lv : 0; };
E.scripted = n => { const d = BYNAME.get(n); if (!d) return false; if (d.k === 'normal' || d.k === 'token') return true; const S = (root.YGO_SCRIPTS || {})[FMT] || {}; const nc = ydata(+d.id) ? +d.id : byNameCode(d); const gv = Y().goatVer[d.id] || Y().goatVer[nc], y = ydata(nc), al = y && y.alias; return !!(nc && (S[`c${nc}.lua`] || (al && S[`c${al}.lua`]) || (gv && S[`c${gv}.lua`]))); };

/* ---------- the core and its memory ---------- */
// any call into the core may write memory: ZT (everything from ZT up is known zero) is then unknown again
/* Edison rules written in Lua, loaded into every Edison duel from revision 3 (edisonformat.net rules compendium, 2026-12-01).
   It runs after utility.lua and before any card is created, so it can replace shared helpers every card script uses. */
// REDU and HAT, after EDISON_LUA: a Spirit monster whose End Phase return has its activation negated (Light and Darkness Dragon) activates
// it again (rulings archive, HAT; found by the HAT card tests, 2026-12-21)
const LATER_LUA = `
local spiritTarget=Spirit.MandatoryReturnTarget
Spirit.MandatoryReturnTarget=function(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return spiritTarget(e,tp,eg,ep,ev,re,r,rp,chk) end
  spiritTarget(e,tp,eg,ep,ev,re,r,rp,chk)
  local c=e:GetHandler()
  local e1=Effect.CreateEffect(c) e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS) e1:SetCode(EVENT_CHAIN_NEGATED)
  e1:SetOperation(function(_,_,_,_,_,ne)
    if ne==e and c:IsLocation(LOCATION_MZONE) and c:IsFaceup() then c:RegisterFlagEffect(FLAG_SPIRIT_RETURN,RESETS_STANDARD_PHASE_END,0,1) end
  end)
  e1:SetReset(RESET_CHAIN) Duel.RegisterEffect(e1,tp)
end
`;
const EDISON_LUA = `
-- Paying Life Points: you can't pay a cost that would leave you at 0 (no Brain Control at 800 LP)
local e=Effect.GlobalEffect() e:SetType(EFFECT_TYPE_FIELD) e:SetCode(EFFECT_LPCOST_CHANGE) e:SetProperty(EFFECT_FLAG_PLAYER_TARGET) e:SetTargetRange(1,1)
e:SetValue(function(e,re,rp,val) if val>=Duel.GetLP(rp) then return Duel.GetLP(rp)+1 end return val end) Duel.RegisterEffect(e,0)
-- Union Monsters: one Union per monster and summoned from the Spell/Trap Zone in Attack Position (the old Union rules); only six
-- Unions also protect from card effects, the rest only from battle; no "destroy this card instead" when the Union is destroyed too
local EFFECT_UNIONS={[67159705]=true,[23265594]=true,[42940404]=true,[78349103]=true,[31768112]=true,[65685470]=true,[47228077]=true,[84313685]=true}
local addUnion=Auxiliary.AddUnionProcedure
Auxiliary.AddUnionProcedure=function(c,f,oldequip,oldprotect)
  return addUnion(c,f,true,not EFFECT_UNIONS[c:GetOriginalCode()])
end
local unionReplace=Auxiliary.UnionReplace
Auxiliary.UnionReplace=function(oldrule)
  local f=unionReplace(oldrule)
  return function(e,re,r,rp) if e:GetHandler():IsStatus(STATUS_DESTROY_CONFIRMED) then return false end return f(e,re,r,rp) end
end
`;
/* Helpers for our Edison card scripts (scripts/edison/), loaded into every Edison duel (not a rules change, so not gated on the
   revision: the scripts that call them already load in every Edison duel). edison-engine, 2026-12-01. */
const EDISON_HELPERS_LUA = `
-- Summoning more monsters than you have zones for (the 2010 rulings: Gladiator Beast Secutor, Wolf in Sheep's Clothing; YGOPro's core
-- already does this for one Duel.SpecialSummon of a group, e.g. Forgotten Temple of the Deep): the player picks which ones fill the open
-- zones and the rest go to the Graveyard, destroyed when the card's ruling says so. Returns the group to Special Summon.
function Auxiliary.EdisonZoneOverflow(tp,g,destroy,ft)
  ft=ft or Duel.GetLocationCount(tp,LOCATION_MZONE)
  if ft<0 then ft=0 end
  if #g<=ft then return g end
  local sg=Group.CreateGroup()
  if ft>0 then Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_SPSUMMON) sg=g:Select(tp,ft,ft,nil) end
  local rest=g:Clone() rest:Sub(sg)
  if destroy then Duel.Destroy(rest,REASON_EFFECT) else Duel.SendtoGrave(rest,REASON_EFFECT) end
  return sg
end
`;
/* Goat rules written in Lua, loaded into every Goat duel from revision 3 (goatformat.com Basic Mechanics, read 2026-12-01; record in
   GOAT_RULES.md). Like EDISON_LUA it runs after utility.lua and before any card is created. */
/* revision 9, both formats: a negated equip Spell doesn't equip (R-1624, goat-engine's fix, 2026-12-12). Equip activations carry
 EFFECT_FLAG_CONTINUOUS_TARGET and the core runs their operation even when the effect was negated (Silent Swordsman LV3 vs Snatch Steal or
 Axe of Despair); now the equip is skipped and the core sends the unequipped Spell to the GY. Equips with their own operation (Premature
 Burial) aren't covered. Guard equip-negated.mjs. */
const SHARED_LUA9 = `
local eqop=Auxiliary.EquipOperation
Auxiliary.EquipOperation=function(op) local f=eqop(op) return function(e,tp,eg,ep,ev,re,r,rp) if Duel.GetChainInfo(0,CHAININFO_DISABLE_REASON) then return end return f(e,tp,eg,ep,ev,re,r,rp) end end
`;
/* Revision 28, every format (R-2968, a player's report 2026-12-29, HAT): Bujingi Turtle negated Fiendish Chain's effect, but the Trap stayed on the
 field and still held Bujin Yamato. The core library ties a Continuous Trap to its monster right after its Chain Link resolves and never looked
 at whether that link was negated. Now a negated one stays with no monster and does nothing: Fiendish Chain, Spellbinding Circle, Shadow Spell,
 Nightmare Wheel, Safe Zone, Rare Metalmorph and the rest that use the same helper. Guard tests/rev28-negated-hold.mjs. */
const SHARED_LUA28 = `
LR_REV28=true
local ptcon=Auxiliary.PersistentTgCon
Auxiliary.PersistentTgCon=function(e,tp,eg,ep,ev,re,r,rp) return ptcon(e,tp,eg,ep,ev,re,r,rp) and not Duel.GetChainInfo(ev,CHAININFO_DISABLE_REASON) end
`;
/* Revision 31, every format (a player's report R-3077, 2026-12-30, Goat): Zombyra the Dark was turned face-down by Tsukuyomi on the same chain, before its own ATK
 loss resolved, and stayed at 1900 after it was flipped up. Its ruling: turned face-down, its ATK is 2100 again. Berserk Dragon and about 35 more scripts also give
 their ATK or DEF change without looking. A face-down monster on the field takes no ATK or DEF change
 from its own effect. Other cards are left alone: Stronghold Guardian raises a Set monster's DEF on purpose (found in saved HAT duels). Guard tests/rev31-face-down-atk.mjs. */
const SHARED_LUA31 = `
LR_REV31=true
local LR_AD={}
for _,k in ipairs({EFFECT_UPDATE_ATTACK,EFFECT_SET_ATTACK,EFFECT_SET_ATTACK_FINAL,EFFECT_SET_BASE_ATTACK,EFFECT_UPDATE_DEFENSE,EFFECT_SET_DEFENSE,EFFECT_SET_DEFENSE_FINAL,EFFECT_SET_BASE_DEFENSE,EFFECT_SWAP_AD,EFFECT_SWAP_BASE_AD,EFFECT_SWAP_ATTACK_FINAL,EFFECT_SWAP_DEFENSE_FINAL}) do LR_AD[k]=true end
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  if LR_AD[e:GetCode()] and e:GetType()==EFFECT_TYPE_SINGLE and e:GetOwner()==c and c:IsLocation(LOCATION_MZONE) and c:IsFacedown() then return 0 end
  return lrReg(c,e,...)
end
`;
/* Revision 35, Goat only (a player's report R-3225, 2026-12-31): while a Spell or Trap with an upkeep is negated, its controller isn't asked to pay and it isn't
   destroyed for not paying. Goat ruling on Messenger of Peace (12/08/03): no payment while Spell Canceller or Imperial Order is applying; Imperial Order under Jinzo
   is the same case. From Perfect Circle on, the rulings say a maintenance cost isn't negated. Goat's monsters (Archfiends) keep theirs: no dated Goat ruling.
   Guard tests/rev35-upkeep.mjs. */
const GOAT_LUA35 = `
local LR_UP={[61740673]=1,[44656491]=1,[22359980]=1,[504700032]=1,[21598948]=1,[92394653]=1,[296499]=1,[82432018]=1,[99173029]=1}
local reg35=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  local k=e:GetCode()
  if LR_UP[c:GetOriginalCode()] and (k==EVENT_PHASE+PHASE_STANDBY or k==EVENT_PHASE+PHASE_END) and e:GetOwner()==c and e:IsHasType(EFFECT_TYPE_FIELD) and e:IsHasType(EFFECT_TYPE_CONTINUOUS) and e:IsHasProperty(EFFECT_FLAG_CANNOT_DISABLE) then
    local cd=e:GetCondition()
    e:SetCondition(function(e,...) return not e:GetHandler():IsDisabled() and (not cd or cd(e,...)) end)
  end
  return reg35(c,e,...)
end
`;
/* Revision 32 (three players' reports, 2026-12-31). Guard tests/rev32-dec31.mjs.
 1. Edison and later, and Perfect Circle: a cost that sends cards from the Deck to the Graveyard can't be paid while they would be banished instead (Macro Cosmos, Dimensional
    Fissure, Banisher of the Radiance). The core's own check lets it through when the cards can be banished. Card Trooper already looked at every card in the Deck
    (its ruling: even a known top card doesn't matter); now every such cost does (Charge of the Light Brigade, Hidden Armory, Celestia, R-3133).
 2. A monster destroyed by battle: its own "leaves the field" effect and another card's "destroyed by battle" effect meet the same moment, so their controller orders them (Absolute
    Zero destroyed by a monster holding its controller's Armory Arm, R-3113). The core gives the two events different numbers and takes the first by itself. Only when
    that player has a face-up card with such an effect; everything else keeps its order.
 3. Ultimate Offering, in its own script (R-3105). */
const SHARED_LUA32 = `
LR_REV32=true
local mill=Duel.IsPlayerCanDiscardDeckAsCost
Duel.IsPlayerCanDiscardDeckAsCost=function(tp,ct) return mill(tp,ct) and not Duel.GetFieldGroup(tp,LOCATION_DECK,0):IsExists(function(c) return not c:IsAbleToGraveAsCost() end,1,nil) end
local LR_BD={}
local function bdOwn(tp) return Duel.IsExistingMatchingCard(function(c) return c:IsFaceup() and LR_BD[c:GetOriginalCode()] end,tp,LOCATION_ONFIELD,0,1,nil) end
local function byBattle(c) return c:IsReason(REASON_BATTLE) and c:IsReason(REASON_DESTROY) end
local reg32=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  local t,k=e:GetType(),e:GetCode()
  if (t&(EFFECT_TYPE_TRIGGER_F|EFFECT_TYPE_TRIGGER_O))~=0 then
    if k==EVENT_BATTLE_DESTROYED and (t&EFFECT_TYPE_FIELD)~=0 then LR_BD[c:GetOriginalCode()]=true end
    if k==EVENT_LEAVE_FIELD and (t&EFFECT_TYPE_SINGLE)~=0 and e:GetOwner()==c and c:IsOriginalType(TYPE_MONSTER) then
      local con=e:GetCondition()
      local b=e:Clone()
      b:SetCode(EVENT_BATTLE_DESTROYED)
      b:SetCondition(function(x,tp,...) return byBattle(x:GetHandler()) and bdOwn(tp) and (not con or con(x,tp,...)) end)
      e:SetCondition(function(x,tp,...) return not (byBattle(x:GetHandler()) and bdOwn(tp)) and (not con or con(x,tp,...)) end)
      reg32(c,b,...)
    end
  end
  return reg32(c,e,...)
end
`;
/* Revision 30, Edison and later (a player's report R-3010, 2026-12-30): Destiny HERO - Plasma wasn't offered with Treeborn Frog and two of the opponent's
 monsters chosen by two Soul Exchanges. The core counts one such monster at most toward a Tribute that isn't a Normal Summon. Rulings of Soul Exchange: two
 copies can take two monsters, for any card that needs a Tribute. With two or more chosen, the core is asked for the opponent's monsters too, and only the
 chosen ones pass; using them stays optional. ReleaseCostFilter does the same for costs. Guard tests/rev30-soul-exchange.mjs. */
const SHARED_LUA30 = `
LR_REV30=true
local SE=68005187
local function chosen(c,tp) return c:IsControler(1-tp) and c:IsLocation(LOCATION_MZONE) and c:GetFlagEffect(SE)>0 end
local function two(tp) return Duel.GetMatchingGroupCount(function(c) return c:IsFaceup() and chosen(c,tp) end,tp,0,LOCATION_MZONE,nil)>1 end
local function only(f,tp) return function(c,...) return (c:IsControler(tp) or chosen(c,tp)) and (not f or f(c,...)) end end
for _,nm in ipairs({'CheckReleaseGroup','CheckReleaseGroupEx'}) do local real=Duel[nm]
  Duel[nm]=function(tp,f,ct,a,...)
    if not two(tp) then return real(tp,f,ct,a,...) end
    if type(a)~='boolean' then return real(tp,only(f,tp),ct,nm=='CheckReleaseGroupEx',ct,false,nil,tp,0xff,true,a,...) end
    local max,field,to,top,zone,_,ex=...
    return real(tp,only(f,tp),ct,a,max or ct,field or false,to,top or tp,zone or 0xff,true,ex,select(8,...))
  end end
for _,nm in ipairs({'SelectReleaseGroup','SelectReleaseGroupEx'}) do local real=Duel[nm]
  Duel[nm]=function(tp,f,min,max,a,...)
    if not two(tp) then return real(tp,f,min,max,a,...) end
    if type(a)~='boolean' then return real(tp,only(f,tp),min,max,nm=='SelectReleaseGroupEx',false,false,nil,tp,0xff,true,a,...) end
    local cancel,field,to,top,zone,_,ex=...
    return real(tp,only(f,tp),min,max,a,cancel or false,field or false,to,top or tp,zone or 0xff,true,ex,select(8,...))
  end end
local cost=Auxiliary.ReleaseCostFilter
Auxiliary.ReleaseCostFilter=function(c,tp) return chosen(c,tp) or cost(c,tp) end
`;
/* Replay compatibility ONLY. Revision 11 restores the core's owner prompt and attribution.
   GoatFormat rulings6 (Pyramid Turtle, Creature Swap) and rulings7 (Sangan), R-1979.
   Historical revision 10, every format: a monster you control but don't own that leaves the field (sent to the GY, destroyed, banished) has its
 "when this card is sent / destroyed / leaves" trigger activated by you, the player who controlled it, not its owner (a player's report
 R-1920, 2026-12-17, Goat: the player's Amazoness Chain Master took Shining Angel from the computer's hand, it was destroyed in battle
 and the computer summoned from its Deck; the period ruling is Change of Heart on Sangan: the controller searches). The core hands a
 Graveyard trigger to the card's owner, so each such trigger gets a twin: a continuous effect on the same event raises a private event
 with the previous controller as event player, and the twin (EFFECT_FLAG_EVENT_PLAYER) answers it; the original skips that case.
 Guard ctrl-trigger.mjs. */
const SHARED_LUA10 = `
local LR_LEAVE={[EVENT_TO_GRAVE]=true,[EVENT_BATTLE_DESTROYED]=true,[EVENT_DESTROYED]=true,[EVENT_LEAVE_FIELD]=true,[EVENT_REMOVE]=true}
local LR_N=0
local function lrStolen(c) return c:IsPreviousLocation(LOCATION_ONFIELD) and c:GetPreviousControler()~=c:GetOwner() end
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  local ty=e:GetType()
  if e:GetOwner()==c and ty&EFFECT_TYPE_SINGLE~=0 and ty&(EFFECT_TYPE_TRIGGER_O|EFFECT_TYPE_TRIGGER_F)~=0 and LR_LEAVE[e:GetCode()] and not e:IsHasProperty(EFFECT_FLAG_EVENT_PLAYER) then
    LR_N=LR_N+1 local ev=EVENT_CUSTOM+0x0C000000+LR_N local cond=e:GetCondition()
    local t=e:Clone()
    e:SetCondition(function(e2,tp,eg,ep,ev2,re,r,rp,...) if lrStolen(e2:GetHandler()) then return false end return not cond or cond(e2,tp,eg,ep,ev2,re,r,rp,...) end)
    t:SetCode(ev) t:SetProperty(t:GetProperty()|EFFECT_FLAG_EVENT_PLAYER)
    local raise=Effect.CreateEffect(c) raise:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS) raise:SetCode(e:GetCode())
    raise:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_UNCOPYABLE)
    raise:SetOperation(function(e2,tp,eg,ep,ev2,re,r,rp) local h=e2:GetHandler() if lrStolen(h) then Duel.RaiseSingleEvent(h,ev,re,r,rp,h:GetPreviousControler(),ev2) end end)
    local r1=lrReg(c,e,...) lrReg(c,t,...) lrReg(c,raise,...) return r1
  end
  return lrReg(c,e,...)
end
`;
/* revision 14, Edison and the formats built on it (a player's report, R-2343, 2026-12-23): a monster that stops Special Summons and loses a
   battle keeps stopping them through Substep 5, so Tragoedia can't be activated by that battle's damage; it stops in Substep 6 (Edison rulings of
   Fossil Dyna Pachycephalo, Koa'ki Meiru Drago, Vanity's Fiend and Ruler, Archlord Kristya, Jowgen and the Barrier Statues). The core turns
   a monster's continuous effects off as soon as it is marked destroyed, and it answers Substeps 5 and 6 in one window here. So each such lock
   gets a stand-in for each player that applies only while its monster is marked, and only to an effect set off by battle damage (Substep 5).
   Effects of Substep 6 (after damage calculation, flipped by the battle) are free of it, as before. Guard battle-lock.mjs. */
const EDISON_LUA14 = `
LR_REV14=true   -- card scripts that changed with revision 14 look at this (Black Rose Dragon, R-2349)
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  local r=lrReg(c,e,...)
  if e:GetCode()==EFFECT_CANNOT_SPECIAL_SUMMON and e:GetType()&EFFECT_TYPE_FIELD~=0 and e:GetRange()&LOCATION_MZONE~=0 and e:IsHasProperty(EFFECT_FLAG_PLAYER_TARGET) then
    local s,o=e:GetTargetRange() local cond,tg=e:GetCondition(),e:GetTarget()
    for p=0,1 do
      local t=Effect.CreateEffect(c) t:SetType(EFFECT_TYPE_FIELD) t:SetCode(EFFECT_CANNOT_SPECIAL_SUMMON) t:SetProperty(EFFECT_FLAG_PLAYER_TARGET) t:SetTargetRange(1,0)
      t:SetCondition(function()
        if not c:IsStatus(STATUS_BATTLE_DESTROYED) or not c:IsLocation(LOCATION_MZONE) or not c:IsFaceup() or c:IsDisabled() then return false end
        if (c:IsControler(p) and s or o)==0 then return false end
        return not cond or cond(e)
      end)
      t:SetTarget(function(_,sc,sump,st,pos,top,se,...)
        if not se or se:GetCode()~=EVENT_BATTLE_DAMAGE then return false end
        return not tg or tg(e,sc,sump,st,pos,top,se,...)
      end)
      Duel.RegisterEffect(t,p)
    end
  end
  return r
end
`;
/* revision 15, every format (a player's report, R-2369, 2026-12-23): a monster that goes to Defense Position after it attacks, and then can't change
   its position until the end of your next turn, is held there by its own effect, so negating it (Skill Drain) lifts the hold (rulings of
   Goblin Attack Force: Skill Drain activated on your next turn lets you change it back). The stock scripts mark the hold as one that can't
   be negated. The hold comes back if the negation ends in time. The list is the monsters with that same clause; Lyla and Dark Zebra aren't on it, because
   their hold is left by an effect that has already resolved. Guard position-hold.mjs, which also finds a new card with the clause. */
const SHARED_LUA15 = `
LR_REV15=true   -- card scripts that changed with revision 15 look at this (Phantom of Chaos R-2362, Ryu Senshi)
local LR_HOLD={78658564,15270885,73698349,85306040,66707058,43191636,84173492,80885324,82324312,18960169,69831560,34251483}
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  if e:GetCode()==EFFECT_CANNOT_CHANGE_POSITION and e:GetType()==EFFECT_TYPE_SINGLE and e:GetOwner()==c and c:IsCode(table.unpack(LR_HOLD)) then
    e:SetProperty(e:GetProperty()&~EFFECT_FLAG_CANNOT_DISABLE)
  end
  return lrReg(c,e,...)
end
`;
/* revision 26, every format (a player's report, R-2849, 2026-12-28, Goat): Dark Balter the Terrible destroyed Sinister Serpent in battle, which negates its effects
   in the Graveyard. The core still offered it each Standby Phase, the negated effect left it there, and it was offered again without end. The rulings
   (Sinister Serpent: "you cannot activate its effect ... during your next SP, or any subsequent SP"; Dark Ruler Ha Des names Treeborn Frog with it):
   an optional phase effect in the Graveyard with no limit can't be activated while its card's effects are negated there. Guard rev26-negated-gy.mjs. */
const SHARED_LUA26 = `
LR_REV26=true
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  if e:GetOwner()==c and e:GetType()&EFFECT_TYPE_FIELD~=0 and e:GetType()&EFFECT_TYPE_TRIGGER_O~=0 and e:GetCode()&0xf000==EVENT_PHASE and e:GetRange()&LOCATION_GRAVE~=0 and e:GetCountLimit()==0 then
    local cond=e:GetCondition()
    e:SetCondition(function(e2,...)
      local h=e2:GetHandler()
      if h:IsLocation(LOCATION_GRAVE) and h:IsHasEffect(EFFECT_DISABLE_EFFECT) then return false end
      return not cond or cond(e2,...)
    end)
  end
  return lrReg(c,e,...)
end
`;
const GOAT_LUA = `
-- Rule 16, Killing Yourself to Live: a Life Point cost (or maintenance cost) equal to your LP can't be paid; maintenance cards are
-- destroyed instead (Terrorking Archfiend at 800). Chain Energy's 500 is the one exception (its Goat script checks LP itself)
local e=Effect.GlobalEffect() e:SetType(EFFECT_TYPE_FIELD) e:SetCode(EFFECT_LPCOST_CHANGE) e:SetProperty(EFFECT_FLAG_PLAYER_TARGET) e:SetTargetRange(1,1)
e:SetValue(function(e,re,rp,val) if val>=Duel.GetLP(rp) then return Duel.GetLP(rp)+1 end return val end) Duel.RegisterEffect(e,0)
-- Rule 16: an effect that draws can be activated even if it would deck a player out (Pot of Greed with 1 card left; Empty Jar)
local canDraw=Duel.IsPlayerCanDraw
Duel.IsPlayerCanDraw=function(p,ct) return canDraw(p) end
-- Rule 18, State of the Unions: one Union per monster, and only Heavy Mech Support Platform also protects from card effects
local addUnion=Auxiliary.AddUnionProcedure
Auxiliary.AddUnionProcedure=function(c,f,oldequip,oldprotect)
  -- LR_SPIRIT_UNION: Perfect Circle from revision 33 (PC_LUA33)
  return addUnion(c,f,true,c:GetOriginalCode()~=23265594 and not (LR_SPIRIT_UNION and c:GetOriginalCode()==65685470))
end
`;
/* Revision 33, Perfect Circle only (a player's report R-3139, 2026-12-31): Spirit of the Six Samurai (2007) is destroyed in place of its
   monster by card effects too ("If the equipped monster would be destroyed"). Perfect Circle plays Goat's Union rule, where only Heavy Mech
   Support Platform does that. When one effect destroys both cards, Spirit doesn't protect (its period rulings). Guard: tests/rev33-spirit.mjs */
const PC_LUA33 = `
LR_SPIRIT_UNION=true
local unionReplace=Auxiliary.UnionReplace
Auxiliary.UnionReplace=function(oldrule)
  local f=unionReplace(oldrule)
  return function(e,re,r,rp)
    local c=e:GetHandler()
    if c:GetOriginalCode()==65685470 and c:IsStatus(STATUS_DESTROY_CONFIRMED) then return false end
    return f(e,re,r,rp)
  end
end
`;
/* Revision 34, Edison and Tengu (a player's report R-3106, 2026-12-31): Substep 5 of the Damage Step, right after damage calculation, is its own
   moment. Effects that trigger on battle damage (Airknight Parshath, Don Zaloog, Tragoedia) and "after damage calculation" ones ruled to that
   step (Gemini Soldier, Armed Sea Hunter) start and resolve a chain there, before Flip effects and D.D. Warrior Lady start theirs in Substep 6.
   Before, both substeps shared one chain. The core has the step behind its duel option 0x08, but that option also drops the open moment at
   the start of the Damage Step, so subStep5 turns it on only from damage calculation (hint 42, where the core always stops for an answer) until the
   next moment (45, 43 or 44). Option address: findOpt. The Lua moves the two cards from EVENT_BATTLED (Substep 6). Guard: tests/rev34-substep5.mjs */
const SHARED_LUA34 = `
local LR_SUB5={[68366996]=true,[20470500]=true}
local lrReg=Card.RegisterEffect
Card.RegisterEffect=function(c,e,...)
  if e:GetCode()==EVENT_BATTLED and LR_SUB5[e:GetOwner():GetOriginalCode()] then
    local id=e:GetOwner():GetOriginalCode() local ev,once=EVENT_CUSTOM+id,34000000   -- once: its own number (a flag shares its number range with custom events)
    e:SetCode(ev) e:SetProperty(e:GetProperty()|EFFECT_FLAG_DAMAGE_STEP)
    local t=Effect.CreateEffect(c) t:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS) t:SetCode(EVENT_ADJUST) t:SetRange(LOCATION_MZONE)
    t:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
    t:SetCondition(function(te)
      local h=te:GetHandler()
      return Duel.IsPhase(PHASE_DAMAGE) and Duel.IsDamageCalculated() and h:GetFlagEffect(once)==0 and (Duel.GetAttacker()==h or Duel.GetAttackTarget()==h)
    end)
    t:SetOperation(function(te,tp)
      local h=te:GetHandler() h:RegisterFlagEffect(once,RESET_PHASE|PHASE_DAMAGE,0,1) Duel.RaiseSingleEvent(h,ev,te,0,tp,tp,0)
    end)
    lrReg(c,t)
  end
  return lrReg(c,e,...)
end
`;
const SIXSTEP = 8;
// where the core keeps this duel's options: the one place holding them that the core itself reads (asked through Lua)
function findOpt(g, mode) {
  const lo = Number(mode & 0xffffffffn) | 0, hi = Number(mode >> 32n) | 0, V = new Int32Array(heap().buffer), end = used() >> 2, found = [];
  for (let i = 0; i < end; i += 2) if (V[i] === lo && V[i + 1] === hi) found.push(i);
  const asks = () => { LUAOUT = []; try { LIB.loadScript(g.h, 'lr-opt.lua', `Debug.Message(Duel.IsDuelType(${SIXSTEP}) and 'on' or 'off')`); return LUAOUT.some(x => /\bon\b/.test(x)); } finally { LUAOUT = null; } };
  for (const i of found) { let W = new Int32Array(heap().buffer); W[i] = lo | SIXSTEP; const on = asks(); W = new Int32Array(heap().buffer); W[i] = lo; if (on) return i * 4; }
  return 0;   // not found: this duel keeps the old order instead of stopping
}
function subStep5(g, msgs) {
  let on = null; for (const m of msgs) if (T()[m.type] === 'HINT' && m.hint_type === 1) { const h = Number(m.hint); if (h === 42) on = true; else if (h >= 40 && h <= 45) on = false; } else if (T()[m.type] === 'DAMAGE_STEP_END') on = false;
  if (on == null) return; const V = new Int32Array(heap().buffer), i = g.optAt >> 2; V[i] = on ? V[i] | SIXSTEP : V[i] & ~SIXSTEP;
}
E.boot = (lib, mod) => { MOD = mod; M = lib[mod.OcgCoreInternal].module; LIB = new Proxy(lib, { get: (t, k) => { const v = t[k]; return typeof v === 'function' ? (...a) => { ZT = -1; return v.apply(t, a); } : v; } }); TOP = 0; BASE = snap(); TOP = findTop(); };
E.ready = () => !!LIB;
const heap = () => M.HEAPU8;
/* a copy of the core's memory holds only the part in use (2026-12-01): the core has 16 MB but a duel uses about 2.5 MB, and every
 copy was the whole 16 MB (each E.act and each of the computer's tries), which ran phones out of memory and closed the game.
 Everything above the last non-zero byte is zero, so the short copy plus zeros (load) is the same memory, byte for byte. */
let ZT = -1; // -1: unknown
/* Where the core's own data ends, read instead of searched for (a player's report R-2761, 2026-12-27: the computer took 2 minutes a turn on a phone).
 Looking back from the end of the 16 MB for the last byte in use was 63% of the computer's thinking time: every move of every line it tries copies the
 memory. The core's allocator keeps that end itself (sbrk's break); nothing is ever written above it. findTop finds that number once at the start with
 two trial allocations, then puts the memory back; if it isn't clearly there, TOP stays 0 and used() searches as before. Guard: tests/core-memory.mjs. */
let TOP = 0;
function findTop() {
  try {
    const cells = () => new Int32Array(heap().buffer, 0, heap().length >> 2); let c = null;
    for (const n of [300000, 700000]) {
      const p = M._malloc(n), V = cells(), lim = c ? c.length : p >> 2, out = [];
      for (let j = 0; j < lim; j++) { const i = c ? c[j] : j; if (V[i] >= p + n && V[i] < p + n + 65536 && V[i] <= heap().length) out.push(i); }
      c = out;
    }
    ZT = -1; load(BASE); const V = cells(), end = BASE.length;
    for (const i of c) if (V[i] >= end && V[i] < end + 65536) return i * 4;   // the lowest one is the allocator's own; the others are copies of it
  } catch (e) { try { ZT = -1; load(BASE); } catch (x) {} }
  return 0;
}
E._top = v => { if (v !== undefined) TOP = v; return TOP; };   // tests only
function used() {
  const H = heap(), V = new Int32Array(H.buffer, H.byteOffset, H.length >> 2);
  if (TOP) { const t = V[TOP >> 2]; if (t >= BASE.length && t <= H.length) return ZT = t; }
  let i = V.length - 8; while (i > 0 && (V[i] | V[i + 1] | V[i + 2] | V[i + 3] | V[i + 4] | V[i + 5] | V[i + 6] | V[i + 7]) === 0) i -= 8;
  i += 7; while (i > 0 && V[i] === 0) i--;
  return ZT = (i + 1) * 4;
}
E._mem = () => ({ top: TOP ? new Int32Array(heap().buffer)[TOP >> 2] : 0, scan() { const t = TOP, z = ZT; TOP = 0; const n = used(); TOP = t; ZT = z; return n; } });   // tests only
function snap() { const n = used(); return heap().slice(0, n); }
function save(g) { if (g.dirty) { g.mem = snap(); g.dirty = false; } }
// a short-lived copy (put back only if YGOPro refuses an answer, or after looking ahead at attack targets): one reused buffer each,
// so a move makes no new memory for the phone to clean up (a copy still in use falls back to a new one)
const KEEP = {};
function snapKeep(slot) {
  const b = KEEP[slot]; if (b && b.busy) return { mem: snap(), done() {} };
  const n = used(), H = heap(); let buf = b && b.buf; if (!buf || buf.length < n) buf = new Uint8Array(Math.min(H.length, Math.ceil(n * 1.25 / 65536) * 65536));
  buf.set(H.subarray(0, n)); const k = KEEP[slot] = { buf, busy: true, mem: buf.subarray(0, n), done() { k.busy = false; } }; return k;
}
function use(g) {
  if (ACTIVE === g) return; if (ACTIVE && ACTIVE.dirty) save(ACTIVE);
  load(g.mem); ACTIVE = g;
}
function load(mem) {
  let H = heap(); if (mem.length > H.length) { M.wasmMemory ? M.wasmMemory.grow(Math.ceil((mem.length - H.length) / 65536)) : null; H = heap(); }
  const z = ZT >= 0 ? ZT : TOP ? used() : H.length; H.set(mem); if (z > mem.length) H.fill(0, mem.length, z); ZT = mem.length;
}
const STAND_LUA = 'local s,id=GetID()\nfunction s.initial_effect(c) end\n';
function scriptReader(name) { if (name === 'c999999901.lua' || name === 'c999999902.lua') return STAND_LUA; const S = (root.YGO_SCRIPTS || {})[FMT] || {}; if (name in S) return S[name]; return null; }
// stand-ins for cards the computer can't see (its copies only, see E.hide): a plain 1000/1200 monster and a Trap that does nothing,
// the same stand-ins our engine used ('unk-mon', 'unk-st')
const STAND_MON = 999999901, STAND_ST = 999999902;
function cardReader(code) {
  if (code === STAND_MON) return { code, alias: 0, setcodes: [], type: TYPE.MONSTER | TYPE.NORMAL, level: 4, attribute: 1, race: 1n, attack: 1000, defense: 1200, lscale: 0, rscale: 0, link_marker: 0 };
  if (code === STAND_ST) return { code, alias: 0, setcodes: [], type: TYPE.TRAP, level: 0, attribute: 0, race: 0n, attack: 0, defense: 0, lscale: 0, rscale: 0, link_marker: 0 };
  const d = ydata(code); if (!d) return null; const lv = d.level;
  const sc = []; for (let i = 0n; i < 4n; i++) { const v = Number((d.setcode >> (16n * i)) & 0xffffn); if (v) sc.push(v); }
  return { code, alias: d.alias, setcodes: sc, type: d.type, level: lv & 0xff, attribute: d.attribute, race: BigInt(d.race), attack: d.atk, defense: d.def, lscale: (lv >> 24) & 0xff, rscale: (lv >> 16) & 0xff, link_marker: 0 };
}

/* ---------- a duel ---------- */
let U = 1;
const newCard = (g, code, owner) => ({ u: g.nextU++, code, id: ourId(code), zone: 'deck', pos: null, ctrl: owner, owner, turnIn: 0, flags: {}, mods: [] });
/* Zones a card has blocked right now (Ojama King, Ojama Knight, Ground Collapse; a player's idea, 2026-12-25), from YGOPro's own list, so
 no card names are needed: { m: [zones], st: [zones] } for that seat, or null when nothing is blocked. For the board only. Guard blocked-zones.mjs. */
E.blocked = (g, p) => { const b = (g.noZone || 0) >>> (coreOf(g, p) ? 16 : 0), at = k => [0, 1, 2, 3, 4].filter(i => b & (1 << (i + k))), m = at(0), st = at(8); return m.length || st.length ? { m, st } : null; };
function seatOf(g, q) { return q ^ g.swap; } function coreOf(g, p) { return p ^ g.swap; }
const ZONES = ['deck', 'hand', 'gy', 'ban', 'extra'];
function emptyP(name, deckName) { return { lp: 8000, name, deckName, hand: [], deck: [], extra: [], gy: [], ban: [], m: [null, null, null, null, null], st: [null, null, null, null, null], fz: null }; }
E.newDuel = function (cfg) {
  if (!LIB) throw new Error('YGOPro core not loaded (E.boot)');
  STAGE = 'reset'; CORELOG = [];
  if (ACTIVE && ACTIVE.dirty) save(ACTIVE);
  load(BASE); ACTIVE = null;   // each duel lives alone in the core's memory, so copies stay small
  /* yv: the stand-in's rules revision a duel was played under, saved with it (like standbyWin), so a saved duel replays with the same
   questions in the same order. 1 = 1.84 as released. 2 (2026-12-01): the Damage Step window for the attacker too (Honest), trigger
   windows always offered (a second waiting trigger), and the extra Normal Summon used first (Swap Frog, Brain Research Lab).
   3 (2026-12-01): Edison ignition priority after your own summon (see the mode below).
   8 (2026-12-11): Edison ignition priority also after your own summon made by the resolving Chain Link 1 (a Ritual Summon of Demise, R-1543).
   9 (2026-12-12): with Zone selection on, the player picks the Spell & Trap Zone for a card an effect places there (Relinquished's equip, I-1604), and a negated equip Spell no longer equips (R-1624). */
  const g = { cfg, yv: cfg.yv || E.defaultYv || 1, swap: cfg.first === 1 ? 1 : 0, nextU: 1, p: [emptyP(cfg.names ? cfg.names[0] : 'You', cfg.decks[0].name), emptyP(cfg.names ? cfg.names[1] : 'Computer', cfg.decks[1].name)],
    turnNo: 0, tp: 0, phase: 'draw', chain: [], history: [], pzs: [], log: [], winner: null, why: '', prompt: null, hooks: null, mem: null, dirty: true, sel: null, lastEv: null, ns: [0, 0], aw: null, ctrHint: null, plays: [], playN: 0, mvN: 0, mv: {}, sk: [{}, {}], skA: null };
  const board = cfg.board || null;
  /* Practice mode (Zack picked option B, 2026-12-05; spec play/mockups/practice-dec5/SPEC.md): cfg.start = { phase: 'draw' | 'main1' |
   'battle', turn: N, fromDeck: true } with cfg.first for who goes first. phase 'draw' gives the first player its draw; turn 1 keeps the
   no-attack-on-turn-1 rule (any other turn, or no start, allows attacks like every preset board); turn is shown as g.turnNo + g.turnAdd.
   fromDeck takes each placed card out of that side's Deck (or Extra Deck), so counts and copy limits stay true; a card the Deck doesn't
   hold is still placed and listed in g.setupAny. Per card on the field: setTurn (Set this turn), summoned (arrived this turn); per side:
   nsUsed. Guard tests/practice.mjs. */
  const start = board && cfg.start || null;
  g.turnAdd = start && start.turn > 1 ? (start.turn | 0) - 1 : 0; g.setupAny = [];
  const s = (cfg.seed >>> 0) || 1;
  // a preset board starts in Main Phase 1 with exactly the hand it lists: no first draw, battles allowed from turn 1 (like our engine's turn: 3)
  let mode = (GOATLIKE() ? MOD.OcgDuelMode.MODE_GOAT : MOD.OcgDuelMode.MODE_MR2) | (board && !(start && start.turn === 1) ? MOD.OcgDuelMode.ATTACK_FIRST_TURN : 0n);
  /* revision 3 (2026-12-01, a player's report: Red-Eyes Darkness Metal Dragon's effect before the opponent's Bottomless Trap Hole):
   Edison ignition priority, per the Edison rules compendium (edisonformat.net, Ignition Priority): right after a monster is
   successfully summoned, the turn player can activate any ignition effect as Chain Link 1, on the field or in the Graveyard
   (Plaguespreader Zombie after Vorse Raider), but not when the summon started a chain or something triggered off it, and not after a
   chain resolves (that's Goat's rule). The core's TCG flag offers it after every empty-chain moment; SELECT_CHAIN below keeps only
   the moment right after a summon (g.ipOk). Goat keeps its own rule (MODE_GOAT: after a summon or a chain, a face-up monster's) */
  // REDU (October 2012) and HAT (July 2014) have no ignition priority: the TCG dropped it in April 2012 (reduformat.net/rulings)
  if (!GOATLIKE() && !NOPRIO() && g.yv >= 3) mode |= 0x400000000n;   // DUEL_TCG_FAST_EFFECT_IGNITION (not named in the WASM binding)
  /* revision 3 also takes the Edison rules compendium's other core rules (edisonformat.net/rules/compendium, 2026-12-01):
   Zero-ATK monsters (0 ATK battling 0 ATK destroys both), Changing Control (you can change the position of a monster you didn't
   summon this turn), Damage Substeps (one chain only from damage calculation on), SEGOC and Early Trigger (what happened first
   triggers first: Sangan Tributed for Caius goes on the chain before Caius). Paying Life Points is set up after the duel starts */
  // (TRIGGER_WHEN_PRIVATE_KNOWLEDGE was tried for the Trigger Locations page and reverted: it changed hand triggers like Battle Fader,
  // Dandylion and Gorz; Fortune Lady Light's bounce case is handled in its own Edison script)
  if (!GOATLIKE() && g.yv >= 3) mode |= 0x10000000n | 0x80000000n | 0x40000000n | 0x200000000n;   // ZERO_ATK_DESTROYED, CAN_REPOS_IF_NON_SUMPLAYER, SINGLE_CHAIN_IN_DAMAGE_SUBSTEP, TCG_SEGOC_FIRSTTRIGGER
  // Opt in only for the local Toronto core. See tools/tengu/core.patch.
  if (FMT === 'tengu') mode |= 0x2000000000n;
  if (board && !(start && start.phase === 'draw')) mode &= ~MOD.OcgDuelMode.FIRST_TURN_DRAW;
  // cfg.lp: starting Life Points (4000 duels, I-1294, 2026-12-06; added by duel-simulator for game-engine to review). A preset board's own lp still wins below.
  const LP0 = cfg.lp > 0 ? cfg.lp | 0 : 8000; for (const q of g.p) q.lp = LP0;
  const team = { drawCountPerTurn: 1, startingDrawCount: board ? 0 : 5, startingLP: LP0 };
  // cfg.lpp / cfg.hand0: each seat's own starting Life Points and opening hand (the Gauntlet's twist duels, v1.96: the opponent at 10000,
  // you with 4 cards; added by duel-simulator 2026-12-12 for game-engine to review). Absent, both seats play as before.
  const team2 = { ...team }, seatT = [team, team2];
  if (Array.isArray(cfg.lpp)) for (const p of [0, 1]) if (cfg.lpp[p] > 0) { seatT[coreOf(g, p)].startingLP = cfg.lpp[p] | 0; g.p[p].lp = cfg.lpp[p] | 0; }
  if (Array.isArray(cfg.hand0) && !board) for (const p of [0, 1]) if (cfg.hand0[p] >= 0) seatT[coreOf(g, p)].startingDrawCount = cfg.hand0[p] | 0;
  /* the core's random stream (dice, coins, its own random picks). Revision 7 (a player's report R-1372, 2026-12-08: the first 3 dice
   of every duel rolled 1 and the first coin was Tails): all 4 xoshiro words come from splitmix64 of the seed; before, two fixed small
   words left its first outputs badly mixed. Older revisions keep the old words so saved duels replay the same. */
  const coreSeed = (s, yv) => { if (yv < 7) return [BigInt(s), BigInt(s ^ 0x5bd1e995) + 1n, 7n, 13n];
    const M = (1n << 64n) - 1n; let x = BigInt(s >>> 0) & M; const out = [];
    for (let i = 0; i < 4; i++) { x = (x + 0x9E3779B97F4A7C15n) & M; let z = x; z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M; z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M; out.push(z ^ (z >> 31n)); }
    return out; };
  STAGE = 'create';
  g.h = LIB.createDuel({ flags: mode, seed: coreSeed(s, g.yv), team1: team, team2, cardReader, scriptReader, errorHandler: (t, x) => { if (LUAOUT) { LUAOUT.push(String(x)); return; } CORELOG.push(String(x).slice(0, 160)); if (CORELOG.length > 12) CORELOG.shift(); if (root.YGO_DEBUG) console.warn('ygo', x); } });
  LIB.loadScript(g.h, 'constant.lua', scriptReader('constant.lua')); LIB.loadScript(g.h, 'utility.lua', scriptReader('utility.lua'));
  // Edison rules that live in Lua (revision 3): EDISON_LUA below (Paying Life Points, Unions)
  if (!GOAT1()) LIB.loadScript(g.h, 'edison-helpers.lua', EDISON_HELPERS_LUA);   // helper functions only, no rules: pc's Edison-layer scripts call them (Secutor)
  if (!GOATLIKE() && g.yv >= 3) LIB.loadScript(g.h, 'edison-rules.lua', EDISON_LUA);
  if (NOPRIO()) LIB.loadScript(g.h, 'later-rules.lua', LATER_LUA);
  // revision 4: Goat's rules (game-engine, 2026-12-01; goat-engine's sweep, GOAT_RULES.md)
  if (GOATLIKE() && g.yv >= 4) LIB.loadScript(g.h, 'goat-rules.lua', GOAT_LUA);   // Goat rules in Lua (GOAT_LUA above)
  if (g.yv >= 9) LIB.loadScript(g.h, 'shared-rules-9.lua', SHARED_LUA9);   // both formats: a negated equip Spell doesn't equip (R-1624)
  if (g.yv === 10) LIB.loadScript(g.h, 'shared-rules-10.lua', SHARED_LUA10);   // every format: a leave-field trigger of a monster you control but don't own is yours (R-1920)
  if (!GOATLIKE() && g.yv >= 14) LIB.loadScript(g.h, 'edison-rules-14.lua', EDISON_LUA14);   // a Special Summon lock that loses a battle holds through Substep 5 (R-2343)
  if (g.yv >= 15) LIB.loadScript(g.h, 'shared-rules-15.lua', SHARED_LUA15);   // every format: negating Goblin Attack Force lifts its hold in Defense Position (R-2369)
  if (g.yv >= 16) LIB.loadScript(g.h, 'shared-rules-16.lua', 'LR_REV16=true');   // card scripts that changed with revision 16 look at this (Goat's Chaos Emperor Dragon R-2467)
  if (g.yv >= 18) LIB.loadScript(g.h, 'shared-rules-18.lua', 'LR_REV18=true');   // Mist Valley Falcon: the target, then the card returned, then a replay if the opponent's monsters changed
  if (g.yv >= 19) LIB.loadScript(g.h, 'shared-rules-19.lua', 'LR_REV19=true');   // Edison and later: Nightmare Wheel keeps its hold on a monster turned face-down
  if (g.yv >= 21) LIB.loadScript(g.h, 'shared-rules-21.lua', 'LR_REV21=true');   // every format: Appropriate works in your own Draw Phase, as printed (R-2507)
  if (g.yv >= 20) LIB.loadScript(g.h, 'shared-rules-20.lua', 'LR_REV20=true');   // Edison and later: Royal Oppression can negate as it is flipped face-up (R-2539)
  if (g.yv >= 22) LIB.loadScript(g.h, 'shared-rules-22.lua', 'LR_REV22=true');   // every format: about 40 cards play by their period text and rulings (the wording check of 2026-12-25, tests/rev22-period-text.mjs)
  if (g.yv >= 23) LIB.loadScript(g.h, 'shared-rules-23.lua', 'LR_REV23=true');   // Edison and later: five cards do nothing more when the card they send to the Graveyard is removed from play instead (Tri-Blaze Accelerator R-2563, tests/rev23-sent-to-gy.mjs)
  if (g.yv >= 24) LIB.loadScript(g.h, 'shared-rules-24.lua', 'LR_REV24=true');   // Inspection any number of times (R-2602), Darius lets go of an effect on the chain (R-2613), A Wingbeat of Giant Dragon targets (tests/rev24-dec26.mjs)
  if (g.yv >= 25) LIB.loadScript(g.h, 'shared-rules-25.lua', 'LR_REV25=true');   // Tengu, REDU, HAT: a monster can Special Summon itself from the Graveyard by its own text under Necrovalley (Grapha, a player's report 2026-12-26, tests/rev25-necrovalley.mjs)
  if (g.yv >= 26) LIB.loadScript(g.h, 'shared-rules-26.lua', SHARED_LUA26);   // every format: Sinister Serpent and Treeborn Frog can't be activated while negated in the Graveyard (R-2849)
  if (g.yv >= 27) LIB.loadScript(g.h, 'shared-rules-27.lua', 'LR_REV27=true');   // Edison and later: Geartown misses the timing when its controller activates a new Field Spell (R-2867, tests/rev27-geartown.mjs); Goat and Perfect Circle: Mirror Wall halves the ATK with its bonuses once (R-2876, tests/rev27-mirror-wall.mjs)
  if (g.yv >= 28) LIB.loadScript(g.h, 'shared-rules-28.lua', SHARED_LUA28);   // every format: a Continuous Trap whose effect was negated doesn't hold its monster (R-2968)
  if (g.yv >= 30) LIB.loadScript(g.h, 'shared-rules-30.lua', SHARED_LUA30);   // Edison and later: two Soul Exchanges give two Tributes for a cost or a Special Summon too (R-3010)
  if (g.yv >= 31) LIB.loadScript(g.h, 'shared-rules-31.lua', SHARED_LUA31);   // every format: a face-down monster takes no ATK or DEF change from its own effect (Zombyra the Dark, R-3077)
  if (!GOAT1() && g.yv >= 32) LIB.loadScript(g.h, 'shared-rules-32.lua', SHARED_LUA32);   // not Goat: Deck costs under Macro Cosmos, chain order after a battle, Ultimate Offering (tests/rev32-dec31.mjs)
  if (SUB5() && g.yv >= 34) { g.optAt = findOpt(g, mode); if (g.optAt) LIB.loadScript(g.h, 'shared-rules-34.lua', SHARED_LUA34); }   // Substep 5 is its own moment (R-3106, tests/rev34-substep5.mjs)
  if (g.yv >= 36) LIB.loadScript(g.h, 'shared-rules-36.lua', 'LR_REV36=true');   // every format: Dekoichi counts Bokoichi when its effect resolves (tests/rev36-dekoichi.mjs); Perfect Circle: Apprentice Magician destroyed by battle is its owner's effect (R-3309, tests/rev36-apprentice.mjs)
  if (GOAT1() && g.yv >= 35) LIB.loadScript(g.h, 'goat-rules-35.lua', GOAT_LUA35);   // Goat: a negated Spell or Trap isn't paid for, or destroyed for not paying (Imperial Order under Jinzo, R-3225, tests/rev35-upkeep.mjs)
  if (FMT === 'pc' && g.yv >= 33) LIB.loadScript(g.h, 'pc-rules-33.lua', PC_LUA33);   // Spirit of the Six Samurai protects from card effects too (R-3139, tests/rev33-spirit.mjs)
  if (FMT === 'pc' && g.yv >= 12) LIB.loadScript(g.h, 'pc-rules-12.lua', 'LR_CURTAIN_LOCK=true'); // R-2129: preserve older replay windows
  STAGE = 'cards';
  const put = (p, code, loc, seq, pos) => LIB.duelNewCard(g.h, { team: coreOf(g, p), duelist: 0, code, controller: coreOf(g, p), location: loc, sequence: seq, position: pos });
  // a site id YGOPro doesn't know (an alternate art id like Barrel Dragon's 81480461) plays as YGOPro's card of the same name (2026-12-01)
  const codeFor = id => { let n = +id; if (!ydata(n)) { const alt = byNameCode(BYID.get(String(id))); if (alt) n = alt; } return GOATLIKE() && Y().goatVer[n] ? Y().goatVer[n] : n; };
  const byName = n => { const d = BYNAME.get(n); if (!d) throw new Error('Unknown card ' + n); return d.id; };
  for (const p of [0, 1]) {
    const dk = cfg.decks[p], b = board && board[p] || {};
    // the Deck, bottom first (YGOPro deals from the top: the last card added)
    // YGOPro deals the Deck in the order it is given: shuffle it here from the duel's seed (each player's own stream)
    const main = dk.main.map(codeFor), extraCodes = (dk.extra || []).map(codeFor);
    if (start && start.fromDeck) {   // practice: every placed card comes out of its side's Deck or Extra Deck when that pile holds it
      const placed = [...(b.hand || []), ...(b.gy || []), ...(b.ban || []), ...(b.m || []), ...(b.st || []), b.fz].filter(Boolean);
      for (const x of placed) { const nm0 = typeof x === 'string' ? x : x.n, code = codeFor(byName(nm0)), d = BYNAME.get(nm0) || {};
        const pile = ['synchro', 'fusion', 'xyz'].includes(d.k) ? extraCodes : main, i = pile.indexOf(code);
        if (i >= 0) pile.splice(i, 1); else g.setupAny.push({ p, n: nm0 }); } }
    // yv 6: each player gets their own shuffle (before, the float product rounded away p*97 and mirror matches dealt both Decks in the same order: a player's report, R-1236, 2026-12-05)
    /* cfg.shuf = [n0, n1]: the Gauntlet's Mulligan (v1.96, game-engine 2026-12-13): a seat that redrew its opening hand n times gets a
     differently shuffled Deck; the other seat's Deck and the coin stay the same. 0 or absent deals exactly as before. */
    const salt = Array.isArray(cfg.shuf) && cfg.shuf[p] > 0 ? Math.imul(cfg.shuf[p] | 0, 0x85EBCA6B) : 0;
    if (!cfg.noShuffle) { let a = ((g.yv >= 6 ? (Math.imul(s >>> 0, 2654435761) + Math.imul(p + 1, 0x9E3779B1) + p * 97 + 1) >>> 0 : (s * 2654435761 + p * 97 + 1) >>> 0) ^ salt) >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
      for (let i = main.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [main[i], main[j]] = [main[j], main[i]]; } }
    /* cfg.open = [passcode, passcode]: Gauntlet Adventure's Signature card (game-design 2026-12-25, for game-engine to review). One copy moves to the
     top of that seat's shuffled Deck, so it is dealt in the opening hand (a Mulligan too). 0, absent or not in the Deck deals exactly as before. */
    if (Array.isArray(cfg.open) && cfg.open[p] && !board) { const i = main.indexOf(codeFor(cfg.open[p])); if (i >= 0) main.push(main.splice(i, 1)[0]); }
    for (const code of main) put(p, code, LOC.DECK, 0, POS.FDD);
    for (const x of (b.deckTop || []).slice().reverse()) put(p, codeFor(byName(typeof x === 'string' ? x : x.n)), LOC.DECK, 0, POS.FDD);
    for (const code of extraCodes) put(p, code, LOC.EXTRA, 0, POS.FDD);
    if (board) {
      const nm = x => codeFor(byName(typeof x === 'string' ? x : x.n));
      for (const x of b.hand || []) put(p, nm(x), LOC.HAND, 0, POS.FDA);
      for (const x of b.gy || []) put(p, nm(x), LOC.GRAVE, 0, POS.FUA);
      for (const x of b.ban || []) put(p, nm(x), LOC.REMOVED, 0, x.pos === 'set' ? POS.FDD : POS.FUA);
      for (const x of b.extra || []) put(p, nm(x), LOC.EXTRA, 0, POS.FDD);
      (b.m || []).forEach((x, i) => { if (!x) return; const ps = typeof x === 'object' ? x.pos : 'atk'; put(p, nm(x), LOC.MZONE, x.zi != null ? x.zi : i, ps === 'set' ? POS.FDD : ps === 'def' ? POS.FUD : POS.FUA); });
      (b.st || []).forEach((x, i) => { if (!x) return; const ps = typeof x === 'object' ? x.pos : 'set'; put(p, nm(x), LOC.SZONE, x.zi != null ? x.zi : i, ps === 'set' ? POS.FDD : POS.FUA); });
      if (b.fz) put(p, nm(b.fz), LOC.SZONE, 5, (b.fz.pos === 'set') ? POS.FDD : POS.FUA);
      if (b.lp != null) g.p[p].lp = b.lp;
    }
  }
  // preset Life Points: a line of Lua run in the duel (the core has no setting for it)
  if (board) for (const p of [0, 1]) if (board[p] && board[p].lp != null) LIB.loadScript(g.h, 'lp' + p + '.lua', `Duel.SetLP(${coreOf(g, p)},${board[p].lp | 0})`);
  if (start) { const lua = practiceLua(g, cfg); if (lua) LIB.loadScript(g.h, 'practice.lua', lua); }
  /* cfg.disc [seat, turn]: the Gauntlet's random-discard curse (Zack, 2026-12-16: "at any point during the next duel, the opponent discards a card
     in your hand at random"). In that seat's first Standby Phase on or after that turn, one random card from its hand goes to the Graveyard.
     The duel's own random numbers pick it, so a replay discards the same card. Duels without cfg.disc are unchanged. */
  if (Array.isArray(cfg.disc) && cfg.disc.length === 2) { const P = coreOf(g, cfg.disc[0] ? 1 : 0), T = Math.max(1, cfg.disc[1] | 0);
    LIB.loadScript(g.h, 'disc.lua', `local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
e:SetCode(EVENT_PHASE+PHASE_STANDBY)
e:SetCountLimit(1)
e:SetCondition(function() return Duel.GetTurnPlayer()==${P} and Duel.GetTurnCount()>=${T} end)
e:SetOperation(function(e,tp)
  local g=Duel.GetFieldGroup(${P},LOCATION_HAND,0)
  if #g>0 then Duel.SendtoGrave(g:RandomSelect(${P},1),REASON_EFFECT+REASON_DISCARD) end
  e:Reset()
end)
Duel.RegisterEffect(e,1-${P})`); }
  /* cfg.rise: the Shadow Realm's Pandemonium rule (Zack, 2026-12-26; game-design, for game-engine to review). Once per turn for each player, when a
     monster they control is destroyed by a card effect, they add a monster with a lower Level from their Deck to their hand. Several destroyed at once
     count as one time and the highest Level decides. The card is picked once nothing is resolving, so it never cuts into a chain. No such monster in the
     Deck: nothing happens and that turn's use is kept. A monster with no Level (Xyz) brings nothing. Duels without cfg.rise are unchanged. */
  if (cfg.rise) LIB.loadScript(g.h, 'rise.lua', `for p=0,1 do
  local due,used=0,-1
  local a=Effect.GlobalEffect()
  a:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
  a:SetCode(EVENT_DESTROYED)
  a:SetOperation(function(e,tp,eg)
    if used==Duel.GetTurnCount() then return end
    for c in aux.Next(eg) do
      if c:IsPreviousControler(p) and c:IsPreviousLocation(LOCATION_MZONE) and c:IsReason(REASON_EFFECT) and not c:IsReason(REASON_BATTLE) then due=math.max(due,c:GetPreviousLevelOnField()) end
    end
  end)
  Duel.RegisterEffect(a,p)
  local b=Effect.GlobalEffect()
  b:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
  b:SetCode(EVENT_ADJUST)
  b:SetCondition(function() return due>0 and Duel.GetCurrentChain()==0 end)
  b:SetOperation(function()
    local lv=due due=0
    if used==Duel.GetTurnCount() then return end
    local f=function(c) return c:IsMonster() and c:HasLevel() and c:GetLevel()<lv and c:IsAbleToHand() end
    if not Duel.IsExistingMatchingCard(f,p,LOCATION_DECK,0,1,nil) then return end
    used=Duel.GetTurnCount()
    Duel.Hint(HINT_SELECTMSG,p,HINTMSG_ATOHAND)
    local t=Duel.SelectMatchingCard(p,f,p,LOCATION_DECK,0,1,1,nil)
    if #t>0 then Duel.SendtoHand(t,p,REASON_RULE) Duel.ConfirmCards(1-p,t) Duel.ShuffleDeck(p) end
  end)
  Duel.RegisterEffect(b,p)
end`);
  /* cfg.light: the Shadow Realm's Legendary Ocean rule (Zack, 2026-12-26; game-design, for game-engine to review). Every monster in either hand is 1 Level
     lower (a Level 1 stays Level 1), so a Level 5 needs no Tribute and a Level 7 needs one. On the field a monster has its own Level again. */
  if (cfg.light) LIB.loadScript(g.h, 'light.lua', `local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD)
e:SetCode(EFFECT_UPDATE_LEVEL)
e:SetProperty(EFFECT_FLAG_SET_AVAILABLE)
e:SetTargetRange(LOCATION_HAND,LOCATION_HAND)
e:SetTarget(function(e,c) return c:IsMonster() and c:GetOriginalLevel()>1 end)
e:SetValue(-1)
Duel.RegisterEffect(e,0)`);
  /* cfg.ward: the Shadow Realm's Sanctuary in the Sky rule (Zack, 2026-12-26; game-design, for game-engine to review). The first battle damage each player
     would take in the duel becomes 0. */
  if (cfg.ward) LIB.loadScript(g.h, 'ward.lua', `LR_WARD={}
local used=LR_WARD
local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
e:SetCode(EVENT_PRE_BATTLE_DAMAGE)
e:SetOperation(function(e,tp,eg,ep,ev)
  for p=0,1 do if not used[p] and Duel.GetBattleDamage(p)>0 then used[p]=true Duel.ChangeBattleDamage(p,0) end end
end)
Duel.RegisterEffect(e,0)`);
  /* cfg.tomb: the Shadow Realm's Necrovalley rule (Zack, 2026-12-26; game-design, for game-engine to review). The first monster of each player's that would go
     to the Graveyard after being destroyed by battle returns to the hand instead (an Extra Deck monster to the Extra Deck). It never reaches the Graveyard, so
     an effect that needs it there does not start. A Token has no hand to return to and does not use it up. */
  if (cfg.tomb) LIB.loadScript(g.h, 'tomb.lua', `local used={}
local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD)
e:SetCode(EFFECT_TO_GRAVE_REDIRECT)
e:SetProperty(EFFECT_FLAG_SET_AVAILABLE+EFFECT_FLAG_IGNORE_IMMUNE)
e:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
e:SetTarget(function(e,c) return not used[c:GetControler()] and c:IsReason(REASON_BATTLE) and c:IsReason(REASON_DESTROY) end)
e:SetValue(LOCATION_HAND)
Duel.RegisterEffect(e,0)
local d=Effect.GlobalEffect()
d:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
d:SetCode(EVENT_BATTLE_DESTROYED)
d:SetOperation(function(e,tp,eg)
  for c in aux.Next(eg) do if c:IsLocation(LOCATION_HAND+LOCATION_EXTRA) and c:IsReason(REASON_BATTLE) then used[c:GetPreviousControler()]=true end end
end)
Duel.RegisterEffect(d,0)`);
  /* cfg.cast: the Shadow Realm's Magical Citadel rule (Zack, 2026-12-26; game-design, for game-engine to review). Every third Spell Card a player activates
     draws them 1 card, at most once per turn. A Spell counts once its own activation has resolved, so one whose activation was negated does not count, and an
     effect of a Spell already on the field does not either. The card is drawn once nothing is resolving. A third Spell in a turn that already gave its card
     waits: the draw comes with that player's next Spell in a later turn. With no cards left in the Deck nothing is drawn, so the rule never loses a duel. */
  if (cfg.cast) LIB.loadScript(g.h, 'cast.lua', `LR_CAST={[0]=0,[1]=0}
local n,used,due=LR_CAST,{[0]=-1,[1]=-1},{}
local a=Effect.GlobalEffect()
a:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
a:SetCode(EVENT_CHAIN_SOLVED)
a:SetOperation(function(e,tp,eg,ep,ev,re,r,rp)
  if not re or not re:IsHasType(EFFECT_TYPE_ACTIVATE) or not re:IsActiveType(TYPE_SPELL) then return end
  n[rp]=math.min(3,n[rp]+1)
  if n[rp]>=3 and used[rp]~=Duel.GetTurnCount() then due[rp]=true end
end)
Duel.RegisterEffect(a,0)
local b=Effect.GlobalEffect()
b:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
b:SetCode(EVENT_ADJUST)
b:SetCondition(function() return (due[0] or due[1]) and Duel.GetCurrentChain()==0 end)
b:SetOperation(function()
  for i=0,1 do local p=i==0 and Duel.GetTurnPlayer() or 1-Duel.GetTurnPlayer()
    if due[p] then due[p]=nil n[p]=0 used[p]=Duel.GetTurnCount() if Duel.GetFieldGroupCount(p,LOCATION_DECK,0)>0 then Duel.Draw(p,1,REASON_RULE) end end
  end
end)
Duel.RegisterEffect(b,0)`);
  /* cfg.toon: the Shadow Realm's Toon World rule (Zack, 2026-12-26; game-design, for game-engine to review). "Toon World" is always on the field for both
     players. There is no card for it: it takes no Spell & Trap Zone and nothing can target or destroy it. Every Toon asks one question, "is there a face-up
     Toon World here?", through Duel.IsExistingMatchingCard, so that question also gets a yes when its filter takes a Toon World kept outside the duel and
     takes neither another Toon Spell nor another Continuous Spell (a Mystical Space Typhoon looking for any Spell gets the plain answer). The rest of each
     Toon's text stands: the turn it is Summoned, the LP to attack, no direct attack past an opponent's Toon. A real Toon World can still be played, and
     Toons still go with it when it is destroyed. */
  if (cfg.toon) LIB.loadScript(g.h, 'toon.lua', `local real,face=Duel.IsExistingMatchingCard,Card.IsFaceup
local w,n1,n2
local b=Effect.GlobalEffect()
b:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
b:SetCode(EVENT_ADJUST)
b:SetCondition(function() return not w end)
b:SetOperation(function() n1,n2,w=Duel.CreateToken(0,89997728),Duel.CreateToken(0,44656491),Duel.CreateToken(0,15259703) end)
Duel.RegisterEffect(b,0)
local up=function(c) if c==w or c==n1 or c==n2 then return true end return face(c) end
Duel.IsExistingMatchingCard=function(f,p,s,o,n,ex,...)
  if real(f,p,s,o,n,ex,...) then return true end
  if not w or not f or n~=1 or ((s|o)&LOCATION_ONFIELD)~=LOCATION_ONFIELD then return false end
  local a=table.pack(...)
  local ask=function(c) local ok,r=pcall(f,c,table.unpack(a,1,a.n)) return ok and r end
  Card.IsFaceup=up
  local yes=ask(w) and not ask(n1) and not ask(n2)
  Card.IsFaceup=face
  return yes and true or false
end`);
  /* cfg.gust: the Shadow Realm's Harpies' Hunting Ground rule (Zack, 2026-12-26; game-design, for game-engine to review). Every face-up WIND monster on
     either side gains 300 ATK, one unaffected by card effects too (it's a rule, not a card). It asks for the attribute the monster has now, so one that stops being WIND loses it. */
  if (cfg.gust) LIB.loadScript(g.h, 'gust.lua', `local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD)
e:SetCode(EFFECT_UPDATE_ATTACK)
e:SetProperty(EFFECT_FLAG_IGNORE_IMMUNE)
e:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
e:SetTarget(function(e,c) return c:IsFaceup() and c:IsAttribute(ATTRIBUTE_WIND) end)
e:SetValue(300)
Duel.RegisterEffect(e,0)`);
  /* cfg.hide: the Shadow Realm's Dragon Ravine rule (Zack, 2026-12-26; game-design, for game-engine to review). A face-up Level 7 or higher monster on
     either side can't be destroyed by the effect of a Spell or Trap Card. Battle and monster effects still destroy it. It asks for the Level the monster has
     now; an Xyz Monster has none, so it isn't covered. */
  if (cfg.hide) LIB.loadScript(g.h, 'hide.lua', `local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD)
e:SetCode(EFFECT_INDESTRUCTABLE_EFFECT)
e:SetProperty(EFFECT_FLAG_SET_AVAILABLE+EFFECT_FLAG_IGNORE_IMMUNE)
e:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
e:SetTarget(function(e,c) return c:IsFaceup() and c:IsLevelAbove(7) end)
e:SetValue(function(e,te) return te and te:IsActiveType(TYPE_SPELL+TYPE_TRAP) or false end)
Duel.RegisterEffect(e,0)`);
  /* cfg.grass: the Shadow Realm's Sogen rule (Zack, 2026-12-27; game-design, for game-engine to review). Every face-up Warrior monster on either side gains
     200 ATK and DEF. It asks for the Type the monster has now, so one that stops being a Warrior loses it. It adds to the Field Spell Sogen, which is a card. */
  if (cfg.grass) LIB.loadScript(g.h, 'grass.lua', `for _,code in ipairs({EFFECT_UPDATE_ATTACK,EFFECT_UPDATE_DEFENSE}) do
local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD)
e:SetCode(code)
e:SetProperty(EFFECT_FLAG_IGNORE_IMMUNE)
e:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
e:SetTarget(function(e,c) return c:IsFaceup() and c:IsRace(RACE_WARRIOR) end)
e:SetValue(200)
Duel.RegisterEffect(e,0)
end`);
  STAGE = 'start'; LIB.startDuel(g.h); ACTIVE = g; g.dirty = true;
  STAGE = 'first steps'; sync(g, true);
  run(g, null); STAGE = 'ok';
  // a preset board: pass the windows before the first Main Phase, so the duel opens where the board was set up
  if (board) for (let i = 0; i < 20 && g.prompt && g.prompt.type === 'respond' && g.phase !== 'main1'; i++) { E.act(g, ['pass']); g.history = []; g.pzs = []; }
  if (start) practiceStart(g, cfg, start);
  return g;
};

// practice: the field state a setup asks for (set at the first Main Phase, before any play), then the start phase
// the field state a setup asks for: one Lua effect that runs once at the start of the first Draw Phase, before the core lists any play
function practiceLua(g, cfg) {
  const lines = [], first = cfg.first === 1 ? 1 : 0;
  for (const p of [0, 1]) { const b = cfg.board[p] || {}, cp = coreOf(g, p);
    (b.m || []).forEach((x, i) => { if (!x || typeof x !== 'object' || !(x.setTurn || x.summoned)) return; const seq = x.zi != null ? x.zi : i;
      lines.push(`do local c=Duel.GetFieldCard(${cp},LOCATION_MZONE,${seq}) if c then c:SetStatus(STATUS_SUMMON_TURN,true) ${x.setTurn ? 'c:SetStatus(STATUS_SET_TURN,true)' : ''} end end`); });
    (b.st || []).forEach((x, i) => { if (!x || typeof x !== 'object' || !x.setTurn) return; const seq = x.zi != null ? x.zi : i;
      lines.push(`do local c=Duel.GetFieldCard(${cp},LOCATION_SZONE,${seq}) if c then c:SetStatus(STATUS_SET_TURN,true) end end`); });
    if (b.nsUsed && p === first) lines.push(`Duel.IncreaseSummonedCount()`); }
  if (!lines.length) return '';
  return `local e=Effect.GlobalEffect() e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS) e:SetCode(EVENT_PHASE_START+PHASE_DRAW) e:SetCountLimit(1)
e:SetOperation(function(e) ${lines.join(' ')} e:Reset() end) Duel.RegisterEffect(e,0)`;
}
function practiceStart(g, cfg, start) {
  for (const p of [0, 1]) { const b = cfg.board[p] || {};
    if (b.nsUsed && p === g.tp) g.ns[p] = 1;
    (b.m || []).forEach((x, i) => { const c = x && typeof x === 'object' && (x.setTurn || x.summoned) && g.p[p].m[x.zi != null ? x.zi : i]; if (c) c.turnIn = g.turnNo; });
    (b.st || []).forEach((x, i) => { const c = x && typeof x === 'object' && x.setTurn && g.p[p].st[x.zi != null ? x.zi : i]; if (c) c.turnIn = g.turnNo; }); }
  if (start.phase === 'battle' && g.prompt && g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'bp')) {
    E.act(g, ['bp']); for (let i = 0; i < 20 && g.prompt && g.prompt.type === 'respond'; i++) E.act(g, ['pass']); }
  g.history = []; g.pzs = [];
}
/* Practice: check a setup before Play (spec item 8). One plain line per problem, [] when it's fine: zone limits, Extra Deck monsters only
 on the field, in the Graveyard, banished or in the Extra Deck, copy limits (this format's banlist) across Deck, Extra Deck, hand, field,
 Graveyard and banished, Life Points above 0. */
E.checkSetup = cfg => {
  const out = [], who = p => p === 0 ? 'Your' : "The computer's", lim = d => d.b === 'F' ? 0 : d.b === 'L' ? 1 : d.b === 'S' ? 2 : 3;
  for (const p of [0, 1]) { const b = (cfg.board || [])[p] || {}, dk = cfg.decks[p] || { main: [], extra: [] }, count = new Map();
    const nm = x => typeof x === 'string' ? x : x && x.n;
    if ((b.m || []).filter(Boolean).length > 5) out.push(`${who(p)} side has more than 5 monsters.`);
    if ((b.st || []).filter(Boolean).length > 5) out.push(`${who(p)} side has more than 5 Spell and Trap Cards.`);
    if (b.lp != null && !(b.lp > 0)) out.push(`${who(p)} Life Points must be above 0.`);
    for (const x of [...(b.hand || []), ...(b.deckTop || [])]) { const d = BYNAME.get(nm(x)) || {}; if (['synchro', 'fusion', 'xyz'].includes(d.k)) out.push(`${d.n} is an Extra Deck monster, so it can't be in ${p === 0 ? 'your' : "the computer's"} hand or Deck.`); }
    const add = n => { if (n) count.set(n, (count.get(n) || 0) + 1); };
    const byId = id => (BYID.get(String(id)) || {}).n;
    if (cfg.start && cfg.start.fromDeck) { [...dk.main, ...(dk.extra || [])].forEach(id => add(byId(id))); for (const a of g0Any(cfg, p)) add(a); }
    else { [...dk.main, ...(dk.extra || [])].forEach(id => add(byId(id))); [...(b.hand || []), ...(b.gy || []), ...(b.ban || []), ...(b.m || []), ...(b.st || []), b.fz].filter(Boolean).forEach(x => add(nm(x))); }
    for (const [n, k] of count) { const d = BYNAME.get(n); if (d && k > lim(d)) out.push(`${who(p)} cards have ${k} copies of ${n}; the limit is ${lim(d)}.`); } }
  return [...new Set(out)];
};
// the placed cards a side's Deck doesn't hold (they add copies), for the copy-limit check
function g0Any(cfg, p) { const b = cfg.board[p] || {}, dk = cfg.decks[p], main = dk.main.map(String), ex = (dk.extra || []).map(String), any = [];
  for (const x of [...(b.hand || []), ...(b.gy || []), ...(b.ban || []), ...(b.m || []), ...(b.st || []), b.fz].filter(Boolean)) { const n = typeof x === 'string' ? x : x.n, d = BYNAME.get(n) || {};
    const pile = ['synchro', 'fusion', 'xyz'].includes(d.k) ? ex : main, i = pile.indexOf(String(d.id)); if (i >= 0) pile.splice(i, 1); else any.push(n); }
  return any; }
/* ---------- reading the core ---------- */
const QF = 1 | 2 | 4 | 256 | 512 | 16384 | 131072 | 262144 | 524288;   // code, position, alias (current name), attack, defense, equip card, counters, owner, status
/* the name a face-up card plays as right now, when an effect changed it (Elemental HERO Prisma as "Gladiator Beast Bestiari"): c.nameAs
 for the log and the board. E.name stays the printed name, which the computer's card knowledge uses (a report, 2026-12-01) */
const nameAs = (r, c) => { const n = r.alias && r.alias !== r.code ? Y().N[r.alias] : null; if (n && n !== E.name(c)) c.nameAs = n; else delete c.nameAs; };
const fromHandOrDeck = m => !!(m.selects && m.selects.length) && m.selects.every(x => x.location === LOC.HAND || x.location === LOC.DECK
  || (x.location === LOC.SZONE && (x.position & (POS.FDD | POS.FDA))));   // a Set Spell or Trap is never an ignition (Pineapple Blast)
function q(g, p, loc) { return LIB.duelQueryLocation(g.h, { controller: coreOf(g, p), location: loc, flags: XYZ() && loc === LOC.MZONE ? QF | MOD.OcgQueryFlags.LEVEL | MOD.OcgQueryFlags.OVERLAY_CARD : QF }); }
/* a face-down monster reports pos 'set' whatever its Battle Position (the game draws and offers Flip Summons from that); a face-down
 Attack Position one (Darkness Approaches: "flip it face-down, but do not change its battle position") also carries c.fdAtk = true,
 set in sync from YGOPro's own position (edison-engine, 2026-12-01; every format since: it only reports the position, game-engine). It can't attack, is flipped face-up in Attack Position when attacked
 and Flip Summons into Attack Position; YGOPro plays all of that, the flag only lets the game, the computer and Hints see it. */
const posOf = (ps, zone) => !ps ? null : (ps & POS.FDD || ps & POS.FDA) ? 'set' : zone === 'm' ? (ps & POS.FUD ? 'def' : 'atk') : 'up';
// Make our zones match the core's exactly. Cards keep their u where the code still matches; anything new gets a new u.
function sync(g, first) {
  const all = []; for (const P of g.p) for (const z of ZONES) all.push(...P[z]); for (const P of g.p) { all.push(...P.m.filter(Boolean), ...P.st.filter(Boolean)); if (P.fz) all.push(P.fz); }
  const used = new Set(), pool = new Map(); for (const c of all) { if (!pool.has(c.code)) pool.set(c.code, []); pool.get(c.code).push(c); }
  const take = (code, zone, p, slot, prev) => {
    if (prev && prev.code === code && !used.has(prev)) { used.add(prev); return prev; }
    const L = pool.get(code) || []; let c = L.find(x => !used.has(x) && x.zone === zone && x.ctrl === p) || L.find(x => !used.has(x));
    if (!c) c = newCard(g, code, p); used.add(c); return c;
  };
  const next = g.p.map(P => ({ ...P }));
  for (const p of [0, 1]) {
    const P = g.p[p], N = next[p];
    for (const [z, loc] of [['deck', LOC.DECK], ['hand', LOC.HAND], ['gy', LOC.GRAVE], ['ban', LOC.REMOVED], ['extra', LOC.EXTRA]]) {
      const rows = q(g, p, loc); N[z] = rows.map((r, i) => { const c = take(r.code, z, p, i, P[z][i]); c.zone = z; c.ctrl = p; c.pos = z === 'gy' ? 'up' : z === 'ban' ? posOf(r.position, z) || 'up' : null;   // a card banished face-down stays 'set' there (Different Dimension Capsule, a Discord report, 2026-12-29): only its owner may see it
        if (z === 'ban' && r.status != null) c.proper = !!(r.status & 8); else delete c.proper; if (z === 'gy' && r.status != null) c.gyst = r.status & 9; else delete c.gyst; delete c.fdAtk; delete c.nameAs; if (z === 'deck' || z === 'hand' || z === 'extra') c.owner = p; c.atk = c.def = null; return c; });
    }
    const mz = q(g, p, LOC.MZONE); N.m = [0, 1, 2, 3, 4].map(i => { const r = mz[i]; if (!r || !r.code) return null; const c = take(r.code, 'm', p, i, P.m[i]); if (c.zone !== 'm' || c.ctrl !== p) c.turnIn = g.turnNo; c.zone = 'm'; c.ctrl = p; c.pos = posOf(r.position, 'm'); if (c.pos !== 'set') nameAs(r, c); else delete c.nameAs; if (r.position & POS.FDA) c.fdAtk = true; else delete c.fdAtk; negMark(c, r); c.atk = stat(r.attack); c.def = stat(r.defense); c.ctr = ctrs(r.counters); c.ctrNames = ctrNames(c); fieldOwner(g, c, r, p); return c; });
    // The core reports attached materials separately from ordinary monster zones.
    if (XYZ()) N.m.forEach((host, i) => {
      if (!host) return;
      host.currentLevel = mz[i].level;
      if (!mz[i].overlayCards?.length) { delete host.materials; return; }
      const old = host.materials || [];
      host.materials = mz[i].overlayCards.map((code, j) => {
        const material = take(code, 'material', p, j, old[j]);
        material.zone = 'material';
        material.ctrl = p;
        material.pos = 'up';
        return material;
      });
    });
    const sz = q(g, p, LOC.SZONE); N.st = [0, 1, 2, 3, 4].map(i => { const r = sz[i]; if (!r || !r.code) return null; const c = take(r.code, 'st', p, i, P.st[i]); if (c.zone !== 'st') c.turnIn = g.turnNo; c.zone = 'st'; c.ctrl = p; c.pos = posOf(r.position, 'st'); delete c.fdAtk; if (c.pos !== 'set') nameAs(r, c); else delete c.nameAs; c.ctr = ctrs(r.counters); c.ctrNames = ctrNames(c); fieldOwner(g, c, r, p); if (r.equipCard && r.equipCard.location === LOC.MZONE) c.eqAt = { p: seatOf(g, r.equipCard.controller), i: r.equipCard.sequence }; else delete c.eqAt;   // the monster an Equip Spell or Snatch Steal is attached to, for the game's equip marker (R-1707, 2026-12-13; display only)
      return c; });
    const f = sz[5]; N.fz = f && f.code ? (() => { const c = take(f.code, 'fz', p, 5, P.fz); c.zone = 'fz'; c.ctrl = p; c.pos = posOf(f.position, 'fz'); c.ctr = ctrs(f.counters); c.ctrNames = ctrNames(c); return c; })() : null;
  }
  for (const p of [0, 1]) Object.assign(g.p[p], next[p]);
  for (const p of [0, 1]) for (const z of ['m', 'st']) g.p[p][z].forEach(c => { if (c) c.owner = c.owner != null ? c.owner : p; });
  negCauses(g); timers(g);
}
/* Negated monsters (Zack's queue, 2026-12-04: "Mark negated monsters"): a face-up monster whose effects are negated right now carries
 c.negated = true, read from YGOPro's own disabled status (Skill Drain, Fiendish Chain, Breakthrough Skill, a Synchro Vayu brought out),
 so the game never guesses from names; c.negBy names the cause when it's a face-up card that negates by itself (NEG_BY), set after
 the field is read (negCauses). Guard neg-mark.mjs. */
const STATUS_DISABLED = 0x1;
// c.proper (banished cards): YGOPro's own mark for a monster that was properly Summoned, which an Extra Deck monster needs to come back
const BRINGS_BACK = new Set(['Silent Psychic Wizard']);
function negMark(c, r) { if (c.pos !== 'set' && r.status != null && (r.status & STATUS_DISABLED)) c.negated = true; else { delete c.negated; delete c.negBy; } }
/* Why a monster is in the Graveyard (a player's idea on Discord, 2026-12-31, after World Championship 2011): used as Fusion or Synchro Material,
 destroyed by battle, its effects negated there (Dark Ruler Ha Des), or unable to be Special Summoned from there. Display only: no rule, log
 or computer decision reads c.gyBy or c.gyst. c.gyBy is replaced whole, never changed in place: a copy of the duel shares it. E.gyMarks is asked by
 the game and the room for the cards they draw. Guard tests/gy-marks.mjs. */
const REASON_FUS = 0x40000, REASON_SYN = 0x80000;
const isMon = c => !/^(?:spell|trap)$/.test((D(c) || {}).k || 'spell');
function gyNote(g, c, reason) {
  if (!isMon(c)) return; const by = {};
  if (reason & R.MATERIAL && reason & (REASON_FUS | REASON_SYN)) by.mat = reason & REASON_SYN ? 'syn' : 'fus';
  if ((reason & (R.BATTLE | R.DESTROY)) === (R.BATTLE | R.DESTROY)) { const o = g.aw && (g.aw.a === c ? g.aw.t : g.aw.t === c ? g.aw.a : null); by.bat = o ? E.name(o) : ''; }
  if (by.mat || by.bat != null) c.gyBy = { ...by, turn: g.turnNo };
}
function gyFor(g, c) {   // the materials left first, then this monster came out
  const k = { fusion: 'fus', synchro: 'syn' }[((D(c) || {}).k || '').match(/fusion|synchro/)?.[0]]; if (!k) return;
  for (const P of g.p) for (const x of P.gy) if (x.gyBy && x.gyBy.mat === k && x.gyBy.turn === g.turnNo && !x.gyBy.to) x.gyBy = { ...x.gyBy, to: E.name(c) };
}
/* what the core says about monsters in the Graveyard: which card negated them, and whether another card's effect could Special Summon them (asked as
 another card's effect would, without what is on the field now). One question for every card not asked about yet; g.gyAsk keeps the answers */
function gyAsk(g, list) {
  const A = g.gyAsk ||= {}, key = c => c.u + '|' + c.code + '|' + c.gyst, todo = list.filter(([c]) => !(key(c) in A));
  if (todo.length && g.h && typeof LIB !== 'undefined' && LIB) { const got = {};
    try { for (const l of probe(g, `local all=Duel.GetFieldGroup(0,LOCATION_DECK+LOCATION_HAND+LOCATION_EXTRA+LOCATION_ONFIELD,LOCATION_DECK+LOCATION_HAND+LOCATION_EXTRA+LOCATION_ONFIELD)
local function no(c) if c:IsHasEffect(EFFECT_REVIVE_LIMIT) and not c:IsStatus(STATUS_PROC_COMPLETE) then return true end
local o=all:GetFirst() local te=o and Effect.CreateEffect(o) or Effect.GlobalEffect()
for _,e in ipairs({c:IsHasEffect(EFFECT_SPSUMMON_CONDITION)}) do local v=e:GetValue() if type(v)=='function' then local ok,y=pcall(v,e,te,0,0) if ok and not y then return true end elseif not v or v==0 then return true end end return false end
local function ask(i,p,s) local c=Duel.GetFieldCard(p,LOCATION_GRAVE,s) if not c then return end local by=0 for _,e in ipairs({c:IsHasEffect(EFFECT_DISABLE)}) do by=e:GetOwner():GetOriginalCode() end Debug.Message('GM|'..i..'|'..c:GetOriginalCode()..'|'..(no(c) and 1 or 0)..'|'..by) end
${todo.map(([, p, i], n) => `ask(${n},${coreOf(g, p)},${i})`).join(' ')}`)) { const m = /GM\|(\d+)\|(\d+)\|(\d)\|(\d+)/.exec(l); if (m) got[m[1]] = { no: m[3] === '1', by: +m[4] }; } } catch (e) { return A; }
    todo.forEach(([c], n) => { if (got[n]) A[key(c)] = got[n]; }); }
  return { get: c => A[key(c)] };
}
/* { card number: [[mark, name?], ...] } for both Graveyards: 'syn' / 'fus' (the monster it was used for), 'bat' (what it battled), 'neg' (the card that
 negated it), 'nos' */
E.gyMarks = g => {
  const out = {}, mons = g.p.flatMap((P, p) => P.gy.map((c, i) => [c, p, i])).filter(([c]) => isMon(c)); if (!mons.length) return out;
  const ask = gyAsk(g, mons);
  for (const [c] of mons) { const b = c.gyBy || {}, a = ask.get && ask.get(c), l = [];
    if (b.mat) l.push(b.to ? [b.mat, b.to] : [b.mat]); if (b.bat != null) l.push(b.bat ? ['bat', b.bat] : ['bat']);
    if (c.gyst & STATUS_DISABLED) { const d = a && a.by ? D({ id: a.by }) : null; l.push(d && d.n ? ['neg', d.n] : ['neg']); }
    if (a && a.no && !/Summoned unless/i.test(TXT(c))) l.push(['nos']); if (l.length) out[c.u] = l; }   // not Guardian Elma: that depends on what you control
  return out;
};
const NEG_BY = { 'Skill Drain': () => true, 'Light-Imprisoning Mirror': d => d.a === 'LIGHT', 'Shadow-Imprisoning Mirror': d => d.a === 'DARK' };
function negCauses(g) { const up = []; for (const P of g.p) for (const x of [...P.st, P.fz]) if (x && x.pos === 'up' && NEG_BY[E.name(x)]) up.push(E.name(x));
  for (const P of g.p) for (const c of P.m) if (c && c.negated) { const d = D(c) || {}, n = up.find(k => NEG_BY[k](d)); if (n) c.negBy = n; else delete c.negBy; } }
function fieldOwner(g, c, r, p) { if (r.owner != null) c.owner = seatOf(g, r.owner); c.flags = c.flags || {}; c.flags.ctrlUntil = c.owner !== p ? 1 : null; }   // control taken (Brain Control, Snatch Steal) is counted as temporary
// counters on a card: the query gives { kind: count } (older builds a list of {type, count}); a rulings check found the game never saw them (2026-12-01)
/* Counter labels (2026-12-01, for the card badges): each counter's name comes from the text of the card holding it ("Spell Counter",
 "A-Counter", "Wedge Counter"); a card whose text names no counter gets "Counter". c.ctrNames maps the same keys as c.ctr. */
const CTRNAME = { 1: 'Spell Counter', 0x100e: 'A-Counter', 0xe: 'A-Counter' };
function ctrNames(c) { if (!c || !c.ctr) return undefined; const d = D(c) || {}, t = String(d.ps && !/^No Edison/i.test(d.ps) ? d.ps : d.tx || '');
  const found = [...new Set((t.match(/\b[A-Z][A-Za-z'.]*(?:-Counter| Counters?)\b/g) || []).map(x => x.replace(/Counters$/, 'Counter')).filter(x => !/^(A|An|The|Each|Place|Remove|Spell\/Trap) Counter$/.test(x) || x === 'Spell Counter'))];
  const o = {}; for (const k of Object.keys(c.ctr)) o[k] = CTRNAME[k] || CTRNAME[+k & 0xfff] || (found.length === 1 ? found[0] : found.find(x => x !== 'Spell Counter') || 'Counter'); return o; }
/* Turns left (2026-12-01, for the card badges): cards that leave or win after a set number of turns, counted here because the core
 keeps its own count out of sight. kind: oppEnd = the opponent's End Phases, ownStandby / ownEnd = its controller's, turn = every turn
 (Final Countdown counts the turn it's activated as the 1st). c.turnsLeft is the number still to come, kept up to date each phase. */
const TIMED = { 'Swords of Revealing Light': [3, 'oppEnd'], "Nightmare's Steelcage": [2, 'oppEnd'], 'Big Evolution Pill': [3, 'oppEnd'], 'Depth Amulet': [3, 'oppEnd'],
  'Final Countdown': [20, 'turn'], 'Swords of Concealing Light': [2, 'ownStandby'], 'Future Fusion': [2, 'ownStandby'], 'Different Dimension Capsule': [2, 'ownStandby'],
  'Deck Lockdown': [2, 'ownStandby'], 'Dust Barrier': [2, 'ownStandby'], 'Sanguine Swamp': [2, 'ownStandby'], 'Seismic Shockwave': [3, 'ownStandby'],
  'Soul Devouring Bamboo Sword': [2, 'ownStandby'], 'Morphtronic Engine': [2, 'ownStandby'], 'Break! Draw!': [3, 'ownEnd'], 'Discord': [3, 'ownEnd'], 'Overdoom Line': [2, 'ownEnd'] };
/* Damage now (a player's idea I-1602, 2026-12-12): Wave-Motion Cannon deals 1000 for each of its controller's Standby Phases since it was
 activated. Its script keeps that count in the core's turn counter, which no query shows, so the same count is kept here.
 c.dmgNow is what it would deal if sent now (0 the turn it is activated). Only for the card badge; no rule reads it. */
const CHARGE = { 'Wave-Motion Cannon': 1000 };
/* turns counted up (Zack's Start building, Dec 21: "turn counters on cards that count turns"): Cocoon of Evolution equipped to Petit Moth
 counts its controller's turns since it was equipped; Larvae Moth comes out on the 2nd, Great Moth on the 4th. c.grown is that count.
 Badge only; the Moths' own scripts keep the real count. */
const GROWN = { 'Cocoon of Evolution': 1 };
/* searches whose added card stays hidden from the opponent, by ruling: Crystal Seer ("The cards aren't revealed to your opponent";
 R-1036 on the old engine, back on YGOPro as R-1763, 2026-12-14). The log can't name it, and the move is marked hidden for the screen */
const HIDDEN_ADD = new Set(['Crystal Seer']);
const hiddenAdd = g => !!(g.solving && g.solving.L && g.solving.L.c && HIDDEN_ADD.has(E.name(g.solving.L.c)));
function timers(g, tick) {
  for (const P of g.p) for (const c of [...P.m, ...P.st, P.fz]) { if (!c) continue; const T = TIMED[E.name(c)];
    const CH = CHARGE[E.name(c)];
    if (!CH || c.pos === 'set' || c.zone !== 'st') { delete c.chg; delete c.dmgNow; }
    else { if (!c.chg || c.chg.at !== c.turnIn) c.chg = { n: 0, at: c.turnIn }; if (tick === 'standby' && g.tp === c.ctrl) c.chg.n++; c.dmgNow = c.chg.n * CH; }
    if (!GROWN[E.name(c)] || c.pos === 'set' || c.zone !== 'st') { delete c.gw; delete c.grown; }
    else { if (!c.gw || c.gw.at !== c.turnIn) c.gw = { n: 0, at: c.turnIn }; if (tick === 'turn' && g.tp === c.ctrl) c.gw.n++; c.grown = c.gw.n; }
    if (!T || c.pos === 'set') { delete c.tl; delete c.turnsLeft; continue; }
    if (!c.tl || c.tl.at !== c.turnIn) c.tl = { left: T[0], at: c.turnIn };
    if (tick && (T[1] === 'turn' ? tick === 'turn' : tick === T[1].replace(/^(opp|own)/, '').toLowerCase() && (T[1].startsWith('opp') ? g.tp !== c.ctrl : g.tp === c.ctrl))) c.tl.left = Math.max(0, c.tl.left - 1);
    c.turnsLeft = c.tl.left; } }
// the core library's query keys each counter by its count and stores the type as the value (it reads the two halves swapped): turned
// back to { type: count } here (R-1223, 2026-12-05: Skilled White Magician showed 1 Spell Counter after 3 Spells)
function ctrs(list) { if (!list) return undefined; const o = {}; if (Array.isArray(list)) { for (const x of list) o[x.type != null ? x.type : 'c'] = x.count; } else for (const k in list) if (+k && list[k]) o[list[k]] = (o[list[k]] || 0) + +k; return Object.keys(o).length ? o : undefined; }
// On an Xyz Summon the core attaches cards before moving the host from Extra.
function overlayHost(g,l) {
  // When the host leaves, the core names its new zone for subsequent material moves.
  return findAt(g, {controller:l.controller, location:l.location, sequence:l.sequence});
}
function findAt(g, l) {   // the card at a location the core names
  if (!l) return null; const p = seatOf(g, l.controller), P = g.p[p];
  // The WASM binding strips the overlay bit and gives slot zero a numeric index.
  if (XYZ() && l.overlay_sequence != null)
    return overlayHost(g,l)?.materials?.[l.overlay_sequence] || null;
  if (l.location === LOC.MZONE) return P.m[l.sequence] || null;
  if (l.location === LOC.SZONE) return l.sequence === 5 ? P.fz : P.st[l.sequence] || null;
  const z = { [LOC.DECK]: 'deck', [LOC.HAND]: 'hand', [LOC.GRAVE]: 'gy', [LOC.REMOVED]: 'ban', [LOC.EXTRA]: 'extra' }[l.location];
  return z ? P[z][l.sequence] || null : null;
}
const zoneName = l => !l || (XYZ() && l.overlay_sequence != null) ? null : l.location === LOC.MZONE ? 'm' : l.location === LOC.SZONE ? (l.sequence === 5 ? 'fz' : 'st') : ({ 1: 'deck', 2: 'hand', 16: 'gy', 32: 'ban', 64: 'extra' })[l.location] || null;
/* Empty search (Zack OK'd, 2026-12-02; design by game-design, mockups in play/mockups/coming-up/): a card whose text takes a card
 from its controller's Deck or Graveyard (add it, Special Summon it, send it, banish it) that resolves without anything leaving that
 zone found no valid card. The game is told (event 'nofind'); for the seat in cfg.ftfSeat (the player) the duel also pauses on a single
 "Fail to find" choice, so they see their Deck with nothing valid in it. The computer's search tells only that it found nothing: no
 Deck contents. Read from the card's period text (its Edison or Goat wording), not from the core, which says nothing when a search is empty. */
const SEARCH_RE = /(?:add|special summon|send|banish|remove from play|select|take|search|choose)[^.]*?from (?:your|their own|the owner's)? ?(?:hand or |hand, )?(deck|graveyard)|from (?:your|their own) (deck|graveyard)[^.]*?(?:to your hand|special summon|to the graveyard)/i;
/* a card banishing, sending or Summoning itself isn't a search: Breakthrough Skill's "You can banish this card from your Graveyard, then target 1
   face-up Effect Monster" read as one, so the game said "found nothing" and paused on Fail to find after it worked (a Discord report,
   2026-12-27; many cards share the wording). Saved duels: their stored "Fail to find" is skipped (E.act, R-1682). Guard NF16 in tests/nofind.mjs. */
const SELF_RE = /\b(?:banish|remove from play|send|special summon|add) (?:both )?this (?:face-up )?card(?: and [^.;:]*?)? from (?:your|the) (?:hand or |hand, )?(?:deck|graveyard|gy|hand)(?: or graveyard| or gy)?/gi;
const noSelf = x => x.replace(SELF_RE, ' ');
function searchFrom(c) {
  // the trigger condition before a colon isn't the search: Wulf's "If this card is sent from your Deck to the GY:" read as a Deck search
  // and logged "found no valid card in the Deck" after it summoned itself (R-1249, 2026-12-05). Guard NF5 in tests/nofind.mjs.
  const d = D(c); if (!d) return null; const tx = String(PTXT(d)).replace(/[①-⑩]/g, '').replace(/[^.:;\n]*:/g, ' '), m = noSelf(tx).match(SEARCH_RE); if (!m) return null;
  const from = (m[1] || m[2] || '').toLowerCase() === 'deck' ? 'deck' : 'gy', sent = tx.replace(/\.\s+/g, '.\u0000').split('\u0000').find(x => SEARCH_RE.test(noSelf(x))) || m[0];
  return { from, what: sent.replace(/\s+/g, ' ').trim() };
}
// the effect categories a search clause can belong to (YGOPro's numbers); every bit when a verb in it says nothing about the category
function clauseCat(what) {
  const w = String(what || ''); if (/\b(?:select|take|choose|target|excavate|reveal)/i.test(w)) return -1; let n = 0;
  if (/\badd\b|\bsearch|to (?:your|the|their) hand/i.test(w)) n |= 0x8 | 0x20000;   // to the hand, search
  if (/special summon/i.test(w)) n |= 0x200; if (/\bsend\b/i.test(w)) n |= 0x20 | 0x40; if (/\bbanish|remove from play/i.test(w)) n |= 0x4;
  if (/to (?:your|the|their) deck/i.test(w)) n |= 0x10; return n || -1;
}
// does the pile hold a card the search clause asks for? true / false, or null when the clause's limits can't be read
function couldTake(pile, what) {
  const w = String(what || ''); if (/Spell\/Trap/i.test(w)) return null;   // either kind (Magical Hats): left to the old message
  /* Edison's short text can leave out "monster": Shining Angel's "Special Summon 1 LIGHT with 1500 or less ATK" fell back to "found no valid
   card" and showed the Deck instead of naming Fossil Dyna Pachycephalo's lock (a player's report R-1344, 2026-12-07). An Attribute, ATK,
   DEF, Level or Type in the clause only fits a monster. Guard NF8 in tests/nofind.mjs. */
  const kind = /\bmonsters?\b/i.test(w) || /\b(?:LIGHT|DARK|EARTH|WATER|FIRE|WIND|DIVINE)\b|\bATK\b|\bDEF\b|\bLevel\b|-Type\b/.test(w) ? 'm' : /\bSpell\b/.test(w) ? 'spell' : /\bTrap\b/.test(w) ? 'trap' : null;
  if (!kind) return null;
  if (/with the same name|named/i.test(w)) return null;   // name-matching searches: left to the old message
  // an archetype or name in quotes ("Gravekeeper's" monster): the card's name must contain it (R-1210, Zack picked option C 2026-12-05)
  const q = (w.match(/"([^"]+)"/) || [])[1], qn = q && q.toLowerCase();
  const num = re => { const m = w.match(re); const v = m && (m[1] ?? m[2]); return v != null ? +v : null; };   // either alternative's number
  const atkMax = num(/ATK of (\d+)(?: points)? or less|(\d+) or less ATK/i) ?? num(/(\d+) or less ATK/i), defMax = num(/DEF of (\d+)(?: points)? or less|(\d+) or less DEF/i);
  const lvMax = num(/Level (\d+) or (?:lower|less)/i), attr = (w.match(/\b(LIGHT|DARK|EARTH|WATER|FIRE|WIND|DIVINE)\b/) || [])[1], type = (w.match(/\b([A-Z][a-z]+(?:-[A-Z][a-z]+)?)-Type\b/) || [])[1];
  const n = v => parseInt(v, 10);
  return pile.some(c => { const d = D(c) || {};
    const isM = !!d.k && d.k !== 'spell' && d.k !== 'trap'; if (kind === 'm' ? !isM : d.k !== kind) return false;
    if (qn && !String(d.n || '').toLowerCase().includes(qn)) return false;
    if (atkMax != null && !(n(d.atk) <= atkMax)) return false; if (defMax != null && !(n(d.def) <= defMax)) return false;
    if (lvMax != null && !(n(d.lv) <= lvMax)) return false; if (attr && d.a !== attr) return false; if (type && d.r !== type) return false; return true; });
}
function noFind(g, L) {
  if (!g.cfg || !g.cfg.nofind || !g.solving || g.solving.L !== L || L.negated || !L.c) return;   // only when the game asks for it (cfg.nofind): saved duels replay unchanged
  const s = searchFrom(L.c); if (!s || g.solving.out.has(s.from + L.p)) return;
  /* the effect resolving isn't the clause's Special Summon: Mystic Swordsman LV2's destroy (category destroy only) read as its "Special Summon
     ... from your hand or Deck" level-up, logged "found no valid card" and paused on Fail to find, which looked like the level-up firing off
     a monster it destroyed by its own effect (a player's report R-1797, 2026-12-14). Guard NF13 in tests/nofind.mjs. */
  if (L.cat != null && L.cat !== 0 && /special summon/i.test(s.what) && !(L.cat & 0x200)) return;
  /* the same for the other ways a clause takes a card: Mermail Abyssmegalo's own Special Summon from the hand read as its later "add 1 "Abyss-"
     Spell/Trap from your Deck to your hand", so the player saw "found nothing" and Fail to find before the search was even asked about (a
     player's report R-2479, 2026-12-24). Saved duels: their stored "Fail to find" is skipped (E.act, R-1682). Guard NF15 in tests/nofind.mjs. */
  if (L.cat && !(L.cat & clauseCat(s.what))) return;
  /* "from your Deck or Graveyard" (Emblem of Dragon Destroyer): a card taken from the other place is a hit too. Picking Buster Blader from the GY
     read as an empty Deck search, paused on "found no valid card in your Deck" and the player was stuck (a Discord report, 2026-12-13).
     Guard NF12 in tests/nofind.mjs. */
  if (/deck,? or (?:your |the )?(?:GY|graveyard)|(?:GY|graveyard),? or (?:your |the )?deck|deck\/(?:GY|graveyard)|(?:GY|graveyard)\/deck/i.test(s.what) && (g.solving.out.has('deck' + L.p) || g.solving.out.has('gy' + L.p))) return;
  /* the resolution took a monster out of its Extra Deck, so it did something: Future Fusion's text sends its materials "from your Deck", but
   its later summon (the 2nd Standby Phase) takes the Fusion Monster from the Extra Deck, and read as an empty Deck search it paused on
   Fail to find and showed the player their Deck (a Discord report, 2026-12-07). Guard NF7 in tests/nofind.mjs. */
  if (g.solving.out.has('extra' + L.p)) return;
  /* a card the effect could have taken is there: the search didn't come up empty, the effect's condition wasn't met (Last Will with no
   monster of yours sent to the GY this turn), so it just had no effect: no "found no valid card" and no Fail to find pause (a player's
   report R-1163, 2026-12-04). Only when the clause's limits can be read; otherwise the old message stands. Guard NF3 in tests/nofind.mjs. */
  const could = couldTake(g.p[L.p][s.from === 'deck' ? 'deck' : 'gy'], s.what);
  /* a fitting card is there but the effect Special Summons and the player can't Special Summon right now (Scapegoat's "You cannot Summon
   other monsters the turn you activate this card"): say so and name the card stopping it, instead of "found no valid card" or "had no
   effect" (R-1210, Gravekeeper's Spy after Scapegoat; Zack picked option C, 2026-12-05). Read from the core with the same throwaway-memory
   probe as E.why, so any lock card works. Guard NF4 in tests/nofind.mjs. */
  /* a Special Summon by name has no word "monster" (Reborn Tengu: "Special Summon 1 "Reborn Tengu" from your Deck"), so it couldn't be read and the
     lock went unnamed (a player's report R-2423, 2026-12-24, Tengu, after Scapegoat). Only for naming the lock: the pause stays the same, so saved
     duels replay unchanged. Guard NF14 in tests/nofind.mjs. */
  /* the clause does something else first (Ice Hand: "target 1 Spell/Trap they control; destroy that target, then you can Special Summon 1 "Fire Hand""), so
     its "Spell/Trap" kept the lock from being read (R-3191, 2026-12-31, HAT, after Pot of Duality): only the Special Summon part is read. The pause stays
     as it was. Guard NF20 in tests/nofind.mjs. */
  const pile0 = g.p[L.p][s.from === 'deck' ? 'deck' : 'gy'], whole = could == null && /special summon/i.test(s.what) && couldTake(pile0, s.what + ' monster'), sumPart = could == null && !whole && L.cat !== 0 && (s.what.match(/special summon[^.;]*$/i) || s.what.match(/special summon[^.;]*/i) || [])[0];
  const named = whole || !!sumPart && couldTake(pile0, sumPart + ' monster'), sumWords = whole || !named ? s.what : sumPart;
  /* the effect resolving Summons from the Extra Deck and the clause says "Fusion Summon", not "Special Summon": Future Fusion's 2nd Standby Phase, stopped
     by Djinn Releaser of Rituals, said "found no valid card in the Deck" (a player's report R-2954, 2026-12-29). Only for naming the lock, like
     NF14: the pause stays the same. Guard NF17 in tests/nofind.mjs. */
  const fuses = could == null && L.cat != null && (L.cat & 0x40000200) && /\bfusion summon\b/i.test(s.what);
  if ((could || named) && /special summon/i.test(s.what) || fuses) {
    /* a lock on some monsters only (Koa'ki Meiru Drago: LIGHT and DARK) was named or missed by the luck of the Deck's first monster, so Mystic Tomato "had no
       effect" (a player's report R-3011, 2026-12-30, Edison). The monsters the card could take are asked about. The pause is new there, so it needs
       revision 30 and saved duels replay unchanged. Guard NF18 in tests/nofind.mjs. */
    const all = spLock(g, L.p), some = fuses ? null : spLockPile(g, L.p, s.from, sumWords + (named ? ' monster' : '')), lock = some ? some.by : all, part = !!(some && some.part);
    if (lock) { const e = { type: 'nofind', p: L.p, u: L.c.u, name: E.name(L.c), from: s.from, what: s.what, why: lock, ...(part ? { part } : {}) };
      ev(g, e); log(g, `${E.name(L.c)} couldn't Special Summon: ${lock} ${stopWords(part)}.`);
      const r = g.plays && g.plays[g.plays.length - 1]; if (r && r.c.u === L.c.u && r.turn === g.turnNo) r.stopped = { p: L.p, by: lock, part };
      if (g.cfg && g.cfg.ftfSeat === L.p && (all || g.yv >= 30 || named && !whole)) g.ftfWait = e; return; } }
  /* Goat's Last Will (its Goat script, the goatformat.com ruling notice) only counts a monster sent to the GY after it resolves, so on resolving it
     is waiting, not spent: "had no effect" read as a bug four times (players' reports R-1163, R-1513, R-1577, R-1672). Say what it waits for.
     Guard NF9 in tests/nofind.mjs. */
  if (could && GOATLIKE() && E.name(L.c) === 'Last Will') { log(g, `Last Will is waiting: the next time a monster you control is sent to the GY this turn, you can Special Summon 1 monster with 1500 or less ATK from your Deck.`); return; }
  /* the effect resolving has no category at all, so it isn't the card's search: Swap Frog's bounce (its cost returns a monster to the hand)
     read as its "send from your Deck to the GY" effect, said "found no valid card" and paused on Fail to find (a player's report R-1682,
     2026-12-13). Guard NF11 in tests/nofind.mjs. */
  if (L.cat === 0) return;   // after Last Will's line: its Goat effect has no category either
  /* a card stops adding cards from the Deck to the hand (Thunder King Rai-Oh): The White Stone of Legend "found no valid card in your Deck" with 2 Blue-Eyes
     White Dragons there (a player's report R-3085, 2026-12-30, Edison). Name the card, unless the Deck really has nothing to find. Where a fitting card
     was read, the pause is new and needs revision 31, so saved duels replay unchanged. Guard NF19 in tests/nofind.mjs. */
  if (s.from === 'deck' && could !== false && /\badd\b|to (?:your|the|their) hand/i.test(s.what) && !/special summon/i.test(s.what)) {
    const q = could == null ? [...s.what.matchAll(/"([^"]+)"/g)].map(m => m[1].toLowerCase()) : [], lock = (!q.length || g.p[L.p].deck.some(c => q.some(x => E.name(c).toLowerCase().includes(x)))) && addLock(g, L.p);
    if (lock) { const e = { type: 'nofind', p: L.p, u: L.c.u, name: E.name(L.c), from: s.from, what: s.what, why: lock, add: true };
      ev(g, e); log(g, `${E.name(L.c)} couldn't add a card: ${lock} ${ADD_STOP}.`);
      const r = g.plays && g.plays[g.plays.length - 1]; if (r && r.c.u === L.c.u && r.turn === g.turnNo) r.stopped = { p: L.p, by: lock, add: true };
      if (g.cfg && g.cfg.ftfSeat === L.p && (!could || g.yv >= 31)) g.ftfWait = e; return; } }
  if (could) { log(g, `${E.name(L.c)} had no effect.`); return; }
  const e = { type: 'nofind', p: L.p, u: L.c.u, name: E.name(L.c), from: s.from, what: s.what };
  /* "from your hand or Deck" (Silent Swordsman LV3, Mystic Swordsman LV4): the search wasn't read, so nothing said why LV3 went to the GY and
     the hand and Deck were shown (a player's report R-1680, 2026-12-13). Guard NF10 in tests/nofind.mjs. */
  ev(g, e); log(g, `${E.name(L.c)} found no valid card${s.from === 'deck' ? (/from (?:your )?hand(?: or|,) /i.test(s.what) ? ' in the hand or Deck' : ' in the Deck') : ' in the GY'}.`);
  if (g.cfg && g.cfg.ftfSeat === L.p) g.ftfWait = e;
}
// the category flags of the effect at chain link n (YGOPro's CATEGORY_*), or null when it can't be read
function effCat(g, n) {
  let out; try { out = probe(g, `local te=Duel.GetChainInfo(${n},CHAININFO_TRIGGERING_EFFECT) if te then Debug.Message('C|'..te:GetCategory()) end`); } catch (x) { return null; }
  const m = (out || []).map(x => String(x).match(/^C\|(\d+)/)).find(Boolean); return m ? +m[1] : null;
}
/* the card on the field (or already used) whose effect negates the resolving chain link, when no other link did it: Royal Decree, Jinzo, Skill Drain, Effect
   Veiler. The core says only "negated", so the Rules check couldn't name it (a player's report R-2940, 2026-12-29: Call of the Haunted under Royal Decree).
   Asked while the link resolves: first who disables the card itself, then the one face-up card that negates effects as they resolve. Only for real
   duels, never the computer's copies. Guard in tests/happened.mjs */
function disabler(g, n, L) {
  if (g.noLoop) return null;
  let out; try { out = probe(g, `local te=Duel.GetChainInfo(${n},CHAININFO_TRIGGERING_EFFECT) local c=te and te:GetHandler() if not c then return end
local function say(k,o) Debug.Message('D|'..k..'|'..o:GetControler()..'|'..o:GetLocation()..'|'..o:GetSequence()..'|'..o:GetOriginalCode()) end
for _,code in ipairs({EFFECT_DISABLE,EFFECT_DISABLE_EFFECT}) do for _,e in ipairs({c:IsHasEffect(code)}) do
  if e~=nil and type(e)~='boolean' and type(e)~='number' then local o=e:GetOwner() if o and o~=c then say('own',o) return end end end end
local f=Duel.GetFieldGroup(0,LOCATION_ONFIELD,LOCATION_ONFIELD) for x in aux.Next(f) do if x~=c and x:IsFaceup() and not x:IsDisabled() then
  for _,e in ipairs({x:GetCardEffect(EVENT_CHAIN_SOLVING)}) do if e~=nil and type(e)~='boolean' and type(e)~='number' and e:GetOwner()==x and e:IsHasType(EFFECT_TYPE_CONTINUOUS) then say('see',x) break end end end end`); } catch (x) { return null; }
  const got = (out || []).map(x => String(x).match(/^D\|(own|see)\|(\d+)\|(\d+)\|(\d+)\|(\d+)$/)).filter(Boolean);
  const card = m => findAt(g, { controller: +m[2], location: +m[3], sequence: +m[4] }), own = got.find(m => m[1] === 'own');
  if (own) { const k = card(own); return k ? pref(k) : null; }
  const see = got.map(card).filter(k => k && k !== L.c && /\bnegat/i.test(TXT(k))); return see.length === 1 ? pref(see[0]) : null;
}
// the card stopping a player's Special Summons right now (its name), or null; a blanket lock only (Scapegoat, not "from the Extra Deck")
function spLock(g, p) {
  let out; try { out = probe(g, `local tp=${coreOf(g, p)}
local c=Duel.GetFieldGroup(tp,LOCATION_DECK,0):Filter(Card.IsMonster,nil):GetFirst() if not c then return end
for _,e in ipairs({Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON)}) do
  if e~=nil and type(e)~='boolean' and type(e)~='number' then local f=e:GetTarget() local hit=true
    if f then local s,r=pcall(f,e,c,tp,SUMMON_TYPE_SPECIAL,POS_FACEUP,tp,nil) hit=(not s) or r end
    if hit then local h=e:GetHandler() local o=e:GetOwner() Debug.Message('L|'..(h and h:GetOriginalCode() or 0)..'|'..(h and o and o~=h and h:IsLocation(LOCATION_MZONE) and h:IsRitualMonster() and o:GetOriginalCode() or 0)) return end end end`); } catch (x) { return null; }
  const m = (out || []).map(x => String(x).match(/^L\|(\d+)\|(\d+)/)).find(Boolean); if (!m) return null;
  const name = code => { const d = code && ydata(code), nm = (d && (d.name || d.n)) || (Y().N && Y().N[code]) || ''; return nm ? String(nm).replace(/\s*\((?:GOAT|Edison|PC|Perfect Circle)\)\s*$/i, '') : 'A card'; };
  return +m[2] ? `${name(+m[2])} (used to Ritual Summon ${name(+m[1])})` : name(+m[1]);   // the lock sits on the Ritual Monster, the text that says so is the Tribute's (R-2954)
}
const ADD_STOP = 'stops players from adding cards from the Deck to the hand, except by drawing';
// the card stopping p from adding any card from the Deck to the hand right now (its name), or null (R-3085)
function addLock(g, p) {
  let out; try { out = probe(g, `local dk=Duel.GetFieldGroup(${coreOf(g, p)},LOCATION_DECK,0) local x=dk:GetFirst()
if not x or dk:IsExists(function(y) return not y:IsHasEffect(EFFECT_CANNOT_TO_HAND) end,1,nil) then return end
for _,e in ipairs({x:IsHasEffect(EFFECT_CANNOT_TO_HAND)}) do if e~=nil and type(e)~='boolean' and type(e)~='number' then local h=e:GetHandler() Debug.Message('A|'..(h and h:GetOriginalCode() or 0)) return end end`); } catch (x) { return null; }
  const m = (out || []).map(x => String(x).match(/^A\|(\d+)/)).find(Boolean); if (!m) return null;
  const d = ydata(+m[1]), nm = (d && (d.name || d.n)) || (Y().N && Y().N[+m[1]]) || ''; return nm ? String(nm).replace(/\s*\((?:GOAT|Edison|PC|Perfect Circle)\)\s*$/i, '') : 'A card';
}
const stopWords = part => part ? 'stops every monster it could Summon' : 'stops Summons this turn';
/* the card stopping every monster in p's Deck or Graveyard that this clause could Summon ({ by, part }), or null when one of them is free. part: other
   monsters there aren't stopped */
function spLockPile(g, p, from, what) {
  const fit = new Set(g.p[p][from].filter(c => couldTake([c], what)).map(c => E.name(c))); if (!fit.size) return null;
  let out; try { out = probe(g, `local tp=${coreOf(g, p)} local es={Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON)}
for c in aux.Next(Duel.GetFieldGroup(tp,${from === 'deck' ? 'LOCATION_DECK' : 'LOCATION_GRAVE'},0):Filter(Card.IsMonster,nil)) do local by=0
  for _,e in ipairs(es) do if by==0 and e~=nil and type(e)~='boolean' and type(e)~='number' then local f=e:GetTarget() local hit=true
    if f then local s,r=pcall(f,e,c,tp,SUMMON_TYPE_SPECIAL,POS_FACEUP,tp,nil) hit=(not s) or r end
    if hit then local h=e:GetHandler() by=h and h:GetOriginalCode() or 1 end end end
  Debug.Message('M|'..c:GetOriginalCode()..'|'..by) end`); } catch (x) { return null; }
  const name = code => { const d = ydata(code), nm = (d && (d.name || d.n)) || (Y().N && Y().N[code]) || ''; return String(nm).replace(/\s*\((?:GOAT|Edison|PC|Perfect Circle)\)\s*$/i, ''); };
  const all = (out || []).map(x => String(x).match(/^M\|(\d+)\|(\d+)$/)).filter(Boolean).map(m => [name(+m[1]), +m[2]]), its = all.filter(x => fit.has(x[0]));
  if (!its.length || its.some(x => !x[1])) return null; return { by: name(its[0][1]) || 'A card', part: all.some(x => !x[1]) };
}
// the card stopping this card (by its zone and sequence) from being Special Summoned right now (its name), or null (Magical Dimension's reason, R-1900)
function spLockFor(g, p, seq, location = LOC.HAND, theirs = false) {   // theirs: the card is on the opponent's side (Monster Reborn)
  let out; try { out = probe(g, `local tp=${coreOf(g, p)}
local c=Duel.GetFieldGroup(${theirs ? '1-tp' : 'tp'},${location},0):Filter(function(x) return x:GetSequence()==${seq} end,nil):GetFirst() if not c then return end
for _,e in ipairs({Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON)}) do
  if e~=nil and type(e)~='boolean' and type(e)~='number' then local f=e:GetTarget() local hit=true
    if f then local s,r=pcall(f,e,c,tp,SUMMON_TYPE_SPECIAL,POS_FACEUP,tp,nil) hit=(not s) or r end
    if hit then local h=e:GetHandler() Debug.Message('L|'..(h and h:GetOriginalCode() or 0)) return end end end`); } catch (x) { return null; }
  const m = (out || []).map(x => String(x).match(/^L\|(\d+)/)).find(Boolean); if (!m) return null;
  const code = +m[1], d = code && ydata(code);
  const nm = (d && (d.name || d.n)) || (Y().N && Y().N[code]) || ''; return nm ? String(nm).replace(/\s*\((?:GOAT|Edison|PC|Perfect Circle)\)\s*$/i, '') : 'A card';
}
const PN = (g, p) => g.p[p].name;
const log = (g, s) => g.log.push(s);
/* Skills (2026-12-31): what each player did, counted in the duel itself so every mode counts the same way, and Undo, a rebuilt online duel and
   the computer's lookahead copies can't count a play twice. Display and rules never read it; js/xp.js skillGain turns it into XP.
   bk monsters destroyed by battle, bd battle damage, st and me Spells/Traps and monsters destroyed by an effect, tr and sp Traps and Spells
   resolved, ns Normal and Flip Summons, ss Special, tb Tribute, xs Ritual, Fusion, Synchro and Xyz, l2 and l3 Chain Links 2 and 3+, rv cards
   brought back from the Graveyard, gf effects used there, mf monster effects, hd attacks that cost no LP, hl LP gained */
const SKC = ['bk', 'bd', 'st', 'me', 'tr', 'sp', 'ns', 'ss', 'tb', 'xs', 'l2', 'l3', 'rv', 'gf', 'mf', 'hd', 'hl'];
E.skillCount = (g, p) => { const o = {}; for (const k of SKC) if (g.sk && g.sk[p][k]) o[k] = g.sk[p][k]; return o; };
function skill(g, e) {
  const S = g.sk; if (!S) return; const add = (p, k, n = 1) => { if (S[p]) S[p][k] = (S[p][k] || 0) + n; };
  const held = () => { if (g.skA != null) add(1 - g.skA, 'hd'); g.skA = null; };   // the last attack cost the player attacked no LP
  if (e.type === 'move') {
    const L = g.solving && g.solving.L;
    if (e.destroyed && e.battle && e.from === 'm') add(1 - e.prevCtrl, 'bk');
    else if (e.destroyed && L && L.p !== e.prevCtrl) { if (e.from === 'm') add(L.p, 'me'); else if (e.from === 'st' || e.from === 'fz') add(L.p, 'st'); }
    if (e.from === 'gy' && L && L.p === e.c.owner && (e.to === 'm' || e.to === 'hand' || e.to === 'deck')) add(L.p, 'rv');
  } else if (e.type === 'summon') {
    const c = e.cs[0], d = D(c) || {}, m = g.mv && g.mv[c.u];
    if (e.how === 'xyz' || e.how === 'special' && ['ritual', 'fusion', 'synchro', 'xyz'].includes(d.k) && !(m && (m.from === 'gy' || m.from === 'ban'))) add(e.p, 'xs');   // brought back later, it's a plain Special Summon
    else add(e.p, e.how === 'special' ? 'ss' : e.how === 'normal' && (d.lv || 0) >= 5 ? 'tb' : 'ns');
  } else if (e.type === 'attack') { held(); g.skA = e.p; }
  else if (e.type === 'damage' && e.battle) { add(1 - e.p, 'bd', e.n); if (g.skA === 1 - e.p) g.skA = null; }
  else if (e.type === 'phase') held();
  else if (e.type === 'chain') { const n = g.chain.length; if (n === 2) add(e.L.p, 'l2'); else if (n > 2) add(e.L.p, 'l3'); e.L.z0 = e.L.c.zone; }
  else if (e.type === 'resolve' && !e.L.negated) { const k = (D(e.L.c) || {}).k; add(e.L.p, k === 'trap' ? 'tr' : k === 'spell' ? 'sp' : 'mf'); if (e.L.z0 === 'gy') add(e.L.p, 'gf'); }
  else if (e.type === 'heal') add(e.p, 'hl', e.n);
}
const ev = (g, e) => { skill(g, e); if (g.hooks && g.hooks.ev) g.hooks.ev(g, { turn: g.turnNo, phase: g.phase, ...e }); };
// a card on the field the player can't see (face-down, controlled by the other player) is never named to them: pick lists, attack
// targets after a replay, the log (a player's report, 2026-12-01: Brionac named a Set card, and a monster Set by Ultimate Offering was
// named in the replay's target list; Zack: "shouldnt tell player what theyre targeting if target is face down")
const hidFrom = (c, p) => !!c && ['m', 'st', 'fz'].includes(c.zone) && c.pos === 'set' && c.ctrl !== p;
const nameFor = (c, p) => hidFrom(c, p) ? (c.zone === 'm' ? 'Face-down monster' : 'Set card') : E.name(c);
// " targeting X" for the response question: the target the player can see (a face-down card is "a Set card")
const tgtWords = (g, L) => { const t = (L.t || []).filter(Boolean); if (!t.length) return ''; const nm = c => (c.pos === 'set' || c.pos === 'fdd' || c.faceDown) ? 'a Set card' : E.name(c); const n = [...new Set(t.map(nm))]; return ' targeting ' + (n.length > 2 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n.join(' and ')); };
/* the effect a player chooses as a card is activated (Evilswarm Ouroboros: one of three) is public before anyone responds, but the other player only
   saw that the card was activated (a player's Discord report, 2026-12-29, HAT). Kept on the chain link, in the log, and sent to the screen. The
   question's own text stays as it was: the computer reads it. Guard tests/chosen-effect.mjs */
function chose(g, p, text, said) {
  const L = g.chain[g.chain.length - 1]; text = String(text || '').replace(/^●\s*/, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  if (!L || L.p !== p || g.solving || !text || /^Option \d+$/.test(text)) return;
  L.chose = text; if (!said) log(g, `${PN(g, p)} chose: ${text}.`); ev(g, { type: 'chose', p, link: g.chain.length, text }); }
const note = (g, n) => { skill(g, n); if (g.hooks && g.hooks.note) g.hooks.note(g, n); };
/* Why did that happen? (v1.93, spec notes/sessions/game-design/specs/online-rooms-and-friends.md section 6): each chain link keeps what
 let it activate (ctx), the board when it started to resolve (snap) and what changed while it resolved (fx); keepPlay files it in
 g.plays when it resolves. Plain data only (card ids and names), so a copy of the duel and the online room carry it. E.happened reads it. */
const pref = (c, p, up) => c ? { u: c.u, n: E.name(c), p: p != null ? p : c.ctrl, zone: c.zone, pos: c.pos, up: up != null ? !!up : c.pos !== 'set', k: (D(c) || {}).k || '' } : null;
const fx = (g, x) => { if (g.solving && g.solving.L && g.solving.L.fx) g.solving.L.fx.push(x); };
const boardSnap = g => g.p.map((P, p) => ({ m: P.m.map(c => c && pref(c, p)), st: P.st.map(c => c && pref(c, p)), fz: P.fz ? pref(P.fz, p) : null }));
function playCtx(g, c, size, wasSet) {
  const mv = c && g.mv && g.mv[c.u], k = (D(c) || {}).k || '', recent = mv && mv.turn === g.turnNo && (g.mvN || 0) - mv.n <= 8;
  // a trigger of the card's own (destroyed, flipped, summoned) comes first: two triggers at once share a chain without responding to each other
  if (recent && k !== 'spell' && k !== 'trap') {
    // a FLIP: effect whose monster was flipped and then left the field (flipped by an attack, then destroyed by battle) still came from the flip (R-1593, Des Koala)
    if (mv.flip || (mv.flipN != null && (g.mvN || 0) - mv.flipN <= 8 && /^FLIP:/i.test(TXT(c) || ''))) return { kind: 'flip' };
    if (mv.to && mv.to !== 'm' && mv.to !== 'st' && mv.to !== 'fz') return { kind: 'self', from: mv.from, to: mv.to, destroyed: mv.destroyed, battle: mv.battle }; }
  if (g.lastSum && c && g.lastSum.u === c.u && (g.lastEv || g.winEv) === 'summon') return { kind: 'summon', c: pref(g.lastSum), how: g.lastSumHow || 'normal', self: true };
  // a Spell or Trap already face-up on the field using its effect (Snatch Steal's Standby gain), not a new activation
  const held = !wasSet && c && (c.zone === 'st' || c.zone === 'fz') && c.pos !== 'set' && !(recent && (mv.flip || mv.to === 'st' || mv.to === 'fz'));
  if (size > 1 && g.chain.length) { const P = g.chain[g.chain.length - 1]; return { kind: 'chain', by: pref(P.c), p: P.p, link: size - 1, held }; }
  const ev0 = g.lastEv || g.winEv;
  if (ev0 === 'summon' && g.lastSum) return { kind: 'summon', c: pref(g.lastSum), how: g.lastSumHow || 'normal', self: !!c && g.lastSum.u === c.u };
  if ((ev0 === 'attack' || ev0 === 'battle' || ev0 === 'damage') && g.aw && g.aw.a) return { kind: 'attack', a: pref(g.aw.a), t: g.aw.t ? pref(g.aw.t) : null };
  return { kind: 'phase', phase: g.phase, tp: g.tp, held };
}
/* a card that has each player Special Summon a monster (Magician's Circle), when one of them couldn't: who, and the card stopping them (a player's
   report, R-2722, 2026-12-27: the player had used Dark Magic Curtain that turn, and the answer never said why only the computer Summoned) */
const EACH_SS = /each player (?:can )?Special Summons?\b/i;
function shutOut(g, L) {
  if (!L.c || L.negated || !EACH_SS.test(TXT(L.c))) return null;
  const out = []; for (const p of [0, 1]) { if ((L.fx || []).some(f => f.k === 'summon' && f.c && f.c.p === p)) continue; const by = spLock(g, p); if (by) out.push({ p, by }); }
  return out.length ? out : null;
}
/* the card that negated this attack: the one resolving now (Negate Attack), or one used earlier this turn that waits for an attack (Necro Gardna in
   the Draw Phase), or null. Its text must say it negates an attack (a player's report R-2721, 2026-12-27). Guard in tests/why.mjs. */
const NEG_ATK = /\bnegat[^.;]*\battack/i, NEG_NEXT = /\bnegat[^.;]*\b(?:next|1|one) attack/i;
function negatedBy(g, a) {
  const L = g.solving && g.solving.L; if (L && L.c && NEG_ATK.test(TXT(L.c))) return E.name(L.c);
  const r = (g.plays || []).slice().reverse().find(x => { if (x.turn !== g.turnNo || x.neg) return false; const c = findU(g, x.c.u); if (c && x.ctx && x.ctx.kind === 'attack' && x.ctx.a && x.ctx.a.u === a.u && NEG_ATK.test(TXT(c))) return true;   // answered this attack, just resolved (Negate Attack)
    return x.p !== a.ctrl && c && (NEG_NEXT.test(TXT(c)) || x.phase !== 'battle' && NEG_ATK.test(TXT(c))); });
  return r ? r.c.n : null;
}
// a card that answers a Summon before it goes through (Solemn Judgment, Solemn Warning, Black Horn of Heaven, Thunder King Rai-Oh)
const SUM_NEG = /\bwould be [^.;]*\bSummoned\b|\bnegate the (?:[\w-]+ )*Summon\b/i;
function keepPlay(g, L, link) {
  if (L.kept || !g.plays) return; L.kept = true;
  g.plays.push({ id: L.id, at: L.at, c: pref(L.c, L.p), p: L.p, link, turn: L.turn, phase: L.phase, ctx: L.ctx || null, dmg: !!L.dmg, t: L.tref || (L.t || []).map(x => pref(x)),
    ...(L.c && L.ctx && L.ctx.kind === 'summon' && !L.ctx.self && SUM_NEG.test(TXT(L.c)) ? { sumNeg: true } : {}), ...(L.chose ? { chose: L.chose } : {}), neg: !!L.negated, negKind: L.negKind || null, negBy: L.negBy || null, ...(L.c && BACK_BAN.test(TXT(L.c)) ? { banu: g.p[L.p].ban.map(x => x.u) } : {}), ...(o => o ? { shut: o } : {})(shutOut(g, L)), snap: L.snap || null, fx: L.fx || [], log: g.log.slice(L.log0 != null ? L.log0 : g.log.length, g.log.length) });
  if (g.plays.length > 40) g.plays.splice(0, g.plays.length - 40);
}
/* the yes/no for an optional trigger comes with only the system "activate?" string (221), so it read "Activate X's effect?" and never said
 which effect: Black Luster Soldier - Envoy of the Beginning's second attack shares one use a turn with its banish, so a player needs to know
 (a player's report R-1343, 2026-12-07). When the card's own script has exactly one optional trigger with a description, that is the one being
 asked about: name it. Guard EY1 in tests/nofind.mjs. */
const TRIGDESC = new Map();
function trigDesc(code) {
  if (!code) return ''; if (TRIGDESC.has(code)) return TRIGDESC.get(code);
  const src = scriptReader('c' + code + '.lua') || ''; const found = [];
  for (const chunk of src.split(/Effect\.CreateEffect\(/).slice(1)) {
    const body = chunk.split(/\n\s*(?:c:RegisterEffect|Duel\.RegisterEffect)\(/)[0];
    if (!/EFFECT_TYPE_TRIGGER_O/.test(body)) continue; const k = body.match(/SetDescription\(aux\.Stringid\(id,\s*(\d+)\)\)/); if (k) found.push(+k[1]); }
  const out = found.length === 1 ? desc(code, (BigInt(code) << 20n) | BigInt(found[0])) : ''; TRIGDESC.set(code, out); return out;
}
/* the descriptions of a card's optional trigger effects, from its own script. A phase trigger (Treeborn Frog and Sinister Serpent in the Standby
 Phase, Red-Eyes Wyvern in the End Phase, a Gladiator Beast tag-out at the end of the Battle Phase) is offered inside that phase's open window
 next to any Quick-Play in hand, not in the core's trigger step, so the window read as a quiet "minor" one and the game passed it by itself
 (players' reports R-1409 to R-1425, 2026-12-09; guard in tests/chain-auto-trig.mjs). */
const TRIGIDS = new Map();
function trigIds(code) {
  if (!code) return null; if (TRIGIDS.has(code)) return TRIGIDS.get(code);
  const src = scriptReader('c' + code + '.lua') || ''; const ids = new Set(); let any = false;
  for (const chunk of src.split(/Effect\.CreateEffect\(/).slice(1)) {
    const body = chunk.split(/\n\s*(?:c:RegisterEffect|Duel\.RegisterEffect)\(/)[0];
    if (!/EFFECT_TYPE_TRIGGER_O/.test(body)) continue; any = true; const k = body.match(/SetDescription\(aux\.Stringid\(id,\s*(\d+)\)\)/); if (k) ids.add((BigInt(code) << 20n) | BigInt(+k[1])); else ids.add('nodesc'); }
  const out = any ? ids : null; TRIGIDS.set(code, out); return out;
}
// is this chain option a card's optional trigger effect? (by its description; an undescribed trigger counts when the card has one)
function isTrigSel(l) { const ids = trigIds(l.code); if (!ids) return false; let d = null; try { d = l.description != null ? BigInt(l.description) : null; } catch (e) {}
  return d != null && d !== 0n ? ids.has(d) : ids.has('nodesc'); }
/* cards that can only be used right after one event (Droll & Lock Bird after a search, Michizure after your monster goes to the GY, D.D. Trap
 Hole after a Set): the open window after that event is their one chance, but it reads "Activate a card or effect?", so Chain Auto passed
 it (a player's report R-2472, 2026-12-24; one card at a time before that: R-1717, R-1888). Read from the card's own script: an activation or Quick
 Effect whose code is an event, not free chain, a phase, an activation, an attack or a summon (those windows are asked by their own
 settings). A description shared with a free chain effect doesn't count. Guard tests/event-window.mjs */
const EVENTIDS = new Map(), NOT_EVENT = /EVENT_(?:FREE_CHAIN|PHASE|CHAIN|BECOME_TARGET|ATTACK_ANNOUNCE|BE_BATTLE_TARGET|SUMMON|SPSUMMON|FLIP|PRE_|BATTLE_START|BATTLE_CONFIRM)/;
function eventIds(code) {
  if (!code) return null; if (EVENTIDS.has(code)) return EVENTIDS.get(code);
  const vars = {}, ids = new Set(), other = new Set();
  for (const ln of (scriptReader('c' + code + '.lua') || '').replace(/--.*$/gm, '').split('\n')) { let k;
    if ((k = ln.match(/(\w+)\s*=\s*Effect\.CreateEffect\(/))) vars[k[1]] = {};
    if ((k = ln.match(/(\w+)\s*=\s*(\w+):Clone\(\)/))) vars[k[1]] = { ...(vars[k[2]] || {}) };
    if ((k = ln.match(/(\w+):SetType\((.+)\)\s*$/)) && vars[k[1]]) vars[k[1]].type = k[2];
    if ((k = ln.match(/(\w+):SetCode\((.+)\)\s*$/)) && vars[k[1]]) vars[k[1]].code = k[2];
    if ((k = ln.match(/(\w+):SetDescription\(aux\.Stringid\(id,\s*(\d+)\)\)/)) && vars[k[1]]) vars[k[1]].d = (BigInt(code) << 20n) | BigInt(+k[2]);
    if ((k = ln.match(/\bc:RegisterEffect\((\w+)/)) && vars[k[1]] && /EFFECT_TYPE_(?:ACTIVATE|QUICK_O)/.test(vars[k[1]].type || '')) { const e = vars[k[1]], id = e.d == null ? 'nodesc' : e.d;
      if (/EVENT_/.test(e.code || '') && !NOT_EVENT.test(e.code)) ids.add(id); else if (!/EVENT_/.test(e.code || '') || /EVENT_FREE_CHAIN/.test(e.code)) other.add(id); } }
  for (const x of other) ids.delete(x);
  const out = ids.size ? ids : null; EVENTIDS.set(code, out); return out;
}
function isEventSel(l) { const ids = eventIds(l.code); if (!ids) return false; let d = null; try { d = l.description != null ? BigInt(l.description) : null; } catch (e) {}
  return d != null && d !== 0n ? ids.has(d) : ids.has('nodesc'); }
/* what an effect does, where the card database's own words say something else: "Recover" for a search or a return from the Graveyard reads
 like gaining Life Points (a player's report R-2479, 2026-12-24: Mermail Abyssmegalo asked "Recover?" and the search was turned down), a
 few name another effect of the card, and a few are only "-". Used only when the effect itself is offered or named (desc with a code), never
 for a script's own option list, which can share the line (Koa'ki Meiru Crusader). Guard: tests/effect-words.mjs. */
const FXWORDS = {
  21954587: { 1: 'Add 1 "Abyss-" Spell/Trap from your Deck to your hand' },   // Mermail Abyssmegalo
  80604091: { 0: 'Pay 500 LP: Normal Summon or Set 1 monster' },   // Ultimate Offering (its own string says Special Summon)
  37781520: { 1: 'Add 1 "Abyss-" Spell/Trap from your Graveyard to your hand' },   // Mermail Abyssleed
  5861892: { 1: 'Add 1 card from your Graveyard to your hand' },   // Arcana Force EX - The Light Ruler
  23846921: { 2: "Add the top card of the opponent's Graveyard to their hand" },   // Arcana Force XXI - The World
  32314730: { 0: 'Add 1 "Koa\'ki Meiru" card from your Graveyard to your hand' },   // Koa'ki Meiru Crusader
  31560081: { 0: 'Add 1 Spell from your Graveyard to your hand' },   // Magician of Faith
  40737112: { 0: 'Add 1 Spell from your Graveyard to your hand' },   // Dark Magician of Chaos
  48505422: { 0: 'Add 1 "Six Samurai" monster from your Graveyard to your hand' },   // Legendary Six Samurai - Shinai
  57108202: { 1: 'Add 1 "Morphtronic" monster from your Graveyard to your hand' },   // Morphtronic Remoten
  57731460: { 0: 'Add 1 "Gladiator Beast" card from your Graveyard to your hand' },   // Gladiator Beast Equeste
  59509952: { 1: 'Add 1 Fairy monster from your Graveyard to your hand' },   // Archlord Kristya
  83039729: { 0: 'Add 1 "Six Samurai" monster from your Graveyard to your hand' },   // Grandmaster of the Six Samurai
  87292536: { 0: 'Add 1 "X-Saber" monster from your Graveyard to your hand' },   // XX-Saber Ragigura
  15771991: { 1: 'Add 1 Spell/Trap from your Deck to your hand' },   // Guardian Slime
  74153887: { 0: 'Add 1 "Dark Scorpion" card from your Deck or Graveyard to your hand' },   // Dark Scorpion - Meanae the Thorn
  504700125: { 0: 'Add 1 "Dark Scorpion" card from your Deck or Graveyard to your hand' },   // the same card, Goat
  71880877: { 0: 'Special Summon 1 "Super Defense Robot" monster or "Orbital 7" from your hand', 1: 'Add 1 "Super Defense Robot" monster or "Orbital 7" from your Graveyard to your hand' },   // Super Defense Robot Monki
  83519853: { 0: 'Equip 1 "Noble Arms" Equip Spell from your Deck', 1: 'Add 1 "Noble Knight" or "Noble Arms" card from your Deck to your hand' },   // Ignoble Knight of High Laundsallyn
  39537362: { 0: 'Your opponent guesses the type of 1 card in your hand' },   // Ordeal of a Traveler
  9560338: { 0: 'Use its effects for the "Spellbook" Spells in your Graveyard' },   // Reaper of Prophecy
  46291010: { 0: "Banish 1 Psychic monster from your Deck to copy its Level" },   // Psi-Beast
  94230224: { 0: 'Pay 2000 Life Points to inflict 1000 damage' },   // Needle Ball
  38757297: { 0: 'Your opponent shuffles their hand into the Deck and draws the same number' },   // Photon Leo
  10406322: { 1: "Place 1 card on the field on the top or bottom of the Deck" },   // Alsei, the Sylvan High Protector
  29357956: { 1: 'Shuffle it into the Extra Deck to Special Summon 2 "Gladiator Beast" monsters from your Deck' },   // Gladiator Beast Nerokius
  66970002: { 0: 'Return 1 Xyz Monster from your Graveyard to the Extra Deck' },   // Number C39: Utopia Ray V
  // the lines that were only "-"
  12183332: { 0: "Shuffle your Deck or your opponent's Deck" },   // Card Shuffle
  51351302: { 0: "Look at 1 Set card your opponent controls" },   // A Man with Wdjat
  770365: { 0: 'Excavate the top 5 cards of your Deck' },   // Empress of Prophecy
  15893860: { 0: "Place Ice Counters on your opponent's monsters" },   // Snowman Creator
  37164373: { 0: 'Shuffle "Madolche" cards from your Graveyard into the Deck' },   // Madolche Queen Tiaramisu
  60470713: { 0: 'Add 1 "Madolche" monster from your Deck to your hand' },   // Madolche Ticket
  73659078: { 0: 'Reveal WATER monsters to place Ice Counters' },   // Snowdust Giant
  88409165: { 0: "Return 1 monster from a Graveyard to the Deck" },   // Abyss Warrior
  95352218: { 0: 'The turn player declares a Level and sends their other monsters to the Graveyard' },   // Unification
};
function desc(code, d) {   // an effect's description string (str1..str16 of a card), or a system string
  if (d == null) return ''; const n = typeof d === 'bigint' ? d : BigInt(d); const cc = Number(n >> 20n), i = Number(n & 0xfffffn);
  if (cc) {
    const fx = code && FXWORDS[cc] && FXWORDS[cc][i]; if (fx) return fx;
    const s = Y().S[cc] || Y().S[ourIdOrCode(cc)];
    const label = (s?.[i] || '').replace(/\s{2,}/g, ' ');
    if (/^change (?:the )?battle position[.!]?$/i.test(label))
      return +code === 73580471 ? 'Activate: switch to Attack and reduce ATK to 0' : 'Activate effect: change battle position';
    return label;
  }   /* some strings carry a double space (Swap Frog's "monster  to the GY") */
  return HINTMSG[i] || '';
}
let NAMECODE = null; // YGOPro's card names to their codes, built once (main cards only: the lowest code for a name)
function byNameCode(d) { if (!d || !d.n) return 0; if (!NAMECODE) { NAMECODE = new Map(); for (const [code, nm] of Object.entries(Y().N)) { const c = +code; if (!NAMECODE.has(nm) || c < NAMECODE.get(nm)) NAMECODE.set(nm, c); } } return NAMECODE.get(d.n) || 0; }
const ourIdOrCode = c => { const d = ydata(c); return d && d.alias ? d.alias : c; };

/* ---------- running the core until someone has a real choice ---------- */
// the player's empty search waits on one "Fail to find" choice before the duel's next real choice (see noFind)
function ftfPause(g) {
  const e = g.ftfWait; if (!e || !g.prompt) return; g.ftfWait = null;
  g.ftfHold = { prompt: g.prompt, sel: g.sel, steps: g.steps };
  g.prompt = { p: e.p, type: 'choose', text: e.add ? `${e.name} couldn't add a card: ${e.why} ${ADD_STOP}.` : e.why ? `${e.name} couldn't Special Summon: ${e.why} ${stopWords(e.part)}.` : `${e.name} found no valid card${e.from === 'deck' ? (/from (?:your )?hand(?: or|,) /i.test(e.what || '') ? ' in your hand or Deck' : ' in your Deck') : ' in your Graveyard'}.`, opts: [{ key: 'ftf', label: 'Fail to find' }], min: 1, max: 1, nofind: e };
  g.sel = null; g.steps = null;
}
/* Bluff online (a player's idea I-3022, 2026-12-31): a player with nothing to chain was never asked, the core's empty chance was passed on the spot, so the
 other player saw the play go straight through and knew. The room names the seats on Bluff in g.hushFor; at an empty chance of theirs the duel stops with a
 prompt marked hush, which nobody answers, and the room goes on with E.unhush after the wait Bluff has. It is no answer: nothing goes in the history, so a
 duel rebuilt from its answers (rewind, Cancel, a replay) plays the same without it. Left out: my own plays and open moments on my turn (js/game.js bluffMs
 doesn't wait there either), the Damage Step (4 or 5 empty chances a battle, and almost never a card for them), the moment a Summon can be negated
 (only a card like Solemn Judgment is asked there, so a wait would set the empty hand apart), after a hand-size discard (a holder isn't asked either), and no hand with nothing Set, which the other player can see. Guard tests/bluff.mjs */
function hushOk(g, p) {
  if (!g.hushFor || !g.hushFor[p] || g.eotD) return false; const P = g.p[p];
  if (g.inDmg || !P.hand.length && !P.st.some(c => c && c.pos === 'set')) return false;
  const top = g.chain[g.chain.length - 1]; if (!top && g.hushW && g.hushW.att) return false;
  return p !== g.tp || !!top && top.p !== p;
}
/* five open moments of a turn where the core sends no empty chance at all, only a real one: the end of the Draw Phase (hint 20), the Standby Phase (21), the start
 (28) and end (25) of the Battle Phase and the End Phase (26). A player with a card is asked there, so the turn player's opponent on Bluff is held there too, just
 before the core's message that leaves the moment, unless they were asked in it. hushW: the moment last announced and the ones this seat was asked in, this turn. */
const LEAVES = { 2: 20, 4: 21, 256: 25 };
function hushDue(g, m) {
  if (!g.hushFor) return false; const t = T()[m.type], opp = 1 - g.tp, W = g.hushW || (g.hushW = { at: 0, seen: [] });
  if (t === 'HINT') { if (m.hint_type === 1) W.at = Number(m.hint); return false; }
  if (/^(?:SP|FLIP)?SUMMONING$/.test(t)) { W.att = true; return false; } if (/SUMMONED$/.test(t) || t === 'SELECT_IDLECMD' || t === 'CHAIN_END') W.att = false;
  if (t === 'SELECT_CHAIN') { if (seatOf(g, m.player) === opp) W.seen.push(W.at); return false; }
  const at = t === 'NEW_TURN' ? 26 : t === 'NEW_PHASE' ? (Number(m.phase) === 512 && g.phase === 'battle' ? 25 : LEAVES[Number(m.phase)]) : t === 'SELECT_BATTLECMD' ? 28 : SELECTS.has(t) && g.phase === 'end' ? 26 : 0;
  const due = !!at && !W.seen.includes(at) && hushOk(g, opp); if (at) W.seen.push(at);
  if (t === 'NEW_TURN' && !due) W.seen = []; if (t === 'NEW_PHASE' && Number(m.phase) === 8) W.seen = W.seen.filter(x => x !== 28 && x !== 25);
  return due;
}
const hushAsk = (g, p, rest) => { g.prompt = { p, type: 'respond', hush: true, text: '', opts: [], min: 0, max: 0 }; g.sel = null; g.hushRest = rest || null; };
E.unhush = function (g) { if (!g.prompt || !g.prompt.hush) return g; use(g); const rest = g.hushRest; g.prompt = null; g.sel = null; g.hushRest = null; run(g, rest ? null : { type: MOD.OcgResponseType.SELECT_CHAIN, index: null }, rest); return g; };
function run(g, resp, rest) {
  use(g); g.dirty = true;
  if (resp) setResponse(g.h, resp);
  for (let guard = 0; guard < 5000; guard++) {
    const go = rest; rest = null; const st = go ? go.st : LIB.duelProcess(g.h), msgs = go ? go.msgs : LIB.duelGetMessage(g.h);   // go: the messages a Bluff wait stopped in front of
    g.dirty = true;   // the core moved on: a probe here (noFind's spLock) must save this memory, not an older copy (a probe clears dirty; R-1221 froze rewinding to it)
    if (g.optAt && !go) subStep5(g, msgs);
    let sel = null;
    if (root.YGO_TRACE && !go) for (const m of msgs) root.YGO_TRACE(g, m); // debugging: every core message (tests only)
    for (let i = 0; i < msgs.length; i++) { const m = msgs[i]; if (hushDue(g, m)) { sync(g); hushAsk(g, 1 - g.tp, { st, msgs: msgs.slice(i) }); return; } const r = apply(g, m); if (r) sel = m; }
    if (g.winner != null) { g.prompt = null; sync(g); return; }
    if (st === MOD.OcgProcessResult.END) { g.prompt = null; sync(g); return; }
    if (st === MOD.OcgProcessResult.CONTINUE) continue;
    sync(g);
    if (!sel) { g.prompt = null; return; }
    const auto = surface(g, sel);
    if (auto && auto.hush) { hushAsk(g, seatOf(g, sel.player)); return; }   // the online room holds this empty chance a moment, then goes on (E.unhush)
    if (auto === true) { ftfPause(g); return; }            // g.prompt is set: a real choice (after a "Fail to find" pause, if one is due)
    setResponse(g.h, auto);       // answered here (zones, chain order, empty windows, the steps inside one of our answers)
  }
  throw new Error('YGOPro: the duel did not reach a choice');
}
const SELECTS = new Set(['SELECT_IDLECMD', 'SELECT_BATTLECMD', 'SELECT_CHAIN', 'SELECT_EFFECTYN', 'SELECT_YESNO', 'SELECT_OPTION', 'SELECT_CARD', 'SELECT_TRIBUTE', 'SELECT_UNSELECT_CARD', 'SELECT_POSITION', 'SELECT_PLACE', 'SELECT_DISFIELD', 'SELECT_SUM', 'SELECT_COUNTER', 'SORT_CARD', 'SORT_CHAIN', 'ANNOUNCE_RACE', 'ANNOUNCE_ATTRIB', 'ANNOUNCE_CARD', 'ANNOUNCE_NUMBER', 'ROCK_PAPER_SCISSORS', 'SELECT_CARD_CODES']);
let MT = null; const T = () => MT || (MT = Object.fromEntries(Object.entries(MOD.OcgMessageType).map(([k, v]) => [v, k])));

// one message from the core: update the duel, write the log, tell the game what happened; returns true for a choice
/* field changes, counted for quieter phase changes (spec 6b, Zack 2026-12-04: "yes"): a phase window where none of these happened
 since your last chance is marked minor, so Fewer response prompts passes it */
const FIELD_EV = new Set(['MOVE', 'SUMMONING', 'SPSUMMONING', 'FLIPSUMMONING', 'SET', 'POS_CHANGE', 'CHAINING', 'ATTACK', 'DAMAGE', 'PAY_LPCOST', 'RECOVER', 'ADD_COUNTER', 'REMOVE_COUNTER', 'EQUIP', 'SWAP', 'FIELD_DISABLED']);
function apply(g, m) {
  const t = T()[m.type];
  if (SELECTS.has(t)) return true;
  if (FIELD_EV.has(t)) g.evN = (g.evN || 0) + 1;
  switch (t) {
    case 'RETRY': throw new Error('YGOPro refused that answer');
    case 'HINT': if (m.hint_type === 3) g.selHint = Number(m.hint); break;
    case 'FIELD_DISABLED': g.noZone = m.field_mask >>> 0; break;   // the core sends the whole list again each time it changes
    case 'NEW_TURN': g.eotD = false; if (g.later) g.later = g.later.filter(d => dueTurn(d) >= g.turnNo + 1); g.turnNo++; g.prevPh = null; g.tp = seatOf(g, m.player); g.ns = [0, 0]; timers(g, 'turn'); log(g, `— Turn ${g.turnNo}: ${PN(g, g.tp)} —`); g.lastEv = 'turn'; break;
    case 'NEW_PHASE': { g.ipOk = false; const ph = PH[m.phase] || g.phase; if (m.phase === 32) { g.lastEv = 'damage'; break; } if (ph !== g.phase || m.phase === 8) { if (ph !== g.phase) g.prevPh = ph === 'draw' ? null : g.phase; g.phase = ph; if (ph !== 'draw') log(g, `${PN(g, g.tp)} entered the ${PHNAME[ph]}.`); if (ph === 'standby' || ph === 'end') timers(g, ph); ev(g, { type: 'phase', ph, tp: g.tp }); g.lastEv = 'phase'; } break; }
    case 'DRAW': { const p = seatOf(g, m.player), P = g.p[p];
      /* the drawn card by name, the top-most copy first: after a shuffle (Pot of Avarice puts 5 monsters on top and then shuffles) our Deck
         order is stale until sync(), and popping the top drew a returned monster, which then turned into the real card in the hand
         (a player's video, Dec 5). Falls back to the top card when the name isn't known */
      for (let i = 0; i < m.drawn.length; i++) { const code = m.drawn[i] && m.drawn[i].code; let k = -1; if (code) for (let j = P.deck.length - 1; j >= 0; j--) if (P.deck[j] && P.deck[j].code === code) { k = j; break; }
        const c = k >= 0 ? P.deck.splice(k, 1)[0] : P.deck.pop(); if (!c) break; c.zone = 'hand'; P.hand.push(c); ev(g, { type: 'move', c, from: 'deck', to: 'hand', reason: 'draw', prevCtrl: p }); }
      fx(g, { k: 'draw', p, n: m.drawn.length });
      log(g, `${PN(g, p)} drew ${m.drawn.length === 1 ? 'a card' : m.drawn.length + ' cards'}.`); break; }
    case 'MOVE': {
      const from = m.from, to = m.to; let c = findAt(g, from);
      if (!c || (m.card && c.code !== m.card)) { const z = zoneName(from), p = from ? seatOf(g, from.controller) : 0; const P = g.p[p]; const L = z === 'm' || z === 'st' ? P[z].filter(Boolean) : z === 'fz' ? [P.fz] : z ? P[z] : []; c = (L || []).find(x => x && x.code === m.card) || null; }
      const fz = zoneName(from), tz = zoneName(to); const wasField = fz === 'm' || fz === 'st' || fz === 'fz'; const snap = c ? { faceUp: c.pos && c.pos !== 'set' } : null;
      // Edison, End of Turn Discard (compendium, revision 3): a discard for hand size limits what can be chained until that chain ends
      if (!GOATLIKE() && g.yv >= 3 && g.phase === 'end' && fz === 'hand' && tz === 'gy' && (m.reason & 0x400)) g.eotD = true;
      if (!c) { c = newCard(g, m.card, to ? seatOf(g, to.controller) : 0); }
      const prevCtrl = c.ctrl;
      if (XYZ() && from?.overlay_sequence != null) {
        const host = overlayHost(g,from);
        if (host?.materials?.[from.overlay_sequence] === c) {
          host.materials.splice(from.overlay_sequence,1);
          if (!host.materials.length) delete host.materials;
        }
      }
      if (g.yv === 10 && (fz === 'm' || fz === 'st' || fz === 'fz')) { c.leftCtrl = prevCtrl; c.leftAt = g.history.length; }   // revision 10 (R-1920): who controlled it as it left, for its trigger's log line
      // take it out of where it was, put it where it goes (sync() checks this against the core right after)
      if (fz) { const P = g.p[seatOf(g, from.controller)]; if (fz === 'm' || fz === 'st') { const i = P[fz].indexOf(c); if (i >= 0) P[fz][i] = null; } else if (fz === 'fz') { if (P.fz === c) P.fz = null; } else { const i = P[fz].indexOf(c); if (i >= 0) P[fz].splice(i, 1); } }
      if (tz) { const p = seatOf(g, to.controller), P = g.p[p]; c.ctrl = p; c.zone = tz;
        if (tz === 'm' || tz === 'st') { P[tz][to.sequence] = c; c.turnIn = g.turnNo; } else if (tz === 'fz') P.fz = c; else P[tz].splice(Math.min(to.sequence, P[tz].length), 0, c);
        c.pos = posOf(to.position, tz) || (tz === 'gy' || tz === 'ban' ? 'up' : null); if (tz !== 'm' && tz !== 'st' && tz !== 'fz') c.owner = p; }
      else if (XYZ() && to?.overlay_sequence != null) {
        const host = overlayHost(g,to);
        c.zone = 'material';
        c.pos = 'up';
        if (host) (host.materials ??= [])[to.overlay_sequence] = c;
      } else c.zone = 'gone';
      /* Silent Psychic Wizard brings back the monster it banished once it goes to the Graveyard (a player's report, 2026-12-26): which one is noted
       on the Wizard, for the computer's scoring. By its number, so a copy of the duel keeps it. Display and rules don't use it. */
      if (c.backU != null) delete c.backU;
      /* a Field Spell its controller replaced by activating a new one misses the timing of its "When this card is destroyed ... you can" (Geartown,
         revision 27, R-2867): noted on the card with the new one's name, for the rules check. Replaced by a Set one or by the opponent's: not noted. */
      if (c.missedBy) delete c.missedBy;
      delete c.gyBy; if (tz === 'gy') gyNote(g, c, m.reason);
      if (g.yv >= 27 && fz === 'fz' && tz === 'gy' && (m.reason & 0x401) === 0x401) g.fzOut = { u: c.u, p: prevCtrl };
      else if (g.fzOut) { const old = g.fzOut; g.fzOut = null; if (tz === 'fz' && c.ctrl === old.p && c.pos !== 'set') for (const P of g.p) for (const x of P.gy) if (x.u === old.u) x.missedBy = E.name(c); }
      if (tz === 'ban' && g.solving && g.solving.L && g.solving.L.c && g.solving.L.c.zone === 'm' && BRINGS_BACK.has(E.name(g.solving.L.c))) g.solving.L.c.backU = c.u;
      const reason = m.reason & R.DRAW ? 'draw' : m.reason & R.DISCARD ? 'discard' : m.reason & R.COST ? 'cost' : m.reason & R.BATTLE ? 'battle' : m.reason & R.EFFECT ? 'effect' : m.reason & R.SUMMON ? 'summon' : null;
      if (g.solving && (fz === 'deck' || fz === 'gy' || fz === 'extra') && (m.reason & R.DRAW) === 0) g.solving.out.add(fz + seatOf(g, from.controller));
      const hid = fz === 'deck' && tz === 'hand' && hiddenAdd(g), down = tz === 'ban' && c.pos === 'set', wasDown = fz === 'ban' && !!snap && !snap.faceUp;   // down: banished face-down now; wasDown: leaves the banished cards from face-down
      ev(g, { type: 'move', c, from: fz, to: tz, reason, hidden: hid, destroyed: !!(m.reason & R.DESTROY), battle: !!(m.reason & R.BATTLE), wasField, snap, prevCtrl });
      g.mvN = (g.mvN || 0) + 1; if (g.mv) { const pv = g.mv[c.u]; g.mv[c.u] = { n: g.mvN, turn: g.turnNo, from: fz, to: tz, destroyed: !!(m.reason & R.DESTROY), battle: !!(m.reason & R.BATTLE), flipN: pv && pv.turn === g.turnNo ? (pv.flip ? pv.n : pv.flipN) : undefined }; }
      if (!(m.reason & R.DRAW)) fx(g, { k: 'move', c: pref(c, prevCtrl, snap ? snap.faceUp : true), toP: tz ? seatOf(g, to.controller) : null, from: fz, to: tz, destroyed: !!(m.reason & R.DESTROY), cost: !!(m.reason & R.COST) });
      /* Dragons discarded or Tributed from the hand or field this turn, per player, counted the way Super Rejuvenation's script
       counts them (2026-12-01): its draws come in the End Phase, past where the computer looks ahead, so it reads them here */
      if ((fz === 'hand' || fz === 'm') && m.reason & (R.DISCARD | R.RELEASE) && /Dragon/.test((D(c) || {}).r || '')) {
        if (!g.dOut || g.dOut[0] !== g.turnNo) g.dOut = [g.turnNo, 0, 0]; g.dOut[1 + prevCtrl]++; }
      /* a token leaving the field goes nowhere (no tz): it still gets its line, or Jowgen destroying Sheep Tokens looked like it did
       nothing (a player's report, R-1173, 2026-12-04) */
      if (wasField && !tz && fz === 'm') log(g, `${E.name(c)} ${m.reason & R.DESTROY ? 'was destroyed' : 'left the field'}.`);
      else if (wasField && tz && !['m', 'st', 'fz'].includes(tz)) log(g, `${(down || ['hand', 'deck', 'extra'].includes(tz)) && !(snap && snap.faceUp) ? (fz === 'm' ? 'A face-down monster' : 'A Set card') : E.name(c)} ${m.reason & R.DESTROY ? 'was destroyed' : tz === 'gy' ? 'was sent to the GY' : tz === 'ban' ? 'was banished' + (down ? ' face-down' : '') : tz === 'hand' ? 'returned to the hand' : 'left the field'}.`);
      else if (fz === 'hand' && tz === 'gy' && m.reason & R.DISCARD) log(g, `${PN(g, prevCtrl)} discarded ${E.name(c)}.`);
      else if ((fz === 'deck' || fz === 'gy' || fz === 'ban') && tz === 'hand') log(g, hid ? `${PN(g, c.ctrl)} added a card from the Deck to the hand.` : wasDown ? `${PN(g, c.ctrl)} added a face-down banished card to the hand.` : `${PN(g, c.ctrl)} added ${E.name(c)} to the hand.`);
      else if (fz === 'hand' && tz === 'deck') log(g, `${PN(g, prevCtrl)} returned ${snap && snap.faceUp || g.revealed && g.revealed.has(c) ? E.name(c) : 'a card'} to the Deck.`);
      else if (down && (fz === 'hand' || fz === 'deck')) log(g, `${PN(g, prevCtrl)} banished a card from the ${fz === 'hand' ? 'hand' : 'Deck'} face-down.`);   // never its name: the log is one text for both players
      else if (fz === 'hand' && (tz === 'gy' || tz === 'ban')) log(g, `${PN(g, prevCtrl)} ${tz === 'gy' ? 'sent' : 'banished'} ${E.name(c)}${tz === 'gy' ? ' to the GY' : ''} from the hand.`);
      else if (fz === 'deck' && (tz === 'gy' || tz === 'ban')) log(g, `${E.name(c)} was ${tz === 'gy' ? 'sent from the Deck to the GY' : 'banished from the Deck'}.`);
      else if ((fz === 'gy' || fz === 'ban') && tz === 'deck') log(g, `${wasDown ? 'A face-down banished card' : E.name(c)} was shuffled into the Deck.`);
      else if (fz === 'gy' && tz === 'ban') log(g, `${E.name(c)} was banished from the GY${down ? ' face-down' : ''}.`);
      break; }
    case 'SUMMONING': case 'SPSUMMONING': case 'FLIPSUMMONING': {
      const c = findAt(g, m); const p = seatOf(g, m.controller); if (c) { c.pos = posOf(m.position, 'm'); c.code = m.code || c.code; }
      const how = t === 'SUMMONING' ? 'normal' : t === 'FLIPSUMMONING' ? 'flip' : XYZ() && c?.materials?.length && E.rank(c) ? 'xyz' : 'special'; if (how === 'normal') g.ns[p]++; g.lastSumHow = how; if (c) fx(g, { k: 'summon', c: pref(c), how });
      log(g, `${PN(g, p)} ${how === 'normal' ? 'Normal Summoned' : how === 'flip' ? 'Flip Summoned' : how === 'xyz' ? 'Xyz Summoned' : 'Special Summoned'} ${c ? E.name(c) : 'a monster'}.`);
      if (c && how === 'special') gyFor(g, c);
      if (c) ev(g, { type: 'summon', cs: [c], how, p }); g.lastEv = 'summon'; g.lastBy = sumBy(g, p); g.lastSum = c;
      g.ipOk = p === g.tp && (!g.chain.length
        /* revision 8 (2026-12-11, a player's report R-1543): a summon made by the resolving Chain Link 1, the last thing that happens before the chain
           ends, keeps it too. edisonformat.com's priority page: after Player A Ritual Summons Demise, King of Armageddon (nothing triggered),
           A keeps priority and Ignition Effect Priority, before the opponent's Torrential Tribute. A chain that resolves without a summon still gives none */
        || (g.yv >= 8 && !GOATLIKE() && !!g.solving && g.solving.L === g.chain[0]));   // Edison ignition priority: your own summon outside a chain, or by Chain Link 1 as it resolves
      break; }
    /* the summon went through: its second window (Bottomless Trap Hole, Torrential Tribute) is about the summon too. Passing the first
       window (Solemn Judgment) used the event up, so this one read "Activate a card or effect?" and 1.92's Chain Auto passed it on the
       computer's turn (a player's report R-1402, 2026-12-08; guard in tests/edison-reports.mjs) */
    /* revision 17 (a player's report R-2480, 2026-12-24): the turn player's own window to negate the Summon (their Set Solemn Judgment) comes before
       it goes through, and passing it used up ignition priority, so Dark Grepher's effect was never offered before Bottomless Trap Hole. The one
       chance per Summon starts when the Summon is successful. Guard tests/rev17-priority.mjs */
    case 'SUMMONED': case 'SPSUMMONED': case 'FLIPSUMMONED': if (g.lastSum && !g.chain.length) { g.lastEv = 'summon'; const q = g.lastSum.ctrl != null ? g.lastSum.ctrl : g.tp; g.lastBy = sumBy(g, q); if (g.yv >= 17 && q === g.tp) g.ipOk = true; } break;
    case 'SET': { const c = findAt(g, m); const p = seatOf(g, m.controller); if (c) c.pos = 'set';
      if (m.location === LOC.MZONE) g.ns[p]++;   // a Set monster uses the turn's Normal Summon too: only Summons were counted, so after a Set the Rules check named no reason (R-2267)
      log(g, `${PN(g, p)} Set ${m.location === LOC.MZONE ? 'a monster' : 'a card'}.`); if (c) ev(g, { type: 'set', c }); break; }
    case 'POS_CHANGE': { const c = findAt(g, m); if (!c) break; const was = c.pos; c.pos = posOf(m.position, zoneName(m)); fx(g, { k: 'pos', c: pref(c), was, pos: c.pos }); if (was === 'set' && c.pos !== 'set' && g.mv) { g.mvN = (g.mvN || 0) + 1; g.mv[c.u] = { n: g.mvN, turn: g.turnNo, flip: true }; }
      if (was === 'set' && c.pos !== 'set') { log(g, `${E.name(c)} was flipped face-up.`); ev(g, { type: 'flip', c, p: c.ctrl }); } else { if (c.pos === 'set') log(g, `${E.name(c)} was turned face-down.`); else log(g, `${PN(g, c.ctrl)} changed ${E.name(c)} to ${c.pos === 'atk' ? 'Attack' : 'Defense'} Position.`); ev(g, { type: 'pos', c }); } break; }
    case 'CHAINING': { g.ipOk = false; const c = findAt(g, m) || findAt(g, { controller: m.triggering_controller, location: m.triggering_location, sequence: m.triggering_sequence }); const p = seatOf(g, m.controller);
      const wasSet = !!c && c.pos === 'set'; if (c && c.pos === 'set') c.pos = c.zone === 'm' ? 'atk' : 'up';
      const L = { c: c || newCard(g, m.code, p), p, t: [], negated: false }; L.id = g.playN = (g.playN || 0) + 1; L.at = g.history.length; /* the move that led to it: a judge's Go back rewinds to before it */ L.ctx = playCtx(g, L.c, m.chain_size, wasSet); L.turn = g.turnNo; L.phase = g.phase; L.dmg = !!g.inDmg; L.log0 = g.log.length; g.chain.push(L);
      if (g.lastAct && c && g.lastAct.u === c.u && g.lastAct.p !== p) L.p = g.lastAct.p;   // the opponent used this player's card (Royal Oppression)
      else if (!g.lastAct && c && g.yv === 10 && c.leftAt === g.history.length && c.leftCtrl != null && c.leftCtrl !== p && (c.zone === 'gy' || c.zone === 'ban')) L.p = c.leftCtrl;   // a mandatory trigger of a monster the other player controlled when it left (Sangan, R-1920)
      g.lastAct = null;
      log(g, `${PN(g, L.p)} activated ${L.p !== p && c ? `${PN(g, p) === 'You' ? 'your' : PN(g, p) + "'s"} ` : ''}${E.name(L.c)}${D(L.c) && D(L.c).k !== 'spell' && D(L.c).k !== 'trap' ? "'s effect" : ''}${m.chain_size > 1 ? ` (Chain Link ${m.chain_size})` : ''}.`);
      note(g, { type: 'chain', L }); g.lastEv = 'chain'; g.lastBy = p; g.lastChain = L; break; }
    // targets YGOPro picks after the activation (Brain Control, a player's report R-1053, 2026-12-01): the screen is told so it rings them
    case 'BECOME_TARGET': { const L = g.chain[g.chain.length - 1]; const cs = []; if (L) for (const l of m.cards) { const c = findAt(g, l); if (c) { L.t.push(c); cs.push(c); (L.tref = L.tref || []).push(pref(c)); } } if (cs.length) ev(g, { type: 'target', cs, p: L.p, link: g.chain.length }); break; }
    case 'CHAIN_NEGATED': case 'CHAIN_DISABLED': { const L = g.chain[m.chain_size - 1]; if (L) { L.negated = true; L.negKind = t === 'CHAIN_NEGATED' ? 'activation' : 'effect'; if (g.solving && g.solving.L !== L) L.negBy = pref(g.solving.L.c); else if (t === 'CHAIN_DISABLED') L.negBy = disabler(g, m.chain_size, L); log(g, `${E.name(L.c)}'s ${t === 'CHAIN_NEGATED' ? 'activation' : 'effect'} was negated.`); } break; }
    case 'CHAIN_SOLVING': { const L = g.chain[m.chain_size - 1]; g.solving = L ? { L, out: new Set() } : null; if (L) { L.snap = boardSnap(g); L.fx = []; L.log1 = g.log.length; if (g.cfg && g.cfg.nofind && L.c && searchFrom(L.c)) L.cat = effCat(g, m.chain_size); } break; }
    case 'CHAIN_SOLVED': { const L = g.chain[m.chain_size - 1]; if (L) { keepPlay(g, L, m.chain_size); note(g, { type: 'resolve', L }); noFind(g, L); later(g, L); } g.solving = null; break; }
    case 'CHAIN_END': for (let i = 0; i < g.chain.length; i++) if (!g.chain[i].kept) keepPlay(g, g.chain[i], i + 1); g.chain = []; g.eotD = false; break;
    case 'ATTACK': { const a = findAt(g, m.card), d = m.target ? findAt(g, m.target) : null; if (!a) break; g.aw = { a, t: d }; // Simulation clones share the old record. Never append into the parent duel.
      g.atkd = { t: g.turnNo, u: g.atkd?.t === g.turnNo ? [...g.atkd.u, a.u] : [a.u], d: [...(g.atkd?.t === g.turnNo ? g.atkd.d || [] : []), ...(d ? [d.u] : [])] }; // who attacked this turn (the computer saves a one-target attack Trap for a bigger attacker still to come)
      if (a.nameAs) g.asAtk = { t: g.turnNo, n: E.name(a), as: a.nameAs, p: a.ctrl };   // replaced whole, never changed in place
      log(g, d ? `${E.name(a)} attacks ${d.pos === 'set' ? 'a face-down monster' : E.name(d)}.` : `${E.name(a)} attacks directly.`);
      ev(g, { type: 'attack', a, t: d, p: a.ctrl }); g.lastEv = 'attack'; g.lastBy = a.ctrl; g.lastAtk = a; break; }
    /* what this attack did, kept on the attacker for the rules check (R-2745, 2026-12-27: a player asked why Plasma Vice did no piercing damage; it did 1000 and
       the answer only said it had attacked). Replaced whole, never changed in place: a copy of the duel shares it. Guard in tests/why.mjs. */
    case 'BATTLE': g.inBattle = true; g.lastEv = 'battle'; if (g.aw && g.aw.a) { const { a, t } = g.aw, A = m.card || {}, T = m.target || {}, def = !!t && t.pos !== 'atk';
      g.bat = { t: g.turnNo, u: [...(g.bat?.t === g.turnNo ? g.bat.u : []), a.u, ...(t ? [t.u] : [])] };   // whose battle reached damage calculation this turn; replaced whole, never changed in place
      a.hit = { turn: g.turnNo, atk: A.attack, d0: 0, d1: 0, ...(t ? { on: E.name(t), tu: t.u, def, val: def ? T.defense : T.attack, ...(def && /piercing|inflict the difference/i.test(TXT(a)) ? { pierce: true } : {}) } : {}) }; } break;
    // an attack stopped by a card (Necro Gardna banished earlier in the turn, Negate Attack, Sakuretsu's chain...): the core sends ATTACK_DISABLED and
    // the log used to say nothing, so the attack just looked swallowed (a player's report R-1546, 2026-12-11: Garoth's attack "did nothing")
    case 'ATTACK_DISABLED': if (g.aw && g.aw.a) { g.aw.a.atkNegT = g.turnNo; g.aw.a.atkNegBy = negatedBy(g, g.aw.a); } if (g.aw && g.aw.a) log(g, `${E.name(g.aw.a)}'s attack was negated.`); break;
    // the Damage Step is its own window for both players, the attacker included (Honest on your own attack: a player's report behind
    // guard ATK1; the "your own attack" skip below had swallowed it, 2026-12-01)
    // the cards meet only once the Battle Step's window has closed (a player's idea I-1369, Hotfix v763: Mirror Force resolved after the hit
    // had already shown); display only, the screen plays the attack's lunge on this event
    case 'DAMAGE_STEP_START': if (g.aw) ev(g, { type: 'clash', a: g.aw.a, t: g.aw.t, p: g.aw.a.ctrl }); if (g.yv >= 2) { g.lastEv = 'damage'; g.inDmg = true; } break;
    // the next chance is after damage, not in it: named as after the battle, never "Damage Step" (a player's report, 2026-12-03: Waboku was offered
    // in a window labeled "Damage Step"; the core had already left it, and Waboku can't be activated in the Damage Step)
    case 'DAMAGE_STEP_END': g.inBattle = false; g.inDmg = false; if (g.yv >= 2 && (g.lastEv === 'damage' || g.lastEv === 'battle')) g.lastEv = 'bstep'; break;
    case 'DAMAGE': { const p = seatOf(g, m.player);
      // how many monsters the hit player's Graveyard held when this monster's battle damage landed (the rules check on Kycoo, R-2320)
      if (g.inBattle && g.aw) for (const x of [g.aw.a, g.aw.t]) if (x && x.ctrl !== p) x.dmgGy = { t: g.turnNo, n: g.p[p].gy.filter(c => /monster|normal|effect|ritual|fusion|synchro|xyz/i.test((D(c) || {}).k || '') && !['spell', 'trap'].includes((D(c) || {}).k)).length };
      if (g.inBattle && g.aw && g.aw.a && g.aw.a.hit && g.aw.a.hit.turn === g.turnNo) { const h = g.aw.a.hit, k = p === g.aw.a.ctrl ? 'd0' : 'd1'; g.aw.a.hit = { ...h, [k]: h[k] + m.amount }; }   // d1: to the player attacked, d0: to the attacker's own side
      fx(g, { k: 'damage', p, n: m.amount }); g.p[p].lp = Math.max(0, g.p[p].lp - m.amount); log(g, `${PN(g, p)} took ${m.amount} ${g.inBattle ? 'battle ' : ''}damage.`); ev(g, { type: 'damage', p, n: m.amount, battle: !!g.inBattle }); break; }
    case 'PAY_LPCOST': { const p = seatOf(g, m.player); g.p[p].lp = Math.max(0, g.p[p].lp - m.amount); log(g, `${PN(g, p)} paid ${m.amount} LP.`); ev(g, { type: 'damage', p, n: m.amount, battle: false }); break; }
    case 'RECOVER': { const p = seatOf(g, m.player); fx(g, { k: 'recover', p, n: m.amount }); g.p[p].lp += m.amount; skill(g, { type: 'heal', p, n: m.amount }); log(g, `${PN(g, p)} gained ${m.amount} LP.`); break; }
    case 'LPUPDATE': { const p = seatOf(g, m.player); g.p[p].lp = m.lp; break; }
    case 'WIN': { g.winner = m.player === 2 ? -1 : seatOf(g, m.player); g.wr = m.reason; const lp0 = g.p[0].lp <= 0, lp1 = g.p[1].lp <= 0;
      g.why = lp0 && lp1 ? 'Both players hit 0 LP' : lp0 || lp1 ? `${PN(g, lp0 ? 0 : 1)} hit 0 LP` : g.winner >= 0 ? `${PN(g, 1 - g.winner)} lost` : 'Draw';
      /* a draw where both players can't draw (both Decks run out on one effect, Card Destruction) has no loser to name: it crashed here
       in a random Goat duel, 2026-12-02 (game-engine) */
      if (m.reason === 2) g.why = g.winner >= 0 ? `${PN(g, 1 - g.winner)} couldn't draw` : "Neither player could draw"; log(g, g.why + '.'); break; }
    // Once a verified hand is shuffled, later hidden returns must stay anonymous.
    case 'SHUFFLE_HAND':
      if (XYZ() && g.revealed) for (const c of g.p[seatOf(g, m.player)].hand) g.revealed.delete(c);
      break;
    /* Set cards shuffled on the field (Magical Hats, Shifting Shadows): the screen has to mix them, or the opponent follows the real one as it
       slides to its new zone (a player's report, R-2902, 2026-12-29). us is sorted, so it says nothing about who went where */
    case 'SHUFFLE_SET_CARD': { const cs = (m.cards || []).map(x => findAt(g, x.from)).filter(Boolean); if (cs.length > 1) ev(g, { type: 'shufset', cs: cs.sort((a, b) => a.u - b.u), p: cs[0].ctrl }); break; }
    case 'CONFIRM_CARDS': { const p = seatOf(g, m.player); const cs = m.cards.map(l => findAt(g, l)).filter(Boolean); g.revealed = new Set(cs); if (cs.length) g.shownNew = (g.shownNew || 0) | 1 << p;
      /* m.player is who gets to see the cards; the one revealing them is the cards' holder (a reported duel logged "Computer revealed"
       for the player's own Deck shown by Toon Table of Contents, 2026-12-01). Looking at your own hidden cards is not a reveal */
      if (cs.length) { const by = cs[0].ctrl != null ? cs[0].ctrl : cs[0].owner; log(g, by === p ? `${PN(g, p)} looked at ${cs.length} of ${PN(g, p) === 'You' ? 'your' : 'their'} own cards.` : `${PN(g, by)} revealed ${cs.map(c => E.name(c)).join(', ')}.`);
        /* the log can't name them (online, both players read it), so the cards go to the looking player alone as a 'look' event: Maharaghi's
           Draw Phase look asked Top or Bottom without ever showing the card (R-1559, Dec 11) */
        if (by === p) ev(g, { type: 'look', p, cs }); } break; }
    /* the top cards of a Deck shown to both players (Cyber Jar, Morphing Jar #2...): the core sends CONFIRM_DECKTOP with the Deck's owner as
     player; it used to log nothing, so Cyber Jar's 5 cards each were never shown (game-design, 2026-12-04) */
    case 'CONFIRM_DECKTOP': { const cs = (m.cards || []).filter(c => c && c.code); if (cs.length) { g.shownNew = 3; const by = seatOf(g, cs[0].controller != null ? cs[0].controller : m.player);
      const ours = l => { const c = findAt(g, l); if (c && +c.code === +l.code) return E.name(c); const d = g.p[by].deck.find(x => x && +x.code === +l.code); return d ? E.name(d) : (Y().N[l.code] || '?'); };
      log(g, `${PN(g, by)} revealed ${cs.map(ours).join(', ')}.`); } break; }
    case 'ADD_COUNTER': case 'REMOVE_COUNTER': break;   // sync() reads counters
    // coin tosses and die rolls also go to the screen (a player's report R-1111, 2026-12-03: Blowback Dragon 'not flipping coins', the result was only in the log)
    case 'TOSS_COIN': g.shownNew = 3; log(g, `${m.results.map(r => r ? 'Heads' : 'Tails').join(', ')}.`); ev(g, { type: 'coin', res: m.results.map(r => r ? 'Heads' : 'Tails'), p: seatOf(g, m.player) }); break;
    case 'TOSS_DICE': g.shownNew = 3; log(g, `The die rolled ${m.results.join(', ')}.`); ev(g, { type: 'dice', res: m.results.slice(), p: seatOf(g, m.player) }); break;
  }
  return false;
}

/* ---------- the core's questions as our prompts ---------- */
const by = (g, l) => findAt(g, l);
/* the Level a card in hand has right now (Cost Down lowers it): the summon label read the printed Level, so a Level 5 at Level 3 still
   said "Tribute Summon" though the core summons it with no Tribute (a player's report R-1161, 2026-12-04: "Cost Down did nothing") */
const lvNow = (g, l, c) => { try { const r = LIB.duelQuery(g.h, { flags: 16, controller: l.controller, location: l.location, sequence: l.sequence }); if (r && r.level != null) return r.level & 0xff; } catch (e) {} return E.lv(c); };
const uOf = (g, l) => { const c = by(g, l); return c ? c.u : null; };
/* the hand cards an effect keeps revealed (The Eye of Truth sets EFFECT_PUBLIC on the opponent's hand): the core knows, the board never
   asked, so the hand stayed face down (a player's report R-1718, 2026-12-13). Seat p's hand, one bool per card; all false off YGOPro. */
E.handPublic = (g, p) => { const P = g && g.p && g.p[p]; if (!P) return []; if (!g.h || typeof LIB === 'undefined' || !LIB) return P.hand.map(() => false);
  use(g); return P.hand.map((c, i) => { try { const q = LIB.duelQuery(g.h, { flags: 1 | 1048576, controller: coreOf(g, p), location: LOC.HAND, sequence: i }); return !!(q && q.isPublic); } catch (e) { return false; } }); };
// a series of choices inside one YGOPro question (an order, counters, zones): asked one step at a time; the answers are recorded like any
// other, so a duel replays exactly. items: [{c (a card) or label, have (how many times it can be picked)}]
function steps(g, p, n, items, text, finish, repeat = false) {
  g.steps = { p, n, items, text, finish, repeat, picks: [] }; return stepAsk(g);
}
function stepAsk(g) {
  const S = g.steps, used = i => S.picks.filter(x => x === i).length;
  const opts = S.items.map((it, i) => ({ i, it })).filter(({ i, it }) => used(i) < (S.repeat ? it.have : 1)).map(({ i, it }) => ({ key: 's' + i, u: it.c ? it.c.u : undefined, label: it.c ? E.name(it.c) : it.label, ...(it.spot ? { spot: it.spot } : {}) }));
  g.sel = { steps: true, map: new Map() }; return ask(g, S.p, 'choose', S.text + (S.n > 1 ? ` (${S.picks.length + 1} of ${S.n})` : ''), opts);
}
function ask(g, p, type, text, opts, min = 1, max = 1, extra = {}) { g.prompt = { p, type, text, opts, min: Math.min(min, opts.length), max: Math.min(max, opts.length), ...extra }; return true; }
function surface(g, m) {
  const t = T()[m.type], p = seatOf(g, m.player != null ? m.player : 0), RT = MOD.OcgResponseType;
  // a step inside an answer we already gave (the attack target of "attack X", a material list)
  if (g.pending && g.pending.length) { const f = g.pending.shift(); const r = f(m, t); if (r) return r; g.pending = []; }
  g.sel = { m, t, p, map: new Map() }; const add = (key, resp) => g.sel.map.set(key, resp);
  switch (t) {
    case 'SELECT_IDLECMD': { g.winEv = null;
      const A = MOD.SelectIdleCMDAction, out = [];
      m.summons.forEach((l, i) => { const c = by(g, l); if (!c) return; const lv = lvNow(g, l, c); out.push({ key: 'ns:' + c.u, u: c.u, kind: 'ns', label: c.zone === 'm' ? 'Gemini Summon (no Tribute)' : lv >= 5 && (g.p[seatOf(g, m.player)].m.filter(Boolean).length >= (lv >= 7 ? 2 : 1) || castleFor(g, seatOf(g, m.player), c)) && !/Normal Summon(ed)?(\/Set| or Set)? (this card )?without Tribut/i.test(PTXT(D(c))) ? 'Tribute Summon' : 'Normal Summon' }); /* a Gemini already on the field is summoned again with the Normal Summon and needs no Tribute (a player's report, 2026-12-10: Il Blud read Tribute Summon) */ /* a card that can be Normal Summoned without Tributing, or too few monsters to Tribute, reads Normal Summon (a player's report R-1356, 2026-12-07: Fusilier Dragon read Tribute Summon with one monster out, so he Set it instead) */ /* no monster of yours to Tribute: it can only be a summon without Tributes (Blackwing - Sirocco the Dawn, a marketing screenshot 2026-12-01) */ add('ns:' + c.u, { type: RT.SELECT_IDLECMD, action: A.SELECT_SUMMON, index: i }); });
      m.monster_sets.forEach((l, i) => { const c = by(g, l); if (!c) return; out.push({ key: 'set:' + c.u, u: c.u, kind: 'set', label: 'Set face-down' }); add('set:' + c.u, { type: RT.SELECT_IDLECMD, action: A.SELECT_MONSTER_SET, index: i }); });
      m.special_summons.forEach((l, i) => { const c = by(g, l); if (!c) return; const syn = c.zone === 'extra' && (D(c) || {}).k === 'synchro'; const k = (syn ? 'syn:' : 'sp:') + c.u; out.push({ key: k, u: c.u, kind: syn ? 'syn' : 'sp', label: syn ? 'Synchro Summon' : XYZ() && c.zone === 'extra' && D(c)?.k === 'xyz' ? 'Xyz Summon' : 'Special Summon' }); add(k, { type: RT.SELECT_IDLECMD, action: A.SELECT_SPECIAL_SUMMON, index: i }); });
      m.pos_changes.forEach((l, i) => { const c = by(g, l); if (!c) return; const flip = c.pos === 'set'; const k = (flip ? 'flip:' : 'pos:') + c.u; out.push({ key: k, u: c.u, kind: flip ? 'flip' : 'pos', label: flip ? 'Flip Summon' : c.pos === 'atk' ? 'Change to Defense' : 'Change to Attack' }); add(k, { type: RT.SELECT_IDLECMD, action: A.SELECT_POS_CHANGE, index: i }); });
      m.activates.forEach((l, i) => { const c = by(g, l); if (!c) return; const k = `a:${c.u}:${i}`; out.push({ key: k, u: c.u, kind: 'act', label: desc(l.code, l.description) || 'Activate' }); add(k, { type: RT.SELECT_IDLECMD, action: A.SELECT_ACTIVATE, index: i }); });
      m.spell_sets.forEach((l, i) => { const c = by(g, l); if (!c) return; out.push({ key: 'setst:' + c.u, u: c.u, kind: 'setst', label: 'Set' }); add('setst:' + c.u, { type: RT.SELECT_IDLECMD, action: A.SELECT_SPELL_SET, index: i }); });
      if (m.to_bp) { out.push({ key: 'bp', kind: 'phase', label: 'Battle Phase' }); add('bp', { type: RT.SELECT_IDLECMD, action: A.TO_BP, index: null }); }
      if (m.to_ep) { out.push({ key: 'end', kind: 'phase', label: 'End turn' }); add('end', { type: RT.SELECT_IDLECMD, action: A.TO_EP, index: null }); }
      return ask(g, p, 'idle', PHNAME[g.phase] || 'Main Phase', out);
    }
    case 'SELECT_BATTLECMD': { g.winEv = null; g.atkPre = 0;
      const A = MOD.SelectBattleCMDAction, out = [];
      m.attacks.forEach((l, i) => { const a = by(g, l); if (!a) return;
        for (const tgt of attackTargets(g, i, l)) {   // probed on a copy: who this monster can attack
          const k = `atk:${a.u}:${tgt.u == null ? 'd' : tgt.u}`; const tc = tgt.u == null ? null : g.p.flatMap(P => P.m).find(x => x && x.u === tgt.u);
          out.push({ key: k, u: a.u, t: tgt.u == null ? null : tgt.u, kind: 'atk', label: tgt.pre ? 'Attack' : tgt.u == null ? 'Attack directly' : `Attack ${tc && tc.pos === 'set' ? 'the face-down monster' : tc ? E.name(tc) : 'a monster'}` });
          add(k, { type: RT.SELECT_BATTLECMD, action: A.SELECT_BATTLE, index: i, then: tgt.then });
        } });
      m.chains.forEach((l, i) => { const c = by(g, l); if (!c) return; const k = `a:${c.u}:${i}`; out.push({ key: k, u: c.u, kind: 'act', label: desc(l.code, l.description) || 'Activate' }); add(k, { type: RT.SELECT_BATTLECMD, action: A.SELECT_CHAIN, index: i }); });
      if (m.to_m2) { out.push({ key: 'endbp', kind: 'phase', label: 'End Battle Phase' }); add('endbp', { type: RT.SELECT_BATTLECMD, action: A.TO_M2, index: null }); }
      else if (m.to_ep) { out.push({ key: 'endbp', kind: 'phase', label: 'End Battle Phase' }); add('endbp', { type: RT.SELECT_BATTLECMD, action: A.TO_EP, index: null }); }
      return ask(g, p, 'idle', 'Battle Phase', out);
    }
    case 'SELECT_CHAIN': {
      const none = { type: RT.SELECT_CHAIN, index: null };
      if (!m.selects.length) return hushOk(g, p) ? { ...none, hush: true } : none;
      /* Edison End of Turn Discard: after a hand-size discard, only negation effects, Counter Traps and mandatory effects can activate
       (White Stone of Legend's search can't be answered by Dust Tornado; Peten the Dark Clown's optional effect can't activate) */
      if (g.eotD && !m.forced) {
        const okSel = l => { const d = D(by(g, l)) || {}; return d.sub === 'Counter' || /negate/i.test(d.ps || d.tx || ''); };
        const keep = m.selects.map((l, i) => okSel(l) ? i : -1).filter(i => i >= 0);
        if (!keep.length) return none;
        if (keep.length < m.selects.length) { const map = keep; m = { ...m, selects: keep.map(i => m.selects[i]), _map: map }; }
      }
      /* rules revision 5 (2026-12-02): nor a window whose every option activates from the hand, the Deck or a Set Spell/Trap: those are triggers or Spell Speed 2
       (Pineapple Blast after a Marauding Captain whose effect wasn't used), (2 Theinen the Great Sphinx after Andro
       Sphinx and Sphinx Teleia are destroyed come with spe_count 2, not 127, so the trigger step check alone passed them; the shared cards
       check, 2026-12-02, guard in tests/shared-cards.mjs). An ignition is never offered from there in these windows. */
      // Edison ignition priority only right after your own summon: the core's other empty-chain windows for the turn player are passed
      // (never the core's trigger step, marked spe_count 127: two optional triggers at once come as a chain choice, e.g. two
      //  Jinzo - Returner sent by Future Fusion; a player's report 2026-12-02, guard in tests/edison-reports.mjs. Other windows' spe_count
      //  counts timing-bound options and still holds ignitions back: chances.mjs Stratos and Pot of Avarice)
      /* revision 15 (a player's report R-2351, 2026-12-23): a hand trigger (Van'Dalgyon the Dark Dragon Lord after a Counter Trap) can come in the
       same window as the ignition effect of the monster you just summoned. Only the ignition is held back; the trigger is still asked.
       Guard tests/rev15-cards.mjs */
      if (!GOATLIKE() && g.yv >= 15 && !m.forced && m.spe_count !== 127 && p === g.tp && !g.chain.length && !g.ipOk && (g.phase === 'main1' || g.phase === 'main2')) {
        const hand = x => fromHandOrDeck({ selects: [x] }), keep = m.selects.map((x, i) => hand(x) || isTrigSel(x) ? i : -1).filter(i => i >= 0);
        if (keep.length < m.selects.length && keep.some(i => hand(m.selects[i]))) { const old = m._map; m = { ...m, selects: keep.map(i => m.selects[i]), _map: keep.map(i => old ? old[i] : i) }; }
      }
      if (!GOATLIKE() && g.yv >= 3 && !m.forced && m.spe_count !== 127 && !(g.yv >= 5 && fromHandOrDeck(m)) && !(g.yv >= 15 && m._map) && p === g.tp && !g.chain.length && !g.ipOk && (g.phase === 'main1' || g.phase === 'main2')) return none;
      /* revision 29 (a player's report R-3000, 2026-12-30): declining an optional trigger off your Summon keeps ignition priority. The compendium's own
         example: Swap Frog's controller doesn't send a Frog, then returns Swap Frog to the hand before Torrential Tribute can be activated.
         An activated trigger still ends it. Two triggers at once come as a chain choice (spe_count 127), the same rule. Guard tests/rev29-priority.mjs */
      if (!GOATLIKE() && g.yv >= 3 && (p === g.tp || m.forced) && !(g.yv >= 29 && !m.forced && m.spe_count === 127)) g.ipOk = false;   // used or passed, or a trigger off the summon: one chance per summon
      if (g.yv >= 2) { // a pure translation (Zack, 2026-12-01: YGOPro is the source of truth, the layer only serves what it offers)
        if (m.forced && m.selects.length === 1) return { type: RT.SELECT_CHAIN, index: 0 };   // the only legal answer
        // copies of the same effect that must activate (two Sangans Tributed together): every order is the same, so there's nothing to ask
        if (m.forced && m.selects.every(l => l.code === m.selects[0].code && String(l.description) === String(m.selects[0].description))) return { type: RT.SELECT_CHAIN, index: 0 };
        /* minor (Skip minor chances may pass it): only a window where nothing new happened since your last chance. A chance right after
         your own play is a real one (2026-12-01, players' reports: a second Trap chained to Heavy Storm, Injection Fairy Lily on its
         own attack, Tribe-Infecting Virus's priority after its summon), and a waiting trigger (a second Gladiator Beast tag-out) never is */
        /* the turn player's own chance after its summon, attack or activation (YGOPro asks it first) keeps the event for the opponent's
         window: the computer's chance with Gorgon's Eye Set used it up, so the player's next window read "Activate a card or effect?" and 1.92's
         Chain Auto passed it, Negate Attack never asked (a player's report R-1398, 2026-12-08) */
        /* a phase change is kept for the opponent too (a player's report R-2383, 2026-12-24, online): the turn player held a usable card, so YGOPro
         asked it first in its End Phase; the opponent's window then read "Activate a card or effect?" and Chain Auto passed it, so Mystical Space
         Typhoon was never offered. Only the opponent's window reads the kept event (never the turn player's own later ones), once, in the same
         phase, and only if nothing else happened since. It changes the words and `minor`, not which windows come. Guard tests/quiet-phase.mjs */
        let why = g.lastEv, keptLk = null; const kp = g.keptPh, lastKey = ((g.history || [])[(g.history || []).length - 1] || [])[0] || '';
        if (!why && kp && p !== g.tp && !m.forced && !g.chain.length && kp.t === g.turnNo && kp.ph === g.phase) { why = kp.why; keptLk = kp.lk; }
        g.keptPh = !m.forced && p === g.tp && !g.chain.length && ['phase', 'bp', 'turn'].includes(why) ? { why, ph: g.phase, t: g.turnNo, lk: lastKey } : null;
        if (why) g.winEv = why; if (!g.inDmg && !(['chain', 'attack', 'summon'].includes(why) && g.lastBy === p && !m.forced)) g.lastEv = null;
        /* quieter phase changes (spec 6b): a phase window is minor too when nothing on the field changed since your last chance, except
         the opponent's End Phase, your last chance before their turn ends (MST on a card they Set), and the opponent's Battle Phase while
         they have a monster in Attack Position, your chance before attacks come (PH3 in tests/edison-reports.mjs). Also the opponent's Standby Phase, your chance after they draw (Trap Dustshoot; a player's Discord report, 2026-12-06: Fewer response prompts passed it; PH4). The pass is saved in the duel's
         history like any answer, so replays play the same */
        if (!g.seen) g.seen = [null, null];
        const quiet = !m.forced && (why === 'phase' || why === 'bp' || why === 'turn') && g.seen[p] === (g.evN || 0) && !(p !== g.tp && (g.phase === 'end' || g.phase === 'standby' || g.phase === 'battle' && g.p[g.tp].m.some(c => c && c.pos === 'atk')));
        const evIn = !m.forced && !g.chain.length && !['attack', 'summon'].includes(why) && m.selects.some(isEventSel);   // a card's one chance after its event (R-2472)
        const minor = (!why ? !(m.spe_count > 0) : quiet && m.spe_count !== 0x7f) && !evIn && !m.selects.some(isTrigSel);   // a quiet phase window passes even with a Quick-Play in hand; a waiting trigger never does
        if (!m.forced) g.seen[p] = g.evN || 0;
        const out = m.selects.map((l, i) => { const c = by(g, l); const u = c ? c.u : null; const k = `a:${u}:${i}`; add(k, { type: RT.SELECT_CHAIN, index: m._map ? m._map[i] : i }); return { key: k, u, kind: 'act', label: m.forced && c ? `${nameFor(c, p)}: ${desc(l.code, l.description) || 'its effect'}` : desc(l.code, l.description) || 'Activate' }; });
        const L = g.chain[g.chain.length - 1];
        /* a Set Royal Oppression answering a card that would Special Summon: flipping it alone doesn't negate that card, and in Goat and Perfect
           Circle that is all it can do in this chain, so the choice says so (a player's report R-2539, 2026-12-25). Guard tests/rev20-oppression.mjs */
        if (g.yv >= 20 && L) for (const o of out) { const c = o.label === 'Activate' && g.p[p].st.find(x => x && x.u === o.u); if (c && c.pos === 'set' && (D(c) || {}).n === 'Royal Oppression') o.label = `Flip it face-up. It won't negate ${E.name(L.c)}`; }
        if (!m.forced) { out.push({ key: 'pass', label: 'Pass' }); add('pass', none); }
        /* the core's spe_count is not a trigger count (inside a chain it is every option offered); its trigger step, where optional
         triggers are offered, is marked 0x7f. Only that is "a triggered effect": Book of Moon alone after Des Koala's flip was asked as
         "Use your triggered effect too?" and read as Des Koala not working (a player's report, R-1085, 2026-12-02; also R-1081) */
        const trigStep = m.spe_count === 0x7f;
        /* the trigger's own card named: two triggers off one summon (Black Rose Dragon and The White Stone of Legend) asked "The White Stone of
           Legend was activated. Use your triggered effect too?", and a player passed without seeing it was Black Rose Dragon (Discord,
           2026-12-13, online). One card waiting is named; several keep the general words. */
        const tOwn = trigStep ? [...new Set(m.selects.map(l => by(g, l)).filter(Boolean).map(c => nameFor(c, p)))] : [], tName = tOwn.length === 1 ? tOwn[0] : null;
        // the only trigger waiting is a second attack: the question says so (a player's report R-2302, 2026-12-23: passed as a response to Gravekeeper's Spy)
        const acts = out.filter(o => o.kind === 'act'), again = tName && acts.length === 1 && /^attack again$/i.test(acts[0].label);
        const trigIn = !m.forced && (trigStep || m.selects.some(isTrigSel));   // an optional trigger is waiting (a phase trigger comes in the open window)
        /* both phases named, "from its Battle Phase to Main Phase 2" (Zack, 2026-12-04: "yes add both"); the first phase of a turn has
         no phase before it that turn, so it keeps "to its Draw Phase" */
        /* the opponent's window in its Standby Phase and after it picks its next phase from a Main Phase comes as it leaves that phase,
         so it names that phase and the next one; it read "moving from its Battle Phase to Main Phase 2" after the bar had shown Main 2
         for a while, and the Standby window read "from its Draw Phase", so the bar never showed Standby (a player's Discord report, 2026-12-06; PH4) */
        /* a player's report R-2863 (2026-12-28, HAT): once a chance in the Main Phase had used the phase event, the opponent's window after "Battle Phase"
         or "End turn" read only "Activate a card or effect?", so Chain Auto passed it; and the window after a Set still said "moving from its Standby
         Phase to Main Phase 1". Words only: the windows, `minor` and the answers are the same. Guard tests/quiet-phase.mjs */
        const lkNow = keptLk != null ? keptLk : lastKey, openMain = !m.forced && p !== g.tp && !g.chain.length && /^main[12]$/.test(g.phase);
        const whyT = !why && openMain && /^(bp|end)$/.test(lastKey) ? 'phase' : why, setNow = openMain && why === 'phase' && (/^(setst|set):/.exec(lkNow) || [])[1];
        const phaseMove = (g, why) => { const lk = lkNow;
          if (why === 'phase' && (g.phase === 'standby' || /^main[12]$/.test(g.phase) && /^(bp|end)$/.test(lk))) return `from its ${PHNAME[g.phase]} to ${g.phase === 'standby' ? 'Main Phase 1' : lk === 'bp' ? 'Battle Phase' : 'End Phase'}`;
          const to = why === 'bp' ? 'Battle Phase' : PHNAME[g.phase], from = why === 'bp' ? 'Main Phase 1' : g.prevPh && g.prevPh !== g.phase ? PHNAME[g.prevPh] : null;
          return from ? `from its ${from} to ${to}` : `to its ${to}`; };
        /* the opponent's phase chance comes after the turn player's and before the new phase is played: "is moving to its ...",
         not "is starting its ...", which read as if the opponent had priority at the start of a phase (a player's report, 2026-12-04) */
        // The core requires an ordering choice even for effects that can be declined later.
        const tagOut = m.forced && g.phase==='battle' && out.some(o=>/^Gladiator Beast .*: Special Summon$/.test(o.label));
        if (tagOut) for (const o of out) {
          if (/^Gladiator Beast .*: Special Summon$/.test(o.label)) o.label+=' (optional)';
          if (o.label==='Gladiator Beast Octavius: Discard or Return') o.label+=' (required)';
        }
        /* an optional trigger waiting in an open phase window is named (players' reports R-2233 and R-2487, 2026-12-24): alone, Stardust Dragon's return is its own
         question; with any other card usable too, the window read only "Activate a card or effect before your turn starts?", and a player passed
         it. Words only: the windows and answers are the same. Guard tests/waiting-trigger.mjs */
        const waitC = !m.forced && !trigStep && !g.chain.length && ['bp', 'phase', 'turn'].includes(whyT) ? m.selects.filter(isTrigSel).map(l => by(g, l)).filter(Boolean) : [];
        const waitN = [...new Set(waitC.map(c => nameFor(c, p)))];
        const waits = !waitN.length ? '' : waitN.length > 2 ? 'Several of your effects can activate now. ' : `${waitN.join(' and ')} can activate ${waitC.every(c => c.zone === 'gy') ? 'from your Graveyard' : 'now'}. `;
        const text = XYZ() && g.phase==='end' && m.forced && out.some(o=>o.label.endsWith('Return control')) ? 'Choose which End Phase effect to resolve first.' : tagOut ? 'Choose which effect to handle first. You can decline an optional tag out when asked.' : m.forced ? 'Choose which effect to handle first. The first chain link resolves last.' : why === 'summon' && p === g.tp && g.yv >= 3 ? 'You summoned. Use an effect before your opponent can respond?'
          // your own trigger offered while a chain builds (a battle trigger after the opponent's, by SEGOC) is a trigger, not a response
          : trigStep ? (why === 'chain' && L && g.yv >= 3 ? `${E.name(L.c)} was activated${tgtWords(g, L)}. ${again ? `Attack again with ${tName}?` : L.p === p ? (tName ? `Use ${tName}'s triggered effect too?` : 'Use your triggered effect too?') : tName ? `${tName}'s effect can activate now too. Use it?` : 'Your effect can activate now too. Use it?'}` : tName ? `Use ${tName}'s triggered effect?` : 'Use a triggered effect?') : why === 'chain' && L ? `${E.name(L.c)} was activated${tgtWords(g, L)}. Respond?` : why === 'attack' && g.lastAtk ? `${E.name(g.lastAtk)} is attacking. Respond?`
          : why === 'summon' ? (p === g.tp && g.yv >= 3 ? 'You summoned. Use an effect before your opponent can respond?' : 'Respond to the summon?') : why === 'damage' || why === 'battle' ? 'Damage Step. Activate a card or effect?' : why === 'bstep' ? 'The battle is over. Activate a card or effect?'  : evIn && why === 'phase' && /^set:/.test(lastKey) ? 'A monster was Set. Activate a card or effect?' : setNow ? `A ${setNow === 'set' ? 'monster' : 'card'} was Set. ${waits}Activate a card or effect?` : whyT === 'bp' || whyT === 'phase' || whyT === 'turn' ? (p !== g.tp ? (g.phase === 'end' && whyT !== 'bp' ? `${PN(g, g.tp) === 'Computer' ? 'The computer' : PN(g, g.tp)} is ending its turn (End Phase). ${waits}Activate a card or effect before your turn starts?` /* the last chance before your turn: "moving from Main Phase 1 to End Phase" read like it was still the Main Phase, so players passed it waiting for the End Phase (a player's report, 2026-12-05) */ : `${PN(g, g.tp) === 'Computer' ? 'The computer' : PN(g, g.tp)} is moving ${phaseMove(g, whyT)}. ${waits}Activate a card or effect first?`) : `${why === 'bp' ? 'Battle Phase' : PHNAME[g.phase]}. ${waits}Activate a card or effect?`) : 'Activate a card or effect?';
        // minor: no new event since the last chance, or right after your own action. The game may auto-pass these for a player who
        // chooses that in Settings; the engine never decides it
        /* trig: your own optional trigger, offered by SEGOC after the opponent's (a player's report R-1126, 2026-12-03: Black Luster Soldier's
         "Attack again" came as "Gravekeeper's Spy was activated. Respond?", he passed it as a response and lost the second attack) */
        return ask(g, p, m.forced ? 'choose' : 'respond', text, out, 1, 1, m.forced ? {} : { minor, trig: trigStep && !!(L && L.p !== p), tstep: trigIn || evIn, ...(evIn && !trigIn ? { evw: true } : {}) });   // tstep: an optional trigger is waiting; 1.92's Chain Auto never passes it (R-1423, 2026-12-09) // must activate: a choice of which first, not a response
      }
      if (m.forced) return { type: RT.SELECT_CHAIN, index: 0 };   // an effect that must activate (a mandatory trigger) just does, as in our engine
      // the windows our engine asks in: a summon, an activation, an attack, the start of a phase, the Damage Step; others pass quietly
      // a trigger window (the core marks it with spe_count) is always offered, even right after your own activation: a second
      // waiting trigger was being passed as "your own chain" (two Gokipon, one Verdant Sanctuary search; guard 153, 2026-12-01)
      const trig = g.yv >= 2 && m.spe_count > 0;
      if (!m.forced && !g.lastEv && !trig) return none;
      // your own summon, attack or activation: our engine never asked you to respond to yourself (YGOPro offers the turn player the first
      // chance by the rules); the window passes to the opponent, keeping the game's pace
      if (!m.forced && !trig && ['chain', 'attack', 'summon'].includes(g.lastEv) && g.lastBy === p) return none;
      const why = g.lastEv; if (why) g.winEv = why; if (!g.inDmg) g.lastEv = null; // inside the Damage Step every chance stays open to both players
      const out = m.selects.map((l, i) => { const c = by(g, l); const u = c ? c.u : null; const k = `a:${u}:${i}`; add(k, { type: RT.SELECT_CHAIN, index: m._map ? m._map[i] : i }); return { key: k, u, kind: 'act', label: desc(l.code, l.description) || 'Activate' }; });
      if (!m.forced) { out.push({ key: 'pass', label: 'Pass' }); add('pass', none); }
      const L = g.chain[g.chain.length - 1];
      const text = why === 'chain' && L ? `${E.name(L.c)} was activated${tgtWords(g, L)}. Respond?` : why === 'attack' && g.lastAtk ? `${E.name(g.lastAtk)} is attacking. Respond?`
        : why === 'summon' ? (p === g.tp && g.yv >= 3 ? 'You summoned. Use an effect before your opponent can respond?' : 'Respond to the summon?') : why === 'damage' || why === 'battle' ? 'Damage Step. Activate a card or effect?' : why === 'bstep' ? 'The battle is over. Activate a card or effect?' : why === 'phase' || why === 'turn' ? `${PHNAME[g.phase]}. Activate a card or effect?` : 'Activate a card or effect?';
      return ask(g, p, 'respond', text, out);
    }
    case 'SELECT_EFFECTYN': { if (g.yv < 29) g.ipOk = false; if (g.eotD) return { type: RT.SELECT_EFFECTYN, yes: false }; /* an optional trigger after a hand-size discard can't activate */ /* a trigger off the summon ends Edison ignition priority once it activates (CHAINING); declined, it doesn't (revision 29) */ const c = by(g, m); const s = desc(m.code, m.description) || trigDesc(m.code); add('y', { type: RT.SELECT_EFFECTYN, yes: true }); add('n', { type: RT.SELECT_EFFECTYN, yes: false });
      /* Swap Frog sends from the Deck or the field: with none left in your own Deck, Yes costs a monster you control, so the question says so
         (a player's Discord report, 2026-12-31). Words only, the answers are the same. Guard tests/effect-words.mjs */
      if (Number(m.code) === 9126351 && c && !g.p[p].deck.some(x => { const d = D(x); return !d || d.r === 'Aqua' && d.a === 'WATER' && +d.lv <= 2; })) return ask(g, p, 'yesno', `${E.name(c)}: Your Deck has no monsters left to send. Send 1 from your field to the GY?`, [{ key: 'y', label: 'Yes' }, { key: 'n', label: 'No' }], 1, 1, { trigU: c.u });
      return ask(g, p, 'yesno', s && !/^Choose/.test(s) ? `${c ? E.name(c) : 'Card'}: ${s}?` : `Activate ${c ? E.name(c) : 'the card'}'s effect?`, [{ key: 'y', label: 'Yes' }, { key: 'n', label: 'No' }], 1, 1, c ? { trigU: c.u } : {}); }
    case 'SELECT_YESNO': { add('y', { type: RT.SELECT_YESNO, yes: true }); add('n', { type: RT.SELECT_YESNO, yes: false }); const s = desc(0, m.description) || desc(Number(BigInt(m.description) >> 20n), m.description);
      // the core's own questions (system strings): a replay asks string 30 (found by a rulings check, 2026-12-01)
      // 90: Geartown and the like took the last Tribute away. It read only "Yes or no?", so two players pressed No, were asked for a Tribute and
      // cancelled the Summon (players' reports R-2318 and R-2319, 2026-12-23). Every question the core or a script asks by number needs words here
      if (Number(m.description) === 30) g.atkPre = 0;
      const q = Number(m.description), sc = q === 90 && g.summoning ? findU(g, g.summoning) : null;
      const sys = { 30: "Your opponent's monsters changed. Attack again? (No ends this monster's attack for the turn.)", 31: 'Attack directly?', 32: 'Take another Battle Phase?',
        90: `${g.summonSet ? 'Set' : 'Summon'} ${sc ? E.name(sc) : 'this monster'} without a Tribute?`, 94: "Use this card's effect now?", 98: "Use a card's effect to replace the cost?" }[q];
      return ask(g, p, 'yesno', sys || s || 'Yes or no?', [{ key: 'y', label: q === 90 ? 'Yes, no Tribute' : 'Yes' }, { key: 'n', label: q === 90 ? 'No, choose a Tribute' : 'No' }]); }
    case 'SELECT_OPTION': { const out = m.options.map((o, i) => { add('c' + i, { type: RT.SELECT_OPTION, index: i }); return { key: 'c' + i, label: desc(0, o) || `Option ${i + 1}` }; });
      // which summon a Normal Summon or Set uses (YGOPro asks "Option 1" = the regular one, or an extra one like Swap Frog's or Brain
      // Research Lab's): the extra one goes first, as the rulings say, so the regular one stays open for any monster (2026-12-01)
      // which summon a Normal Summon or Set uses (YGOPro's "1" is the regular one; the other is an extra one like Swap Frog's): asked in plain words
      // an option written on the summoned card itself (Gilford the Lightning's 3 Tributes, Worm King's 1) isn't an extra Normal Summon: show the card's own
      // words, or players took the usual 2-Tribute Summon and lost the effect (card-pool, 2026-12-22). Guard in tests/edison-dt1.mjs.
      const sid = g.summoning && String((findU(g, g.summoning) || {}).id || ''), own = o => String(o) !== '1' && !!sid && String(BigInt(o) >> 20n) === sid;
      /* another card's way to pay for the same Normal Summon (Ancient Gear Castle Tributed in place of monsters, Big Evolution Pill, Elemental HERO
         Necroshade) isn't an extra Normal Summon either: both choices were named wrongly (found replaying a player's report R-2329, 2026-12-23) */
      const from = o => Number(BigInt(o) >> 20n), other = o => String(o) !== '1' && !own(o) && from(o) > 0 && !/EFFECT_EXTRA_SUMMON_COUNT/.test(scriptReader(`c${from(o)}.lua`) || 'EFFECT_EXTRA_SUMMON_COUNT');
      if (g.yv >= 2 && g.summoning && m.options.some(o => String(o) === '1') && m.options.some(other)) {
        m.options.forEach((o, i) => { const nm = other(o) ? E.name({ id: ourIdOrCode(from(o)), code: from(o) }) : ''; out[i].label = String(o) === '1' ? 'The usual way, with the Tributes its Level needs' : nm ? (nm === 'Ancient Gear Castle' ? 'Tribute Ancient Gear Castle instead' : `Use ${nm}`) : !own(o) ? 'Use the extra Normal Summon' : /^Option/.test(out[i].label) ? 'Summon it by its own effect' : out[i].label; });
        return ask(g, p, 'choose', 'How do you want to Summon or Set it?', out, 1, 1, { sumAsk: true }); }
      if (g.yv >= 2 && g.summoning && m.options.some(o => String(o) === '1') && m.options.some(own)) { m.options.forEach((o, i) => { if (String(o) === '1') out[i].label = 'The usual way, with the Tributes its Level needs'; else if (!own(o)) out[i].label = 'Use the extra Normal Summon'; else if (/^Option/.test(out[i].label)) out[i].label = 'Summon it by its own effect'; });
        return ask(g, p, 'choose', 'How do you want to Summon or Set it?', out, 1, 1, { sumAsk: true }); }
      if (g.yv >= 2 && g.summoning && m.options.some(o => String(o) === '1')) { m.options.forEach((o, i) => { if (String(o) === '1') out[i].label = 'Use your regular Normal Summon'; else out[i].label = 'Use the extra Normal Summon' + ((out[i].label.match(/\((.+)\)/) || [])[1] ? ` (${out[i].label.match(/\((.+)\)/)[1]})` : ''); });
        return ask(g, p, 'choose', 'Which Normal Summon does this use?', out, 1, 1, { sumAsk: true }); }
      // a coin call (Heads/Tails are system strings 60 and 61; they read "Option 1 / Option 2" before, seen replaying a player's report R-1039, 2026-12-01)
      if (m.options.length === 2 && m.options.every(o => [60, 61].includes(Number(o)))) return ask(g, p, 'choose', 'Call the coin toss', out);
      if (out.length === 1) { chose(g, p, out[0].label); return g.sel.map.get('c0'); }
      // Yes / No (system strings 1213 and 1214): the card's own question is in the hint just before it
      if (m.options.every(o => [1213, 1214].includes(Number(o)))) return ask(g, p, 'choose', (g.selHint && desc(0, g.selHint)) || 'Yes or no?', out);
      if (m.options.every(o => [70, 71, 72].includes(Number(o)))) return ask(g, p, 'choose', 'Declare a card type', out);
      return ask(g, p, 'choose', 'Choose an effect', out, 1, 1, { choice: true }); }
    case 'SELECT_POSITION': {
      const ps = [[POS.FUA, 'Attack Position'], [POS.FUD, 'Defense Position'], [POS.FDD, 'Face-down Defense Position'], [POS.FDA, 'Face-down Attack Position']].filter(([b]) => m.positions & b);
      if (ps.length === 1) return { type: RT.SELECT_POSITION, position: ps[0][0] };
      const out = ps.map(([b, l], i) => { add('c' + i, { type: RT.SELECT_POSITION, position: b }); return { key: 'c' + i, label: l }; });
      const nm = (BYID.get(String(ourId(m.code))) || {}).n || (Y().N[m.code]) || 'Monster';
      return ask(g, p, 'choose', `${nm}: which position?`, out);
    }
    case 'SELECT_DISFIELD': if (g.yv >= 2) { const free = []; for (let b = 0; b < 32; b++) if (!(m.field_mask & (1 << b))) { const q = b >= 16 ? 1 - m.player : m.player, off = b % 16; if (off >= 13) continue;
        free.push({ place: { player: q, location: off < 8 ? LOC.MZONE : LOC.SZONE, sequence: off % 8 }, label: `${q === m.player ? 'Your' : "Your opponent's"} ${off < 8 ? 'Monster' : 'Spell & Trap'} Zone ${off % 8 + 1}` }); }
        if (free.length > (m.count || 1)) return steps(g, p, m.count || 1, free.map(f => ({ label: f.label, have: 1 })), 'Choose a zone that can\'t be used', picks => ({ type: RT.SELECT_DISFIELD, places: picks.map(i => free[i].place) })); }
      // falls through: one zone left to choose (or the old revision), as before
    case 'SELECT_PLACE': if (t === 'SELECT_PLACE' && g.cfg && g.cfg.ssZone === p && !(g.pz && g.pz.zi != null && !g.pzUsed)) {
        /* the player picks the zone for a Special Summon an effect makes (Zack's queue, 2026-12-04: "Pick the zone for Special Summons"):
         with cfg.ssZone set to the player's seat (Zone selection on, saved with the duel like standbyWin), a monster placed with no zone
         tapped first asks which open Monster Zone, one pick per monster, the opponent's zones too when the summon goes to their field.
         A zone tapped before the action (pz: Normal Summons, Sets, hand Special Summons) is used once, as before. Guard ss-zone.mjs. 
         The same prompt covers a monster coming back under your control (Snatch Steal destroyed), so it says "the monster", not
         "the summoned monster" (a player's report, 2026-12-08: they thought their monster wasn't coming back). */
        const free = []; for (let b = 0; b < 32; b++) if (!(m.field_mask & (1 << b))) { const q = b >= 16 ? 1 - m.player : m.player, off = b % 16; if (off >= 5) continue;
          free.push({ place: { player: q, location: LOC.MZONE, sequence: off }, label: `${q === m.player ? 'Your' : "Your opponent's"} Monster Zone ${off + 1}`, zone: { side: seatOf(g, q), z: 'm', i: off } }); }
        const n = m.count || 1, allM = free.length && [...Array(32).keys()].every(b => (m.field_mask & (1 << b)) || b % 16 < 5);
        if (allM && free.length > n) return steps(g, p, n, free.map(f => ({ label: f.label, have: 1, spot: f.zone })), n > 1 ? 'Choose zones for the monsters' : 'Choose a zone for the monster', picks => ({ type: RT.SELECT_PLACE, places: picks.map(i => free[i].place) }));
        /* yv 9: the same for a card an effect puts in your Spell & Trap Zone as it resolves, like the monster Relinquished or Thousand-Eyes
         Restrict equips (a player's idea I-1604, 2026-12-12: "right behind Relinquished"). For looks only; only while a chain link resolves,
         so a Spell or Trap activated or Set from the hand keeps the zone tapped for it. Guard st-zone.mjs. */
        const st = []; for (let b = 0; b < 32; b++) if (!(m.field_mask & (1 << b))) { const q = b >= 16 ? 1 - m.player : m.player, off = b % 16; if (off >= 8 && off < 13) st.push({ place: { player: q, location: LOC.SZONE, sequence: off - 8 }, label: `${q === m.player ? 'Your' : "Your opponent's"} Spell & Trap Zone ${off - 7}`, zone: { side: seatOf(g, q), z: 'st', i: off - 8 } }); }
        const allS = st.length && [...Array(32).keys()].every(b => (m.field_mask & (1 << b)) || (b % 16 >= 8 && b % 16 < 13));
        if (g.yv >= 9 && g.solving && allS && st.length > n) return steps(g, p, n, st.map(f => ({ label: f.label, have: 1, spot: f.zone })), n > 1 ? 'Choose zones for the cards' : 'Choose a zone for the card', picks => ({ type: RT.SELECT_PLACE, places: picks.map(i => st[i].place) }));
      }
      if (g.pz && g.pz.zi != null) g.pzUsed = true;
      return { type: t === 'SELECT_PLACE' ? RT.SELECT_PLACE : RT.SELECT_DISFIELD, places: pickPlaces(g, m, t === 'SELECT_PLACE') };
    case 'SELECT_CARD': case 'SELECT_TRIBUTE': case 'SELECT_SUM': {
      const list = m.selects; const cards = list.map(l => by(g, l));
      /* an attack whose target was chosen before its cost (Mist Valley Falcon, revision 18): YGOPro asks for the target again after the cost, so the
         one already chosen is given. A replay question in between clears it, and the player chooses anew. Guard tests/rev18-falcon.mjs */
      if (g.atkPre && t === 'SELECT_CARD' && Number(g.selHint) === 549) { const i = cards.findIndex(c => c && c.u === g.atkPre); g.atkPre = 0; if (i >= 0) return { type: RT.SELECT_CARD, indicies: [i] }; }
      /* a card an earlier chain link already targets says so: two Jinzo - Returners each pick a Jinzo, and the two Jinzos look the same, so
       the second could pick the first one's and fizzle (players' reports R-1117 and R-1129, 2026-12-03: "won't summon multiple Jinzos") */
      const aimed = new Set(); for (const L of g.chain) for (const x of (L.t || [])) if (x) aimed.add(x.u);
      const opts = cards.map((c, i) => { const u = c ? c.u : 900000 + i; return { key: 'u' + u, u, label: c ? nameFor(c, p) + (aimed.has(c.u) && g.chain.length ? ' (already targeted)' : '') : (Y().N[list[i].code] || 'Card') }; });
      let min = t === 'SELECT_SUM' ? 1 : m.min, max = t === 'SELECT_SUM' ? list.length : m.max;
      /* a Tribute pick's min and max count Tribute value, not cards: Kaiser Sea Horse counts as 2 for a LIGHT monster, so it alone can pay
       for Blue-Eyes (a player's report R-1097, 2026-12-03: "Choose 2 cards" refused Sea Horse alone). The fewest cards that reach the
       value is the pick's minimum; E.act tops up a short answer and the core checks the total */
      if (t === 'SELECT_TRIBUTE') { const vs = list.map(l => l.release_param || 1).sort((a, b) => b - a); let n = 0, tot = 0; while (n < vs.length && tot < m.min) tot += vs[n++]; min = Math.max(1, n); g.trib2 = vs.some(v => v > 1); }
      const hint = g.selHint; const mine = cards.every(c => c && c.ctrl === p);
      const isCost = mine && COST_HINTS.has(hint) && !g.costDone;
      g.sel.multi = { t, m, opts };
      const txt = XYZ() && list.length && list.every(l => l.overlay_sequence != null) ? 'Choose Xyz material' : (HINTMSG[hint] ? HINTMSG[hint].replace(/a (card|monster)/, (min > 1 || max > 1) ? `${max === min ? min : 'up to ' + max} cards` : 'a $1') : (XYZ() && cardHint(hint)) || 'Choose') + (t === 'SELECT_TRIBUTE' && g.trib2 ? ` (${m.min} Tributes needed; some cards count as 2)` : '');
      /* a pick the core lets you back out of (choosing Tributes, an Equip Spell's target while activating it) carries cancel: true, and
       ['cancel'] answers it (players' reports R-1098 and R-1102, 2026-12-03: no way to back out). It is not one of the opts, so the
       computer and the hint never pick it */
      const extra = isCost ? { hint: 'cost' } : BAD_HINTS.has(hint) && cards.some(c => c && c.ctrl !== p && E.onField(c)) ? { hint: 'bad' } : {};
      if (m.can_cancel && t !== 'SELECT_SUM') extra.cancel = true;
      return ask(g, p, 'pick', g.cfg && g.cfg.rise && !g.solving && Number(g.selHint) === 506 ? 'Pandemonium: add a lower Level monster to your hand' : txt, opts, min, max, extra);
    }
    case 'SELECT_UNSELECT_CARD': {
      // one card at a time (Synchro materials, some costs): each step is a pick of one card, or none to finish
      const opts = m.select_cards.map((l, i) => { const c = by(g, l); const u = c ? c.u : 900000 + i; add('u' + u, { type: RT.SELECT_UNSELECT_CARD, index: i }); return { key: 'u' + u, u, label: c ? nameFor(c, p) : 'Card' }; });
      /* the cards already picked come back as choices, so tapping one un-picks it before the pick is done (Future Fusion, Hotfix v730):
         the core counts them after the cards to pick (index select_cards.length + j). They ride in pr.unpick, never in opts, so the computer
         and the Hint never un-pick. pr.last: this pick completes the set and the core finishes on it, so the game holds it until Confirm */
      const unpick = (m.unselect_cards || []).map((l, j) => { const c = by(g, l); const u = c ? c.u : 910000 + j; add('x' + u, { type: RT.SELECT_UNSELECT_CARD, index: m.select_cards.length + j }); return { key: 'x' + u, u, label: c ? nameFor(c, p) : 'Card' }; });
      if (m.can_finish) add('done', { type: RT.SELECT_UNSELECT_CARD, index: null });
      if (!opts.length) return { type: RT.SELECT_UNSELECT_CARD, index: m.can_finish ? null : m.select_cards.length };
      g.sel.unsel = true;
      /* one at a time: say which pick this is, so a player doesn't tap several and lose all but one (Future Fusion's Machines, a report
       2026-12-01); the game takes each tap as that step's answer. Every step is one card, so it's one at a time even when the core's max
       is 1 (Chimeratech Overdragon's Machines: the window let a player tap four, Confirm sent one and the window came back, a Discord
       report 2026-12-06) */
      const done = (m.unselect_cards || []).length, cap = m.max || 0, step = cap > 1 ? ` (pick ${done + 1}${cap ? ' of up to ' + cap : ''}, one at a time)` : '';
      return ask(g, p, 'pick', (HINTMSG[g.selHint] || 'Choose a card') + step + (m.can_finish ? (done ? ' (or none to finish)' : ' (or none)') : ''), opts, m.can_finish ? 0 : 1, 1, { oneAtATime: true, ...(unpick.length ? { unpick } : {}), ...(cap > 1 && done + 1 >= cap ? { last: true } : {}) });
    }
    case 'SELECT_COUNTER': if (g.yv >= 2) return steps(g, p, m.count, m.cards.map((l, i) => ({ c: by(g, l), have: l.count })), 'Remove a counter from which card?',
        picks => { const out = m.cards.map(() => 0); for (const i of picks) out[i]++; return { type: RT.SELECT_COUNTER, counters: out }; }, true);
      { const out = m.cards.map(() => 0); let left = m.count; for (let i = 0; i < m.cards.length && left; i++) { const k = Math.min(left, m.cards[i].count); out[i] = k; left -= k; } return { type: RT.SELECT_COUNTER, counters: out }; }
    case 'SORT_CARD': case 'SORT_CHAIN': if (g.yv >= 2 && m.cards.length >= 2) return steps(g, p, m.cards.length - 1, m.cards.map(l => ({ c: by(g, l), have: 1 })),
        t === 'SORT_CHAIN' ? 'These go on the chain at the same time: which first? (the first one resolves last)' : 'Put these cards in order: which first?',
        picks => { const order = m.cards.map(() => -1); picks.forEach((i, r) => { order[i] = r; }); let r = picks.length; order.forEach((v, i) => { if (v < 0) order[i] = r++; }); return { type: RT.SORT_CARD, order }; });
      return { type: RT.SORT_CARD, order: null };
    case 'ANNOUNCE_NUMBER': { const out = m.options.map((n, i) => { add('c' + i, { type: RT.ANNOUNCE_NUMBER, value: i }); return { key: 'c' + i, label: String(n) }; }); return ask(g, p, 'choose', g.selHint === 567 ? 'Declare a Level' : 'Declare a number', out); }
    case 'ANNOUNCE_RACE': { const out = []; for (let b = 0; b < 25; b++) if (Number(m.available) & (1 << b)) { const k = 'c' + out.length; add(k, { type: RT.ANNOUNCE_RACE, races: [BigInt(1 << b)] }); out.push({ key: k, label: RACE[b] || 'Type ' + b }); }
      return ask(g, p, 'choose', 'Declare a Type', out); }
    case 'ANNOUNCE_ATTRIB': {
      // One response contains the entire mask. Preserve single-attribute replay keys.
      const out = [], count = m.count || 1;
      function choices(start, attributes) {
        if (attributes.length === count) {
          const key = 'c' + out.length;
          add(key, { type: RT.ANNOUNCE_ATTRIB, attributes });
          out.push({ key, label: attributes.map(bit => ATTR[bit]).join(' + ') });
          return;
        }
        for (let b = start; b < 7; b++) if (m.available & (1 << b)) choices(b + 1, attributes.concat(1 << b));
      }
      choices(0, []);
      return ask(g, p, 'choose', count === 1 ? 'Declare an Attribute' : 'Declare ' + count + ' Attributes', out); }
    case 'ANNOUNCE_CARD': {
      const out = []; for (const d of CARDLIST) { if (!d.n || String(d.id).startsWith('unk')) continue; // a site id YGOPro doesn't know (another print's number, like Monster Reborn's) is declared as YGOPro's card of the same name
        // (a player's report R-1058, 2026-12-01: 18 Edison names were missing from Prohibition's list)
        const code = +d.id, yc = ydata(code) ? ourIdOrCode(code) : byNameCode(d); if (!yc) continue; let ok = true; try { ok = MOD.cardMatchesOpcode ? MOD.cardMatchesOpcode(cardReader(yc), m.opcodes) : true; } catch (e) { ok = true; }
        if (ok) { const k = 'cd:' + code; add(k, { type: RT.ANNOUNCE_CARD, card: yc }); out.push({ key: k, label: d.n }); } }
      return ask(g, p, 'pick', 'Declare a card name', out, 1, 1, { declare: true, suggested: Math.min(6, out.length) });
    }
    case 'ROCK_PAPER_SCISSORS': return { type: RT.ROCK_PAPER_SCISSORS, value: 1 };
  }
  throw new Error('YGOPro: unhandled question ' + t);
}
/* a zone for a card: the one the player tapped (pz), else the free one nearest the center (revision 13, a player's Discord report, Dec 21:
   Normal Summons filled from the center out while a Fusion Summon went to the outer zone); older duels keep the first free one. cfg.cz: the same for online rooms, which keep their own rules revision */
const TARGET_FIRST = new Set(['Mist Valley Falcon']);   // their script asks for the attack target before the attack's cost
const ZONE_ORDER = [2, 1, 3, 0, 4];
function pickPlaces(g, m, place) {
  const out = []; const want = g.pz && g.pz.zi != null ? g.pz.zi : null; const free = [];
  for (let b = 0; b < 32; b++) if (!(m.field_mask & (1 << b))) { const q = b >= 16 ? 1 - m.player : m.player, off = b % 16; free.push({ player: q, location: off < 8 ? LOC.MZONE : LOC.SZONE, sequence: off % 8 }); }
  if (place && (g.yv >= 13 || g.cfg.cz)) { const rank = x => (x.player === m.player ? 0 : 100) + (x.location === LOC.MZONE ? 0 : 10) + (x.sequence < 5 ? ZONE_ORDER.indexOf(x.sequence) : x.sequence); free.sort((a, b) => rank(a) - rank(b)); }
  if (want != null) { const f = free.find(x => x.sequence === want && x.player === m.player); if (f) { out.push(f); free.splice(free.indexOf(f), 1); } }
  while (out.length < (m.count || 1) && free.length) out.push(free.shift());
  return out;
}
// the targets one attacker can pick, found on a copy of the core's memory (then put back)
function attackTargets(g, i, l) {
  const RT = MOD.RT || MOD.OcgResponseType, A = MOD.SelectBattleCMDAction;
  const keep = snapKeep('atk'); const out = [];
  try {
    LIB.duelSetResponse(g.h, { type: RT.SELECT_BATTLECMD, action: A.SELECT_BATTLE, index: i });
    for (let n = 0; n < 50; n++) {
      const st = LIB.duelProcess(g.h), msgs = LIB.duelGetMessage(g.h);
      if (st === MOD.OcgProcessResult.CONTINUE) continue;
      const s = msgs.filter(x => SELECTS.has(T()[x.type])).pop();
      if (s && T()[s.type] === 'SELECT_CARD' && s.player === l.controller) {
        s.selects.forEach((x, j) => { const c = findAt(g, x); out.push({ u: c ? c.u : null, then: { type: MOD.OcgResponseType.SELECT_CARD, indicies: [j] } }); });
        if (l.can_direct) out.push({ u: null, then: null });
      } else out.push({ u: null, then: null, pre: !!s && s.player === l.controller && (l.can_direct === false || g.p[1 - l.controller].m.some(Boolean)) });
      // no target question: a direct attack, unless the attack asks something first (an attack cost like Jirai Gumo's coin call), when the
      // target comes after it: `pre` makes the label just "Attack" (edison-engine's goat-era guards, 2026-12-03: it said "Attack directly")
      break;
    }
  } finally { load(keep.mem); keep.done(); }
  return out;
}

/* SELECT_SUM: the core's own test (playerop.cpp): select_max 0 = the chosen cards (plus the must-picks) add up to exactly `amount`,
 each card counting either of its two values, with between min and max cards; otherwise "at least": their top values reach `amount`
 and no single card could be left out. Returns the valid set that keeps the most of `want`, smallest first; null if none. */
function sumFix(m, want) {
  const vals = c => { const o1 = c.amount & 0xffff, o2 = c.amount >>> 16; return o2 ? [o1, o2] : [o1]; };
  const must = (m.selects_must || []).map(vals), sel = m.selects.map(vals), acc = m.amount, n = sel.length;
  const ok = set => {
    const cards = [...must, ...set.map(i => sel[i])];
    if (!m.select_max) {
      if (set.length < m.min || set.length > Math.max(m.max, m.min)) return false;
      const go = (i, sum) => i === cards.length ? sum === acc : cards[i].some(v => go(i + 1, sum + v));
      return go(0, 0);
    }
    let sum = 0, mx = 0, mn = Infinity; for (const v of cards) { const lo = Math.min(...v), hi = Math.max(...v); sum += lo; mx += hi; mn = Math.min(mn, lo); }
    return mx >= acc && sum - mn < acc;
  };
  if (ok(want)) return null;
  if (n > 16) return null;
  let best = null, bs = -Infinity;
  for (let b = 1; b < (1 << n); b++) {
    const set = []; for (let i = 0; i < n; i++) if (b & (1 << i)) set.push(i);
    const sc = set.filter(i => want.includes(i)).length * 100 - set.length;
    if (sc > bs && ok(set)) { best = set; bs = sc; }
  }
  return best;
}

/* A card-order answer (which chain link first, Deck order) goes to the core as raw bytes, one per card: the ocgcore-wasm writer puts a
   count byte in front that this core doesn't read, so every order was refused and two Tolls froze an attack (a rulings check, 2026-12-01) */
function setResponse(h, resp) {
  if (resp.type !== MOD.OcgResponseType.SORT_CARD || !resp.order) return LIB.duelSetResponse(h, resp);
  const raw = h[Object.getOwnPropertySymbols(h)[0]].handle, bytes = Int8Array.from(resp.order), sp = M.stackSave();
  try { const ptr = M.stackAlloc(bytes.length); M.HEAP8.set(bytes, ptr); M._ocgapiDuelSetResponse(raw, ptr, bytes.length); ZT = -1; } finally { M.stackRestore(sp); }
}

/* ---------- answering ---------- */
E.act = function (g, keys, pz) {
  use(g);
  const pr = g.prompt; if (!pr) throw new Error('No question waiting');
  if (pr.nofind && g.ftfHold) { if (keys[0] !== 'ftf') throw new Error(`Bad answer ${JSON.stringify(keys)} to ${pr.type}: ${pr.text}`);
    g.history.push(keys); g.pzs.push(pz || null); const h = g.ftfHold; g.ftfHold = null; g.prompt = h.prompt; g.sel = h.sel; g.steps = h.steps; return g; }
  /* a saved duel's "Fail to find" answer where this engine no longer pauses (R-1682, 2026-12-13: Swap Frog's bounce stopped pausing): keep it
     in the history so the moves after it still line up, and do nothing with it */
  if (keys[0] === 'ftf' && keys.length === 1 && !pr.nofind) { g.history.push(keys); g.pzs.push(pz || null); return g; }
  /* an answer that isn't on offer leaves no trace: it came off the history before the throw, so Undo, Rewind and a resumed duel can't
     replay it and stop there (a player's report R-1317, 2026-12-07: a tap on a Graveyard card in the Draw Phase window froze the duel) */
  const bad = m => { g.history.length--; g.pzs.length--; throw new Error(m); };
  /* who chose to activate which card: a card either player may use (Royal Oppression) is activated by the player who answered, not its
     controller, and YGOPro's CHAINING message names only the controller (a player's report R-1359, 2026-12-08: "You activated Royal
     Oppression" each time the computer paid 800 LP to use the player's own copy) */
  { const a = /^a:(\d+):/.exec(keys[0] || ''); g.lastAct = a ? { p: pr.p, u: +a[1] } : pr.type === 'yesno' && keys[0] === 'y' && pr.trigU ? { p: pr.p, u: pr.trigU } : null; }   // a trigger answered yes: the player asked activates it (R-1920: a stolen monster's trigger)
  /* "Attack again" was offered and passed: E.why says so, or the rules check only says the monster already attacked (a player's report R-2808,
     2026-12-28: Black Luster Soldier's second attack was passed beside Dekoichi's effect). Guard in tests/why.mjs */
  { const no = keys[0] === 'pass' || keys[0] === 'n' && pr.type === 'yesno', two = /attack (?:once )?again|second attack|attack once more/i;   // the question's own words, or the attacker's text when the question only says "Activate its effect?"
    const cs = !no || g.phase !== 'battle' ? [] : keys[0] === 'n' ? [[pr.trigU, pr.text]] : pr.opts.filter(o => /^a:/.test(o.key)).map(o => [o.u, o.label]);
    for (const [u, say] of cs) { const c = u ? findU(g, u) : null; if (c && c.zone === 'm' && c.hit && c.hit.turn === g.turnNo && c.hit.on && (two.test(say || '') || /^Activate .*effect\?$/.test(say || '') && two.test(TXT(c)))) c.hit = { ...c.hit, again: 1 }; } }
  g.history.push(keys); g.pzs.push(pz || null); g.pz = pz || null; g.pzUsed = false; g.summonSet = pr.type === 'idle' ? /^set:/.test(keys[0] || '') : !!(pr.sumAsk && g.summonSet); g.summoning = pr.type === 'idle' ? +((/^(?:ns|set):(\d+)/.exec(keys[0] || '') || [])[1] || 0) : pr.sumAsk ? g.summoning : 0;   // still the same Summon while it asks how (R-2329)
  const sel = g.sel; let resp;
  if (sel && sel.steps && g.steps) {
    const i = /^s\d+$/.test(keys[0] || '') ? +keys[0].slice(1) : -1; if (!pr.opts.some(o => o.key === keys[0])) bad(`Bad answer ${JSON.stringify(keys)} to ${pr.type}: ${pr.text}`);
    g.steps.picks.push(i); if (g.steps.picks.length < g.steps.n) { stepAsk(g); return g; }
    resp = g.steps.finish(g.steps.picks); g.steps = null;
  } else if (pr.type === 'pick' && sel && sel.multi) {
    const { t, m, opts } = sel.multi;
    if (keys[0] === 'cancel' && pr.cancel) { resp = { type: t === 'SELECT_TRIBUTE' ? MOD.OcgResponseType.SELECT_TRIBUTE : MOD.OcgResponseType.SELECT_CARD, indicies: null }; }
    else {
    const idx = keys.map(k => opts.findIndex(o => o.key === k)).filter(i => i >= 0);
    // a Tribute pick counts each card's Tribute value (most 1, some 0 or 2): top up a short answer with the next cards so it reaches the minimum
    if (t === 'SELECT_TRIBUTE') { const v = i => (m.selects[i] && m.selects[i].release_param) || 0; let tt = idx.reduce((a, i) => a + v(i), 0);
      for (let i = 0; i < opts.length && tt < m.min && idx.length < m.max; i++) if (!idx.includes(i) && v(i) > 0) { idx.push(i); tt += v(i); } }
    // a pick that must add up to a number (Machina Fortress's Levels, Ritual Tributes): keep as many of the chosen cards as a valid total allows
    if (t === 'SELECT_SUM') { const fixed = sumFix(m, idx); if (fixed) { idx.length = 0; idx.push(...fixed); } }
    if (idx.length < pr.min || idx.length > Math.max(pr.max, 1) && t !== 'SELECT_SUM') bad(`Bad answer ${JSON.stringify(keys)} to pick`);
    resp = t === 'SELECT_TRIBUTE' ? { type: MOD.OcgResponseType.SELECT_TRIBUTE, indicies: idx } : t === 'SELECT_SUM' ? { type: MOD.OcgResponseType.SELECT_SUM, indicies: idx } : { type: MOD.OcgResponseType.SELECT_CARD, indicies: idx };
    if (pr.hint === 'cost') g.costDone = true;
    }
  } else if (pr.type === 'pick' && sel && sel.unsel && keys.length === 0) resp = sel.map.get('done');
  else resp = sel && sel.map.get(keys[0]);
  // name what was on offer, so a crash report shows whether the game sent a key from an older choice (a Discord report, 2026-12-05)
  if (!resp) bad(`Bad answer ${JSON.stringify(keys)} to ${pr.type}: ${pr.text} [offered ${(pr.opts || []).slice(0, 40).map(o => o.key).join(' ')}]`);
  /* a declaration goes in the log for both players: the other player has to know what was named (a player's report R-1585, 2026-12-12:
     the computer's Level for Reasoning showed nowhere) */
  if (/^Declare /.test(pr.text || '')) { const o = (pr.opts || []).find(o => o.key === keys[0]);
    if (o) log(g, `${PN(g, pr.p)} declared ${/Level/.test(pr.text) ? 'Level ' : ''}${o.label}.`); if (o) chose(g, pr.p, `Declared ${/Level/.test(pr.text) ? 'Level ' : ''}${o.label}`, true); }
  if (pr.choice) chose(g, pr.p, (pr.opts.find(o => o.key === keys[0]) || {}).label);
  if (resp.then) g.pending = [() => resp.then];
  if (g.yv >= 18 && pr.type === 'idle') { const o = pr.opts.find(o => o.key === keys[0]), a = o && o.kind === 'atk' && g.p[pr.p].m.find(c => c && c.u === o.u); g.atkF = !!a && TARGET_FIRST.has(E.name(a)); g.atkPre = g.atkF && o.t || 0; }
  // another attack cost (Gravekeeper's Servant) can come first: the target is then picked in a window of its own
  else if (g.atkF && pr.type === 'pick' && Number(g.selHint) === 549 && resp.indicies) g.atkPre = +String(keys[0]).slice(1) || 0;
  const r = { ...resp }; delete r.then;
  if (pr.type === 'idle' || pr.type === 'respond') g.costDone = false;
  const kp = snapKeep('act'), keep = { mem: kp.mem, prompt: pr, sel, hist: g.history.length };
  g.prompt = null; g.sel = null; g.shownNew = 0;
  try { run(g, r);
    /* a pick that comes straight from your own free action (an Equip Spell's target, a cost) can be backed out of even where the core
       won't cancel it: back: true tells the game it may take the action back with its Undo (rebuild without that play), as if it was
       never made (players' reports R-1098, R-1102, 2026-12-03). The core's own cancel stays cancel: true. Each later step of the same
       pick keeps back: a one-at-a-time Tribute pick lost Cancel once the first monster was picked (a player's report R-1276, 2026-12-06).
       Never once the play has shown this player something new (shownNew, never g.told, which is the Rules check's record: the opponent's hand, the top of a Deck, a coin or a die): Exchange, Confiscation and
       The Forceful Sentry could look at a hand and take the card back, and online the other player saw nothing meanwhile (R-2925, 2026-12-29) */
    if (g.prompt && g.prompt.type === 'pick' && !g.prompt.cancel && g.prompt.p === pr.p && (pr.type === 'idle' || (pr.type === 'pick' && pr.back)) && !(g.shownNew & 1 << pr.p)) g.prompt.back = true; }
  catch (e) {
    if (!/refused/.test(e.message)) throw e;
    // YGOPro turned the answer down (a set of cards that doesn't add up, say): put the duel back as it was and say so
    load(keep.mem); g.prompt = keep.prompt; g.sel = keep.sel; g.history.length = keep.hist - 1; g.pzs.length = keep.hist - 1;
    const why = sel && sel.multi ? ` [${sel.multi.t} min ${sel.multi.m.min} max ${sel.multi.m.max}; ` + sel.multi.opts.map((o, i) => `${o.key}:${o.label}${sel.multi.m.selects[i] && sel.multi.m.selects[i].release_param != null ? '/' + sel.multi.m.selects[i].release_param : ''}`).join(', ') + ']' : '';
    throw new Error(`Bad answer ${JSON.stringify(keys)} to ${pr.type}: ${pr.text}${why}`);
  } finally { kp.done(); }
  return g;
};

/* ---------- copies ---------- */
// tl and chg are counted in place: a copy gets its own. chg (Wave-Motion Cannon's damage badge) was shared, so every computer lookahead
// through the player's Standby Phase added 1000 to the real card: the badge read 116000 (a player's report R-1804, 2026-12-14). Guard in goat-reports.mjs
const cloneCard = c => c && ({ ...c, ...(c.materials ? {materials:c.materials.map(cloneCard)} : {}), ctr: c.ctr ? { ...c.ctr } : undefined, tl: c.tl ? { ...c.tl } : undefined, chg: c.chg ? { ...c.chg } : undefined, gw: c.gw ? { ...c.gw } : undefined });
E.clone = function (g) {
  if (ACTIVE === g && g.dirty) save(g);
  const map = new Map(); const cc = c => { if (!c) return c; if (!map.has(c)) map.set(c, cloneCard(c)); return map.get(c); };
  const h = { ...g, p: g.p.map(P => ({ ...P, hand: P.hand.map(cc), deck: P.deck.map(cc), extra: P.extra.map(cc), gy: P.gy.map(cc), ban: P.ban.map(cc), m: P.m.map(cc), st: P.st.map(cc), fz: cc(P.fz) })),
    chain: g.chain.map(L => ({ ...L, c: cc(L.c), t: (L.t || []).map(cc), fx: L.fx ? L.fx.slice() : L.fx })), plays: (g.plays || []).slice(), mv: { ...(g.mv || {}) }, history: g.history.slice(), pzs: g.pzs.slice(), log: g.log.slice(), hooks: null, hushFor: null, dirty: false, mem: g.mem,
    aw: g.aw ? { a: cc(g.aw.a), t: cc(g.aw.t) } : null, lastAtk: cc(g.lastAtk), lastSum: cc(g.lastSum), lastChain: null, pending: [], ns: g.ns.slice(), sk: g.sk ? g.sk.map(x => ({ ...x })) : g.sk, dOut: g.dOut ? g.dOut.slice() : null, told: g.told ? g.told.slice() : undefined };
  if (g.sel) { h.sel = { ...g.sel, map: new Map(g.sel.map) }; }
  if (g.steps) h.steps = { ...g.steps, picks: g.steps.picks.slice() };
  if (g.ftfHold) h.ftfHold = { prompt: { ...g.ftfHold.prompt, opts: g.ftfHold.prompt.opts.slice() }, sel: g.ftfHold.sel ? { ...g.ftfHold.sel, map: new Map(g.ftfHold.sel.map) } : null, steps: g.ftfHold.steps ? { ...g.ftfHold.steps, picks: g.ftfHold.steps.picks.slice() } : null }; // its own answers: a copy's tries must not reach the real duel
  h.prompt = g.prompt ? { ...g.prompt, opts: g.prompt.opts.slice() } : null;
  if (g.solving) { const i = g.chain.indexOf(g.solving.L); h.solving = { L: i >= 0 ? h.chain[i] : g.solving.L, out: new Set(g.solving.out) }; }   // a copy's resolution writes to its own chain link
  return h;
};
// run a line of Lua inside one duel (its copy of the core's memory), then read the board again
E._lua = (g, code) => { use(g); g.dirty = true; const ok = LIB.loadScript(g.h, 'lr-inline.lua', code); sync(g); return ok; };
/* Fair play in the computer's copies (2026-11-30). ai.js hide() marks the cards it can't see (your hand, your face-down cards, your Deck)
 as stand-ins ('unk-mon', 'unk-st') or as a guessed card (TRAP_GUESS). Our engine then played them as those cards; here the copy's own
 core turns each into that card in place (Card.Recreate), so a practice attack into your face-down monster meets the stand-in, not the
 real card, and your Set Trap does nothing unless the guess put one there. The real duel is never touched (copies have their own memory).
 The computer's own Deck is reshuffled in the copy, so it can't see its next draws. */
const LOCQ = { hand: LOC.HAND, m: LOC.MZONE, st: LOC.SZONE, fz: LOC.SZONE, deck: LOC.DECK };
E.hideCore = (g, me) => {
  const lines = []; const opp = 1 - me, P = g.p[opp];
  const one = (c, z, seq) => {
    if (!c) return; let want = c.id === 'unk-mon' ? STAND_MON : c.id === 'unk-st' ? STAND_ST : (+c.id && +c.id !== +ourId(c.code) ? +c.id : 0);
    { const a = want && (ydata(want) || {}).alias; if (a && !scriptReader(`c${want}.lua`) && scriptReader(`c${a}.lua`)) want = a; }   // a guessed card whose script sits under its first art's number (Ultimate Offering)
    if (!want || want === c.code) return; const d = cardReader(want); if (!d) return;
    lines.push(`do local c=Duel.GetFieldCard(${coreOf(g, opp)},${LOCQ[z]},${seq}) if c then c:ResetEffect(c:GetOriginalCode(),RESET_CARD) c:Recreate(${want},0,0,${d.type},${d.level},${d.attribute},${Number(d.race)},${d.attack},${d.defense},0,0,0,true) end end`);
    c.code = want;
  };
  // the hand and the Deck are lists in the core: Duel.GetFieldGroup in order
  const listed = (z) => { const loc = LOCQ[z]; P[z].forEach((c, i) => { if (!c) return; const want = c.id === 'unk-mon' ? STAND_MON : c.id === 'unk-st' ? STAND_ST : 0; if (!want || want === c.code) return; const d = cardReader(want);
    lines.push(`do local c=Duel.GetFieldGroup(${coreOf(g, opp)},${loc},0):Filter(function(x) return x:GetSequence()==${i} end,nil):GetFirst() if c then c:ResetEffect(c:GetOriginalCode(),RESET_CARD) c:Recreate(${want},0,0,${d.type},${d.level},${d.attribute},${Number(d.race)},${d.attack},${d.defense},0,0,0,true) end end`); c.code = want; }); };
  listed('hand'); listed('deck');
  P.m.forEach((c, i) => one(c, 'm', i)); P.st.forEach((c, i) => one(c, 'st', i));
  lines.push(`Duel.ShuffleDeck(${coreOf(g, me)})`);
  // the same hiding of the same position is reused within a decision (one Lua run, then a copy of its memory)
  const key = lines.join('\n');
  if (HIDE.src === g.mem && HIDE.key === key && HIDE.mem) { if (ACTIVE === g) { load(HIDE.mem); g.dirty = false; } g.mem = HIDE.mem; use(g); sync(g); return; }
  const src = g.mem; E._lua(g, key); save(g); HIDE.src = src; HIDE.key = key; HIDE.mem = g.mem;
};
const HIDE = { src: null, key: null, mem: null };
// a copy the computer has finished with (2026-12-01): its memory is never needed again, so don't save it when the core moves on
E.drop = h => { if (!h) return; if (ACTIVE === h) ACTIVE = null; h.dirty = false; h.mem = null; };
E.addScripts = () => {};   // our engine's card script files are not used here
/* Coming up (Zack OK'd, 2026-12-02; game-design's design in play/mockups/coming-up/, spec BUILD_SPEC-2a.md): what is expected to happen in
 this turn's Standby and End Phase and the next turn's Standby Phase, each with its card, an icon kind and one plain line, worded as
 expected, never promised. YGOPro's core keeps delayed effects to itself, so this is read from what both players can see: face-up cards
 whose period text acts in those phases, cards resolved this turn whose text acts later ("during the End Phase of this turn", "your next
 Standby Phase": Super Rejuvenation, Different Dimension Capsule), and the hand-size discard. A rare case (an effect negated after it
 resolved) can list something that then doesn't happen, which is why every line says "expected". */
// the card's period text (Edison's "ps" when it has one; some Edison cards have a placeholder there instead, so their printed text)
const PTXT = d => (d && d.ps && !/^No Edison-Accurate/i.test(d.ps) ? d.ps : (d && d.tx) || '');
// the rules check reads the period text and today's wording together: its patterns were written for today's wording ("Extra Deck", "targets"),
// and the period text ("Fusion Deck", "selects") left cards like Cyber-Stein and The Shallow Grave with no reason (pre-errata pass, 2026-12-13)
const TXT = c => { const d = D(c) || {}, p = String(PTXT(d)), t = String(d.tx || ''); return (p === t ? p : p + ' ' + t).replace(/[①-⑩]/g, '').replace(/\s+/g, ' '); };
const KIND = t => /draw/i.test(t) ? 'draw' : /discard|hand size|cards in (?:your|their) hand/i.test(t) ? 'discard' : /damage|life points|\bLP\b/i.test(t) ? 'damage' : /return|to the hand|to (?:the|its owner's) deck|shuffle/i.test(t) ? 'return' : 'other';
const clause = (t, re) => { const m = t.replace(/\.\s+/g, '.\u0000').split('\u0000').find(x => re.test(x)) || ''; const c = m.trim(); return c.length > 140 ? c.slice(0, 137) + '...' : c; };
function later(g, L) {
  if (L.negated || !L.c) return; const t = TXT(L.c);
  const end = /during the end phase(?: of this turn)?/i.test(t) && !/during each end phase|during (?:each of )?your end phase/i.test(t), sb = /(?:during )?(?:your|the) next standby phase/i.test(t);
  if (!end && !sb) return;
  g.later = [...(g.later || []), { u: L.c.u, name: E.name(L.c), p: L.p, turn: g.turnNo, tpAt: g.tp, when: sb ? 'standby' : 'end', text: clause(t, sb ? /next standby phase/i : /end phase/i) }];   // a new array: copies of the duel share the old one
}
// the turn a delayed effect is due: this turn's End Phase, or its player's next Standby Phase
const dueTurn = d => d.when === 'end' ? d.turn : d.turn + (d.tpAt === d.p ? 2 : 1);
const FIELD_PHASE = [
  { re: /during (?:each of )?your standby phases?/i, when: 'standby', who: 'own' }, { re: /during each (?:player's )?standby phase/i, when: 'standby', who: 'both' },
  { re: /during (?:each of )?your opponent's standby phases?/i, when: 'standby', who: 'opp' }, { re: /during (?:each of )?your end phases?|during the end phase of (?:each of )?your turns?/i, when: 'end', who: 'own' },
  { re: /during each end phase|during each player's end phase/i, when: 'end', who: 'both' }, { re: /during (?:each of )?your opponent's end phases?/i, when: 'end', who: 'opp' }];
E.upcoming = g => {
  const out = [], tp = g.tp, pn = p => g.p[p] && g.p[p].name;
  const slots = []; if (g.phase === 'draw' || g.phase === 'standby') slots.push({ phase: 'standby', turn: g.turnNo, whose: tp });
  slots.push({ phase: 'end', turn: g.turnNo, whose: tp }); slots.push({ phase: 'standby', turn: g.turnNo + 1, whose: 1 - tp });
  for (const S of slots) {
    const items = [];
    for (const p of [0, 1]) for (const c of [...g.p[p].m, ...g.p[p].st, g.p[p].fz]) { if (!c || c.pos === 'set') continue; const t = TXT(c);
      for (const f of FIELD_PHASE) if (f.when === S.phase && f.re.test(t) && (f.who === 'both' || (f.who === 'own' ? c.ctrl === S.whose : c.ctrl !== S.whose))) {
        const line = clause(t, f.re); items.push({ p: c.ctrl, u: c.u, name: E.name(c), kind: KIND(line), text: line }); break; } }
    for (const d of g.later || []) {
      if (d.when !== S.phase || dueTurn(d) !== S.turn) continue;
      let text = d.text;
      if (/Super Rejuvenation/.test(d.name)) { const n = E.dragonsOut(g, d.p); text = `${pn(d.p)} draw${d.p === 0 && pn(0) === 'You' ? '' : 's'} ${n} card${n === 1 ? '' : 's'} (${n} Dragon${n === 1 ? '' : 's'} discarded or Tributed this turn)`; }
      items.push({ p: d.p, u: d.u, name: d.name, kind: KIND(text), text });
    }
    if (S.phase === 'end' && S.turn === g.turnNo) { const n = g.p[tp].hand.length; if (n > 6) items.push({ p: tp, u: null, name: 'Hand size', kind: 'discard', text: `Discard ${n - 6} down to 6 (${pn(tp)} ${pn(tp) === 'You' ? 'have' : 'has'} ${n})` }); }
    if (items.length) out.push({ phase: S.phase, name: PHNAME[S.phase], turn: S.turn, whose: S.whose, current: S.turn === g.turnNo && S.phase === g.phase, items });
  }
  return out;
};
E.dragonsOut = (g, p) => g.dOut && g.dOut[0] === g.turnNo ? g.dOut[1 + p] : 0; // Super Rejuvenation's count for this turn
E.idleOpts = g => g.prompt && g.prompt.type === 'idle' ? g.prompt.opts : [];
/* Why can't I do this? (live rulings; Zack picked option B, 2026-12-04, for v1.90; spec play/mockups/live-rulings-dec4/SPEC.md).
 YGOPro only says what is legal. E.why(g, p, u) says why a play a card could normally make isn't offered right now: for each action kind
 the card has (ns, set, sp, syn, act, setst, atk, pos, flip) either ok, or a list of reasons { code, by, n }: code from the spec's 25,
 by = the card causing it ({ u, n, p }, so the game can ring it), n = the numbers for the sentence. The plain words live in the game.
 Locks from cards are read from the core itself (a Lua query on a throwaway copy of its memory: which effect stops this, and whose
 card it is), so any lock card works, not a list of names; the turn rules, costs and summon conditions are read from the duel.
 The duel is never changed: the probe's memory is thrown away. Guard tests/why.mjs. */
const WHY_KINDS = { hand: { monster: ['ns', 'set', 'sp'], spell: ['act', 'setst'], trap: ['setst'] }, m: ['atk', 'pos', 'act'], st: ['act'], fz: ['act'], extra: ['syn'], gy: ['sp', 'act'] };
function probe(g, lua) {   // run a Lua query on the duel's core memory, then put the memory back exactly as it was
  if (ACTIVE === g && g.dirty) save(g); const mem = g.mem; use(g); LUAOUT = [];
  let out; try { LIB.loadScript(g.h, 'lr-why.lua', lua); } finally { out = LUAOUT; LUAOUT = null; load(mem); ACTIVE = g; g.dirty = false; }
  return out;
}
/* monsters a card brings back that can't come back, because they were never properly Summoned (players' reports R-2448 and R-2449, 2026-12-24: Return
 from the Different Dimension left the Synchro Monsters Blackwing - Vayu had Special Summoned, and the check said nothing was stopping the card). The
 core is asked twice, with that rule and without it, so no other reason is mistaken for it. Guard in tests/why.mjs. */
const BACK_BAN = /special summon[^.;]*\b(?:your|their) (?:banished|removed from play) [^.;]*monsters?|target[^.;]*\byour (?:banished|removed from play) [^.;]*monsters?[^.]*special summon/i;
const BACK_GY = /target[^.;]*monsters? in (?:your|either (?:player's )?) ?(?:GY|Graveyard)[^.]*Special Summon|Special Summon[^.;]*monsters? (?:from|in) (?:your|either (?:player's )?) ?(?:GY|Graveyard)/i;
const PROPER = { fusion: ['Fusion', 'Fusion Summoned'], ritual: ['Ritual', 'Ritual Summoned'], synchro: ['Synchro', 'Synchro Summoned'], xyz: ['Xyz', 'Xyz Summoned'] };
function stuckIn(g, p, c, only) {
  const txt = c ? TXT(c) : '', zone = BACK_BAN.test(txt) ? 'ban' : BACK_GY.test(txt) ? 'gy' : null; if (!zone) return null;
  const kind = x => ((D(x) || {}).k || '').match(/fusion|ritual|synchro|xyz/), there = g.p[p][zone].filter(x => kind(x) && (!only || only.includes(x.u))); if (!there.length) return null;
  const loc = CORE_LOC[zone], cards = [];
  try { for (const line of probe(g, `local tp=${coreOf(g, p)} for x in aux.Next(Duel.GetFieldGroup(tp,${loc},0)) do if x:IsMonster() and (x:IsFaceup() or ${zone === 'gy'}) then local te=Effect.CreateEffect(x)
    if not x:IsCanBeSpecialSummoned(te,0,tp,false,false) and x:IsCanBeSpecialSummoned(te,0,tp,false,true) then Debug.Message('K|'..x:GetSequence()) end end end`)) { const m = /^K\|(\d+)$/.exec(line);
    const x = m && findAt(g, { controller: coreOf(g, p), location: loc, sequence: +m[1] }); if (x && there.includes(x)) cards.push(x); } } catch (e) { return null; }
  if (!cards.length) return null;
  const names = [...new Set(cards.map(x => E.name(x)))], ks = [...new Set(cards.map(x => kind(x)[0]))], one = ks.length === 1 ? PROPER[ks[0]] : null, vayu = ks.length === 1 && ks[0] === 'synchro' && names.some(n => /^Blackwing/.test(n));
  const list = names.length > 4 ? names.slice(0, 3).join(', ') + ` and ${names.length - 3} more` : HP_LIST1(names);
  return { zone, names, us: cards.map(x => x.u), all: g.p[p][zone].every(x => cards.includes(x) || /^(?:spell|trap)$/.test((D(x) || {}).k || '')),
    s: `${list} can't come back, because ${names.length === 1 ? 'it was' : 'they were'} never properly ${one ? one[1] : 'Summoned'}. Being Special Summoned by another card's effect${vayu ? ', such as Blackwing - Vayu the Emblem of Honor,' : ''} doesn't count.` };
}
E.stuck = (g, p, c) => stuckIn(g, p, c);
const CORE_LOC = { hand: LOC.HAND, m: LOC.MZONE, st: LOC.SZONE, fz: LOC.SZONE, gy: LOC.GRAVE, extra: LOC.EXTRA, ban: LOC.REMOVED };
/* what the card's own effects look for and don't find, asked of the core itself instead of read from the text, so it covers every card: each
 effect the player could activate goes through the core's own "can this be activated" once while the two "is there such a card" questions are
 listened to (never call a card's checks by hand: without the core's setup a targeting question never comes back)
 (players' reports, 2026-12-21 and 22: Toon Table of Contents with no Toon card left in the Deck, Beckoning Light, Lumina, Appropriate).
 'Q' = one question (whose side, place, how many it needs, how many there are), 'Z' = one effect (its event, and which check said no). */
const QLUA = `local cur=nil
for _,nm in ipairs({'IsExistingMatchingCard','IsExistingTarget'}) do local real=Duel[nm]
  Duel[nm]=function(f,pl,s,o,n,...) local r=real(f,pl,s,o,n,...)
    if cur then local a=table.pack(...) local ok,have=pcall(function() return cnt(f,pl,s,o,table.unpack(a,1,math.max(1,a.n))) end) local me=pl==tp
      Debug.Message('Q|'..cur..'|'..(me and s or o)..'|'..(me and o or s)..'|'..n..'|'..(ok and have or -1)..'|'..(r and 1 or 0)) end
    return r end end
local cnt=Duel.GetMatchingGroupCount
local function ear(T,nm,say) local real=T[nm] if real then T[nm]=function(...) local r=real(...) if cur then local s,x=pcall(say,r,...) if s and x then Debug.Message('X|'..cur..'|'..x) end end return r end end end
for _,nm in ipairs({'CheckReleaseGroup','CheckReleaseGroupCost','CheckReleaseGroupEx'}) do ear(Duel,nm,function(r,pl,f,n) return not r and 'tribute|'..(type(n)=='number' and n or 1) end) end
ear(Duel,'CheckLPCost',function(r,pl,n) return not r and pl==tp and 'lp|'..n end)
ear(Duel,'IsCanRemoveCounter',function(r,pl,s,o,ct,n) return not r and 'counter|'..n end)
ear(Card,'IsCanRemoveCounter',function(r,x,pl,ct,n) return not r and 'counter|'..n end)
ear(Card,'CheckRemoveOverlayCard',function(r,x,pl,n) return not r and 'material|'..(type(n)=='number' and n or 1) end)
ear(Duel,'IsPlayerCanDraw',function(r,pl,n) return not r and (pl==tp and 'draw|' or 'oppdraw|')..(n or 1) end)
for _,nm in ipairs({'IsPlayerCanDiscardDeck','IsPlayerCanDiscardDeckAsCost'}) do ear(Duel,nm,function(r,pl,n) return not r and (pl==tp and 'mill|' or 'oppmill|')..n end) end
for _,nm in ipairs({'GetLocationCount','GetMZoneCount'}) do ear(Duel,nm,function(r,pl,l) return r<=0 and (nm=='GetMZoneCount' or l==LOCATION_MZONE) and (pl==tp and 'zone|' or 'oppzone|')..r end) end
local function side(pl,s,o) if pl==tp then return 'none|'..s..'|'..o end return 'none|'..o..'|'..s end
ear(Duel,'GetFieldGroupCount',function(r,pl,s,o) return r==0 and side(pl,s,o) end) ear(Duel,'GetFieldGroup',function(r,pl,s,o) return #r==0 and side(pl,s,o) end)
ear(Duel,'GetMatchingGroupCount',function(r,f,pl,s,o) return r==0 and side(pl,s,o) end) ear(Duel,'GetMatchingGroup',function(r,f,pl,s,o) return #r==0 and side(pl,s,o) end)
local ok2,effs=pcall(function() return {c:GetCardEffect()} end)
if ok2 then for i,e in ipairs(effs) do local own=e:GetOwner()==c
  if own then local s,rg=pcall(function() return e:GetRange() end) Debug.Message('F|'..i..'|'..e:GetType()..'|'..e:GetCode()..'|'..(s and rg or -1)) end
  if own and e:GetCode()==EFFECT_SPSUMMON_PROC then cur=i local f=e:GetCondition() local s,r=true,true if f then s,r=pcall(f,e,c) end cur=nil Debug.Message('P|'..i..'|'..((s and r) and 1 or 0)) end
  if e:IsHasType(EFFECT_TYPE_ACTIVATE+EFFECT_TYPE_IGNITION+EFFECT_TYPE_QUICK_O) and (c:IsLocation(LOCATION_MZONE) or c:IsLocation(LOCATION_HAND) and c:IsMonster() or e:IsHasType(EFFECT_TYPE_ACTIVATE)==(c:IsLocation(LOCATION_HAND) or c:IsFacedown())) then
  local no='-' local function hear(k,f) return function(...) local r=f(...) if not r and no=='-' then no=k end if r then Debug.Message('K|'..i) end return r end end
  local cd,cs,tg=e:GetCondition(),e:GetCost(),e:GetTarget()
  if cd then e:SetCondition(hear('cond',cd)) end if cs then e:SetCost(hear('cost',cs)) end if tg then e:SetTarget(hear('tg',tg)) end
  cur=i local s,r=pcall(e.IsActivatable,e,tp) cur=nil
  Debug.Message('Z|'..i..'|'..e:GetCode()..'|'..((not s) and 'e' or r and 'ok' or no)..'|'..e:GetType()) end end end`;
// the last card p activated this turn that a "you cannot activate ... except "X"" line (q) counts, by name from the log, or null
function usedNow(g, p, q) {
  const but = (q.match(/except "([^"]+)"/) || [])[1], only = /other cards or effects|^[^.]*activate cards or effects/i.test(q) ? null : /Spell\/Trap/i.test(q) ? ['spell', 'trap'] : /\bSpell/i.test(q.split(/except/)[0]) ? ['spell'] : null, me = PN(g, p) + ' activated ';
  for (let i = g.log.length; i-- && !g.log[i].startsWith('\u2014 Turn ');) { const l = g.log[i]; if (!l.startsWith(me)) continue;
    const m = l.slice(me.length).match(/^(.+?)('s effect)?(?: \(Chain Link \d+\))?\.$/), y = m && BYNAME.get(m[1]); if (!y || only && (m[2] || !only.includes(y.k)) || but && m[1].includes(but)) continue; return m[1]; }
  return null; }
function whyLua(g, p, c) {
  const cp = coreOf(g, p), P = g.p[c.ctrl], loc = CORE_LOC[c.zone];
  const seq = c.zone === 'm' ? P.m.indexOf(c) : c.zone === 'st' ? P.st.indexOf(c) : c.zone === 'fz' ? 5 : P[c.zone].indexOf(c);
  const find = (c.zone === 'm' || c.zone === 'st' || c.zone === 'fz') ? `Duel.GetFieldCard(${coreOf(g, c.ctrl)},${loc},${seq})`
    : `Duel.GetFieldGroup(${coreOf(g, c.ctrl)},${loc},0):Filter(function(x) return x:GetSequence()==${seq} end,nil):GetFirst()`;
  return `local tp=${cp} local c=${find} if not c then return end
local function out(k,e,x) local h=e and e.GetHandler and e:GetHandler() or nil local o=e and e.GetOwner and e:GetOwner() or nil if h and o and o~=h and o.GetLocation and o:IsLocation(LOCATION_ONFIELD+LOCATION_GRAVE+LOCATION_REMOVED) then h=o end
  if h then Debug.Message('W|'..k..'|'..h:GetControler()..'|'..h:GetLocation()..'|'..h:GetSequence()..'|'..(o and o~=h and o:GetOriginalCode() or '')) else Debug.Message('W|'..k..'||||'..(x or '')) end end
local function each(k,f,...) for _,e in ipairs({...}) do if e~=nil and type(e)~='boolean' and type(e)~='number' then local ok=true if f then local s,r=pcall(f,e) ok=(not s) or r end if ok then out(k,e) end end end end
local te=c:IsType(TYPE_SPELL+TYPE_TRAP) and c:GetActivateEffect() or nil if not te then te=Effect.CreateEffect(c) te:SetType(EFFECT_TYPE_ACTIVATE) end
local function tgok(e) local f=e:GetTarget() if not f then return true end return f(e,c,tp,SUMMON_TYPE_SPECIAL,POS_FACEUP,tp,nil) end
local function valok(e) local v=e:GetValue() if type(v)~='function' then return true end return v(e,te,tp) end
-- GetPlayerEffect lists every lock on the player; IsPlayerAffectedByEffect gives one, so Necrovalley's Graveyard lock hid Dark Magic Curtain's (R-2720, 2026-12-27)
each('no_tribute',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_RELEASE))
each('no_normal_summon',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SUMMON))
each('no_set_lock',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_MSET))
each('no_sset_lock',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SSET))
each('no_special_summon',tgok,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON))
each('no_banish',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_REMOVE))
each('no_draw',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_DRAW))
for x in aux.Next(Duel.GetFieldGroup(tp,LOCATION_GRAVE,0)) do each('no_banish',nil,x:IsHasEffect(EFFECT_CANNOT_REMOVE)) end
each('cant_activate',valok,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_ACTIVATE))
each('cant_activate',nil,c:IsHasEffect(EFFECT_CANNOT_TRIGGER))
each('no_attack',nil,c:IsHasEffect(EFFECT_CANNOT_ATTACK))
each('no_attack',nil,c:IsHasEffect(EFFECT_CANNOT_ATTACK_ANNOUNCE))
each('no_attack',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_ATTACK_ANNOUNCE))
if c:IsLocation(LOCATION_MZONE) and #(c:GetAttackableTarget())==0 then for x in aux.Next(Duel.GetFieldGroup(tp,0,LOCATION_MZONE)) do
  local function hits(o) return function(e) local v=e:GetValue() if type(v)~='function' then return true end return v(e,o) end end
  each('no_target',hits(c),x:IsHasEffect(EFFECT_CANNOT_BE_BATTLE_TARGET)) each('no_target',hits(c),x:IsHasEffect(EFFECT_IGNORE_BATTLE_TARGET)) each('no_target',hits(x),c:IsHasEffect(EFFECT_CANNOT_SELECT_BATTLE_TARGET)) end end
each('forced_pos',nil,c:IsHasEffect(EFFECT_SET_POSITION))
each('no_pos_change',nil,c:IsHasEffect(EFFECT_CANNOT_CHANGE_POSITION))
each('no_pos_change',nil,c:IsHasEffect(EFFECT_CANNOT_FLIP_SUMMON))
if c:IsFacedown() then each('no_flip_summon',nil,Duel.GetPlayerEffect(tp,EFFECT_CANNOT_FLIP_SUMMON)) end
do local up=Duel.GetMatchingGroup(Card.IsFaceup,tp,LOCATION_MZONE,LOCATION_MZONE,nil) local x=up:GetFirst()
  if x and not up:IsExists(function(y) return not y:IsHasEffect(EFFECT_CANNOT_TURN_SET) end,1,nil) then each('no_face_down',nil,x:IsHasEffect(EFFECT_CANNOT_TURN_SET)) end end
if c:IsLocation(LOCATION_ONFIELD) and c:IsFaceup() then each('effects_negated',nil,c:IsHasEffect(EFFECT_DISABLE)) end
each('prohibited',nil,c:IsHasEffect(EFFECT_FORBIDDEN))
do local dk=Duel.GetFieldGroup(tp,LOCATION_DECK,0) local x=dk:GetFirst()
  if x and not dk:IsExists(function(y) return not y:IsHasEffect(EFFECT_CANNOT_TO_HAND) end,1,nil) then each('no_search',nil,x:IsHasEffect(EFFECT_CANNOT_TO_HAND)) end end
Debug.Message('N|'..Duel.GetLocationCount(tp,LOCATION_SZONE))
${c.zone === 'hand' && E.lv(c)>=5 ? "local ok,group=pcall(Duel.GetTributeGroup,c) if ok and group then Debug.Message('G|'..#group) end" : ''}
${E.name(c) === 'Red-Eyes Wyvern' ? "if Duel.GetActivityCount(tp,ACTIVITY_NORMALSUMMON)>0 then Debug.Message('A|normal') end" : ''}
local opt=0 local ok,list=pcall(function() return {c:GetCardEffect()} end)
if ok then for _,e in ipairs(list) do local s,r=pcall(function() return e:CheckCountLimit(tp) end) if s and r==false and opt~=1 then opt=e:IsHasProperty(EFFECT_FLAG_NO_TURN_RESET) and 2 or 1 end end end
${E.name(c) === 'Scapegoat' ? "if Duel.GetActivityCount(tp,ACTIVITY_SUMMON)+Duel.GetActivityCount(tp,ACTIVITY_FLIPSUMMON)+Duel.GetActivityCount(tp,ACTIVITY_SPSUMMON)>0 then Debug.Message('A|summoned') end" : ''}
if c:IsType(TYPE_GEMINI) and c:IsLocation(LOCATION_MZONE) and c:IsFaceup() then local s,r=pcall(function() return c:IsGeminiStatus() end) if s and not r then Debug.Message('A|gemini') end end
Debug.Message('S|'..(c:IsStatus(STATUS_SUMMON_TURN) and 1 or 0)..'|'..(c:IsStatus(STATUS_FORM_CHANGED) and 1 or 0)..'|'..(c:IsLocation(LOCATION_MZONE) and c:GetAttackAnnouncedCount() or 0)..'|'..opt)
for x in aux.Next(Duel.GetFieldGroup(tp,LOCATION_GRAVE,0)) do if x:IsMonster() and not x:IsCanBeSpecialSummoned(te,0,tp,false,false) then Debug.Message('R|'..x:GetSequence()) end end
local all={} for q=0,1 do local gg=Duel.GetFieldGroup(q,LOCATION_ONFIELD,0) local y=gg:GetFirst() while y do all[#all+1]=y y=gg:GetNext() end end
for _,x in ipairs(all) do
  if x~=c then local pr={x:IsHasEffect(EFFECT_CANNOT_BE_EFFECT_TARGET)} local hit=false
    for _,e in ipairs(pr) do if e~=nil and type(e)~='boolean' and type(e)~='number' then local v=e:GetValue() local s,r=true,true if type(v)=='function' then s,r=pcall(v,e,te,tp) end if (not s) or r then hit=true out('T'..x:GetControler()..'.'..x:GetLocation()..'.'..x:GetSequence(),e) end end end
    if not hit then Debug.Message('T|'..x:GetControler()..'|'..x:GetLocation()..'|'..x:GetSequence()..'|'..'|1') end end
end
${QLUA}`;
}
/* A Set card that waits for something, and would still find nothing in your Deck when it happens (a player's report R-3007, 2026-12-30, Edison: Fortune
   Lady Fire attacked, and Magician's Circle was only told "it isn't happening now". Every Spellcaster left in the Deck had ? ATK or more than 2000).
   The core is asked again as if the moment were now. unk: the limit on the card that ? ATK or DEF never meets in the Deck, when the Deck has such a monster
   of the Type the card names. Guard in tests/why-deck-empty.mjs */
function deckEmpty(g, p, c) {
  const i = g.p[c.ctrl].st.indexOf(c), d = D(c) || {}, txt = TXT(c); if (i < 0 || c.pos !== 'set' || !/\bDeck\b/.test(txt)) return null;
  // what it may take depends on what just happened (Damage Condenser: the damage taken; Broken Blocker: the destroyed monster's name): not known yet
  const says = hpQuote(txt, /\bDeck\b/); if (/\b(?:that|those|the destroyed) (?:\w+ )?(?:monster|card)|damage|\bsame (?:name|type|level|attribute)|equal to/i.test(says || '')) return null;
  let q = [], ok = false; try { for (const line of probe(g, `local tp=${coreOf(g, p)} local c=Duel.GetFieldCard(${coreOf(g, c.ctrl)},LOCATION_SZONE,${i}) if not c then return end
for _,e in ipairs({c:GetCardEffect()}) do if e:IsHasType(EFFECT_TYPE_ACTIVATE) then e:SetCode(EVENT_FREE_CHAIN) e:SetCondition(function() return true end) end end
${QLUA}`)) { const f = line.split('|'); if (f[0] === 'Z' && f[3] === 'ok') ok = true; if (f[0] === 'Q' && f[6] !== '1') q.push({ mine: +f[2], theirs: +f[3] }); } } catch (e) { if (root.YGO_DEBUG) console.warn('deck probe', e); return null; }
  if (ok || !q.length || !q.every(x => x.mine === 1 && !x.theirs)) return null;
  const m = /(\d+) or less (ATK|DEF)|(ATK|DEF) (?:of )?(\d+) or less/.exec(txt), stat = m && (m[2] || m[3]), types = new Set(g.p[p].deck.map(x => D(x) || {}).filter(x => stat && x[stat.toLowerCase()] === '?').map(x => x.r));
  const named = [...new Set(CARDLIST.map(x => x.r).filter(Boolean))].filter(r => new RegExp('\\b' + r + '(?:-Type)? monster').test(txt)), hit = [...types].some(r => !named.length || named.includes(r));
  return { q: says, ...(hit ? { unk: { stat, max: +(m[1] || m[4]) } } : {}) }; }
const RULE_TEXT = { lp: /pay(?:ing)? (\d+) (?:Life Points|LP)/i, discard: /discard (\d+|one|two|a) cards?/i };
const NUM = w => ({ one: 1, a: 1, two: 2, three: 3, four: 4 })[String(w).toLowerCase()] || +w || 1;
// Ancient Gear Castle with enough counters to be Tributed for this "Ancient Gear" monster, or null (each Geartown takes 1 Tribute off)
function castleFor(g, p, c) {
  const d = D(c) || {}; if (!/Ancient Gear/.test(d.n || '') || !(d.lv >= 5)) return null;
  const need = (d.lv >= 7 ? 2 : 1) - g.p.filter(P => P.fz && P.fz.pos !== 'set' && !P.fz.negated && E.name(P.fz) === 'Geartown').length;
  return need > 0 ? g.p[p].st.find(x => x && x.pos !== 'set' && !x.negated && E.name(x) === 'Ancient Gear Castle' && Object.values(x.ctr || {}).reduce((a, b) => a + b, 0) >= need) || null : null;
}
// the first sentence of a card's text that fits (no lookbehind: Safari before 16.4 can't read it)
// cards that need a copy of your face-up monster in your Deck: which of your monsters fit
const SAMENAME = { 'Machine Duplication': (d, atk) => d.r === 'Machine' && atk <= 500, 'The League of Uniform Nomenclature': d => d.k === 'normal' && d.lv <= 2, 'Generation Shift': () => true, 'Next to be Lost': () => true };
const sentenceOf = (t, fit) => { const x = String(t || '').split(/\.\s+|\n/).find(fit); return x ? x.trim().replace(/\.?$/, '.') : null; };
// where a core question looked, as one place the game has words for (null: several places at once)
const placeOf = q => { const m = q.mine, t = q.theirs, F = 0x0c;
  return m === 1 && !t ? 'deck' : m === 0x11 && !t ? 'deckgy' : m === 0x10 && !t ? 'gy' : !m && t === 0x10 ? 'oppgy' : m === 0x10 && t === 0x10 ? 'anygy' : !m && t === 2 ? 'opphand' : m === 2 && !t ? 'hand' : m === 0x20 && !t ? 'ban' : !m && t === 0x20 ? 'oppban' : m === 0x20 && t === 0x20 ? 'anyban'
    : m === 0x40 && !t ? 'extra' : m === 3 && !t ? 'handdeck' : m === 0x13 && !t ? 'handdeckgy' : m === 0x12 && !t ? 'handgy' : m & 2 && m & F && !t && !(m & ~0x0e) ? 'handfield' : m & 16 && m & F && !t && !(m & ~0x1c) ? 'fieldgy' : (m | t) && !((m | t) & ~F) ? (!t ? 'mine' : !m ? 'theirs' : 'field') : null; };
// the card's own line about something: the first pattern any sentence fits, from the text the player reads first; never the materials line
const SUMMON_RULE = /^(?:this (?:card|monster) )?(?:cannot|can't|must|can only)\b[^.]*\b(?:summoned|set)\b|ritual summon this card|only be placed on the field/i;
function quoteOf(d, res, rules) {
  const bodies = [PTXT(d), d.tx].map(t => { const parts = []; for (const x of String(t || '').replace(/^(\d[^.\n]*\+[^.\n]*?monsters?)\s+(?=(?:Once|When|If|You|During|This|Cannot|Must)\b)/, '$1\n').replace(/\s*[\u2460-\u2473\u24b6-\u24cf\u00a9\u25cf]\s*/g, '\n').replace(/([.!?]["\u201d)]*)\s+/g, '$1\n').split(/\n+/)) { const last = parts[parts.length - 1];
      if (last && ((last.match(/"/g) || []).length % 2 || (last.match(/\(/g) || []).length > (last.match(/\)/g) || []).length)) parts[parts.length - 1] += ' ' + x.trim(); else parts.push(x.replace(/^[^\w"\u201c(]+/, '').trim()); }   // "Red-Eyes B. Dragon" is one name
    return parts.filter(x => x.length > 3 && !/^\(|^[^.:;]*"[^"]*"[^.:;]* \+ |^\d[^.:;]*\+ |^\d Tuner|^\d[^.:;,]*\bmonsters?\.?$/i.test(x) && !/^[^.:;]*\+[^.:;]*$/.test(x)); });
  for (const re of res) for (const all of bodies) { const body = rules ? all : all.filter(x => !SUMMON_RULE.test(x)), i = body.findIndex(x => re.test(x)); if (i < 0) continue; let q = body[i];
    if (/[:;,]$/.test(q) && body[i + 1]) q += ' ' + body[i + 1].charAt(0).toLowerCase() + body[i + 1].slice(1);
    if (q.length > 260) { const cut = q.slice(0, 260), at = Math.max(cut.lastIndexOf(';'), cut.lastIndexOf(','), cut.lastIndexOf(':')); q = cut.slice(0, at > 80 ? at : 257) + '...'; }
    q = q.replace(/([^.])\.\.$/, '$1.').replace(/\s*[;:,]\.?$/, '.'); return /[.!?)"\u201d]$/.test(q) ? q : q + '.'; }
  return rules != null ? null : quoteOf(d, res, true);
}
/* the "You must control no cards" sentence right after the one that says when: Gorz's check quoted only "When you take damage" to a player with
   Set cards (a player's report, 2026-12-28). Every card written this way; "this effect" is the sentence before, so only the next one counts.
   Guard in tests/why.mjs */
const alsoMust = (d, q) => { const flat = x => x.replace(/\s+/g, ' ').trim().toLowerCase(), key = flat(q).replace(/(?:\.\.\.|[.!?])$/, '');
  for (const t of [PTXT(d), d.tx]) { const parts = String(t || '').replace(/([.!?]["\u201d)]*)\s+/g, '$1\n').split(/\n+/).map(x => x.trim()), i = parts.findIndex(x => flat(x).includes(key)), next = i >= 0 && parts[i + 1];
    if (next && /^You must (?:also )?(?:control|have)\b.*\bto activate\b/i.test(next) && !/\bcontrol this\b/i.test(next)) return next; }
  return null; };
const emptyField = (P, line) => { const m = line.match(/\bcontrol no (cards|monsters|Spell\/Trap Cards|Spells or Traps)\b/i); if (!m) return {};
  const what = m[1].toLowerCase(), mon = P.m.filter(Boolean).length, st = P.st.filter(Boolean).length + (P.fz ? 1 : 0);
  return { none: what === 'cards' ? 'card' : what === 'monsters' ? 'monster' : 'Spell/Trap Card', have: what === 'cards' ? mon + st : what === 'monsters' ? mon : st }; };
const scriptOf = d => { const own = ydata(+d.id), id = own && own.alias && !scriptReader('c' + d.id + '.lua') ? own.alias : d.id; return String(scriptReader('c' + id + '.lua') || ''); };
const EVENT_CODE = { EVENT_FLIP: 1001, EVENT_REMOVE: 1011, EVENT_TO_HAND: 1012, EVENT_TO_GRAVE: 1014, EVENT_LEAVE_FIELD: 1015, EVENT_DESTROYED: 1029, EVENT_SUMMON_SUCCESS: 1100, EVENT_FLIP_SUMMON_SUCCESS: 1101, EVENT_SPSUMMON_SUCCESS: 1102, EVENT_ATTACK_ANNOUNCE: 1130, EVENT_BE_BATTLE_TARGET: 1131, EVENT_BATTLED: 1138, EVENT_BATTLE_DESTROYING: 1139, EVENT_BATTLE_DESTROYED: 1140, EVENT_BATTLE_DAMAGE: 1143 };
const EVENT_WORDS = { 1001: /\bflip/i, 1014: /sent[^.]*(?:GY|Graveyard)|destroyed/i, 1015: /leaves|removed from the field/i, 1016: /leaves|removed|field/i, 1012: /(?:added|returned)[^.]*hand/i, 1027: /activat/i, 1029: /destroyed/i, 1100: /summoned/i, 1101: /flip summoned|summoned/i, 1102: /special summoned|summoned/i,
  1130: /attack/i, 1131: /\btargeted\b[^.]*attack|is attacked|attacks this/i, 1138: /battle/i, 1139: /destroys?|battle/i, 1140: /destroyed|battle/i, 1143: /damage/i };
/* a sentence that Special Summons this card with no Graveyard in it: T.G. Striker also has a Graveyard effect, so the rules check left its Special
   Summon out and said nothing was stopping it after Pot of Duality (a player's report R-2488, 2026-12-24). Guard in tests/why.mjs */
const handSp = E._handSp = txt => String(txt || '').split(/\.\s+/).some(x => /special summon this card/i.test(x) && !/\b(?:GY|Graveyard)\b/i.test(x));
const SEARCHES = /\badd (?:up to )?(?:\d+|a|an|one|two)\b[^.;]*\bfrom your Deck\b[^.;]*\bto your hand/i, BURNS = /\binflict (?!(?:piercing|battle))(?:(?!battle damage)[^.])*?damage to (?:your opponent|both players|each player)/i;
// Spells and Traps that are destroyed unless their controller pays, Tributes or discards each turn (the Goat rule on them is GOAT_LUA35)
const UPKEEP = new Set(['Imperial Order', 'Messenger of Peace', 'Mirror Wall', 'Fairy Box', "Spirit's Invitation", 'The Regulation of Tribe', 'Mask of Brutality', 'Spiritual Energy Settle Machine',
  'Seal of Wickedness', 'Firewall', 'Clear World', 'Summoning Curse', 'Red Screen']);
/* the face-up cards that make this card do nothing even when it is used, wherever it is now (its own field, hand, Graveyard): one that negates it (Royal
   Decree on a Trap) and one that makes its effect damage 0 (Des Wombat). The rules check leads with these; it said nothing was stopping the card, or gave
   a true reason that wasn't the one (players' reports, 2026-12-28). Every such card, asked of the core. Guard in tests/why.mjs. */
E.stops = function (g, p, c) {
  if (!c || !CORE_LOC[c.zone]) return []; const d = D(c) || {}, st = d.k === 'spell' || d.k === 'trap', burn = BURNS.test(TXT(c)), cp = coreOf(g, p); if (!st && !burn) return [];
  const P = g.p[c.ctrl], seq = c.zone === 'm' ? P.m.indexOf(c) : c.zone === 'st' ? P.st.indexOf(c) : c.zone === 'fz' ? 5 : P[c.zone].indexOf(c), out = [];
  try { for (const line of probe(g, `local tp=${cp} local c=Duel.GetFieldGroup(${coreOf(g, c.ctrl)},${CORE_LOC[c.zone]},0):Filter(function(x) return x:GetSequence()==${seq} end,nil):GetFirst() if not c then return end
local function say(k,h) if h and h:IsLocation(LOCATION_ONFIELD) and h:IsFaceup() then Debug.Message('B|'..k..'|'..h:GetControler()..'|'..h:GetLocation()..'|'..h:GetSequence()) end end
${st ? `for x in aux.Next(Duel.GetFieldGroup(tp,LOCATION_ONFIELD,LOCATION_ONFIELD)) do if x~=c and x:IsFaceup() and not x:IsDisabled() then
  for _,e in ipairs({x:GetCardEffect()}) do pcall(function() if e:GetCode()==EFFECT_DISABLE and e:IsHasType(EFFECT_TYPE_FIELD) and e:GetHandler()==x then
    local s,o=e:GetTargetRange() local r=x:IsControler(tp) and s or o local cd,tg=e:GetCondition(),e:GetTarget()
    if r and (r&LOCATION_SZONE)~=0 and (not cd or cd(e)) and tg and tg(e,c) then say('negated_by',x) end end end) end end end` : ''}
${burn ? `local te=Effect.CreateEffect(c)
for _,k in ipairs({EFFECT_NO_EFFECT_DAMAGE,EFFECT_CHANGE_DAMAGE}) do for _,e in ipairs({Duel.GetPlayerEffect(1-tp,k)}) do pcall(function() local v=k==EFFECT_CHANGE_DAMAGE and e:GetValue() or 0
  if type(v)=='function' then v=v(e,te,1000,REASON_EFFECT,tp,c) end if v==0 then say('no_effect_damage',e:GetHandler()) end end) end end` : ''}`)) {
    const m = /^B\|(\w+)\|(\d)\|(\d+)\|(\d+)$/.exec(line), h = m && findAt(g, { controller: +m[2], location: +m[3], sequence: +m[4] });
    if (h && !out.some(x => x.code === m[1] && x.by.u === h.u)) out.push({ code: m[1], by: { u: h.u, n: nameFor(h, p), p: h.ctrl, zone: h.zone }, n: m[1] === 'negated_by' && (c.zone === 'st' || c.zone === 'fz') && UPKEEP.has(E.name(c)) ? { upkeep: GOAT1() && g.yv >= 35 ? 'off' : 'due' } : {} }); } } catch (e) { if (root.YGO_DEBUG) console.warn('stops probe', e); }
  return out;
};
/* A search that came up empty only because another card is in the way. Two of them, asked of the core: a card that stops the cards that fit from being
   targeted (Aurkus, Lightsworn Druid on Lightsworn monsters in the Graveyard too: Monster Reincarnation was told there was nothing in its Graveyard,
   R-3245), and one that stops discards to activate an effect (Goblin of Greed: Destiny Draw was told nothing in the hand fits, R-3291). Players'
   reports, 2026-12-31 and 2027-01-01. The first is only said when the card could be activated without that protection. Guard in tests/why-hidden-cause.mjs */
function inTheWay(g, p, c, cost) {
  const P = g.p[c.ctrl], seq = c.zone === 'm' ? P.m.indexOf(c) : c.zone === 'st' ? P.st.indexOf(c) : c.zone === 'fz' ? 5 : P[c.zone].indexOf(c); let ok = false, hit = null, held = null;
  const at = f => findAt(g, { controller: +f[0], location: +f[1], sequence: +f[2] });
  try { for (const line of probe(g, `local tp=${coreOf(g, p)} local c=Duel.GetFieldGroup(${coreOf(g, c.ctrl)},${CORE_LOC[c.zone]},0):Filter(function(x) return x:GetSequence()==${seq} end,nil):GetFirst() if not c then return end
local function pos(x) return x:GetControler()..'|'..x:GetLocation()..'|'..x:GetSequence() end
local function shown(h) return h and h:IsLocation(LOCATION_ONFIELD) and h:IsFaceup() end
${cost ? `for _,e in ipairs({Duel.GetPlayerEffect(tp,EFFECT_CANNOT_DISCARD_HAND)}) do pcall(function() local h=e:GetHandler() if shown(h) then Debug.Message('D|'..pos(h)) end end) end` : ''}
Card.IsCanBeEffectTarget=function() return true end
Duel.IsExistingTarget=function(f,pl,s,o,n,ex,...) local r=Duel.IsExistingMatchingCard(f,pl,s,o,n,ex,...)
  if r then for x in aux.Next(Duel.GetMatchingGroup(f,pl,s,o,ex,...)) do for _,e in ipairs({x:IsHasEffect(EFFECT_CANNOT_BE_EFFECT_TARGET)}) do pcall(function() local h=e:GetHandler() if shown(h) then Debug.Message('H|'..pos(h)..'|'..pos(x)) end end) end end end
  return r end
for _,e in ipairs({c:GetCardEffect()}) do if e:IsHasType(EFFECT_TYPE_ACTIVATE+EFFECT_TYPE_IGNITION+EFFECT_TYPE_QUICK_O) then local s,r=pcall(e.IsActivatable,e,tp) if s and r then Debug.Message('OK') end end end`)) {
    const f = line.split('|'); if (f[0] === 'OK') ok = true; else if (f[0] === 'D') held = held || at(f.slice(1)); else if (f[0] === 'H' && !hit) { const by = at(f.slice(1)), x = at(f.slice(4)); if (by && x) hit = { by, x }; }
    else if (f[0] === 'H' && E.name(hit.x) === E.name(hit.by)) { const x = at(f.slice(4)); if (x && E.name(x) !== E.name(hit.by)) hit.x = x; }   // not "Aurkus stops Aurkus" when another card shows it better
   } } catch (e) { if (root.YGO_DEBUG) console.warn('in the way', e); return null; }
  const by = h => ({ u: h.u, n: nameFor(h, p), p: h.ctrl, zone: h.zone });
  if (held) return { code: 'discard_blocked', by: by(held), n: {} };
  return ok && hit ? { code: 'cant_target', by: by(hit.by), n: { target: nameFor(hit.x, p), targetU: hit.x.u } } : null;
}
/* a Special Summon that needs one card by its exact name on your side ("Ancient Gear", "Panther Shark"), not a family of names ("Blackwing" monster): that name, and the
   cards you control that only have it as part of theirs. A player had Ancient Gear Golem and was told only that Ancient Gear can't be Special Summoned (R-3015,
   2026-12-30, Perfect Circle). Guard in tests/why-exact-name.mjs */
function byName1(g, p, q) {
  const all = [...String(q || '').matchAll(/"([^"]+)"(\s+(?:monster|card|spell|trap|synchro|xyz|fusion|effect|tuner|token))?/gi)].filter(m => !m[2] && BYNAME.has(m[1])).map(m => m[1]), n = all[0]; if (all.length !== 1) return {};
  const like = [...new Set([...g.p[p].m, ...g.p[p].st, g.p[p].fz].filter(c => c && c.pos !== 'set' && E.name(c) !== n && E.name(c).includes(n)).map(c => E.name(c)))], down = [...g.p[p].m, ...g.p[p].st].some(c => c && c.pos === 'set' && E.name(c) === n);
  return { exact: n, ...(like.length ? { like } : {}), ...(down ? { down: true } : {}) }; }
/* whose Summon it is, for the windows after it: a monster the turn player Summons to the other side (Lava Golem, Ojama Trio) is theirs, not its new controller's.
   It counted as the other player's own, so the turn player's first chance used the event up, the other window read "Activate a card or effect?", and Chain Auto
   passed Torrential Tribute (a player's report R-3017, 2026-12-30, Goat, online). p: who controls it. Words and `minor` only. Guard tests/summon-to-you.mjs */
const sumBy = (g, p) => g.yv >= 2 && p !== g.tp && (g.solving && g.solving.L ? g.solving.L.p : g.chain.length ? p : g.tp) === g.tp ? g.tp : p;
/* an effect at the end of the Battle Phase that needs the card to have battled (the Gladiator Beast tag-out, Tiras, Keeper of Genesis): the battle has to reach
   damage calculation, so an attack stopped before that doesn't count (Edison rulings of Gladiator Beast Murmillo). The check named only its other effect (a
   player's report R-3062, 2026-12-30: Mirror Force, Dimensional Prison and an attack called off after Call of the Haunted). Guard tests/why-tag-out.mjs */
function tagWait(g, c) {
  if (c.zone !== 'm' || c.pos === 'set' || !/end of the Battle Phase, if this card (?:attacked or was attacked|battled)/i.test(TXT(c))) return null;
  if (g.bat && g.bat.t === g.turnNo && g.bat.u.includes(c.u)) return null;   // it battled this turn: the game asks, or something else stops it
  const A = g.atkd, on = A && g.turnNo - A.t <= 1 && !(g.bat && g.bat.t === A.t && g.bat.u.includes(c.u)) && !(g.aw && A.t === g.turnNo && g.phase === 'battle' && [g.aw.a, g.aw.t].some(x => x && x.u === c.u)) ? (A.u.includes(c.u) ? 'attacked' : (A.d || []).includes(c.u) ? 'was attacked' : null) : null;
  return on ? { on, t: A.t, now: A.t === g.turnNo } : {}; }
/* a Tuner that only works for some Synchro Monsters (Debris Dragon: a Dragon Synchro; Quickdraw Synchron, Vayu...). The check said "nothing was stopping" it, and
   the Synchro Monster's own answer only counted Levels (a player's report R-3074, 2026-12-30, Edison: Debris Dragon and Decoy Dragon for Brionac). Which Synchro
   Monsters it can't be used for comes from the core; the reason is the card's own sentence. Guard tests/why-synchro-limit.mjs */
const synRule = c => String((D(c) || {}).tx || '').replace(/\n/g, ' ').split(/\.\s+/).map(x => x.trim().replace(/\.?$/, '.')).filter(x => /Synchro Material/i.test(x) && /^\W*(?:(?:this (?:face-up )?card (?:on the field )?)?can(?:'t|not) be used as|if this card (?:is|was) used as|when using this card as|the other Synchro Material|while this card is face-up on the field, it cannot be)/i.test(x)).map(x => x[0].toUpperCase() + x.slice(1)).join(' ') || null;
// which of these Extra Deck monsters c can't be Synchro Material for, or null when the core can't say
function synCant(g, p, c, list) {
  const at = list.map(x => g.p[p].extra.indexOf(x)); if (at.some(i => i < 0)) return null; const m = c.zone === 'm', seq = (m ? g.p[p].m : g.p[p].hand).indexOf(c);
  let out; try { out = probe(g, `local tp=${coreOf(g, p)} local c=Duel.GetFieldGroup(tp,${m ? 'LOCATION_MZONE' : 'LOCATION_HAND'},0):Filter(function(x) return x:GetSequence()==${seq} end,nil):GetFirst() if not c then return end
for s in aux.Next(Duel.GetFieldGroup(tp,LOCATION_EXTRA,0)) do Debug.Message('S|'..s:GetOriginalCode()..'|'..(c:IsCanBeSynchroMaterial(s) and 1 or 0)) end`); } catch (x) { return null; }
  const no = new Set((out || []).map(x => String(x).match(/^S\|(\d+)\|0$/)).filter(Boolean).map(x => +x[1])); return list.filter(x => no.has(+E.data(x).id) || no.has(+x.code)); }
function synLimit(g, p, c) {
  if (c.pos === 'set') return null; const q = synRule(c); if (!q || !/can(?:'t|not) be used as/i.test(q)) return null;
  const all = g.p[p].extra.filter(x => (D(x) || {}).k === 'synchro'), no = all.length ? synCant(g, p, c, all) : null; if (!no || !no.length) return null;
  return { q, names: [...new Set(no.map(x => E.name(x)))], all: no.length === all.length }; }
/* why a Ritual Spell can't be used: a card that stops the Summon, no fitting Ritual Monster in the hand, or Tributes whose Levels don't add up. It quoted the
   card and said "nothing in your hand" beside the Ritual Monster (players' reports R-3070 and R-3071, 2026-12-30, Edison: Demise with Levels 4, 2 and 3; Paladin
   of White Dragon under Fossil Dyna Pachycephalo). The Tributes and their Levels come from the core. Null when none of the three is the reason, so the old
   answer stays. Guard tests/why-ritual.mjs */
function ritualWhy(g, p, c) {
  const tx = String((D(c) || {}).tx || ''), m = /Ritual Summon (any )?([^.]*)\./.exec(tx); if (!m) return null; const P = g.p[p];
  const names = m[1] ? [] : [...m[2].matchAll(/"([^"]+)"/g)].map(x => x[1]), fam = m[1] && (/"([^"]+)"/.exec(m[2]) || [])[1], attr = m[1] && (/\b(DARK|LIGHT|EARTH|WATER|FIRE|WIND)\b/.exec(m[2]) || [])[1];
  if (!m[1] && !names.length) return null;
  const hand = P.hand.filter(x => x.u !== c.u && (D(x) || {}).k === 'ritual' && (m[1] ? (!fam || E.name(x).includes(fam)) && (!attr || D(x).a === attr) : names.includes(E.name(x))));
  if (!hand.length) return { n: { rule: 'missing', ...(m[1] ? { any: fam ? `"${fam}" Ritual Monster` : attr ? `${attr} Ritual Monster` : 'Ritual Monster' } : { names }) } };
  const deck = /Normal Monsters? from your Deck/i.test(tx), plain = !/anywhere on the field/i.test(tx) && /total Level/i.test(tx) || /Level is 1 or more/i.test(tx), least = /Level is 1 or more/i.test(tx) ? 1 : +(/(\d+) or more/.exec(tx) || [])[1] || 0, fixed = +(/equal exactly (\d+)/i.exec(tx) || [])[1] || 0;
  let out; try { out = probe(g, `local tp=${coreOf(g, p)} local es={Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON)}
local mg=${deck ? 'Duel.GetFieldGroup(tp,LOCATION_DECK,0):Filter(function(x) return x:IsType(TYPE_NORMAL) and x:IsAbleToGrave() end,nil)' : 'Duel.GetRitualMaterial(tp)'}
for _,q in ipairs({${hand.map(x => P.hand.indexOf(x)).join(',')}}) do local r=Duel.GetFieldGroup(tp,LOCATION_HAND,0):Filter(function(x) return x:GetSequence()==q end,nil):GetFirst()
if r then local hit=false
for _,e in ipairs(es) do if not hit and e~=nil and type(e)~='boolean' and type(e)~='number' then local f=e:GetTarget() hit=true
  if f then local s,k=pcall(f,e,r,tp,SUMMON_TYPE_RITUAL,POS_FACEUP,tp,nil) hit=(not s) or k end
  if hit then local h=e:GetHandler() local o=e:GetOwner() Debug.Message('L|'..q..'|'..(h and h:GetControler()..'|'..h:GetLocation()..'|'..h:GetSequence() or '||')..'|'..(o and o:GetOriginalCode() or 0)) end end end
Debug.Message('R|'..q..'|'..r:GetLevel()..'|'..(r.mat_filter and 1 or 0))
for x in aux.Next(mg) do if x~=r and x:IsCanBeRitualMaterial(r) and (not r.mat_filter or r.mat_filter(x,tp)) then Debug.Message('M|'..q..'|'..x:GetControler()..'|'..x:GetLocation()..'|'..x:GetSequence()..'|'..x:GetRitualLevel(r)) end end end end`); } catch (x) { return null; }
  const L = (out || []).map(x => String(x).split('|')), all = hand.map(x => { const q = String(P.hand.indexOf(x)), r = L.find(f => f[0] === 'R' && f[1] === q), k = L.find(f => f[0] === 'L' && f[1] === q);
    if (!r) return null; if (k) { const h = k[2] !== '' && findAt(g, { controller: +k[2], location: +k[3], sequence: +k[4] }), o = (BYID.get(String(k[5])) || {}).n; return { lock: { x, by: h ? { u: h.u, n: nameFor(h, p), p: h.ctrl, zone: h.zone } : o ? { n: o } : null, src: h && o && o !== E.name(h) ? o : null } }; }
    const mats = L.filter(f => f[0] === 'M' && f[1] === q).map(f => ({ c: findAt(g, { controller: +f[2], location: +f[3], sequence: +f[4] }), lv: [...new Set([+f[5] & 0xffff, +f[5] >>> 16].filter(Boolean))] })).filter(x => x.c);
    const need = least || fixed || +r[2], exact = !least; let sums = new Set([0]); for (const z of mats) sums = new Set([...sums, ...[...sums].flatMap(s => z.lv.map(v => s + v))].filter(s => s <= 60));
    return { x, need, exact, mats, able: exact ? sums.has(need) : Math.max(...sums) >= need, total: Math.max(...sums) }; });
  if (all.some(x => !x)) return null;
  if (all.every(x => x.lock)) { const k = all[0].lock; return k.by ? { by: k.by, n: { rule: 'lock', who: E.name(k.x), ...(k.src ? { src: k.src } : {}) } } : null; }
  const free = all.filter(x => !x.lock); if (!plain && !deck || free.some(x => x.able)) return null;
  const x = free[0], n = { who: E.name(x.x), need: x.need, exact: x.exact, ...(free.length > 1 ? { more: free.slice(1).filter(y => y.need !== x.need || E.name(y.x) !== n0(x)).map(y => ({ who: E.name(y.x), need: y.need })) } : {}) };
  if (!x.mats.length) return { n: { rule: 'none', deck, ...n } };
  if (deck) return { n: { rule: 'levels', deck, ...n } };
  const at = z => z.zone === 'gy' ? 'gy' : null; return { n: { rule: 'levels', ...n, total: x.total, mats: x.mats.slice(0, 8).map(z => ({ n: E.name(z.c), lv: Math.min(...z.lv), ...(at(z.c) ? { gy: true } : {}) })), cut: x.mats.length > 8 } }; }
const n0 = x => E.name(x.x);
/* a face-up card that works on a family of names ("Elemental HERO" monsters) passes over a monster whose name an effect changed: Skyscraper gave no ATK to
   Elemental HERO Prisma, named Evil HERO Malicious Edge that turn, and the check said nothing was stopping it (a player's report R-3016, 2026-12-30). It says so
   while the name is changed, and for that monster's attack this turn or in the two turns before. Guard in tests/why-renamed.mjs */
function renamedFor(g, p, c) {
  if (!['st', 'fz'].includes(c.zone) || c.pos === 'set') return null;
  const fam = [...String((D(c) || {}).tx || '').matchAll(/"([^"]+)" monster/g)].map(m => m[1]), out = x => fam.find(f => x.n.includes(f) && !x.as.includes(f)), now = g.p[p].m.filter(x => x && x.pos !== 'set' && x.nameAs).map(x => ({ n: E.name(x), as: x.nameAs })).find(out);
  const a = g.asAtk, x = now || (a && a.p === p && g.turnNo - a.t <= 2 && out(a) ? a : null); if (!x) return null; const f = out(x);
  return { n: x.n, as: x.as, fam: f, s: now ? `${x.n}'s name is ${x.as} right now, so ${E.name(c)} doesn't count it as "${f}".` : `When ${x.n} attacked${a.t === g.turnNo ? '' : ` on turn ${a.t}`}, its name was ${x.as}, so ${E.name(c)} didn't count it as "${f}".` }; }
/* what the other cards on the field ask p to pay to attack, when p can't: Gravekeeper's Servant (a card from the Deck) and Toll (Life Points). The core is asked, and
   so is which card sends that payment elsewhere. Only Macro Cosmos and Dimensional Fissure were known by name, so Banisher of the Radiance got "its own text stops
   it" on Blue-Eyes White Dragon (a player's report R-2979, 2026-12-30). Guard in tests/why-attack-cost.mjs */
/* Why an attack with the bigger number did no damage (a player's report R-3003, 2026-12-30, Goat: Waboku, chained to Stamping Destruction, protected
   Ninja Grandmaster Sasuke, and the check only said "a card effect stopped it"). The core still holds effects that last the turn (Waboku) or stay on the
   field (Spirit Barrier); one used up in that battle (Kuriboh) is found among this turn's plays. safe: the same card kept the monster from being
   destroyed. h: c.hit, c: the attacker. Guard in tests/why-no-damage.mjs. */
function damageStop(g, c, h) {
  if (h.d0 || h.d1 || !h.on || h.atk === h.val || h.def && h.atk > h.val && !h.pierce) return null;
  const loser = h.atk > h.val ? 1 - c.ctrl : c.ctrl, t = findU(g, h.tu), on = t && t.zone === 'm' ? t : null; let id = 0, safe = false;
  const card = x => { const i = g.p[x.ctrl].m.indexOf(x); return i < 0 ? 'nil' : `Duel.GetFieldCard(${coreOf(g, x.ctrl)},LOCATION_MZONE,${i})`; };
  /* a piercing monster whose effects are negated does no piercing damage, and gets no ATK from its text either: Blackwing Armed Wing Special Summoned by
     Blackwing - Vayu the Emblem of Honor (a player's report R-3013, 2026-12-30) */
  if (c.negated && h.def && h.atk > h.val) { let by = 0; try { for (const line of probe(g, `local a=${card(c)} for _,e in ipairs({a:IsHasEffect(EFFECT_DISABLE)}) do Debug.Message('N|'..e:GetOwner():GetOriginalCode()) end`)) by = by || +(/^N\|(\d+)$/.exec(line) || [])[1] || 0; } catch (e) { if (root.YGO_DEBUG) console.warn('negated probe', e); }
    const d = by ? D({ id: by }) : null; return { neg: true, n: d && d.n !== E.name(c) ? d.n : c.negBy || null }; }
  try { for (const line of probe(g, `local a,t=${card(c)},${on ? card(on) : 'nil'}
local function say(k,...) for _,e in ipairs({...}) do pcall(function() Debug.Message(k..'|'..e:GetHandler():GetOriginalCode()) end) end end
for _,k in ipairs({EFFECT_AVOID_BATTLE_DAMAGE,EFFECT_CHANGE_BATTLE_DAMAGE}) do say('D',Duel.GetPlayerEffect(${coreOf(g, loser)},k)) end
for _,x in ipairs({a or false,t or false}) do if x then for _,k in ipairs({EFFECT_AVOID_BATTLE_DAMAGE,EFFECT_NO_BATTLE_DAMAGE}) do say('D',x:IsHasEffect(k)) end end end
if t then say('S',t:IsHasEffect(EFFECT_INDESTRUCTABLE_BATTLE)) end`)) {
    const m = /^([DS])\|(\d+)$/.exec(line); if (!m) continue; if (m[1] === 'D') id = id || +m[2]; else if (+m[2] === id) safe = true; } } catch (e) { if (root.YGO_DEBUG) console.warn('damage probe', e); }
  const fits = d => /battle damage/i.test(sentenceOf(d && d.tx, x => /battle damage/i.test(x) && /\bno\b|\b0\b|not take|n't take|zero/i.test(x)) || '');
  let d = id ? D({ id }) : null;
  // nothing in the core now: a card used this turn, else one in the battle or face-up (Spirit Barrier ends with its last monster)
  if (!d) d = [...(g.plays || []).slice().reverse().filter(r => r.turn === g.turnNo && !r.neg).map(r => findU(g, r.c.u)), c, t, ...[loser, 1 - loser].flatMap(q => [...g.p[q].st, g.p[q].fz].filter(x => x && x.pos !== 'set' && !x.negated))].filter(Boolean).map(D).find(fits);
  return d ? { n: d.n, safe: safe && h.atk > h.val } : null; }
function attackCosts(g, p) {
  const out = [], cp = coreOf(g, p); try { for (const line of probe(g, `local tp=${cp} local seen={}
local function at(h) return h:GetControler()..','..h:GetLocation()..','..h:GetSequence() end
for _,e in ipairs({Duel.GetPlayerEffect(tp,EFFECT_ATTACK_COST)}) do pcall(function() local h=e:GetHandler() local co=e:GetCost()
  if h:IsLocation(LOCATION_ONFIELD) and h:IsFaceup() and not seen[h:GetCode()] and co and not co(e,h,tp) then seen[h:GetCode()]=true local by='-'
    local d=Duel.GetFieldGroup(tp,LOCATION_DECK,0) for x in aux.Next(d) do local r=x:IsHasEffect(EFFECT_TO_GRAVE_REDIRECT) if r and r:GetHandler():IsLocation(LOCATION_ONFIELD) then by=at(r:GetHandler()) break end end
    Debug.Message('A|'..at(h)..'|'..by..'|'..#d) end end) end`)) {
    const m = /^A\|([\d,]+)\|([\d,]+|-)\|(\d+)$/.exec(line), find = t => { const [controller, location, sequence] = t.split(',').map(Number); return findAt(g, { controller, location, sequence }); };
    const h = m && find(m[1]); if (h) out.push({ h, by: m[2] !== '-' ? find(m[2]) : null, deck: +m[3] }); } } catch (e) { if (root.YGO_DEBUG) console.warn('attack cost probe', e); }
  return out; }
E.why = function (g, p, u, opts = {}) {
  let c = null; for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'extra']) for (const x of P[z]) if (x && x.u === u) c = x;
  for (const P of g.p) if (P.fz && P.fz.u === u) c = P.fz;
  // Rules Check can be opened from either the attacking monster or the opponent's Servant.
  const active = (x, name) => x && x.pos !== 'set' && !x.negated && D(x)?.n === name;
  const servant = g.p[1-p].st.find(x => active(x, "Gravekeeper's Servant"));
  const source = x => ({ u: x.u, n: nameFor(x, p), p: x.ctrl, zone: x.zone });
  const costWhy = ({ h, by, deck }) => D(h).n === "Gravekeeper's Servant" ? by ? { code: 'servant_cost', by: source(by) } : { code: 'servant_deck', by: source(h), n: { deck, need: g.p[1-p].st.filter(x => active(x, "Gravekeeper's Servant")).length } }
    : { code: 'attack_cost', by: source(h), n: { q: quoteOf(D(h), [/attack/i]) } };
  if (servant && c === servant) { const x = attackCosts(g, p).find(x => D(x.h).n === D(servant).n);
    if (x) return { u, n: D(c).n, zone: c.zone, attackCost: true, acts: [{ act: 'atk', ok: false, why: [costWhy(x)] }] }; }
  if (!c || c.ctrl !== p) return null;
  const d = D(c) || {}, k = d.k === 'spell' || d.k === 'trap' ? d.k : 'monster', txt = TXT(c), pr = g.prompt;
  /* your own card, already activated and waiting on a choice of yours (a discard, a target): say so. The check read the board as if the card were
     still unused and called the reason unclear (a player's report R-2211, 2026-12-21: Judgment of Anubis waiting for its discard) */
  if (pr && pr.p === p && pr.type === 'pick' && pr.text && g.chain.some(L => L.p === p && L.c && L.c.u === u)) return { u, n: E.name(c), zone: c.zone, acts: [{ act: 'act', ok: false, why: [{ code: 'already_active', n: { ask: pr.text } }] }] };
  // Royal Oppression face-up: when its effect can be used, and why not against the card it was flipped against (R-2539, 2026-12-25)
  if (d.n === 'Royal Oppression' && c.zone === 'st' && c.pos !== 'set' && !c.negated && !(pr && pr.p === p && pr.opts.some(o => o.u === u))) return { u, n: d.n, zone: c.zone,
    acts: [{ act: 'act', ok: false, why: [{ code: 'oppression', n: { now: g.chain.some(L => L.c && L.c.u === u && L.p === p), flip: !GOATLIKE() } }] }] };
  // Geartown, Morphtronic Map: replaced by a new Field Spell you activated (R-2867, 2026-12-28)
  if (c.zone === 'gy' && c.missedBy) { const q = sentenceOf(txt, x => /^\W*when this card is destroyed\b.*\byou can\b/i.test(x)); if (q) return { u, n: d.n, zone: c.zone, acts: [{ act: 'act', ok: false, why: [{ code: 'missed_timing', n: { new: c.missedBy, q } }] }] }; }
  // Volcanic Scattershot in the Graveyard: three reports (R-1673, R-2513, R-2539) asked for the 500 damage after Blaze Accelerator
  if (d.n === 'Volcanic Scattershot' && c.zone === 'gy') return { u, n: d.n, zone: c.zone, acts: [{ act: 'act', ok: false, why: [{ code: 'scattershot' }] }] };
  let kinds = c.zone === 'hand' ? WHY_KINDS.hand[k] : (WHY_KINDS[c.zone] || []);
  if (c.zone === 'hand' && k === 'monster') kinds = kinds.filter(a => a !== 'sp' || /cannot be normal summoned|can only be special summoned|must (?:first )?be special summoned/i.test(txt) || /special summon(?:ed)? (?:this card|it)/i.test(txt) && !/(?:if|while) this card is in (?:the |your )?(?:GY|Graveyard)/i.test(txt) || handSp(txt));   // Goat's 2005 texts say "can only be Special Summoned by ..." (Chaos Emperor Dragon; a player's report R-1376, 2026-12-08); a Special Summon only from the GY (Twin-Headed Behemoth) is not a hand action (a player's report R-1395, 2026-12-08); a hand-only summon with a GY effect too (Dark Necrofear) keeps it (a player's report R-1503, 2026-12-10)
  /* a monster that discards itself from the hand as its cost (King of the Swamp, Thunder Dragon): the rules check answered only about its
     Normal Summon, so a player whose discard Dimensional Fissure stopped was told the Normal Summon was used (R-2326, 2026-12-23) */
  if (c.zone === 'hand' && k === 'monster' && /(?:^|[.\n]\s*)\W*(?:you can discard this card\b|discard this card (?:from your hand )?to the (?:GY|Graveyard)\b)/i.test(txt)) kinds = ['act', ...kinds.filter(a => a !== 'act')];
  /* a Union in the hand: its "Special Summon it" is the unequip from the Spell & Trap Zone, and it equips only from the field. The rules check
     called that "its own summon condition" (a player's report R-1894, 2026-12-16: Spirit of the Six Samurai); say what it needs instead */
  const unionHand = c.zone === 'hand' && k === 'monster' && /\bunequip\b/i.test(txt);
  if (unionHand) kinds = kinds.filter(a => a !== 'sp');
  if (c.zone === 'm') kinds = kinds.filter(a => a !== 'act' || /\byou can\b|once per turn/i.test(txt) && (/^\W*once per turn[^.]*\byou can\b/i.test(txt) || !/^(?:[^.]*\.)?\s*when this card is (?:normal |flip |special )?summoned/i.test(txt)));   // Des Lacooda: its own once per turn effect comes first, so its Flip Summon line doesn't hide it (R-3080)
  if (c.zone === 'gy') kinds = kinds.filter(a => (a === 'sp' && k === 'monster' && /special summon this card from (?:your |the )?(?:graveyard|GY)|from your (?:graveyard|GY).*special summon this card/i.test(txt)) || (a === 'act' && /(?:banish|remove) this card from (?:your |the )?(?:graveyard|GY)/i.test(txt)));
  if (c.zone === 'gy' && ['Plaguespreader Zombie','Jinzo - Returner'].includes(d.n)) kinds = ['act'];
  if ((c.zone === 'st' || c.zone === 'fz') && c.pos !== 'set' && !/\byou can\b|once per turn/i.test(txt)) kinds = [];
  if (c.zone === 'm') { if (c.pos === 'set') kinds = ['flip', ...kinds.filter(a => a !== 'pos' && a !== 'act')]; if (d.k === 'synchro' || /fusion|ritual/.test(d.k)) { /* same as other monsters */ } }
  const offered = new Set(pr && pr.p === p ? pr.opts.filter(o => o.u === u).map(o => o.kind === 'syn' ? 'syn' : o.kind) : []);
  const selfSp = c.zone === 'hand' && k === 'monster' && /special summon this card/i.test(txt);   // its own effect summons it (Edison Quickdraw Synchron is an Ignition effect: offered as 'act')
  const has = a => offered.has(a) || (a === 'pos' && offered.has('pos')) || (a === 'flip' && offered.has('flip')) || (a === 'sp' && selfSp && offered.has('act'));
  const res = { u, n: E.name(c), zone: c.zone, acts: [] }, need = kinds.filter(a => !has(a));
  for (const a of kinds) if (has(a)) res.acts.push({ act: a, ok: true });
  if (d.n === 'Elemental HERO Bubbleman' && c.zone === 'm' && c.pos !== 'set' && !has('act')) {
    res.acts.push({ act: 'act', ok: false, why: [{ code: 'bubbleman_draw' }] });
  }
  if (unionHand) res.acts.push({ act: 'equip', ok: false, why: [{ code: 'union_field' }] });
  { const was = renamedFor(g, p, c); if (was) res.renamed = was; }
  if (k === 'monster' && ['hand', 'm'].includes(c.zone)) { const l = synLimit(g, p, c); if (l) res.synLimit = l; }
  if (has('act') && k !== 'monster') { const left = stuckIn(g, p, c); if (left) res.left = left; }   // it can be used, but not for every monster
  if (!need.length) return res;
  // what the core says: locks by card (with whose card), the card's own state, and what effects could target
  const W = [], T = [], noSp = [], Q = [], Z = [], X = [], F = []; let proc = null; let st = { summonTurn: 0, formChanged: 0, attacked: 0, opt: 0 };
  try { for (const line of probe(g, whyLua(g, p, c))) { const f = line.split('|');
    if (f[0] === 'W') { const h = f[2] !== '' ? findAt(g, { controller: +f[2], location: +f[3], sequence: +f[4] }) : null; const by = h ? { u: h.u, n: nameFor(h, p), p: h.ctrl, zone: h.zone } : null;
      if (/^T\d/.test(f[1])) { const [tc, tl, ts] = f[1].slice(1).split('.').map(Number); const x = findAt(g, { controller: tc, location: tl, sequence: ts }); if (x) T.push({ x, ok: false, by }); }
      else W.push({ code: f[1], by, from: f[5] && (BYID.get(String(f[5])) || {}).n || null }); }
    else if (f[0] === 'N') st.openST = +f[1];
    else if (f[0] === 'R') { const x = findAt(g, { controller: coreOf(g, p), location: LOC.GRAVE, sequence: +f[1] }); if (x) noSp.push(x); }
    else if (f[0] === 'Q') Q.push({ e: f[1], mine: +f[2], theirs: +f[3], need: +f[4], have: +f[5], ok: f[6] === '1' }), f[6] === '1' || X.push({ e: f[1], q: Q[Q.length - 1] });
    else if (f[0] === 'X') X.push(f[2] === 'none' ? { e: f[1], q: { mine: +f[3], theirs: +f[4], need: 1, have: 0 } } : { e: f[1], what: f[2], n: +f[3] });
    /* a part of the card that passed can't be the reason: Spellbook Library of the Crescent asks for no Spellbooks in the Graveyard, had none, and the
       check said "nothing in your Graveyard" (R-2971, 2026-12-29). Its empty searches are dropped once it passes. */
    else if (f[0] === 'K') { for (const L of [Q, X]) for (let i = L.length; i--;) if (L[i].e === f[1] && !L[i].ok) L.splice(i, 1); }
    else if (f[0] === 'F') F.push({ e: f[1], type: +f[2], code: +f[3], range: +f[4] });
    else if (f[0] === 'P') proc = proc && proc.ok ? proc : { e: f[1], ok: f[2] === '1' };
    else if (f[0] === 'Z') Z.push({ e: f[1], code: +f[2], no: f[3], type: +f[4] });
    else if (f[0] === 'G') st.tributes = +f[1];
    else if (f[0] === 'A' && f[1] === 'normal') st.normal = true;
    else if (f[0] === 'A' && f[1] === 'summoned') st.summoned = true;
    else if (f[0] === 'A' && f[1] === 'gemini') st.gemini = true;
    else if (f[0] === 'S') st = { ...st, summonTurn: +f[1], formChanged: +f[2], attacked: +f[3], opt: +f[4] };
    else if (f[0] === 'T') { const x = findAt(g, { controller: +f[1], location: +f[2], sequence: +f[3] }); if (x) T.push({ x, ok: f[4] === '1' }); } } } catch (e) { if (root.YGO_DEBUG) console.warn('why probe', e); }
  const lock = (code, fn) => { const l = W.filter(w => w.code === code && (!fn || fn(w))); const seen = new Set(); return l.filter(w => { const key = w.by ? w.by.u : '-'; if (seen.has(key)) return false; seen.add(key); return true; }); };
  const P = g.p[p], mine = P.m.filter(Boolean), freeM = P.m.filter(x => !x).length, openST = P.st.filter(x => !x).length, freeST = Math.min(openST, st.openST ?? openST), heldST = openST - freeST;   // a Trap that became a monster still holds its Spell & Trap Zone (Metal Reflect Slime)
  const main = g.phase === 'main1' || g.phase === 'main2', myTurn = g.tp === p, lv = E.lv(c), chainUp = g.chain.length > 0;
  const gyMon = P.gy.map(x => D(x) || {}).filter(x => x.k && x.k !== 'spell' && x.k !== 'trap');
  /* Every card, not a list of names (Zack, 2026-12-24: "make sure we dont tell someone the reason is unclear, we should always know the reasons"):
     the core says which of the card's effects are used here, which step said no (its condition, its cost, what it works on) and the last thing
     that step looked for; the words come from that and the card's own line about it. Guard: tests/why-all.mjs asks about every card. */
  if (F.length || k === 'monster') for (const part of scriptOf(d).split('Effect.CreateEffect').slice(1)) { const ty = (part.match(/SetType\(([^)]*)\)/) || [])[1] || '', ev = (part.match(/SetCode\((EVENT_\w+)/) || [])[1];
    if (/SINGLE/.test(ty) && /TRIGGER|FLIP/.test(ty)) F.push({ e: '', type: 1 | (/FLIP/.test(ty) ? 32 : 0) | (/TRIGGER_O/.test(ty) ? 128 : /TRIGGER_F/.test(ty) ? 512 : 0), code: EVENT_CODE[ev] || (/FLIP/.test(ty) ? 1001 : 0), range: 0 }); }
  const LB = { hand: 2, m: 4, st: 8, fz: 0x108, gy: 16 }[c.zone] || 0, EV = 128 | 512 | 1024 | 32, inPlay = ['m', 'st', 'fz'].includes(c.zone) && c.pos !== 'set';
  const here = F.filter(f => f.type & 16 ? !inPlay && c.zone !== 'gy' : f.range < 0 || f.range & LB || (f.type & 1 && f.type & EV));
  // an effect used from somewhere else (Neo Space Pathfinder discards itself from the hand) isn't one this card has here
  for (let i = Z.length; i--;) { const f = F.find(x => x.e === Z[i].e); if (f && f.range > 0 && !(f.type & 16) && !(f.range & LB)) Z.splice(i, 1); }
  const say = (...res) => quoteOf(d, res), rule = (...res) => quoteOf(d, res, true);
  const WAYS = { cost: [/^(?!.*\bif this card\b|you can normal summon)[^:]*\b(?:tribut|discard|pay(?:ing)?\b|send(?:ing)?\b|remov|banish|reveal|return|detach|shuffl)[^:]*[:;]/i, /\b(?:cost|tribut\w*|discard\w*|pay(?:ing)?|send(?:ing)?|remov\w*|banish\w*|reveal\w*|return\w*|detach\w*)\b/i],
    cond: [/^\W*you must (?:control|have)\b/i, /^(?!.*\bonly (?:be used|use this effect) once\b|.*\b(?:cannot|can't) activate this card if multiple\b).*\b(?:only|activate)\b[^.:;]*\b(?:when|if|while|during)\b/i, /^(?!.*\b(?:would be|this way|during this turn|until)\b)\W*(?:if|while|during|when)\b[^.]*(?::|\byou can\b)/i, /\byou can\b[^.]*\b(?:while|if|during|with|when)\b/i, /\b(?:can only|only if|activate only|must (?:have|control)|have \d+ or more)\b/i, /./],
    tg: [/\b(?:target|select|choose)\b/i, /\b(?:only activate|activate only|only be activated)\b(?!.*\bper (?:turn|duel)\b)/i, /\b(?:special summon|add|destroy|equip|banish|remove|change|return|send|draw|take|place|flip|discard|look|reveal|inflict|gain|increase|decrease|switch|negate|move|roll|toss)\w*\b/i, /./] };
  // what a failed step was looking for, in numbers the player can check
  const sought = (e, q) => { const x = X.filter(y => y.e === e).pop(); if (!x) return null;
    if (x.q) { const at = placeOf(x.q); return at && (at !== 'opphand' || !g.p[1 - p].hand.length) && { code: 'none_there', n: { at, need: x.q.need, have: x.q.have, q, ...(d.sub === 'Equip' ? { equip: true } : {}) } }; }
    if (x.what === 'tribute') return { code: 'need_tribute', n: { need: x.n, q } };
    if (x.what === 'lp') return { code: 'cost_cant_pay', n: { what: 'lp', need: x.n, have: P.lp } };
    if (x.what === 'counter') return { code: 'need_counters', n: { need: x.n, q } };
    if (x.what === 'material') return { code: 'need_material', n: { need: x.n, q } };
    if (x.what === 'draw' && (P.deck || []).length < x.n) return { code: 'deck_short', n: { need: x.n, have: (P.deck || []).length } };
    if (x.what === 'mill' && (P.deck || []).length < x.n) return { code: 'mill_short', n: { need: x.n, have: (P.deck || []).length } };
    if ((x.what === 'oppdraw' || x.what === 'oppmill') && (g.p[1 - p].deck || []).length < x.n) return { code: 'opp_deck_short', n: { need: x.n, have: (g.p[1 - p].deck || []).length } };
    if (x.what === 'zone' && !freeM) return { code: 'zones_full', n: { zone: 'monster' } };
    if (x.what === 'oppzone' && !g.p[1 - p].m.some(y => !y)) return { code: 'zones_full', n: { zone: 'opp' } };
    return null; };
  const notPassive = re => ({ test: x => re.test(x) && !/^\W*(?:this card|it) (?:cannot|can't|is not) be? ?(?:destroyed|targeted)|is not destroyed\b|^\W*each time\b/i.test(x) });   // what a card can't suffer is never what an effect needs
  const failed = () => Z.filter(z => z.no !== 'ok'), firstNo = no => no.find(y => y.no === 'tg') || no.find(y => y.no === 'cost') || no.find(y => y.no === 'cond') || no[0];
  // reasons that say more than the card's own line can
  const special = () => { const no = failed(), z = firstNo(no); if (!z) return null; const stage = WAYS[z.no] ? z.no : 'cond';
    // Tokens or monsters it Special Summons in a fixed number, with too few Monster Zones open on that side
    { const tk = no.some(y => y.no === 'tg') && txt.match(/Special Summon (\d|two|three|four) "[^"]*Tokens?"[^.;]*?(opponent's (?:side of the )?field)?(?=[.;]|$)/i), need = tk && NUM(tk[1]), open = tk && (tk[2] ? g.p[1 - p].m.filter(x => !x).length : freeM); if (tk && open < need) return { code: 'zones_need', n: { need, have: open, ...(tk[2] ? { opp: true } : {}) } }; }
    // an effect about this turn's attacks, when there is no Battle Phase left to use it in
    if (no.some(y => y.no === 'cond') && c.zone === 'm' && /IsAbleToEnterBP|bpcon/.test(scriptOf(d)) && (g.phase === 'main2' || g.turnNo === 1)) return { code: 'no_battle_left', n: { first: g.phase !== 'main2' } };
      /* (not a change that only happens by itself when it's Summoned: Summoner Monk works in Defense Position; a player's report R-2916, 2026-12-29) */
      if (c.zone === 'm' && c.pos === 'def' && /change this card[^.]*to[^.]*defense position/i.test(txt.replace(/\b(?:if|when) this card is [^.:,]*Summoned[^.]*\./gi, ''))) return { code: 'need_atk_pos', n: { q: say(/change this card[^.]*to[^.]*defense position/i) } };
      // a cost that discards a Spell, a Trap or a monster, with too few in the hand (Summoner Monk, R-2916)
      { const dk = no.some(y => y.no === 'cost') && txt.match(/\byou can (?:[^.;:]*\band )?discard (\d+|one|two|an?) (Spell\/Trap|Spell|Trap|monster)s?(?: Cards?)?(?=\s*[;:]| from your hand\b| to (?:the|activate)\b)/i), kd = dk && dk[2].toLowerCase(), need = dk && NUM(dk[1]);
        if (dk) { const have = P.hand.filter(x => { if (x === c) return false; const y = (D(x) || {}).k; return kd === 'spell' ? y === 'spell' : kd === 'trap' ? y === 'trap' : kd === 'monster' ? y !== 'spell' && y !== 'trap' : y === 'spell' || y === 'trap'; }).length;
          if (have < need) return { code: 'cost_cant_pay', n: { what: 'hand_kind', kind: kd === 'monster' ? kd : dk[2], need, have } }; } }
      { const mult = stage === 'cost' && txt.match(/pay(?:ing)? any multiple of (\d+) (?:LP|Life Points)/i); if (mult && P.lp <= +mult[1]) return { code: 'cost_cant_pay', n: { what: 'lp', need: +mult[1], have: P.lp } }; }
      if (stage === 'cost' && g.phase === 'main2' && /(?:cannot|can't) conduct your Battle Phase (?:the|this) turn/i.test(txt)) return { code: 'battle_done', n: { q: say(/(?:cannot|can't) conduct your Battle Phase/i) } };
      // you already used another card this turn, and this one can't share a turn with it (Linear Accelerator Cannon; found with R-2467, 2026-12-24)
      /* also "You cannot activate any Spell Cards the turn you activate this card, except ...": Mystical Space Typhoon, then Spellbook Library of the
         Crescent (R-2971, 2026-12-29). The card you used is named, from this turn's log. Guard in tests/why-same-turn.mjs */
      { const OTHER = /(?:cannot|can't) activate (?:(?:any )?other|any Spell|cards or effects)/i, s = stage === 'cost' && OTHER.test(txt) && scriptOf(d) || '', counts = /ACTIVITY_CHAIN\)\s*==\s*0/.test(s);
        if (counts || /GetFlagEffect\(tp,id\+1\)\s*==\s*0/.test(s)) { const q = String(say(OTHER)), used = usedNow(g, p, q); if (counts || used) return { code: 'others_used', n: { q, ...(used ? { used } : {}) } }; } }
      if (stage === 'cost' && st.attacked && /(?:cannot|can't) (?:declare an )?attack[^.]*\bturn/i.test(txt)) return { code: 'attacked_first', n: { q: say(/(?:cannot|can't) (?:declare an )?attack[^.]*\bturn/i) } };
      if (stage === 'cond' && c.zone === 'm' && /equip[^.]*(?:\(max\.? 1\)|1 monster at a time)/i.test(txt) && [...P.st, ...g.p[1 - p].st].some(x => x && x.eqAt && x.eqAt.p === p && x.eqAt.i === P.m.indexOf(c))) return { code: 'one_equipped', n: { q: say(/\(max\.? 1\)|1 monster at a time/i) } };
      return null; };
  const inWords = () => {
    const z = firstNo(failed()), own = special(); if (own) return own;
    if (z) { const stage = WAYS[z.no] ? z.no : 'cond', q = say(...(k === 'monster' ? stage !== 'tg' ? [] : [/^(?!\W*(?:when|if|flip)\b)[^.]*\byou can\b[^.]*\b(?:target|select|special summon|add|destroy|equip|banish|remove|change|return|send|draw|place|inflict|gain)/i] : []), ...WAYS[stage].map(notPassive), /./), s = sought(z.e, q); if (s) return s;
      if (stage === 'cond' && z.code && z.code !== 1002) return { code: 'waits_event', n: { q: say(/^\W*(?:[^:]*\bturn,\W*)?(?:when|if)\b[^:]*\b(?:activat|attack|summon|destroy|target)/i, ...WAYS.cond) } };   // a Quick Effect that answers something
      return { code: stage === 'cost' ? 'cost_text' : stage === 'tg' && !/\bonly activate|activate only|only be activated|^(?:if|while|when|during)\b/i.test(q || '') ? 'nothing_fits' : 'own_condition', n: { q, ...(d.n === 'A Deal with Dark Ruler' ? { negated: true } : {}) } }; }   // its ruling (a player's report R-2452, 2026-12-24)
    const answers = Z.find(y => y.type & (16 | 256 | 1024) && y.code && y.code !== 1002); if (answers) return { code: 'waits_event', n: { q: say(/^\W*(?:[^:]*\bturn,\W*)?(?:when|if)\b[^:]*\b(?:activat|attack|summon|destroy|target)/i, ...WAYS.cond) } };   // all its steps pass, but what it answers isn't happening
    if (c.zone === 'st' && k === 'monster' && c.pos !== 'set') return { code: 'monster_as_spell' };
    if (c.zone === 'hand' && /can only be placed on the field/i.test(txt)) return { code: 'set_rule', n: { q: rule(/only be placed/i) } };
    const wait = here.filter(f => f.type & EV);
    if (wait.length) { const ev = wait[0], q = say(...(EVENT_WORDS[ev.code] ? [new RegExp('^\\W*(?:when|if|each time)\\b[^.:]*(?:' + EVENT_WORDS[ev.code].source + ')', 'i'), EVENT_WORDS[ev.code]] : ev.code >= 0x1000 ? [/\b(?:Standby|End|Draw|Battle|Main) Phase|end of (?:the|this|your|each)/i] : []), /^\W*(?:when|if|each time|after|during|at the end|flip)\b/i, /\b(?:when|if|each time|after|during)\b/i, /./);
      return { code: 'waits_event', n: { q, ...(wait.every(f => f.type & (512 | 1024)) ? { auto: true } : {}) } }; }
    const away = F.find(f => (f.type & (64 | 256 | 128 | 512) || f.code === 34) && f.range > 0 && !(f.range & LB) && f.range & (2 | 16));
    if (away && !here.some(f => f.type & (64 | 256))) return { code: 'other_place', n: { at: away.range & 2 ? 'hand' : 'gy', q: say(away.range & 2 ? /\b(?:from (?:your|the) hand|discard this card)\b/i : /\b(?:from|in) (?:your|the) (?:GY|Graveyard)\b/i, /this card/i) } };
    return { code: 'works_itself', n: { q: quoteOf(d, [/^(?!\W*when this card resolves|.*\bsummon this card\b|you must also offer|cannot be special summoned)./i, /^(?!you must also offer)./i], false), ...(F.some(f => f.type & 1 && f.code === 77) ? { gemini: true } : {}), up: inPlay } }; };
  const spWords = () => { const pf = proc && F.find(f => f.e === proc.e); if (pf && pf.range & LB) { const q = rule(/special summon(?:ed)? (?:this card|it)\b/i, /special summoned/i, /\bmust\b|\bexcept\b|\bonly\b/i), s = sought(proc.e, q);
      return { code: 'summon_condition', n: { rule: 'how', q, ...(s && s.code === 'none_there' ? { at: s.n.at, need: s.n.need, have: s.n.have, ...(s.n.at === 'mine' ? byName1(g, p, q) : {}) } : s && s.code === 'need_tribute' ? { tribute: s.n.need } : s && s.code === 'zones_full' ? { full: s.n.zone } : {}) } }; }
    const wait = here.some(f => f.type & EV && f.range > 0) && say(/^\W*(?:when|if|after|during)\b[^.]*special summon/i, /special summon (?:this card|it)\b/i); if (wait) return { code: 'waits_event', n: { q: wait } };
    const own = Z.some(z => z.no !== 'ok') && say(/special summon (?:this card|it)\b/i); if (own) { const w = inWords(); return { ...w, n: { ...w.n, ...(w.n && 'q' in w.n ? { q: own } : {}) } }; }
    const q = rule(/(?:cannot|can't|can only|must)[^.]*(?:special |fusion |synchro )summoned[^.]*\b(?:by|with|except|when|while)\b/i, /(?:can only|must)[^.]*(?:fusion|synchro|special) summoned/i); return q && { code: 'summon_condition', n: { rule: 'by_card', q } }; };   // null: it has no such Summon from here
  const forAct = a => { const R = [];
    const add = (code, by, n) => R.push({ code, ...(by ? { by } : {}), ...(n ? { n } : {}) });
    const negd = c.atkNegT === g.turnNo && c.atkNegBy ? { neg: c.atkNegBy } : c.hit && c.hit.turn === g.turnNo ? { hit: { ...c.hit, ...(x => x ? { stop: x } : {})(damageStop(g, c, c.hit)) } } : undefined;   // its attack this turn was negated: by which card (R-2721)
    for (const w of lock('prohibited')) add('prohibited', w.by); if (R.length) return R;
    const turnGate = () => { if (!myTurn) { add('not_your_turn'); return true; } if (!main) { add('wrong_phase', null, { phase: g.phase, need: 'main' }); return true; } if (chainUp) { add('spell_speed', null, { chain: g.chain.length }); return true; } return false; };
    if (d.n === 'Ocean Dragon Lord - Neo-Daedalus' && c.zone === 'hand' && ['ns','set','sp'].includes(a) && !turnGate()) {
      if (a !== 'sp' || !mine.some(x => E.name(x) === 'Levia-Dragon - Daedalus')) { add('neo_tribute'); return R; }
    }
    if (R.length) return R;
    if (a === 'ns' || a === 'set') {
      if (turnGate()) return R;
      if (d.k === 'ritual' || /can only be ritual summoned/i.test(txt)) { add('summon_condition', null, { rule: 'ritual', q: rule(/ritual summon|ritual (?:magic|spell)/i) }); return R; }
      if (/(?:cannot|can't) be normal summoned(?:\/set| or set)?(?! unless| except|\/set| or set)|can only be special summoned/i.test(txt)) { add('summon_condition', null, { rule: 'special_only', q: rule(/(?:must|except|can only)[^.]*special summoned|special summoned[^.]*(?:except|only)/i, /special summon(?:ed)? (?:this card|it)/i, /special summon/i, /normal summon/i) }); return R; }
      for (const w of lock(a === 'ns' ? 'no_normal_summon' : 'no_set_lock')) add('no_normal_summon', w.by);
      if (g.ns[p] >= 1) add('ns_used', null, { used: g.ns[p] });
      /* the Level it has now, from the core (Cost Down, Level Modulation...): the printed Level told a player Dark Magician needed 2 Tributes
         after Cost Down made it Level 5 (a player's report R-1715, 2026-12-13). The core's card in that hand slot must be this card, else printed. */
      let lvH = lv; if (c.zone === 'hand') { try { const q = LIB.duelQuery(g.h, { flags: 1 | 16, controller: coreOf(g, p), location: LOC.HAND, sequence: P.hand.indexOf(c) }); if (q && q.level != null && +q.code === +E.data(c).id) lvH = q.level & 0xff; } catch (e) {} }
      const t3 = txt.match(/cannot be normal summoned[^.]*except by tributing (\d+) monsters/i), trib = t3 ? +t3[1] : lvH >= 7 ? 2 : lvH >= 5 ? 1 : 0;
      if (trib) { const ml = lock('no_tribute'); if (ml.length) { for (const w of ml) add('no_tribute', w.by, { need: trib }); }
        else if ((st.tributes ?? mine.length) < trib) add('tributes_needed', null, { need: trib, have: st.tributes ?? mine.length,
          bushi: d.r !== 'Warrior' && mine.some(x=>E.name(x)==='The Immortal Bushi'),
          sheep: mine.some(x=>E.name(x)==='Sheep Token'), ...(a === 'set' && has('ns') ? { faceup: true } : {}), ...(lvH !== lv ? { lv: lvH } : {}) }); }
      else if (!freeM) add('zones_full', null, { zone: 'monster' });
      if (!R.length) add('summon_condition', null, { rule: 'own_rule', q: rule(/(?:cannot|can't|can only|unless|by discarding|must)[^.]*(?:normal |flip |be )?(?:summon|set)/i, /summon/i) });
      return R; }
    if (a === 'sp' || a === 'syn') {
      if (turnGate()) return R;
      for (const w of lock('no_special_summon')) add(w.by && E.name(findU(g, w.by.u)) === "Koa'ki Meiru Drago" ? 'no_ss_lightdark' : 'no_special_summon', w.by, { attr: d.a });
      if (R.length) return R;
      if (!freeM) { add('zones_full', null, { zone: 'monster' }); return R; }
      if (a === 'syn') { const isTun = x => !!(D(x) || {}).tu || /\btuner\b/i.test((D(x) || {}).ab || ''), up = mine.filter(x => x.pos !== 'set'), tun = up.filter(isTun), non = up.filter(x => !isTun(x));   // it read a field the card data doesn't have, so every Tuner counted as a non-Tuner
        add('synchro_materials', null, { level: lv, tuners: tun.length, nonTuners: non.length, levels: [...tun, ...non].map(x => E.lv(x)), ...(l => l.length ? { limits: l } : {})([...tun, ...non].map(x => { const q = synRule(x); if (!q) return null; const no = synCant(g, p, x, [c]); return no && no.length ? { n: E.name(x), q, no: true } : /other Synchro Material/i.test(q) ? { n: E.name(x), q } : null; }).filter(Boolean)) }); return R; }
      // Goat-era text puts words between: "by removing 1 LIGHT and 1 DARK monster in your Graveyard from play" (Chaos Emperor Dragon), so
      // Kycoo's lock was missed and the count was blamed (a player's report R-1528, 2026-12-10)
      if (/banish|remov(?:e|ing)\b[^.]{0,80}?\bfrom play/i.test(txt) && /graveyard|\bGY\b/i.test(txt)) for (const w of lock('no_banish')) add('no_banish', w.by);
      if (R.length) return R;
      const L = gyMon.filter(x => x.a === 'LIGHT').length, Dk = gyMon.filter(x => x.a === 'DARK').length;
      /* only the part that isn't met is named: with an empty field on both sides, Elder of the Six Samurai "needs you to control no monsters" was already true, and
         what it lacked was a monster on the opponent's side (a player's report R-3057, Tengu). With both parts met it is something else (The Dark Creator's
         5 DARK monsters), so the rules below answer. Guard tests/why-no-monsters.mjs */
      const emptyT = /only your opponent controls a monster|you control no monsters/i.test(txt), oppT = /opponent controls an? (?:face-up )?(synchro )?monster/i.exec(sentenceOf(txt, x => /only your opponent controls a monster|you control no monsters/i.test(x)) || ''),
        theirs = g.p[1 - p].m.filter(x => x && (!oppT || !oppT[1] || x.pos !== 'set' && (D(x) || {}).k === 'synchro')).length;
      if (emptyT && (mine.length || oppT && !theirs)) add('summon_condition', null, { rule: 'no_monsters', mine: mine.length, theirs, ...(oppT ? { opp: oppT[1] ? 'Synchro Monster' : 'monster' } : {}) });
      // Edison's 2010 Dark Armed Dragon text says "by having 3 DARKs in your GY" (no "exactly"), so it fell to the vague 'own' note (a player's report R-1387, 2026-12-08)
      else if (/exactly 3 DARK|having 3 DARKs? in your (?:GY|Graveyard)/i.test(txt)) add('summon_condition', null, { rule: 'exactly_3_dark', dark: Dk });
      else if (/1 LIGHT and 1 DARK/i.test(txt)) add('summon_condition', null, { rule: 'light_dark', light: L, dark: Dk });
      else if (/send 1 (?:other )?monster from your hand to the (?:GY|Graveyard)/i.test(txt) && !P.hand.some(x => x.u !== c.u && (D(x) || {}).k && !/spell|trap/.test((D(x) || {}).k))) add('summon_condition', null, { rule: 'hand_monster' });
      else if (/4 or more "Lightsworn" monsters/i.test(txt)) add('summon_condition', null, { rule: 'lightsworn_4', have: new Set(gyMon.filter(x => /Lightsworn/.test(x.n)).map(x => x.n)).size });
      else { const w = spWords(); if (!w) return null; add(w.code, null, w.n); }
      return R; }
    if (a === 'pos' || a === 'flip') {
      if (!myTurn) { add('not_your_turn'); return R; }
      if (!main) { add('wrong_phase', null, { phase: g.phase, need: 'main' }); return R; }
      /* the card's own effect holds its position (Goblin Attack Force after it attacks): quote it, it isn't another card's lock (a player's report
         R-2425, 2026-12-24, Goat). Guard in tests/why.mjs. */
      if (a === 'flip') { for (const w of lock('no_flip_summon')) add('no_flip_summon', w.by); if (R.length) return R; }   // Dark Magic Curtain: no Flip Summon for the turn
      for (const w of lock('no_pos_change')) { const own = w.by && w.by.u === c.u && sentenceOf(txt, x => /battle position (?:cannot|can't) be changed|(?:cannot|can't) change (?:its|this card's|this) battle position/i.test(x));
        if (own) add('own_pos_lock', null, { q: own }); else add('no_pos_change', w.by); }
      if (R.length) return R;
      if (st.summonTurn || c.turnIn === g.turnNo) add('summoned_this_turn', null, { flip: a === 'flip' });
      else if (st.formChanged) add('pos_changed');
      else if (st.attacked) add('already_attacked', null, negd);
      return R; }
    if (a === 'atk') {
      if (!myTurn) { add('not_your_turn'); return R; }
      // the first turn comes before the phase: it has no Battle Phase, so "only in the Battle Phase" sent a player looking for one (R-2255, a Practice board on turn 1)
      if (g.turnNo === 1 && (!g.cfg.board || g.cfg.start && g.cfg.start.turn === 1)) { add('first_turn_attack'); return R; }
      if (g.phase !== 'battle') { add('wrong_phase', null, { phase: g.phase, need: 'battle' }); return R; }
      for (const x of attackCosts(g, p)) { const w = costWhy(x); add(w.code, w.by, w.n); }
      // another card's lock quotes that card's own line, so the player sees which text stops the attack (a player's report R-2631, 2026-12-26: Mermail Abyssgaios)
      const stops = w => { const k = w.by && w.by.u !== c.u && g.p.flatMap(P => [...P.m, ...P.st, P.fz]).find(x => x && x.u === w.by.u), q = k && k.pos !== 'set' && quoteOf(D(k) || {}, [/(?:cannot|can't)(?: declare an)? attack/i]); return q ? { byq: q } : {}; };
      // Summoned this turn: the line about that turn, not the one on paying 500 Life Points (R-2939, 2026-12-29: Blue-Eyes Toon Dragon). Guard in tests/why.mjs
      for (const w of lock('no_attack')) add('no_attack', w.by, { atk: E.atk(g, c), lv, ...stops(w), ...(w.by && w.by.u === c.u || !w.by ? w.from && w.from !== d.n ? { from: w.from } : { q: (st.summonTurn || c.turnIn === g.turnNo) && rule(/(?:cannot|can't) attack[^.]*\bturn\b[^.]*\bSummoned/i) || say(/(?:cannot|can't|unless|only)[^.]*attack|attack[^.]*(?:cannot|can't|unless|only)/i) } : {}) });
      if (c.pos !== 'atk') { const f = lock('forced_pos'); if (f.length) for (const w of f) add('no_attack', w.by, { forcedDef: true }); else add('def_pos'); }
      if (st.attacked) add(d.n === 'Chimeratech Overdragon' && !g.p[1-p].m.some(Boolean) ? 'attacks_monsters_only' : 'already_attacked', null, negd);
      /* nothing to attack: every monster they have is protected, and a monster on their field also rules out a direct attack. This blamed the attacker's own
         text (a player's reports R-2759 and R-2760, 2026-12-27: Machina Fortress against a lone Earthbound Immortal Aslla piscu). Guard in tests/why.mjs */
      if (!R.length) { const foes = g.p[1 - p].m.filter(Boolean), by = lock('no_target').filter(w => w.by && w.by.u !== c.u).map(w => w.by);
        if (foes.length && by.length) { const k = g.p.flatMap(X => [...X.m, ...X.st, X.fz]).find(x => x && x.u === by[0].u);
          add('no_attack_target', by[0], { lone: foes.length === 1 && foes[0].u === by[0].u, also: [...new Set(by.slice(1).map(x => x.n))].filter(x => x !== by[0].n), q: k && k.pos !== 'set' ? quoteOf(D(k) || {}, [/(?:cannot|can't)[^.]*attack|attack[^.]*(?:cannot|can't)/i]) : null }); } }
      if (!R.length) { const q = say(...(g.p[1 - p].m.some(Boolean) ? [] : [/attack[^.]*\bdirectly|only attack/i]), ...(P.lp <= 1000 ? [/pay[^.]*attack|attack[^.]*\bpay|cost[^.]*attack/i] : []), /(?:cannot|can't|unless|must|cost|pay|only|each time)[^.]*attack|attack[^.]*(?:cannot|can't|unless|must|cost|pay|only)/i); add('attack_rule', null, { q, empty: !g.p[1 - p].m.some(Boolean) }); }
      return R; }
    // activations: from the hand, a Set card, a face-up card's effect, a monster's effect
    const isTrap = d.k === 'trap', qp = /quick-play/i.test(d.sub || d.ty || ''), counter = /counter/i.test(d.sub || '');
    for (const w of lock('cant_activate')) add(isTrap ? 'cant_activate_trap' : 'cant_activate_spell', w.by);
    if (R.length) return R;
    /* a Spell or Trap that can't be Set because of a lock (Dark Simorgh: "Your opponent cannot Set cards"): name the card, not 'unknown'
       (players' reports R-2120 and R-2139, 2026-12-20). Guard in tests/why.mjs. */
    if (a === 'setst') { if (!myTurn) add('not_your_turn'); else if (!main) add('wrong_phase', null, { phase: g.phase, need: 'main' }); else if (chainUp) add('spell_speed'); else { for (const w of lock('no_sset_lock')) add('no_sset', w.by); if (!R.length && d.sub !== 'Field' && !freeST) add('zones_full', null, { zone: 'spelltrap', ...(heldST ? { held: heldST } : {}) }); if (!R.length) add('set_rule', null, { q: rule(/placed|\bset\b/i, /only|cannot|can't/i) }); } return R; }
    if (c.zone === 'm' || ((c.zone === 'st' || c.zone === 'fz') && c.pos !== 'set')) { const neg = lock('effects_negated'); if (neg.length) { for (const w of neg) add('effects_negated', w.by); return R; } }
    if (a === 'act' && st.gemini) { add('works_itself', null, { gemini: true }); return R; }
    /* its only effect is used from the Graveyard or the hand: say that first, not what that effect would need (Red-Eyes Wyvern on the field blamed an
       empty Graveyard, 2026-12-24). A card with any effect here goes on to the rules below. */
    const far = a === 'act' && inPlay && c.pos !== 'set' && !here.some(f => f.type & (64 | 256 | EV)) && F.find(f => f.type & (64 | 256 | 128 | 512) && f.range > 0 && !(f.range & LB) && f.range & (2 | 16));
    if (far) { const w = inWords(); if (w.code === 'other_place') { add(w.code, null, w.n); return R; } }
    /* an effect used in your Main Phase, asked about in another phase: the phase is the reason, not its targets ("Once per turn: You can target 1
       monster" in the Battle Phase said there was no card to target). Only when the card has no Quick or other effect used here */
    if (a === 'act' && (c.zone !== 'hand' || k === 'monster') && Z.length && Z.every(z => z.type & 64)) {
      if (!myTurn) { add('not_your_turn'); return R; } if (!main) { add('wrong_phase', null, { phase: g.phase, need: 'main' }); return R; } if (chainUp) { add('spell_speed'); return R; } }
    if ((isTrap || qp) && c.zone === 'st' && c.pos === 'set' && c.turnIn === g.turnNo) { add('set_this_turn', null, { kind: isTrap ? 'trap' : 'quickplay' }); return R; }
    if (k === 'spell' && !qp && (!myTurn || chainUp)) { add(myTurn ? 'spell_speed' : 'not_your_turn'); return R; }
    if (k === 'spell' && c.zone === 'hand' && !myTurn) { add('not_your_turn'); return R; }
    if (k === 'spell' && !qp && !main && !(inPlay && c.pos !== 'set' && !Z.length)) { add('wrong_phase', null, { phase: g.phase, need: 'main' }); return R; }
    if (c.zone === 'hand' && k === 'spell' && d.sub !== 'Field' && !freeST) { add('zones_full', null, { zone: 'spelltrap', ...(heldST ? { held: heldST } : {}) }); return R; }
    if (a === 'act') {
      if (d.n === 'Jinzo - Returner' && c.zone === 'gy') {
        add('returner_timing'); return R;
      }
      if (d.n === 'Dark Factory of Mass Production' && gyMon.filter(x => x.k === 'normal').length < 2) {
        add('factory_two'); return R;
      }
      if (d.n === 'Lumina, Lightsworn Summoner' && c.zone === 'm' &&
          g.p.some(q => q.m.some(x => x && x.pos !== 'set' && !x.negated && E.name(x) === 'Aurkus, Lightsworn Druid'))) {
        add('aurkus_target'); return R;
      }
      if (d.n === 'Trap Jammer' && g.phase !== 'battle') { add('jammer_battle'); return R; }
      if (d.n === 'Bottomless Trap Hole' && g.inDmg) { add('bottomless_damage'); return R; }
      if (d.n === 'The Creator' && c.zone === 'm' && c.pos !== 'set' && !P.hand.length) { add('creator_hand'); return R; }
      if (d.n === 'Red-Eyes Wyvern' && c.zone === 'gy' && (st.normal || g.ns[p])) { add('ns_blocks_effect'); return R; }
    }
    // R-1991–3. Explain an unavailable activation using the actual summon candidates.
    if (d.n === 'The Flute of Summoning Dragon') {
      if (!g.p.some(q => q.m.some(x => x && x.pos !== 'set' && E.name(x) === 'Lord of D.'))) {
        add('flute_lord'); return R;
      }
      if (!P.hand.some(x => D(x)?.r === 'Dragon')) { add('hand_needed', null, { type:'Dragon' }); return R; }
    }
    if (d.n === 'D.D.R. - Different Dimension Reincarnation' || (c.zone === 'gy' && ['Plaguespreader Zombie','Jinzo - Returner'].includes(d.n))) {
      const self = c.zone === 'gy';
      const targets = self ? [c] : P.ban.filter(x => x.pos !== 'set' && D(x)?.k && !['spell','trap'].includes(D(x).k));
      if (!targets.length) { add('ddr_target'); return R; }
      const locks = targets.map(x => self ? spLockFor(g,p,P.gy.indexOf(x),LOC.GRAVE) : spLockFor(g,p,P.ban.indexOf(x),LOC.REMOVED));
      if (locks[0] && locks.every(name => name === locks[0])) {
        add('summon_blocked', null, { by:locks[0], cards:[...new Set(targets.map(x => E.name(x)))].join(', ') }); return R;
      }
    }
    if (d.n === 'Scapegoat') {
      if (freeM < 4) add('sheep_zones', null, { have: freeM });
      if (st.summoned) add('sheep_summoned');
      if (R.length) return R;
    }
    // a monster that turned itself face-down this turn and was Flip Summoned again: its script remembers the use with a flag on the card (Des Lacooda, R-3080)
    if (a === 'act' && c.zone === 'm' && c.pos !== 'set' && /^\W*once per turn[^.]*\byou can (?:change|flip|turn) this card (?:in)?to face-down/i.test(txt)) { let used = false;
      try { used = (probe(g, `local c=Duel.GetFieldGroup(${coreOf(g, p)},LOCATION_MZONE,0):Filter(function(x) return x:GetSequence()==${P.m.indexOf(c)} end,nil):GetFirst() if c and c:GetFlagEffect(c:GetOriginalCode())>0 then Debug.Message('USED') end`) || []).some(x => /USED/.test(String(x))); } catch (x) {}
      if (used) { add('once_per_turn'); return R; } }
    if (st.opt && (!Z.length && !(k !== 'monster' && inPlay && c.pos !== 'set' && !here.some(f => f.type & (64 | 256))) || Z.some(z => z.no === '-'))) {
      // used for good while it stays face-up (Wind-Up Warrior), not until next turn (a player's report R-3303, 2027-01-01, HAT). Guard in tests/why-hidden-cause.mjs
      add(st.opt === 2 && /\bonce,? (?:while|as long as) this card (?:is|remains) face-up/i.test(txt) ? 'once_face_up' : 'once_per_turn'); return R; }
    // a monster with nothing to activate from here: what its text would need or what locks Special Summons isn't the reason
    const idle = a === 'act' && c.zone === 'm' && c.pos !== 'set' && !Z.length;
    // R-2010/11. Explain unavailable actions only, using public targets and the acting player's hand.
    if (d.n === 'Snatch Steal') {
      const faceUp = g.p[1-p].m.filter(x => x && x.pos !== 'set');
      if (faceUp.length && faceUp.every(x => active(x, 'Mataza the Zapper'))) {
        add('mataza_control', source(faceUp[0])); return R;
      }
    }
    if (d.n === 'Abyss Soldier' && c.zone === 'm' && !P.hand.some(x => D(x)?.a === 'WATER')) {
      add('abyss_water'); return R;
    }
    /* a cost that Tributes, while a card stops every Tribute (a player's report R-2385, 2026-12-24, Perfect Circle: Icarus Attack under Mask of
       Restrict got "can't name it"; the lock was only read for Tribute Summons) */
    if (!idle && /(?:^|[.;:\n]\s*|you can |by )(?:Tribute|Tributing) (?:\d+|one|two|this|any|all|a|an|the)\b/i.test(txt) && !/^[^.]*\bTribute Summon/i.test(txt)) { for (const w of lock('no_tribute')) if (w.by) add('no_tribute', w.by); if (R.length) return R; }
    /* a monster sent from the hand as the cost (Armed Dragon LV5 and LV7; a player's report R-2382, 2026-12-24, Goat: with no monster in hand the
       rules check said Spirit Reaper isn't the right kind of card): the missing cost is the reason, or that no monster in hand has the ATK */
    if (!idle && /(?:^|[.\n]\s*|you can )send (?:1|one|a) monster(?: card)? from your hand to the (?:GY|Graveyard)/i.test(txt)) { const hm = P.hand.filter(x => x.u !== c.u && !['spell', 'trap'].includes((D(x) || {}).k));
      if (!hm.length) { add('cost_cant_pay', null, { what: 'hand_monster', need: 1, have: 0 }); return R; }
      const up = g.p[1 - p].m.filter(x => x && x.pos !== 'set').map(x => E.atk(g, x) || 0), most = Math.max(...hm.map(x => parseInt((D(x) || {}).atk, 10) || 0));
      if (/ATK (?:less than or equal to|equal to or less than)/i.test(txt) && up.length && Math.min(...up) > most) { add('cost_cant_pay', null, { what: 'hand_atk', need: Math.min(...up), have: most }); return R; } }
    const lp = !idle && txt.match(RULE_TEXT.lp); if (lp && P.lp <= +lp[1]) add('cost_cant_pay', null, { what: 'lp', need: +lp[1], have: P.lp });
    const dc = !idle && txt.match(RULE_TEXT.discard); if (dc && /\bcost\b|discard[^.]*;|^discard/i.test(txt) && P.hand.length - (c.zone === 'hand' ? 1 : 0) < NUM(dc[1])) add('cost_cant_pay', null, { what: 'discard', need: NUM(dc[1]), have: P.hand.length - (c.zone === 'hand' ? 1 : 0) });
    // Goat's Burning Land needs a Field Spell on the field (goatformat.com's ruling, scripts/goat/c504700043.lua): say so (a player's report,
    // R-1351, 2026-12-07: the rules check said nothing was stopping it)
    if (GOAT1() && d.n === 'Burning Land' && !g.p.some(Q => Q.fz)) { add('field_spell_needed'); return R; }
    // a cost that sends a face-up monster of one Type you control (Arcane Barrier: 'send this card and 1 face-up Spellcaster monster you control
    // to the GY'): say that when you control none (a player's report, R-1350, 2026-12-07: the rules check said nothing was stopping it)
    { const sm = txt.match(/send this card and (\d+|a|one|two) face-up ([A-Z][a-z]+(?:-Warrior)?)(?:-Type)? monsters? you control to the (?:GY|Graveyard)/);
      if (sm) { const need = NUM(sm[1]), have = mine.filter(x => x.pos !== 'set' && ((D(x) || {}).r || '') === sm[2]).length; if (have < need) add('cost_cant_pay', null, { what: 'monster', race: sm[2], need, have }); } }
    /* a cost that sends this card to the GY while Macro Cosmos or Banisher of the Radiance is face-up: the card would be banished instead, so the
     cost can't be paid (rulings: "This effect can't activate while Macro Cosmos is active, since you can't pay the cost"). A player's report
     R-1796, 2026-12-14: Wave-Motion Cannon under 2 Banishers of the Radiance, and the rules check said nothing was stopping it */
    if (a === 'act' && /\b(?:send this (?:face-up )?card(?: on the field)?|discard this card(?: from your hand)?) to the (?:GY|Graveyard)/i.test(txt)) { const h = g.p.flatMap(Q => [...Q.m, ...Q.st, Q.fz]).find(x => x && x.pos !== 'set' && !x.negated && (/^(?:Macro Cosmos|Banisher of the Radiance)$/.test(E.name(x)) || k === 'monster' && E.name(x) === 'Dimensional Fissure'));
      if (h) add('cost_cant_pay', { u: h.u, n: nameFor(h, p), p: h.ctrl, zone: h.zone }, { what: 'to_gy' });
      // the one card it adds is gone from the Deck
      const sm = c.zone === 'hand' && txt.match(/add (?:1|a) "([^"]+)" from your Deck to your hand/i);
      if (!h && sm && (P.deck || []).length && !P.deck.some(x => E.name(x) === sm[1])) add('none_there', null, { at: 'deck', need: 1, have: 0, q: sm[0].charAt(0).toUpperCase() + sm[0].slice(1) + '.' }); }
    if (R.length) return R;
    // Only explain unmet prerequisites for an action the core declined.
    if (d.n === 'Blaze Accelerator' && c.zone === 'st' && c.pos !== 'set' && !g.p[1-p].m.some(Boolean)) { add('need_opponent_monster'); return R; }
    if (d.n === 'Lighten the Load' && c.zone === 'st' && c.pos !== 'set' && !P.hand.some(x => E.lv(x) >= 7)) { add('need_level_hand'); return R; }
    if (d.sub === 'Ritual' && !idle && c.zone !== 'gy') { const w = ritualWhy(g, p, c); if (w) { const nt = w.n.rule === 'none' && lock('no_tribute')[0]; if (nt && nt.by) add('no_tribute', nt.by); else add('ritual', w.by, w.n); return R; } }
    if (d.n === 'Black Illusion Ritual' && !P.hand.some(x => E.name(x) === 'Relinquished')) { add('need_relinquished'); return R; }
    if (d.n === 'Return of the Six Samurai' && !P.gy.some(x => /Six Samurai/.test(E.name(x)) && E.lv(x))) { add('need_samurai'); return R; }
    if (d.n === 'Brain Control' && !freeM) { add('zones_full', null, { zone:'monster' }); return R; }
    /* a card that only activates when a monster declares an attack (Sakuretsu Armor, Mirror Force, Negate Attack): outside an attack, say that,
       not that the field monsters are 'not the right kind' (a player's report R-1840, 2026-12-15: Sakuretsu Armor tapped in their own Main Phase) */
    // a Trap that only activates when your monster is sent from the field to the GY (Michizure): outside that moment, say so (a player's report
    // R-1845, Dec 15: "Michizure doesn't work"; their Jinzo went to Dark Hole, which left no monster to destroy)
    if (c.zone !== 'm' && /when (?:a|your|1 of your) monsters? (?:you control )?(?:is|are) sent from the field to the (?:GY|Graveyard)/i.test(txt)) { add('sent_timing', null, { dest: /destroy 1 monster/i.test(txt) }); return R; }
    if (/when your opponent adds a card[^.;]*from their deck to their hand/i.test(txt)) { add('search_timing', null, { draw: /including drawing/i.test(txt) }); return R; }   // Drastic Drop Off outside a search (a player's report R-1831, Dec 15)
    if (d.n === 'Hero Signal' && g.phase !== 'battle') { add('hero_signal_window'); return R; }
    /* a card that adds from the Deck while a lock stops that: name the lock (players' reports, 2026-12-28: Terraforming "nothing left in your Deck" and Black
       Whirlwind's Summon timing, both under Thunder King Rai-Oh). Read from the core, so any such lock counts. Guard in tests/why.mjs. */
    if (SEARCHES.test(txt) && (k !== 'monster' || Z.some(z => z.no === 'tg'))) { for (const w of lock('no_search')) if (w.by) add('search_blocked', w.by); if (R.length) return R; }
    if (/(?:when|only when)[^.;]*monster declares an attack/i.test(txt) && !(g.phase === 'battle' && g.aw && g.aw.a)) {
      add('attack_timing', null, { opp: /opponent'?s? monster declares an attack/i.test(txt) }); return R; }
    // a card that banishes from the Graveyard under Kycoo or Necrovalley: name the lock, not the targets (a player's report, R-1240, 2026-12-05:
    // Book of Life under Kycoo listed the opponent's field monsters as 'not the right kind')
    if (/banish|remov(?:e|ing)\b[^.]{0,80}?\bfrom play/i.test(txt) && /graveyard|\bGY\b/i.test(txt)) { for (const w of lock('no_banish')) add('no_banish', w.by); if (R.length) return R; }
    // a card that Special Summons from the Extra Deck when nothing there can come out that way (a player's report, R-1281, 2026-12-06:
    // Cyber-Stein with only Dark Paladin, which must be Fusion Summoned, gave no reason at all)
    { const xm = !idle && txt.match(/Special Summon[^.;]*?\b(Fusion|Synchro)? ?Monster[^.;]*from your Extra Deck/i);
      if (xm) { const kind = xm[1] || '', ex = P.extra || [], fit = ex.filter(x => !kind || new RegExp(kind, 'i').test((D(x) || {}).k || ''));
        const ok = fit.filter(x => !/must (?:first )?be (?:Fusion|Synchro|Ritual) Summoned|cannot be Special Summoned/i.test(TXT(x)));
        if (!ok.length) { add('extra_none', null, { kind: kind || 'monster', names: [...new Set(fit.map(x => E.name(x)))].slice(0, 2) }); return R; } } }
    // a card whose effect can't be used after you Normal Summon this turn (Miracle Fertilizer): say that, not the targets
    // (a player's report, R-1277, 2026-12-06: Fertilizer after Normal Summoning Lonefire Blossom called the field monsters 'not the right kind')
    if (/(?:can't|cannot) Normal Summon(?:\/| or )Set (?:during|the turn)/i.test(txt) && g.ns && g.ns[p] >= 1) { add('ns_blocks_effect'); return R; }
    // a card that Special Summons while the player can't Special Summon (Scapegoat's "You cannot Summon other monsters the turn you activate
    // this card"): name the lock, not the targets (a player's report, R-1307, 2026-12-06: Premature Burial after Scapegoat called the
    // Sheep Tokens and the opponent's monsters 'not the right kind'). A Trap that Special Summons itself too (R-2677, 2026-12-27: Metal Reflect Slime
    // under Fossil Dyna Pachycephalo had 'nothing to work on')
    if (!idle && /(?:Special|Fusion) Summon/i.test(txt) && (!/Special Summon this card/i.test(txt) || k === 'trap' && c.zone === 'st' && /^\W*Special Summon this card/i.test(txt))) { for (const w of lock('no_special_summon')) add('no_special_summon', w.by); if (R.length) return R; }
    // a card that draws when your Deck is too small (Pot of Avarice with an empty Deck): say that, not the targets (a player's report,
    // R-1349, 2026-12-07: 'no card it can target' with 20 monsters in the GY; the Edison ruling: under 2 cards in the Deck, it can't be activated)
    { const dm = txt.match(/(?:^|[;.,] *|then )draw (\d+|a|one|two|three) cards?/i); if (dm && !/your opponent draws|each player draws/i.test(txt)) { const need = NUM(dm[1]) || 1; if ((P.deck || []).length < need) { add('deck_short', null, { need, have: (P.deck || []).length }); return R; } } }
    // a card that draws while a lock stops you drawing (Protector of the Sanctuary: "Your opponent cannot draw cards except during Draw Phases"):
    // name the lock (a player's report, R-1677, 2026-12-13: Graceful Charity under the computer's Protector, and the rules check said nothing was stopping it)
    if (/(?:^|[;.,] *|then )draw (?:\d+|a|one|two|three) cards?/i.test(txt) && !/your opponent draws/i.test(txt)) { for (const w of lock('no_draw')) add('no_draw', w.by); if (R.length) return R; }
    /* "each player targets 1 monster in their own GY" (The Shallow Grave): both Graveyards need a monster and both sides a free Monster Zone;
       say which is missing, not that the field monsters are 'not the right kind' (players' reports R-1557, R-1582, R-1664, 2026-12-11 to 12-13) */
    if (/each player targets \d+ monsters? in their own (?:GY|Graveyard)/i.test(txt)) { const O = g.p[1 - p], isMon = x => { const r = D(x) || {}; return r.k && r.k !== 'spell' && r.k !== 'trap'; };
      const n = { mine: gyMon.length, theirs: O.gy.filter(isMon).length, myFree: freeM, theirFree: O.m.filter(x => !x).length };
      if (!n.mine || !n.theirs || !n.myFree || !n.theirFree) { add('gy_each', null, n); return R; } }
    /* a card that also Special Summons a Level N or lower (Normal) monster from your hand (Faustian Bargain): with none in hand, say so, not that
       the field monsters are 'not the right kind' (a player's report, R-1854, 2026-12-15: Faustian Bargain on a Special Summoned Chaos Sorcerer,
       holding only Blue-Eyes). Guard in tests/why.mjs. */
    { const hm = txt.match(/Special Summon (?:1|a|one) (Level (\d+) or lower )?(Normal )?(?:Monster|monster) from your hand/i);
      if (hm) { const lv = hm[2] ? +hm[2] : 99, nor = !!hm[3], fit = x => { const r = D(x) || {}; return r.k && r.k !== 'spell' && r.k !== 'trap' && (r.lv || 0) <= lv && (!nor || r.k === 'normal'); };
        if (!P.hand.some(fit)) { add('hand_needed', null, { lv: hm[2] ? lv : null, normal: nor }); return R; } } }
    /* a card that Special Summons a monster of one Type from your hand (Magical Dimension: "Special Summon 1 Spellcaster from your hand"): with none
       in hand, say so; when every one in hand is stopped by a lock (Koa'ki Meiru Drago and a DARK Dark Magician), name the lock. The rules check called
       the player's own Skilled Dark Magician 'not the right kind of card' (a player's report R-1900, 2026-12-16). Guard in tests/why.mjs. */
    { const rm = txt.match(/Special Summon (?:1|a|one) ([A-Z][A-Za-z]+(?:-(?!Type)[A-Z][A-Za-z]+)?)(?:-Type)?(?: monsters?)? from your hand/);   // 'Spellcaster-Type' reads as 'Spellcaster' (R-2720, 2026-12-27, Perfect Circle)
      if (rm && !/^(?:Level|Normal|Monster|Effect)$/.test(rm[1])) { const race = rm[1], fit = P.hand.filter(x => { const r = D(x) || {}; return r.k && r.k !== 'spell' && r.k !== 'trap' && r.r === race; });
        if (!fit.length) { add('hand_needed', null, { type: race }); return R; }
        const locks = fit.map(x => spLockFor(g, p, P.hand.indexOf(x)));
        if (locks.every(Boolean)) { add('hand_locked', null, { by: locks[0], type: race, cards: [...new Set(fit.map(x => (D(x) || {}).n))].join(', ') }); return R; } } }
    /* a card that reveals a Fusion Monster to Summon later (Future Fusion): when a face-up Koa'ki Meiru Drago stops every Fusion in your Extra Deck
       (no LIGHT or DARK Special Summons), name Drago, not the field cards as 'not the right kind' (a player's report, R-1862, 2026-12-15) */
    if (/reveal 1 Fusion Monster from your Extra Deck/i.test(txt)) { const fus = (P.extra || []).filter(x => (D(x) || {}).k === 'fusion');
      const drago = g.p.some(Q => Q.m.some(x => x && x.pos !== 'set' && /^Koa'ki Meiru Drago$/.test((D(x) || {}).n || '')));
      if (!fus.length) { add('no_fusion'); return R; }
      if (drago && fus.every(x => /^(?:LIGHT|DARK)$/.test((D(x) || {}).a || ''))) { add('fusion_locked', null, { by: "Koa'ki Meiru Drago" }); return R; }
      add('fusion_mats', null, { cards: [...new Set(fus.map(x => (D(x) || {}).n))].join(', ') }); return R; }  /* R-1865: no Fusion has all its Materials in the Deck */
    /* Pyro Clock of Destiny: it only moves the count forward for cards that count turns (Goat ruling: Swords of Revealing Light, Lightforce Sword,
       Final Countdown; Edison adds Deck Devastation Virus); with none out, say so instead of 'unknown' (a player's report, R-1859, 2026-12-15) */
    if (/(?:move|advance) the turn count forward|advance the turn count/i.test(txt)) { const TC = /^(?:Swords of Revealing Light|Lightforce Sword|Final Countdown|Deck Devastation Virus)$/;
      const out = g.p.some(Q => [...Q.m, ...Q.st, Q.fz, ...(Q.hand || []), ...(Q.gy || []), ...(Q.ban || [])].some(x => x && TC.test((D(x) || {}).n || '')));
      if (!out) { add('turn_count', null, { cards: E.format && E.format() === 'edison' ? 'Swords of Revealing Light, Lightforce Sword, Final Countdown or Deck Devastation Virus' : 'Swords of Revealing Light, Lightforce Sword or Final Countdown' }); return R; } }
    /* "Each player sends 2 cards from their hand to the GY" (Hand Destruction): both players need that many cards in hand, this card not counted; say
       both counts (players' reports R-2102, R-2127, R-2242, 2026-12-20 to 12-22: the opponent held 1 card and the check said 'unclear') */
    { const em = txt.match(/each player (?:sends|discards) (\d+) cards? from (?:their|his\/her|his or her) hand/i);
      if (em) { const need = +em[1], mine = P.hand.filter(x => x.u !== c.u).length, theirs = g.p[1 - p].hand.length; if (mine < need || theirs < need) { add('hands_each', null, { need, mine, theirs }); return R; } } }
    /* a monster's once per turn effect that targets a Level N or lower "Name" monster in your Graveyard (Lumina, Lightsworn Summoner): one must be there
       before you activate, even if the cost would discard one (Edison ruling; a player's report R-2238, 2026-12-22). Guards in tests/why.mjs. */
    { const lm = c.zone === 'm' && txt.match(/once per turn: You can [^.;]*target 1 Level (\d+) or lower "([^"]+)" monster in your (?:GY|Graveyard)/i);
      if (lm && !gyMon.some(x => x.lv > 0 && x.lv <= +lm[1] && String(x.n || '').includes(lm[2]))) { add('gy_named', null, { lv: +lm[1], name: lm[2], cost: /discard 1/i.test(lm[0]) }); return R; } }
    /* a face-up Spell or Trap that only answers a Summon (Black Whirlwind): a monster Summoned before it was face-up doesn't count (a player's report
       R-2244, 2026-12-22: Blackwing Summoned first, Whirlwind activated after). Cards with a second effect you activate are left out. */
    /* Black Garden: the monster's ATK must be exactly the total ATK of the face-up Plants on the field; say both (a player's report R-2307, 2026-12-23).
       The summon_first line below read only its Rose Token effect. Guard in tests/why.mjs */
    if (d.n === 'Black Garden' && c.pos !== 'set') {
      const pl = g.p.flatMap(Q => Q.m).filter(x => x && x.pos !== 'set' && (D(x) || {}).r === 'Plant'), total = pl.reduce((s, x) => s + E.atk(g, x), 0);
      const gy = P.gy.filter(x => { const r = D(x) || {}; return r.k && r.k !== 'spell' && r.k !== 'trap'; }).map(x => ({ n: E.name(x), atk: +(D(x) || {}).atk || 0 })).sort((a, b) => Math.abs(a.atk - total) - Math.abs(b.atk - total));
      if (!pl.length || !gy.length || gy[0].atk !== total) add('plants_atk', null, { plants: pl.length, total, near: gy[0] || null }); else { const w = inWords(); add(w.code, null, w.n); }
      return R; }
    { const wm = (c.zone === 'st' || c.zone === 'fz') && c.pos !== 'set' && txt.replace(/^\W+/, '').match(/^(?:when|if|each time) ([^:.;,]*\bsummoned\b[^:.;,]*)[:,]/i);
      if (wm && !/you can (?:send|remove|tribute)/i.test(txt)) { const am = txt.match(/add 1 "([^"]+)" monster from your Deck to your hand,?\s+with less ATK/i); // R-2090: face-up in time, but no Blackwing with less ATK left in the Deck
        add('summon_first', null, { when: wm[1].replace(/\(s\)/g, '').trim(), less: am ? am[1] : null }); return R; } }
    /* Metamorphosis: no monster to Tribute, or no Fusion Monster with the same Level as one of them; name both sides' Levels (a player's report R-2253,
       2026-12-22: a Level 4 monster and Fusion Monsters of Levels 1, 5, 7 and 9). Guard in tests/why.mjs. */
    if (/Fusion Monster from your (?:Extra|Fusion) Deck with the same Level as the Tributed monster/i.test(txt)) { const uniq = a => [...new Set(a)].sort((x, y) => x - y);
      const mine = uniq(P.m.map((x, i) => x ? lvNow(g, { controller: p, location: 4, sequence: i }, x) : 0).filter(Boolean)), fus = uniq((P.extra || []).map(x => D(x) || {}).filter(x => x.k === 'fusion' && x.lv).map(x => x.lv));
      if (!mine.some(l => fus.includes(l))) { add('same_level', null, { mine, fus }); return R; } }
    { const gm = txt.match(/target (\d+) monsters? in your (?:GY|Graveyard)/i); if (gm && gyMon.length < +gm[1]) { add('gy_needed', null, { need: +gm[1], have: gyMon.length }); return R; } }
    if (d.n === 'O - Oversoul' && !gyMon.some(x => x.k === 'normal' && /^Elemental HERO /i.test(x.n))) {
      add('oversoul_normal'); return R;
    }
    // "Target 2 of your banished cards" (Primal Seed, R-1744): too few banished cards was read as field cards being the wrong kind
    { const bm = txt.match(/target (\d+) of your (?:banished|removed from play) cards/i); if (bm && P.ban.filter(x => x.pos !== 'set').length < +bm[1]) { add('ban_needed', null, { need: +bm[1], have: P.ban.filter(x => x.pos !== 'set').length }); return R; } }
    /* "Target ... monster in your opponent's GY" (Book of Life, a player's report R-1877, 2026-12-16) with none there: field monsters were
       called 'not the right kind of card'; say the opponent's Graveyard has no monster. Guard in tests/why.mjs. */
    if (/target[^.;]*monsters? in your opponent's (?:GY|Graveyard)/i.test(txt) && !g.p[1 - p].gy.some(x => { const d = D(x) || {}; return d.k && d.k !== 'spell' && d.k !== 'trap'; })) { add('opp_gy_needed'); return R; }
    { const left = BACK_BAN.test(txt) ? stuckIn(g, p, c) : null; if (left && left.all) { add('ban_unsummonable', null, { names: left.names, s: left.s }); return R; } }
    /* a card that Special Summons a monster from your Graveyard when every monster there can't be Special Summoned (a Ritual Monster sent from the
       hand as a Ritual tribute, never Ritual Summoned): name them, not the field monsters as 'not the right kind' (a player's report R-1691,
       2026-12-13: Call of the Haunted with only The Masked Beast in the GY). Guard in tests/why.mjs. */
    // only the Type it asks for counts: Book of Life with Reaper on the Nightmare and monsters that aren't Zombies said "nothing in your Graveyard" (R-2675, 2026-12-27)
    const ofType = txt.match(/[Tt]arget 1 ([A-Z][a-z]+(?:[- ](?!Type)[A-Z][a-z]+)?)(?:-Type)? monster in your (?:GY|Graveyard)/), typed = ofType && gyMon.some(x => x.r === ofType[1]) ? x => (D(x) || {}).r === ofType[1] || x.r === ofType[1] : () => true;
    // "Level 2 or lower Psychic monsters from your GY" (Telekinetic Power Well): only those count (R-3009)
    const lvType = txt.match(/Level (\d+) or (lower|higher) ([A-Z][a-z]+(?:[- ](?!Type)[A-Z][a-z]+)?)(?:-Type)? monsters? (?:in|from) your (?:GY|Graveyard)/), lvFit = x => { const r = x.k ? x : D(x) || {}; return (r.r === lvType[3] || r.a === lvType[3]) && (lvType[2] === 'lower' ? r.lv <= +lvType[1] : r.lv >= +lvType[1]); };
    const fits = lvType && gyMon.some(lvFit) ? lvFit : typed;
    const fitGy = gyMon.filter(fits), stuckGy = noSp.filter(fits);
    if (/target[^.;]*monsters? in your (?:GY|Graveyard)[^.]*Special Summon|Special Summon[^.;]*monsters? (?:from|in) your (?:GY|Graveyard)/i.test(txt) && fitGy.length && stuckGy.length >= fitGy.length) {
      /* a card that stops the Special Summon is named, not "never properly Summoned" (a player's report R-3009, 2026-12-30, Edison: Telekinetic
         Power Well for Krebons, a DARK monster, under Koa'ki Meiru Drago). Guard in tests/why-gy-locked.mjs */
      const held = new Map(), left = []; for (const x of stuckGy) { const by = spLockFor(g, p, P.gy.indexOf(x), LOC.GRAVE); if (by) held.set(by, [...(held.get(by) || []), E.name(x)]); else left.push(E.name(x)); }
      for (const [by, ns] of held) add('gy_locked', null, { by, names: [...new Set(ns)].slice(0, 3) });
      if (left.length) add('gy_unsummonable', null, { names: [...new Set(left)].slice(0, 3) }); return R; }   // a player's report, R-1323, 2026-12-07: Pot of Avarice with too few monsters in the GY called the field monsters 'not the right kind'
    // the same with both Graveyards to pick from (Monster Reborn)
    if (/target 1 monster (?:in|from) either (?:player's )?(?:GY|Graveyard)[^.]*Special Summon/i.test(txt)) { const both = [0, 1].flatMap(s => g.p[s].gy.map((x, i) => [x, i, s !== p]).filter(([x]) => !/^(?:spell|trap)$/.test((D(x) || {}).k || 'spell')));
      const by = both.map(([, i, o]) => spLockFor(g, p, i, LOC.GRAVE, o)); if (by.length && by.every(Boolean)) { for (const b of new Set(by)) add('gy_locked', null, { by: b, names: [...new Set(both.filter((_, i) => by[i] === b).map(([x]) => E.name(x)))].slice(0, 3) }); return R; } }
    if (/target[^.;]*monster[^.;]*in your (?:GY|Graveyard)/i.test(txt) && !/target[^.;]*(?:on the field|you control|opponent controls)/i.test(txt)) {
      if (!gyMon.length) add('empty_monster_gy');
      return R;
    }
    // R-2179. Current DEF can differ from printed DEF (Mask of Brutality).
    // Use public monsters only, never inspect the identity of a Set card.
    if (d.n === "Wild Nature's Release") {
      const zero = T.find(({x}) => x.zone === 'm' && x.pos !== 'set' &&
        ['Beast','Beast-Warrior'].includes(D(x)?.r) && E.def(g,x) === 0);
      add('release_target', null, { zero: zero ? nameFor(zero.x,p) : null });
      return R;
    }
    /* a card that Special Summons N monsters of one kind from your Deck (Rescue Cat: 2 Level 3 or lower Beasts) with too few left there: say so,
       not 'unclear' (a player's report, R-2198, 2026-12-21). Cards say "Reptile-Type" and the data says Reptile (R-3330, 2027-01-01: it always
       counted 0), and "Gemini" isn't a Type, so it isn't counted here. Guard in tests/why.mjs. */
    const RACES = /^(?:Aqua|Beast|Beast-Warrior|Dinosaur|Dragon|Fairy|Fiend|Fish|Insect|Machine|Plant|Psychic|Pyro|Reptile|Rock|Sea Serpent|Spellcaster|Thunder|Warrior|Winged Beast|Wyrm|Zombie)$/;
    { const dm = txt.match(/Special Summon (\d+) Level (\d+) or lower ([A-Z][a-z]+(?:-[A-Z][a-z]+)?)(?:-Type)? monsters? from your Deck/i);
      if (dm) { const need = +dm[1], lv = +dm[2], race = dm[3].replace(/-Type$/i, ''), have = (P.deck || []).filter(x => { const r = D(x) || {}; return r.r === race && r.lv > 0 && r.lv <= lv; }).length;
        if (have < need && RACES.test(race)) { add('deck_fit', null, { need, have, lv, race }); return R; } } }
    /* "destroy a number of Spell or Trap Cards your opponent controls equal to the number of face-up X monsters you control" (Fortune Lady Wind),
       the turn it was Summoned: with fewer on their side it can't activate (a player's report, R-2194, 2026-12-21). Guard in tests/why.mjs. */
    { const em = txt.match(/destroy a number of Spell or Trap Cards your opponent controls equal to the number of face-up "([^"]+)" monsters you control/i);
      if (em && c.zone === 'm' && (st.summonTurn || c.turnIn === g.turnNo)) { const need = P.m.filter(x => x && x.pos !== 'set' && String((D(x) || {}).n || '').includes(em[1])).length;
        const O = g.p[1 - p], have = O.st.filter(Boolean).length + (O.fz ? 1 : 0);
        if (have < need) { add('opp_st_short', null, { need, have, name: em[1] }); return R; } } }
    /* Book of Moon while Light of Intervention is face-up: no monster can be turned face-down, so name that card. The field monsters were
       called 'not the right kind of card' (a player's report, R-2289, 2026-12-23). The core says which card it is. Guard in tests/why.mjs. */
    if (/(?:change|flip|turn)[^.;]*face-down/i.test(txt)) { for (const w of lock('no_face_down')) if (w.by) add('no_face_down', w.by); if (R.length) return R; }
    /* a monster whose only "you can" effect answers something (Kagemusha of the Six Samurai: when exactly 1 "Six Samurai" monster is targeted): it
       waits for that, whatever could be targeted now (a player's report R-2386, 2026-12-24, REDU) */
    if (c.zone === 'm') { const can = txt.split(/\.\s+|\n/).filter(x => /\byou can\b/i.test(x)), ans = /^\W*(?:once per turn, )?(?:during either player's turn, )?(?:once per turn, )?when\b[^:]*\b(?:is targeted|activates?|is activated|declares? an attack)\b[^:]*:/i;
      if (can.length && can.every(x => ans.test(x))) { add('waits_event', null, { q: can[0].replace(/:.*$/s, '').replace(/^\W+/, '').trim() + '.' }); return R; } }
    /* a Spell or Trap that only answers something (a Summon, a draw...), while the game waits for your move: it waits for that, whatever is on the field
       (a player's report R-2408, 2026-12-24: Trap of the Imperial Tomb called every card 'not the right kind'). One that answers a Summon and isn't
       allowed in the Damage Step says so: Red-Eyes Zombie Dragon had just Summoned the Zombie there. Guard in tests/why.mjs */
    if ((k === 'spell' || k === 'trap') && Z.length && Z.every(z => z.code !== 1002 && z.code !== 0) && pr && pr.type === 'idle' && whenPart(txt)) {
      const q = whenPart(txt); add('waits_event', null, { q, ...(k === 'trap' && d.sub !== 'Counter' && /Summoned/i.test(q) && !/EFFECT_FLAG_DAMAGE_STEP|EFFECT_FLAG_DAMAGE_CAL/.test(scriptReader('c' + ((ydata(+d.id) || [])[0] && !scriptReader('c' + d.id + '.lua') ? ydata(+d.id)[0] : d.id) + '.lua') || 'EFFECT_FLAG_DAMAGE_STEP') ? { ds: true } : {}) }); return R; }
    if (a === 'act' && c.zone === 'm') {
      // every effect that targets starts with "When this card is destroyed...": it waits for that, whatever is on the field (Colossal Fighter, R-2255)
      const tgs = txt.split(/\.\s+|\n/).filter(x => /\b(?:target|select)\b/i.test(x));
      if (c.zone === 'm' && tgs.length && tgs.every(x => /^\W*(?:when|if) this card (?:is|destroys|inflicts)\b/i.test(x))) {
        // its attack was negated this turn, so what the effect waits for never happened (a player's report R-2311, 2026-12-23: Unifrog into Necro Gardna)
        const neg = st.attacked && c.atkNegT === g.turnNo && /^\W*(?:when|if) this card (?:inflicts|destroys)\b/i.test(tgs[0]);
        // it did inflict battle damage, but there was no monster in that Graveyard to target then (a player's report R-2320, 2026-12-23: Kycoo)
        const noGy = c.dmgGy && c.dmgGy.t === g.turnNo && !c.dmgGy.n && /inflicts [^.:]*damage/i.test(tgs[0]) && /target[^.;]*monsters?[^.;]*(?:their|opponent's) (?:GY|Graveyard)/i.test(tgs[0]);
        add(neg ? 'attack_negated' : noGy ? 'gy_empty_then' : 'waits_event', null, { q: tgs[0].replace(/:.*$/s, '').replace(/^\W+/, '').trim() + '.' }); return R; }
    }
    // the targets are the reason only when the core got that far: its condition or its cost can be what failed
    if (/\btarget/i.test(txt) && (!Z.length && here.some(f => f.type & (16 | 64 | 256)) || Z.some(z => z.no === 'tg' || z.no === 'e'))) { const wantMon = /target[^.;]*monster/i.test(txt), wantST = /target[^.;]*(?:spell|trap)/i.test(txt), faceUp = /target[^.;]*face-up/i.test(txt);
      const cand = T.filter(t => (wantMon && t.x.zone === 'm') || (wantST && (t.x.zone === 'st' || t.x.zone === 'fz')) || (!wantMon && !wantST));
      const why = t => t.by ? { u: t.x.u, n: nameFor(t.x, p), why: 'protected', by: t.by } : /^(?:yours|theirs)$/.test(kindWhy(t.x)) ? { u: t.x.u, n: nameFor(t.x, p), why: kindWhy(t.x) } : faceUp && t.x.pos === 'set' ? { u: t.x.u, n: nameFor(t.x, p), why: 'face_down' } : t.ok && !Z.length ? null : { u: t.x.u, n: nameFor(t.x, p), why: kindWhy(t.x) };
      /* say why a card can't be picked when the text shows it (a player's report, R-1253, 2026-12-05: Brain Control called Mataza the Zapper
       and the player's own Giant Rat 'not the right kind of card'): control can't switch, it's on the wrong side, else the old wording */
      const kindWhy = x => /take control|control of|equip (?:it|that (?:monster|target)) to this card/i.test(txt) && /control of this[^.]*cannot (?:switch|change)/i.test(TXT(x)) ? 'no_switch'
        : /target[^.;]*your opponent controls/i.test(txt) && x.ctrl === p ? 'yours' : /target[^.;]*\byou control/i.test(txt) && x.ctrl !== p ? 'theirs' : 'wrong_kind';
      const fails = cand.map(why);
      // A failed probe doesn't establish that a face-up opponent monster has the wrong type.
      if (d.n === 'Brain Control' && fails.some(f => f?.why === 'wrong_kind')) return R;
      if (cand.length ? !fails.some(f => f && !/^(?:wrong_kind|yours|theirs)$/.test(f.why)) : true) { const w = unfound()[0] || inWords(); add(w.code, null, w.n); return R; }   // not "isn't the right kind of card": what it needs
      if (!cand.length || fails.every(Boolean)) { const prot = fails.find(f => f && f.why === 'protected'); if (prot) add('cant_target', prot.by, { target: prot.n, targetU: prot.u }); const side = fails.filter(f => f && !/^(?:yours|theirs)$/.test(f.why)); add('no_targets', null, { q: say(...WAYS.tg), ...(side.length && side.every(f => f.why === 'face_down') ? { down: side.length } : {}), candidates: fails.filter(f => f && !/^(?:wrong_kind|yours|theirs)$/.test(f.why)), kind: wantMon ? 'monster' : wantST ? 'spelltrap' : 'card' }); return R; } }
    if (c.zone === 'm' && /when this card is (?:normal |flip |special )?summoned|when this card is sent|when this card destroys/i.test(txt)) { const w = inWords(); add(w.code, null, w.n); return R; }
    return R; };
  // nothing above knows the reason: what the core's own checks of this card failed on (see QLUA)
  const unfound = () => {
    if (d.n === "Magician's Circle") { const have = freeM, theirs = g.p[1 - p].m.filter(x => !x).length; if (!have || !theirs) return [{ code: 'both_zones', n: { have, theirs } }]; }
    if (d.n === 'Beckoning Light') return [{ code: 'beckoning', n: { light: gyMon.filter(x => x.a === 'LIGHT').length, hand: P.hand.filter(x => x.u !== c.u).length } }];
    if (!Z.length) return [];
    const own = special(); if (own) return [own];
    // a card that answers something (a draw, a Summon, a chain): nothing it answers is happening while the game waits for your move
    if ((k === 'spell' || k === 'trap') && Z.every(z => z.code !== 1002 && z.code !== 0) && pr && pr.type === 'idle') {
      return [{ code: 'waits_event', n: { q: whenPart(txt) || say(/\b(?:negat|chain|activation|redirect|attack|destroyed)\w*/i, /./) } }]; }
    const why = Z.map(z => { if (z.no === 'cond') return { cond: true };
      const no = Q.filter(q => q.e === z.e && !q.ok); if (!no.length || z.no !== 'cost' && z.no !== 'tg') return null;
      const at = placeOf({ mine: no.reduce((s, q) => s | q.mine, 0), theirs: no.reduce((s, q) => s | q.theirs, 0) });
      const last = no[no.length - 1]; return at && { at, need: last.need, have: last.have }; });
    if (why.some(w => !w)) return [];
    const w = why.find(x => x.at); if (!w) { const q = [/^(?!.*\bonly (?:be used|use this effect) once\b).*\b(?:only|activate)\b[^.:;]*\b(?:when|if|while|during)\b/i, /^\W*(?:if|while|during)\b[^.]*(?::|\byou can\b)/i].map(re => txt.replace(/\.\s+/g, '.\u0000').split('\u0000').find(x => re.test(x))).filter(Boolean).map(x => x.replace(/:.*$/s, '.').trim())[0]; return q && why.every(x => x.cond) ? [{ code: 'own_condition', n: { q } }] : []; }
    const PLACE = { deck: /\bDeck\b/, deckgy: /\bDeck\b/, gy: /\bGY\b|Graveyard/i, oppgy: /\bGY\b|Graveyard/i, anygy: /\bGY\b|Graveyard/i, hand: /\bhand\b/i, ban: /banished|removed from play/i };
    const paid = Z.length && Z.every(z => z.no === 'cost') && say(...WAYS.cost);
    return [{ code: 'none_there', n: { ...w, q: paid ? paid : d.sub === 'Equip' ? hpQuote(txt, /\bequip(?:ped)? (?:only )?(?:this card )?(?:only )?to\b/i) : PLACE[w.at] ? hpQuote(txt, PLACE[w.at]) : hpQuote(txt, /\b(?:target|select|destroy all|you control|opponent controls)\b/i) || say(...WAYS.tg), ...(d.sub === 'Equip' ? { equip: true } : {}) } }]; };
  for (const a of need) { const R = forAct(a); if (!R) continue;
    /* Ancient Gear Castle has nothing to activate: it is Tributed from the Summon of the monster in the hand. A player tapped Castle to Summon
       Ancient Gear Gadjiltron Dragon and was told the reason was unclear (a player's report R-2329, 2026-12-23) */
    if (!R.length && a === 'act' && d.n === 'Ancient Gear Castle' && c.zone === 'st' && c.pos !== 'set') {
      const can = P.hand.filter(x => castleFor(g, p, x) === c && pr && pr.p === p && pr.opts.some(o => o.key === 'ns:' + x.u)).map(x => E.name(x));
      R.push({ code: 'castle_tribute', n: { ctr: Object.values(c.ctr || {}).reduce((x, y) => x + y, 0), can: [...new Set(can)], used: g.ns && g.ns[p] || 0 } }); }
    /* a card that Fusion Summons right away (Polymerization, Power Bond, Dragon's Mirror): with no Fusion Monster whose Fusion Materials are where
       the card can use them, the check said the reason was unclear (a player's report R-2444, 2026-12-24, Goat). Guard in tests/why.mjs. */
    if (R.every(w => /^(?:no_targets|none_there|nothing_fits)$/.test(w.code)) && a === 'act' && k !== 'monster' && d.n !== 'Miracle Fusion' && d.n !== 'Future Fusion') {   // no_targets: Dark Fusion's "can't target it" isn't a target of its own
      const q = sentenceOf(txt, x => /Fusion Summon 1 .*Fusion Monster from your (?:Extra|Fusion) Deck|Fusion Material Monsters that are listed on an? .*Fusion Monster Card/i.test(x));
      if (q) { R.length = 0; const fus = (P.extra || []).map(x => D(x) || {}).filter(x => x.k === 'fusion');
        if (!fus.length) R.push({ code: 'no_fusion' }); else R.push({ code: 'fusion_none_fit', n: { cards: [...new Set(fus.map(x => x.n))].join(', '), q } }); } }
    /* a card that needs another copy of your monster in the Deck (a player's report R-2855, 2026-12-28, Tengu: Machine Duplication with a Karakuri Strategist
       "Nishipachi" that fits, and no other in the Deck, was told nothing on the field fits). Guard in tests/why.mjs */
    if (a === 'act' && SAMENAME[d.n] && R.every(w => /^(?:no_targets|none_there|nothing_fits)$/.test(w.code))) {
      const fit = P.m.filter(x => x && x.pos !== 'set' && SAMENAME[d.n](D(x) || {}, E.atk(g, x) || 0)).map(x => E.name(x)), deck = new Set(P.deck.map(x => E.name(x)));
      if (fit.length && !fit.some(n => deck.has(n))) { R.length = 0; R.push({ code: 'no_copies', n: { cards: [...new Set(fit)], q: sentenceOf(txt, x => /same name/i.test(x)) } }); } }
    if (!R.length && a === 'act' && d.n === 'Miracle Fusion') R.push({code:'miracle_materials'});
    /* a HERO whose name an effect changed isn't a HERO for "1 "HERO" monster" (a player's report R-2764, 2026-12-28: Prisma named Neo-Spacian Aqua
       Dolphin, Miracle Fusion and Absolute Zero). Only said with a Fusion Monster that asks for any HERO. Guard in tests/why.mjs */
    { const w = R.find(x => /^(?:miracle_materials|fusion_none_fit)$/.test(x.code)), was = w && mine.find(x => x.pos !== 'set' && x.nameAs && /\bHERO\b/.test(E.name(x)) && !/\bHERO\b/.test(x.nameAs));
      if (was && (P.extra || []).some(x => /\d "(?:Elemental )?HERO" monster/.test(String((D(x) || {}).tx).split('\n')[0]))) w.n = { ...(w.n || {}), renamed: { n: E.name(was), as: was.nameAs } }; }
    /* a face-up card whose only effect to activate starts "When this card is destroyed / is Normal or Special Summoned": it waits for that. Geartown
       and Green Gadget said the reason was unclear (players' reports R-2318 and R-2319, 2026-12-23). Guard in tests/why.mjs */
    if (!R.length && a === 'act' && ['m', 'st', 'fz'].includes(c.zone) && c.pos !== 'set') {
      const can = String(d.tx || '').split(/\.\s+|\n/).filter(x => /\byou can\b|\bactivate\b/i.test(x)), on = /^\W*(?:when|if) this (?:face-up )?card (?:on the field )?(?:is(?! in\b)|was|leaves|destroys|inflicts)\b/i;
      if (can.length && can.every(x => on.test(x))) R.push({ code: 'waits_event', n: { q: (say(on) || can[0]).replace(/^\W*(?=\w)/, '').replace(/:.*$/s, '').replace(/\.$/, '').trim() + '.', working: c.zone !== 'm' && String(d.tx || '').search(on) > 0 || c.zone === 'fz' } }); }
    if (!R.length && a === 'act') R.push(...unfound());
    if (!R.length) R.push(a === 'act' ? inWords() : { code: 'own_condition', n: { q: say(/position|flip|summon/i, /./) } });
    if (a === 'act' && R.every(w => /^(?:waits_event|own_condition)$/.test(w.code))) { const n = tagWait(g, c); if (n) { R.length = 0; R.push({ code: 'needs_battle', n }); } }
    if (R.length === 1 && R[0].code === 'waits_event' && R[0].n && !R[0].n.working && c.zone === 'st') { const no = deckEmpty(g, p, c); if (no) R[0].n.deck = no; }
    for (const w of R) if (w.code === 'waits_event' && w.n && w.n.q && !w.n.working) { const also = alsoMust(d, w.n.q); if (also) Object.assign(w.n, { also }, emptyField(P, also)); }
    if (a === 'act' && R.length === 1 && /^(?:none_there|cost_cant_pay|cost_text)$/.test(R[0].code)) {
      const way = inTheWay(g, p, c, Z.some(z => z.no === 'cost') && /\bdiscard/i.test(txt)); if (way) R[0] = way;
      // an Equip Spell with only face-down monsters to go on (Snatch Steal, a player's report R-3260, 2027-01-01, Goat)
      else if (R[0].n && R[0].n.equip) { const q = R[0].n.q || '', on = (/opponent controls/i.test(q) ? g.p[1 - p].m : /you control/i.test(q) ? P.m : [...P.m, ...g.p[1 - p].m]).filter(Boolean); if (on.length && on.every(x => x.pos === 'set')) R[0].n.down = on.length; } }
    res.acts.push({ act: a, ok: false, why: R }); }
  if (opts.record) { (g.told = g.told || []).push({ turn: g.turnNo, phase: g.phase, u, n: res.n, acts: res.acts.filter(x => !x.ok).map(x => ({ act: x.act, why: x.why.map(w => ({ code: w.code, by: w.by ? w.by.n : undefined, n: w.n })) })) }); if (g.told.length > 50) g.told.shift(); }
  return res;
};
/* "Why did that happen?" for a play that resolved (v1.93, Request a ruling; spec notes/sessions/game-design/specs/online-rooms-and-friends.md
 section 6, mock-up play/mockups/ruling/happened.js). E.plays(g, me) lists resolved chain links newest first; E.happened(g, id, me) explains
 one as numbered steps, each a fixed sentence filled with card names, from what keepPlay recorded: what let it activate, what its text
 says, what it hit and what it didn't, and why. me = the asking seat ("you"). Never free text, never a guess: a case these sentences
 don't cover comes back with covered: false, no steps, the card text and the duel log lines only. Read-only. Guard tests/happened.mjs. */
// hidden cards are counted, not listed: "a card and a card" reads "2 cards"
const HP_HID = { 'a card': 'cards', 'a Set card': 'Set cards', 'a face-down monster': 'face-down monsters' };
const HP_LIST = a => { const k = {}; for (const x of a) if (HP_HID[x]) k[x] = (k[x] || 0) + 1; a = a.filter((x, i) => !HP_HID[x] || k[x] < 2 || a.indexOf(x) === i).map(x => HP_HID[x] && k[x] > 1 ? k[x] + ' ' + HP_HID[x] : x); return HP_LIST1(a); };
const HP_LIST1 = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const HP_MOVE = { gy: 'sent to the GY', ban: 'banished', hand: 'returned to the hand', deck: 'returned to the Deck', extra: 'returned to the Extra Deck' };
function hpQuote(txt, re, names = []) {
  const parts = String(txt || '').replace(/\.\s+(?=[A-Z"])/g, '.\u0000').split('\u0000').filter(x => re.test(x));
  // not the line that only says when it can be activated, if another line asks for the cards (Backup Soldier's "5 or more", R-2388, 2026-12-24)
  const when = x => /^\W*(?:you can (?:only )?activate this card (?:only )?(?:when|if|while)|while there are)\b[^:]*$/i.test(x);
  const score = x => names.reduce((n, nm) => n + (nm && (x.includes(nm) || / Token$/.test(nm) && /Token/.test(x)) ? 2 : 0), 0) - (/Special Summon this card/i.test(x) ? 1 : 0) - (when(x) ? 1 : 0);
  let hit = null, best = -Infinity; for (const x of parts) { const v = score(x); if (v > best) { best = v; hit = x; } } if (!hit) return null;
  const i = hit.search(re), col = hit.lastIndexOf(':', i), semi = hit.lastIndexOf(';', i), cut = Math.max(col, semi);
  let q = (cut >= 0 ? hit.slice(cut + 1) : hit).trim(); if (q && !/[.!]$/.test(q)) q += '.';
  return q ? q.charAt(0).toUpperCase() + q.slice(1) : null;
}
// the "when ..." part of a card that answers something: "When your opponent draws a card: draw 2" gives "When your opponent draws a card"
function whenPart(txt) { const m = String(txt || '').match(/(?:^|\.\s)\W*((?:(?:You can )?(?:only )?activate[^.:;]*? |This card can only be activated )?(?:only )?(?:when|if|after|during|at the end)\b[^.:;]*)/i); return m ? m[1].trim().replace(/^./, x => x.toUpperCase()) + '.' : null; }
function hpWords(g, me) {
  const nm = p => p === me ? 'you' : PN(g, p) === 'Computer' ? 'the computer' : PN(g, p);
  const own = p => p === me ? 'your' : PN(g, p) === 'Computer' ? "the computer's" : PN(g, p) + "'s";
  const cn = r => !r ? 'a card' : (!r.up && r.p !== me && (r.zone === 'm' || r.zone === 'st' || r.zone === 'fz' || r.zone === 'hand' || r.zone === 'deck' || r.zone === 'ban' && r.pos === 'set')) ? (r.zone === 'ban' ? 'a card' : r.zone === 'm' ? 'a face-down monster' : r.zone === 'hand' || r.zone === 'deck' ? 'a card' : 'a Set card') : r.n; // a hidden card in the hand or Deck isn't Set (Thunder Dragon read "a Set card and a Set card", 2026-12-10)
  return { nm, own, cn, cap: x => x.charAt(0).toUpperCase() + x.slice(1) };
}
const HP_VERB = { destroy: /\bdestroy/i, ban: /\bbanish|remove[^.]*from play/i, hand: /\b(?:return|add)[^.]*hand/i, deck: /\b(?:return|shuffle)[^.]*Deck/i, gy: /\bsend[^.]*(?:GY|Graveyard)/i,
  summon: /\bspecial summon/i, control: /\bcontrol\b/i, damage: /\bdamage/i, recover: /\bgain[^.]*(?:LP|Life Points)/i, draw: /\bdraw/i, pos: /\bposition|face-down/i };
E.plays = function (g, me = 0) {
  const W = hpWords(g, me);
  return (g.plays || []).slice().reverse().map(r => { const h = E.happened(g, r.id, me); return { id: r.id, at: r.at, u: r.c.u, n: r.c.n, p: r.p, who: W.nm(r.p), turn: r.turn, phase: r.phase, link: r.link, title: h ? h.title : `What did ${r.c.n} do?`, covered: !!(h && h.covered) }; });
};
// the Solemn card that tried to stop this play's Summon and was negated, or null
const stoppedNeg = (g, r) => (g.plays || []).slice(0, g.plays.indexOf(r)).reverse().find(q => q.sumNeg && q.neg && q.turn === r.turn && q.ctx.c && q.ctx.c.u === r.ctx.c.u && q.ctx.how === r.ctx.how) || null;
E.happened = function (g, id, me = 0) {
  const r = (g.plays || []).find(x => x.id === id); if (!r) return null;
  const W = hpWords(g, me), C = r.c.n;
  const card = findU(g, r.c.u), text = card ? TXT(card) : '', sub = card ? (D(card) || {}).sub || '' : '';
  const steps = [], add = (code, s, us) => steps.push({ code, s, cards: (us || []).filter(u => u != null) });
  const res = { id, at: r.at, u: r.c.u, n: C, p: r.p, turn: r.turn, link: r.link, title: `What did ${C} do?`, steps, after: null, text, lines: r.log.slice(), hit: [], missed: [], covered: false };
  // 1. what let it activate
  const x = r.ctx || {}, P = W.nm(r.p);
  if (x.kind === 'chain' && x.by) add('in_response', `${W.cap(P)} activated ${C} in response to ${W.cn(x.by)}${x.by.k && x.by.k !== 'spell' && x.by.k !== 'trap' ? "'s effect" : ''} (Chain Link ${r.link}).`, [r.c.u, x.by.u]);
  else if (x.kind === 'attack' && x.a) add('on_attack', `${W.cap(W.own(x.a.p))} ${x.a.n} declared an attack${x.t ? ' on ' + W.cn(x.t) : ''}, so ${P} could activate ${C}.`, [x.a.u, r.c.u]);
  else if (x.kind === 'summon' && x.c && x.self) add('own_summon', `${C} was ${x.how === 'flip' ? 'Flip' : x.how === 'normal' ? 'Normal' : 'Special'} Summoned, so its effect activated.`, [r.c.u]);
  /* a card that stops a Summon comes before the Summon goes through; once it is negated, the Summon succeeds and that is a new chance to respond (a player's
     report R-2749, 2026-12-27: Wiretap stopped Solemn Warning, then Bottomless Trap Hole). Guard in tests/happened.mjs. */
  else if (r.sumNeg && x.c) add('on_summon_try', `${W.cap(P)} could activate ${C} while ${W.own(x.c.p)} ${x.c.n} was being ${x.how === 'flip' ? 'Flip' : x.how === 'normal' ? 'Normal' : 'Special'} Summoned, before the Summon went through.`, [x.c.u, r.c.u]);
  else if (x.kind === 'summon' && x.c && stoppedNeg(g, r)) { const q = stoppedNeg(g, r);
    add('summon_went_through', `${W.cap(W.own(q.p))} ${q.c.n} tried to stop ${W.own(x.c.p)} ${x.c.n}'s Summon before it went through${q.negBy ? `, but ${W.own(q.negBy.p)} ${q.negBy.n} negated it` : ', but it was negated'}.`, [q.c.u, x.c.u]);
    add('on_summon', `So ${x.c.n} was ${x.how === 'flip' ? 'Flip' : x.how === 'normal' ? 'Normal' : 'Special'} Summoned after that chain ended. A successful Summon is a new chance to respond, so ${P} could activate ${C}.`, [x.c.u, r.c.u]); }
  else if (x.kind === 'summon' && x.c) add('on_summon', `${W.cap(W.own(x.c.p))} ${x.c.n} was ${x.how === 'flip' ? 'Flip' : x.how === 'normal' ? 'Normal' : 'Special'} Summoned, so ${P} could activate ${C}.`, [x.c.u, r.c.u]);
  else if (x.kind === 'self') add('own_move', `${C} was ${x.destroyed ? (x.battle ? 'destroyed by battle' : 'destroyed') : HP_MOVE[x.to] || 'moved'}, so its effect activated.`, [r.c.u]);
  else if (x.kind === 'flip') add('own_flip', `${C} was flipped face-up, so its effect activated.`, [r.c.u]);
  const phOwn = x.kind !== 'phase' ? '' : x.tp === r.p ? (r.p === me ? 'your' : PN(g, r.p) === 'Computer' ? 'its' : 'their') : W.own(x.tp);
  if (x.kind === 'phase' && x.held) add('held_effect', `${C} was already face-up on the field, and its effect activated in ${phOwn} ${PHNAME[x.phase] || 'turn'}.`, [r.c.u]);
  else if (x.kind === 'phase') add('in_phase', `${W.cap(P)} activated ${C} in ${phOwn} ${PHNAME[x.phase] || 'turn'}.`, [r.c.u]);
  if (r.chose) add('chose', `${W.cap(P)} chose this effect: "${r.chose}".`, [r.c.u]);
  // 2. negated: nothing else happened
  if (r.neg) {
    add('negated', r.negBy ? `${W.cn(r.negBy)} negated ${C}'s ${r.negKind || 'effect'}, so ${C} did nothing.` : `${C}'s ${r.negKind || 'effect'} was negated, so it did nothing.`, [r.negBy && r.negBy.u, r.c.u]);
    res.title = `Why did ${C} do nothing?`; res.covered = true; res.after = 'This is the rule, not a bug.'; return res; }
  // 3. what it did, from what changed while it resolved
  const fxs = r.fx || [], mv = fxs.filter(f => f.k === 'move' && f.c && !(f.c.u === r.c.u && ['st', 'fz'].includes(f.from) && !f.destroyed) && f.to !== 'm' && !(f.to === 'st' && f.from !== 'st'));
  const dest = mv.filter(f => f.destroyed && ['m', 'st', 'fz'].includes(f.from)), other = mv.filter(f => !dest.includes(f));
  const kinds = new Set(); for (const f of dest) kinds.add('destroy'); if (fxs.some(f => f.k === 'move' && f.from === 'm' && f.to === 'm' && f.toP != null && f.c && f.toP !== f.c.p)) kinds.add('control'); for (const f of other) kinds.add(f.to === 'ban' ? 'ban' : f.to === 'hand' ? 'hand' : f.to === 'deck' || f.to === 'extra' ? 'deck' : 'gy');
  for (const f of fxs) if (['summon', 'damage', 'recover', 'draw', 'pos'].includes(f.k)) kinds.add(f.k);
  const hitNames = fxs.map(f => f.c && f.c.n).filter(Boolean);
  // a monster that destroys itself when a card targets it (Spirit Reaper): name that rule, not the targeting card's own text (a player's report,
  // R-2195, 2026-12-21: Smoke Grenade of the Thief was quoted). Only when the targeting card doesn't destroy by itself. Guard in tests/happened.mjs.
  const frail = sub === 'Equip' || !/\bdestroy/i.test(text) ? dest.find(f => f.from === 'm' && (r.t || []).some(t => t && t.u === f.c.u) && (c => c && /destroy this card when it is targeted|card effect that targets this face-up card, destroy this card/i.test(TXT(c)))(findU(g, f.c.u))) : null;
  if (frail) kinds.delete('destroy');
  let quote = null; for (const k of kinds) { quote = hpQuote(text, HP_VERB[k], hitNames); if (quote) break; }
  // R-1942. The summon trigger and the targeted ignition are separate links.
  // Describe the trigger's purpose even if Breaker left before resolution.
  if (C === 'Breaker the Magical Warrior' && x.kind === 'summon' && x.self && x.how === 'normal') {
    add('counter_trigger', 'This effect tries to place a Spell Counter on Breaker. It does not destroy a Spell or Trap. While Breaker holds the counter, it gains 300 ATK.', [r.c.u]);
    res.covered = true;
    res.after = 'Removing the counter to target a Spell or Trap is a separate activation.';
    return res;
  }
  if (C === 'Breaker the Magical Warrior' && r.t?.length) {
    add('counter_cost', 'Breaker spent a Spell Counter to target a Spell or Trap. This is separate from the effect that places the counter on Normal Summon.', [r.c.u]);
  } else if (quote) add('text', `${C} says: "${quote}"`, [r.c.u]);
  if (C === 'Nobleman of Crossout' && r.log.some(l => l.includes(' revealed '))) {
    add('deck_check', 'Nobleman banished a Flip Effect Monster. Both players reveal their Decks to check for other copies. The banished monster did not flip face-up.', [r.c.u]);
  }
  const snapAll = (r.snap || []).flatMap((S, p) => [...S.m.filter(Boolean).map(c => ({ ...c, zone: 'm' })), ...S.st.filter(Boolean).map(c => ({ ...c, zone: 'st' })), ...(S.fz ? [{ ...S.fz, zone: 'fz' }] : [])]);
  const was = u => snapAll.find(c => c.u === u);
  // R-1953. Use this link's pre-resolution board, never the later board:
  // if Call resolved first, removing it afterwards is a different outcome.
  if (C === 'Call of the Haunted' && r.snap && r.t?.length && !fxs.length &&
      !snapAll.some(c => c.u === r.c.u && c.zone === 'st' && c.pos !== 'set')) {
    add('continuous_missing', 'Call of the Haunted must stay face-up to resolve. It was no longer face-up when its Chain Link resolved, so it could not Special Summon its target.', [r.c.u]);
    res.covered = true;
    res.after = 'Chain Links resolve in reverse order. Destroying a Continuous Trap can stop its effect without negating its activation.';
    return res;
  }
  let outcomes = 0;
  if (frail) add('self_target', `${C} targeted ${W.own(frail.c.p)} ${frail.c.n}${sub === 'Equip' ? ' to equip to it' : ''}. ${frail.c.n} is destroyed whenever a card effect targets it.`, [r.c.u, frail.c.u]);
  if (dest.length) {
    const names = dest.map(f => W.cn(was(f.c.u) || f.c)), us = dest.map(f => f.c.u), sides = new Set(dest.map(f => f.c.p)), n = dest.length;
    const verb = n === 1 ? 'it was' : n === 2 ? 'both were' : `all ${n} were`;
    const allAtk = dest.every(f => { const w = was(f.c.u); return w && w.zone === 'm' && w.pos === 'atk'; }), allUp = dest.every(f => { const w = was(f.c.u); return w && w.up; });
    const missed = [];
    if (quote && /Attack Position/i.test(quote) && allAtk) {
      add('hit_atk', `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} in Attack Position, so ${verb} destroyed.`, us);
      for (const c of snapAll) if (c.zone === 'm' && sides.has(c.p) && !us.includes(c.u) && c.pos !== 'atk') missed.push({ c, why: c.pos === 'set' ? 'face-down in Defense Position' : 'in Defense Position' }); }
    else if (quote && /face-up/i.test(quote) && allUp) {
      add('hit_faceup', `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} face-up, so ${verb} destroyed.`, us);
      const zones = /monster/i.test(quote) && !/card/i.test(quote) ? ['m'] : /spell|trap/i.test(quote) && !/monster/i.test(quote) ? ['st', 'fz'] : ['m', 'st', 'fz'];
      for (const c of snapAll) if (zones.includes(c.zone) && sides.has(c.p) && !us.includes(c.u) && !c.up) missed.push({ c, why: 'face-down' }); }
    else add('hit', `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} destroyed.`, us);
    for (const m of missed) { add('missed', `${W.cn(m.c)} was ${m.why}, so it stayed on the field.`, [m.c.u]); res.missed.push({ u: m.c.u, n: W.cn(m.c), why: m.why }); }
    res.hit.push(...us); outcomes++;
    res.title = missed.length ? `Why did ${C} destroy only ${n} ${n === 1 ? 'monster' : dest.every(f => f.from === 'm') ? 'monsters' : 'cards'}?` : `Why did ${C} destroy ${n <= 2 ? HP_LIST(names) : n + ' cards'}?`;
  }
  const byTo = {}; for (const f of other) { const key = (['m', 'st', 'fz'].includes(f.from) ? 'field' : f.from) + '>' + f.to; (byTo[key] = byTo[key] || []).push(f); }
  for (const [key, l] of Object.entries(byTo)) { const [from, to] = key.split('>'), names = l.map(f => W.cn(was(f.c.u) || f.c)), n = l.length, us = l.map(f => f.c.u);
    const s = from === 'field' ? `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} ${HP_MOVE[to] || 'moved'}.`
      : to === 'hand' ? `${W.cap(W.nm(l[0].c.p))} added ${HP_LIST(names)} to ${l[0].c.p === me ? 'your' : W.nm(l[0].c.p) === 'the computer' ? 'its' : 'their'} hand from the ${from === 'deck' ? 'Deck' : from === 'gy' ? 'GY' : 'banished cards'}.`
      : from === 'hand' && to === 'gy' ? `${W.cap(W.nm(l[0].c.p))} sent ${HP_LIST(names)} from the hand to the GY.`
      : from === 'deck' && to === 'gy' ? `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} sent from the Deck to the GY.`
      : `${HP_LIST(names)} ${n === 1 ? 'was' : 'were'} ${HP_MOVE[to] || 'moved'}${from === 'gy' ? ' from the GY' : from === 'hand' ? ' from the hand' : from === 'deck' ? ' from the Deck' : ''}.`;
    add('moved', s, us); res.hit.push(...us); outcomes++; }
  for (const f of fxs.filter(f => f.k === 'move' && f.c && f.from === 'm' && f.to === 'm' && f.toP != null && f.toP !== f.c.p)) {
    add('control', `${W.cap(W.nm(f.toP))} took control of ${W.own(f.c.p)} ${W.cn(was(f.c.u) || f.c)}.`, [f.c.u]); res.hit.push(f.c.u); outcomes++; }
  for (const f of fxs) {
    if (f.k === 'summon') { add('summoned', `${W.cap(W.nm(f.c.p))} Special Summoned ${f.c.n}${f.c.pos === 'set' ? ' face-down' : f.c.pos === 'def' ? ' in Defense Position' : f.c.pos === 'atk' ? ' in Attack Position' : ''}.`, [f.c.u]); res.hit.push(f.c.u); outcomes++; }
    else if (f.k === 'damage') { add('damage', `${W.cap(W.nm(f.p))} took ${f.n} damage.`); outcomes++; }
    else if (f.k === 'recover') { add('recover', `${W.cap(W.nm(f.p))} gained ${f.n} LP.`); outcomes++; }
    else if (f.k === 'draw') { add('draw', `${W.cap(W.nm(f.p))} drew ${f.n === 1 ? '1 card' : f.n + ' cards'}.`); outcomes++; }
    else if (f.k === 'pos' && f.c) { add('position', f.pos === 'set' ? `${f.c.n} was turned face-down.` : f.was === 'set' ? `${f.c.n} was flipped face-up${f.pos === 'def' ? ' in Defense Position' : ''}.` : `${f.c.n} was changed to ${f.pos === 'atk' ? 'Attack' : 'Defense'} Position.`, [f.c.u]); res.hit.push(f.c.u); outcomes++; }
  }
  { const left = r.banu && card ? stuckIn(g, r.p, card, r.banu) : null; if (left) add('stuck', left.s, left.us); }   // the ones it left banished
  for (const o of r.shut || []) { add('shut_out', `${W.cap(W.nm(o.p))} couldn't Special Summon a monster, because ${o.by} stopped ${o.p === me ? 'you' : W.nm(o.p)} from Special Summoning.`); outcomes++; }
  if (r.stopped && !outcomes) { const o = r.stopped; add('stopped', o.add ? `${W.cap(W.nm(o.p))} couldn't add a card, because ${o.by} ${ADD_STOP}.` : `${W.cap(W.nm(o.p))} couldn't Special Summon a monster, because ${o.by} ${o.part ? `stops every monster ${C} could Summon` : `stopped ${o.p === me ? 'you' : W.nm(o.p)} from Special Summoning`}.`); outcomes++; }   // R-3011
  // a face-up Royal Oppression can't be used in the Damage Step, where Tragoedia, Gorz and Mystic Tomato activate (a player's report, R-2298, 2026-12-23)
  const opp = r.dmg && fxs.some(f => f.k === 'summon') && (l => l.find(c => c.p === me) || l[0])(snapAll.filter(c => c.zone === 'st' && c.up && c.n === 'Royal Oppression'));
  if (opp) add('oppression_damage', `${W.cap(W.own(opp.p))} Royal Oppression couldn't be used, because its effect can't be activated in the Damage Step.`, [opp.u]);
  // targets that were gone when it resolved
  for (const t of r.t || []) if (t && ['m', 'st', 'fz'].includes(t.zone) && !was(t.u) && !res.hit.includes(t.u)) { add('target_gone', `${W.cn(t)} was no longer on the field when ${C} resolved, so nothing happened to it.`, [t.u]); res.missed.push({ u: t.u, n: W.cn(t), why: 'gone' }); outcomes++; }
  // a Continuous, Field or Equip card that only stays on the field
  if (!outcomes && sub === 'Equip' && card && card.zone === 'st' && (r.t || []).length) { add('equipped', `${C} is an Equip Spell, so it stays on the field equipped to ${W.cn(r.t[0])}${(() => { const t = findU(g, r.t[0].u); return t && t.zone === 'm' && t.ctrl === r.p && r.t[0].p !== r.p ? `, and ${W.nm(r.p)} now ${r.p === me ? 'control' : 'controls'} it` : ''; })()}.`, [r.c.u, r.t[0].u]); if (!quote) steps.splice(steps.length - 1, 0, { code: 'text', s: `${C} says: "${text.trim()}"`, cards: [r.c.u] }); outcomes++; }
  if (!outcomes && /Continuous|Field/.test(sub) && card && ['st', 'fz'].includes(card.zone) && card.pos !== 'set') { add('stays', `${C} is a ${sub} card, so it stays on the field and its effect applies while it is face-up.`, [r.c.u]); if (!quote) steps.splice(steps.length - 1, 0, { code: 'text', s: `${C} says: "${text.trim()}"`, cards: [r.c.u] }); outcomes++; }
  /* the Shadow Realm's Dragon Ravine rule kept a monster on the field: say so, or a Spell that did nothing reads as a bug. Its targets, or
     for a card with no target the monsters on the side it works on. Guard in tests/gauntlet-twists.mjs. */
  if (g.cfg && g.cfg.hide && card && ['spell', 'trap'].includes(r.c.k) && /\bdestroy/i.test(text) && !/^[^.]*destroy[^.]*(?:Spell|Trap)[^.]*\.?$/i.test(text) && ((r.t || []).some(Boolean) || !outcomes || /\b(?:all|each|every)\b/i.test(text))) {
    const tg = (r.t || []).filter(Boolean).map(t => t.u), foe = /opponent controls|opponent's (?:side|monsters)/i.test(text);
    const kept = snapAll.filter(c => { const now = findU(g, c.u); return c.zone === 'm' && c.up && now && !res.hit.includes(c.u) && (tg.length ? tg.includes(c.u) : !foe || c.p !== r.p) && E.hideSafe(g, card, { ...now, zone: 'm', pos: 'atk' }); });
    if (kept.length) { add('realm_hide', `${HP_LIST(kept.map(c => W.cn(c)))} stayed on the field. In this realm, Level 7 or higher monsters can't be destroyed by Spells or Traps.`, kept.map(c => c.u));
      for (const c of kept) res.missed.push({ u: c.u, n: W.cn(c), why: 'protected by the realm rule' });
      if (!outcomes) { outcomes++; res.title = `Why did ${C} not destroy ${kept.length <= 2 ? HP_LIST(kept.map(c => W.cn(c))) : 'those monsters'}?`; } } }
  if (!outcomes) { steps.length = 0; return res; }   // not covered: card text and the log lines only
  res.covered = true; res.after = `This is the rule, not a bug. ${frail ? frail.c.n : C} did what its text says.`;
  return res;
};
// under cfg.hide, can this Spell or Trap not destroy this monster? The computer aims at something else (guard AI149) and E.happened names the rule
E.hideSafe = (g, src, c) => { if (!g.cfg || !g.cfg.hide || !src || !c || c.zone !== 'm' || c.pos === 'set') return false;
  const d = D(c) || {}; return /spell|trap/.test((D(src) || {}).k || '') && d.k !== 'xyz' && (c.currentLevel != null ? c.currentLevel : d.lv || 0) >= 7; };
// is this player's first battle damage still to come under cfg.ward? The computer plans its attacks around it (guard AI142)
E.wardLeft = (g, p) => { if (!g.cfg || !g.cfg.ward) return false; try { return probe(g, `if LR_WARD and not LR_WARD[${coreOf(g, p)}] then Debug.Message('w') end`).some(x => String(x) === 'w'); } catch (e) { return false; } };
E._probe = (g, lua) => probe(g, lua); E._whyLua = whyLua;   // tests only
function findU(g, u) { for (const P of g.p) { for (const z of ['hand', 'm', 'st', 'gy', 'extra', 'ban', 'deck']) for (const x of P[z]) if (x && x.u === u) return x; if (P.fz && P.fz.u === u) return P.fz; } return null; }
/* ---------- repeating loops (game-engine, 2026-12-21, a player's idea I-1975) ----------
 A loop like Quillbolt Hedgehog + Toon Cannon Soldier + Imperial Iron Wall (summon from the GY, Tribute for 500, back to the GY) takes the same
 answers every time. With cfg.loops on, the engine notes each answer of the real duel and, at every free action (idle), a fingerprint of the board
 (every card by its own id, zone, slot and position; Deck size; phase; not Life Points). E.loopFind(g, me) says when your answers since an
 earlier free action this turn brought the board back to that exact spot, moved Life Points, and your opponent only passed in between.
 E.loopNext(g, loop, run) then hands out those same answers one at a time; each still goes through E.act like a tap, so every step stays
 legal: it stops (null) the moment an answer isn't on offer, the board isn't back where the loop started, the opponent does anything but
 pass, or the duel is over. Computer copies (E.clone) don't track. */
const loopFp = g => g.p.map(P => [P.m.map(c => c ? c.u + c.pos + (c.ctr ? JSON.stringify(c.ctr) : '') : '-').join(','), P.st.map(c => c ? c.u + c.pos : '-').join(','),
  P.fz ? P.fz.u + P.fz.pos : '-', ...['hand', 'gy', 'ban', 'extra'].map(z => P[z].map(c => c.u).sort((a, b) => a - b).join(',')), P.deck.length].join('|')).join('#') + '#' + g.phase + g.tp;
const loopPass = k => k[0] === 'pass' || k[0] === 'n';
{ const act0 = E.act;
  E.act = function (g, keys, pz) {
    if (!g.cfg || !g.cfg.loops || g.noLoop || !g.prompt) return act0(g, keys, pz);
    const pr = g.prompt, e = { i: g.history.length, p: pr.p, t: pr.type, turn: g.turnNo, keys: keys.slice(), pz: pz || null,
      want: keys.map(k => { const o = (pr.opts || []).find(o => o.key === k); return o ? { u: o.u, label: o.label, kind: o.kind } : null; }) };
    if (pr.type === 'idle') { e.fp = loopFp(g); e.lp = [g.p[0].lp, g.p[1].lp]; }
    const r = act0(g, keys, pz); if (g.history.length > e.i) (g.loopLog || (g.loopLog = [])).push(e); return r;   // answers that leave no history (a preset board's opening passes) aren't steps
  };
  const clone0 = E.clone; E.clone = function (g) { const h = clone0(g); h.noLoop = true; h.loopLog = null; return h; };
}
/* The board can look the same while the plays are used up: Stealth Bird flipped up and back face-down can't be Flip Summoned again that turn, yet
 the repeat was offered and did nothing (a player's report R-2210, Dec 21). So the loop is played through once on a copy, the opponent passing,
 and offered only if it comes back around or wins. Kept per spot in the duel, so asking again at the same free action costs nothing. */
function loopPlays(g, L) {
  const at = g.history.length; if (g.loopTry && g.loopTry.at === at && g.loopTry.len === L.len) return g.loopTry.ok;
  let ok = false;
  try { const h = E.clone(g), run = { k: 0 };
    for (let i = 0; i < 300; i++) {
      if (h.winner != null) { ok = h.winner === L.me; break; }
      const x = E.loopNext(h, L, run); if (!x) break;
      if (x === 'wait') { const o = (h.prompt.opts || []).find(o => loopPass([o.key])); if (!o) break; E.act(h, [o.key]); continue; }
      if (run.done) { ok = true; break; }
      E.act(h, x.keys, x.pz); }
  } catch (e) { ok = false; }
  g.loopTry = { at, len: L.len, ok }; return ok;
}
E.loopFind = function (g, me = 0) {
  const pr = g.prompt; if (!pr || pr.type !== 'idle' || pr.p !== me || g.winner != null || !g.loopLog) return null;
  const n = g.history.length, log = g.loopLog.filter(e => e.i < n); g.loopLog = log;   // an Undo or Rewind cut the history: forget what came after
  if (log.length && log[log.length - 1].i !== n - 1) return null;                     // answers the log didn't see (tracking switched on mid-turn)
  const fp = loopFp(g);
  for (let j = log.length - 1; j >= 0; j--) { const e = log[j];
    if (e.turn !== g.turnNo) break;
    if (e.t !== 'idle' || e.p !== me || e.fp !== fp) continue;
    const seg = log.slice(j); if (seg.some((x, k) => x.i !== e.i + k)) return null;      // a gap: not every answer was seen
    if (seg.some(x => x.p !== me && !loopPass(x.keys))) continue;                          // the opponent did something in between
    /* an attack can't repeat (each monster attacks once a turn): two direct attacks in one Battle Phase leave the same board and lower LP, which
     read as a loop (players' reports R-2147, R-2156, R-2157, Dec 21) */
    if (seg.some(x => x.p === me && x.keys.some(k => /^atk:/.test(k)))) continue;
    const opp = 1 - me, dmg = e.lp[opp] - g.p[opp].lp, heal = g.p[me].lp - e.lp[me];
    if (dmg <= 0 && heal <= 0) continue;                                                    // a loop that changes nothing isn't offered
    const L = { fp, me, steps: seg.filter(x => x.p === me).map(x => ({ t: x.t, keys: x.keys, want: x.want, pz: x.pz })), dmg, heal, len: seg.length };
    return loopPlays(g, L) ? L : null;
  }
  return null;
};
/* run: {k: next step, h: history length after our last answer, done: loops finished}; start with E.loopNext(g, loop) and keep passing the same run.
 Returns {keys, pz} to answer with E.act, 'wait' when the prompt is the opponent's (let them answer), or null to stop. */
E.loopNext = function (g, loop, run) {
  const pr = g.prompt; if (!loop || !run || !pr || g.winner != null) return null;
  if (pr.p !== loop.me) return 'wait';
  if (run.h != null) for (let i = run.h; i < g.history.length; i++) if (!loopPass(g.history[i])) return null;   // the opponent answered with more than a pass
  if (run.k >= loop.steps.length) { run.k = 0; run.done = (run.done || 0) + 1; }
  if (run.k === 0 && (pr.type !== 'idle' || loopFp(g) !== loop.fp)) return null;
  const s = loop.steps[run.k]; if (pr.type !== s.t) return null;
  /* the same choice, not the same key: an activation's key carries its place in the core's list (a:<card>:<n>), which moves between loops,
   so each answer is matched by its card, kind and label; it must be the only option that fits */
  const opts = pr.opts || [], same = (o, w) => w && o.u === w.u && o.label === w.label && o.kind === w.kind, keys = [];
  for (let i = 0; i < s.keys.length; i++) { const w = s.want && s.want[i], k = s.keys[i];
    const exact = opts.find(o => o.key === k && (!w || same(o, w))); if (exact) { keys.push(k); continue; }
    const fit = w ? opts.filter(o => same(o, w)) : []; if (fit.length !== 1) return null; keys.push(fit[0].key); }
  run.k++; run.h = g.history.length + 1; return { keys, pz: s.pz || undefined };
};
E.YGO = true;
root.EdisonEngineYGO = E;
})(typeof self !== 'undefined' ? self : globalThis);
