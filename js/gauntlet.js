/* Gauntlet (v1.96, roguelike mode; spec notes/sessions/game-design/specs/gauntlet-gameplay.md, approved by Zack 2026-12-12).
   duel-simulator's half: run setup, theme and its 20-card core, the draft or quick build, the map, duel intros, the duels (levels, twists,
   lives, best of three), the prize pick and swap, and the run end. sim-builder builds the stops (Pack Shop, Scout, Arcade, Trader, Free pack,
   Cut a card) against the same run state (js/gauntlet-run.js). Markup and styles follow game-design's mock-ups exactly
   (mockups/gauntlet/screens-a; css/gauntlet.css is generated from its a.css). Faces are silhouettes until visual-design's portraits exist. */
import * as RUN from './gauntlet-run.js?v=1277&b=1798868486';
import { gxNote } from './coin-box.js?v=1277&b=1798868486';
import * as RC from './road-cast.js?v=1277&b=1798868486';
import { ROAD_ON } from './road-on.js?v=1277&b=1798868486';
import { mountRoad } from './road-ui.js?v=1277&b=1798868486';
import { mountRooms } from './road-rooms.js?v=1277&b=1798868486';
import { mountStops } from './road-stops.js?v=1277&b=1798868486';
import { mountBoard, ride } from './road-board.js?v=1277&b=1798868486';
import { canMake } from './gauntlet-extra.js?v=1277&b=1798868486';
import * as RW from './gauntlet-rewards.js?v=1277&b=1798868486';
import { xpLevel } from './xp.js?v=1277&b=1798868486';
import * as K from './kari.js?v=1277&b=1798868486';
import { prepareStopStyles, stopApi } from './gauntlet-stops.js?v=1277&b=1798868486';
import { travel } from './gauntlet-travel.js?v=1277&b=1798868486';
import { STARTERS } from './gauntlet-starters.js?v=1277&b=1798868486';
import { fmtWhen } from './formats.js?v=1277&b=1798868486';
import { ADVENTURE_ON } from './adventure-on.js?v=1277&b=1798868486';
import { mountAdventure } from './adventure-ui.js?v=1277&b=1798868486';
import { equip as ownEquip , GX_SLEEVES, sleeveUrl } from './owned.js?v=1277&b=1798868486';

let G = null;   // the game's helpers, from initGauntlet
let CAME = 'title';   // the screen the Gauntlet was opened from: Back goes there (Zack, 2026-12-27: "the back button always needs to take you to the previous screen that you were on")
const backOut = () => { if (ADV && !ADV.on()) { CLASSIC = false; if (G.cur() !== 'gauntlet') return G.show('gauntlet'); if (!self.lrRoadFirst) return ADV.gate(); self.lrRoadFirst = 0; } self.lrBack(CAME); };   // Classic's own Back: the choice of mode first, where there is one. Opened straight from Duel (lrRoadFirst), it goes back to Duel
let ADV = null, CLASSIC = false;   // Gauntlet Adventure (adventure-ui.js), and whether Classic was picked on its first screen
let V = { scr: 'setup' };   // what the Gauntlet screen shows: { scr, ...that screen's own picks }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const IMG = id => `img/${id}.webp`, ART = id => `assets/art/${id}.webp`;
const FMTS = [
  { k: 'goat', n: 'Goat', art: 73915051, line: 'Chaos, Scapegoat and the classic staples.' },
  { k: 'pc', n: 'Perfect Circle', art: 47297616, line: 'Monarchs, Gladiator Beasts and Zombies.' },
  { k: 'edison', n: 'Edison', art: 44508094, line: 'Early Synchros: Blackwings and Plants.' },
  { k:'tengu', n:'Tengu', art:15341821, line:'Xyz, Plants and Agents.' },
  { k:'redu', n:'REDU', art:81122844, line:'Wind-Ups, Rabbits and Inzektors.' },
  { k:'hat', n:'HAT', art:85103922, line:'Hands, Artifacts and Traptrix.' }];
const NEWER = ['tengu','redu','hat'];   // the formats with Xyz Monsters
const LVN = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', tournament: 'Tournament' };
const RN = { c: 'Common', r: 'Rare', s: 'Super Rare', u: 'Ultra Rare' }, RK = { C: 'c', R: 'r', SR: 's', UR: 'u' }, RORD = { c: 0, r: 1, s: 2, u: 3 };
const VENUE = [['The Locals', 'Card shop'], ['Riverside Mall', 'Food court'], ['Convention Center', 'Main hall']];

/* Lucide icons (ISC), the mock-up's set */
const P = {
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',   // Lucide pause (ISC)
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
  pad: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  deck: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  back: '<path d="m15 18-6-6 6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  cog: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  trophy: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  swords: '<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 013 5.172V3h2.172a2 2 0 011.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0118.828 3H21v2.172a2 2 0 01-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  again: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  magnet: '<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  minus: '<path d="M5 12h14"/>',
  skull: '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  cut: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  bulboff: '<path d="M16.8 11.2c.8-.9 1.2-2 1.2-3.2a6 6 0 0 0-9.3-5"/><path d="m2 2 20 20"/><path d="M6.3 6.3a4.67 4.67 0 0 0 1.2 5.2c.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>'
};
const I = (k, c = '') => `<svg class="gi ${c}" viewBox="0 0 24 24">${P[k]}</svg>`;
const SIL = '<svg class="sil" viewBox="0 0 100 100"><circle cx="50" cy="40" r="17" fill="#6a5646"/><path d="M18 88c2-18 15-28 32-28s30 10 32 28z" fill="#6a5646"/></svg>';
/* the duelists' faces (visual-design, approved by Zack 2026-12-12): our own pixel art, 256x256, drawn at 84% of the medallion */
const FACE = c => `<img class="face" src="assets/gauntlet-faces/${c.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png" alt="">`;

/* ---------- card data ---------- */
const PHONE = () => !!G.MOBILE;
const rec = (f, id) => G.rec(f, id);
const NM = (f, id) => (rec(f, id) || {}).n || String(id);
const cardTx = (f, r, id) => document.documentElement.lang !== 'en' && G.cText ? G.cText(f, r, id) : (r.ps && !/^No (rulings|Edison-Accurate)/.test(r.ps) ? r.ps : r.tx) || '';   // the period text, or the player's language
const mon = r => r && !['spell', 'trap'].includes(r.k);
/* no Rituals in the Gauntlet (Zack, 2026-12-13: "there should not be any rituals in the deck builds"), with one exception, Relinquished,
   in the decks it belongs in ("relinquished is the one exception in the right decks"): a theme whose decks run it, and a prize from a deck that runs it.
   That theme's draft offers Relinquished and its Ritual Spell, Black Illusion Ritual, as picks; the quick build and the stops never hand out either. */
const RELQ = ['64631466', '41426869'];
const isRit = r => !!r && (r.k === 'ritual' || r.sub === 'Ritual');
function rarityOf(f, id) { const t = G.draftTiers(f).tier.get(String(id)); return t ? RK[t] : 'c'; }   // cards no deck list runs are Commons
const TYPEW = ['Zombie', 'Warrior', 'Spellcaster', 'Dragon', 'Machine', 'Fiend', 'Beast', 'Insect', 'Plant', 'Fairy', 'Aqua', 'Pyro', 'Rock', 'Thunder', 'Winged Beast', 'Beast-Warrior', 'Reptile', 'Sea Serpent', 'Fish', 'Dinosaur', 'Psychic', 'DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'Synchro', 'Fusion', 'Ritual', 'Tuner'];
/* "fits any deck" (spec, round 2 notes): its text names no archetype, Type or Attribute and needs no specific card */
const typeWords = new RegExp('\\b(?:'+TYPEW.join('|')+')s?\\b');
const anyDeck = r => r && !mon(r) && !/"/.test(r.tx || '') && !typeWords.test(r.tx || '');
/* the theme list from game-design's mock-up (16 themes), each with its picture and line; a format shows the themes it can build */
const LEGACY = [
  ['Zombies', 53839837, 'Come back from the Graveyard again and again.', r => r.r === 'Zombie', 'Zombie'], ['Warriors', 57046845, 'Solid beaters with tricks to match.', r => r.r === 'Warrior', 'Warrior'],
  ['Spellcasters', 46986414, 'Magic users that bend the rules.', r => r.r === 'Spellcaster', 'Spellcaster'], ['Dragons', 39111158, 'Big, slow and hard to stop.', r => r.r === 'Dragon', 'Dragon'],
  ['Machines', 83104731, 'Heavy metal that hits hard.', r => r.r === 'Machine', 'Machine'], ['Fiends', 70781052, 'Dark power at a price.', r => r.r === 'Fiend', 'Fiend'],
  ['Beasts', 42129512, 'Wild beaters that swarm the field.', r => r.r === 'Beast', 'Beast'], ['Insects', 14141448, 'Bugs that sting and lock you down.', r => r.r === 'Insect', 'Insect'],
  ['Burn', 3510565, 'Win by burning Life Points.', r => /inflict \d+ damage|inflict damage to your opponent/i.test(r.tx || '') && !/battle damage/i.test(r.tx || ''), null], ['Flip', 32362575, 'Set it, flip it, surprise them.', r => /^FLIP:/.test(r.tx || ''), null],
  ['Plants', 4179849, 'Small seeds, steady growth.', r => r.r === 'Plant', 'Plant'], ['Fairies', 31447217, 'Light monsters that heal and protect.', r => r.r === 'Fairy', 'Fairy'],
  ['Aqua', 72929454, 'Water monsters that wash the field.', r => r.r === 'Aqua', 'Aqua'], ['Pyro', 60862676, 'Fire monsters that burn hot.', r => r.r === 'Pyro', 'Pyro'],
  ['Rock', 47986555, 'Hard walls that hit back.', r => r.r === 'Rock', 'Rock'], ['Thunder', 46037213, 'Fast strikes, shocking power.', r => r.r === 'Thunder', 'Thunder']];
/* each format's own themes (Zack, 2026-12-13: "each format needs to have its own themes too so the decks/cards/formats match"; "Yes, from its decks"):
   a theme is its format's matching decks (name regex) plus an archetype or Type fill. Its monsters are every Common or Rare monster those decks
   run or that passes the fill; its support is the Spells and Traps those decks run or that name its word. A theme shows only when 15+ monsters build. */
const BURN = r => /inflict \d+ damage|inflict damage to your opponent/i.test(r.tx || '') && !/battle damage/i.test(r.tx || '');
const NAMED = w => { const re=new RegExp(w); return r => re.test(r.n || ''); };
const TH = (n, art, line, decks, fill, word, broad) => [n, art, line, fill || (() => false), word || null, decks, broad || null];   // fill: the archetype or Type (ranks with the decks' cards); broad: tops the theme up after them
const FTHEMES = {
  goat: [
    TH('Chaos', 72989439, 'LIGHT and DARK monsters that feed Chaos.', /Chaos/, null, null, r => r.a === 'LIGHT' || r.a === 'DARK'),
    TH('Warriors', 423705, 'Solid beaters with tricks to match.', /Warrior|Gearfried|Tiger Stun|Mataza/, r => r.r === 'Warrior', 'Warrior'),
    TH('Zombies', 53839837, 'Come back from the Graveyard again and again.', /Zombie/, r => r.r === 'Zombie', 'Zombie'),
    TH('Burn', 3510565, 'Win by burning Life Points.', /Burn|Economics|Library|Last Turn/, BURN, null),
    TH('Flip', 33508719, 'Set it, flip it, surprise them.', /Flip|Tomato Control|Heavy Slump/, r => /^FLIP:/.test(r.tx || ''), null),
    TH('Monarchs', 51945556, 'Tribute Summon and wipe their field.', /Monarch/, null, 'Tribute', r => /Tribute/.test(r.tx || '') && (+r.lv || 0) <= 6),
    TH('Gravekeepers', 24317029, 'Guard the tomb and lock the Graveyard.', /Gravekeeper/, NAMED("Gravekeeper's"), "Gravekeeper's", r => r.r === 'Spellcaster' && r.a === 'DARK'),
    TH('Beasts', 22567609, 'Cats, apes and Beasts that swarm.', /Cat |Bazoo|Panda/, r => r.r === 'Beast' || r.r === 'Beast-Warrior', 'Beast'),
    TH('Water', 72929454, 'Water monsters that wash the field.', /Water/, null, 'WATER', r => r.a === 'WATER'),
    TH('Earth', 47606319, 'EARTH beaters that hit hard and early.', /Earth/, null, 'EARTH', r => r.a === 'EARTH'),
    TH('Spellcasters', 46986414, 'Magic users that bend the rules.', /Relinquished|Clown|Emissary/, r => r.r === 'Spellcaster', 'Spellcaster')],
  edison: [
    TH('Blackwings', 85215458, 'Swarm the field with birds and Synchros.', /Blackwing|Wu Wings/, NAMED('^Blackwing'), 'Blackwing', r => r.r === 'Winged Beast'),
    TH('Lightsworn', 21502796, 'Mill your Deck and let the light pay off.', /sworn/, NAMED('Lightsworn'), 'Lightsworn', r => r.a === 'LIGHT'),
    TH('Plants', 48686504, 'Small seeds, steady growth.', /Plant/, r => r.r === 'Plant', 'Plant'),
    TH('Gladiator Beasts', 41470137, 'Tag in and out of battle.', /Gladiator/, NAMED('^Gladiator Beast'), 'Gladiator Beast', r => r.r === 'Beast-Warrior'),
    TH('Machina', 5556499, 'Heavy metal that hits hard.', /Machina|Gadget|Ancient Gear|Morphtronic/, NAMED('Machina|Gadget|Ancient Gear|Morphtron'), 'Machine', r => r.r === 'Machine'),
    TH('HEROs', 40044918, 'Heroes that search and fuse.', /Hero|HERO|Neo-Spacian/, NAMED('HERO'), 'HERO', r => r.r === 'Warrior'),
    TH('Frogs', 12538374, 'Tiny frogs that keep coming back.', /Frog|Fish/, NAMED('Frog|Toad'), 'Frog', r => r.r === 'Aqua'),
    TH('Six Samurai', 83039729, 'A crew that wins together.', /Samurai/, NAMED('Six Samurai|Shien'), 'Six Samurai', r => r.r === 'Warrior'),
    TH('X-Sabers', 42737833, 'Fast blades and big Synchros.', /X-Saber/, NAMED('X-Saber|XX-Saber'), 'X-Saber', r => r.r === 'Warrior' || r.r === 'Beast-Warrior'),
    TH('Gravekeepers', 24317029, 'Guard the tomb and lock the Graveyard.', /GK|Gravekeeper/, NAMED("Gravekeeper's"), "Gravekeeper's", r => r.r === 'Spellcaster' && r.a === 'DARK'),
    TH('Zombies', 17259470, 'Come back from the Graveyard again and again.', /Zombie/, r => r.r === 'Zombie', 'Zombie'),
    TH('Dragons', 88264978, 'Big, fast and hard to stop.', /Dragon/, r => r.r === 'Dragon', 'Dragon'),
    TH('Fairies', 37742478, 'Light monsters that heal and protect.', /Fair/, r => r.r === 'Fairy', 'Fairy'),
    TH('Psychics', 85060248, 'Pay Life Points for power.', /Psychic/, r => r.r === 'Psychic', 'Psychic'),
    TH('Burn', 3510565, 'Win by burning Life Points.', /Burn/, BURN, null)],
  pc: [
    TH('Monarchs', 73125233, 'Tribute Summon and wipe their field.', /Monarch/, null, 'Tribute', r => /Tribute/.test(r.tx || '') && (+r.lv || 0) <= 6),
    TH('Machines', 83104731, 'Heavy metal that hits hard.', /Gadget|Machine/, null, 'Machine', r => r.r === 'Machine'),
    TH('Volcanics', 33365932, 'Fire that burns them and comes back.', /Volcanic/, NAMED('Volcanic'), 'Volcanic', r => r.r === 'Pyro'),
    TH('Six Samurai', 83039729, 'A crew that wins together.', /Samurai/, NAMED('Six Samurai|Shien'), 'Six Samurai', r => r.r === 'Warrior'),
    TH('Zombies', 70595331, 'Come back from the Graveyard again and again.', /Zombie/, r => r.r === 'Zombie', 'Zombie'),
    TH('Gravekeepers', 24317029, 'Guard the tomb and lock the Graveyard.', /Gravekeeper/, NAMED("Gravekeeper's"), "Gravekeeper's", r => r.r === 'Spellcaster' && r.a === 'DARK'),
    TH('Warriors', 16589042, 'Solid beaters with tricks to match.', /Warrior/, r => r.r === 'Warrior', 'Warrior'),
    TH('Burn', 3510565, 'Win by burning Life Points.', /Burn|Baboon/, BURN, null),
    TH('Gladiator Beasts', 41470137, 'Tag in and out of battle.', /Gladiator/, NAMED('^Gladiator Beast'), 'Gladiator Beast', r => r.r === 'Beast-Warrior'),
    TH('Fairies', 95956346, 'Light monsters that heal and protect.', /Fairy/, r => r.r === 'Fairy', 'Fairy'),
    TH('HEROs', 13093792, 'Destiny and Elemental Heroes.', /Hero|Diamond Dude/, NAMED('HERO'), 'HERO', r => r.r === 'Warrior'),
    TH('Water', 72929454, 'Water monsters that wash the field.', /Ocean/, null, 'WATER', r => r.a === 'WATER'),
    TH('Earth', 47606319, 'EARTH beaters that hit hard and early.', /Earth/, null, 'EARTH', r => r.a === 'EARTH'),
    TH('Wind', 2134346, 'WIND monsters that strike fast.', /Wind/, null, 'WIND', r => r.a === 'WIND')] };
FTHEMES.tengu = [
  TH('Agents', 23205979, 'Build a Fairy field for Master Hyperion.', /Agent/, NAMED('The Agent|Master Hyperion|Mystical Shine Ball'), 'The Agent', r => r.r === 'Fairy'),
  TH('Plants', 15341821, 'Use Plants to set up Synchros and Xyz.', /Plant|Doppel/, NAMED('Reborn Tengu|Lonefire Blossom|Glow-Up Bulb|Spore|Dandylion'), 'Plant', r => r.r === 'Plant'),
  ...FTHEMES.edison.filter(([name])=>name!=='Plants')
];
FTHEMES.redu = [
  TH('Wind-Ups', 81122844, 'Chain Special Summons into Xyz Monsters.', /Wind-Up/, NAMED('^Wind-Up'), 'Wind-Up', r => r.r === 'Machine'),
  TH('Inzektors', 69207766, 'Equip and destroy with Insects.', /Inzektor/, NAMED('^Inzektor'), 'Inzektor', r => r.r === 'Insect'),
  ...FTHEMES.tengu
];
FTHEMES.hat = [
  TH('Traptrix', 91812341, 'Insects and Plants that set up Trap Holes.', /Traptrix/, NAMED('^Traptrix'), 'Traptrix', r => r.r === 'Insect' || r.r === 'Plant'),
  TH('Bujin', 32339440, 'One strong Beast-Warrior, protected from the Graveyard.', /Bujin/, NAMED('^Bujin'), 'Bujin', r => r.a === 'LIGHT'),
  TH('Mermails', 21954587, 'Discard WATER monsters for their effects.', /Mermail/, NAMED('^Mermail|^Atlantean'), 'Mermail', r => r.a === 'WATER'),
  TH('Madolche', 34680482, 'Sweets that return to the Deck and come back.', /Madolche/, NAMED('^Madolche'), 'Madolche', r => r.a === 'EARTH'),
  ...FTHEMES.tengu
];
const themeList = f => FTHEMES[f] || LEGACY;
const themeByName = (f, n) => themeList(f).find(x => x[0] === n) || LEGACY.find(x => x[0] === n);   // a run started before 2026-12-13 keeps its old theme
/* the start pool: playable Main Deck cards at 3 copies (nothing on the banlist), Commons and Rares only (spec section 1) */
const startersCache=new Map(), genericCache=new Map();
function startPool(f) {
  if(startersCache.has(f))return startersCache.get(f);
  const pool=G.FM[f].cards.filter(r => r && !r.cl && G.playable(f, r.id) && G.LIMIT(r) === 3 && !G.isExtraK(r) && !['token'].includes(r.k) && !isRit(r) && RORD[rarityOf(f, r.id)] <= 1);
  if(G.cardsReady())startersCache.set(f,pool);return pool;   // a list made before the cards are in is empty: never kept
}
/* how many of the format's deck lists run a card (Zack, 2026-12-13: "the draft cant just be the entire pool, should be smarter/balanced so its not just random jank") */
const USECACHE = new Map();
function useOf(f) { if (USECACHE.has(f)) return USECACHE.get(f); const m = new Map(); for (const d of G.FM[f].decks) for (const id of new Set(d.main.map(String))) m.set(id, (m.get(id) || 0) + 1); USECACHE.set(f, m); return m; }
const TPCACHE = new Map();
function themeParts(f, t) {
  const key = f + ':' + t[0]; if (TPCACHE.has(key)) return TPCACHE.get(key);
  const pool = startPool(f), [, , , test, word, decks] = t, wre = word ? new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`) : null;
  const inDecks = new Set(); if (decks) for (const d of G.FM[f].decks) if (decks.test(d.name)) for (const id of d.main) inDecks.add(String(id));
  const broad = t[6], core = r => inDecks.has(String(r.id)) || test(r), mons = pool.filter(r => mon(r) && (core(r) || (broad && broad(r))));
  const firm = new Set(mons.filter(core).map(r => String(r.id)));   // the decks' own and the archetype's monsters rank before the broad fill
  const sup = pool.filter(r => !mon(r) && (inDecks.has(String(r.id)) || (wre ? wre.test(r.tx || '') : !decks && test(r)))), gen = genericCache.get(f)||pool.filter(anyDeck); if(G.cardsReady())genericCache.set(f,gen);
  const out = { mons, sup, gen, firm }; if (G.cardsReady()) TPCACHE.set(key, out); return out;
}
const themesFor = f => themeList(f).filter(t => themeParts(f, t).mons.length >= 15);
/* the 20-card core: 15 monsters of the theme and 5 Spells and Traps (theme support first, then any-deck), rolled once with crypto and saved */
function buildCore(f, t) {
  const { gen, sup, firm } = themeParts(f, t), lo = r => (+r.lv || 0) <= 4, score = r => (firm.has(String(r.id)) ? 20000 : 0) + (RORD[rarityOf(f, r.id)] * 4000) + (lo(r) ? 3000 : 0) + (+r.atk || 0) + (+r.def || 0) / 2;
  let big = 0; const mons = themeParts(f, t).mons.slice().sort((x, y) => score(y) - score(x)).filter(r => lo(r) || big++ < 3);   // a starter keeps 3 monsters above Level 4 at most
  const top = (a, n, k) => RUN.shuffle(a.slice().sort((x, y) => score(y) - score(x)).slice(0, Math.max(n, k))).slice(0, n);
  const nf = mons.filter(r => firm.has(String(r.id))).length, ms = top(mons, 15, nf >= 15 ? Math.min(24, nf) : 15), st = [...top(sup, Math.min(3, sup.length), 6)]; for (const r of RUN.shuffle(gen)) { if (st.length >= 5) break; if (!st.includes(r)) st.push(r); }
  return [...ms, ...st].map(r => String(r.id));
}
/* draft and quick-build offers: the theme's monsters, its support and any-deck cards, Commons and Rares, 3 copies at most in the deck */
function draftPool(f, t) { const { mons, sup, gen } = themeParts(f, t), relq = t[5] && G.FM[f].decks.some(d => t[5].test(d.name) && d.main.map(String).includes(RELQ[0])) && RELQ.every(id => rec(f, id) && G.playable(f, id)) ? RELQ : [];
  const use = useOf(f), gen2 = gen.filter(r => use.has(String(r.id)));   // any-deck fill: only Spells and Traps real decks run; the theme's own cards all stay
  return [...new Set([...mons, ...sup, ...gen2].map(r => String(r.id)).concat(relq))]; }
/* Player Theme Draft. Static indexes contain no run state. Deck membership counts
   distinct lists, so a three-of in one list cannot crowd out a whole theme. */
const draftIndexes = new Map();
function draftIndex(f,t) {
  const key = f+':'+t[0];
  if (draftIndexes.has(key)) return draftIndexes.get(key);
  const use = useOf(f), appearances = new Map(), byId = new Map();
  for (const d of G.FM[f].decks) if (t[5]?.test(d.name))
    for (const id of new Set(d.main.map(String))) appearances.set(id,(appearances.get(id)||0)+1);
  const {mons,sup,gen} = themeParts(f,t);
  function add(r) {
    const id = String(r.id), k = mon(r)?'m':r.k==='trap'?'t':'s', lists=appearances.get(id)||0;
    const direct = t[0]==='Monarchs' ? / the .* Monarch$/.test(r.n) :
      t[3](r) || (['Chaos','Water','Earth','Wind','Machines'].includes(t[0]) && !!t[6]?.(r));
    const text = r.tx||'', refs = [...text.matchAll(/"([^"]+)"/g)].map(m=>m[1]).filter(n=>n!==r.n);
    const needs = k==='m'?[]:TYPEW.filter(w=>text.includes(w+'-Type monster') || text.includes(w+' monster'))
      .filter(w=>w!=='Beast'||!text.includes('Winged Beast'));
    const utility=/^(Enemy Controller|Brain Control|Raigeki Break|Dust Tornado|Phoenix Wing Wind Blast|Waboku|Shrink|Sakuretsu Armor|Smashing Ground|Fissure|Book of Moon|Bottomless Trap Hole|Dimensional Prison|Compulsory Evacuation Device|Mystical Space Typhoon|Lightning Vortex|A Legendary Ocean|Soul Exchange|Creature Swap|Icarus Attack|Necrovalley|Blaze Accelerator)$/i.test(r.n);
    const support = k!=='m' && t[4] && (t[0]==='Monarchs'? /^(Soul Exchange|Enemy Controller|Brain Control|Monster Gate)$/.test(r.n):text.includes(t[4]));
    const entry = {id,k,r,lists,direct,support,refs,needs,utility,heavy:k==='m' && r.lv>=5,rank:rarityOf(f,id),use:use.get(id)||0};
    byId.set(id,entry);
    return entry;
  }
  const base = [...new Set([...mons,...sup,...gen.filter(r=>use.has(String(r.id)))])].map(add);
  const index = {byId,base,bonus:null,add};
  draftIndexes.set(key,index);
  return index;
}
function draftState(f,t,ids) {
  const ix=draftIndex(f,t), have=new Map(), tags=new Map(), names=[];
  const st={theme:t[0],ix,have,tags,names,m:0,s:0,t:0,big:0,high:0,ultra:0};
  for (const raw of ids) {
    const id=String(raw), c=ix.byId.get(id)||ix.add(rec(f,id));
    have.set(id,(have.get(id)||0)+1);
    st[c.k]++; if(c.heavy)st.big++;
    if(RORD[c.rank]>=2)st.high++;
    if(c.rank==='u')st.ultra++;
    names.push(c.r.n);
    if(c.k==='m') for(const w of [c.r.a,c.r.r,(c.r.k==='xyz'?'Rank ':'Level ')+c.r.lv])tags.set(w,(tags.get(w)||0)+1);
  }
  return st;
}
function compatible(c,st) {
  if(c.needs.some(w=>(st.tags.get(w)||0)<2))return false;
  if(c.r.n==='Trade-In' && (st.tags.get('Level 8')||0)<2)return false;
  if(st.theme==='Monarchs' && c.r.n==='Mask of Restrict')return false;
  if(c.k!=='m' && !c.support && !c.lists && !c.utility && /Fusion|Synchro|Ritual/.test(c.r.tx||''))return false;
  // Quoted names are a conservative heuristic, not a rules engine.
  return !c.refs.length || c.refs.every(w=>st.names.some(n=>n.includes(w)));
}
function affinity(c,st) {
  const copies=st.have.get(c.id)||0;
  return (1+Math.min(4,c.use)+5*Math.min(3,c.lists)+(c.direct?6:0)+(c.support?5:0)+(c.utility?6:0))/(1+copies*2);
}
function weightedCard(rows,weight) {
  let total=0;
  const weights=rows.map(c=>{const w=weight(c);total+=w;return w});
  if(!total)return null;
  let roll=RUN.rnd()*total;
  return rows.find((_,i)=>(roll-=weights[i])<0);
}
function themeCore(f,t) {
  const {base}=draftIndex(f,t), ids=[], pool=base.filter(c=>c.k==='m');
  for(let i=0;i<20;i++){
    const st=draftState(f,t,ids), kind=i<15?'m':i<18?'s':'t';
    const legal=(kind==='m'?pool:base).filter(c=>c.k===kind && (!c.heavy||st.big<3) && (st.have.get(c.id)||0)<2);
    const safe=legal.filter(c=>compatible(c,st));
    let choices=safe.length?safe:legal;
    const need=t[0]==='Chaos' && ['LIGHT','DARK'].find(a=>(st.tags.get(a)||0)<5);
    const priority=choices.filter(c=>need?c.r.a===need:t[0]==='Monarchs'&&i<2?c.direct:
      i<9?c.direct:i<15?c.lists:i===15||i===18?c.support||c.lists:c.use);
    if(priority.length)choices=priority;
    // Broad attributes can include hundreds of vanillas. Exhaust real lists first.
    const established=choices.filter(c=>kind==='m'?c.lists||c.use:c.utility||c.support||c.lists);
    if(established.length)choices=established;
    const pick=weightedCard(choices,c=>affinity(c,st)**2*(c.heavy&&i>=2?0.5:1)*
      (c.k==='m'&&!c.use?1+Math.max(+c.r.atk||0,+c.r.def||0)/900:1));
    ids.push(pick.id);
  }
  return ids;
}
function themeOffer(f,t,run) {
  const ids=run.deck.main, st=draftState(f,t,ids), ix=st.ix, out=[], recent=new Set();
  for(let i=Math.max(0,ids.length-3);i<ids.length;i++)for(const id of run.pend['draft:'+i]||[])recent.add(String(id));
  const scale=(run.dn||RUN.MAIN)/RUN.MAIN;
  const open=['m','s','t'].filter(k=>st[k]<Math.round((k==='m'?24:14)*scale))
    .sort((a,b)=>st[a]/(a==='m'?2:1)-st[b]/(b==='m'?2:1));
  const legal=c=>open.includes(c.k)&&(!c.heavy||st.big<4)&&(st.have.get(c.id)||0)<3&&compatible(c,st);
  const all=ix.base.filter(legal), fresh=all.filter(c=>!recent.has(c.id));
  const pool=fresh.length>=3?fresh:all;
  const roll=RUN.rnd(), rank=st.high>=4?null:roll<.025&&!st.ultra?'u':roll<.15?'s':null;
  const back=open.filter(k=>k!=='m'), slots=[open[0],open[0]==='m'?back[0]:'m',back[1]||'m'];
  for(const [i,k] of slots.entries()){
    const available=pool.filter(c=>!out.includes(c.id));
    let choices=available.filter(c=>c.k===k);
    if(i===2&&rank){
      ix.bonus??=hiPool(f,t).map(id=>ix.add(rec(f,id)));
      const bonus=ix.bonus.filter(c=>c.rank===rank&&legal(c)&&!recent.has(c.id)&&(c.lists||c.direct||c.use));
      if(bonus.length)choices=bonus;
    }
    if(!choices.length)choices=available;
    const played=choices.filter(c=>c.use||c.lists||c.support||c.utility);
    if(played.length&&i<2)choices=played;
    const fits=choices.filter(c=>c.lists||c.direct||c.support);
    if(fits.length&&i<2)choices=fits;
    const pick=weightedCard(choices,c=>{
      const balance=t[0]==='Chaos'&&['LIGHT','DARK'].includes(c.r.a)&&2*(st.tags.get(c.r.a)||0)<st.m?2:1;
      return affinity(c,st)*balance;
    });
    if(pick)out.push(pick.id);
  }
  return out;
}

function offer3(f, run) {
  if(run.start==='draft')return themeOffer(f,themeByName(f,run.theme),run);
  return classicOffer(f,run);
}
function classicOffer(f, run) {
  const have = new Map(); for (const id of run.deck.main) have.set(id, (have.get(id) || 0) + 1);
  const pure = run.start === 'pure', t = !pure && themeByName(f, run.theme), use = useOf(f), ok = (pure ? startPool(f).map(r => String(r.id)).filter(id => use.has(id)) : draftPool(f, t)).filter(id => (have.get(id) || 0) < 3), out = [];   // Pure draft (Zack, 2026-12-13): every Common and Rare of the format
  /* a balanced deck (Zack, 2026-12-13: "rough ratio for most decks should be 20/10/10... just need to give players the ability to get here"; "tributes in with monsters too"):
     each offer leads with what the deck is furthest short of (20 monsters, 10 Spells, 10 Traps), so a player can always reach that mix; a kind past its cap
     (24 monsters, 14 Spells, 14 Traps) stops showing. About 1 monster offer in 4 is a Tribute monster (Level 5+) until the deck has 4. */
  const isM = id => mon(rec(f, id)), kOf = id => { const r = rec(f, id) || {}; return mon(r) ? 'm' : r.k === 'trap' ? 't' : 's'; }, isTrib = id => isM(id) && (rec(f, id).lv || 0) >= 5;
  const cnt = { m: 0, s: 0, t: 0 }; for (const id of run.deck.main) cnt[kOf(id)]++; const nm = cnt.m, nst = cnt.s + cnt.t, nTrib = run.deck.main.filter(isTrib).length;
  const sc = (run.dn || RUN.MAIN) / RUN.MAIN, GOAL = { m: 20 * sc, s: 10 * sc, t: 10 * sc }, CAP = { m: Math.round(24 * sc), s: Math.round(14 * sc), t: Math.round(14 * sc) };
  /* fewer repeats (Zack, 2026-12-13: "a lot of the same cards in here over and over"): staples still come up more, but only up to 3 times as often, a card you
     already hold comes up less for each copy, and nothing offered in the last 3 offers comes back */
  const recent = new Set(); for (let k = Math.max(0, run.deck.main.length - 3); k < run.deck.main.length; k++) for (const id of run.pend['draft:' + k] || []) recent.add(id);
  const wsh = a => a.map(id => [id, Math.pow(Math.random(), 1 / ((1 + Math.min(2, (use.get(id) || 0) / 3)) / (1 + 2 * (have.get(id) || 0))))]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  const fresh = ok.filter(id => !recent.has(id)), pool = fresh.length >= 12 ? fresh : ok, open = k => cnt[k] < CAP[k];
  const by = { m: wsh(pool.filter(id => kOf(id) === 'm')), s: wsh(pool.filter(id => kOf(id) === 's')), t: wsh(pool.filter(id => kOf(id) === 't')) };
  if (nTrib < 4 && Math.random() < 0.25) { const tr = by.m.filter(isTrib); if (tr.length) by.m = [tr[0], ...by.m.filter(id => id !== tr[0])]; }
  /* after 8 picks, the monster offered fits the Type you draft most, so a pile turns into a deck */
  if (run.deck.main.length >= 8) { const tc = new Map(); for (const id of run.deck.main) { const r = rec(f, id); if (mon(r) && r.r) tc.set(r.r, (tc.get(r.r) || 0) + 1); }
    const top = [...tc].sort((a, b) => b[1] - a[1])[0], fit = top && by.m.find(id => (rec(f, id) || {}).r === top[0]); if (fit) by.m = [fit, ...by.m.filter(id => id !== fit)]; }
  const order = ['m', 's', 't'].filter(open).sort((a, b) => (cnt[a] / GOAL[a]) - (cnt[b] / GOAL[b]));
  /* three slots: the kind furthest behind, then a monster and a Spell or Trap, so a monster shows about half the time, like a 20 · 10 · 10 deck */
  const st = order.filter(k => k !== 'm'), plan = !open('m') ? [st[0], st[1] || st[0], st[0]] : order[0] === 'm' ? ['m', 'm', st[0] || 'm'] : [st[0], 'm', st[1] || 'm'];
  for (const k of plan) { const id = k && (by[k] || []).find(id => !out.includes(id)); if (id) out.push(id); }
  for (const k of order) for (const id of by[k]) { if (out.length >= 3) break; if (!out.includes(id)) out.push(id); }
  /* a chance at a bigger pull (Zack, 2026-12-13: "draft needs to have some chance of higher rarities too"): about 1 pick in 8 swaps one card for a Super Rare,
     1 in 40 for an Ultra Rare; 4 of them at most per deck, 1 Ultra. The roll is kept with the offer (rollOnce), so leaving never rerolls it. */
  const hi = run.deck.main.filter(id => RORD[rarityOf(f, id)] >= 2), nU = hi.filter(id => rarityOf(f, id) === 'u').length, x = Math.random();
  const want = hi.length >= 4 ? null : x < 0.025 && !nU ? 'u' : x < 0.15 ? 's' : null;
  if (want) { const c = RUN.shuffle(hiPool(f, t).filter(id => rarityOf(f, id) === want && (have.get(id) || 0) < 3 && !out.includes(id)));
    if (c.length) { const i = Math.max(0, out.findIndex(id => kOf(id) === kOf(c[0]))); out[i] = c[0]; } }
  return RUN.shuffle(out);
}
/* Super and Ultra Rares a draft can offer: the theme's own cards and any-deck staples (Pure draft: the whole format); never limited, Extra or Ritual */
const HICACHE = new Map();
function hiPool(f, t) { const key = f + ':' + (t ? t[0] : 'pure'); if (HICACHE.has(key)) return HICACHE.get(key);
  const [, , , test, , decks] = t || [], inDecks = new Set(); if (decks) for (const d of G.FM[f].decks) if (decks.test(d.name)) for (const id of d.main) inDecks.add(String(id));
  const out = G.FM[f].cards.filter(r => r && !r.cl && G.playable(f, r.id) && G.LIMIT(r) === 3 && !G.isExtraK(r) && r.k !== 'token' && !isRit(r) && RORD[rarityOf(f, r.id)] >= 2
    && (!t || inDecks.has(String(r.id)) || (test && test(r)) || anyDeck(r))).map(r => String(r.id));
  if (G.cardsReady()) HICACHE.set(key, out); return out; }

/* ---------- the run's duels ---------- */
const CAST = () => self.GAUNTLET_CAST || [];
const castOf = (run, stop) => run.rn ? (pairAt(run, stop), RC.person(run, stop)) : CAST()[RUN.way(run)[stop].d];
/* the Road to Nationals: the two people at a duel, rolled once. A random deck is as strong as its stage: the format's top tier only from the Nationals, the
   tier under it from the Regionals. What the computer really plays is then matched to your deck by the same rules as everybody else's (buildOpp) */
function pairAt(run, i) { const st = RUN.way(run)[i]; if (!run.rn || !st || st.d !== -1) return null;
  return RUN.rollOnce(run, 'pair:' + i, () => { const f = run.fmt, top = (TIERS[f] || []).length - 1, cap = Math.max(0, top - 2 + st.stage);
    const ok = G.FM[f].decks.filter(d => d.main && d.main.length >= RUN.MAIN && d.main.filter(id => isLock(f, id)).length < 4 && d.main.every(id => G.playable(f, String(id)))), low = ok.filter(d => tierIx(f, d) <= cap);
    return RC.rollPair(run, i, (low.length >= 8 ? low : ok).map(d => d.name)); }); }
const oppKey = (run, stop) => 'opp:' + stop + (RUN.pairOf(run, stop) ? '.' + (RUN.sideAt(run, stop) ?? 0) : '');
const seatOf = (run, stop) => { const d = RUN.way(run)[stop].d, p = RUN.pairOf(run, stop); return p ? p.ids[RUN.sideAt(run, stop) ?? 0] : d || 0; };   // a number that is the same for one person, to spread the starters and themes
const levelOf = RUN.levelOf;
function castDeck(run, stop) { const c = castOf(run, stop), d = G.FM[run.fmt].decks.find(x => x.name === c.deck[run.fmt]); return d && { name: d.name, main: d.main.map(String), extra: (d.extra || []).map(String) }; }
/* ---------- opponents match your start, then climb (Zack, 2026-12-15: "dynamically scales based on the mode that you select... later opponents are still
   challenging... if we do offer the option to bring your own deck, then opponents have full decks as well"; spec notes/sessions/game-design/specs/gauntlet-scaling.md 1-3).
   Starter runs meet starter decks, draft runs meet drafted decks of the duelist's style, Bring your own deck meets the full lists. Each stop has a power
   target against your starting deck (Locals 90%, its boss 100%, Regionals 105%, its boss 115%, Nationals 120%, the final boss 130%), reached with
   upgrades from the duelist's own deck first, then the format's staples, under a cap on Ultra Rares per stage. Built once, the first time the run
   needs it, and saved in run.pend (rollOnce), so a reload, the Scout and the prize all see the same list. Every format runs the same code. */
const PVAL = { c: 1, r: 2, s: 3, u: 4 };
const cardPow = (f, id) => G.draftTiers(f).tier.has(String(id)) ? PVAL[rarityOf(f, id)] : 0.5;
const deckPow = (f, main) => main.reduce((a, id) => a + cardPow(f, id), 0);
const TSTEP = [0.9, 1.0, 1.05, 1.15, 1.2, 1.3], NSTEP = [0, 0, 1, 2, 2, 2, 3, 4, 4, 5];   // by duel number 1 to 10
function oppStep(run, stop) { const st = RUN.way(run)[stop]; let k = NSTEP[(st.n || 1) - 1] || 0;
  if (run.mode === 'hardcore') k++; k += run.heat || 0;
  if (RUN.tough(run)) k += 1 + (st.stage === 2 ? 1 : 0);   // Advanced: stronger decks (a player's report, 2026-12-25: too easy on the hardest settings)
  if (!st.boss && run.lives < (run.mode === 'hardcore' ? 1 : 3)) k--;   // catch-up: after a lost life the next regular opponent drops one step
  k = Math.max(0, k); return k < TSTEP.length ? TSTEP[k] : TSTEP[TSTEP.length - 1] + 0.1 * (k - TSTEP.length + 1); }
/* the Road to Nationals: the difficulty sets the decks as well as the computer (Zack, 2026-12-28). Against your starting deck, duel 1 to the final boss:
   Beginner 80% to 110%, Intermediate 90% to 130%, Advanced 100% to 150%, Tournament 105% to 165%. Runs of the old Gauntlet keep their own */
const deckAim = (run, stop) => { const x = oppStep(run, stop); return !run.rn ? x : run.level === 'beginner' ? .8 + (x - .9) * .75 : run.level === 'tournament' ? 1.05 + (x - 1) * 1.2 : x; };
const tierBy = run => !run.rn ? RUN.tough(run) ? 1 : 0 : ({ beginner: -2, advanced: 1, tournament: 2 })[run.level] || 0;
const urCap = st => [0, 2, 4][st.stage] + (st.boss ? 1 : 0);
const kindOf = (f, id) => { const r = rec(f, id) || {}; return mon(r) ? 'm' : 'st'; };
function styleTheme(run, stop) { const f = run.fmt, dn = castOf(run, stop).deck[f] || '', ts = themesFor(f);
  return ts.find(t => t[5] && t[5].test(dn)) || ts[seatOf(run, stop) % Math.max(1, ts.length)]; }
/* a drafted 40 for the computer: the theme's 20-card core, then picks from the same pool the player drafts from, toward 20 monsters, 10 Spells, 10 Traps */
function cpuDraft(f, t, pure) {
  const main = pure ? [] : buildCore(f, t), use = useOf(f), have = new Map(); for (const id of main) have.set(id, (have.get(id) || 0) + 1);
  const pool = (pure ? startPool(f).map(r => String(r.id)).filter(id => use.has(id)) : draftPool(f, t)).filter(id => !RELQ.includes(id));
  const kk = id => { const r = rec(f, id) || {}; return mon(r) ? 'm' : r.k === 'trap' ? 't' : 's'; }, GOAL = { m: 20, s: 10, t: 10 }, cnt = { m: 0, s: 0, t: 0 }; for (const id of main) cnt[kk(id)]++;
  for (let guard = 0; main.length < RUN.MAIN && guard < 400; guard++) {
    const want = ['m', 's', 't'].sort((a, b) => cnt[a] / GOAL[a] - cnt[b] / GOAL[b]);
    const c = pool.filter(id => (have.get(id) || 0) < Math.min(3, G.LIMIT(rec(f, id)) || 0)), byK = want.map(k => c.filter(id => kk(id) === k)).find(a => a.length);
    if (!byK) break; const id = byK.map(id => [id, Math.pow(RUN.rnd(), 1 / (cardPow(f, id) + (use.get(id) || 0) / 4))]).sort((a, b) => b[1] - a[1])[0][0];
    main.push(id); have.set(id, (have.get(id) || 0) + 1); cnt[kk(id)]++; }
  return main;
}
/* move a deck toward its power target: swap its weakest card for a stronger one of the same kind (upgrades), or its strongest for a Common (a softer Locals deck) */
function tune(run, stop, main, ups) {
  const f = run.fmt, st = RUN.way(run)[stop], tgt = (run.p0 || deckPow(f, main)) * deckAim(run, stop) * Math.max(1, main.length / RUN.MAIN), lim = id => Math.min(3, G.LIMIT(rec(f, id)) || 0), n0 = main.filter(id => rarityOf(f, id) === 'u').length, hard = run.rn && RUN.tough(run),
    cap = Math.max(urCap(st) + (RUN.tough(run) ? 1 + st.stage : 0) + (hard && run.level === 'tournament' ? 1 : 0), hard ? n0 + 2 + 3 * st.stage + (run.level === 'tournament' ? 3 : 0) : 0);   // the later formats' decks hold many Ultra Rares, and the harder levels keep them
  const n = id => main.filter(x => x === id).length, urs = () => main.filter(id => rarityOf(f, id) === 'u').length;
  const low = startPool(f).map(r => String(r.id)).filter(id => rarityOf(f, id) === 'c' && useOf(f).has(id));
  const down = test => { for (let g = 0; g < 80 && test(); g++) {   // swap the strongest card (an Ultra Rare first while over the cap) for a Common of its kind
    const hi = main.slice().sort((a, b) => (urs() > cap ? (rarityOf(f, b) === 'u') - (rarityOf(f, a) === 'u') : 0) || cardPow(f, b) - cardPow(f, a))[0], dn = RUN.shuffle(low).find(id => kindOf(f, id) === kindOf(f, hi) && n(id) < lim(id));
    if (!dn || cardPow(f, hi) <= cardPow(f, dn)) break; main[main.indexOf(hi)] = dn; } };
  down(() => urs() > cap);
  for (let g = 0; g < 120 && deckPow(f, main) < tgt; g++) {
    const up = ups.find(id => n(id) < lim(id) && (rarityOf(f, id) !== 'u' || urs() < cap) && main.some(x => kindOf(f, x) === kindOf(f, id) && cardPow(f, x) < cardPow(f, id)));
    if (!up) break; const out = main.filter(x => kindOf(f, x) === kindOf(f, up)).sort((a, b) => cardPow(f, a) - cardPow(f, b))[0]; main[main.indexOf(out)] = up; }
  down(() => deckPow(f, main) > tgt * 1.06);
  return main;
}
/* your own deck (spec 5b, Zack 2026-12-15): every duelist plays a full prebuilt deck matched to your deck's strength by deck tier
   ("casual deck: Rogue early, top decks only at bosses; top-tier deck: top decks from Regionals"). Your deck's tier is the tier of the prebuilt
   it shares most cards with (60%+), else the tier whose decks score closest to it. Opponents sit one tier above it at the Locals and climb a tier
   a stage; bosses go one higher; only bosses bring top decks before the Nationals, unless your deck is top tier itself. Hardcore and heat add
   a tier, a lost life takes one off the next regular duel. The duelist's own deck is used when it is in that tier; no deck twice in a run. */
const TIERS = { tengu:['Community','Competitive'], redu:['Rogue','Competitive','Top 5'], hat:['Rogue','Competitive','Top 5'], goat: ['D', 'C', 'B', 'A', 'T'], edison: ['Starter', 'Casual', 'Rogue', 'Competitive', 'Top 5'], pc: ['Starter', 'Casual', 'Rogue', 'Competitive', 'Top 5'] };
const perForty = (f, main) => main.length ? deckPow(f, main) * RUN.MAIN / main.length : 0;
const tierIx = (f, d) => (TIERS[f] || []).indexOf(d.balanceTier || d.tier);
function ownTier(run) {
  if (run.ownTier != null) return run.ownTier;
  const f = run.fmt, mine = run.deck.main.map(String), ds = G.FM[f].decks.filter(d => d.main && d.main.length >= RUN.MAIN && tierIx(f, d) >= 0);
  const share = d => { const left = [...mine]; let n = 0; for (const id of d.main.map(String)) { const i = left.indexOf(id); if (i >= 0) { n++; left.splice(i, 1); } } return n / mine.length; };
  const best = ds.map(d => [share(d), d]).sort((a, b) => b[0] - a[0])[0];
  let t;
  if (best && best[0] >= 0.6) t = tierIx(f, best[1]);
  else { const p = perForty(f, mine), med = (TIERS[f] || []).map((_, i) => { const v = ds.filter(d => tierIx(f, d) === i).map(d => perForty(f, d.main.map(String))).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; });
    t = med.reduce((bi, v, i) => v != null && (bi < 0 || Math.abs(v - p) < Math.abs(med[bi] - p)) ? i : bi, -1); }
  run.ownTier = Math.max(0, t); RUN.save(run); return run.ownTier;
}
function ownOpp(run, stop, full) {
  const f = run.fmt, st = RUN.way(run)[stop], top = (TIERS[f] || []).length - 1, base = ownTier(run);
  let k = base + 1 + st.stage + (st.boss ? 1 : 0) + (run.mode === 'hardcore' ? 1 : 0) + (run.heat || 0) + tierBy(run);
  if (!st.boss && run.lives < (run.mode === 'hardcore' ? 1 : 3)) k--;
  const lv = run.rn ? run.level : '';   // the Road to Nationals: Beginner meets top decks only at bosses, Tournament from duel 1
  if (!st.boss && lv !== 'tournament' && (lv === 'beginner' || st.stage === 0 || (st.stage === 1 && base < top))) k = Math.min(k, top - 1);   // regular duels: top decks from the Regionals for a top deck, the Nationals for the rest
  k = Math.max(0, Math.min(top, k));
  const used = new Set(Object.keys(run.pend).filter(x => /^opp:/.test(x) && x !== oppKey(run, stop)).map(x => run.pend[x] && run.pend[x].name));
  const ok = d => d && d.main && d.main.length >= RUN.MAIN && !used.has(d.name) && d.main.filter(id => isLock(f, id)).length < 4 && d.main.every(id => G.playable(f, String(id)));   // a list built on floodgates is not picked (noLocks)
  const fd = G.FM[f].decks.find(d => d.name === full.name);
  if (fd && ok(fd) && tierIx(f, fd) === k) return { ...full, built: 'own', tier: fd.tier };
  const fresh = G.FM[f].decks.filter(d => ok(d) && tierIx(f, d) === k), again = G.FM[f].decks.filter(d => d.main && d.main.length >= RUN.MAIN && tierIx(f, d) === k && d.main.every(id => G.playable(f, String(id))));
  if (!fresh.length && again.length) { const d = RUN.pick(again); return { name: d.name, main: d.main.map(String), extra: (d.extra || []).map(String), built: 'own', tier: d.tier }; }   // a tier ran out: a deck again before a weaker tier
  for (let dk = 0; dk <= top; dk++) for (const t of dk ? [k - dk, k + dk] : [k]) {   // the nearest tier with an unused deck, weaker first
    const pool = G.FM[f].decks.filter(d => ok(d) && tierIx(f, d) === t); if (!pool.length) continue;
    const d = RUN.pick(pool); return { name: d.name, main: d.main.map(String), extra: (d.extra || []).map(String), built: 'own', tier: d.tier }; }
  return full;
}
function buildOpp(run, stop) {
  const f = run.fmt, st = RUN.way(run)[stop], c = castOf(run, stop), full = castDeck(run, stop);
  if (!full) return full;
  if (run.start === 'own') return ownOpp(run, stop, full);   // Bring your own deck: full decks matched to your deck's power (spec 5b)
  if (run.p0 == null) { run.p0 = (run.deck.main.length > RUN.MAIN ? perForty(f, run.deck.main) : deckPow(f, run.deck.main)) || 60;   /* a 50-card Starter Deck counts as its average 40 */ }
  let base, extra;
  if (run.start === 'starter') { const ss = (run.rn ? roadStarters : startersFor)(f).filter(d => d.name !== run.theme), d = ss.length ? ss[seatOf(run, stop) % ss.length] : null;
    base = d ? d.main.map(String) : cpuDraft(f, styleTheme(run, stop)); extra = d ? (d.extra || []).map(String) : full.extra; }
  else { base = cpuDraft(f, styleTheme(run, stop), run.start === 'pure'); extra = full.extra; }
  /* upgrades: the duelist's own full list first (strongest first), then the format's Super and Ultra Rares */
  const own = [...new Set(full.main)].filter(id => !G.isExtraK(rec(f, id) || {}) && !isRit(rec(f, id))).sort((a, b) => cardPow(f, b) - cardPow(f, a));
  const main = tune(run, stop, base, [...own, ...hiPool(f, null).filter(id => !own.includes(id)).sort((a, b) => cardPow(f, b) - cardPow(f, a))]);
  /* Extra Deck parity: as deep as yours at the Locals (none while yours is empty), 8 at Regionals, the whole list at Nationals */
  const pe = (run.deck.extra || []).length, nx = st.stage === 0 ? Math.min(pe, 8) : st.stage === 1 ? Math.max(pe, 8) : 15;
  return { name: full.name, main, extra: extra.slice(0, nx), built: run.start };
}
/* No floodgates on the other side (a player's report, 2026-12-24: "Gotta get rid of floodgates in gauntlet, really makes playing against the computer
   extremely annoying"): the face-up Spells and Traps that lock you out of attacking, summoning or using effects. Every opponent's copies become the
   closest card in strength of the same kind. Your own deck, the prizes and duels outside the Gauntlet are left alone. Necrovalley and Zombie World
   stay: they are the center of their own decks. */
const LOCKS = new Set(['Gravity Bind', 'Level Limit - Area B', 'Messenger of Peace', 'Wall of Revealing Light', "Nightmare's Steelcage", 'Skill Drain', 'Royal Oppression', 'Royal Decree', "Vanity's Emptiness",
  'Macro Cosmos', 'Dimensional Fissure', 'Mask of Restrict', 'Rivalry of Warlords', 'Gozen Match', 'Prohibition', 'Imperial Iron Wall', 'Light-Imprisoning Mirror', 'Shadow-Imprisoning Mirror',
  'Kaiser Colosseum', 'Summon Limit', 'Chain Energy', 'Xing Zhen Hu', 'Spatial Collapse', 'Fairy Box', 'Dark Door, The', 'The Dark Door', 'Deck Lockdown', 'Mistake', 'Soul Drain']);
const isLock = (f, id) => LOCKS.has((rec(f, id) || {}).n);
function noLocks(f, d) {
  if (!d || !d.main || !d.main.some(id => isLock(f, id))) return d;
  const main = d.main.map(String), lim = id => Math.min(3, G.LIMIT(rec(f, id)) || 0), n = id => main.filter(x => x === id).length;
  const pool = [...useOf(f).keys()].map(String).filter(id => { const r = rec(f, id); return r && !r.cl && !mon(r) && !isRit(r) && !isLock(f, id) && anyDeck(r) && G.playable(f, r.id); });
  main.forEach((id, i) => { if (!isLock(f, id)) return; const k = rec(f, id).k, w = cardPow(f, id);
    const to = pool.filter(x => rec(f, x).k === k && n(x) < lim(x)).sort((a, b) => Math.abs(cardPow(f, a) - w) - Math.abs(cardPow(f, b) - w))[0]; if (to) main[i] = to; });
  return { ...d, main };
}
function cpuDeck(run, stop) { if (RUN.way(run)[stop] && RUN.way(run)[stop].d == null) return null; return RUN.rollOnce(run, oppKey(run, stop), () => noLocks(run.fmt, buildOpp(run, stop))); }
/* Rarity cap by stage: Locals Rare, Regionals Super Rare, Nationals and bosses Ultra Rare. */
// Keep the opponent's ace and flexible card. Use one slot for the build when possible.
function prizeFit(run, cap, has, opponent) {
  const f = run.fmt, t = themeByName(f, run.theme);
  const counts = new Map();
  for (const id of [...run.deck.main, ...(run.side || []), ...(run.binder || [])].map(String)) counts.set(id, (counts.get(id) || 0) + 1);
  const families = ['Gladiator Beast ', 'Blackwing - ', 'Elemental HERO ', 'Six Samurai', 'Lightsworn', "Gravekeeper's "];
  const names = run.deck.main.map(id => rec(f,id)?.n || '');
  const family = families.find(n => names.filter(x => x.includes(n)).length >= 3);
  // Unthemed builds can reinforce a monster they already play.
  if (!family && !t) {
    const options = [...new Set(run.deck.main.map(String))].filter(id => {
      const r = rec(f,id);
      return r && mon(r) && !isRit(r) && !has(id) && counts.get(id) < limOf(run,r) &&
        G.playable(f,r.id) && RORD[rarityOf(f,id)] <= cap;
    });
    return options.length ? RUN.pick(options) : null;
  }
  const candidates = (family ? G.FM[f].cards : themeParts(f,t).mons).filter(r => {
    if (!r || r.cl || !mon(r) || (family ? !r.n.includes(family) : !t[3](r))) return false;
    const id = String(r.id);
    return !has(id) && !G.isExtraK(r) && !isRit(r) && G.playable(f,r.id) &&
      (counts.get(id) || 0) < limOf(run,r) && RORD[rarityOf(f,id)] <= cap;
  }).map(r => String(r.id));
  const shared = candidates.filter(id => opponent.includes(id));
  if (candidates.length) return RUN.pick(shared.length ? shared : candidates);
}
// The Extra Deck cards the player's cards can Summon and that they don't have yet, up to a rarity, without the weak Fusions that have no effect (a player's report, 2026-12-25)
function extraFits(run, cap, own) {   // own: only the 40 cards you kept, not the Side Deck and Binder
  const f = run.fmt; if (run.start === 'own' || run.deck.extra.length >= 15) return [];
  const main = [...run.deck.main, ...(own ? [] : [...run.side, ...run.binder])].map(id => rec(f, id)), n = id =>   // the Side Deck and Binder count: a Structure Deck's Tuner starts in the Binder
    [...run.deck.extra, ...run.side, ...run.binder].filter(x => String(x) === id).length;
  return G.FM[f].cards.filter(r => r && !r.cl && G.isExtraK(r) && (/Effect/.test(r.ab || '') || +(r.atk || 0) >= 2000) && G.playable(f, r.id) && RORD[rarityOf(f, r.id)] <= cap && n(String(r.id)) < Math.min(1, G.LIMIT(r)) && canMake(r, main)).map(r => String(r.id));
}
// one of them for the prize row: from the opponent's own Extra Deck first, then one real deck lists play, then any
function extraPrize(run, cap, opp) {
  const f = run.fmt, fits = extraFits(run, cap), theirs = fits.filter(id => (opp.extra || []).map(String).includes(id)), played = fits.filter(id => G.draftTiers(f).tier.has(id));
  const from = [theirs, played, fits].find(a => a.length); return from ? RUN.pick(from) : null;
}
function prizeOffer(run, stop) {
  const f = run.fmt, st = RUN.way(run)[stop], c = castOf(run, stop), d = cpuDeck(run, stop), cap = st.boss || st.stage === 2 ? 3 : st.stage === 1 ? 2 : 1;
  const cnt = new Map(); for (const id of [...run.deck.main,...(run.side || [])].map(String)) cnt.set(id, (cnt.get(id) || 0) + 1);
  const ids = [...new Set(d.main.map(String))].filter(id => { const r = rec(f, id); return r && (!isRit(r) || RELQ.includes(String(id))) && !G.isExtraK(r) && limOf(run, r) > (cnt.get(id) || 0) && RORD[rarityOf(f, id)] <= cap; });
  /* every run rolls fresh (Zack, 2026-12-12): any eligible card of the deck within the stage's cap, crypto random, saved by rollOnce;
     a deck with fewer than 8 eligible cards is topped up with fit-any-deck Spells and Traps of the format within the cap */
  if (ids.length < 8) for (const id of RUN.shuffle(G.FM[f].cards.filter(r => r && !r.cl && !isRit(r) && G.playable(f, r.id) && !G.isExtraK(r) && anyDeck(r) && RORD[rarityOf(f, r.id)] <= cap && limOf(run, r) > (cnt.get(String(r.id)) || 0)).map(r => String(r.id)))) { if (ids.length >= 8) break; if (!ids.includes(id)) ids.push(id); }
  const ms = ids.filter(id => mon(rec(f, id))), any = ids.filter(id => anyDeck(rec(f, id))), out = [], has = id => out.some(o => o[0] === id);
  const ace = st.boss && c.ace && d.main.map(String).includes(String(c.ace)) && ids.includes(String(c.ace)) ? String(c.ace) : null;
  if (ace) out.push([ace, 'ace']);
  if (!out.length && ms.length) out.push([RUN.pick(ms)]);
  const sp = any.filter(x => !has(x)); if (sp.length) out.push([RUN.pick(sp), 'any']);
  const fit = prizeFit(run, cap, has, ids);
  if (fit) out.push([fit, 'fit']);
  if (RUN.hasUpgrade(run,'specialist')) {
    const copies=[...new Set(run.deck.main.map(String))].filter(id=>
      !has(id) && rec(f,id) && (cnt.get(id)||0)<limOf(run,rec(f,id)) && G.playable(f,id));
    const second=prizeFit(run,3,has,ids)||(copies.length?RUN.pick(copies):null);
    if(second) out.push([second,'fit']);
  }
  const count=3+Number(RUN.hasUpgrade(run,'collector'))+Number(RUN.hasUpgrade(run,'specialist'));
  for (const id of RUN.shuffle(ids)) { if (out.length >= count) break; if (!has(id)) out.push([id]); }
  /* an Extra Deck card the deck can Summon joins the row after every win; with both bigger-row upgrades it takes the place of a random card */
  const ex = extraPrize(run, cap, d);
  if (ex) { let free = -1; if (out.length >= 5) out.forEach((o, i) => { if (!o[1]) free = i; }); if (free >= 0) out.splice(free, 1); out.push([ex, 'extra']); }
  return out.map(([id, fl]) => ({ id, r: rarityOf(f, id), fl: fl || null }));
}
/* ---------- power-ups and curses in duels (Arcade revamp, v1.96; spec gauntlet-gameplay.md section 5) ----------
   run.bag holds the power-ups (RUN.POWERUPS). On the duel intro the player turns on any of them, one of each kind (run.use, kept on the run so a
   reload keeps the choice). Starting the duel takes each one out of the bag and records what this duel plays with (run.fx). run.curses are on
   the next duel only: they apply at its start and are cleared when it ends. The Credit magnet stays armed (run.magnet) for its remaining wins. */
const PU_ORDER = ['peek', 'head', 'short', 'lp', 'mull', 'magnet'];
const bagOf = run => PU_ORDER.filter(k => RUN.POWERUPS[k] && ((run.bag || {})[k] || 0) > 0);
const puOn = run => (run.use && run.use.stop === run.stop ? run.use.k.filter(k => ((run.bag || {})[k] || 0) > 0) : []);
const cursesOf = run => (run.curses || []).filter(k => RUN.CURSES[k]);
const nextDuelAt = run => { for (let i = run.stop; i < RUN.way(run).length; i++) if (RUN.way(run)[i].d != null) return i; return -1; };
function toggleUse(run, k) { if (RUN.remaining(run,k)||!((run.bag || {})[k] > 0)) return; const u = puOn(run); run.use = { stop: run.stop, k: u.includes(k) ? u.filter(x => x !== k) : [...u, k] }; RUN.save(run); }
/* what a duel starts with: the stop's twist first, then power-ups and curses on top. Each seat is [you, opponent]. */
function duelFx(tw, on, curses) {
  const has = k => on.includes(k), cur = k => curses.includes(k);
  const lpp = tw && tw.lpp ? [...tw.lpp] : [8000, 8000], hand0 = tw && tw.hand0 ? [...tw.hand0] : [5, 5];
  if (has('lp')) lpp[0] += 1000; if (cur('opplp')) lpp[1] += 1000;
  if (has('head')) hand0[0] += 1; if (cur('me4')) hand0[0] -= 1; if (has('short')) hand0[1] -= 1; if (cur('opp6')) hand0[1] += 1;
  const lpOn = !!(tw && tw.lpp) || has('lp') || cur('opplp'), hOn = !!(tw && tw.hand0) || has('head') || has('short') || cur('me4') || cur('opp6');
  return { ...(lpOn ? { lpp } : {}), ...(hOn ? { hand0: hand0.map(n => Math.max(1, n)) } : {}), ...(has('peek') ? { peek: [1, 0] } : {}), ...(has('mull') ? { mull: 1 } : {}),
    ...(cur('theydisc') || cur('theypeek') ? { disc: [0, 2 + Math.floor(RUN.rnd() * 5)] } : {}) };   // the random-discard curse lands on a random turn, 2 to 6 (an old saved Peek curse plays as this one)
}
/* a card bought as a Power card skips the banlist for this run (Zack: "we should give them the option"): 3 copies, Forbidden and Limited included */
const limOf = (run, r) => r && RUN.isPower(run, r.id) ? 3 : G.LIMIT(r);
function ticketsFor(run, stop, x) {
  const st = RUN.way(run)[stop], twk = RUN.twistOf(run, stop), base = st.boss ? RUN.TICKETS.boss : twk ? RUN.TICKETS.twist : RUN.TICKETS.win;
  const lines = [['swords', st.boss ? 'Boss win' : twk ? 'Twist duel win' : 'Win', base]];
  if (x.turns < 8) lines.push(['timer', `Fast win (${x.turns} turns)`, RUN.TICKETS.fast]);
  if (!x.hints) lines.push(['bulboff', 'No Hints used', RUN.TICKETS.noHints]);
  const sum = Math.round(lines.reduce((a, l) => a + l[2], 0) * (run.mode === 'hardcore' ? RUN.TICKETS.hardcore : 1));
  if (run.magnet || puOn(run).includes('magnet')) { lines.push(['magnet', 'Credit magnet (double)', sum]); return { lines, sum: sum * 2, magnet: true }; }   // the next win pays double, then it's used up
  return { lines, sum };
}

/* ---------- frame pieces (the mock-up's) ---------- */
/* the setup and draft screens sit on Retro City itself (Zack, 2026-12-13: "the background of draft/menu should be a retro city background") */
/* a draft goes to 48, then you cut to 40 (Zack, 2026-12-13: "there needs to be more than 40 cards so you can cut down. prob 48 or so"); older runs drafted to 40 */
const DN = run => run.dn || RUN.MAIN, drafting = run => !run.cut && !run.drafted && !(run.stop > 0) && !Object.keys(run.done || {}).length && run.deck.main.length < DN(run);   /* run.drafted: after cutting 48 to 40 the deck is under DN again, and every reload sent the player back into the draft (2026-12-15 playtest) */
/* the Extra Deck round (a player's idea, 2026-12-26): after a Theme or Pure draft is cut to 40, up to 3 more picks of cards those 40 can Summon.
   run.xd counts the picks made and run.xn how many there are; both are gone once the round ends, and a deck that can't Summon anything skips the round. */
const XN = 3, xding = run => !!run && run.xd != null && !drafting(run) && !run.cut, picking = run => !!run && (drafting(run) || xding(run)), pickKey = run => 'draft:' + (xding(run) ? 'x' + run.xd : run.deck.main.length);
function extraOffer(run) {
  const seen = new Set(); for (let i = 0; i < run.xd; i++) for (const id of run.pend['draft:x' + i] || []) seen.add(id);
  const tier = G.draftTiers(run.fmt).tier, fits = RUN.shuffle(extraFits(run, 2, true)), by = fn => fits.filter(fn);   // new cards first, and those real deck lists play before the rest
  return [...by(id => !seen.has(id) && tier.has(id)), ...by(id => !seen.has(id) && !tier.has(id)), ...by(id => seen.has(id))].slice(0, 3);
}
const toRun = run => { delete run.xd; delete run.xn; RUN.save(run); return go('stage', { stg: 0 }); };
const bgCity = (n = 1) => `<div class="bg city"><i style="background-image:url(assets/gauntlet-art/menus/stage${n}-${PHONE() ? 'phone' : 'web'}.png?v=1277&b=1798868486)"></i></div>`;
/* every Gauntlet screen lies over the city map, never blurred card art (Zack, 2026-12-23): the stage the run is on */
const stageNo = run => run ? RUN.way(run)[Math.min(run.stop, RUN.way(run).length - 1)].stage + 1 : 1, bgStage = run => bgCity(stageNo(run));
/* tap to read (a player's idea, 2026-12-23): any card shown big enough to recognize opens the card reader, over the same screen */
const rdA = (f, id) => ` data-rd="${esc(String(id))}" data-rf="${f}" role="button" tabindex="0" aria-label="Read ${esc(NM(f, id))}"`;
const cardH = (f, id, o = {}) => `<div class="cd${o.on ? ' on' : ''}${o.cut ? ' cut' : ''}"${o.a ? ` data-a="${o.a}" data-read="${esc(String(id))}"` : o.rd ? rdA(f, id) : ''}${o.w ? ` style="width:${o.w}px"` : ''} title="${esc(NM(f, id))}">${o.flag || ''}<img src="${IMG(id)}" alt="${esc(NM(f, id))}">${o.cut ? `<span class="cutt">${I('cut')}Cut</span>` : ''}${o.r ? `<span class="rar ${o.r}">${RN[o.r]}</span>` : ''}${o.name ? `<div class="cn">${esc(NM(f, id))}</div>` : ''}</div>`;
const flagOf = k => k === 'fit' ? `<span class="flag any">${I('layers')}Deck fit</span>` : k === 'ace' ? `<span class="flag ace">${I('crown')}Ace</span>` : k === 'st' ? `<span class="flag st">${I('star')}Staple</span>` : k === 'any' ? `<span class="flag any">${I('layers')}Fits any deck</span>` : '';
const hearts = (n, of = 3) => `<span class="hearts">${Array.from({ length: of }, (_, i) => I('heart', i < n ? '' : 'gone')).join('')}</span>`;
const fmtN = f => (FMTS.find(x => x.k === f) || {}).n || f;
/* the game's own top bar on every Gauntlet screen (Zack, 2026-12-23: "gauntlet should have our header and new header rule"). Its class names aren't the
   Gauntlet's, so it goes in as a marker and barIn() draws it after gcls() has run */
const barMark = o => `<!--gxbar${encodeURIComponent(JSON.stringify(o))}-->`;
const barIn = h => h.replace(/<!--gxbar(.*?)-->/g, (m, o) => self.lrBar(JSON.parse(decodeURIComponent(o))));
const keyA = (a, icon, name, txt = '') => `<button type="button" class="tbk${txt ? '' : ' ic'}" data-a="${a}" title="${name}" aria-label="${name}">${I(icon)}${txt}</button>`;
const head = (title, crumbs, opt = {}) => barMark({ title: 'Gauntlet', back: `data-a="${opt.noBack ? 'home' : opt.backA || 'back'}"`,
  mid: opt.run || (opt.giveup ? `<span class="tbg">${keyA('pause', 'pause', 'Pause run', 'Pause run')}${keyA('giveup', 'x', 'Give up run', 'Give up run')}</span>` : '') });
const runbar = run => { const n = Math.max(1, Math.min(10, wonCount(run) + (["prize", "swap", "rewards"].includes(V.scr) ? 0 : 1))); return `<span class="tbChip gxRun"><span>Duel <b>${n}</b> of 10</span><span>${hearts(run.lives, run.mode === 'hardcore' ? 1 : 3)}</span><span>${I('wallet')}<b>${run.tickets}</b> Credits</span></span>`; };
const mtop = (title, o = {}) => barMark({ title: 'Gauntlet', back: `data-a="${o.noBack ? 'home' : o.backA || 'back'}"`, key: o.keys ? `<span class="tbg">${o.keys}</span>` : '' });
const tabSpace = () => '<div data-main-tabs aria-hidden="true"></div>';
const phone = (bg, title, body, btns, o = {}) => { const fh = 88 + (o.tabs ? 58 : 0) + (o.preH || 0);
  return `${bg}${mtop(title, o)}<div class="ms" style="bottom:${fh - 20}px">${body}</div><div class="mfoot${o.pre ? ' tray' : ''}">${o.pre || ''}<div class="mb">${btns}</div>${o.tabs ? tabSpace() : ''}</div>`; };
const wonCount = run => Object.values(run.done || {}).filter(x => x && x.won).length;
const runLine = run => `${LVN[run.level]} · ${run.mode === 'hardcore' ? 'Hardcore' : 'Casual'} · ${run.bo === 3 ? 'Best of 3' : 'Single'}`;
const chipsRun = run => `<span class="chip">${fmtN(run.fmt)}</span><span class="chip">${LVN[run.level]}</span><span class="chip">${I('heart')}${run.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</span><span class="chip">${run.bo === 3 ? 'Best of 3' : 'Single duel'}</span>`;

/* ================= 1. run setup ================= */
// the setup starts on your last choices: after the page was closed it went back to Single duel without saying so (R-2644, 2026-12-26). The format is always yours to pick.
const SETUP_KEY = 'lrplay:gxsetup', SETUP_OK = { level: ['beginner', 'intermediate', 'advanced', ...(ROAD_ON ? ['tournament'] : [])], mode: ['casual', 'hardcore'], bo: [1, 3], start: ['starter', 'draft', 'pure', 'own'] };
function lastSetup() { const s = { level: 'intermediate', mode: 'casual', bo: 1, start: 'draft' }; try { const x = JSON.parse(localStorage.getItem(SETUP_KEY) || '{}'); for (const k in SETUP_OK) if (SETUP_OK[k].includes(x[k])) s[k] = x[k]; } catch (e) { /* storage off */ } return s; }
function keepSetup(s) { try { localStorage.setItem(SETUP_KEY, JSON.stringify({ level: s.level, mode: s.mode, bo: s.bo, start: s.start })); } catch (e) { /* storage off */ } }
function setupScr() {
  const s = V.set || (V.set = { fmt: null, ...lastSetup() }), ready = !!s.fmt, ph = PHONE(); if (s.start === 'sealed') s.start = 'draft';
  const fmt = FMTS.filter(f => G.FM[f.k]).map(f => `<div class="opt fopt${f.k === s.fmt ? ' on' : ''}" data-a="set:fmt:${f.k}"><div class="art" style="background-image:url(${ART(f.art)})"><div class="fn">${f.n}</div></div>${ph ? '' : `<span>${f.line}${RUN.load(f.k) ? ' Run in progress.' : ''}</span>`}<i class="ck">${I('check')}</i></div>`).join('');
  const o = (k, v, b, sub, tag) => `<div class="opt${s[k] === v ? ' on' : ''}" data-a="set:${k}:${v}"><b>${b}</b><span>${sub}</span>${tag ? `<span class="tag">${tag}</span>` : ''}<i class="ck">${I('check')}</i></div>`;
  const diff = [o('level', 'beginner', 'Beginner', ph ? 'New to the game' : 'New to the game. Lots of slips.'), o('level', 'intermediate', 'Intermediate', ph ? 'Knows the basics' : 'Knows the basics, still misplays.'), o('level', 'advanced', 'Advanced', ph ? 'Plays to win' : 'Plays to win. Few mistakes.')].join('');
  const lives = [o('mode', 'casual', 'Casual', ph ? '3 lives' : '3 lives. Lose a duel and keep going.'), o('mode', 'hardcore', 'Hardcore', ph ? 'One loss ends it' : 'One loss ends the run.', '1.5× Credits')].join('');
  const match = [o('bo', 1, 'Single duel', ph ? 'One game' : 'One game decides each duel.'), o('bo', 3, 'Best of 3', ph ? 'First to 2 wins' : 'First to 2 game wins, bosses included.')].join('');
  const start = [o('start', 'starter', 'Starter deck', ph ? 'A ready-made deck' : 'A Structure Deck from the time. See the whole list.'), o('start', 'draft', 'Theme draft', ph ? '20 core + 28 picks' : '20 core cards + 28 picks. Keep 40.'), o('start', 'pure', 'Pure draft', ph ? '48 picks, keep 40' : 'Draft all 48. Keep 40.'), o('start', 'own', 'Your own deck', ph ? 'Common and Rare rewards only' : 'A deck you built. Common and Rare rewards only.')].join('')   /* Sealed is off in the Gauntlet for now (Zack, 2026-12-13: "lets actually axe sealed for now in gauntlet entirely. we can add it later"); its code stays */;   // order: Zack, 2026-12-13
  const bnote = `<div class="note">${I('info')}${s.start === 'pure' ? 'Pick from the whole format, then move 8 to your Side Deck.' : s.start === 'starter' ? 'See each starter list before choosing. Opponents build from starter decks too.' : s.start === 'own' ? '<span><b>Common and Rare rewards only.</b> Boards, the champion badge and better drops need a starter deck or a draft.</span>' : s.start === 'sealed' ? 'Cards you leave out of your deck are gone once the run starts.' : 'Choose a theme, draft to 48, then move 8 to your Side Deck.'}</div>`;
  const note = `<div class="note">${I('info')}Expect a tougher boss duel at the end of each stage.</div>`;
  const bg = bgCity(1);
  if (ph) {
    const sec = (n, t, body, extra = '') => `<div class="msec"><div class="cap"><u>${n}</u>${t}</div>${body}${extra}</div>`;
    const body = sec(1, 'Format', `<div class="ops c2">${fmt}</div>`) + sec(2, 'Difficulty', `<div class="ops c3">${diff}</div>`, note) + sec(3, 'Lives', `<div class="ops c2">${lives}</div>`)
      + sec(4, 'Matches', `<div class="ops c2">${match}</div>`) + sec(5, 'Build your deck', `<div class="ops c2">${start}</div>`, bnote);
    return phone(bg, 'New Gauntlet run', body, ready ? `<div class="k o" data-a="start">${I('swords')}${s.start === 'draft' ? 'Choose theme' : s.start === 'pure' ? 'Begin draft' : 'Choose deck'}</div>` : `<div class="k dis">Pick a format to start</div>`, { tabs: 'Duel' });
  }
  const row = (n, t, sub, cls, body, extra = '') => `<div class="srow"><div class="lab"><span class="n">${n}</span><b>${t}</b><span>${sub}</span></div><div><div class="ops ${cls}">${body}</div>${extra}</div></div>`;
  const go = ready ? `<div class="k o big" data-a="start">${I('swords')}${s.start === 'draft' ? 'Choose theme' : s.start === 'pure' ? 'Begin draft' : 'Choose deck'}</div>` : `<div class="k dis big">Pick a format to start</div>`;
  return `${bg}${head('New Gauntlet run', ['Home', 'Duel', 'Gauntlet'])}<div class="setup"><div class="pl"><div class="rows">
    ${row(1, 'Format', 'One run in progress per format.', 'cf', fmt)}
    ${row(2, 'Difficulty', 'How well the computer plays.', 'c3', diff, note)}
    ${row(3, 'Lives', 'How many losses you can take.', 'c2', lives)}
    ${row(4, 'Matches', 'How each duel is decided.', 'c2', match)}
    ${row(5, 'Build your deck', s.start === 'pure' ? 'No theme, draft it all.' : s.start === 'starter' ? 'You pick a starter deck next.' : s.start === 'own' ? 'You pick a saved deck next.' : s.start === 'sealed' ? 'You pick your packs next.' : 'You pick a theme next.', 'c4', start, bnote)}
    </div></div>
    <div class="side"><div class="pl"><div class="cap">Your run</div><dl class="sum">
      <dt>Format</dt><dd${ready ? '' : ' class="miss"'}>${ready ? fmtN(s.fmt) : 'Pick one'}</dd><dt>Difficulty</dt><dd>${LVN[s.level]}</dd><dt>Lives</dt><dd>${s.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</dd><dt>Matches</dt><dd>${s.bo === 3 ? 'Best of 3' : 'Single duel'}</dd><dt>Build</dt><dd>${s.start === 'own' ? 'Your own deck' : s.start === 'starter' ? 'Starter deck' : s.start === 'sealed' ? 'Sealed' : s.start === 'quick' ? 'Theme, then quick build' : s.start === 'pure' ? 'Pure draft' : 'Theme, then draft'}</dd></dl></div>
      <div class="pl"><div class="cap">Credits you earn</div><div class="tix"><div><b>${I('wallet')}${RUN.TICKETS.win}</b><span>Win</span></div><div><b>${I('wallet')}${RUN.TICKETS.twist}</b><span>Twist duel</span></div><div><b>${I('wallet')}${RUN.TICKETS.boss}</b><span>Boss</span></div></div>
        <div class="note" style="color:var(--mut)">${I('info')}Spend them at shops along the road.</div></div>
      <div class="pl"><div class="cap">How a run works</div><ul class="how"><li>${I('map')}10 duels over 3 stages, one stop at a time.</li><li>${I('layers')}${s.start==='own'?'No prize cards. Bosses give Common and Rare rewards.':'Take a card after each of the first 9 wins.'}</li><li>${I('trophy')}Beat the final boss to win the run.</li></ul></div>
      <div class="go">${go}</div></div></div>`;
}

/* ================= 2. theme pick and its 20-card core ================= */
function themeScr() {
  const s = V.set, f = s.fmt, list = themesFor(f), quick = s.start === 'quick', ph = PHONE();
  /* no theme is selected until you pick one, and its 20 cards get their own screen before the draft on phones and computers (Zack, 2026-12-23) */
  if (!list.some(t => t[0] === V.th)) { V.th = null; V.core = null; V.coreView = false; }
  const th = list.find(t => t[0] === V.th);
  if (th && (!V.core || V.core.th !== V.th)) V.core = { th: V.th, ids: quick ? buildCore(f,th) : ((V.cores??={})[f+":"+V.th]??=themeCore(f,th)) };
  const CORE = th ? V.core.ids.map(id => [id, rarityOf(f, id)]) : [], nR = CORE.filter(x => x[1] === 'r').length;
  const btn = quick ? `${I('zap')}Quick build` : `${I('layers')}Start the draft`;
  const tile = ([n, art, line]) => `<div class="pl ttile${n === V.th ? ' on' : ''}" data-a="th:${n}"><div class="ta" style="background-image:url(${ART(art)})"></div>${n === V.th ? `<i class="ck">${I('check')}</i>` : ''}<div class="tt"><b>${n}</b><span>${line}</span></div></div>`;
  const mini = ([id, r]) => `<div class="mc ${r}"${rdA(f, id)}><img src="${IMG(id)}" alt="${esc(NM(f, id))}"></div>`;
  const legend = `<div class="leg"><span><i class="c"></i>${CORE.length - nR} Common</span><span><i class="r"></i>${nR} Rare</span></div>`;
  const next = quick ? 'The game fills the other 20 cards. Then your first duel.' : 'Pick 28 more, then move 8 to your Side Deck.';
  const bg = bgCity(2), see = th ? `<div class="k o${ph ? '' : ' big'}" data-a="coreview">${I('check')}See the ${th[0]} core</div>` : `<div class="k dis${ph ? '' : ' big'}">Pick a theme</div>`;
  if (ph) {
    if (!V.coreView) {
      const body = `<div class="mrun"><div class="t"><b>${fmtN(f)} run</b><span>${runLine(s)}</span></div></div><div class="msec"><div class="cap">Pick a theme</div><div class="tgrid">${list.map(tile).join('')}</div></div>`;
      return phone(bg, 'Pick a theme', body, see, { tabs: 'Duel' });
    }
    const body = `<div class="pl thero"><div class="ta" style="background-image:url(${ART(th[1])})"></div><div class="tt"><div class="cap">Theme · 20-card core</div><b>${th[0]}</b><span>${th[2]}</span></div></div>
      ${legend}<div class="cgrid">${CORE.map(mini).join('')}</div><div class="note">${I('info')}${next}</div>`;
    return phone(bg, `${th[0]} core`, body, `<div class="k o" data-a="build">${btn}</div>`, { tabs: 'Duel', backA: 'coreback' });
  }
  const run = `<div class="chiprow"><span class="lbl">Your run</span>${chipsRun(s)}<span class="chip or">${I(quick ? 'zap' : 'layers')}${quick ? 'Quick build' : 'Theme draft'}</span></div>`;
  if (!V.coreView) return `${bg}${head('Pick a theme', ['Home', 'Duel', 'Gauntlet', fmtN(f)])}<div class="wrapc">${run}
    <div class="thw"><div class="tgrid"${list.length > 12 ? ` style="grid-template-columns:repeat(${Math.ceil(list.length / 3)},minmax(0,1fr))"` : ''}>${list.map(tile).join('')}</div></div>
    <div class="botbar thgo"><div class="msg">${I('info')}You start with 20 cards from your theme. See them before you ${quick ? 'begin' : 'draft'}.</div>${see}</div></div>`;
  return `${bg}${head(`${th[0]} core`, ['Home', 'Duel', 'Gauntlet', fmtN(f)], { backA: 'coreback' })}<div class="wrapc">${run}
    <div class="corew"><div class="pl coreh"><div class="ta" style="background-image:url(${ART(th[1])})"></div><div class="ct"><div class="cap">Your 20-card core</div><h2>${th[0]}</h2><p>${th[2]}</p>${legend}
      <div class="note">${I('info')}<span>Click a card to read it. ${next}</span></div><div class="k o big" data-a="build">${btn}</div></div></div>
      <div class="pl corec"><div class="cgrid">${CORE.map(mini).join('')}</div></div></div></div>`;
}

/* ================= 2a. starter deck (Zack, 2026-12-13): pick a Structure Deck, read its whole list, start with it ================= */
const NEWSTART = { redu:['Machina Gadget','Gravekeeper','Hero Beat','Six Samurai','Karakuri'], hat:['Gadget','Fire King','Madolche','Bujin','Noble Knight'] };
function startersFor(f) {
  const ext = ((self.GAUNTLET_STARTERS || {})[f] || []).map(d => ({ ...d, name: String(d.name).replace(/ Structure Deck$/, '') }));   // data/gauntlet-starters-<fmt>.js (edison-engine)
  if(f==='tengu')return G.FM.tengu.decks.filter(d=>['Machina Gadget','Gravekeepers','HERO Beat','Zombies','Six Samurai'].includes(d.name)).map(d=>({name:d.name,line:'Tengu · '+d.name,main:d.main.slice(),extra:d.extra.slice()}));
  if(NEWER.includes(f))return NEWSTART[f].map(n=>G.FM[f].decks.find(d=>d.name===n)).filter(Boolean).map(d=>({name:d.name,line:fmtN(f)+' · '+d.name,main:d.main.slice(),extra:d.extra.slice()}));
  const real = [...(STARTERS[f] || []), ...ext].filter(d => d.main && d.main.length);
  if (real.length) return real;
  const ds = ((window.FORMATS || {})[f] || {}).decks || [], st = ds.filter(d => d.tier === 'Starter');   // placeholders until the engine agents' lists land
  return (st.length ? st : ds.filter(d => d.tier === 'D')).slice(0, 6).map(d => ({ name: d.name, line: 'Placeholder until the real Structure Deck list is in.', main: d.main, extra: d.extra || [], ph: 1 }));
}
/* the Road to Nationals also offers the real Starter and Structure Decks, after our own (Zack, 2027-01-01: "lets get these in gauntlet too", "road to nats at least,
   not shadow realm"). The Shadow Realm and the old Gauntlet keep startersFor. Duelists on a starter run play them too, matched to your deck like the rest */
const ROADS = new Map();
function roadStarters(f) {
  const own = startersFor(f); let l = ROADS.get(f);
  if (!l) { l = (G.products ? G.products(f) : []).filter(d => d.main.every(id => G.playable(f, id))).map(d => { const top = starterKey(f, { main: d.main }); return { name: d.name, main: d.main, extra: d.extra, product: 1, key: [...new Set([String(d.poster), ...top.map(String)])].slice(0, 3) }; }); if (G.cardsReady()) ROADS.set(f, l); }
  return [...own, ...l];
}
const starterKey = (f, d) => (d.key && d.key.length ? d.key : [...new Set(d.main)].filter(id => { const r = rec(f, id); return r && !['spell', 'trap'].includes(r.k); })
  .sort((a, b) => (+(rec(f, b).atk) || 0) - (+(rec(f, a).atk) || 0))).slice(0, 3);
/* Bring your own deck (Zack, 2026-12-15; spec gauntlet-scaling.md part 5): any deck saved in this browser for the format, legal decks only */
function ownDecks(f) {
  const favorites = new Set(G.FAVS()[f] || []);
  return (G.MY() || []).filter(d => d && d.fmt === f && d.main && d.main.length).sort((a,b) => Number(favorites.has('my:' + b.id)) - Number(favorites.has('my:' + a.id))).map(d => { const dd = { main: d.main.map(String), extra: (d.extra || []).map(String), side: [] };
  const bad = G.deckProblems ? G.deckProblems(f, dd) : []; return { folder:d.folder, savedKey:'my:'+d.id, name: d.name || 'My deck', side: (d.side || []).map(String).slice(0, RUN.SIDE_MAX), line: bad.length ? bad[0] : `${dd.main.length} cards${dd.extra.length ? ` · ${dd.extra.length} Extra` : ''}`, main: dd.main, extra: dd.extra, bad: bad.length > 0 }; }); }
// Keep each tile tied to the deck that was displayed, even after reordering.
function filterOwn(input) {
  const {list,folder,sort}=V.own;
  const grid=input.closest('[data-own-tools]').nextElementSibling;
  const term=input.value.trim().toLowerCase();
  const folders=folder && new Set(G.fTree(V.set.fmt,folder));
  let count=0;
  const tiles=[...grid.querySelectorAll('[data-a^="stview:"]')];
  const deck=t=>list[+t.dataset.a.split(':')[1]];
  if (grid.dataset.sort!==sort) {
    const order=G.deckOrder(V.set.fmt,sort);
    grid.append(...tiles.sort((a,b)=>order(deck(a).savedKey,deck(b).savedKey)));
    grid.dataset.sort=sort;
  }
  for (const tile of tiles) {
    const d=deck(tile);
    const match=(!folders||folders.has(d.folder)) && d.name.toLowerCase().includes(term);
    tile.style.display=match?'':'none';
    if (match) count++;
  }
  grid.querySelector('[data-own-empty]').hidden=count>0;
  grid.scrollTop=0;
}
function starterScr() {
  const s = V.set, f = s.fmt, own = s.start === 'own', list = own ? ownDecks(f) : startersFor(f), ph = PHONE();
  if(own) V.own={list,folder:'',sort:G.deckSortMode()};
  const tile = (d, i) => `<div class="pl stile${d.bad ? ' dis' : ''}" data-a="stview:${i}"><div class="sk3">${starterKey(f, d).map(id => `<img src="${IMG(id)}" alt="${esc(NM(f, id))}">`).join('')}</div><div class="tt"><b>${esc(d.name)}</b><span>${esc(d.line || '')}</span></div><div class="sgo">${I('layers')}See the deck</div></div>`;
  const search = own && list.length ? `<div data-own-tools><input class="ownfilter" type="search" data-own-filter placeholder="Search ${list.length} saved decks" aria-label="Search saved decks" autocomplete="off">
    <button data-own-menu="folder"><svg class="gi"><use href="#i-folder"/></svg><span>All my decks</span></button>
    <button data-own-menu="sort"><svg class="gi"><use href="#i-sort"/></svg>Sort</button></div>` : '';
  const grid = list.length ? `${search}<div class="sgrid"><span data-own-empty hidden>No matching decks</span>${list.map(tile).join('')}</div>` : `<div class="note">${I('info')}No ${fmtN(f)} decks saved yet. Build one in the Deck Builder, then come back.</div>`, note = `<div class="note">${I('info')}${ph ? 'Tap' : 'Click'} a deck to see every card in it. Then start your run with it.${own ? ' Decks that break a deck rule can\'t start a run.' : ''}</div>`;
  const bg = bgCity(1);
  if (ph) return phone(bg, own ? 'Pick your deck' : 'Pick a starter deck', `<div class="mrun"><div class="t"><b>${fmtN(f)} run</b><span>${runLine(s)}</span></div></div>${note}${grid}`, '', { tabs: 'Duel' });
  return `${bg}${head(own ? 'Pick your deck' : 'Pick a starter deck', ['Home', 'Duel', 'Gauntlet', fmtN(f)])}<div class="wrapc"><div class="chiprow"><span class="lbl">Your run</span>${chipsRun(s)}<span class="chip or">${I('layers')}${own ? 'Your own deck' : 'Starter deck'}</span></div>${note}${grid}</div>`;
}
function starterList(i) {
  const f = V.set.fmt, own = V.set.start === 'own', d = (own ? V.own.list : startersFor(f))[i]; if (!d) return;
  if (d.bad) return G.toast(d.line);
  if (G.deckList) G.deckList(f, { name: d.name, main: d.main, extra: d.extra || [] }, own ? 'Your deck' : 'Starter deck', { go: { t: 'Start with this deck', fn: () => startStarter(d, own ? 'own' : 'starter') } });
}
function startStarter(d, start = 'starter') {
  const s = V.set, run = RUN.newRun({ fmt: s.fmt, mode: s.mode, bo: s.bo, level: s.level, theme: d.name, start, ...(ROAD_ON ? { rn: 1 } : {}), heat: V.heat || 0 });
  run.deck.main = d.main.map(String); run.deck.extra = (d.extra || []).map(String); run.won = []; run.earned = 0;   // a copy: editing the saved deck later never changes the run
  if (start === 'own') { run.side = (d.side || []).map(String); run.ownName = d.name; }
  RUN.edisonExtra(run, G); RUN.save(run); V.fmt = s.fmt; V.heat = 0; G.S.play('click'); go('stage', { stg: 0 });
}

/* ================= 2b. draft the rest ================= */
function draftDetails(run,id) {
  const f=run.fmt, c=rec(f,id)||{};
  let hint='';
  if(xding(run)) hint='<div class="draftfit">Your 40 cards can Summon this</div>';
  else if(run.start==='draft'){
    const ix=draftIndex(f,themeByName(f,run.theme)), entry=ix.byId.get(id)||ix.add(c);
    const copies=run.deck.main.filter(x=>String(x)===String(id)).length;
    const why=run.theme==='Chaos'&&mon(c)&&['LIGHT','DARK'].includes(c.a)
      ? 'Chaos · '+run.deck.main.filter(x=>rec(f,x)?.a===c.a).length+' '+c.a+' in deck'
      :entry.lists?'Played in '+run.theme+' decks':entry.support?run.theme+' support':entry.direct?run.theme+' fit':entry.utility?'Utility':'Flexible pick';
    hint='<div class="draftfit">'+esc(why)+(copies?' · Copy '+(copies+1):'')+'</div>';
  }
  return `<div class="rd"><b>${esc(c.n || '')}</b><div class="meta">${esc(kindLine(c))} · ${RN[rarityOf(f, id)]}</div>${hint}<p>${esc(cardTx(f, c, id))}</p></div>`;
}
/* the 3 cards of pick n. An offer rolled before the cards were in came out empty and was saved for good, so the draft had nothing to pick
   (a player's report, 2026-12-24): an empty offer is never saved, and one already saved is rolled again. */
function draftOffer(run, n) {
  const x = xding(run), key = x ? pickKey(run) : 'draft:' + n;
  if (run.pend[key] && !run.pend[key].length) delete run.pend[key];
  if (run.pend[key]) return run.pend[key];
  if (!G.cardsReady()) { G.whenCards(() => { if (G.cur() === 'gauntlet' && V.scr === 'draft') draw(); }); return []; }
  const offer = x ? extraOffer(run) : offer3(run.fmt, run);
  return offer.length ? RUN.rollOnce(run, key, () => offer) : offer;
}
function draftScr(run) {
  const f = run.fmt, n = run.deck.main.length, ph = PHONE(), x = xding(run), name = x ? 'Extra Deck round' : run.start === 'pure' ? 'Pure draft' : 'Theme draft';
  const offer = draftOffer(run, n).map(id => [id, rarityOf(f, id)]);
  const sel = V.dsel ?? -1, pct = (x ? run.xd/run.xn*100 : (n-(run.start==='pure'?0:20))/(DN(run)-(run.start==='pure'?0:20))*100).toFixed(1);
  const prog = `<div class="big">${x ? `${ph ? 'Pick' : 'Extra Deck pick'} ${run.xd+1} of ${run.xn}<small>${ph ? 'Extra Deck' : 'Cards your deck can Summon'}</small>` : `Pick ${n+1-(run.start==='pure'?0:20)} of ${DN(run)-(run.start==='pure'?0:20)}<small>${n} cards · Keep 40</small>`}</div><div class="pbar"><i style="width:${pct}%"></i></div>`;
  const chips = `<span class="chip">${fmtN(f)}</span><span class="chip">${LVN[run.level]}</span><span class="chip">${I('heart')}${run.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</span><span class="chip">${run.bo === 3 ? 'Best of 3' : 'Single duel'}</span>`;
  const bg = bgCity(3);
  /* the cards picked so far (Zack, 2026-12-13: "player needs to be able to see the cards theyve picked during draft"): the count by kind, and See picks opens the list */
  const pk = { m: 0, s: 0, t: 0, tr: 0 }; for (const id of run.deck.main) { const r = rec(f, id) || {}; if (mon(r)) { pk.m++; if ((r.lv || 0) >= 5) pk.tr++; } else pk[r.k === 'trap' ? 't' : 's']++; }
  const xk = { fusion: 0, synchro: 0, xyz: 0 }; if (x) for (const id of run.deck.extra) { const r = rec(f, id); if (r && xk[r.k] != null) xk[r.k]++; }
  const picks = x ? `<div class="pl dpicks xpicks">${ph ? '<span class="dn">Extra Deck:</span>' : '<span class="lbl">Your Extra Deck</span>'}${[['fusion', 'Fusion'], ['synchro', 'Synchro'], ['xyz', 'Xyz']].filter(([k]) => xk[k]).map(([k, t]) => `<span class="dn"><b>${xk[k]}</b> ${t}</span>`).join('<i>·</i>') || '<span class="dn">Empty</span>'}<div class="k sm" data-a="seedeck">${I('deck')}See deck</div></div>` : `<div class="pl dpicks"><span class="lbl">Your picks</span><span class="dn"><b>${pk.m}</b> Monsters${pk.tr ? ` <small>(${pk.tr} Tribute)</small>` : ''}</span><i>·</i><span class="dn"><b>${pk.s}</b> Spells</span><i>·</i><span class="dn"><b>${pk.t}</b> Traps</span><span class="dgoal">${DN(run) > RUN.MAIN ? `Aim for about 24 · 12 · 12, then cut to 40` : 'Aim for about 20 · 10 · 10'}</span>${n ? `<div class="k sm" data-a="seedeck">${I('deck')}See picks</div>` : ''}</div>`;
  /* read the card (Zack, 2026-12-13: "need to be able to read the cards too"): the picked card's kind, rarity and text, on web as on phones */
  const rdOf = id => id ? draftDetails(run,id) : offer.length ? `<div class="rd"><b>Pick a card</b><p>${ph ? 'Tap' : 'Click'} a card to read it.</p></div>` : '<div class="rd"><b>Loading the cards</b><p>Your cards show here in a moment.</p></div>';   // nothing is selected until you choose (Zack, 2026-12-23)
  if (ph) {
    const id = offer[sel]?.[0], c = id ? rec(f, id) || {} : {};
    const body = `<div class="pl dprog">${prog}</div>${picks}
      <div class="p3${offer.length && offer.length < 3 ? ' few' : ''}" style="--n:${offer.length}">${offer.map(([id, r], i) => cardH(f, id, { r, on: i === sel, name: 1, a: 'dsel:' + i })).join('')}</div>
      ${rdOf(id)}`;   // the period text, like the card view (game-engine, 2026-12-13)
    return phone(bg, name, body, `<div class="k ${id ? 'o' : 'dis'}" data-a="dpick:${id ? sel : ''}">${I('check')}${id ? 'Pick ' + esc(c.n || '') : 'Pick a card'}</div>`, { tabs: 'Duel', backA: 'home' });
  }
  return `${bg}${head(name, ['Home', 'Duel', 'Gauntlet', fmtN(f)], { backA: 'home' })}<div class="wrapc${x ? ' xround' : ''}"><div class="chiprow"><span class="lbl">Your run</span>${chips}</div>
    <div class="pl dprog" style="margin-top:22px">${prog}</div>${picks}
    <div class="dpick">${offer.map(([id, r], i) => `<div>${cardH(f, id, { r, on: i === sel, name: 1, a: 'dsel:' + i })}<div class="k${i === sel ? ' o' : ''}" data-a="dpick:${i}">${I('check')}Pick <kbd style="${i === sel ? 'color:#fff7ec;border-color:#fff7ec' : ''}">${i + 1}</kbd></div></div>`).join('')}</div>
    ${rdOf(offer[sel]?.[0])}
    <div class="botbar"><div class="msg">${I('info')}${x ? 'Each pick goes to your Extra Deck. You can win more after duels.' : run.start === 'pure' ? `No theme. ${DN(run) - n} picks left from every card in ${fmtN(f)}, with a chance at Super and Ultra Rares.` : `${esc(run.theme)} core in. ${DN(run) - n} picks from ${esc(run.theme)} support and any-deck cards.`}</div></div></div>`;
}
const kindLine = c => !c || !c.k ? '' : c.k === 'spell' ? `${c.sub || 'Normal'} Spell` : c.k === 'trap' ? `${c.sub || 'Normal'} Trap` : `${c.r || ''} · ${c.k === 'xyz' ? 'Rank' : 'Level'} ${c.lv || '?'} · ${c.atk}/${c.def}`;

/* ================= 3. duel intro with prize preview ================= */
function introScr(run) {
  const stop = run.stop, st = RUN.way(run)[stop], c = castOf(run, stop), boss = !!st.boss, f = run.fmt, ph = PHONE(), lv = boss ? 'Boss duel' : LVN[run.level], bo = run.bo === 3 ? 'Best of 3' : 'Single duel';
  const prize = run.start==='own'||st.final ? [] : RUN.rollOnce(run, 'prize:' + stop, () => prizeOffer(run, stop)), tix = ticketsFor(run, stop, { turns: 99, hints: 1 }).sum;
  const stage = RUN.STAGES[st.stage], cap = `${stage}${boss ? ' boss' : ''} · Duel ${st.n} of 10`, twk = RUN.twistOf(run, stop), tw = twk ? RUN.TWISTS[twk] : null, deck = c.deck[f];
  const twt = tw ? (tw.who ? `${SN(c.name)} ${tw.t}` : tw.t) : '';
  const sideOk = run.match?.stop === stop && run.side?.length;   // between games of a match: a full-size key beside Duel (a player's report, Dec 23, 2026: the Side Deck chip was tiny)
  const chips = `<span class="chip dk">${I(boss ? 'crown' : 'flame')}${boss ? lv : lv + ' computer'}</span><span class="chip or">${I('swords')}${bo}</span>${cursesOf(run).map(k => `<span class="chip cu">${I('skull')}${esc(RUN.CURSES[k].t)}</span>`).join('')}`;
  const chipsM = `<span class="chip dk">${I(boss ? 'crown' : 'flame')}${lv}</span><span class="chip or">${I('swords')}${bo}</span>${cursesOf(run).map(k => `<span class="chip cu">${I('skull')}${esc(RUN.CURSES[k].s)}</span>`).join('')}`;
  /* power-ups and curses, built to game-design's mock-up (mockups/powerups): curses are red pills beside the duel's tags, the bag is one row of six
     keys under the prize cards (web) or a dark tray pinned above the Duel key (phones). A kind you have none of stays in place, dimmed */
  const bag = run.bag || {}, use = puOn(run), armed = !!run.magnet, PUI = { short: 'minus' };
  const puKey = k => { const p = RUN.POWERUPS[k], n = bag[k] || 0, lock = RUN.remaining(run,k), on = lock || use.includes(k);
    return `<div class="pu${on ? ' on' : ''}${lock ? ' lock' : ''}${n || lock ? '' : ' none'}"${n && !lock ? ` data-a="pu:${k}"` : ''} title="${esc(p.s)}">${I(PUI[k] || p.i)}<span class="nm">${esc(p.t)}</span><span class="ct">${lock?lock+(k==='magnet'?'W':'M'):'×'+n}</span>${on ? '<span class="onb">ON</span>' : ''}</div>`; };
  const nOn = use.length+PU_ORDER.filter(k=>RUN.remaining(run,k)).length, hasPu=bagOf(run).length||nOn;
  const puH = !hasPu ? '' : `<div class="pups"><div class="puh"><b>${ph ? 'Power-ups' : 'Match power-ups'}</b><span>${ph ? `M · matches / W · wins` : 'M = matches, W = wins.'}</span></div><div class="pur">${PU_ORDER.map(puKey).join('')}</div></div>`;
  const twH = tw ? `<div class="twist"><span class="ic">${I('zap')}</span><div><b>Twist: ${esc(twt)}</b><span>${esc(tw.s)}</span></div></div>` : '';
  const noPick=st.final||run.start==='own'
  const prizes = noPick?`<div class="finishline"><b>${I('trophy')}${st.final?'Win the Gauntlet':'Your deck stays intact'}</b><span>${st.final?'Defeat the final boss to open your rewards.':'Choose bonus Credits or Arcade Coins after each win.'}</span><div>${RUN.way(run).filter(x=>x.n).map(x=>`<i class="${x.n<st.n?'cleared':x.n===st.n?'up':''}"></i>`).join('')}</div></div>`:prize.map(p => cardH(f, p.id, { r: p.r, flag: flagOf(p.fl), name: !ph })).join('');
  const ph2 = `<div class="ph"><div class="cap">${noPick?'On victory':'Reward preview'}</div><span class="chip tk">${I('wallet')}+${tix} Credits</span></div>`;
  const med = `<div class="med${boss ? ' boss' : ''}">${FACE(c)}<span class="mb">${I(boss ? 'crown' : 'swords')}${boss ? 'Boss' : 'Duel ' + st.n}</span></div>`;
  const quote = boss && c.taunt ? c.taunt : c.quote, venue = `${VENUE[st.stage][0]} · ${boss ? 'Center stage' : VENUE[st.stage][1]}`, game = V.game ? ` · Game ${V.game}` : '';
  const bg = bgStage(run);
  if (ph) {
    const SHORT = boss || (G.stageH ? G.stageH() : 844) < 860;
    const body = boss ? `<div class="mpl gold"><div class="rival" style="--venue:url(${PKG}scene-${STK[st.stage]}.png)"><div><div class="seal">${I('crown')}${['Locals boss','Regionals boss','Final boss'][st.stage]} · ${st.n}/10</div><h2>${esc(c.name)}</h2><div class="byline">${esc(c.title)}</div></div><div class="med sm boss">${FACE(c)}</div></div>` : SHORT ? `<div class="mpl${boss ? ' gold' : ''}"><div class="shd"><div><div class="cap">${boss ? 'Boss' : stage} · Duel ${st.n} of 10</div><h2>${esc(c.name)}</h2><div class="ti">${esc(c.title)}</div></div><div class="med sm${boss ? ' boss' : ''}">${FACE(c)}</div></div>`
      : `<div class="vrow"><span class="venue">${I('pin')}${esc(venue)}</span></div><div class="medw">${med}</div>
      <div class="mpl${boss ? ' gold' : ''}"><div class="cap">${cap}</div><h2>${esc(c.name)}</h2><div class="ti">${esc(c.title)}</div>`;
    const rest = `<div class="quote${boss ? '' : ' lt'}">“${esc(quote)}”</div><div class="chips">${chipsM}</div>${twH}<div class="prz">${ph2}<div class="cards">${prizes}</div></div></div>`;   /* the quote right under the name, where it shows without scrolling (Zack, 2026-12-13: "cant see character dialogue on mobile") */
    return phone(bg, boss ? 'Boss duel' : 'Next duel', devBar() + body + rest, sideOk ? `<div class="k half" data-a="seeside">${I('swap')}Side Deck</div><div class="k o half" data-a="duel">${I('swords')}Start game ${V.game || 2}</div>` : `<div class="k o" data-a="duel">${I('swords')}Duel ${esc(SN(c.name))}${game}</div>`, { keys: keyA('map', 'map', 'Map'), backA: 'map', pre: puH, preH: puH ? 142 : 0 });
  }
  return `${bg}${head(boss ? 'Boss duel' : 'Next duel', ['Home', 'Gauntlet', stage], { back: 'Back to map', backA: 'map', run: runbar(run) })}
    <div class="intro"><div class="vrow"><span class="venue">${I('pin')}${esc(venue)}</span></div><div class="pl${boss ? ' gold' : ''}">
      <div class="who${boss?' rivalwide':''}"${boss?` style="--venue:url(${PKG}scene-${STK[st.stage]}.png)"`:''}>${med}<div class="cap">${cap}</div><h1>${esc(c.name)}</h1><div class="ti">${esc(c.title)}</div><div class="chips">${chips}</div></div>
      <div class="what"><div class="quote${boss ? '' : ' lt'}">“${esc(quote)}”</div>${twH}<hr class="dots"><div class="prz">${ph2}<div class="cards">${prizes}</div></div>${puH}</div></div>
      ${devBar()}<div class="acts"><div class="k big" data-a="map">${I('map')}Back to map</div>${sideOk ? `<div class="k big" data-a="seeside">${I('swap')}Side Deck</div>` : ''}<div class="k o big" data-a="duel">${I('swords')}Duel ${esc(c.name)}${game}</div></div></div>`;
}

/* ================= 4. prize pick, then take and swap ================= */
// Build once at claim time, never on draw. Prefer named engine pieces over
// staples shared by many lists, then reserve a different theme for the pivot.
function cores(run) {
  const f = run.fmt, owned = new Map(), used = new Set();
  for (const id of [...run.deck.main,...run.side,...run.binder,...run.deck.extra].map(String))
    owned.set(id,(owned.get(id)||0)+1);
  const main = run.deck.main.map(id=>rec(f,id)).filter(Boolean), use = useOf(f);
  const ranked = RUN.shuffle(themeList(f)).map(t=>{
    const parts = themeParts(f,t);
    const score = main.reduce((v,r)=>v+(t[3](r)?5:parts.firm.has(String(r.id))?2:t[6]?.(r)?1:0), t[0]===run.theme?30:0);
    return {t,parts,score};
  }).sort((a,b)=>b.score-a.score);
  const result=[];
  const eligible = r => r && !r.cl && !G.isExtraK(r) && !isRit(r) && r.k!=='token' &&
    !used.has(String(r.id)) && (owned.get(String(r.id))||0)<limOf(run,r) && G.playable(f,r.id);
  const offer = ({t,parts},pivot) => {
    const lists = new Map();
    for(const d of G.FM[f].decks) if(t[5]?.test(d.name)) for(const id of d.main) lists.set(String(id),(lists.get(String(id))||0)+1);
    const weight = r => Math.min(50,(lists.get(String(r.id))||0)*8)+ (t[3](r)?100:0)+(parts.firm.has(String(r.id))?10:0)+
      (r.lv<=4?8:0)+Math.min(use.get(String(r.id))||0,7);
    const mons = RUN.shuffle(parts.mons.filter(eligible)).sort((a,b)=>weight(b)-weight(a));
    const named = RUN.shuffle(G.FM[f].cards.filter(r=>r && !r.cl && mon(r) &&
      (t[3](r) || (lists.has(String(r.id)) && !t[4])) && eligible(r))).sort((a,b)=>weight(b)-weight(a));
    const pool = [...named,...mons];
    const ids=[];
    function put(r) {
      if (eligible(r) && ids.length<5 && !ids.includes(String(r.id))) ids.push(String(r.id));
    }
    const glad = t[0]==='Gladiator Beasts', wing = t[0]==='Blackwings';
    if (glad) {
      put(named.find(r=>r.n==='Gladiator Beast Bestiari'));
      put(named.find(r=>r.n==='Gladiator Beast Laquari'));
    }
    if (wing) {
      put(named.find(r=>r.n.startsWith('Blackwing - Blizzard')) || named.find(r=>r.tu && r.lv===3));
      put(named.find(r=>!r.tu && r.lv===4));
    }
    const support = RUN.shuffle(G.FM[f].cards.filter(r=>r && !mon(r) && eligible(r) &&
      lists.has(String(r.id)) && (parts.sup.includes(r) || (t[4] && r.tx?.includes(t[4])))))
      .sort((a,b)=>weight(b)-weight(a));
    for(const r of pool) if(ids.length<3 && r.lv<=4) put(r);
    if(ids.length<2) return;
    const ex = (glad||wing)?bonusExtra(run, [...ids,...run.deck.main,...run.binder,...run.side], t[0]):null;
    if(ex && !used.has(ex)) ids.push(ex);
    for(const r of [...support,...RUN.shuffle(parts.sup).sort((a,b)=>weight(b)-weight(a)),...pool,...RUN.shuffle(parts.gen)]) {
      if(ids.length===5)break;
      put(r);
    }
    if(ids.length!==5)return;
    ids.forEach(id=>used.add(id));
    result.push({title:t[0],ids,pivot});
  };
  for(const item of ranked) { if(result.length===2) break; offer(item,false); }
  for(const item of RUN.shuffle(ranked.slice(2))) {
    if(result.length===3) break;
    if(!result.some(x=>x.title===item.t[0])) offer(item,true);
  }
  return result;
}
// Never send a Fusion or Synchro through the Main Deck swap screen.
function bonusExtra(run, ids=run.deck.main, theme='') {
  const f=run.fmt;
  if(run.start==='own'||run.deck.extra.length>=15) return;
  const cards=ids.map(id=>rec(f,id)).filter(Boolean), names=cards.map(r=>r.n);
  const deck = new Set(run.deck.extra.map(String));
  const options = [];
  if(names.includes('Gladiator Beast Bestiari') && names.filter(n=>n.startsWith('Gladiator Beast ')).length>=2)
    options.push('Gladiator Beast Gyzarus');
  if(names.some(n=>n.startsWith('Gladiator Beast ')) && names.includes('Gladiator Beast Laquari') && names.filter(n=>n.startsWith('Gladiator Beast ')).length>=3)
    options.push('Gladiator Beast Heraklinos');
  if(f==='edison'||NEWER.includes(f)){
    if(NEWER.includes(f))for(const [lv,name] of [[2,'Gachi Gachi Gantetsu'],[3,'Leviair the Sea Dragon'],[4,'Number 39: Utopia']])if(cards.filter(c=>mon(c)&&+c.lv===lv).length>=2)options.push(name);
    const tuners=cards.filter(r=>r.tu), other=cards.filter(r=>mon(r)&&!r.tu);
    const reachable=lv=>tuners.some(a=>other.some(b=>+a.lv + +b.lv===lv));
    if(tuners.some(r=>r.n.startsWith('Blackwing -'))){
      if(reachable(6)) options.push('Blackwing Armed Wing');
      if(reachable(7)) options.push('Blackwing Armor Master');
    }
    if(!theme) for(const [lv,n] of [[5,'Ally of Justice Catastor'],[6,'Brionac, Dragon of the Ice Barrier'],[7,'Black Rose Dragon'],[8,'Stardust Dragon'],[8,'Colossal Fighter'],[8,'Thought Ruler Archfiend']])
      if(reachable(lv)) options.push(n);
  }
  if(!theme && names.includes('Metamorphosis')) {
    for(const r of G.FM[f].cards) if(G.isExtraK(r)&&r.k==='fusion'&&cards.some(m=>mon(m)&&m.lv===r.lv)) options.push(r.n);
  }
  for(const n of options) {
    const r=G.FM[f].cards.find(r=>r.n===n);
    if(r && G.isExtraK(r) && !deck.has(String(r.id)) && G.playable(f,r.id) && G.LIMIT(r)>0) return String(r.id);
  }
  if(!theme && ids===run.deck.main) return extraFits(run,3)[0];   // nothing on the short list: any card the deck can Summon
}
function perkChoices(run) {
  return Object.keys(RUN.UPGRADES).filter(k=>!RUN.hasUpgrade(run,k) &&
    !(run.start==='own' && ['collector','specialist','extra'].includes(k)) &&
    (k!=='extra'||bonusExtra(run)) && (k!=='chance'||run.mode!=='hardcore'));
}
function rewardPage(run,title,body,action,back) {
  const bg=bgStage(run), opts=back?{backA:back,back:'Back'}:{noBack:1};
  if(PHONE()) return phone(bg,title,`<div class="bonus">${body}</div>`,action,opts);
  return bg+head(title,['Gauntlet'],opts)+`<div class="bonusbox"><div class="bonus">${body}</div><div class="bonusfoot">${action}</div></div>`;
}
function perksScr(run) {
  const keys=perkChoices(run), key=V.perk;
  const rows=keys.map(k=>{
    const [label,desc,icon]=RUN.UPGRADES[k];
    return `<button data-a="perk:${k}" class="perk ${key===k?'chosen':''}">${I(icon)}<span><b>${label}</b>${desc}</span>${key===k?I('check'):''}</button>`;
  }).join('');
  return rewardPage(run,'Run upgrade',`<div class="cap">Slot ${(run.upgrades||[]).length+1} of 2</div><h2>Choose one for this run</h2><div class="perks">${rows}</div>`,
    `<button class="k o" data-a="claimperk" ${keys.includes(key)?'':'disabled'}>Choose upgrade</button>`);
}
// Generate all three rounds once. Reserve the five package cards and use distinct
// offers so a later pick can never exceed a copy limit because of an earlier one.
function supportRounds(run,pack) {
  const f=run.fmt, theme=themeByName(f,pack.title)||themeList(f)[0], use=useOf(f);
  const owned=new Map(), seen=new Set(pack.ids.map(String));
  for(const id of [...run.deck.main,...run.side,...run.binder,...run.deck.extra].map(String))
    owned.set(id,(owned.get(id)||0)+1);
  const eligible=r=>r && !r.cl && r.k!=='token' && !isRit(r) && !G.isExtraK(r) &&
    !seen.has(String(r.id)) && (owned.get(String(r.id))||0)<limOf(run,r) && G.playable(f,r.id);
  const {mons,sup,gen,firm}=themeParts(f,theme);
  const rank=r=>(theme[3](r)?100:0)+(firm.has(String(r.id))?30:0)+Math.min(20,use.get(String(r.id))||0);
  const sorted=pool=>RUN.shuffle(pool.filter(eligible)).sort((a,b)=>rank(b)-rank(a));
  const units=sorted(mons), support=sorted(sup), flex=sorted(gen);
  const take=(...pools)=>{
    for(const pool of pools) {
      const r=pool.find(c=>!seen.has(String(c.id)));
      if(r){const id=String(r.id);seen.add(id);return id;}
    }
  };
  const rounds=[];
  for(let i=0;i<3;i++) {
    const row=[take(units,support,flex),take(support,flex,units),take(i===1?units:support,units,flex)];
    if(row.some(id=>!id))return null;
    rounds.push(RUN.shuffle(row));
  }
  return rounds;
}
function supportScr(run) {
  const {title,rounds,picks}=run.redraft.draft;
  const n=picks.length, row=rounds[n], selected=row[V.pick];
  const cards=row.map((id,i)=>`<button class="prizecard ${V.pick===i?'chosen':''}" aria-pressed="${V.pick===i}" data-a="support:${n}:${i}"><img alt="${esc(NM(run.fmt,id))}" src="${IMG(id)}"></button>`).join('');
  return rewardPage(run,'Core Redraft',`<div class="cap">Locals · Pick ${n+1} of 3</div>
    <h2>${esc(title)}</h2><p>Choose one card to join your core.</p>
    <div class="prizecards">${cards}</div>
    ${selected?cardDetail(run.fmt,selected):'<small>Tap a card to read it.</small>'}`,
    `<button class="k o" data-a="confirmsupport:${n}" ${selected?'':'disabled'}>${n===2?'Take all eight cards':'Confirm pick'}</button>`);
}
function grantCore(run,free,title,ids) {
  if(free?run.freeCore:!run.coreCredit)return;
  if(free)run.freeCore=true; else run.coreCredit--;
  const main=[];
  for(const id of ids) (G.isExtraK(rec(run.fmt,id))?run.deck.extra:main).push(id);
  run.binder.unshift(...main);
  run.coreAdded={free,title,ids,count:main.length};
  delete run.redraft;
  RUN.save(run);
  return go('coreadded',{inspect:null});
}
function coreScr(run) {
  const packs=run.redraft.packs, selected=V.core;
  const rows=packs.map(({title,ids,pivot},i)=>`<div class="package ${i===selected?'chosen':''}">
    <button data-a="core:${i}"><b>${esc(title)}</b><small>${pivot?'Try a new strategy':'Deck fit'}</small></button>
    <div class="corecards">${ids.map((id,j)=>`<button data-a="core:${i}:${j}"><img alt="${esc(NM(run.fmt,id))}" src="${IMG(id)}"></button>`).join('')}</div>
    ${selected===i && V.inspect!=null?cardDetail(run.fmt,ids[V.inspect]):''}</div>`).join('');
  return rewardPage(run,'Core Redraft',`<div class="cap">${run.redraft.free?'Locals reward · Free':'Arcade reward'}</div>
    <p>${run.redraft.free?'Choose a five-card core, then draft three more cards.':'Choose five cards together.'} Tap a card to read it. Main Deck cards go to your Binder, Fusions and Synchros to your Extra Deck.</p>
    <div class="packages">${rows}</div>`,`<button class="k o" data-a="claimcore" ${packs[selected]?'':'disabled'}>${run.redraft.free?'Draft three more':'Take five cards'}</button>`);
}
function cardDetail(f,id) {
  const r=rec(f,id);
  return `<div class="detail"><b>${esc(NM(f,id))}</b><small>${esc(kindLine(r))}</small>${esc(cardTx(f, r, id))}</div>`;   // the period text, as everywhere else
}
// A claimed package is a separate checkpoint. Reloading can never grant it twice.
function coreAddedScr(run) {
  const {title,ids,count}=run.coreAdded;
  const extra=ids.length-count;
  const cards=ids.map((id,i)=>`<button data-a="inspectcore:${i}"><img alt="${esc(NM(run.fmt,id))}" src="${IMG(id)}"></button>`).join('');
  return rewardPage(run,'Cards added',`<div class="cap">Core Redraft</div>
    <h2>${esc(title)}</h2><div class="corecards">${cards}</div>
    <p>${count} added to your Binder${extra?' · '+extra+' added to your Extra Deck':''}</p>
    ${V.inspect==null?'<small>Edit your deck to swap in the new cards now.</small>':cardDetail(run.fmt,ids[V.inspect])}`,
    '<button class="k half" data-a="corecontinue">Continue</button><button class="k half o" data-a="coreedit">Edit deck</button>');
}
function closeCore(run) {
  const free=run.coreAdded.free;
  delete run.coreAdded;
  RUN.save(run);
  V.eback=null;
  return free?finishBonus(run):go('map');
}
function startCore(run,free) {
  if (!run.redraft) {
    const packs=cores(run);
    if (!packs.length) return false;
    run.redraft={free,packs};
    RUN.save(run);
  }
  if(run.redraft.draft) { go('support',{pick:null}); return true; }
  go('core',{core:null,inspect:null});
  return true;
}
function prizeScr(run) {
  const stop=run.stop, f=run.fmt, c=castOf(run,stop), res=run.done[stop];
  const prize=run.start==='own'?[]:run.pend['prize:'+stop]||[];
  const pick=prize[V.psel], coins=RUN.coinAward(run,20);
  const cards=prize.map((p,i)=>`<button class="prizecard ${V.psel===i?'chosen':''}" data-a="psel:${i}">
    <img src="${IMG(p.id)}" alt="${esc(NM(f,p.id))}"><small>${p.fl==='fit'?'Deck fit':p.fl==='ace'?'Ace':RN[p.r]}</small></button>`).join('');
  const label=pick?'Take card':V.psel==='tickets'?'Take 30 Credits':V.psel==='coins'?`Take ${coins} Coins`:'Choose a reward';
  const alt=(k,icon,text)=>`<button class="paychoice ${V.psel===k?'chosen':''}" data-a="psel:${k}">${I(icon)}${text}</button>`;
  const body=`<div class="cap">${wonCount(run)} / 10 won · ${esc(RUN.STAGES[RUN.way(run)[stop].stage])}</div>
    <h2>+${res.tix} Credits</h2><p>${res.lines.map(([,t,n])=>esc(t)+' +'+n).join(' · ')} · Now ${run.tickets}</p>
    <h3>Choose one bonus</h3>
    ${cards?`<div class="prizecards">${cards}</div>`:'<p>Your own deck stays intact.</p>'}
    <div class="payrow">${alt('tickets','wallet','+30 Credits')}${alt('coins','coins','+'+coins+' Coins')}</div>
    ${pick?cardDetail(f,pick.id):V.psel==='tickets'?'<p>Spend Credits at the Card Shop or Arcade.</p>':V.psel==='coins'?'<p>Spend Coins at the Arcade prize counter.</p>':''}`;
  return rewardPage(run,'You beat '+SN(c.name),body,`<button class="k o" data-a="take" ${V.psel==null?'disabled':''}>${label}</button>`);
}
function finishBonus(run) {
  const st=RUN.way(run)[run.stop];
  if (st.n===1 || (st.boss && st.stage===0)) {
    if(!run.perkAt?.[run.stop] && (run.upgrades||[]).length<2 && perkChoices(run).length)
      return go('perks',{perk:null});
    if(st.boss && run.start!=='own' && !run.freeCore && startCore(run,true)) return;
  }
  if(st.boss && !st.final && RUN.hasUpgrade(run,'extra') && !run.extraAt?.[run.stop]) {
    const id=bonusExtra(run);
    (run.extraAt ||= {})[run.stop]=id||true;
    if(id) { run.deck.extra.push(id); G.toast(NM(run.fmt,id)+' added to your Extra Deck.'); }
    else {   // nothing fits or the Extra Deck is full: a normal card instead, never nothing without a word
      const p=prizeOffer(run,run.stop).find(p=>p.fl!=='extra');
      if(p) { RUN.toSide(run,p.id); G.toast('No Extra Deck card fits. '+NM(run.fmt,p.id)+(run.side.includes(String(p.id))?' added to your Side Deck.':' added to your Binder.')); }
    }
    RUN.save(run);
  }
  stepOn(run);
}
function bonusAct(run,k,x,y) {
  if(!run)return;
  if(V.scr==='perks'){
    if(k==='perk' && perkChoices(run).includes(x)) { V.perk=x; return draw(); }
    if(k!=='claimperk'||run.perkAt?.[run.stop]||!perkChoices(run).includes(V.perk)||(run.upgrades||[]).length>=2)return;
    (run.upgrades ||= []).push(V.perk);
    (run.perkAt ||= {})[run.stop]=true;
    RUN.save(run);
    return finishBonus(run);
  }
  if(V.scr==='core' && run.redraft) {
    if(k==='core' && run.redraft.packs[+x]) {
      V.core=+x; V.inspect=y==null?null:+y;
      return draw();
    }
    const pack=run.redraft.packs[V.core];
    if(k!=='claimcore'||!pack)return;
    if(!run.redraft.free)return grantCore(run,false,pack.title,pack.ids);
    const rounds=supportRounds(run,pack);
    if(!rounds)return G.toast('Card pool is still loading. Try again in a moment.');
    run.redraft.draft={title:pack.title,ids:pack.ids,rounds,picks:[]};
    RUN.save(run);
    return go('support',{pick:null});
  }
  if(V.scr==='support' && run.redraft?.draft) {
    const {title,ids,rounds,picks}=run.redraft.draft;
    const n=picks.length, row=rounds[n];
    if(+x!==n || !row)return;
    if(k==='support' && row[+y]) { if(V.pick===+y) return G.cardZoomRead(run.fmt,row[+y]); V.pick=+y; return draw(); }
    if(k!=='confirmsupport'||!row[V.pick])return;
    picks.push(row[V.pick]);
    if(picks.length===rounds.length)return grantCore(run,true,title,ids.concat(picks));
    RUN.save(run);
    return go('support',{pick:null});
  }
  if(V.scr!=='prize'||run.took?.[run.stop])return;
  const offers=run.pend['prize:'+run.stop]||[];
  if(k==='psel') {
    if(x==='coins'||x==='tickets')V.psel=x;
    else if(offers[+x] && run.start!=='own') V.psel=+x;
    else return;
    return draw();
  }
  if(k!=='take')return;
  if(V.psel==='tickets'||V.psel==='coins'){
    if(V.psel==='tickets'){ run.tickets+=30;run.earned=(run.earned||0)+30; }
    else run.coins=RUN.coins(run)+RUN.coinAward(run,20);
    (run.took ||= {})[run.stop]=V.psel;
    RUN.save(run);
    return finishBonus(run);
  }
  if(run.start==='own'||!offers[V.psel])return;
  // an Extra Deck card goes straight into the Extra Deck: nothing to cut from the Main Deck
  if(G.isExtraK(rec(run.fmt,offers[V.psel].id)||{})){
    const id=String(offers[V.psel].id);
    (run.deck.extra.length<15?run.deck.extra:run.binder).push(id);
    (run.won ||= []).push(id);(run.took ||= {})[run.stop]=true;
    RUN.save(run);
    G.toast(NM(run.fmt,id)+(run.deck.extra.includes(id)?' added to your Extra Deck.':' added to your Binder.'));
    return finishBonus(run);
  }
  run.pend.take=offers[V.psel].id; RUN.save(run);
  go('swap',{take:run.pend.take,cut:null});
}

let OWNR = false;   // the run on screen uses your own deck: its Card Shop stops are the Between duels stop (spec 5b)
const OWNSTOP = ['swap', 'Between duels', 'Side Deck, Scout, Rest'];
const stopName = s => s === 'shop' && OWNR ? OWNSTOP[1] : ({ pack: 'Card Shop', shop: 'Card Shop', arcade: 'Arcade', trader: 'Card Shop', cut: 'Cut a card' })[s] || s;
const pips = run => RUN.way(run).filter(x => x.d != null).map(x => { const i = RUN.way(run).indexOf(x), d = run.done[i]; return `<i class="${d && d.won ? 'won' : run.over && run.stop === i ? 'lost' : ''}${x.boss ? ' boss' : ''}"></i>`; }).join('');
function swapScr(run) {
  const f = run.fmt, ph = PHONE(), nw = V.take, deck = run.deck.main, cutI = V.cut == null ? -1 : V.cut, cutId = deck[cutI];
  const grid = deck.map((id, i) => cardH(f, id, { cut: i === cutI, a: 'cut:' + i })).join('');
  const cnt = { m: deck.filter(id => mon(rec(f, id))).length, s: deck.filter(id => (rec(f, id) || {}).k === 'spell').length, t: deck.filter(id => (rec(f, id) || {}).k === 'trap').length };
  const side = `${run.side.length}/${RUN.SIDE_MAX}`, full = run.side.length >= RUN.SIDE_MAX, bg = bgStage(run), name = NM(f, nw);
  const saveChoices = `<div class="savechoices">${full ? '' : `<div class="k sidek" data-a="toside">${I('deck')}Side Deck <b>${side}</b></div>`}
    <div class="k sidek" data-a="tobinder">${I('archive')}Save to Binder</div></div>`;
  const delta = id => {const r=rec(f,id);return mon(r)?0:r?.k==='spell'?1:2};
  const mix=[cnt.m,cnt.s,cnt.t];
  if(cutI>=0){mix[delta(cutId)]--;mix[delta(nw)]++}
  const compare = cutI<0 ? '' : `<div class="compare"><img src="${IMG(cutId)}"${rdA(f, cutId)}><span><small>Out</small>${esc(NM(f,cutId))}</span>${I('swap')}<img src="${IMG(nw)}"${rdA(f, nw)}><span><small>In</small>${esc(name)}</span></div>`;
  const go = cutI < 0 ? `<div class="k dis${ph ? '' : ' big'}">Pick a card to cut</div>` : `<div class="k o${ph ? '' : ' big'}" data-a="swap">${I(ph ? 'cut' : 'check')}${ph ? `Confirm swap` : 'Swap them'}</div>`;
  if (ph) {
    const body = `<div class="mpl"><div class="newm">${cardH(f, nw, { rd: 1 })}<p><b>${esc(name)}</b> is coming in. Pick a card to cut, so your deck stays at 40. ${run.side.length < RUN.SIDE_MAX ? 'The cut card goes to your Side Deck.' : 'Your Side Deck is full, so the cut card goes to your Binder.'}</p></div>
        ${saveChoices}<div class="k sm sidev" data-a="seeside">${I('deck')}Side Deck &amp; Binder</div></div>
      <div class="h2l">Your deck · ${deck.length}</div><div class="dcount"><span>${mix[0]} Monsters</span><span>·</span><span>${mix[1]} Spells</span><span>·</span><span>${mix[2]} Traps</span></div>
      <div class="deckg">${grid}</div>`;
    return phone(bg,'Make room',body,go,{backA:'prizeback',pre:compare,preH:compare?66:0});
  }
  return `${bg}${head(`Make room for ${name}`, ['Gauntlet', RUN.STAGES[RUN.way(run)[run.stop].stage], `Duel ${RUN.way(run)[run.stop].n} of 10`], { back: 'Back to pick', backA: 'prizeback', run: runbar(run) })}<div class="two">
    <div class="lp"><div class="pl"><div class="cap">Coming in</div><div class="newc">${cardH(f, nw, { r: rarityOf(f, nw), rd: 1 })}<p><b>${esc(name)}</b><br>Your deck stays at 40. Pick the card it replaces. ${run.side.length < RUN.SIDE_MAX ? 'The card you cut goes to your Side Deck.' : 'Your Side Deck is full, so the card you cut goes to your Binder.'}</p></div></div>
      <div class="pl"><div class="cap">Or keep it for later</div><div class="sidep" style="margin-top:12px">${saveChoices}
        <div class="sub">Swap it in at any shop on the road.</div><div class="k sm sidev" data-a="seeside">${I('deck')}Side Deck &amp; Binder</div></div></div></div>
    <div class="pl main"><div class="dhead"><div><div class="steps"><i class="dn"><u>${I('check')}</u>Pick a card</i><span>·</span><i class="on"><u>2</u>Make room</i></div><h2>Pick a card to cut</h2></div>
      <div class="cnt"><span class="chip">${mix[0]} Monsters</span><span class="chip">${mix[1]} Spells</span><span class="chip">${mix[2]} Traps</span></div></div>
      <div class="deckg">${grid}</div>
      <div class="acts" style="margin-top:auto">${compare || '<div class="nx">Tap a card in your deck to cut it</div>'}${go}</div></div></div>`;
}

/* siding in a match is undone when the match ends, like a real tournament, and the siding screen can put it back any time (a player's reports, Dec 20:
   "after you've changed your deck with your side deck within a match, when the next duel happens against a new opponent it keeps the side deck as you
   changed it", "No side deck reset option in gauntlet"). m.base is the deck and Side Deck as game 1 was played. */
function sidingChanged(run) { const b = run.match?.base; if (!b) return false; const same = (x, y) => x.length === y.length && x.every((v, i) => String(v) === String(y[i])); return !same(b.main, run.deck.main) || !same(b.side, run.side) || !!b.extra && !same(b.extra, run.deck.extra); }
function resetSiding(run, m = run.match) { const b = m?.base; if (!b) return false; run.deck.main = [...b.main]; run.side = [...b.side]; if (b.extra) run.deck.extra = [...b.extra]; return true; }
/* the map behind the deck editor and the siding screen: the run's own */
const mapArt = run => run.rn ? `assets/road/map-${['locals', 'mall', 'convention'][stageNo(run) - 1]}-${PHONE() ? 'phone' : 'web'}.webp?v=1277&b=1798868486` : `assets/gauntlet-art/menus/stage${stageNo(run)}-${PHONE() ? 'phone' : 'web'}.png?v=1277&b=1798868486`;
/* siding between games is the game's own siding screen, the one online matches use (game.js sideMatch). It opens by itself after a game, like online,
   and from Side Deck on the opponent's screen or Edit deck on the map. Start game goes straight into the next game */
async function sideUp(run) {
  const m = run.match; if (!m || !G.sideDeck) return; K.close(); const c = castOf(run, m.stop), n = m.w + m.l, game = n + 1, id = run.gxId;
  const who = m.last === 1 ? `You lost game ${n}, so you pick who goes first.` : `You won game ${n}, so ${SN(c.name)} picks who goes first.`;
  const r = await G.sideDeck(run.fmt, { id: 'gx' + (id || ''), name: run.rn ? 'Your run deck' : 'Gauntlet deck', main: [...run.deck.main], extra: [...run.deck.extra], side: [...run.side] },
    { game, score: [m.w, m.l], them: c.name, who, gx: { map: mapArt(run), back: bagOf(run).length ? 'Back to power-ups' : 'Back', dirty: sidingChanged(run), plan: 'vs ' + c.name } });
  const now = RUN.load(run.fmt); if (!r || G.cur() !== 'gauntlet' || !now?.match || now.gxId !== id || now.stop !== m.stop || now.match.w + now.match.l !== n) return;
  if (r.reset) { resetSiding(now); RUN.save(now); G.toast("Back to game 1's deck."); return sideUp(now); }
  now.deck.main = r.main.map(String); now.side = r.side.map(String); if (r.extra) now.deck.extra = r.extra.map(String); RUN.save(now); V.game = game; act('duel');
}
/* the deck editor is the main Deck Builder with only the run's cards in it (Zack, 2026-12-25: "make deck editing look and work like the main Deck
   Builder"; approved picture mockups/gauntlet-editor; js/gauntlet-deck.js). This screen is just the map behind it, for the moment it opens and closes.
   Every change is saved in the run as long as the deck has its 40 */
let fromEdit = null;
const editScr = run => bgStage(run);
function openEdit() {
  const run = V.fmt ? RUN.load(V.fmt) : null; if (!run || V.scr !== 'edit' || G.cur() !== 'gauntlet' || !G.deckEdit || RD?.takes('edit', run, V)) return; K.close(); leaveRoad();
  const f = run.fmt, id = run.gxId, cutting = V.eback === 'cutdone', out = () => { fromEdit = () => act('edone'); G.show('gauntlet'); };
  G.deckEdit({ fmt: f, main: run.deck.main, extra: run.deck.extra, side: run.side, binder: run.binder || [], fresh: run.coreAdded?.count || 0, cutting,
    art: mapArt(run), rn: !!run.rn, run: { duel: Math.max(1, Math.min(10, wonCount(run) + 1)), lives: run.lives, of: run.mode === 'hardcore' ? 1 : 3, credits: run.tickets },
    save(d) { const now = RUN.load(f); if (!now || now.gxId !== id) return false; now.deck.main = [...d.main]; now.side = [...d.side]; now.binder = [...d.binder]; if (now.coreAdded) now.coreAdded.count = d.fresh; RUN.save(now); },
    done: out,
    // Back from the draft's Cut to 40 leaves the run, after asking, like its Back always did
    back: cutting ? () => leaveRun(run, false, 'build') : out });
}

/* ================= 5. run end ================= */
const bestK = run => RUN.profileKey('lrplay:gauntlet:best:' + run.fmt + (run.start === 'own' ? ':own' : ''));   // Bring your own deck keeps its own record (spec part 5)
function bestNote(run) { const b = +(localStorage.getItem(bestK(run)) || 0), w = wonCount(run); return w >= b ? `Your best ${fmtN(run.fmt)} run so far.` : `Your best ${fmtN(run.fmt)} run won ${b}.`; }


/* ================= 6. stage title card, reward reveal, run end with the art (blueprint 2026-12-13; art: visual-design's package) ================= */
const PKG = 'assets/gauntlet-art/pkg/', STK = ['locals', 'regionals', 'nationals'];
const RCOL = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic' };   // the game's own title rarities (css/titles.css)
const rchip = r => `<span class="rr ${r}">${RCOL[r]}</span>`;
const STOPS_IN = { pack: 'Card Shop', shop: 'Card Shop', arcade: 'Arcade', trader: 'Card Shop', cut: 'Cut a card' };
const bossOf = (run, i) => RUN.way(run).findIndex(x => x.stage === i && x.boss);
function routeMarks(run,at) {
  return `<div class="routeMarks">${['Locals','Regionals','Nationals'].map((label,i)=>{
    const clear=run.done[bossOf(run,i)]?.won;
    return `<span class="${clear?'cleared':i===at?'current':'later'}"><b>${clear?I('check'):i+1}</b>${label}</span>`
  }).join('')}</div>`;
}
function stageScr(run) {
  const i = V.stg || 0, k = STK[i], ph = PHONE(), stops = RUN.way(run).filter(x => x.stage === i), duels = stops.filter(x => x.d != null);
  const line = `<div class="stl"><span>${I('swords')}Duels ${duels[0].n} to ${duels[duels.length - 1].n}</span><span>${I('map')}${(sx => sx.length > 1 ? `${sx.length} stops: ${sx[0]}` : sx[0] || '')(stops.filter(x => x.s).map(x => x.alt ? RUN.forkOpts(x).map(stopName).join(' or ') : STOPS_IN[x.s]))}</span>${(n => n ? `<span>${I('zap')}${n} Twist duel${n === 1 ? '' : 's'}</span>` : '')(RUN.way(run).map((x, j) => x.stage === i && x.d != null && RUN.twistOf(run, j) ? 1 : 0).reduce((a, b) => a + b, 0))}<span>${I('crown')}Boss: ${esc(castOf(run, bossOf(run, i)).name)}</span></div>`;
  const go = ph ? `<div class="k o" data-a="stgo">${I('map')}Enter ${['Locals','Regionals','Nationals'][i]}</div>` : `<div class="k o big" data-a="stgo">${I('map')}Enter ${['Locals','Regionals','Nationals'][i]}<kbd style="color:#fff7ec;border-color:#fff7ec">Enter</kbd></div>`;
  return `${bgCity(i + 1)}<div class="stg${ph ? ' m' : ''}" data-a="stgo"><div class="stcap">${i ? `${['Locals','Regionals'][i-1]} cleared · ${wonCount(run)}/10 wins` : run.extraKit ? `+${run.extraKit.count} Extra Deck cards${run.extraKit.tuner ? ' · Tuner in Binder' : ''}` : 'Your run starts'}</div>
    <img class="stimg" src="${PKG}title-${k}.jpg?v=2&b=1798868486" alt="">${routeMarks(run,i)}${line}<div class="stgo">${go}<div class="sttap">Tap anywhere to continue</div></div></div>`;
}
/* a cast member's short name ("Old Man Tetsu" is Tetsu, not Old; "Dr. X" keeps the Dr.) */
const SN = n => { const w = String(n || '').split(' '); return w[0] === 'Dr.' ? w.slice(0, 2).join(' ') : /^(Old|Big|Lil|Little|Young|Mr\.|Ms\.|Mrs\.)$/.test(w[0]) && w.length > 1 ? w[w.length - 1] : w[0]; };
const RVQ = x => x.src === 'drop' ? [I('crown'), (x.ev ? x.ev === 'boss' : x.line.includes('boss')) ? 'Boss drop' : 'Run drop'] : x.src === 'first' ? [I('sparkles'), x.kind === 'board' ? `${x.name} board` : x.kind === 'sleeve' ? `${x.name} sleeve` : x.name || 'First boss win'] : [I('trophy'), x.kind === 'board' ? `${x.name} board` : x.kind === 'sleeve' ? `${x.name} sleeve` : x.name];
function revealScr() {
  const q = V.rq || [], i = V.ri || 0, x = q[i], ph = PHONE(), skip = `<div class="rvskip" data-a="rvskip">Skip all</div>`;
  const chips = on => `<div class="rvq">${q.map((y, j) => { if (ph && q.length > 3 && j !== on) return ''; const [ic, t] = RVQ(y); return `<span${j === on ? ' class="on"' : ''}>${ic}${esc(t)}</span>`; }).join('')}</div>`;
  if (V.rcase) { const boss = V.rwho, wait = !!V.rwait;
    return `${bgStage(V.fmt && RUN.load(V.fmt))}<div class="rv${ph ? ' m' : ''}" style="--rc:#ffc54a">${wait ? '' : `${skip}<div class="rvc">${q.length} reward${q.length === 1 ? '' : 's'}</div>${chips(-1)}`}<div class="rvcase"><div class="rvcrown">${I(boss ? 'crown' : 'trophy')}</div></div>
      <h1>${boss ? 'Boss drop' : 'Run rewards'}</h1><p>${boss ? `${esc(boss)} left something behind.` : 'You cleared Retro City.'}</p>${wait ? '' : '<div class="k o big" data-a="rvopen">Open it</div>'}</div>`; }
  const col = { c: '#cdbfae', r: '#5fd1c4', e: '#b88af5', l: '#ffd45a', m: '#ff7ad9' }[x.rar] || '#ffc54a', last = i >= q.length - 1;
  const pic = x.kind === 'board' && RW.boardArt(x.id) ? `<img class="rvitem" src="${RW.boardArt(x.id)}" alt="">` : x.kind === 'pack' ? `<span class="rvitem pk" style="background-image:url(assets/art/${x.art}.webp),url(img/${x.art}.webp)"></span>` : x.kind === 'sleeve' && (GX_SLEEVES[x.id] || x.set) ? `<img class="rvitem sv" src="${sleeveUrl(x.id)}" alt="">` : '';   // sleeves show their art since it landed (visual-design, 2026-12-13)
  const act = RW.ACT_NAME[x.kind] || 'Nice', actA = x.kind === 'title' ? 'rvwear' : x.kind === 'board' ? 'rvboard' : x.kind === 'sleeve' ? 'rvsleeve' : 'rvnext';
  const nm = x.kind === 'board' ? `${x.name} board` : x.kind === 'sleeve' ? `${x.name} sleeve` : x.name;
  const pop = V.rpop ? ' pop' : ''; V.rpop = 0;
  return `${bgStage(V.fmt && RUN.load(V.fmt))}<div class="rv${ph ? ' m' : ''}${pop}" style="--rc:${col}">${skip}<div class="rvc">${i + 1} of ${q.length}</div>${chips(i)}<div class="rays"></div>
    <div class="rvk">${x.rar ? rchip(x.rar) : ''}<b>${esc(RW.KIND_NAME[x.kind] || x.kind)}</b></div>${pic}<h1>${esc(nm)}</h1><p>${esc(x.line || '')}</p>
    <div class="rvb">${actA === 'rvnext' ? '' : `<div class="k big" data-a="rvnext">${last ? 'Continue' : 'Next'}</div>`}<div class="k o big" data-a="${actA}">${esc(actA === 'rvnext' && last ? 'Continue' : act)}</div></div></div>`;
}
/* rewards skipped with Skip all, kept apart from the run (the run end offers Open N drops) */
const UNK = f => RUN.profileKey('lrplay:gauntlet:unseen:' + f);
const unseen = f => { try { return JSON.parse(localStorage.getItem(UNK(f)) || '[]'); } catch (e) { return []; } };
const setUnseen = (f, a) => { try { a.length ? localStorage.setItem(UNK(f), JSON.stringify(a)) : localStorage.removeItem(UNK(f)); } catch (e) {} };
/* the reveal plays its queue, then calls V.rthen */
function reveal(items, who, then, noCase) { if (!items.length) return then(); V.rq = items; V.ri = 0; V.rcase = !noCase; V.rwho = who; V.rthen = then; go('reveal'); }
/* a drop the server is rolling: the closed case stands there until it answers (a few seconds at most). Leaving is safe: run.post brings this step back */
function withDrop(ask, who, then) {
  if (!ask) return then(null);
  const mine = V.rwait = {}; V.rq = []; V.ri = 0; V.rcase = true; V.rwho = who; go('reveal');
  ask.then(got => { if (V.rwait !== mine) return; V.rwait = null; if (V.scr === 'reveal') then(got); });
}
function revealNext() { if (++V.ri < V.rq.length) return draw(); const t = V.rthen; V.rq = null; V.rthen = null; t?.(); }
function endScr(run) {
  const won = !!run.champion, f = run.fmt, ph = PHONE(), w = wonCount(run), hard = run.mode === 'hardcore', lostAt = RUN.way(run)[run.stop];
  const quit = run.kEnd === 'quit', killer = !won && !quit && lostAt && lostAt.d != null ? castOf(run, run.stop) : null,   /* Give up: no 'lost to' or taunt from a duelist you didn't lose to (2026-12-15 playtest) */ k = won ? 'nationals' : STK[lostAt ? lostAt.stage : 0];
  const tix = (run.earned || 0).toLocaleString(), fname = c => c.name.toLowerCase().replace(/[^a-z]+/g, '-');
  const losses=(run.log||[]).filter(x=>x.lost).length;
  const build=({own:'Saved deck',starter:'Starter',pure:'Pure draft',draft:'Theme draft',sealed:'Sealed',quick:'Quick build'})[run.start]||'Gauntlet';
  const record=`<div class="record">${routeMarks(run,lostAt?.stage)}<div>${build} · ${w}W / ${losses}L · ${tix} Credits earned</div></div>`;
  const hero = won ? `<div class="hero gold victory" style="background-image:url(${PKG}scene-${k}.png)"><div class="hcap">${hard ? 'Hardcore run cleared' : 'Run cleared'} · ${esc(fmtN(f))}</div><h1>${hard ? 'Last one standing' : 'Retro City champion'}</h1>
      <div class="hst">${losses===0?"Undefeated · ":""}10 of 10 duels won</div><div class="hb3">${[0, 1, 2].map(i => `<i style="background-image:url(assets/gauntlet-faces/${fname(castOf(run, bossOf(run, i)))}.png)"><b>${I('check')}</b></i>`).join('')}</div></div>`
    : `<div class="hero lost" style="background-image:url(${PKG}scene-${k}.png)"><div class="hcap">Run over · ${esc(['Locals', 'Regionals', 'Nationals'][lostAt ? lostAt.stage : 0])}</div><h1>${quit || (run.log[run.log.length - 1] || {}).lost === 'left' ? 'Run ended' : 'Knocked out'}</h1><div class="hst">${quit ? 'Gave up at duel' : 'Duel'} ${lostAt && lostAt.n ? lostAt.n : w + 1} of 10${killer ? ` · lost to ${esc(killer.name)}` : ''}</div>${killer ? `<i class="hface" style="background-image:url(assets/gauntlet-faces/${fname(killer)}.png)"></i>` : ''}</div>`;
  const lv = run.xpTot != null ? xpLevel(run.xpTot) : null;   // the run-end XP box, as the mock-up draws it (screens-a run end)
  const xp = `<div class="cap">XP</div><div class="big2" style="margin-top:10px">+${(run.xp || 0).toLocaleString()} XP</div><p style="margin-top:6px">${won ? 'A computer duel counts twice for a full run.' : w ? `For the ${w} duel${w === 1 ? '' : 's'} you won.` : 'Only wins earn XP in the Gauntlet.'}</p>
    ${lv ? `<div class="xpb"><i style="width:${Math.round(100 * lv.into / lv.need)}%"></i></div><div class="xpl"><span>Level ${lv.level}</span><span>Level ${lv.level + 1}</span></div>` : ''}`;
  const keys = run.deck.main.slice(0,3);
  const finalMix=run.deck.main.reduce((a,id)=>{const r=rec(f,id);a[mon(r)?0:r?.k==='spell'?1:2]++;return a},[0,0,0]);
  const deckA = run.start === 'own' ? `<div class="cap">Your deck</div><h3>${esc(run.savedAs || '')}</h3><p>${won ? `Cleared${run.mode === 'hardcore' ? ' on Hardcore' : ''}. The clear is on this deck's record.` : 'Your saved deck is unchanged.'}</p>`
    : run.unsaved ? `<div class="cap">Deck not saved</div><h3>${esc(run.unsaved)}</h3><div class="k sm" data-a="savedeck" style="margin:10px 0 12px">${I('deck')}Save deck</div>`
    : `<div class="cap">Deck saved</div><h3>${esc(run.savedAs || '')}</h3><p>${won ? 'Your final 40, in My decks.' : 'In My decks as it ended.'}</p>`;
  const deck = deckA + `<p>${finalMix[0]} Monsters · ${finalMix[1]} Spells · ${finalMix[2]} Traps</p><div class="mini3">${keys.map(id => `<img src="${IMG(id)}"${rdA(f, id)}>`).join('')}</div>`;
  const R1 = RW.runRewards(run), nm = x => x.kind === 'board' ? `${x.name} board` : x.kind === 'sleeve' ? `${x.name} sleeve` : x.name;
  const R6 = R1.length > 6 && !V.rwall ? R1.slice(0, 5) : R1, more = R1.length - R6.length, un = unseen(f).length;
  const rew = `<div class="cap">${won ? 'Rewards this run' : 'You keep'}</div>${R1.length ? `<div class="rwl${V.rwall ? ' all' : ''}">${R6.map(x => `<div>${x.rar ? rchip(x.rar) : ''}<b>${esc(nm(x))}</b><span>${esc(RW.KIND_NAME[x.kind] || '')}</span></div>`).join('')}${more ? `<div class="rwmore" role="button" data-a="rwall" style="cursor:pointer"><b>+${more} more</b><span>Show all</span></div>` : ''}</div>` : ''}${un ? `<div class="k sm" data-a="rvagain">${I('sparkles')}Open ${un} drop${un === 1 ? '' : 's'}</div>` : `<p>${run.start === 'own' ? (R1.length ? 'Rewards you earned stay yours.' : won ? 'You already have every reward from own-deck runs.' : 'Beat a boss to earn a Common or Rare reward.') : R1.length ? 'Boards, sleeves and drops you earned stay yours.' : 'Beat a boss to earn its board and sleeve.'}</p>`}`;
  const btns = `<div class="k big" data-a="home">${I('house')}Home</div><div class="k o big" data-a="new">${I('again')}${won ? 'New run' : 'Start a new run'}</div>`;
  if (ph) return phone(bgStage(run), won ? 'Run complete' : 'Run over', `${hero}${record}${killer ? sayH(killer, 0) : ''}<div class="ecm">${rew}</div><div class="ecm">${xp}</div><div class="ecm">${deck}</div><div class="k homek" data-a="home">${I('house')}Home</div>`, `<div class="k o" data-a="new">${I('again')}${won ? 'New run' : 'Start a new run'}</div>`, { noBack: 1, tabs: 'Duel' });
  return `${bgStage(run)}${head(won ? 'Run complete' : 'Run over', ['Home', 'Gauntlet', fmtN(f)], { noBack: 1 })}<div class="end2">${hero}${record}${killer ? sayH(killer, 0) : ''}<div class="ecards"><div class="pl${won ? ' gold' : ''}">${rew}</div><div class="pl">${xp}</div><div class="pl">${deck}</div></div><div class="acts">${btns}</div></div>`;
}

/* ================= the map: round 7 option A, daytime (Zack, 2026-12-12), on the baked pictures (tools/gauntlet-bake.mjs) ================= */
let MAP = null, MAPLOAD = false, mapFailed = false;
async function loadMap() {
  if (MAP || MAPLOAD) return;
  MAPLOAD = true;
  prepareStopStyles();
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('assets/gauntlet-art/map.json?v=1277&b=1798868486', { signal: controller.signal, cache: attempt ? 'reload' : 'default' });
      if (!res.ok) throw Error('Map unavailable');
      const data = await res.json();
      if (!data.phone?.stages || !data.web?.stages) throw Error('Missing road');
      MAP = data;
      break;
    } catch { if (!attempt) await new Promise(resolve => setTimeout(resolve, 350)); }
    finally { clearTimeout(timeout); }
  }
  MAPLOAD = false;
  mapFailed = !MAP;
  if (V.scr === 'map' && G.cur() === 'gauntlet') draw();
}
const SI = (k, x, y, s, col = '#ffc54a', sw = 2) => `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${P[k]}</g>`;
/* what each duelist says after the duel: [when they beat you, when you beat them] (visual-design's lines, OK'd by Zack 2026-12-12; mockups/gauntlet/faces/handoff/lines.json) */
const SAYS = { "Kazuki Kuroi": ["Told you. They always get back up.", "Huh. You put them down for good. Respect."], "Blaze Kagari": ["Slow and steady. Burned right down to zero.", "You hit faster than I burn. Fine. Go."], "Old Man Tetsu": ["Come back next week, kid. Locals is every Friday.", "Well now. That's a new trick. Regionals is that way."], "Jinx Morita": ["Oops. Looks like your whole deck fell out.", "You kept your cards in your deck. Nobody does that."], "Turbo Jin": ["Done already? I barely warmed up.", "Okay, okay. You're quick. I'm quicker next time."], "Dusk Amari": ["The valley keeps what it takes.", "You walked out of the valley. Not many do."], "Ren Takeda": ["Still zero. Train harder.", "One loss this month. I'll remember your face."], "Mirai Kurogane": ["Cute deck. You can have it back after the trophy photo.", "So that's what losing feels like. Nationals is yours to lose."], "Rocky Tanabe": ["Good harvest this year.", "You pulled my crop up by the roots. Good duel."], "Madame Midori": ["Locked, darling. From the first turn.", "You found the key. How rude."], "Coach Ikazuchi": ["Go home and practice the basics.", "Textbook play. I couldn't have coached it better."], "Dr. Yoru Shinsei": ["As predicted. Run it back when you have a new question.", "An answer I didn't have. Retro City has a new champion."], "Doc Kenzo": ["The experiment was a success. For me.", "Back to the lab. The formula needs work."], "Neko Nana": ["Nap time for you. Good kitties.", "You beat my cats? Nobody beats my cats."] };
const sayH = (c, k) => { const l = (SAYS[c.name] || [])[k]; return l ? `<div class="say"><i style="background-image:url(assets/gauntlet-faces/${fslug(c)}.png)"></i><div><b>${esc(c.name)}</b><span>“${esc(l)}”</span></div></div>` : ''; };
const sideOpts = run => { const o = RUN.forkOpts(RUN.way(run)[run.stop]); return RUN.flipped(run, run.stop) ? o.reverse() : o; };   // left to right, as the map shows them
const FORKLINE = { pack: 'Buy cards and packs with Credits.', shop: 'Buy cards and packs with Credits.', arcade: 'Bet Credits on the machines, win Arcade Coins.', cut: 'Take a card out of your deck.' };
const EVN0 = { pack: ['store', 'Card Shop', 'Cards and packs'], shop: ['store', 'Card Shop', 'Cards and packs'], trader: ['store', 'Card Shop', 'Cards and packs'], arcade: ['pad', 'Arcade', 'Games and prizes'], cut: ['cut', 'Cut a card', 'Trim your deck'] };
const EVN = new Proxy(EVN0, { get: (o, k) => k === 'shop' && OWNR ? OWNSTOP : o[k] });
const MVENUE = { web: ['The Locals · your block', 'Riverside Convention Center', 'Retro City Arena · downtown'], phone: ['The Locals', 'Convention Center', 'Retro City Arena'] };
const fslug = c => c.name.toLowerCase().replace(/[^a-z]+/g, '-');
function mapScr(run) {
  const ph = PHONE(), M = MAP && MAP[ph ? 'phone' : 'web'];
  if (!M) { if (!mapFailed) loadMap(); return `${bgStage(run)}<div class="roadStatus" role="status">${mapFailed ? 'Retro City couldn’t load.<button class="k o" data-a="retrymap">Try again</button>' : 'Loading Retro City…'}<button class="k" data-a="pause">Pause run</button></div>`; }
  const W = M.W, K = M.K, RB = M.RB, F1 = M.F1, F2 = M.F2, ROADW = M.ROADW, C0 = W / 2, cur = RUN.way(run)[run.stop] || RUN.way(run)[RUN.way(run).length - 1], curSt = cur.stage;
  const stOf = i => i < run.stop ? 'done' : i === run.stop ? 'now' : 'locked';
  /* a fork's side: the one taken is done (or now, once picked), the other skipped; an untaken fork is both now */
  const sideOf = (i, k) => { const s = stOf(i), x = RUN.way(run)[i]; if (!x.alt || s === 'locked') return s; const p = (run.pick || {})[i] || (s === 'done' ? x.s : null); return !p ? s : p === k ? s : 'skip'; };
  const RR = x => x.boss ? RB.boss : x.s ? RB.ev : RB.n;
  const ringCol = s => s === 'done' ? '#45b07a' : s === 'now' ? '#ff7a3d' : '#e9dcc4', curseAt = cursesOf(run).length ? nextDuelAt(run) : -1;
  const lines = (x, i) => { if (x.s) { const e = EVN[x.s], s = sideOf(i, x.s); return [e[1], s === 'done' ? 'Done' : s === 'skip' ? 'Skipped' : e[2]]; } const c = castOf(run, i);
    return [c.name, x.boss ? (x.final ? 'Final boss' : 'Boss') : RUN.twistOf(run, i) ? 'Twist duel' : 'Duel ' + x.n]; };   // no deck name on the map labels (Zack, 2026-12-13)
  function pbox(x, y, R, lp, l1, l2) { const w = Math.max(l1.length * F1 * .57, l2.length * F2 * .62) + (ph ? 16 : 22), h = ph ? 36 : 42, g = ph ? 5 : 8; let L, T;
    if (lp === 'r') { L = x + R + g; T = y - h / 2; } else if (lp === 'l') { L = x - R - g - w; T = y - h / 2; } else { L = x - w / 2; T = y + R + g; }
    if (ph) L = Math.max(3, Math.min(W - w - 3, L)); return { L, T, w, h }; }
  const plate = (b, l1, l2, s, hot) => `<g class="pl"><rect x="${b.L}" y="${b.T + (ph ? 2.5 : 3.5)}" width="${b.w}" height="${b.h}" rx="${5 * K}" fill="#120a06" opacity=".8"/><rect x="${b.L}" y="${b.T}" width="${b.w}" height="${b.h}" rx="${5 * K}" fill="${s === 'locked' ? '#ece2cf' : '#fbf4e4'}" stroke="${s === 'now' ? '#f0500f' : '#2a1c12'}" stroke-width="${(s === 'now' ? 2.2 : 1.5) * K}"/>
    <text x="${b.L + b.w / 2}" y="${b.T + F1 + (ph ? 2 : 3)}" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="${F1}" fill="#2a1c12">${esc(l1)}</text>
    <text x="${b.L + b.w / 2}" y="${b.T + b.h - (ph ? 6 : 8)}" text-anchor="middle" font-family="Space Mono" font-size="${F2}" fill="${hot ? '#c43e08' : '#6a5442'}">${esc(l2)}</text></g>`;
  const badge = (x, y, k, fill) => { const r = ph ? 10 : 8.5 * K; return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#2a1c12" stroke-width="${1.6 * K}"/>${SI(k, x, y, r * 1.2, '#fff7ec', 3)}`; };
  function medal(pf, x0, i, x, y, lp) {
    const c = castOf(run, i), R = RR(x0), s = stOf(i), lock = s === 'locked', boss = !!x0.boss;
    let o = `<g class="nd ${s}" data-i="${i}"${s === 'now' ? ' data-a="go"' : DEV ? ` data-a="devjump:${i}"` : ''}>`;
    if (s === 'now') o += `<circle cx="${x}" cy="${y}" r="${R + 8 * K}" fill="rgba(255,210,31,.18)" stroke="#ffd21f" stroke-width="${3 * K}"/>`;
    if (boss) o += `<circle cx="${x}" cy="${y}" r="${R + 5 * K}" fill="#2a1c12"/><circle cx="${x}" cy="${y}" r="${R + 3.5 * K}" fill="none" stroke="${lock ? '#b9a06a' : '#ffc54a'}" stroke-width="${2.5 * K}" stroke-dasharray="${2 * K} ${2.6 * K}"/>`;
    o += `<circle cx="${x}" cy="${y}" r="${R}" fill="${boss ? (lock ? '#c9ad6a' : '#ffc54a') : ringCol(s)}" stroke="#2a1c12" stroke-width="${2 * K}" filter="url(#${pf}sh)"/>
      <circle cx="${x}" cy="${y}" r="${R - 4 * K}" fill="${boss ? '#4a2f52' : '#3d3550'}"/><image href="assets/gauntlet-faces/${fslug(c)}.png" style="image-rendering:pixelated" x="${x - R}" y="${y - R + R * .1}" width="${R * 2}" height="${R * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${pf}cp-${i})"/>
      <circle cx="${x}" cy="${y}" r="${R - 4 * K}" fill="none" stroke="#2a1c12" stroke-width="${1.4 * K}"/>`;
    if (boss) o += `<g transform="translate(0 ${y - R - 9 * K})"><rect x="${x - 11 * K}" y="${-7 * K}" width="${22 * K}" height="${14 * K}" rx="${3 * K}" fill="#2a1c12"/>${SI('crown', x, 0, 12 * K, '#ffd21f', 2.4)}</g>`;
    const mk = s === 'done' ? ['check', '#45b07a'] : lock ? ['lock', '#2a1c12'] : null;
    if (mk) o += badge(x + R * .74, y - R * .74, ...mk);
    if (RUN.twistOf(run, i)) o += badge(x - R * .74, y - R * .74, 'flame', '#e8501a');
    if (i === curseAt) { const n = cursesOf(run).length, t = ph ? String(n) : `${n} ${n === 1 ? 'curse' : 'curses'}`, fs = ph ? 13 : 9.5 * K, h = fs * 1.75, w = fs * (2.2 + t.length * .6), bx = x + R * .55, by = y - R * .95;
      o += `<g><rect x="${bx}" y="${by - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="#c8331f" stroke="#fff" stroke-width="${ph ? 2 : 1.5 * K}"/>${SI('skull', bx + fs * .95, by, fs * 1.05, '#fff', 2.2)}<text x="${bx + fs * 1.65}" y="${by + fs * .35}" font-family="Space Grotesk" font-weight="700" font-size="${fs}" fill="#fff">${t}</text></g>`; }   /* a curse from the Arcade waits on this duel (CURSES) */
    const [l1, l2] = lines(x0, i);
    return o + plate(pbox(x, y, R, lp, l1, l2), l1, l2, s, !!RUN.twistOf(run, i)) + '</g>';
  }
  function evStop(x0, i, x, y, lp) {
    const [ic] = EVN[x0.s], R = RR(x0), s = sideOf(i, x0.s), lock = s === 'locked' || s === 'skip', w = R * 2.1, h = R * 1.9;
    let o = `<g class="ev ${s}" data-i="${i}"${s === 'now' ? ` data-a="go:${x0.s}"` : DEV ? ` data-a="devjump:${i}"` : ''}>`;
    const sc = x0.s === 'arcade' ? ['#7b4fd6', '#ffd21f'] : x0.s === 'shop' ? ['#e8501a', '#fbf4e4'] : ['#3fa7a0', '#fbf4e4'];
    o += `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${4 * K}" fill="${lock ? '#cdbf9f' : '#f3e6c8'}"/>`;   /* a solid shop front, so the map does not show through (Zack, 2026-12-13: "those checkpoint icons are see thru") */
    for (let j = 0; j < 6; j++) o += `<rect x="${x - w / 2 + j * w / 6}" y="${y - h / 2}" width="${w / 6}" height="${h * .3}" fill="${j % 2 ? sc[1] : sc[0]}" ${lock ? 'opacity=".55"' : ''}/>`;
    o += `<path d="M${x - w / 2} ${y - h / 2 + h * .3} h${w}" stroke="#2a1c12" stroke-width="${1.6 * K}"/><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${4 * K}" fill="none" stroke="#2a1c12" stroke-width="${2 * K}"/>`;
    o += `<circle cx="${x}" cy="${y + h * .14}" r="${R * .58}" fill="#2a1c12"/>${SI(ic, x, y + h * .14, R * .72, lock ? '#9c8466' : '#ffc54a')}`;
    if (s === 'now') o = o.replace('<rect', `<rect x="${x - w / 2 - 6 * K}" y="${y - h / 2 - 6 * K}" width="${w + 12 * K}" height="${h + 12 * K}" rx="${7 * K}" fill="rgba(255,210,31,.18)" stroke="#ffd21f" stroke-width="${3 * K}"/><rect`);
    const mk = s === 'done' ? ['check', '#45b07a'] : s === 'locked' ? ['lock', '#2a1c12'] : null;
    if (mk) o += badge(x + w / 2 - 2 * K, y - h / 2 + 2 * K, ...mk);
    const [l1, l2] = lines(x0, i);
    return o + plate(pbox(x, y, h / 2, lp, l1, l2), l1, l2, s) + '</g>';
  }
  const cubic = (p, q) => { const ym = (p[1] + q[1]) / 2; return `M${p[0]} ${p[1]} C${p[0]} ${ym} ${q[0]} ${ym} ${q[0]} ${q[1]}`; };
  const glow = g => `<path d="${cubic(g.a, g.b)}" fill="none" stroke="rgba(255,210,31,.42)" stroke-width="${ROADW + (ph ? 12 : 16)}" stroke-linecap="round"/>`;
  const route = g => `<path d="${cubic(g.a, g.b)}" fill="none" stroke="rgba(240,230,210,.8)" stroke-width="${ph ? 1.4 : 1.8}" stroke-dasharray="${ph ? '6 5' : '9 7'}" stroke-linecap="round"/>`;
  const isNext = g => g.to === run.stop && g.from !== -1 || (g.from === -1 && run.stop === 0);
  // The baked street ends below each nameplate. Bridge it behind the opaque
  // stop so a shorter label (Done / Skipped) never exposes a gap.
  function joinRoad(S,g) {
    const dest = [S.stops[g.to], S.alts?.[g.to]].find(p=>p && p[0]===g.b[0]);
    if (!dest || dest[1]>=g.b[1]) return '';
    const d = `M${g.b}V${dest[1]}`, edge=ph?3:4;
    return `<g class="roadjoin" fill="none" pointer-events="none"><path d="${d}" stroke="#3b3644" stroke-width="${ROADW+edge+4}"/><path d="${d}" stroke="#d8d0e0" stroke-width="${ROADW+edge+1}"/><path d="${d}" stroke="#686570" stroke-width="${ROADW}"/><path d="${d}" stroke="#efe5cd" stroke-width="1.5" stroke-dasharray="${ph?'6 5':'9 7'}"/></g>`;
  }
  function band(S, i) {
    const pf = `b${i}`, ids = Object.keys(S.stops).map(Number), state = i < curSt ? 'done' : i === curSt ? 'now' : 'locked';
    const won = ids.filter(j => RUN.way(run)[j].d != null), wn = won.filter(j => run.done[j] && run.done[j].won).length;
    let o = `<svg class="r2svg r3svg" viewBox="0 0 ${W} ${S.H}" xmlns="http://www.w3.org/2000/svg"><defs>
      <filter id="${pf}sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${3 * K}" stdDeviation="0" flood-color="#120a06" flood-opacity=".75"/></filter>
      ${ids.filter(j => RUN.way(run)[j].d != null).map(j => `<clipPath id="${pf}cp-${j}"><circle cx="${S.stops[j][0]}" cy="${S.stops[j][1]}" r="${RR(RUN.way(run)[j]) - 4 * K}"/></clipPath>`).join('')}</defs>`;
    const took = g => { const x = RUN.way(run)[g.from]; if (!x || !x.alt || !S.alts || !S.alts[g.from]) return true; const p = (run.pick || {})[g.from] || x.s, fl = RUN.flipped(run, g.from), at = (p === x.alt) !== fl ? S.alts[g.from] : S.stops[g.from]; return Math.abs(g.a[0] - at[0]) < 1 && Math.abs(g.a[1] - at[1]) < 1; };   /* past a fork, only the road from the side taken lights */
    o += forkBld(S, run, W) + (S.under || '') + S.segs.map(g=>joinRoad(S,g)).join('') + S.segs.filter(g => isNext(g) && took(g)).map(glow).join('') + S.segs.map(route).join('') + (S.over || '');
    o += ids.map(j => { const x0 = RUN.way(run)[j], [x, y, lp] = S.stops[j], a = (S.alts || {})[j], fl = a && RUN.flipped(run, j), P = fl ? a : [x, y, lp], Q = fl ? [x, y, lp] : a; return x0.s ? evStop(x0, j, P[0], P[1], P[2]) + (a ? evStop({ ...x0, s: x0.alt }, j, Q[0], Q[1], Q[2]) : '') : medal(pf, x0, j, x, y, lp); }).join('') + '</svg>';
    const chip = state === 'done' ? `<span class="r3chip done">${I('check')}${ph ? 'Done' : 'Cleared'}</span>` : state === 'now' ? `<span class="r3chip now">${I('pin')}${ph ? 'Now' : "You're here"}</span>`
      : `<span class="r3chip lock">${I('lock')}${ph ? '' : `Beat ${esc(SN(castOf(run, bossOf(run, i - 1)).name))} to unlock`}</span>`;
    const ven = MVENUE[ph ? 'phone' : 'web'][i], sub = ph && state === 'locked' ? `Beat ${esc(SN(castOf(run, bossOf(run, i - 1)).name))} to unlock` : `${esc(ven)}<i>·</i><b>${wn} of ${won.length} won</b>`;
    return `<section class="r3b st${i + 1} ${state}" id="band${i + 1}"><div class="r3h s-${state}"><div class="r3t"><span class="r3k">Stage ${i + 1}</span><span class="r3n">${['Locals', 'Regionals', 'Nationals'][i]}</span></div><div class="r3v">${sub}</div>${chip}</div>
      <div class="r3art"><img class="pxbg" src="assets/gauntlet-art/${S.file}?v=1277&b=1798868486" width="${W}" height="${S.H}" alt="">${o}${state === 'locked' ? '<div class="r3dim"></div>' : ''}</div></section>`;
  }
  function link(kind, upper) {
    const L = M.links[kind], first = RUN.way(run).findIndex(x => x.stage === upper);
    const segs = L.segs.map(g => ({ ...g })), nx = run.stop === first;
    const lk = run.stop < first;   // the road into a locked stage is dimmed with it (Zack, 2026-12-13: "nationals road should also be darkened when locked")
    return `<div class="r3link-w${lk ? ' lk' : ''}" data-up="${upper}" data-k="${kind}"><div class="r7link"><img class="pxbg" src="assets/gauntlet-art/${L.file}?v=1277&b=1798868486" width="${W}" height="${L.H}" alt=""><svg class="r2svg r3link" viewBox="0 0 ${W} ${L.H}" xmlns="http://www.w3.org/2000/svg">${L.label || ''}${nx ? segs.map(glow).join('') : ''}${segs.map(route).join('')}</svg>${lk ? `<div class="r3dim lkd${run.stop < RUN.way(run).findIndex(x => x.stage === upper - 1) ? ' solid' : ''}"></div>` : ''}</div></div>`;
  }
  const col = `<div class="r3col v2">${band(M.stages[2], 2)}${link('freeway', 2)}${band(M.stages[1], 1)}${link('river', 1)}${band(M.stages[0], 0)}</div>`;
  /* the run panel and the next stop */
  const dn = Math.min(10, wonCount(run) + (cur.d != null ? 1 : 0)) || 1, hc = run.mode === 'hardcore';
  const pipsH = `<div class="r6pips">${RUN.way(run).filter(x => x.d != null).map(x => { const j = RUN.way(run).indexOf(x), d = run.done[j]; return `<i class="${d && d.won ? 'won' : j === run.stop ? 'now' : ''}${x.boss ? ' boss' : ''}"></i>`; }).join('')}</div>`;
  const rule = `<div class="r6rule">${hc ? `${I('skull')}<span>Hardcore: one loss ends the run</span>` : `${hearts(run.lives, 3)}<span>${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left</span>`}</div>`;
  const stat = `<div class="gstat"><div class="gs-top"><div><div class="gs-cap">Your run</div>${pipsH}${rule}</div><div class="gs-pts">${I('wallet')}<b>${run.tickets}</b><span>Credits</span></div></div>
    <div class="gs-grid"><div><b>${['Locals', 'Regionals', 'Nationals'][curSt]}</b><span>Stage ${curSt + 1} of 3</span></div><div><b>${dn}<small> / 10</small></b><span>Duel</span></div><div><b>${run.deck.main.length}</b><span>Cards in deck</span></div></div>
    <div class="gs-deck"><div class="gs-dn"><span class="gs-cap">Your deck</span><b>${esc(fmtN(run.fmt))} Gauntlet</b></div><div class="k sm" data-a="seedeck">${I('deck')}Edit deck</div></div></div>`;
  let next = '';
  /* back into the stop just left, until the next duel starts (Zack, 2026-12-16: "they go back to the map, but then they want to go back in the card shop") */
  const bk = run.back && run.back.at < run.stop && G.gauntletBack ? run.back : null, backK = bk ? `<div class="k gn-back" data-a="stopback">${I(EVN[bk.kind]?.[0] || 'store')}Back to ${esc(stopName(bk.kind))}</div>` : '';
  if (cur.d != null) { const c = castOf(run, run.stop), lv = cur.boss ? 'Boss' : LVN[run.level];
    next = `<div class="gnext r2next"><div class="gs-cap">Next stop · ${esc(MVENUE.phone[curSt])}</div>
      <div class="gn-opts"><div class="gn-o r2o on" data-a="go"><i class="r2m" style="background-image:url(assets/gauntlet-faces/${fslug(c)}.png);image-rendering:pixelated;background-color:#3d3550;background-size:cover"></i><div><b>${esc(c.name)}</b><small>${esc(c.title)}</small><span>${lv}</span></div></div></div>
      <p>${cur.final?'Win to finish the Gauntlet.':OWNR?'Win to advance with your deck.':'Win to choose a card, Credits or Coins.'} ${hc ? 'Lose and the run ends.' : 'Lose and it costs a life.'}</p>
      <div class="k o gn-go" data-a="go">${I('swords')}Meet ${esc(c.name)}</div>${backK}</div>`; }
  else if (cur.alt && !(run.pick || {})[run.stop]) {   /* a fork: pick one, the other is skipped */
    const opt = k => { const e = EVN[k]; return `<div class="gn-o r2o fk" data-a="go:${k}"><i class="fki">${I(e[0])}</i><div><b>${esc(e[1])}</b><span>${esc(k === 'shop' && OWNR ? 'Swap your Side Deck, scout, or rest.' : FORKLINE[k])}</span></div></div>`; };
    next = `<div class="gnext r2next"><div class="gs-cap">Next stop · ${esc(MVENUE.phone[curSt])}</div><p>Pick one. The other one is skipped.</p>
      <div class="gn-opts">${sideOpts(run).map(opt).join('<span class="fkor">or</span>')}</div></div>`; }
  else { const k = RUN.here(run).s, e = EVN[k];
    next = `<div class="gnext r2next"><div class="gs-cap">Next stop · ${esc(MVENUE.phone[curSt])}</div><p>${esc(e[1])}: ${esc(e[2])}.</p><div class="k o gn-go" data-a="go:${k}">${I(e[0])}Go to ${esc(e[1])}</div></div>`; }
  const effects = PU_ORDER.filter(k=>RUN.remaining(run,k)).map(k=>`<span>${I(RUN.POWERUPS[k].i)}${RUN.remaining(run,k)}</span>`);
  const badges=(run.upgrades||[]).filter(k=>k!=='chance'||!run.chanceUsed).map(k=>`<span>${I(RUN.UPGRADES[k][2])}</span>`);
  const buffs=effects.length||badges.length?`<button class="buffs" data-a="buffs">${badges.join('')}${effects.join('')}</button>`:'';
  const cuL = cursesOf(run), cuStrip = cuL.length && cur.d != null ? `<div class="custrip"><b>${I('skull')}${ph ? cuL.length + ' ' : ''}${cuL.length === 1 && ph ? 'Curse' : 'Curses'} on this duel</b>${cuL.map(k => esc(RUN.CURSES[k].t)).join(' · ')}${ph ? '' : '. They end when this duel ends.'}</div>` : '';
  if (ph) { const strip = `<div class="gstrip r6strip"><div class="gsm"><b>${cur.alt ? ((run.pick||{})[run.stop] ? 'Visit your stop' : 'Pick only one stop') : (cur.boss ? 'Boss' : 'Duel')+' '+cur.n+' of 10'}</b><span>${['Locals', 'Regionals', 'Nationals'][curSt]} · ${hc ? '1 loss ends it' : `${run.lives} ${run.lives === 1 ? 'life' : 'lives'}`}</span></div><div class="gsp">${I('wallet')}<b>${run.tickets}</b></div><button class="gsd" data-a="seedeck" aria-label="Edit your deck">${I('deck')}<b>${run.deck.main.length}</b></button></div>`;
    const hk = cur.d == null && RUN.here(run).s, fork = cur.alt && !(run.pick || {})[run.stop];
    const go = cur.d != null ? `${bk ? `<div class="k gn-back" data-a="stopback">${I(EVN[bk.kind]?.[0] || 'store')}${esc(stopName(bk.kind))}</div>` : ''}<div class="k o" data-a="go">${I('swords')}Meet ${esc(castOf(run, run.stop).name)}</div>`
      : fork ? `<div class="fkgo">${sideOpts(run).map(k => `<div class="k o" data-a="go:${k}">${I(EVN[k][0])}${esc(EVN[k][1])}</div>`).join('<span class="fkor">or</span>')}</div>`
      : `<div class="k o" data-a="go:${hk}">${I(EVN[hk][0])}${esc(EVN[hk][1])}</div>`;
    return `${bgStage(run)}${DEV ? '<div class="gdevmap">Preview: tap any stop to jump there</div>' : ''}<div class="gx gxB pm mapfull"><div class="pm-scroll r3ps v2" id="pmScroll">${col}</div><div class="mshade top"></div><div class="mshade bot"></div><div class="pm-top">${strip}${buffs}</div><div class="pm-go">${cuStrip}<div class="mapActions">${go}</div></div></div><div class="mfoot mfoot-t">${tabSpace()}</div>${mtop('Retro City', { backA: 'home', keys: keyA('pause', 'pause', 'Pause run') + keyA('giveup', 'x', 'Give up run') })}`; }
  return `${bgStage(run)}${DEV ? '<div class="gdevmap">Preview: tap any stop to jump there</div>' : ''}${head('Gauntlet · Retro City', ['Home', 'Duel', 'Gauntlet', fmtN(run.fmt)], { backA: 'home', giveup: 1 })}
    <div class="gx gxB mapfull"><div class="gx-main"><div class="r3w v2" id="r3w">${col}</div></div><div class="mshade top"></div><div class="gx-side">${stat}${buffs}${next}${cuStrip}</div></div>`;   /* the map fills the screen, the panels float over its right side (Zack, 2026-12-13) */
}
/* open the map on where you are: the current stop a little below the middle */
/* the first scroll can land before the screen is laid out, the map data has loaded or the art has its height (Zack, 2026-12-13:
   "still didnt start at bottom of map" on the preview), so it tries again as each of those arrives, until the player scrolls the map */
/* the Card Shop and Arcade buildings beside each fork (Zack picked option A, 2026-12-16: "make sure that only the buildings are changed").
   The map is baked without the old fork buildings (bake ?forkless), keeping their space; each new one stands in its old spot, bottom and road-side edge
   lined up, beside whichever stop is on that side this run, so a flipped fork swaps them. A side that had no building has none. */
function forkBld(S, run, W) {
  const ph = PHONE(), out = [], SP = S.spots || [];
  Object.keys(S.alts || {}).map(Number).forEach(j => { const x0 = RUN.way(run)[j], fl = RUN.flipped(run, j), y = S.stops[j][1];
    const kinds = fl ? [x0.alt, x0.s] : [x0.s, x0.alt];   // left, right
    [0, 1].forEach(side => { const sp = SP.filter(p => (p.id === j || p.id == null) && ((p.L + p.w / 2 < W / 2) === !side) && Math.abs(p.T + p.h - y) < 170)
        .sort((a, b) => Math.abs(a.T + a.h - y) - Math.abs(b.T + b.h - y))[0];
      const k = kinds[side] === 'arcade' ? 'arcade' : kinds[side] === 'shop' || kinds[side] === 'pack' ? 'shop' : null; if (!sp || !k) return;
      const w = ph ? 80 : 96, h = ph ? 64 : 124, L = side ? sp.L : Math.floor(sp.L + sp.w) - w, T = sp.T + sp.h - h;
      const action = j===run.stop && (!run.pick?.[j] || run.pick[j]===kinds[side]) ? 'go:'+kinds[side] : DEV ? 'devjump:'+j : '';
      out.push(`<image ${action?'style="cursor:pointer;image-rendering:pixelated" data-a="'+action+'"':''} href="assets/gauntlet-art/bld/${k}-a${ph ? '-s' : ''}.png?v=1277&b=1798868486" x="${Math.round(L)}" y="${Math.round(T)}" width="${w}" height="${h}"/>`); }); });
  /* the new buildings are 16 px wider than the old stores; where that edge reaches a neighbour (Locals' farmhouse and red house, a Regionals lamp post),
     those few pixels of the map are drawn again on top so the neighbour stays in front, as it was (found by comparing every spot, 2026-12-16) */
  const FRONT = { 'stage1-web.png': [[428, 403, 4, 124], [864, 503, 6, 24]], 'stage2-web.png': [[428, 864, 2, 5]] };
  (FRONT[S.file] || []).forEach(([x, y, w, h]) => out.push(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"><image href="assets/gauntlet-art/${S.file}?v=1277&b=1798868486" width="${W}" height="${S.H}" style="image-rendering:pixelated"/></svg>`));
  return out.join('');
}
let MSN = 0;
/* while the car drives, a redraw of the map (an opponent's line closing, a Kari tip) waits until it arrives: a redraw rebuilt the map under the car,
   stopped the drive and snapped to the next opponent (Zack, 2026-12-16: "it kind of just like jumped straight to Rocky at nationals") */
let DRIVING = 0, cancelCrossing;
function leaveRoad(){
  ++MSN;
  cancelCrossing?.();
  DRIVING=0;
  V.drawLater=0;
}
function driveDone() { if (!DRIVING) return; DRIVING = 0; if (V.drawLater) { V.drawLater = 0; draw(); } }
function placeRoad(run) {
  const wrap = document.querySelector('#s-gauntlet #r3w, #s-gauntlet #pmScroll');
  if (!wrap || !run || !MAP) return;
  // Stage art reserves its dimensions, so settle scroll before first paint.
  // Only a hidden stage needs to wait for layout.
  if (wrap.clientHeight) return mapScroll(wrap,run);
  const my = ++MSN;
  requestAnimationFrame(() => {
    if (my === MSN && wrap.isConnected && V.scr === 'map') mapScroll(wrap,run);
  });
}
function mapScroll(wrap,run) {
  const M = MAP[PHONE() ? 'phone' : 'web'], cur = RUN.way(run)[run.stop] || RUN.way(run)[RUN.way(run).length - 1], band = wrap.querySelector('#band' + (cur.stage + 1)); if (!band) return;
  const wr = wrap.getBoundingClientRect();
  /* the next stop sits near the top of the map (Zack, 2026-12-13: "next opponent needs to be top of screen") */
  const yOf = i => { const st = RUN.way(run)[i] ? RUN.way(run)[i].stage : cur.stage, b2 = wrap.querySelector('#band' + (st + 1) + ' .g-r3art'), p2 = (M.stages[st].stops[i] || [0, M.stages[st].H / 2]);
    const s = SK(); return b2 ? (b2.getBoundingClientRect().top - wr.top) / s + wrap.scrollTop + p2[1] * (b2.getBoundingClientRect().width / s / M.W) : 0; };
  const bot = wrap.scrollHeight - wrap.clientHeight, at = i => Math.max(0, Math.min(bot, yOf(i) - wrap.clientHeight * (PHONE() ? (i === 9 ? .43 : .3) : .26)));
  /* after a win, the map starts on the stop you just beat, then rolls up to the next one while the medals pop (Zack, 2026-12-13: "a progression animation after beating one") */
  const key = 'lrplay:gxseen:' + V.fmt, seen = +(sessionStorage.getItem(key) ?? run.stop);
  if (seen === run.stop - 1 && RUN.way(run)[seen]?.d != null && !matchMedia('(prefers-reduced-motion: reduce)').matches && !wrap.dataset.adv) {
    wrap.dataset.adv = '1'; sessionStorage.setItem(key, run.stop); MSN++;
    const was = wrap.querySelector(`[data-i="${run.stop - 1}"]:not(.g-skip)`), now = wrap.querySelector(`[data-i="${run.stop}"]`);
    const prevSt = RUN.way(run)[run.stop - 1] && RUN.way(run)[run.stop - 1].stage;
    DRIVING = Date.now();
    if (prevSt != null && prevSt !== cur.stage) return stageClear(wrap, run, cur.stage, was, now, at);
    if (hopDrive(wrap, run, run.stop - 1, run.stop, was, now, at)) return;
    DRIVING = 0;
    wrap.scrollTop = at(run.stop - 1); if (was) was.classList.add('g-beat');
    wrap.scrollTo({ top: at(run.stop), behavior: 'smooth' });
    setTimeout(() => { if (now) now.classList.add('g-arrive'); }, 550);
    return;
  }
  sessionStorage.setItem(key, run.stop); if (!wrap.dataset.adv) wrap.scrollTop = at(run.stop);
}

/* the car rides on its own layer over the whole map (stages, strips and all), in the map's scroll space */
const SVGNS = 'http://www.w3.org/2000/svg';
function carLayer(wrap) { let o = wrap.querySelector(':scope > .g-carl'); if (!o) { if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
    o = document.createElementNS(SVGNS, 'svg'); o.setAttribute('class', 'g-carl'); o.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:30;overflow:visible'; wrap.appendChild(o); }
  o.setAttribute('width', wrap.scrollWidth); o.setAttribute('height', wrap.scrollHeight); return o; }
/* the web game is drawn at 1920x1080 and shrunk to fit the window, so on-screen sizes are divided by that shrink before they're mixed with
   scroll positions and the map's own sizes (Zack, 2026-12-15: "The car isn't even on the road on web... It's like in the grass": in any window
   smaller than 1920x1080 the car and the map's scroll were placed off by the shrink) */
const SK = () => { const st = document.getElementById('stage'); return st && st.offsetWidth ? st.getBoundingClientRect().width / st.offsetWidth || 1 : 1; };
const svgK = el => { const vb = el.viewBox.baseVal; return vb && vb.width ? el.getBoundingClientRect().width / SK() / vb.width : 1; };
function toC(wrap, el, x, y) { const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect(), k = svgK(el), s = SK(); return [(r.left - w.left) / s + wrap.scrollLeft + x * k, (r.top - w.top) / s + wrap.scrollTop + y * k]; }
const carSvg = (cw, chh, k) => `<g transform="scale(${k})"><ellipse cx="2" cy="3" rx="${cw * .55}" ry="${chh * .52}" fill="rgba(20,16,30,.35)"/><image href="assets/gauntlet-art/car.png?v=1277&b=1798868486" x="${-cw / 2}" y="${-chh / 2}" width="${cw}" height="${chh}" style="image-rendering:pixelated"/></g>`;
/* every win drives the car along the road to the next stop (Zack, 2026-12-13: "animate every time you progress"); false when it can't (a fork not picked yet) */
function hopDrive(wrap, run, from, to, was, now, at) {
  const ph = PHONE(), M = MAP[ph ? 'phone' : 'web'], x0 = RUN.way(run)[from], x1 = RUN.way(run)[to]; if (!x0 || !x1 || x0.stage !== x1.stage || (x1.alt && !(run.pick || {})[to])) return false;
  const S = M.stages[x0.stage], pos = i => { const x = RUN.way(run)[i]; if (!x.alt || !S.alts || !S.alts[i]) return S.stops[i]; const p = (run.pick || {})[i] || x.s, fl = RUN.flipped(run, i); return (p === x.alt) !== fl ? S.alts[i] : S.stops[i]; };
  const A = pos(from), B = pos(to), near = (p, q) => p && q && Math.abs(p[0] - q[0]) < 1 && Math.abs(p[1] - q[1]) < 1, g = S.segs.find(g => g.from === from && g.to === to && near(g.a, A) && g.b[0] === B[0]);
  const svg = wrap.querySelector('#band' + (x0.stage + 1) + ' svg.g-r3svg, svg.r3svg'); if (!g || !svg) return false;
  const ym = (g.a[1] + g.b[1]) / 2, path = document.createElementNS(SVGNS, 'path'); path.setAttribute('d', `M${g.a} C${g.a[0]},${ym} ${g.b[0]},${ym} ${g.b} V${B[1]}`); path.setAttribute('fill', 'none'); svg.appendChild(path);
  const len = path.getTotalLength(), CS = ph ? .5 : .64, car = document.createElementNS(SVGNS, 'g'); car.innerHTML = carSvg(32 * CS, 58 * CS, svgK(svg)); carLayer(wrap).appendChild(car);
  if (was) was.classList.add('g-beat');
  const frame = q => { const a = len * q, pt = path.getPointAtLength(a), p2 = path.getPointAtLength(Math.min(len, a + 2)), p1 = path.getPointAtLength(Math.max(0, a - 2)), ang = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI - 90;
    const cp = toC(wrap, svg, pt.x, pt.y); car.setAttribute('transform', `translate(${cp[0]} ${cp[1]}) rotate(${ang})`); wrap.scrollTop = y0 + (y1 - y0) * q; };
  /* the screen goes one way only, from the stop you beat to the next, with the car's own easing; it never snaps to the car and back (Zack, 2026-12-15: "It can't go up and then back. We have to stay where we're at and then move up") */
  const y0 = at(from), y1 = at(to); wrap.scrollTop = y0; frame(0);
  let t0 = 0, done = false; const end = () => { if (done) return; done = true; frame(1); path.remove(); car.style.transition = 'opacity .3s'; car.style.opacity = 0; setTimeout(() => car.remove(), 350);
    if (now) now.classList.add('g-arrive'); driveDone(); };
  const tick = ts => { if (!wrap.isConnected) return; if (!t0) t0 = ts; const t = Math.min(1, (ts - t0) / 1150), e = t * (1 + t - t*t); frame(e); if (t < 1) requestAnimationFrame(tick); else end(); };
  requestAnimationFrame(tick); return true;
}

/* the stage-clear drive (visual-design's journey spec, Zack 2026-12-13: "option B long, and lets do our progress as a car instead of a dot"):
   the beaten boss pops, a gold line draws up the road between the stages with the orange car at its head while the map follows it,
   the bridge lamps come on as it crosses, the next stage's dim fades, a "Stage N unlocked" plate shows, then the first stop pops in.
   A tap or key skips to the end. Transform, opacity and stroke-dash only. */
function stageClear(wrap, run, st, was, now, at) {
  const ph = PHONE(), M = MAP[ph ? 'phone' : 'web'], kind = st === 1 ? 'river' : 'freeway', L = M.links[kind], NS = 'http://www.w3.org/2000/svg';
  const lk = wrap.querySelector(`.g-r3link-w[data-up="${st}"]`), svg = lk && lk.querySelector('svg'), band = wrap.querySelector('#band' + (st + 1) + ' .g-r3art');
  if (!svg || !band) { wrap.scrollTop = at(run.stop); DRIVING = 0; return; }
  const RW = ph ? 12 : 18, d = L.segs.map((g, i) => { const ym = (g.a[1] + g.b[1]) / 2; return (i ? '' : `M${g.a}`) + ` C${g.a[0]},${ym} ${g.b[0]},${ym} ${g.b}`; }).join('');
  const mk = (w, col, op) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('opacity', op); svg.appendChild(p); return p; };
  svg.querySelectorAll('path').forEach(p => { if (/255,210,31/.test(p.getAttribute('stroke') || '')) p.remove(); });
  const glow = mk(RW + (ph ? 12 : 16), '#ffd21f', .45), core = mk(ph ? 3 : 4, '#fff3b0', .95), len = core.getTotalLength();
  const B = (L.marks || {}).bridge, lg = document.createElementNS(NS, 'g'); lg.setAttribute('class', 'jlamps'); svg.appendChild(lg);
  if (B) [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([sx, e]) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', B[0] + sx * (B[3] / 2 + 3)); c.setAttribute('cy', (e ? B[2] : B[1]) - 10); c.setAttribute('r', ph ? 9 : 12); c.setAttribute('fill', 'rgba(255,233,160,.55)'); lg.appendChild(c); });
  const CS = ph ? .5 : .64, cw = 32 * CS, chh = 58 * CS, car = document.createElementNS(NS, 'g');
  car.innerHTML = carSvg(cw, chh, svgK(svg)); carLayer(wrap).appendChild(car);   // on a layer over the whole map, so the stages never cover it (Zack, 2026-12-13: "the car disappears under the map when driving")
  band.style.position = 'relative'; const dim = document.createElement('div'); dim.className = 'g-jdim'; band.appendChild(dim);
  const N = ['Locals', 'Regionals', 'Nationals'], plate = document.createElement('div'); plate.className = 'g-jplate';
  plate.innerHTML = `<div class="g-jpk">Stage ${st + 1} unlocked</div><div class="g-jpn">${N[st]}</div><div class="g-jpv">${esc(MVENUE.web[st].split(' · ')[0])}</div>`;
  const host = document.getElementById('s-gauntlet'); host.appendChild(plate);
  if (now) now.style.opacity = .35; if (was) was.classList.add('g-beat');
  wrap.scrollTop = at(run.stop - 1);
  const frame = q => { const a = len * q; [glow, core].forEach(e => e.setAttribute('stroke-dasharray', `${Math.max(.01, a)} ${len + 10}`));
    const pt = core.getPointAtLength(a), p2 = core.getPointAtLength(Math.min(len, a + 2)), p1 = core.getPointAtLength(Math.max(0, a - 2)), ang = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI - 90;
    const cp = toC(wrap, svg, pt.x, pt.y); car.setAttribute('transform', `translate(${cp[0]} ${cp[1]}) rotate(${ang})`); car.style.opacity = 1;
    lg.style.opacity = B && pt.y < B[2] + 30 ? 1 : 0; dim.style.opacity = q < .7 ? 1 : Math.max(0, 1 - (q - .7) / .25); plate.style.opacity = q < .9 ? 0 : Math.min(1, (q - .9) / .08);
    const r = svg.getBoundingClientRect(), w = wrap.getBoundingClientRect(), y = r.top + pt.y * (r.height / L.H), f = ph ? .3 : .26;   // the car rides where a stop rests, and the map only ever moves up (Zack, 2026-12-15)
    wrap.scrollTop = Math.min(wrap.scrollTop, wrap.scrollTop + (y - (w.top + w.height * f)) / SK()); };
  frame(0);
  let t0 = 0, raf = 0, done = false;
  /* past the stage gate the car keeps driving to the new stage's first opponent and the map follows it up (Zack, 2026-12-15: "The car progression
     animation didn't even work going from regionals to nationals... it didn't even do anything after you beat the second boss": it stopped at the
     gate, hid the car and left the next opponent under the top bar) */
  const arrive = () => { if (now) { now.style.opacity = ''; now.classList.add('g-arrive'); } finishTimer=setTimeout(()=>{cancelCrossing=null;driveDone()},1900);
    car.style.transition = 'opacity .3s'; car.style.opacity = 0; setTimeout(() => { car.remove(); dim.remove(); plate.classList.add('out'); setTimeout(() => plate.remove(), 400); }, 1500); };
  const inStage = () => { const S2 = M.stages[st], B2 = S2 && S2.stops[run.stop], ss = wrap.querySelector('#band' + (st + 1) + ' svg.g-r3svg');
    if (!B2 || !ss || !wrap.isConnected) return arrive();
    const last = core.getPointAtLength(len), P0 = toC(wrap, svg, last.x, last.y), P1 = toC(wrap, ss, B2[0], B2[1]), ang = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]) * 180 / Math.PI - 90;
    const s0 = wrap.scrollTop, s1 = Math.min(s0, at(run.stop)); let t1 = 0;
    const step = ts => { if (!wrap.isConnected) return; if (!t1) t1 = ts; const t = Math.min(1, (ts - t1) / 1400), e = 1 - Math.pow(1 - t, 3);
      car.setAttribute('transform', `translate(${P0[0] + (P1[0] - P0[0]) * e} ${P0[1] + (P1[1] - P0[1]) * e}) rotate(${ang})`); wrap.scrollTop = s0 + (s1 - s0) * e;
      if (t < 1) raf=requestAnimationFrame(step); else arrive(); };
    raf=requestAnimationFrame(step); };
  const end = () => { if (done) return; done = true; cancelAnimationFrame(raf); off(); frame(1); inStage(); };
  const tick = ts => { if (!wrap.isConnected) { done = true; plate.remove(); return off(); } if (!t0) t0 = ts; const t = Math.min(1, (ts - t0) / 4700)   /* a slower drive (Zack, 2026-12-13: "car should go a little slower") */, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; frame(e); if (t < 1) raf = requestAnimationFrame(tick); else end(); };
  const skip = () => end(); const off = () => { removeEventListener('keydown', skip, true); wrap.removeEventListener('pointerdown', skip, true); };
  addEventListener('keydown', skip, true); wrap.addEventListener('pointerdown', skip, true);
  let finishTimer;
  cancelCrossing=()=>{
    done=true;off();cancelAnimationFrame(raf);clearTimeout(finishTimer);
    plate.remove();dim.remove();car.remove();cancelCrossing=null;
  };
  raf = requestAnimationFrame(tick);
}

/* ---------- Kari, the Gauntlet's guide (v1.96; spec notes/sessions/game-design/specs/guide-character.md) ----------
   Lines from the spec, word for word. Lines that name a deck are Goat-only; numbers come from the run's own data. */
const KS = k => K.seen(k), KM = k => K.mark(k), FIRST = () => !KS('firstOff');   // "I've got it" turns off the first-run beats only
const KBOSS = { 'Old Man Tetsu': [`That's my boss. Beat him and I'll never hear the end of it.`, `You beat <b>Tetsu</b>! He's pretending he isn't impressed. Trust me, he's impressed.`],
  'Mirai Kurogane': [`Mirai's the one everyone at Regionals is watching. Show them why they should be watching you.`, `You beat <b>Mirai</b>! Half the convention center just saw that.`],
  'Dr. Yoru Shinsei': [`This is it. Everything you've learned comes down to this one.`, null] };
const KSTAGE = [`First stop, my shop. <b>Tetsu</b> runs this stage, and he's the boss at the end of it. Win your duels and build up for him.`,   // no deck names (Zack, 2026-12-13)
  `Stage 2! <b>Mirai</b> is waiting at the convention center. She's tougher than anyone you've beaten so far.`,
  `Last stage. <b>Dr. Shinsei</b> is slow and careful, with an answer for most things. Make every card count.`];
const KBACK = [`Back for another run? Tetsu's been shuffling all morning.`, `Same city, new deck. Let's see how far you get this time.`, `I saved you a spot at the counter. Good luck out there.`];
const KFORK = {
  arcade: `Card Shop or the <b>Arcade</b>? The Arcade is riskier: bet Credits, win <b>Arcade Coins</b>, and trade them for cards the Card Shop never sells. The Card Shop is the safe spend.` };   // the Arcade revamp line (guide-character.md)
const KCARD = `First shop! Your first pack is on the house. Spend your <b>Credits</b> on cards or packs. The orange tag means that card is good against the next boss.`;
const KSTOP = { shop: KCARD, pack: KCARD,   // Pack Shop and Free pack are one Card Shop now (game-design, 2026-12-13)
  scout: `See that Scout card? For 30 Credits it shows your next opponent's whole deck. Worth it before a boss.`, arcade: `Tip: on <b>Graceful Dice</b>, a roll of 6 lets you pick an <b>Ultra Rare</b> for your deck.`,   // the owner's bubble already explains Credits, Coins and the Prize Counter (2026-12-15 playtest: Kari said the same thing)
  cut: `Last stop before the finals. Cut your weakest card and your deck gets a little sharper.` };
const kq = sel => document.querySelector(sel);
const kvis = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? el : null; };
let KBACKI = -1;
function kariStage(run) {
  if (!K.kariOn() || !run || run.fmt !== 'goat' || V.scr !== 'stage') return false;
  const i = V.stg || 0, ph = PHONE();
  K.say({ lines: [KSTAGE[i]], clear: 1, ps: ph ? 60 : 100, box: { web: 'left:24px;width:600px;bottom:18px;padding-top:28px;padding-bottom:14px', phone: 'left:12px;right:12px;top:84px' } });   // bottom left, beside the chips and Continue, clear of the stage card itself (2026-12-15 playtest: it covered the card's top-right corner) and of its chips and Continue
  return true;
}
/* every opponent has their own line right after a duel, typed in their own dialogue box like Kari's, win or lose, guide on or off
   (Zack, 2026-12-15: "Every character needs to have some dialogue right after a win too"; "characters should have their own dialogue boxes
   and their dialogue gets typed like karis"; "and all have post duel dialogue") */
function postSay(run) {
  const p = V.kpost; V.kpost = null; if (!p || !run) return null;
  const c = castOf(run, p.stop), st = RUN.way(run)[p.stop], l = c && (SAYS[c.name] || [])[p.won ? 1 : 0]; if (!l) return null;
  const role = st.boss ? (st.final ? 'Final boss' : `${['Locals', 'Regionals', 'Nationals'][st.stage]} boss`) : `Duel ${st.n}`;
  V.ktalk = 1; return K.say({ dim: 1, lines: [{ html: esc(l), who: { k: fslug(c), name: c.name, role } }] }).then(r => { V.ktalk = 0; return r; });
}
/* the opponent's quote on their card types out before the duel too, like Kari's lines and their own after-duel line: about 45 letters a second,
   a pause at . ! ? and a shorter one at commas; a tap on it finishes it (Zack, 2026-12-16: "it needs to type out before a duel too") */
/* an opponent's screen that stopped while opening (players' reports, 2026-12-24 and 25: the quote box stays empty and no button works). It opens fine
   for nearly everyone and could not be repeated here, so: each step is saved as it starts, and the note stays until the player moves on from the
   screen. If the game is opened again with a note left over, js/game.js puts an unfinished step into the crash note, and this boss opens plainly
   that time: no boss song, no typing, no slide-in, no line from Kari, so whichever one stops that phone, the player still gets to the duel. */
const BOSS_K = 'lrplay:bossopen', PLAIN_K = 'lrplay:bossplain';
let bossT = 0;
const isBoss = run => !!(V.scr === 'intro' && run && RUN.way(run)[run.stop]);   // every opponent's screen since 2026-12-25: a player froze going on to an ordinary duel (R-2538)
/* a phone that froze on this screen also skips the travel card before it: the freeze came right after that card, with the page locked for 13 s (R-2926, 2026-12-29) */
const calmDev = () => { try { return Date.now() - (+localStorage.getItem('lrplay:bosscalm') || 0) < 30 * 864e5; } catch (e) { return false; } };
const bossPlain = run => { try { if (isBoss(run) && Date.now() - (+localStorage.getItem('lrplay:bosscalm') || 0) < 30 * 864e5) return true; const p = JSON.parse(localStorage.getItem(PLAIN_K) || 'null'); return !!p && isBoss(run) && p.fmt === run.fmt && p.stop === run.stop; } catch (e) { return false; } };
/* two freezes named two different last steps (R-2558 "Kari opened", R-2682 "song unpacking"), so one step alone can't tell what the phone was doing:
   the note keeps every step with its time since the screen opened, and `up`, the last moment the page still answered (2026-12-27) */
let bossT0 = 0, bossUp = 0, bossTrail = [], bossMark = () => {};
/* the plain screen can stop a phone too (a player's report, 2026-12-27: music at 0, every format, every try, the last step 'drawing'): when it has, the duel
   starts straight from the road for 30 days, so nobody is locked out of the Gauntlet. Between games of a match the screen still opens, for siding */
const bossSkip = () => { try { return Date.now() - (+localStorage.getItem('lrplay:bossskip') || 0) < 30 * 864e5; } catch (e) { return false; } };
function meet(run) { if (!bossSkip() || run.match?.stop === run.stop || beaten(run)) return go('intro'); G.toast("This opponent's screen stopped on your device, so the duel starts right away.", 5000); duel(run); }
function bossSave(run, step) { try { localStorage.setItem(BOSS_K, JSON.stringify({ at: Date.now(), step, fmt: run.fmt, stop: run.stop, trail: bossTrail.join(', '), up: Date.now() - bossT0 })); } catch (e) {} }
function bossStep(run, step) { bossTrail.push(`${step} ${Date.now() - bossT0}`); bossSave(run, step); }
function bossEnd() { clearTimeout(bossT); clearInterval(bossUp); bossMark = () => {}; G.S.trace?.(null); }
function bossOpening(run) { bossEnd(); bossT0 = Date.now(); bossTrail = bossPlain(run) ? ['plain'] : []; let last = ''; const step = bossMark = s => { last = s; bossStep(run, s); };
  step('drawing'); G.S.trace?.(step); bossUp = setInterval(() => { if (isBoss(run)) bossSave(run, last); }, 200);
  bossT = setTimeout(() => { bossEnd(); if (isBoss(run)) bossStep(run, 'open'); }, 2500); }
function bossLeft(plainToo) { bossEnd(); try { localStorage.removeItem(BOSS_K); if (plainToo) localStorage.removeItem(PLAIN_K); } catch (e) {} }
let QT = 0;
function typeQuote(host) {
  const qs = [...host.querySelectorAll('.g-quote')].filter(q => q.offsetParent); clearTimeout(QT); if (!qs.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const q of qs) { const full = q.textContent; q.dataset.full = full; q.style.minHeight = q.offsetHeight + 'px'; q.textContent = ''; q.append(q._t = document.createTextNode('')); }   // one piece of text that grows: replacing it for each letter made the browser restyle the whole page (2026-12-26)
  const q = qs[0], full = q.dataset.full, rest = qs.slice(1); let n = 0;
  const done = () => { clearTimeout(QT); for (const x of qs) { x.textContent = x.dataset.full; x.style.minHeight = ''; } };
  q.addEventListener('click', done, { once: true });
  const step = () => { if (!q.isConnected) return; n++; q._t.data = full.slice(0, n); for (const x of rest) x._t.data = x.dataset.full.slice(0, n);
    if (n >= full.length) return done(); const c = full[n - 1]; QT = setTimeout(step, '.!?'.includes(c) ? 320 : c === ',' ? 160 : 22); };
  QT = setTimeout(step, 350);
}
function kariFor(run) {
  if (document.getElementById('sideScr')) return;   // never over the siding screen
  if (G.cur() !== 'gauntlet') return;
  if (V.ktalk) return;   // the opponent is still talking; their line calls kariFor when it closes (a second redraw used to replace it with Kari's tip)
  const ps = postSay(run); if (ps) return ps.then(() => kariFor(run));
  if (!K.kariOn()) return;
  const scr = V.scr, ph = PHONE();
  if (scr === 'setup') {
    if (FIRST() && !KS('hello')) { KM('hello');
      const hard = (V.set || {}).mode === 'hardcore';
      return K.say({ big: 1, lines: [`Hey, I'm <b>Kari</b>! I work the counter at The Locals for Old Man Tetsu. The Gauntlet is <b>10 duels</b> across Retro City in 3 stages, and every stage ends with a boss.`],
        btns: [{ k: 'how', t: 'How does it work?' }, { k: 'got', t: "I've got it", s: 's', esc: 1 }], note: 'Only on your first run' }).then(k => {
        if (k === 'got') return KM('firstOff');
        if (k !== 'how') return;
        return K.say({ big: 1, lines: [`After a win, choose a card, Credits or Arcade Coins. Look for a Deck fit that supports your build. You earn Credits too, and the shops on the road take them.`], dots: [3, 1] })
          .then(k2 => k2 && K.say({ big: 1, dots: [3, 2], lines: [hard ? `Hardcore, huh? <b>One loss</b> and the run's over. Tetsu would approve.` : `You've got <b>3 lives</b>. Lose a duel and you lose one. Lose all 3 and the run's over.`] }));
      }); }
    /* only for someone who has played a run before, and on web over the right column's info, never over the setup choices (2026-12-15 playtest) */
    /* the welcome back plays once a day, not on every visit to setup (2026-12-15 playtest) */
    const kday = new Date().toDateString(); let kwd = null; try { kwd = localStorage.getItem('lrplay:gx:kback'); } catch (e) {}
    if (KS('hello') && KS('map') && !V.kwb && kwd !== kday) { V.kwb = 1; try { localStorage.setItem('lrplay:gx:kback', kday); } catch (e) {} let i; do { i = Math.floor(Math.random() * 3); } while (i === KBACKI); KBACKI = i;
      /* on phones the small bubble sits over the Matches choice, so it closes by itself after a few seconds (2026-12-15 playtest) */
      const kp = K.say({ small: 1, lines: [KBACK[i]], lift: ph ? 150 : 40, box: { web: 'right:44px;width:456px;bottom:190px' } });
      if (ph) { const kel = document.getElementById('kari'); setTimeout(() => { const now = document.getElementById('kari'); if (now && now === kel && V.scr === 'setup') K.close(); }, 6000); }
      return kp; }
    return;
  }
  if (!run) return;
  /* coming back to a paused or saved run (Zack, 2026-12-16: "if somebody pauses and then comes back, it either doesn't give them any text lines, or it's just like a... welcome back"):
     the run's earlier tips count as seen, and Kari says one short line about where the run stands */
  if (V.kback) { V.kback = 0;
    ['hello', 'map', 'sidedeck', ...RUN.way(run).slice(0, run.stop + 1).filter(x => x.alt).map(x => 'fork:' + x.alt)].forEach(KM);
    if (scr !== 'map') return;   // resumed onto another screen (a prize, a cut): no line, just no tour
    const nd = (RUN.way(run).slice(run.stop).find(x => x.d != null) || {}).n, lv = run.mode === 'hardcore' ? 'one loss ends it' : `${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`;
    const kp = K.say({ small: 1, lines: [nd ? `Welcome back! You're on duel <b>${nd} of 10</b> with ${lv}. Pick up right where you left off.` : `Welcome back! Your run is right where you left it.`], lift: ph ? 170 : 40 });
    if (ph) { const kel = document.getElementById('kari'); setTimeout(() => { const now = document.getElementById('kari'); if (now && now === kel && V.scr === 'map') K.close(); }, 5000); }
    return kp; }
  if (scr === 'map') {
    if (V.klost != null) { const l = V.klost; V.klost = null;
      return K.say({ small: 1, lines: [l === 1 ? `That's your last life. One more loss ends the run.` : `One life down. Shake it off, the next duel's a fresh start.`], lift: ph ? 170 : 40 }); }
    if (FIRST() && !KS('map')) { KM('map');
      const nx = kvis(kq(ph ? '#s-gauntlet .g-nd.g-now' : '#s-gauntlet .g-gnext')), bar = kvis(kq(ph ? '#s-gauntlet .g-pm-top' : '#s-gauntlet .g-gstat'));
      return K.say({ hole: nx, lines: [`This is the map. Each stop is a duel or a shop. Where the road splits, you pick one of two shops.`], btns: [{ k: 'n', t: 'Next' }], dots: [2, 0] })
        .then(k => k && K.say({ hole: bar, lines: [`The bar up top shows your duel, your Credits and your deck. Tap Meet when you're ready for your next duel.`], btns: [{ k: 'n', t: 'Got it' }], dots: [2, 1] })); }
    /* once a run has a Side Deck to swap from (after the first win), Kari points at Edit deck, once ever (Zack, 2026-12-16: "a dialog from Kari...
       early... to call out that in the menu you can side deck") */
    if (run.stop >= 1 && (run.side || []).length && !KS('sidedeck')) { KM('sidedeck');
      return K.say({ hole: kvis(kq(ph ? '#s-gauntlet [data-a="seedeck"]' : '#s-gauntlet .g-gs-deck')), lines: [`Your deck isn't locked in. Tap ${ph ? '<b>your deck</b> up top' : '<b>Edit deck</b>'} any time on the map to swap cards between your deck and your <b>Side Deck</b>. Tune it for the next opponent.`], btns: [{ k: 'n', t: 'Got it' }] }); }
    /* the first time each kind of fork comes up, Kari explains the choice (Zack, 2026-12-13: "we can have kari explain this stuff") */
    const fk = RUN.way(run)[run.stop];
    if (fk && fk.alt && !(run.pick || {})[run.stop] && !KS('fork:' + fk.alt)) { KM('fork:' + fk.alt);
      return K.say({ hole: kvis(kq(ph ? '#s-gauntlet .g-pm-go' : '#s-gauntlet .g-gnext')), lines: [KFORK[fk.alt]], btns: [{ k: 'n', t: 'Got it' }] }); }
    return;
  }
  if (scr === 'intro') {   // 6. twists and bosses, every run
    const st = RUN.way(run)[run.stop], c = castOf(run, run.stop); if (V.kintro === run.stop + ':' + (V.game || 1)) return; V.kintro = run.stop + ':' + (V.game || 1);
    let line = null, hole = null;
    const twk = RUN.twistOf(run, run.stop), nm1 = SN(c.name);
    if (twk) { const tw = RUN.TWISTS[twk]; hole = kvis(kq('#s-gauntlet .g-twist'));
      line = { oppLp: `Heads up: <b>${nm1} starts at ${tw.lpp && tw.lpp[1]} Life Points</b>. You'll need more damage than usual, so plan for a long duel.`,
        hand4: `This one starts you with <b>${tw.hand0 && tw.hand0[0]} cards</b> in hand instead of ${tw.hand0 && tw.hand0[1]}. Make each one count.`,
        oppHand6: `Heads up: <b>${nm1} opens with ${tw.hand0 && tw.hand0[1]} cards</b>. Expect a big first turn, so keep an answer ready.`,
        lowLp: `<b>Both of you start at ${tw.lpp && tw.lpp[0]} Life Points</b> here. One big attack can end it, so don't leave yourself open.` }[twk] || null; }
    else if (st.boss && KBOSS[c.name]) { line = KBOSS[c.name][0]; hole = kvis(kq('#s-gauntlet .g-quote')); }
    /* the first Twist duel says what a Twist is (2026-12-15 playtest: "Twist duel" showed on the map and the Credits list with no explanation) */
    const tw1 = twk && line && !KS('twist'); if (tw1) KM('twist');
    if (line) return K.say({ hole, below: !ph, lines: tw1 ? [`This is a <b>Twist duel</b>: one rule is different, and a win pays extra Credits.`, line] : [line], btns: [{ k: 'ok', t: 'Got it' }] });
    return;
  }
  if (scr === 'prize') { if (run.start==='own'||!FIRST() || KS('prize')) return; KM('prize'); const c = castOf(run, run.stop);
    return K.say({ hole: kvis(kq('#s-gauntlet .g-payrow')), w: 600, ps: ph ? 0 : 110, box: { web: 'left:40px;width:600px;top:560px' }, lines: [`You earned Credits. Choose a bonus too. You can save a card in your Binder or take currency instead.`], btns: [{ k: 'ok', t: 'Got it' }] }); }
  if (scr === 'reveal' && V.kboss != null && V.rcase) { const stop = V.kboss; V.kboss = null; const c = castOf(run, stop), L = KBOSS[c.name];
    if (!L || !L[1]) return;
    return K.say({ dim: 1, lines: [L[1]] }); }
  if (scr === 'end') {
    if (run.kSaid) return; run.kSaid = 1; RUN.save(run);
    if (run.champion) return K.say({ big: 1, lines: [run.mode === 'hardcore' ? `Hardcore, not one loss. <b>Last one standing.</b> I'm putting your photo up behind the counter.` : `You did it! <b>10 duels, 3 bosses</b>, and the whole city's talking. Come by the shop and tell Tetsu all about it.`], btns: [{ k: 'ok', t: 'See my rewards' }] });
    if (run.kEnd === 'quit') return K.say({ small: 1, lines: [`Calling it early? No worries. Come back anytime for a new run.`], lift: ph ? 150 : 40 });
    const st = RUN.way(run)[run.stop], c = st && st.d != null ? castOf(run, run.stop) : null, tw = st && RUN.twistOf(run, run.stop) === 'oppLp' ? RUN.TWISTS.oppLp : null;
    const who = c ? SN(c.name) : 'They';
    const line = tw ? `Tough one. ${who}'s ${tw.lpp[1]} Life Points catch a lot of people. Everything under <b>You keep</b> is yours for good.` : `Tough one. ${who} got you this time. Everything under <b>You keep</b> is yours for good.`;
    const keep = kvis(kq(ph ? '#s-gauntlet .g-ecm' : '#s-gauntlet .g-ecards > .g-pl'));
    return K.say({ hole: keep, lines: [line], btns: [{ k: 'ok', t: 'Thanks, Kari' }] });
  }
}
function kariStop(kind) {   // 5. the first visit to each kind of stop, ever
  const sk = kind === 'pack' ? 'shop' : kind; if (!K.kariOn() || !KSTOP[kind] || !FIRST() || KS('stop:' + sk)) return;
  const s = document.getElementById('s-gstop');
  if (!s || V.scr !== 'map' || G.cur() !== 'gauntlet') return;
  if (s.classList.contains('walkin') || s.classList.contains('walked')) return void setTimeout(() => {
    if (s.isConnected) kariStop(kind);
  }, 100);   // wait for the room's walk-in to finish (Zack, 2026-12-13: "karis guide bubble and dialogue shouldnt start until after the arcade screen pops up")
  if (kind === 'arcade' && !s.querySelector('.ar-cabs')) return;
  KM('stop:' + sk);
  const el = s && ['.sb-slot.ctr', '.sb-shelf', '.sb-pack', '.sb-main', '.sb-body'].map(x => kvis(s.querySelector(x))).find(Boolean);
  if (kind === 'arcade') {   // two lines: the machines, then the Coins chip (guide-character.md, Arcade)
    const cabs = s && kvis(s.querySelector(PHONE() ? '.ar-cab[data-a="arc:dice"]' : '.ar-cabs')), chip = s && [...s.querySelectorAll('.ar-chip.co')].map(kvis).find(Boolean);
    return K.say({ hole: cabs || el || null, w: 640, lines: [KSTOP.arcade], btns: [{ k: 'n', t: 'Next' }], dots: [2, 0] })
      .then(k => k && s.isConnected && K.say({ hole: chip || null, w: 640, lines: [`Your Coins carry to the next Arcade on your run. They're gone when the run ends, so spend them.`], btns: [{ k: 'ok', t: 'Got it' }], dots: [2, 1] })); }
  K.say({ hole: el || null, w: 640, lines: [KSTOP[kind]], btns: [{ k: 'ok', t: 'Got it' }] });
}

/* ---------- drawing and actions ---------- */
/* every class gets the g- prefix css/gauntlet.css uses (tools/scope_gauntlet_css.mjs), so the game's own class rules never reach these screens */
const gcls = h => h.replace(/class="([^"]*)"/g, (m, c) => `class="${c.split(/\s+/).filter(Boolean).map(t => 'g-' + t).join(' ')}"`);
/* which Gauntlet track plays: the stage's map track, the champion or game-over track at the run's end, the menu's music before a run */
function gxMusic(run) {
  if (!run || V.scr === 'setup' && ROAD_ON) return ROAD_ON ? 'rn_title' : 'menu';
  if (V.scr === 'end') return run.champion ? 'gchamp' : 'gover';
  const st = RUN.way(run)[run.stop];
  if (st && st.boss && V.scr === 'intro') return 'gboss' + st.stage;   // the boss track starts the moment the player opens the boss (Zack, 2026-12-16: "more epic once somebody clicks into the boss fight... right when they click into it")
  if (run.rn && V.scr === 'stop' && st?.s !== 'rest') return RUN.here(run)?.s === 'arcade' ? 'garcade' : 'gshop';
  if (run.rn && st?.boss && ['prize', 'lost', 'reveal', 'swap', 'perks', 'core', 'support', 'coreadded'].includes(V.scr)) return 'gboss' + st.stage;   // the boss's song plays until the bus leaves
  return (run.rn ? 'rnmap' : 'gmap') + (st ? st.stage : 0);
}
// Stops sit over the live road. Keep the scroller and its five painted image
// layers mounted while updating the markers, stage headers and action controls.
// The template is inert, so it never starts a second set of image requests.
function refreshRoad(parent, fresh) {
  const layers = root => [...root.children].filter(el => el.matches('img.g-pxbg') || el.querySelector('img.g-pxbg'));
  const old = layers(parent), next = layers(fresh);
  if (old.length !== next.length || next.some((el,i) => el.tagName !== old[i].tagName || el.id !== old[i].id)) {
    parent.replaceChildren(...fresh.childNodes);
    return;
  }
  let cursor = parent.firstChild;
  for (const node of [...fresh.childNodes]) {
    const i = next.indexOf(node);
    if (i < 0) { parent.insertBefore(node, cursor); continue; }
    const live = old[i];
    while (cursor !== live) { const stale = cursor; cursor = cursor.nextSibling; stale.remove(); }
    cursor = live.nextSibling;
    if (live.tagName === 'IMG') {
      if (live.getAttribute('src') !== node.getAttribute('src')) live.replaceWith(node);
      continue;
    }
    for (const attr of [...live.attributes]) if (!node.hasAttribute(attr.name)) live.removeAttribute(attr.name);
    for (const attr of node.attributes) if (live.getAttribute(attr.name) !== attr.value) live.setAttribute(attr.name, attr.value);
    refreshRoad(live, node);
  }
  while (cursor) { const stale = cursor; cursor = cursor.nextSibling; stale.remove(); }
}
function renderScreen(host, html) {
  if (V.scr !== 'map' || !MAP) {
    // Keep only the static art during the duel, rewards and deck editor.
    if (V.kscr === 'map') {
      V.art = [...host.querySelectorAll('img.g-pxbg')];
      for (const img of V.art) img.remove();
    }
    if (V.scr === 'setup' || V.scr === 'end') V.art = null;
    host.innerHTML = html;
    return;
  }
  const template = document.createElement('template');
  template.innerHTML = html;
  if (V.art?.length && !host.querySelector('img.g-pxbg')) {
    const restored = document.adoptNode(template.content);
    for (const img of restored.querySelectorAll('img.g-pxbg')) {
      const cached = V.art.find(el => el.getAttribute('src') === img.getAttribute('src'));
      if (cached?.naturalWidth) img.replaceWith(cached);
    }
    V.art = null;
    host.replaceChildren(restored);
    return;
  }
  refreshRoad(host, template.content);
}
/* the picture after a duel is up (js/post-duel.js): the run has already moved on and saved, its screen is drawn when the picture closes */
let HELD = false;
const holdKeys = { hold() { HELD = true; }, release() { if (!HELD) return; HELD = false; if (G.cur() === 'duel') return G.show('gauntlet'); draw(); },   // still on the board: the run didn't take the result, so open it where it stands
  next() { if (V.scr === 'intro' && V.drew) return 'Duel again'; const g = V.scr === 'intro' && V.game > 1 ? V.game : 0; return g ? `${V.autoside ? 'Side for' : 'On to'} game ${g}` : V.scr === 'prize' ? 'Choose your prize' : V.scr === 'map' ? 'Back to the map' : V.scr === 'reveal' ? 'Open your rewards' : V.scr === 'end' ? 'See your run' : 'Continue'; } };
function draw() {
  if (ADV?.on()) return ADV.draw();
  if (HELD) return;
  const host = document.querySelector('#s-gauntlet .gx'); if (!host) return;
  if (DRIVING && Date.now() - DRIVING < 10000 && V.scr === 'map' && V.kscr === 'map') { V.drawLater = 1; return; }
  if(V.kscr==='map')leaveRoad();
  const run = V.fmt ? RUN.load(V.fmt) : null; OWNR = !!(run && run.start === 'own');
  const boss = isBoss(run), plain = boss && bossPlain(run);
  if (boss) { G.S.calmBoss?.(plain); if (V.kscr !== 'intro') bossOpening(run); } else if (V.kscr === 'intro') bossLeft();
  if (G.cur() === 'gauntlet' && !document.getElementById('s-gstop')) G.S.music(gxMusic(run));
  if (RD?.takes(V.scr, run, V)) { if (V.kscr !== V.scr) K.close(); V.kscr = V.scr; V.kstg = V.stg; return RD.draw(); } RD?.unmount();
  const R = { support: () => supportScr(run), coreadded: () => coreAddedScr(run), core: () => coreScr(run), perks: () => perksScr(run), stage: () => stageScr(run), reveal: revealScr, setup: setupScr, theme: themeScr, starter: starterScr, draft: () => draftScr(run), map: () => mapScr(run), edit: () => editScr(run), intro: () => introScr(run), prize: () => prizeScr(run), swap: () => swapScr(run), end: () => endScr(run) };
  /* a redraw of the same screen (picking a prize card, a card to cut, a bet) keeps everything where it is: same scroll, no slide-in replay.
     Only moving to another screen animates (Zack, 2026-12-13: "after you select the card, it needs to stay in the same spot and then move forward") */
  // Preserve scroll while inspecting, but show the next set from its heading.
  const round=run?.redraft?.draft?.picks.length;
  const still = (V.scr!=='support'||V.round===round) && V.scr === V.kscr && V.kstg === V.stg && V.scr !== 'map' && V.scr !== 'reveal';
  V.round=round;
  const scrollSel='.g-rows,.g-sgrid,.g-ms,.g-all,.g-deckgs,.g-deckg,.g-dgrid,.g-eside,.g-rd,[style*="overflow"]';
  const keep=still?[host,...host.querySelectorAll(scrollSel)].map(e=>e.scrollTop):[];
  try { renderScreen(host, barIn(gcls((R[V.scr] || setupScr)()))); } catch (e) { console.error('gauntlet', e); V.scr = 'setup'; host.innerHTML = barIn(gcls(setupScr())); } self.lrBarSync?.();
  host.dataset.screen=V.scr;
  const search=host.querySelector('[data-own-filter]');
  if(search) filterOwn(search);
  else V.own=null;
  document.getElementById('stage').classList.toggle('gx-main-tabs', PHONE() && !!host.querySelector('[data-main-tabs]'));
  host.classList.toggle('g-still', still || plain); host.classList.toggle('g-plain', plain);   // plain: no blurred pictures behind it either (css/gauntlet.css)

  /* the web intro is one fixed frame: with curses and power-ups on it, the prize cards give up the room so the Duel key stays on screen */
  if (V.scr === 'intro' && !PHONE() && host.querySelector('.g-pups')) { const hr = host.getBoundingClientRect(), k = hr.height / 1080 || 1, a = host.querySelector('.g-acts'), cds = [...host.querySelectorAll('.g-prz .g-cards .g-cd')];
    const bot = w => { for (const c of cds) c.style.width = w ? w + 'px' : ''; return (a.getBoundingClientRect().bottom - hr.top) / k; };
    if (a && cds.length && bot(0) > 1056) { const floor = Math.max(1056, bot(120)) + .5; for (const w of [0, 204, 186, 168, 150, 134, 120]) if (bot(w) <= floor) break; } }
  host.scrollTop=0;
  if(keep.some(Boolean)) [host,...host.querySelectorAll(scrollSel)].forEach((e,i)=>{if(keep[i])e.scrollTop=keep[i]});
  if(V.scr==='map')placeRoad(run)
  const entry = V.scr !== V.kscr || V.kstg !== V.stg; V.kscr = V.scr; V.kstg = V.stg; if (entry) K.close();
  // A finished dialogue never counts as the player's Enter stage action.
  if (entry && V.scr === 'stage') {
    const ps = V.kpost && postSay(run);
    if (run?.rn) { /* the Road to Nationals has its own Kari */ }
    else if (ps) ps.then(() => { if (G.cur() === 'gauntlet') kariStage(run); });
    else kariStage(run);
  }
  if (entry && V.scr !== 'stage' && V.scr !== 'edit' && !V.autoside && !plain) setTimeout(() => { const b = isBoss(run); if (b) bossMark('Kari opening'); kariFor(run); if (b) bossMark('Kari opened'); }, 260);   // after the screen's own slide-in
  if (V.scr === 'intro' && !still && !plain) typeQuote(host);
  if (V.autoside && G.cur() === 'gauntlet') { V.autoside = 0; if (V.scr === 'intro') sideUp(run); }
}
/* the Road to Nationals' screens (js/road-ui.js) ask for these; the rules stay here */
let RD = null;
function takeCards(run, ids) {   // the one card, or a hard duel's two: Extra Deck cards go straight in, the others wait for a card to leave the deck
  if (run.took?.[run.stop]) return; const wait = [], ex = []; for (const id of ids.map(String)) (G.isExtraK(rec(run.fmt, id) || {}) ? ex : wait).push(id);
  if (!wait.length) { takeExtra(run, ex); (run.took ||= {})[run.stop] = true; RUN.save(run); return finishBonus(run); }
  /* nothing is yours until the last card has its place, so Back never leaves you holding a card and the prize (2026-12-28) */
  Object.assign(run.pend, { take: wait[0], takeX: ex }); delete run.pend.undo; if (wait[1]) run.pend.take2 = wait[1]; else delete run.pend.take2; RUN.save(run); go('swap', { take: wait[0], cut: null });
}
function takeExtra(run, ids) {
  for (const id of ids || []) { (run.deck.extra.length < 15 ? run.deck.extra : run.binder).push(id); (run.won ||= []).push(id); G.toast(NM(run.fmt, id) + (run.deck.extra.includes(id) ? ' added to your Extra Deck.' : ' added to your Binder.')); }
}
function cashPrize(run, k) {   // Credits or Coins in place of the cards; a hard duel pays twice as much
  if (run.took?.[run.stop]) return; const n = RUN.hardAt(run, run.stop) ? 2 : 1;
  if (k === 'tickets') { run.tickets += 30 * n; run.earned = (run.earned || 0) + 30 * n; } else run.coins = RUN.coins(run) + RUN.coinAward(run, 20 * n);
  (run.took ||= {})[run.stop] = k; RUN.save(run); return finishBonus(run);
}
function bothDecks(run, i) {   // Scout shows the decks this run built for both people, the ones you will really duel
  if (run.lock?.[i]) return cpuDeck(run, i); const was = RUN.sideAt(run, i), tw = run.tw?.[i];
  for (const s of [0, 1]) { RUN.meetSide(run, i, s); cpuDeck(run, i); }
  if (was != null) RUN.meetSide(run, i, was); else { delete run.foe[i]; if (tw) run.tw[i] = tw; else delete run.tw[i]; }
}
function enterStop(run) {   // a shop, the arcade or a rest stop
  for (let i = run.stop; i < RUN.way(run).length; i++) if (RUN.way(run)[i].d != null) { if (RUN.way(run)[i].d === -1) { pairAt(run, i); bothDecks(run, i); } else cpuDeck(run, i); break; }
  run.inStop = run.stop; run.back = null; RUN.save(run); K.close(); V.scr = 'stop'; G.gauntletStop(run, (r, fin, then) => then === 'edit' ? go('edit', { eback: 'stop' }) : go('map'));
}
function go(scr, extra = {}) {
  Object.assign(V, extra, { scr });
  // A later prize or shop visit can complete the materials for a Fusion.
  if (scr === 'map' && V.fmt) {
    const r=RUN.load(V.fmt);
    if(r?.coreCredit && RUN.way(r)[r.stop]?.d!=null && !r.inDuel && !r.match && startCore(r,false)) return;
  }
  if (scr === 'map' && ['edison',...NEWER].includes(V.fmt)) {
    const run = RUN.load(V.fmt);
    if (run?.extraKit && RUN.edisonExtra(run, G)) {
      RUN.save(run);
      G.toast('New cards added to your Extra Deck.');
    }
  }
  draw();
  if (scr === 'edit') queueMicrotask(openEdit);   // after the screen change that led here is done
}
const beaten = run => !!run?.done?.[run.stop]?.won;   // this stop's duel is won; only its prize or bonus is left
/* where a run picks up: the draft, the map, a run end, or the last saved decision (giving up still counts as a loss) */
function resume(fmt) {
  const run = RUN.load(fmt); if (!run) return go('setup');
  V.fmt = fmt;
  if (run.over || run.champion) return go('end');
  if (beaten(run) && run.inDuel != null && !['load', 'duel'].includes(G.cur())) { dropPaused(fmt); for (const k of ['attempt', 'duelSeed', 'paused', 'fx']) delete run[k]; run.inDuel = null; RUN.save(run); }   // a second duel at a stop already won can never count: back to its prize (R-2266)
  if (run.inDuel != null && ['load', 'duel'].includes(G.cur())) return;   // the run's duel is starting or running (a second open must not count it as left)
  const saved = run.inDuel === run.stop ? pausedDuel(fmt) : null;
  const pz = saved && saved.snap.data.setup?.decks?.length===2 && Array.isArray(saved.snap.data.history) &&
    (run.duelSeed==null || saved.snap.data.setup.seed===run.duelSeed) && saved.stop===run.stop && (!saved.gxId || saved.gxId===run.gxId) && saved.snap.fmt===fmt && saved.game===1+(run.match?.w||0)+(run.match?.l||0) &&
    (saved.attempt ? saved.attempt===run.attempt : run.paused?.stop===run.stop) ? saved : null;
  if (pz) { G.toast(`Resuming duel ${RUN.way(run)[run.stop].n} from your last save.`); return duel(run, pz); }
  if (run.inDuel != null) {
    // Interrupted before the worker reached a choice, or storage was full.
    // Reuse the recorded power-ups, opponent and game number.
    V.game = 1+(run.match?.w||0)+(run.match?.l||0);
    G.toast('Duel interrupted. Restarting this game with the same lives.');
    return duel(run, {game:V.game});
  }
  if (run.match?.stop===run.stop) V.game=run.match.w+run.match.l+1;
  if(run.coreAdded) return run.coreAdded.editing
    ? go('edit',{ eback: 'coreadded' })
    : go('coreadded',{inspect:null});
  if(run.redraft) return startCore(run,run.redraft.free);
  if (run.cut) return go('edit', { eback: 'cutdone' });
  if (picking(run)) return xding(run) && G.cardsReady() && !draftOffer(run).length ? toRun(run) : go('draft', { dsel: null });
  if (RUN.edisonExtra(run, G)) RUN.save(run);
  if (run.post != null || (run.done[run.stop]?.won &&
      (run.took?.[run.stop] || (run.start==='own' && !run.pend['prize:'+run.stop]) || RUN.way(run)[run.stop]?.final))) return finishBonus(run);
  if (run.pend.take) return go('swap', { take: run.pend.take, cut: null });
  // won but the prize isn't picked yet (a reload on the prize screen used to drop you on the map with the beaten duelist still next: 2026-12-15 playtest)
  if (run.done[run.stop] && run.done[run.stop].won && run.pend['prize:' + run.stop] && !(run.took && run.took[run.stop])) return go('prize', { psel: null });
  /* a reload inside the Card Shop or Arcade reopens it (2026-12-15 playtest: it dropped you on the map); leaving a stop moves run.stop on, so the mark goes stale by itself */
  if (run.inStop === run.stop && G.gauntletStop && RUN.here(run) && RUN.here(run).d == null) { if (run.rn) return enterStop(run); go('map'); setTimeout(() => { if (G.cur() === 'gauntlet' && !document.getElementById('s-gstop')) act('go'); }, 450); return; }
  return go('map');
}
function startRun() {
  const s = V.set, pure = s.start === 'pure', t = !pure && themeByName(s.fmt, V.th), run = RUN.newRun({ fmt: s.fmt, mode: s.mode, bo: s.bo, level: s.level, theme: pure ? 'Pure draft' : t[0], start: s.start, ...(ROAD_ON ? { rn: 1 } : {}), heat: V.heat || 0 });
  run.deck.main = pure ? [] : [...V.core.ids]; run.won = []; run.earned = 0; if (s.start === 'pure' || s.start === 'draft') run.dn = RUN.MAIN + 8;
  if (s.start === 'quick') { for (let n = run.deck.main.length; n < RUN.MAIN; n++) { const o = offer3(s.fmt, run); run.deck.main.push(o.find(id => !RELQ.includes(id)) || o[0]); } }   // the quick build never takes half of the Relinquished pair
  RUN.edisonExtra(run, G); RUN.save(run); V.fmt = s.fmt; V.core = null; V.heat = 0;
  G.S.play('click'); if (drafting(run)) go('draft', { dsel: null }); else go('stage', { stg: 0 });
}
/* preview tools (Zack, 2026-12-13: "the option to skip a duel just on preview... unlock every character on the map... resumes me like right at the end of the previous duel"):
   localhost and the preview only, never live. Skip win / Skip lose on a duel; tap any stop on the map to jump there, landing on the win of the duel before it. */
const DEV = /^(localhost|127\.0\.0\.1|preview-play\.learnretro\.com)$/.test(location.hostname);
const devBar = () => DEV ? `<div class="gdev"><span>Preview</span><div class="k" data-a="devwin">${I('check')}Skip: win</div><div class="k" data-a="devlose">${I('x')}Skip: lose</div></div>` : '';
function devJump(run, i) {
  const x = RUN.way(run)[i]; if (!x) return; K.close();
  for (const k of Object.keys(run.done || {})) if (+k >= i - 1) delete run.done[k];
  for (const k of Object.keys(run.pick || {})) if (+k >= i) delete run.pick[k];
  delete run.post; run.match = null; run.inDuel = null; V.game = null;
  if (run.gxId) run.gxId = Date.now();   // going back counts as a new run, or the account's copy further along would undo the jump
  const prev = RUN.way(run)[i - 1];
  if (prev && prev.d != null) { run.stop = i - 1; RUN.save(run); return after(run.fmt, true, { turns: 5, hints: 0 }); }   // land on beating the duel before it
  run.stop = i; RUN.save(run); return go('map');
}
/* Pause run (Zack, 2026-12-15: "add an ability to pause a run that you can pick up later"; spec gauntlet-scaling.md part 4). The run is saved after every
   step anyway; pausing mid-duel also keeps the duel itself (its seed and moves), and opening the Gauntlet again picks it up on the same turn.
   The latest worker decision is also a recovery point after a reload. One paused duel per format. */
const PZK = f => RUN.profileKey('lrplay:gauntlet:duel:' + f);
function pausedDuel(f) { try { const x = JSON.parse(localStorage.getItem(PZK(f)) || 'null'); return x && x.snap && x.snap.data ? x : null; } catch (e) { return null; } }
function dropPaused(f) { try { localStorage.removeItem(PZK(f)); } catch (e) {} }
// The menu must keep the worker alive until both writes succeed.
function pauseRun(f, stop, game, snap, gxId, attempt) {
  const run=RUN.load(f);
  if (!snap?.data || !run || run.inDuel!==stop || run.gxId!==gxId || run.attempt!==attempt || game!==1+(run.match?.w||0)+(run.match?.l||0)) return false;
  try {
    localStorage.setItem(PZK(f), JSON.stringify({ stop, game, snap, gxId, attempt:run.attempt }));
    run.paused={stop,at:Date.now()};
    if (RUN.persist(run)) return true;
  } catch {}
  return false;
}
function duel(run, pz) {
  const stop = run.stop, st = RUN.way(run)[stop], c = castOf(run, stop), twk = RUN.twistOf(run, stop), tw = twk ? RUN.TWISTS[twk] : null, cpu = cpuDeck(run, stop);
  if (!cpu) { G.toast(`${c.name}'s deck isn't ready in ${fmtN(run.fmt)} yet.`); return; }
  /* power-ups turned active leave the bag now; the magnet stays armed until a win; curses ride this duel and clear when it ends */
  V.game = pz ? pz.game || null : run.match?.stop === stop ? run.match.w + run.match.l + 1 : null;   // a paused duel: its power-ups were already spent and its curses are the ones it started with
  const on = pz ? (run.fx && run.fx.k) || [] : RUN.equip(run,puOn(run)), curses = pz ? (run.fx && run.fx.c) || [] : cursesOf(run), fx = duelFx(tw, on.filter(k => k !== 'magnet'), curses); if (run.rn && run.ready === stop) { fx.lpp ||= [8000, 8000]; fx.lpp[0] += 1000; }   // Get ready, at the rest stop
  run.fx = { stop, k: on, c: curses };
  if (!pz || !run.attempt) {
    run.attempt = Date.now() + '-' + RUN.seed();
    run.duelSeed = pz?.snap?.data.setup.seed ?? RUN.seed();
    if (!pz) dropPaused(run.fmt);
  }
  const attempt = run.attempt, storageKey = PZK(run.fmt);
  run.inDuel = stop; if (run.rn) (run.lock ||= {})[stop] = 1; delete run.paused; run.gxId = run.gxId || Date.now(); RUN.save(run);   // gxId: which run a duel's XP belongs to
  const you = { name: run.rn ? `${fmtN(run.fmt)} run` : `${fmtN(run.fmt)} Gauntlet`, main: [...run.deck.main], extra: [...run.deck.extra] }, game = V.game || 1;
  let warned = false;
  const checkpoint = snap => {
    if (!attempt || storageKey !== PZK(run.fmt)) return;
    try {
      const active=RUN.load(run.fmt);
      if (active?.attempt!==attempt || active.inDuel!==stop || active.gxId!==run.gxId) return;
      localStorage.setItem(storageKey, JSON.stringify({stop, game, snap, gxId:run.gxId, attempt}));
    } catch {
      if (!warned) G.toast('Storage full. Your latest turn could not be saved.');
      warned = true;
    }
  };
  if (pz?.snap) checkpoint(pz.snap);
  bossLeft(1); if (st.boss) RW.bossStarted(run, stop);
  G.startDuel(null, { fmt: run.fmt, you, cpu: { ...cpu, name: c.name }, gx: { rid: run.gxId, ...(run.rn ? { rn: 1, room: `assets/road/room-${RC.PLACES[st.n][RUN.pairOf(run, stop) ? RUN.sideAt(run, stop) ?? 0 : 0]}-${PHONE() ? 'phone' : 'web'}.webp?v=1277&b=1798868486` } : {}), ...(st.boss ? { rec: { run: String(run.gxId), stop: RUN.oldStop(run, stop), hc: run.mode === 'hardcore' ? 1 : 0, bo3: run.bo === 3 ? 1 : 0 }, saved: (id => duel => RW.bossSaved(id, RUN.oldStop(run, stop), duel))(run.gxId) } : {}), checkpoint, toss: RUN.boAt(run, stop)===3 && game>1 && run.match?.stop===stop && run.match.last!=null ? { game, you: run.match.last===1 } : { coin: true }, score: RUN.boAt(run, stop)===3 ? {you:run.match?.w||0,them:run.match?.l||0,game} : null, level: levelOf(run, stop), seed: run.duelSeed ?? RUN.seed(), mat: ['pxlocals1', 'pxregionals1', 'pxnationals1'][st.stage], mus: (st.boss ? 'gboss' : 'gduel') + st.stage, label: `${run.rn ? 'Road to Nationals' : 'Gauntlet'} · Duel ${st.n}${RUN.boAt(run, stop) === 3 ? ` · Game ${game}` : ''}`,
    ...fx, ...(pz?.snap ? { resume: pz.snap } : {}), own: run.start === 'own', pause: snap => pauseRun(run.fmt, stop, game, snap, run.gxId, attempt), done: (win, over, x) => after(run.fmt, win, x, run.gxId, stop, game),
    xp: (n, tot) => { const r = RUN.load(run.fmt); if (!r || r.gxId !== run.gxId) return; r.xpBy = { ...(r.xpBy || {}), [stop + ':' + game]: n }; r.xp = Object.values(r.xpBy).reduce((a, b) => a + b, 0); r.xpTot = tot; RUN.save(r); if (V.scr === 'end') draw(); } } });   // each duel's XP, kept on the run for the run-end screen (the server's count replaces the estimate)
}
/* a duel ended: best of three keeps going until someone has 2; a win pays Credits and opens the prize; a loss costs a life and you face them again */
// show() synchronously calls open(). The result handler owns navigation
// until this match has settled, so never resume the still-persisted duel here.
let settlingDuel = false, fromSettings = null;
function after(fmt, win, x, id, expected, game) {
  const run = RUN.load(fmt); if (!run || run.over || run.champion || run.done?.[run.stop]?.won) return;
  if (id && (run.gxId!==id || run.inDuel!==expected || run.stop!==expected ||
    game!==1+(run.match?.w||0)+(run.match?.l||0))) return;
  dropPaused(fmt); delete run.attempt; delete run.duelSeed; delete run.paused;
  run.inDuel = null; const stop = run.stop;
  delete run.fx; const drew = !!(x && x.draw); V.drew = drew;
  if (!drew && (run.curses || []).length) RUN.clearCurses(run);   // curses were on that duel only
  settlingDuel=true;
  try { G.show('gauntlet'); } finally { settlingDuel=false; }
  V.fmt = fmt;
  /* a draw settles nothing (a player's report, Dec 23, 2026: both at 0 LP took a life): the same duel, or the same game of the match, is played
     again. No life lost and no game scored; the power-ups in use and the curses stay on for it. */
  if (drew) { RUN.save(run); V.game = game > 1 ? game : null; if (!run.rn) G.toast('A draw. No life lost: you duel again.', 3600); return go('intro'); }
  if (RUN.boAt(run, stop) === 3) { const m = run.match && run.match.stop === stop ? run.match : (run.match = { stop, w: 0, l: 0, turns: 0, hints: 0, base: { main: [...run.deck.main], side: [...run.side], extra: [...run.deck.extra] } }); m[win ? 'w' : 'l']++; m.last = win ? 0 : 1; m.turns = Math.max(m.turns, x.turns); m.hints += x.hints;
    if (m.w < 2 && m.l < 2) { RUN.save(run); V.game = m.w + m.l + 1; if (!run.rn) G.toast(`Game ${m.w + m.l} ${win ? 'won' : 'lost'}. ${m.w}-${m.l}, game ${V.game} next.`); return go('intro', run.rn ? { door: { win, sub: `${m.w} to ${m.l}` } } : { autoside: run.side.length ? 1 : 0 }); }
    win = m.w >= 2; x = { turns: m.turns, hints: m.hints }; resetSiding(run, m); run.match = null; }
  V.game = null; V.kpost = { stop, won: !!win };   // the opponent has their say on the next screen, win or lose
  if (!win) { RUN.save(run); return lose(run, 'duel'); }
  const t = ticketsFor(run, stop, x); run.done[stop] = { won: true, turns: x.turns, hints: x.hints, tix: t.sum, lines: t.lines }; run.tickets += t.sum; run.earned = (run.earned || 0) + t.sum; RUN.finishMatch(run,true);
  /* one prize per duelist per run (Zack, 2026-12-15, a preview tester took the same stop's prize twice through the map jump): a stop whose
     prize was already taken moves straight on */
  if (RUN.way(run)[stop].final) { RUN.save(run); if (run.rn) V.door = { win: true }; else G.S.play('win'); return stepOn(run); }   // the last boss ends the run: no card to take (Zack, 2026-12-15: "after you beat the last boss, you win. You don't need to take a card")
  if (run.start === 'own') run.pend['prize:'+stop]=[];
  if (run.took && run.took[stop]) { RUN.save(run); if (run.rn) V.door = { win: true }; else G.S.play('win'); G.toast && G.toast('You already took a prize from this duelist.'); return stepOn(run); }
  RUN.rollOnce(run, 'prize:' + stop, () => prizeOffer(run, stop)); RUN.save(run);
  if (run.rn) return go('prize', { psel: null, pks: [], door: { win: true } }); G.S.play('win'); go('prize', { psel: null });
}
function lose(run, why) {
  RUN.finishMatch(run,false);
  run.lives = Math.max(0, run.lives - 1); run.log.push({ stop: run.stop, lost: why });
  if(!run.lives && RUN.hasUpgrade(run,'chance') && !run.chanceUsed) {
    run.chanceUsed=true; run.lives=1; RUN.save(run); if (run.rn) return go('lost', { chance: 1, door: { win: false } }); G.toast('Second Chance restored one life.'); return go('map');
  }
  if (run.lives <= 0) { run.over = true; finish(run); return go('end'); }
  if (run.rn) { RUN.save(run); return go('lost', { chance: 0, door: { win: false } }); }
  RUN.save(run); if (K.kariOn()) V.klost = run.lives; else G.toast(`Lost a life. ${run.lives} left. ${castOf(run, run.stop).name} is waiting for a rematch.`, 3600); go('map');
}
/* a clear record per deck (spec 5b: "Cleared the Gauntlet with Blackwing, Hardcore"); kept in this browser for now */
const OWNK = () => RUN.profileKey('lrplay:gauntlet:ownclears');
function ownClear(run) { let a = []; try { a = JSON.parse(localStorage.getItem(OWNK()) || '[]'); } catch (e) {}
  const lost = (run.mode === 'hardcore' ? 1 : 3) - run.lives, turns = Object.values(run.done || {}).reduce((s, d) => s + (d.turns || 0), 0);
  a.unshift({ deck: run.ownName || 'Your deck', fmt: run.fmt, hc: run.mode === 'hardcore' ? 1 : 0, lost, turns, at: Date.now() }); try { localStorage.setItem(OWNK(), JSON.stringify(a.slice(0, 50))); } catch (e) {} }
function keepDeck(run, name) {
  const all = G.MY(); all.unshift({ id: Date.now().toString(36), fmt: run.fmt, name, main: [...run.deck.main], extra: [...run.deck.extra], side: [...run.side], kind: 'Gauntlet', updated: Date.now() }); G.saveMY(all);
  run.savedAs = name; delete run.unsaved;
}
function finish(run) {
  if (run.champion) gxNote(run.gxId, true);
  const mode = run.rn ? 'Nationals' : 'Gauntlet', name = run.champion ? `${fmtN(run.fmt)} ${mode} ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : `${fmtN(run.fmt)} ${mode} run`;
  if (run.start === 'own') { if (run.champion) ownClear(run); run.savedAs = run.ownName || 'Your deck'; const k = bestK(run); if (wonCount(run) > +(localStorage.getItem(k) || 0)) localStorage.setItem(k, String(wonCount(run))); RUN.save(run); return; }
  if (!G.saveDecks || G.saveDecks()) keepDeck(run, name); else run.unsaved = name;   // Settings > Save Gauntlet decks off (I-2525): the last screen's Save deck keeps it
  const k = bestK(run); if (wonCount(run) > +(localStorage.getItem(k) || 0)) localStorage.setItem(k, String(wonCount(run))); RUN.save(run);
}
function stepOn(run) {   // after a duel's prize: a boss's rewards, then the next stage's card (or the run's end after the final boss), else the map
  const stop = run.stop, st = RUN.way(run)[stop];
  if (!st.boss) { RUN.next(run); return go('map'); }
  const who = castOf(run, stop).name; run.post = stop; RUN.save(run);   // a reload during the reveal comes back here (resume)
  const xp = () => { const r = RUN.load(run.fmt); if (r && r.gxId === run.gxId) for (const k of ['xpBy', 'xp', 'xpTot']) if (r[k] != null) run[k] = r[k]; };   // the duel's XP lands on the saved run while this waits
  withDrop(RW.setDrop(run, stop, 'boss'), who, got => {
    xp();
    if (!st.final && run.start !== 'own' && K.kariOn()) V.kboss = stop;
    const items = RW.bossRewards(run, stop, got, G), clear = st.final ? RW.setDrop(run, stop, 'clear') : null;   // asked for now, so it is here when the boss's rewards are done
    reveal(items, who, () => {
      if (st.final) return withDrop(clear, null, got => { xp(); delete run.post; run.champion = true; finish(run); reveal(RW.clearRewards(run, got, G), null, () => go('end')); });
      xp(); delete run.post; RUN.next(run); go('stage', { stg: st.stage + 1 });
    });
  });
}
let waiting = null;   // a tap that rolls cards, held until the cards are in
function leaveRun(run, inDraft, at = 'gauntlet') {
  return Promise.resolve(G.ask ? G.ask(inDraft ? 'Leave the draft? Your picks so far are lost.' : 'Leave the Gauntlet? This run ends and its progress is lost.', 'Leave', 'Keep going') : true).then(ok => { if (!ok || G.cur() !== at || RUN.load(run.fmt)?.gxId !== run.gxId) return;
    leaveRoad(); RUN.clear(run.fmt);
    const set = V.set || { fmt: run.fmt, level: run.level, mode: run.mode, bo: run.bo, start: run.start }; V = { scr: 'setup', set }; if (inDraft) draw(); else backOut(); });
}
function act(a) {
  if (!G.cardsReady() && /^(start|coreview|build|go|duel|new|heat)$/.test(a.split(':')[0])) {
    if (!waiting) { G.toast('Loading the cards. This starts in a moment.'); G.whenCards(() => { const w = waiting; waiting = null; if (w && G.cur() === 'gauntlet' && V.scr === w.scr) act(w.a); }); }
    waiting = { a, scr: V.scr }; return;
  }
  const [k, x, y] = a.split(':'), run = V.fmt ? RUN.load(V.fmt) : null;
  G.S.play('click');
  if (k === 'retrymap') { mapFailed = false; return draw(); }
  if (k === 'set') { V.set[x] = x === 'bo' ? +y : y; keepSetup(V.set); if (x === 'fmt' && RUN.load(y)) { return resume(y); } return draw(); }
  if (k === 'start') { V.cores=null; V.th = null; V.core = null; V.coreView = false; if (V.set && V.set.start === 'pure') return startRun(); if (V.set && (V.set.start === 'starter' || V.set.start === 'own')) { V.dk = null; V.deckView = 0; return go('starter'); } if (V.set && V.set.start === 'sealed') { if (!(G.sealed && G.sealed(V.set.fmt))) G.toast('Sealed isn\'t ready for this format yet.'); return; } return go('theme'); }
  if (k === 'th') { if(V.th===x)return; V.th = x; V.core = null; V.coreView = false; return draw(); }
  if (k === 'coreview') { if (V.scr !== 'theme' || !V.core) return; V.coreView = true; return draw(); }
  if (k === 'coreback') { V.coreView = false; return draw(); }
  if (k === 'build' && V.scr==='theme' && V.core && V.coreView) return startRun();
  if (k === 'stview') return starterList(+x);
  if (k === 'dsel') {
    if(V.scr!=='draft'||!picking(run)||!/^[012]$/.test(x)||+x===V.dsel)return;
    const id=run.pend[pickKey(run)]?.[+x];
    if(!id)return;
    V.dsel=+x;
    const root=document.querySelector('#s-gauntlet .gx'), details=root?.querySelector('.g-rd');
    if(!details)return draw();
    // Keep the card images, scrolling container and progress bar mounted.
    details.outerHTML=gcls(draftDetails(run,id));
    root.querySelectorAll('[data-a^="dsel:"]').forEach(el=>el.classList.toggle('g-on',el.dataset.a===a));
    const buttons=root.querySelectorAll('[data-a^="dpick:"]');
    if(buttons.length===1){
      buttons[0].dataset.a='dpick:'+x; buttons[0].classList.remove('g-dis'); buttons[0].classList.add('g-o');
      buttons[0].lastChild.textContent='Pick '+NM(run.fmt,id);
    }else buttons.forEach(el=>{
      const active=el.dataset.a==='dpick:'+x;
      el.classList.toggle('g-o',active);
      el.querySelector('kbd').style.cssText=active?'color:#fff7ec;border-color:#fff7ec':'';
    });
    return;
  }
  if (k === 'dpick') { if(V.scr!=='draft'||!picking(run)||!/^[012]$/.test(x))return;
    const id=run.pend[pickKey(run)]?.[+x];
    if (xding(run)) { if (!id) return; run.deck.extra.push(String(id)); V.dsel = null; run.xd++; if (run.xd >= run.xn || !draftOffer(run).length) return toRun(run); RUN.save(run); return go('draft'); }
    if(!id||run.deck.main.filter(v=>String(v)===String(id)).length>=3)return;
    run.deck.main.push(id); V.dsel = null; if (run.deck.main.length >= DN(run) && DN(run) > RUN.MAIN) run.cut = 1; RUN.save(run); return run.cut ? go('edit', { eback: 'cutdone' }) : drafting(run) ? go('draft') : go('stage', { stg: 0 }); }
  if (k === 'stopback') { const b = run.back; if (!b || !G.gauntletBack) return; K.close(); if (run.rn) V.scr = 'stop'; return G.gauntletBack(run, (r, fin, then) => then === 'edit' ? go('edit', { eback: 'map' }) : go('map')); }
  if (k === 'go') { if(DRIVING)leaveRoad(); let h = RUN.here(run); if (!h) return; K.close();
    if (h.d != null) { if (beaten(run)) return resume(run.fmt); if (run.back) { delete run.back; RUN.save(run); } return calmDev() ? meet(run) : travel(run, run.stop, () => meet(run)); }   /* the travel card between the map and each stop or duel (sim-builder, js/gauntlet-travel.js) */
    if (h.alt && !(run.pick || {})[run.stop]) { if (!x || !RUN.choose(run, x)) return; h = RUN.here(run); }   /* a fork: the side the player tapped */
    if (G.gauntletStop) { for (let i = run.stop; i < RUN.way(run).length; i++) if (RUN.way(run)[i].d != null) { cpuDeck(run, i); break; } }   // the Scout shows the deck this run built for the next duelist
    if (G.gauntletStop) { run.inStop = run.stop; RUN.save(run); }   // a reload inside the stop reopens it (resume)
    if (G.gauntletStop) return travel(run, run.stop, () => { G.gauntletStop(run, (r, fin, then) => then === 'edit' ? go('edit', { eback: 'stop' }) : go('map')); setTimeout(() => kariStop(h.s), 320); }); RUN.next(run); G.toast(`${stopName(h.s)}: coming soon.`); return draw(); }
  if (k === 'map') return go('map');
  if (k === 'stgo' && V.scr==='stage') return go('map');
  if (/^rv(open|next|skip|wear|sleeve|board)$/.test(k) && !V.rq) return;   // a second quick press after the last reward (2026-12-28)
  if (k === 'rvopen') {   // the case shakes, bursts with light, then the first reward pops in (Zack, 2026-12-13: "boss drop needs a fun animation reveal")
    const rv = document.querySelector('#s-gauntlet .g-rv'); if (!rv || rv.classList.contains('g-opening') || matchMedia('(prefers-reduced-motion: reduce)').matches) { V.rcase = false; return draw(); }
    rv.classList.add('g-opening'); try { G.sfx && G.sfx('summon'); } catch (e) {}
    setTimeout(() => { V.rcase = false; V.rpop = 1; draw(); }, 1150); return; }
  if (k === 'rvnext') return revealNext();
  if (k === 'rvskip') { setUnseen(V.fmt, unseen(V.fmt).concat(V.rq.slice(V.rcase ? 0 : V.ri + 1))); V.ri = V.rq.length; return revealNext(); }
  if (k === 'rvagain') { const q = unseen(V.fmt); setUnseen(V.fmt, []); return reveal(q, null, () => go('end'), true); }
  if (k === 'rvwear') { const { id, name } = V.rq[V.ri]; ownEquip('title', id);
    if (G.profileId?.() && G.wearTitle) G.wearTitle(id).then(ok => { if (ok) G.toast(`Wearing ${name}.`); }).catch(() => G.toast('Could not save the title. Try again from your player card.'));
    else G.toast(`Wearing ${name}.`);
    return revealNext(); }
  if (k === 'rvsleeve') { const { id, name } = V.rq[V.ri]; if (ownEquip('sleeve', id)) G.toast(`Using the ${name} sleeve.`); return revealNext(); }
  if (k === 'rvboard') { const id = V.rq[V.ri].id; if (G.useBoard) G.useBoard(id); return revealNext(); }
  if(k==='buffs' && V.scr==='map'){
    const perks=(run.upgrades||[]).map(k=>RUN.UPGRADES[k][0]+(k==='chance'&&run.chanceUsed?' (used)':''));
    const effects=PU_ORDER.filter(k=>RUN.remaining(run,k)).map(k=>RUN.POWERUPS[k].t+' · '+RUN.remaining(run,k)+(k==='magnet'?' wins':' matches'));
    return G.toast([...perks,...effects].join(' · '),4500);
  }
  if (k === 'pu') { toggleUse(run, x); return draw(); }
  if (k === 'duel') return beaten(run) ? resume(run.fmt) : duel(run);
  if ((k==='devwin'||k==='devlose') && DEV && run && V.scr==='intro') {
    RUN.equip(run,puOn(run)); RUN.save(run);
    return after(run.fmt,k==='devwin',{turns:5,hints:0});
  }
  if (k === 'devjump' && DEV && run) return devJump(run, +x);
  if (V.scr==='coreadded' && run?.coreAdded) {
    if(k==='inspectcore' && run.coreAdded.ids[+x]) { V.inspect=+x; return draw(); }
    if(k==='corecontinue') return closeCore(run);
    if(k==='coreedit') {
      run.coreAdded.editing=true;
      RUN.save(run);
      return go('edit',{ eback: 'coreadded' });
    }
    return;
  }
  if (['psel','take','perk','claimperk','core','claimcore','support','confirmsupport'].includes(k)) return bonusAct(run,k,x,y);
  if (k === 'savedeck') { if (run?.over || run?.champion) if (run.unsaved) { try { keepDeck(run, run.unsaved); } catch (e) { return G.toast('Could not save. Free some browser space and try again.'); } RUN.save(run); G.toast('Saved to My decks.'); } return draw(); }
  if (k === 'rwall') { V.rwall = 1; return draw(); }   // every reward of the run (Zack, 2026-12-15: "it says plus more, but you can't actually see them all")
  if (k === 'prizeback') { const u = run.pend.undo; if (u) { run.deck.main = u.main; run.side = u.side; run.binder = u.binder; run.won = u.won; run.pend.take = u.take; run.pend.take2 = u.take2; delete run.pend.undo; RUN.save(run); return go('swap', { take: u.take, cut: null }); }   /* the second card's Back: the first one comes out again */
    delete run.pend.take; delete run.pend.take2; delete run.pend.takeX; RUN.save(run); return go('prize'); }
  if (k === 'cut') { V.cut = +x; return draw(); }
  if (k === 'swap' || k === 'toside' || k === 'tobinder') { if(V.scr!=='swap'||V.take==null||run.took?.[run.stop]||(k==='swap' && run.deck.main[V.cut]==null))return; const id = V.take, undo = run.pend.take2 ? { main: [...run.deck.main], side: [...run.side], binder: [...run.binder], won: [...run.won || []], take: String(id), take2: run.pend.take2 } : null; const stored=k==='swap'?run.deck.main[V.cut]:id;
    if(k==='swap'){run.deck.main.splice(V.cut,1);run.deck.main.push(String(id))}
    (k !== 'tobinder' && run.side.length < RUN.SIDE_MAX ? run.side : run.binder).push(String(stored));   /* the cut card goes to the Side Deck while it has room (Zack, 2026-12-13), like the Card Shop's swaps */ (run.won = run.won || []).push(id); if (run.pend.take2) { run.pend.undo = undo; run.pend.take = run.pend.take2; delete run.pend.take2; RUN.save(run); return go('swap', { take: run.pend.take, cut: null }); } takeExtra(run, run.pend.takeX); (run.took = run.took || {})[run.stop] = true; delete run.pend.take; delete run.pend.takeX; delete run.pend.undo; RUN.save(run); V.take = null; V.cut = null; return finishBonus(run); }
  /* Back out of a run in progress leaves the mode and ends the run, after asking (Zack, 2026-12-13: "backing out should be leaving the mode and ask are you sure");
     a finished run's Home just goes home. Closing the app mid-run still resumes it. */
  if (k === 'home') { if (document.querySelector('.askd')) return;
    if (!run || run.over || run.champion) return G.show('title');
    /* still drafting (Zack, 2026-12-13: "need to be able to back out of draft"): back to setup with your picks kept there */
    const inDraft = picking(run);
    K.close();   // the question never stacks on top of Kari's line
    return leaveRun(run, inDraft); }
  if (k === 'pause') {
    // The map has no duel snapshot. Persist the run before leaving it.
    const here = () => V.scr === 'map' || run.rn && V.scr === 'stop'; if (!run || !here() || run.inDuel != null) return;
    if (document.querySelector('.askd')) return;
    return G.askRunPause().then(ok => {
      if (!ok || G.cur() !== 'gauntlet' || !here() || V.fmt !== run.fmt) return;
      const current = RUN.load(run.fmt);
      if (!current || current.inDuel != null || current.stop !== run.stop || current.gxId !== run.gxId) return;
      if (!RUN.persist(current)) return G.toast('Could not save. Keep the map open and try again.');
      K.close(); G.show('title'); G.toast('Run paused. Open Gauntlet to continue.');
    });
  }
  if (k === 'giveup') return Promise.resolve(G.ask ? G.ask('Give up this run? It ends here and counts as a loss.', 'Give up', 'Keep going') : true).then(ok => { if (!ok || !run) return; V.game = null; run.lives = 0; run.over = true; run.kEnd = 'quit'; RUN.save(run); finish(run); go('end'); });
  if (k === 'new' || k === 'heat') { const keep = { fmt: run.fmt, level: run.level, mode: run.mode, bo: run.bo, start: run.start }; V.heat = k === 'heat' ? (run.heat || 0) + 1 : 0; RUN.clear(run.fmt); setUnseen(run.fmt, []); V.set = keep; Object.assign(V, { game: null, dk: null, deckView: 0 }); RD?.fresh(); return go('setup'); }
  if (k === 'seedeck') { if (run?.match && !run.over && V.scr === 'map') return sideUp(run); if (run && !run.over && run.deck.main.length >= RUN.MAIN && V.scr === 'map') return go('edit', { eback: null }); return G.deckList ? G.deckList(run.fmt, { name: run.savedAs, main: run.deck.main, extra: run.deck.extra, side: run.side || [] }, null, { binder: run.binder || [] }) : null; }
  if (k === 'edone' && V.scr==='edit' && run.coreAdded) return closeCore(run);
  if (k === 'edone' && V.eback === 'cutdone') { if (run.deck.main.length > RUN.MAIN) return G.toast && G.toast(`Cut ${run.deck.main.length - RUN.MAIN} more to get to 40.`); V.eback = null; run.cut = 0; run.drafted = 1; RUN.edisonExtra(run, G); run.xd = 0; run.xn = Math.min(XN, extraFits(run, 2, true).length); if (!run.xn) return toRun(run); RUN.save(run); return go('draft', { dsel: null }); }
  if (k === 'edone' && V.eback === 'stop') { V.eback = null; if (run.rn) return enterStop(run); go('map'); return G.gauntletStop && G.gauntletStop(run, (r, fin, then) => then === 'edit' ? go('edit', { eback: 'stop' }) : go('map')); }   // back to the Between duels stop
  if (k === 'edone') { const b = V.eback; V.eback = null; return b ? go(b, { cut: null }) : go('map'); }
  if (k === 'seeside') return run?.match ? sideUp(run) : go('edit', { eback: V.scr });
  if (k === 'settings') { fromSettings = { ...V, fmt: V.fmt }; return G.show('settings'); }   // Back from Settings returns to this exact screen (a player's report, Dec 20: it dropped you on the map or Home mid-match)
  if (k === 'full') { try { document.documentElement.requestFullscreen(); } catch (e) {} return; }
  if (k === 'back') { if (V.scr === 'theme' && V.coreView) { V.coreView = false; return draw(); } if (V.scr === 'theme' || V.scr === 'starter') return go('setup'); return backOut(); }
}

export function initGauntlet(ctx) {
  G = ctx;
  RUN.configureStorage(ctx.profileId,ctx.toast);
  const scr = document.getElementById('s-gauntlet');
  addEventListener('lr:show', e => { if (['gauntlet', 'settings', 'load', 'duel', 'build', 'results'].includes(e.detail)) return; CAME = ['title', 'pick', 'mode', 'profile', 'friends', 'coll', 'ranks'].includes(e.detail) ? e.detail : 'pick'; });
  { const core = { G, PHONE, NM, IMG, rec, RN, DEV, on: ROAD_ON, V: () => V, act, go, load: f => RUN.load(f), cast: castOf, pair: pairAt, meet: r => { if (r.back) { delete r.back; RUN.save(r); } V.drew = 0; Object.assign(V, { scr: 'intro' }); }, enter: enterStop, take: takeCards, cash: cashPrize, curses: cursesOf,
      offer: r => RUN.rollOnce(r, 'prize:' + r.stop, () => prizeOffer(r, r.stop)), after: c => RC.AFTER[c.name] || SAYS[c.name] || ['Good game.', 'Well played.'], FMTS, RUN, RW, RCOL, LVN, fmtN, xpLevel, sleeveUrl, unseen, music: () => gxMusic(V.fmt ? RUN.load(V.fmt) : null), kari: () => K.kariOn(), ride,
      lastSetup: () => { try { return localStorage.getItem(SETUP_KEY) ? lastSetup() : { level: null, mode: null, bo: null, start: null }; } catch { return lastSetup(); } },
      themes: () => { const f = V.set.fmt, list = themesFor(f), th = list.find(t => t[0] === V.th); if (th && V.core?.th !== V.th) V.core = { th: V.th, ids: (V.cores ??= {})[f + ':' + V.th] ??= themeCore(f, th) }; if (!th) V.core = null; return { list, core: V.core?.ids.map(String) }; },
      ownDecks, startersFor: roadStarters, starterKey, startStarter, rarityOf, kindLine, draftOffer, xding, DN, perkChoices, hint: (r, id) => (/draftfit">([^<]*)</.exec(draftDetails(r, id)) || [])[1]?.replace(/&amp;/g, '&').replace(/&#39;/g, "'") || '',
      powers: r => { const on = puOn(r), bag = bagOf(r), n = {}, rdy = r.ready != null && r.ready >= r.stop ? [['', 'Get ready', '+1000 Life Points for you against the boss.', 'FOR THE BOSS', false]] : []; bag.forEach(k => { n[k] = r.bag[k]; }); return [...rdy, ...PU_ORDER.filter(k => n[k] || RUN.remaining(r, k)).map(k => { const left = RUN.remaining(r, k), p = RUN.POWERUPS[k]; return [k, p.t + (n[k] > 1 ? ` ×${n[k]}` : ''), p.d || p.s || p.x || '', left ? `ON, ${left} LEFT` : on.includes(k) ? 'ON' : '', !left]; }), ...(r.upgrades || []).map(k => ['', RUN.UPGRADES[k][0], RUN.UPGRADES[k][1], k === 'chance' && r.chanceUsed ? 'USED' : 'PERK', false]), ...cursesOf(r).map(k => ['', RUN.CURSES?.[k]?.t || 'Curse', RUN.CURSES?.[k]?.d || RUN.CURSES?.[k]?.s || 'Your next duel only.', 'CURSE', false])]; },
      bag: r => bagOf(r).length, powersOn: r => puOn(r).length + PU_ORDER.filter(k => RUN.remaining(r, k)).length,
      duelNo: r => wonCount(r) + (r.done?.[r.stop]?.won ? 0 : 1) };
    RD = mountRoad(core); mountRooms(core); mountBoard(core); mountStops(core); }
  if (ADVENTURE_ON || ROAD_ON) {   // with only the Road to Nationals on, this is just the choice of mode: the Shadow Realm is gray there and can't be opened
    ADV = mountAdventure({ G, PHONE, rec, mon, NM, IMG, esc, rarityOf, RORD, RN, cardPow, isRit, isLock, anyDeck, useOf, themesFor, themeParts, draftPool, cpuDraft, startersFor, fmtN, formats: () => FMTS, when: fmtWhen,
      lastFmt: () => FMTS.some(f => f.k === V.set?.fmt) ? V.set.fmt : null, road: ROAD_ON, soon: !ADVENTURE_ON, classicRun: () => FMTS.map(f => f.k).find(f => RUN.load(f)) || null, from: () => CAME, classic: () => { CLASSIC = true; if (!FMTS.some(f => RUN.load(f.k))) RD?.fresh(); G.show('gauntlet'); } });
    addEventListener('lr:show', e => { if (!['gauntlet', 'settings', 'load', 'duel', 'build', 'results'].includes(e.detail)) { CLASSIC = false; ADV.leave(); } });
  }
  // A transient failure must not leave a missing district through every revisit.
  scr.addEventListener('error', e => {
    const img = e.target;
    if (!img.matches?.('img.g-pxbg') || img.dataset.retried) return;
    img.dataset.retried = '1';
    setTimeout(() => {
      if (img.isConnected && !img.naturalWidth) img.src = img.getAttribute('src');
    }, 400);
  }, true);
  scr.addEventListener('input', e => {
    if (e.target.matches('[data-own-filter]')) filterOwn(e.target);
  });
  scr.addEventListener('click', e => {
    const button=e.target.closest('[data-own-menu]');
    if (button) {
      const key=button.dataset.ownMenu, state=V.own;
      return G.gauntletDeckMenu(V.set.fmt,button,state[key],value=>{
        if(state!==V.own || !button.isConnected) return;
        state[key]=value;
        if(key==='folder') button.querySelector('span').textContent=value||'All my decks';
        filterOwn(scr.querySelector('[data-own-filter]'));
      });
    }
    const el = e.target.closest('[data-a],[data-rd]'); if (el?.dataset.rd) return G.cardZoomRead(el.dataset.rf, el.dataset.rd); if (el && el.dataset.a) act(el.dataset.a); });
  // the open card reader takes Esc before the screen under it does; Enter or Space reads the focused card
  addEventListener('keydown', e => { if (G.cur() !== 'gauntlet') return;
    const z = document.querySelector('#s-gauntlet #czoom'), c = !z && e.target.closest?.('#s-gauntlet [data-rd]');
    if (z && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) G.closeCardZoom(); }
    else if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) G.cardZoomRead(c.dataset.rf, c.dataset.rd); } }, true);
  // leaving the Gauntlet takes Kari's open line with it, so it never sits over another screen (found in the 2026-12-15 playtest)
  addEventListener('lr:show', e => { if (e.detail !== 'settings' && e.detail !== 'gauntlet') fromSettings = null; }); addEventListener('lr:show', () => { if(DRIVING && G.cur()!=='gauntlet')leaveRoad(); if (G.cur() !== 'gauntlet' && G.cur() !== 'duel' && K.busy()) K.close(); });
  addEventListener('keydown', e => { if (G.cur() !== 'gauntlet' || ADV?.on() || document.querySelector('#reportDlg, #sideScr')) return;
    if (V.scr === 'stage' && e.key === 'Enter' && !e.repeat && !K.busy()) { act('stgo'); e.preventDefault(); return; }
    if (V.scr === 'draft' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^[123]$/.test(e.key)) { act('dpick:' + (+e.key - 1)); e.preventDefault(); }
    if (e.key === 'Escape') { if (['setup','theme','starter'].includes(V.scr) && !e.repeat && !document.querySelector('#layer .dlg, #s-gstop')) act('back'); else if (['intro', 'swap'].includes(V.scr)) act(V.scr === 'intro' ? 'map' : 'prizeback'); } });
  return {
    hold: holdKeys,
    hush: () => !!(RD && V.fmt && RUN.load(V.fmt)?.rn) && (!RD.on() || RD.busy() || !['map', 'end', 'setup'].includes(V.scr) || !!document.querySelector('.rd .kt')),   // a random drop waits for the map, so it never covers the doors, a prize or Kari
    adv: ADV,
    music: () => ADV?.on() ? ADV.music() : gxMusic(V.fmt ? RUN.load(V.fmt) : null),
    open(fmt) { if(settlingDuel) return; if (ADV) { if (ADV.open()) return; if (!CLASSIC && !fmt && !fromEdit && !fromSettings) { self.lrRoadFirst = 0; return ADV.gate(); } } HELD = false; if (fromEdit) { const f = fromEdit; fromEdit = null; if (V.fmt && RUN.load(V.fmt)) { draw(); return queueMicrotask(f); } }   /* the picture was left another way than Continue (Packs, a drop's Go to Cards): the old opponent screen stayed up (R-2266, 2026-12-22) */ if (fromSettings && RUN.load(fromSettings.fmt)) { V = fromSettings; fromSettings = null; return draw(); } fromSettings = null; mapFailed = false; loadMap(); V = { scr: 'setup', set: V.set || null }; const live = fmt || FMTS.map(f => f.k).find(f => RUN.load(f)); if (live && RUN.load(live)) { V.kback = 1; resume(live); } else draw(); },   // kback: picking a saved run back up gets a welcome back, never the first-run tour
    redraw: draw, act, view: () => V,
    where: () => { if (ADV?.on()) return ADV.where(); const r = V.fmt && RUN.load(V.fmt), st = r && RUN.way(r)[r.stop], g = document.getElementById('s-gstop'); return `gauntlet ${st?.n ? 'd' + st.n + ' ' : ''}${g ? String(st?.s || 'stop') : V.scr}`; },   // the screen a report was sent from (20 letters at most)
    testOffer: (f, run) => ({ ids: offer3(f, run), rar: id => rarityOf(f, id), use: id => useOf(f).get(String(id)) || 0, type: id => (rec(f, id) || {}).r }),   // tests only
    sealedDone(fmt, d) { if (!V.set) V.set = { fmt, level: 'intermediate', mode: 'casual', bo: 1, start: 'sealed' }; V.set.fmt = fmt; startStarter({ name: 'Sealed', main: d.main, extra: d.extra }, 'sealed'); },
    testAfter: (win, x) => after(V.fmt, win, x || { turns: 6, hints: 0 }),
    testThemes: f => themeList(f).map(t => { const p = themeParts(f, t); return [t[0], p.mons.length, p.firm.size, p.sup.length]; }),   // tests only
    testPools: f => ({ start: startPool(f).map(r => String(r.id)), draft: Object.fromEntries(themesFor(f).map(t => [t[0], draftPool(f, t)])), core: Object.fromEntries(themesFor(f).map(t => [t[0], buildCore(f, t)])) }),   // tests only: the Ritual check
    testSealed: f => G.sealed && G.sealed(f),   // shots only: open the Gauntlet's pack pick
    testReady: () => G.FM.goat.cards.some(r => G.playable('goat', r.id)),
    testLocks: f => G.FM[f].decks.filter(d => d.main).map(d => { const o = noLocks(f, { name: d.name, main: d.main.map(String) }); return { n: d.name, was: d.main.filter(id => isLock(f, id)).length, left: o.main.filter(id => isLock(f, id)).length, len: o.main.length === d.main.length, over: o.main.some(id => o.main.filter(x => x === id).length > Math.max(d.main.filter(x => String(x) === id).length, Math.min(3, G.LIMIT(rec(f, id)) || 0))), to: o.main.filter((id, i) => id !== String(d.main[i])).map(id => rec(f, id).n) }; }),
    testDecks: (f, start) => start === 'starter' ? startersFor(f) : start === 'own' ? G.FM[f].decks.filter(d => d.main?.length >= RUN.MAIN && d.main.every(id => G.playable(f, String(id))) && tierIx(f, d) >= 0) : themesFor(f).map(t => ({ name: t[0], main: cpuDraft(f, t, start === 'pure').slice(0, RUN.MAIN), extra: [] })),   // tests only
    testOpp: () => { const r = RUN.load(V.fmt); if (!r) return null; const out = RUN.way(r).map((x, i) => { if (x.d == null) return null; const d = cpuDeck(r, i); return { n: x.n, boss: !!x.boss, tgt: +(deckAim(r, i)).toFixed(2), pow: +(deckPow(r.fmt, d.main) / (r.p0 || 1)).toFixed(2), size: d.main.length, ur: d.main.filter(id => rarityOf(r.fmt, id) === 'u').length, ex: d.extra.length, tier: r.start === 'own' ? tierIx(r.fmt, G.FM[r.fmt].decks.find(q => q.name === d.name) || d) : null }; }).filter(Boolean); RUN.save(r); return { p0: r.p0, you: deckPow(r.fmt, r.deck.main), out }; },   // tests only: the scaled opponents
    testEdit: eback => go('edit', { eback }),
    roadBusy: () => !!RD?.busy(),
    testRoad: (k, stop, side) => { const f = V.fmt, r = RUN.load(f), full = r.deck.main.length >= 40 ? r.deck.main : (G.FM[f].decks.find(d => d.main?.length >= 40)).main.slice(0, 40).map(String); Object.assign(r, { rn: 1, drafted: 1, cut: 0, stop, match: null, took: {}, done: {}, lives: 3, tickets: 60 }); r.deck.main = [...full];
      RUN.way(r).forEach((x, i) => { if (i < stop && x.d != null) r.done[i] = { won: true, turns: 5, hints: 0, tix: 60, lines: [] }; }); const x = RUN.way(r)[stop]; if (x.d === -1) { pairAt(r, stop); if (side != null) RUN.meetSide(r, stop, side); } if (k === 'between') r.match = { stop, w: 1, l: 1, last: 1, turns: 9, hints: 0 };
      if (k === 'prize') { r.pend['prize:' + stop] ||= prizeOffer(r, stop); r.done[stop] = { won: true, turns: 5, hints: 0, tix: RUN.hardAt(r, stop) ? 90 : 60, lines: [] }; } if (k === 'lost') r.lives = 2;
      const main = r.deck.main.slice(0, 8), fix = {
        setup: () => { V.set = { fmt: side ? 'edison' : null, ...(side ? { level: 'intermediate', mode: 'casual', bo: 1, start: 'draft' } : { level: null, mode: null, bo: null, start: null }) }; }, theme: () => { V.set = { fmt: f, start: 'draft' }; if (side) V.th = themesFor(f)[0][0]; V.coreView = side === 2; }, starter: () => { V.set = { fmt: f, start: side >= 5 ? 'own' : 'starter' }; V.own = null; V.dk = side ? 0 : null; V.deckView = side === 2; },
        draft: () => { r.drafted = 0; r.start = 'draft'; r.theme = themesFor(f)[0][0]; r.dn = 48; r.deck.main = full.slice(0, 20); V.dsel = side || null; }, edit: () => { r.deck.main = [...full, ...main]; r.cut = 1; V.eback = 'cutdone'; V.cuts = side ? [1, 2, 3] : null; }, swap: () => { r.done[stop] ||= { won: true, turns: 5, hints: 0, tix: 60, lines: [] }; r.pend['prize:' + stop] ||= prizeOffer(r, stop); V.take = main[0]; r.pend.take = main[0]; V.cut = side ? 4 : null; }, perks: () => { V.perk = side ? 'chance' : null; },
        core: () => { r.redraft = { free: true, packs: cores(r) }; V.core = side ?? null; V.inspect = null; }, support: () => { const p = cores(r)[0]; r.redraft = { free: true, packs: [p], draft: { title: p.title, ids: p.ids, rounds: supportRounds(r, p), picks: [] } }; V.pick = side ?? null; }, coreadded: () => { r.coreAdded = { free: true, title: 'x', ids: full.slice(0, 8), count: 8 }; }, stage: () => { V.stg = side || 0; r.rode = side || 0; },
        reveal: () => { V.rq = RW.bossRewards(r, stop, { id: 'x' }, G); V.rwho = castOf(r, stop).name; V.rcase = !side; V.ri = Math.max(0, (side || 1) - 1); V.rthen = () => {}; }, end: () => { r.champion = side === 1; r.over = side !== 1; r.earned = 930; r.xp = 1240; r.xpTot = 9000; r.savedAs = 'Warrior Rush'; r.lives = side === 1 ? 3 : 0; } }[k];
      if (k === 'stop') { r.tickets = 345; r.coins = 210; r.tokens = 210; r.inStop = null; r.pend = {}; r.pick = side ? { [stop]: side === 2 || side === 4 ? 'arcade' : 'shop' } : {}; r.start = side >= 3 ? 'own' : 'draft'; r.side = r.side || []; RUN.save(r); return enterStop(r); }
      const at = V.scr; fix?.(); r.pend['prize:' + stop] ||= k === 'prize' ? prizeOffer(r, stop) : undefined; RUN.save(r); if (fix) return go(k, { ...V, scr: k, drew: 0 }); void at; go({ room: 'intro', between: 'intro' }[k] || k, { pks: [], drew: 0 }); },   // shots only: a Road to Nationals screen
    testStop: (run, stop) => ({ opp: buildOpp(run, stop), pow: d => deckPow(run.fmt, d), step: oppStep(run, stop), prize: prizeOffer(run, stop) }),   // headless checks: one stop's opponent and rewards
    stopApi,
    testPure: f => { G.show('gauntlet'); V.set = { fmt: f, level: 'intermediate', mode: 'casual', bo: 1, start: 'pure' }; startRun(); },   // shots only: start a Pure draft
    testJump: (stop, o = {}) => { const r = RUN.load(V.fmt); Object.assign(r, { stop }, o); RUN.save(r); go('map'); },   // shots only: move the run to a stop   // tools/gauntlet-shots.mjs only: end the current duel without playing it
  };
}
