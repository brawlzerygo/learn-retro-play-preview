/* What the nine Skills unlock (Zack, 2026-12-31: "title, coin, deck box, sleeve, board, player card"). One list for the game and the accounts server.
   Every reward has the same id, sk_<skill>, in its own list: titles (js/xp.js BADGES style), coins and boxes (js/coin-box.js), sleeves and boards
   (js/owned.js), player cards (js/player-cards.js). Looks only, never power. */
export const SKILL_STEPS = [[10, 'title', 'Title'], [25, 'coin', 'Coin'], [50, 'box', 'Deck box'], [75, 'sleeve', 'Sleeve'], [90, 'board', 'Board'], [99, 'card', 'Player card']];
export const stepOf = kind => SKILL_STEPS.find(s => s[1] === kind)[0];
export const SKILL_IDS = ['swordplay', 'demolition', 'cunning', 'sorcery', 'conjuring', 'reflexes', 'necromancy', 'instinct', 'fortitude'];   // js/xp.js SKILLS order
export const SKILL_NAMES = { swordplay: 'Swordplay', demolition: 'Demolition', cunning: 'Cunning', sorcery: 'Sorcery', conjuring: 'Conjuring', reflexes: 'Reflexes', necromancy: 'Necromancy', instinct: 'Instinct', fortitude: 'Fortitude' };
export const SKILL_TITLES = { sk_swordplay: ['Blademaster', 'r'], sk_demolition: ['Wrecker', 'r'], sk_cunning: ['Schemer', 'r'], sk_sorcery: ['Spellbinder', 'r'], sk_conjuring: ['Summoner', 'r'],
  sk_reflexes: ['Quickdraw', 'r'], sk_necromancy: ['Necromancer', 'r'], sk_instinct: ['Beastmaster', 'r'], sk_fortitude: ['Bulwark', 'r'] };
// not enumerable, like the Gauntlet champions: they have a name and a rarity and stay out of the badge lists and counts
export const addSkillTitles = B => { for (const [id, t] of Object.entries(SKILL_TITLES)) Object.defineProperty(B, id, { value: t }); };
/* The skills whose picture is in the game, per kind. A kind's art comes in one batch; until a skill is listed here its item is in no list and nobody is
   given it. Whoever is already past the level gets it on their next visit. All five must hold all nine before Skills goes live (server/test_skills.mjs). */
const ART = { coin: SKILL_IDS, box: SKILL_IDS, sleeve: SKILL_IDS, board: SKILL_IDS, card: SKILL_IDS };
export const skillArt = kind => globalThis.LR_SKILL_ART === 'all' ? SKILL_IDS : ART[kind];   // 'all': tests only
export const skillOf = id => typeof id === 'string' && id.startsWith('sk_') && SKILL_IDS.includes(id.slice(3)) ? id.slice(3) : '';
/* lv: the nine levels, in order. Is this kind of reward earned? */
export const skillHas = (lv, kind, id) => { const i = SKILL_IDS.indexOf(skillOf(id)); return i >= 0 && ((lv && lv[i]) || 1) >= stepOf(kind); };
export const skillHow = (kind, id) => `Reach lvl ${stepOf(kind)} in ${SKILL_NAMES[skillOf(id)]}`;
/* the rewards passed between two levels of one skill: [level, kind, label] */
export const skillGot = (from, to) => SKILL_STEPS.filter(([n]) => n > from && n <= to);
export const SK_PAST_MAX = 75;   // duels from before Skills count, up to this level a skill, so nobody starts with a board or a player card (tools/skills-past.mjs)
