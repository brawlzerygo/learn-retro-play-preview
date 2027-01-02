import { skillArt, SKILL_NAMES } from './skill-rewards.js?v=1277&b=1798868486';
/* Player card designs (Zack, 2026-12-31: "we can also make player cards a piece of the collection"; mock-up mockups/player-cards). One list for the game and
   the accounts server. He approved how each unlocks the same day: three for tickets, the rest earned and never sold. A card that is earned comes with its badge,
   so whoever already has the badge has the card. Classic is the card from before.
   id: [name, rarity, { cost } or { badge }] */
export const CARDS = { classic: ['Classic', 'c'],
  stone: ['Carved Stone', 'c', { cost: 100 }], steel: ['Brushed Steel', 'r', { cost: 250 }], ice: ['Ice', 'e', { cost: 500 }],
  ember: ['Ember', 'e', { badge: 'streak10' }], jade: ['Jade', 'e', { badge: 'every_format' }], carbon: ['Carbon Fiber', 'e', { badge: 'first_turn' }], marble: ['White Marble', 'e', { badge: 'iron_wall' }],
  obsidian: ['Obsidian', 'l', { badge: 'lv100' }], scale: ['Dragon Scale', 'l', { badge: 'tour250' }] };
for (const k of skillArt('card')) CARDS['sk_' + k] = [SKILL_NAMES[k], 'm', { skill: k }];   // one a skill, lvl 99 in it
export const knownCard = id => typeof id === 'string' && Object.hasOwn(CARDS, id) ? id : 'classic';
export const cardPrice = id => (typeof id === 'string' && Object.hasOwn(CARDS, id) && CARDS[id][2]?.cost) || 0;
/* buy one with tickets: s is the Cards state. The same rules as a sleeve or a board (js/sleeve-set.js) */
export function buyCard(s, id) {
  const cost = cardPrice(id);
  if (!cost || !(s.tickets >= cost) || s.pcards?.includes(id)) return false;
  s.tickets -= cost; s.pcards = [...(s.pcards || []), id];
  return true;
}
/* have: the badges earned (a Set), bought: the ids paid for */
export const ownsCard = (id, have, bought) => { if (typeof id !== 'string' || !Object.hasOwn(CARDS, id)) return false; const by = CARDS[id][2]; return !by || (by.skill ? have.has(id) : by.badge ? have.has(by.badge) : (bought || []).includes(id)); };
/* the pick rides in the profile's flags as one 'cl:<id>' word, like the card's badges (cb:) and art (ca:) */
export const lookOf = flags => knownCard((/(?:^| )cl:(\w{1,20})(?: |$)/.exec(flags || '') || [])[1]);
export const frameUrl = (id, small) => `assets/pcards/${id}${small ? '-s' : ''}.webp?v=5&b=1798868486`;
